"""
Redis Client for real-time data caching and pub/sub
Uses Redis Streams for tick ingestion and sorted sets for time-series access
"""

import json
import asyncio
from typing import Any, Callable, List, Dict, Optional
from datetime import datetime
import redis.asyncio as redis

from app.config import Settings
from app.utils.logging import get_logger

logger = get_logger(__name__)


class RedisClient:
    """
    Async Redis client for real-time data operations
    
    Features:
    - Tick data buffering using Redis Lists
    - Real-time price updates using Redis Strings
    - Pub/Sub for real-time notifications
    - Stream support for tick ingestion
    """
    
    def __init__(self, settings: Settings):
        self.settings = settings
        self._client: Optional[redis.Redis] = None
        self._pubsub: Optional[redis.client.PubSub] = None
        self._is_connected = False
        
    @property
    def is_connected(self) -> bool:
        return self._is_connected
    
    @property
    def client(self) -> redis.Redis:
        if not self._client:
            raise RuntimeError("Redis client not connected")
        return self._client
    
    async def connect(self) -> None:
        """Establish connection to Redis"""
        try:
            self._client = redis.Redis(
                host=self.settings.redis_host,
                port=self.settings.redis_port,
                db=self.settings.redis_db,
                password=self.settings.redis_password,
                decode_responses=True,
            )
            # Test connection
            await self._client.ping()
            self._is_connected = True
            logger.info("Connected to Redis", host=self.settings.redis_host, port=self.settings.redis_port)
        except Exception as e:
            logger.error("Failed to connect to Redis", error=str(e))
            # Continue without Redis - use in-memory fallback
            self._is_connected = False
            self._client = None
    
    async def disconnect(self) -> None:
        """Close Redis connection"""
        if self._pubsub:
            await self._pubsub.close()
        if self._client:
            await self._client.close()
        self._is_connected = False
        logger.info("Disconnected from Redis")
    
    # ==================== Tick Operations ====================
    
    async def push_tick(self, symbol: str, tick_data: Dict[str, Any]) -> None:
        """
        Push a tick to the symbol's tick buffer
        
        Args:
            symbol: Trading symbol (e.g., 'btcusdt')
            tick_data: Tick data dictionary
        """
        if not self._is_connected:
            return
            
        key = f"{self.settings.redis_tick_stream_prefix}{symbol}"
        try:
            # Push to list (LPUSH for newest first)
            await self.client.lpush(key, json.dumps(tick_data))
            # Trim to max buffer size
            await self.client.ltrim(key, 0, self.settings.tick_buffer_size - 1)
        except Exception as e:
            logger.error("Failed to push tick to Redis", symbol=symbol, error=str(e))
    
    async def get_recent_ticks(self, symbol: str, limit: int = 100) -> List[Dict[str, Any]]:
        """
        Get recent ticks for a symbol
        
        Args:
            symbol: Trading symbol
            limit: Maximum number of ticks to return
            
        Returns:
            List of tick data dictionaries (newest first)
        """
        if not self._is_connected:
            return []
            
        key = f"{self.settings.redis_tick_stream_prefix}{symbol}"
        try:
            ticks = await self.client.lrange(key, 0, limit - 1)
            return [json.loads(tick) for tick in ticks]
        except Exception as e:
            logger.error("Failed to get ticks from Redis", symbol=symbol, error=str(e))
            return []
    
    async def get_all_ticks(self, symbol: str) -> List[Dict[str, Any]]:
        """Get all buffered ticks for a symbol"""
        if not self._is_connected:
            return []
            
        key = f"{self.settings.redis_tick_stream_prefix}{symbol}"
        try:
            ticks = await self.client.lrange(key, 0, -1)
            return [json.loads(tick) for tick in ticks]
        except Exception as e:
            logger.error("Failed to get all ticks from Redis", symbol=symbol, error=str(e))
            return []
    
    # ==================== Price Operations ====================
    
    async def set_latest_price(self, symbol: str, price: float, timestamp: int) -> None:
        """
        Set the latest price for a symbol
        
        Args:
            symbol: Trading symbol
            price: Current price
            timestamp: Unix timestamp in milliseconds
        """
        if not self._is_connected:
            return
            
        key = f"{self.settings.redis_price_key_prefix}{symbol}"
        try:
            data = json.dumps({"price": price, "timestamp": timestamp})
            await self.client.set(key, data)
        except Exception as e:
            logger.error("Failed to set price", symbol=symbol, error=str(e))
    
    async def get_latest_price(self, symbol: str) -> Optional[Dict[str, Any]]:
        """Get the latest price for a symbol"""
        if not self._is_connected:
            return None
            
        key = f"{self.settings.redis_price_key_prefix}{symbol}"
        try:
            data = await self.client.get(key)
            if data:
                return json.loads(data)
            return None
        except Exception as e:
            logger.error("Failed to get price", symbol=symbol, error=str(e))
            return None
    
    async def get_all_prices(self) -> Dict[str, Dict[str, Any]]:
        """Get latest prices for all symbols"""
        if not self._is_connected:
            return {}
            
        prices = {}
        for symbol in self.settings.symbols:
            price_data = await self.get_latest_price(symbol)
            if price_data:
                prices[symbol] = price_data
        return prices
    
    # ==================== Analytics Cache ====================
    
    async def set_analytics(self, key: str, data: Dict[str, Any], expiry: int = 60) -> None:
        """
        Cache analytics results
        
        Args:
            key: Analytics key
            data: Analytics data
            expiry: TTL in seconds
        """
        if not self._is_connected:
            return
            
        full_key = f"analytics:{key}"
        try:
            await self.client.setex(full_key, expiry, json.dumps(data))
        except Exception as e:
            logger.error("Failed to set analytics", key=key, error=str(e))
    
    async def get_analytics(self, key: str) -> Optional[Dict[str, Any]]:
        """Get cached analytics results"""
        if not self._is_connected:
            return None
            
        full_key = f"analytics:{key}"
        try:
            data = await self.client.get(full_key)
            if data:
                return json.loads(data)
            return None
        except Exception as e:
            logger.error("Failed to get analytics", key=key, error=str(e))
            return None
    
    # ==================== Pub/Sub Operations ====================
    
    async def publish(self, channel: str, message: Dict[str, Any]) -> None:
        """
        Publish a message to a channel
        
        Args:
            channel: Channel name
            message: Message data
        """
        if not self._is_connected:
            return
            
        try:
            await self.client.publish(channel, json.dumps(message))
        except Exception as e:
            logger.error("Failed to publish message", channel=channel, error=str(e))
    
    async def subscribe(self, channel: str, callback: Callable[[Dict[str, Any]], None]) -> None:
        """
        Subscribe to a channel
        
        Args:
            channel: Channel name
            callback: Callback function for received messages
        """
        if not self._is_connected:
            return
            
        try:
            self._pubsub = self.client.pubsub()
            await self._pubsub.subscribe(channel)
            
            async for message in self._pubsub.listen():
                if message["type"] == "message":
                    data = json.loads(message["data"])
                    callback(data)
        except Exception as e:
            logger.error("Subscription error", channel=channel, error=str(e))
    
    async def publish_alert(self, alert_data: Dict[str, Any]) -> None:
        """Publish an alert to the alerts channel"""
        await self.publish(self.settings.redis_alerts_channel, alert_data)
    
    async def publish_ohlc(self, symbol: str, timeframe: str, ohlc_data: Dict[str, Any]) -> None:
        """Publish new OHLC data"""
        channel = f"ohlc:{symbol}:{timeframe}"
        await self.publish(channel, ohlc_data)

