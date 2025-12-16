"""
Binance WebSocket Client for real-time trade data streaming
Connects to Binance WebSocket API and streams trade data for configured symbols
"""

import asyncio
import json
from typing import Callable, Optional, Dict, Any, List
from datetime import datetime
import websockets
from websockets.exceptions import ConnectionClosed, ConnectionClosedError

from app.config import Settings
from app.utils.logging import get_logger

logger = get_logger(__name__)


class BinanceWebSocketClient:
    """
    Async WebSocket client for Binance trade streams
    
    Features:
    - Multi-symbol streaming via combined streams
    - Auto-reconnect with exponential backoff
    - Callback-based tick processing
    """
    
    def __init__(
        self,
        settings: Settings,
        on_tick_callback: Callable[[Dict[str, Any]], None],
    ):
        """
        Initialize Binance WebSocket client
        
        Args:
            settings: Application settings
            on_tick_callback: Async callback function for processing ticks
        """
        self.settings = settings
        self.on_tick_callback = on_tick_callback
        
        self._websocket: Optional[websockets.WebSocketClientProtocol] = None
        self._is_connected = False
        self._should_reconnect = True
        self._reconnect_attempts = 0
        self._max_reconnect_attempts = 10
        self._base_reconnect_delay = 1.0  # seconds
        self._max_reconnect_delay = 60.0  # seconds
        
        # Build combined stream URL
        self._stream_url = self._build_stream_url()
        
        # Statistics
        self._ticks_received = 0
        self._last_tick_time: Optional[datetime] = None
        self._connection_start_time: Optional[datetime] = None
    
    @property
    def is_connected(self) -> bool:
        return self._is_connected
    
    @property
    def stats(self) -> Dict[str, Any]:
        """Get connection statistics"""
        return {
            "is_connected": self._is_connected,
            "ticks_received": self._ticks_received,
            "last_tick_time": self._last_tick_time.isoformat() if self._last_tick_time else None,
            "connection_start_time": self._connection_start_time.isoformat() if self._connection_start_time else None,
            "reconnect_attempts": self._reconnect_attempts,
        }
    
    def _build_stream_url(self) -> str:
        """Build the combined stream URL for all symbols"""
        # Format: wss://stream.binance.com:9443/stream?streams=btcusdt@trade/ethusdt@trade
        streams = "/".join(f"{symbol.lower()}@trade" for symbol in self.settings.symbols)
        return f"{self.settings.binance_ws_base_url.replace('/ws', '')}/stream?streams={streams}"
    
    async def connect(self) -> None:
        """
        Connect to Binance WebSocket and start streaming
        Implements auto-reconnect with exponential backoff
        """
        while self._should_reconnect:
            try:
                logger.info(
                    "Connecting to Binance WebSocket",
                    url=self._stream_url,
                    symbols=self.settings.symbols,
                )
                
                async with websockets.connect(
                    self._stream_url,
                    ping_interval=20,
                    ping_timeout=10,
                    close_timeout=10,
                ) as websocket:
                    self._websocket = websocket
                    self._is_connected = True
                    self._reconnect_attempts = 0
                    self._connection_start_time = datetime.now()
                    
                    logger.info("Connected to Binance WebSocket")
                    
                    # Start receiving messages
                    await self._receive_messages()
                    
            except ConnectionClosedError as e:
                logger.warning("WebSocket connection closed", code=e.code, reason=e.reason)
            except ConnectionClosed as e:
                logger.warning("WebSocket connection closed", code=e.code, reason=e.reason)
            except Exception as e:
                logger.error("WebSocket connection error", error=str(e), error_type=type(e).__name__)
            
            self._is_connected = False
            self._websocket = None
            
            if self._should_reconnect:
                await self._handle_reconnect()
    
    async def _receive_messages(self) -> None:
        """Receive and process messages from WebSocket"""
        if not self._websocket:
            return
        
        try:
            async for message in self._websocket:
                await self._process_message(message)
        except ConnectionClosed:
            logger.info("WebSocket connection closed during receive")
            raise
    
    async def _process_message(self, message: str) -> None:
        """
        Process incoming WebSocket message
        
        Args:
            message: Raw JSON message from WebSocket
        """
        try:
            data = json.loads(message)
            
            # Combined stream format: {"stream": "btcusdt@trade", "data": {...}}
            if "stream" in data and "data" in data:
                trade_data = data["data"]
                stream = data["stream"]
                symbol = stream.split("@")[0].upper()
            else:
                # Single stream format
                trade_data = data
                symbol = trade_data.get("s", "").upper()
            
            # Parse tick data
            tick = {
                "symbol": symbol.lower(),
                "price": float(trade_data["p"]),
                "quantity": float(trade_data["q"]),
                "timestamp": int(trade_data["T"]),  # Trade time
                "trade_id": str(trade_data["t"]),
                "is_buyer_maker": trade_data["m"],
                "event_time": int(trade_data["E"]),
            }
            
            # Update statistics
            self._ticks_received += 1
            self._last_tick_time = datetime.now()
            
            # Call the callback
            if asyncio.iscoroutinefunction(self.on_tick_callback):
                await self.on_tick_callback(tick)
            else:
                self.on_tick_callback(tick)
                
        except json.JSONDecodeError as e:
            logger.error("Failed to parse WebSocket message", error=str(e))
        except KeyError as e:
            logger.error("Missing key in trade data", key=str(e))
        except Exception as e:
            logger.error("Error processing message", error=str(e), error_type=type(e).__name__)
    
    async def _handle_reconnect(self) -> None:
        """Handle reconnection with exponential backoff"""
        self._reconnect_attempts += 1
        
        if self._reconnect_attempts > self._max_reconnect_attempts:
            logger.error(
                "Max reconnection attempts reached",
                attempts=self._reconnect_attempts,
            )
            self._should_reconnect = False
            return
        
        # Calculate delay with exponential backoff
        delay = min(
            self._base_reconnect_delay * (2 ** (self._reconnect_attempts - 1)),
            self._max_reconnect_delay,
        )
        
        logger.info(
            "Attempting reconnection",
            attempt=self._reconnect_attempts,
            delay=delay,
        )
        
        await asyncio.sleep(delay)
    
    async def disconnect(self) -> None:
        """Disconnect from WebSocket"""
        self._should_reconnect = False
        
        if self._websocket:
            await self._websocket.close()
            self._websocket = None
        
        self._is_connected = False
        logger.info("Disconnected from Binance WebSocket")
    
    async def send_ping(self) -> bool:
        """Send a ping to keep connection alive"""
        if not self._websocket or not self._is_connected:
            return False
        
        try:
            pong = await self._websocket.ping()
            await pong
            return True
        except Exception as e:
            logger.error("Ping failed", error=str(e))
            return False


class BinanceWebSocketManager:
    """
    Manager for multiple WebSocket connections
    Useful for handling different stream types (trades, klines, depth, etc.)
    """
    
    def __init__(self, settings: Settings):
        self.settings = settings
        self._clients: Dict[str, BinanceWebSocketClient] = {}
        self._tasks: Dict[str, asyncio.Task] = {}
    
    def add_client(
        self,
        name: str,
        callback: Callable[[Dict[str, Any]], None],
    ) -> BinanceWebSocketClient:
        """Add a new WebSocket client"""
        client = BinanceWebSocketClient(
            settings=self.settings,
            on_tick_callback=callback,
        )
        self._clients[name] = client
        return client
    
    async def start_all(self) -> None:
        """Start all WebSocket clients"""
        for name, client in self._clients.items():
            task = asyncio.create_task(client.connect())
            self._tasks[name] = task
            logger.info("Started WebSocket client", name=name)
    
    async def stop_all(self) -> None:
        """Stop all WebSocket clients"""
        for name, client in self._clients.items():
            await client.disconnect()
            if name in self._tasks:
                self._tasks[name].cancel()
                try:
                    await self._tasks[name]
                except asyncio.CancelledError:
                    pass
        
        self._clients.clear()
        self._tasks.clear()
        logger.info("All WebSocket clients stopped")
    
    def get_stats(self) -> Dict[str, Dict[str, Any]]:
        """Get statistics for all clients"""
        return {name: client.stats for name, client in self._clients.items()}

