"""
WebSocket Server for Real-time Data Streaming
Provides live updates for prices, analytics, and alerts
"""

import asyncio
import json
from typing import Dict, Set, Any, List, Optional
from datetime import datetime
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
import numpy as np

from app.config import get_settings
from app.utils.logging import get_logger

logger = get_logger(__name__)
settings = get_settings()

router = APIRouter()


class WebSocketManager:
    """
    Manages WebSocket connections and broadcasts
    
    Features:
    - Connection management
    - Subscription-based messaging
    - Broadcast to all or specific clients
    """
    
    def __init__(self):
        # Active connections
        self._connections: Set[WebSocket] = set()
        
        # Subscriptions: {channel: set of websockets}
        self._subscriptions: Dict[str, Set[WebSocket]] = {}
        
        # Available channels
        self._channels = ["ticks", "prices", "analytics", "alerts", "ohlc"]
    
    @property
    def connection_count(self) -> int:
        return len(self._connections)
    
    async def connect(self, websocket: WebSocket) -> None:
        """Accept and register a new WebSocket connection"""
        await websocket.accept()
        self._connections.add(websocket)
        logger.info("WebSocket connected", total_connections=self.connection_count)
    
    def disconnect(self, websocket: WebSocket) -> None:
        """Remove a WebSocket connection"""
        self._connections.discard(websocket)
        
        # Remove from all subscriptions
        for channel_subs in self._subscriptions.values():
            channel_subs.discard(websocket)
        
        logger.info("WebSocket disconnected", total_connections=self.connection_count)
    
    def subscribe(self, websocket: WebSocket, channel: str) -> bool:
        """Subscribe a connection to a channel"""
        if channel not in self._channels:
            return False
        
        if channel not in self._subscriptions:
            self._subscriptions[channel] = set()
        
        self._subscriptions[channel].add(websocket)
        return True
    
    def unsubscribe(self, websocket: WebSocket, channel: str) -> None:
        """Unsubscribe a connection from a channel"""
        if channel in self._subscriptions:
            self._subscriptions[channel].discard(websocket)
    
    async def broadcast(self, message: Dict[str, Any]) -> None:
        """Broadcast message to all connections"""
        if not self._connections:
            return
        
        message_str = json.dumps(message)
        disconnected = set()
        
        for websocket in self._connections:
            try:
                await websocket.send_text(message_str)
            except Exception:
                disconnected.add(websocket)
        
        # Clean up disconnected
        for ws in disconnected:
            self.disconnect(ws)
    
    async def broadcast_to_channel(self, channel: str, message: Dict[str, Any]) -> None:
        """Broadcast message to all subscribers of a channel"""
        if channel not in self._subscriptions:
            return
        
        subscribers = self._subscriptions[channel]
        if not subscribers:
            return
        
        message["channel"] = channel
        message_str = json.dumps(message)
        disconnected = set()
        
        for websocket in subscribers:
            try:
                await websocket.send_text(message_str)
            except Exception:
                disconnected.add(websocket)
        
        # Clean up disconnected
        for ws in disconnected:
            self.disconnect(ws)
    
    async def send_personal(self, websocket: WebSocket, message: Dict[str, Any]) -> None:
        """Send message to a specific connection"""
        try:
            await websocket.send_text(json.dumps(message))
        except Exception:
            self.disconnect(websocket)


# Global manager instance
ws_manager = WebSocketManager()


@router.websocket("/live")
async def websocket_live(websocket: WebSocket):
    """
    Main WebSocket endpoint for live data streaming
    
    Supports commands:
    - subscribe: {"action": "subscribe", "channels": ["ticks", "analytics", ...]}
    - unsubscribe: {"action": "unsubscribe", "channels": ["ticks"]}
    - ping: {"action": "ping"}
    """
    await ws_manager.connect(websocket)
    
    # Get app state
    app = websocket.app
    
    try:
        # Send welcome message
        await ws_manager.send_personal(websocket, {
            "type": "connected",
            "message": "Connected to Gemscap Quant Analytics",
            "available_channels": ws_manager._channels,
            "timestamp": int(datetime.now().timestamp() * 1000),
        })
        
        # Start background task for periodic updates
        update_task = asyncio.create_task(
            _send_periodic_updates(websocket, app)
        )
        
        while True:
            try:
                # Receive and process commands
                data = await websocket.receive_text()
                message = json.loads(data)
                
                action = message.get("action")
                
                if action == "subscribe":
                    channels = message.get("channels", [])
                    subscribed = []
                    for channel in channels:
                        if ws_manager.subscribe(websocket, channel):
                            subscribed.append(channel)
                    
                    await ws_manager.send_personal(websocket, {
                        "type": "subscribed",
                        "channels": subscribed,
                    })
                
                elif action == "unsubscribe":
                    channels = message.get("channels", [])
                    for channel in channels:
                        ws_manager.unsubscribe(websocket, channel)
                    
                    await ws_manager.send_personal(websocket, {
                        "type": "unsubscribed",
                        "channels": channels,
                    })
                
                elif action == "ping":
                    await ws_manager.send_personal(websocket, {
                        "type": "pong",
                        "timestamp": int(datetime.now().timestamp() * 1000),
                    })
                
                elif action == "get_state":
                    # Return current state
                    state = await _get_current_state(app)
                    await ws_manager.send_personal(websocket, {
                        "type": "state",
                        **state,
                    })
                
            except json.JSONDecodeError:
                await ws_manager.send_personal(websocket, {
                    "type": "error",
                    "message": "Invalid JSON",
                })
                
    except WebSocketDisconnect:
        pass
    except Exception as e:
        logger.error("WebSocket error", error=str(e))
    finally:
        update_task.cancel()
        try:
            await update_task
        except asyncio.CancelledError:
            pass
        ws_manager.disconnect(websocket)


async def _send_periodic_updates(websocket: WebSocket, app) -> None:
    """Send periodic analytics updates to subscribed clients"""
    interval = settings.ws_broadcast_interval_ms / 1000  # Convert to seconds
    
    while True:
        try:
            await asyncio.sleep(interval)
            
            # Check if still subscribed to analytics
            if websocket not in ws_manager._subscriptions.get("analytics", set()):
                continue
            
            # Get current analytics
            state = await _get_current_state(app)
            
            await ws_manager.send_personal(websocket, {
                "type": "analytics_update",
                **state,
            })
            
        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error("Periodic update error", error=str(e))


async def _get_current_state(app) -> Dict[str, Any]:
    """Get current analytics state"""
    try:
        data_ingestion = app.state.data_ingestion
        sampler = app.state.sampler
        alert_manager = app.state.alert_manager
        
        # Get latest prices
        prices = data_ingestion.get_all_prices()
        
        # Get current candles
        btc_candle = sampler.get_current_candle("btcusdt", "1s")
        eth_candle = sampler.get_current_candle("ethusdt", "1s")
        
        # Basic analytics if we have data
        analytics = {}
        
        if prices.get("btcusdt") and prices.get("ethusdt"):
            btc_price = prices["btcusdt"]["price"]
            eth_price = prices["ethusdt"]["price"]
            
            analytics = {
                "btc_price": btc_price,
                "eth_price": eth_price,
            }
            
            # Try to compute spread/zscore from buffered data
            btc_candles = await sampler.get_historical_candles("btcusdt", "1s", limit=100)
            eth_candles = await sampler.get_historical_candles("ethusdt", "1s", limit=100)
            
            if btc_candles and eth_candles and len(btc_candles) > 10:
                from app.analytics.regression import RegressionAnalytics
                from app.analytics.spread import SpreadAnalytics
                
                # Align data
                btc_dict = {c["timestamp"]: c["close"] for c in btc_candles}
                eth_dict = {c["timestamp"]: c["close"] for c in eth_candles}
                common_ts = sorted(set(btc_dict.keys()) & set(eth_dict.keys()))
                
                if len(common_ts) > 10:
                    btc_arr = np.array([btc_dict[t] for t in common_ts])
                    eth_arr = np.array([eth_dict[t] for t in common_ts])
                    
                    regression = RegressionAnalytics()
                    spread_analytics = SpreadAnalytics()
                    
                    hedge = regression.compute_ols(btc_arr, eth_arr, len(btc_arr), common_ts[-1])
                    spread = eth_arr - hedge.beta * btc_arr
                    window = min(50, len(spread))
                    zscore = spread_analytics.compute_zscore(spread, window)
                    
                    analytics.update({
                        "hedge_ratio": round(hedge.beta, 6),
                        "spread": round(float(spread[-1]), 4),
                        "zscore": round(float(zscore[-1]) if len(zscore) > 0 else 0, 4),
                        "r_squared": round(hedge.r_squared or 0, 4),
                    })
                    
                    # Update alert manager
                    alert_manager.update_analytics("zscore", float(zscore[-1]))
                    alert_manager.update_analytics("spread", float(spread[-1]))
                    await alert_manager.check_analytics()
        
        return {
            "timestamp": int(datetime.now().timestamp() * 1000),
            "prices": prices,
            "analytics": analytics,
            "btc_candle": btc_candle,
            "eth_candle": eth_candle,
        }
        
    except Exception as e:
        logger.error("Error getting current state", error=str(e))
        return {
            "timestamp": int(datetime.now().timestamp() * 1000),
            "error": str(e),
        }


@router.websocket("/alerts")
async def websocket_alerts(websocket: WebSocket):
    """
    WebSocket endpoint for alert notifications only
    """
    await ws_manager.connect(websocket)
    ws_manager.subscribe(websocket, "alerts")
    
    try:
        await ws_manager.send_personal(websocket, {
            "type": "connected",
            "message": "Connected to alerts channel",
        })
        
        while True:
            # Keep connection alive, alerts are broadcast
            data = await websocket.receive_text()
            message = json.loads(data)
            
            if message.get("action") == "ping":
                await ws_manager.send_personal(websocket, {"type": "pong"})
                
    except WebSocketDisconnect:
        pass
    finally:
        ws_manager.disconnect(websocket)


# Function to broadcast alerts from alert manager
async def broadcast_alert(alert_data: Dict[str, Any]) -> None:
    """Broadcast an alert to all subscribed clients"""
    await ws_manager.broadcast_to_channel("alerts", {
        "type": "alert",
        **alert_data,
    })


# Function to broadcast price updates
async def broadcast_price_update(symbol: str, price: float, timestamp: int) -> None:
    """Broadcast price update to subscribed clients"""
    await ws_manager.broadcast_to_channel("prices", {
        "type": "price",
        "symbol": symbol,
        "price": price,
        "timestamp": timestamp,
    })


# Function to broadcast new OHLC candles
async def broadcast_ohlc(candle_data: Dict[str, Any]) -> None:
    """Broadcast new OHLC candle to subscribed clients"""
    await ws_manager.broadcast_to_channel("ohlc", {
        "type": "ohlc",
        **candle_data,
    })

