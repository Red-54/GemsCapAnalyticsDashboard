"""
Data Ingestion Service
Processes incoming tick data and distributes to storage and analytics
"""

import asyncio
from typing import Dict, Any, Optional, List
from datetime import datetime
from collections import defaultdict

from app.storage.redis_client import RedisClient
from app.storage.sqlite_client import SQLiteClient
from app.services.sampler import OHLCSampler
from app.services.alert_manager import AlertManager
from app.utils.logging import get_logger

logger = get_logger(__name__)


class DataIngestionService:
    """
    Central service for processing incoming tick data
    
    Responsibilities:
    - Buffer ticks in Redis for real-time access
    - Persist ticks to SQLite (optional, configurable)
    - Update latest prices
    - Trigger OHLC sampling
    - Notify alert manager
    """
    
    def __init__(
        self,
        redis_client: RedisClient,
        sqlite_client: SQLiteClient,
        sampler: OHLCSampler,
        alert_manager: AlertManager,
        persist_ticks: bool = False,  # Set to True to persist all ticks to SQLite
    ):
        self.redis_client = redis_client
        self.sqlite_client = sqlite_client
        self.sampler = sampler
        self.alert_manager = alert_manager
        self.persist_ticks = persist_ticks
        
        # In-memory tick buffers (fallback when Redis is unavailable)
        self._tick_buffers: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
        self._max_buffer_size = 10000
        
        # Latest prices (in-memory cache)
        self._latest_prices: Dict[str, Dict[str, Any]] = {}
        
        # Statistics
        self._ticks_processed = 0
        self._ticks_persisted = 0
        self._errors = 0
        
        # Callbacks for real-time updates
        self._tick_callbacks: List[callable] = []
        self._price_callbacks: List[callable] = []
    
    @property
    def stats(self) -> Dict[str, Any]:
        """Get ingestion statistics"""
        return {
            "ticks_processed": self._ticks_processed,
            "ticks_persisted": self._ticks_persisted,
            "errors": self._errors,
            "buffer_sizes": {k: len(v) for k, v in self._tick_buffers.items()},
            "latest_prices": self._latest_prices,
        }
    
    def add_tick_callback(self, callback: callable) -> None:
        """Add a callback to be called on each tick"""
        self._tick_callbacks.append(callback)
    
    def add_price_callback(self, callback: callable) -> None:
        """Add a callback for price updates"""
        self._price_callbacks.append(callback)
    
    async def process_tick(self, tick: Dict[str, Any]) -> None:
        """
        Process an incoming tick
        
        Args:
            tick: Tick data dictionary with keys:
                - symbol: Trading symbol
                - price: Trade price
                - quantity: Trade quantity
                - timestamp: Unix timestamp in ms
                - trade_id: Exchange trade ID
                - is_buyer_maker: Boolean
        """
        try:
            symbol = tick["symbol"]
            price = tick["price"]
            quantity = tick["quantity"]
            timestamp = tick["timestamp"]
            
            self._ticks_processed += 1
            
            # 1. Update latest price
            await self._update_latest_price(symbol, price, timestamp)
            
            # 2. Buffer tick in Redis
            await self.redis_client.push_tick(symbol, tick)
            
            # 3. Add to in-memory buffer (fallback/additional)
            self._add_to_memory_buffer(symbol, tick)
            
            # 4. Update sampler with tick for OHLC aggregation
            await self.sampler.add_tick(tick)
            
            # 5. Notify alert manager
            await self.alert_manager.check_tick(tick)
            
            # 6. Persist to SQLite if enabled
            if self.persist_ticks:
                await self._persist_tick(tick)
            
            # 7. Call registered callbacks
            for callback in self._tick_callbacks:
                try:
                    if asyncio.iscoroutinefunction(callback):
                        await callback(tick)
                    else:
                        callback(tick)
                except Exception as e:
                    logger.error("Tick callback error", error=str(e))
            
        except Exception as e:
            self._errors += 1
            logger.error("Error processing tick", error=str(e), tick=tick)
    
    async def _update_latest_price(
        self,
        symbol: str,
        price: float,
        timestamp: int,
    ) -> None:
        """Update the latest price for a symbol"""
        price_data = {
            "price": price,
            "timestamp": timestamp,
        }
        
        # Update in-memory cache
        self._latest_prices[symbol] = price_data
        
        # Update Redis
        await self.redis_client.set_latest_price(symbol, price, timestamp)
        
        # Call price callbacks
        for callback in self._price_callbacks:
            try:
                if asyncio.iscoroutinefunction(callback):
                    await callback(symbol, price, timestamp)
                else:
                    callback(symbol, price, timestamp)
            except Exception as e:
                logger.error("Price callback error", error=str(e))
    
    def _add_to_memory_buffer(self, symbol: str, tick: Dict[str, Any]) -> None:
        """Add tick to in-memory buffer"""
        buffer = self._tick_buffers[symbol]
        buffer.insert(0, tick)  # Insert at beginning (newest first)
        
        # Trim buffer if too large
        if len(buffer) > self._max_buffer_size:
            self._tick_buffers[symbol] = buffer[:self._max_buffer_size]
    
    async def _persist_tick(self, tick: Dict[str, Any]) -> None:
        """Persist tick to SQLite"""
        try:
            await self.sqlite_client.insert_tick(
                symbol=tick["symbol"],
                price=tick["price"],
                quantity=tick["quantity"],
                timestamp=tick["timestamp"],
                trade_id=tick.get("trade_id"),
                is_buyer_maker=tick.get("is_buyer_maker", False),
            )
            self._ticks_persisted += 1
        except Exception as e:
            logger.error("Error persisting tick", error=str(e))
    
    def get_latest_price(self, symbol: str) -> Optional[Dict[str, Any]]:
        """Get latest price from memory cache"""
        return self._latest_prices.get(symbol)
    
    def get_all_prices(self) -> Dict[str, Dict[str, Any]]:
        """Get all latest prices"""
        return self._latest_prices.copy()
    
    def get_recent_ticks(self, symbol: str, limit: int = 100) -> List[Dict[str, Any]]:
        """Get recent ticks from memory buffer"""
        buffer = self._tick_buffers.get(symbol, [])
        return buffer[:limit]
    
    def get_tick_count(self, symbol: str) -> int:
        """Get number of buffered ticks for a symbol"""
        return len(self._tick_buffers.get(symbol, []))
    
    async def get_ticks_from_redis(
        self,
        symbol: str,
        limit: int = 100,
    ) -> List[Dict[str, Any]]:
        """Get ticks from Redis buffer"""
        return await self.redis_client.get_recent_ticks(symbol, limit)
    
    def clear_buffers(self) -> None:
        """Clear all in-memory buffers"""
        self._tick_buffers.clear()
        self._latest_prices.clear()
        logger.info("Cleared all in-memory buffers")

