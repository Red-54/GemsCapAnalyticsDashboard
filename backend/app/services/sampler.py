"""
OHLC Sampler Service
Aggregates tick data into OHLC candles at different timeframes
"""

import asyncio
from typing import Dict, Any, Optional, List, Callable
from datetime import datetime
from collections import defaultdict
import time

from app.storage.redis_client import RedisClient
from app.storage.sqlite_client import SQLiteClient
from app.utils.logging import get_logger

logger = get_logger(__name__)


class CandleBuilder:
    """
    Builds a single OHLC candle from ticks
    """
    
    def __init__(self, symbol: str, timestamp: int, timeframe_ms: int):
        self.symbol = symbol
        self.timestamp = timestamp  # Candle open time
        self.timeframe_ms = timeframe_ms
        
        self.open: Optional[float] = None
        self.high: Optional[float] = None
        self.low: Optional[float] = None
        self.close: Optional[float] = None
        self.volume: float = 0.0
        self.trade_count: int = 0
        self.vwap_numerator: float = 0.0  # Sum of price * volume
    
    def add_tick(self, price: float, quantity: float) -> None:
        """Add a tick to the candle"""
        if self.open is None:
            self.open = price
            self.high = price
            self.low = price
        
        self.high = max(self.high, price)
        self.low = min(self.low, price)
        self.close = price
        self.volume += quantity
        self.trade_count += 1
        self.vwap_numerator += price * quantity
    
    @property
    def vwap(self) -> Optional[float]:
        """Calculate VWAP"""
        if self.volume > 0:
            return self.vwap_numerator / self.volume
        return None
    
    @property
    def is_valid(self) -> bool:
        """Check if candle has data"""
        return self.open is not None
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary"""
        return {
            "symbol": self.symbol,
            "timestamp": self.timestamp,
            "open": self.open,
            "high": self.high,
            "low": self.low,
            "close": self.close,
            "volume": self.volume,
            "trade_count": self.trade_count,
            "vwap": self.vwap,
        }


class OHLCSampler:
    """
    Aggregates tick data into OHLC candles at multiple timeframes
    
    Supported timeframes:
    - 1s (1000ms)
    - 1m (60000ms)
    - 5m (300000ms)
    """
    
    TIMEFRAME_MS = {
        "1s": 1000,
        "1m": 60000,
        "5m": 300000,
    }
    
    def __init__(
        self,
        sqlite_client: SQLiteClient,
        redis_client: RedisClient,
    ):
        self.sqlite_client = sqlite_client
        self.redis_client = redis_client
        
        # Active candle builders per symbol and timeframe
        # Structure: {symbol: {timeframe: CandleBuilder}}
        self._candles: Dict[str, Dict[str, CandleBuilder]] = defaultdict(dict)
        
        # Completed candles waiting to be persisted
        self._pending_candles: List[Dict[str, Any]] = []
        
        # Callbacks for new candles
        self._candle_callbacks: List[Callable] = []
        
        # Statistics
        self._candles_created = defaultdict(int)
        self._ticks_sampled = 0
    
    @property
    def stats(self) -> Dict[str, Any]:
        """Get sampler statistics"""
        return {
            "candles_created": dict(self._candles_created),
            "ticks_sampled": self._ticks_sampled,
            "pending_candles": len(self._pending_candles),
            "active_candles": {
                symbol: list(timeframes.keys())
                for symbol, timeframes in self._candles.items()
            },
        }
    
    def add_candle_callback(self, callback: Callable) -> None:
        """Add callback for completed candles"""
        self._candle_callbacks.append(callback)
    
    def _get_candle_timestamp(self, tick_timestamp: int, timeframe_ms: int) -> int:
        """
        Calculate the candle open timestamp for a tick
        
        Args:
            tick_timestamp: Tick timestamp in milliseconds
            timeframe_ms: Timeframe duration in milliseconds
            
        Returns:
            Candle open timestamp (floored to timeframe)
        """
        return (tick_timestamp // timeframe_ms) * timeframe_ms
    
    async def add_tick(self, tick: Dict[str, Any]) -> None:
        """
        Add a tick and update all relevant candles
        
        Args:
            tick: Tick data dictionary
        """
        symbol = tick["symbol"]
        price = tick["price"]
        quantity = tick["quantity"]
        timestamp = tick["timestamp"]
        
        self._ticks_sampled += 1
        
        # Update candles for each timeframe
        for timeframe, timeframe_ms in self.TIMEFRAME_MS.items():
            await self._update_candle(
                symbol=symbol,
                price=price,
                quantity=quantity,
                tick_timestamp=timestamp,
                timeframe=timeframe,
                timeframe_ms=timeframe_ms,
            )
    
    async def _update_candle(
        self,
        symbol: str,
        price: float,
        quantity: float,
        tick_timestamp: int,
        timeframe: str,
        timeframe_ms: int,
    ) -> None:
        """Update or create candle for a specific timeframe"""
        candle_timestamp = self._get_candle_timestamp(tick_timestamp, timeframe_ms)
        
        # Get current candle for this symbol/timeframe
        current_candle = self._candles[symbol].get(timeframe)
        
        # Check if we need a new candle
        if current_candle is None or current_candle.timestamp != candle_timestamp:
            # Finalize previous candle if it exists and is valid
            if current_candle is not None and current_candle.is_valid:
                await self._finalize_candle(current_candle, timeframe)
            
            # Create new candle
            current_candle = CandleBuilder(
                symbol=symbol,
                timestamp=candle_timestamp,
                timeframe_ms=timeframe_ms,
            )
            self._candles[symbol][timeframe] = current_candle
        
        # Add tick to current candle
        current_candle.add_tick(price, quantity)
    
    async def _finalize_candle(self, candle: CandleBuilder, timeframe: str) -> None:
        """
        Finalize and persist a completed candle
        
        Args:
            candle: Completed candle builder
            timeframe: Timeframe string (1s, 1m, 5m)
        """
        if not candle.is_valid:
            return
        
        candle_data = candle.to_dict()
        candle_data["timeframe"] = timeframe
        candle_data["is_closed"] = True
        
        try:
            # Persist to SQLite
            await self.sqlite_client.insert_ohlc(
                timeframe=timeframe,
                symbol=candle.symbol,
                timestamp=candle.timestamp,
                open_price=candle.open,
                high=candle.high,
                low=candle.low,
                close=candle.close,
                volume=candle.volume,
                trade_count=candle.trade_count,
                vwap=candle.vwap,
            )
            
            # Publish to Redis for real-time updates
            await self.redis_client.publish_ohlc(
                symbol=candle.symbol,
                timeframe=timeframe,
                ohlc_data=candle_data,
            )
            
            # Update statistics
            self._candles_created[f"{candle.symbol}_{timeframe}"] += 1
            
            # Call callbacks
            for callback in self._candle_callbacks:
                try:
                    if asyncio.iscoroutinefunction(callback):
                        await callback(candle_data)
                    else:
                        callback(candle_data)
                except Exception as e:
                    logger.error("Candle callback error", error=str(e))
            
            logger.debug(
                "Candle finalized",
                symbol=candle.symbol,
                timeframe=timeframe,
                timestamp=candle.timestamp,
                close=candle.close,
            )
            
        except Exception as e:
            logger.error(
                "Error finalizing candle",
                error=str(e),
                symbol=candle.symbol,
                timeframe=timeframe,
            )
    
    def get_current_candle(
        self,
        symbol: str,
        timeframe: str,
    ) -> Optional[Dict[str, Any]]:
        """
        Get the current (incomplete) candle for a symbol/timeframe
        
        Args:
            symbol: Trading symbol
            timeframe: Timeframe string
            
        Returns:
            Current candle data or None
        """
        candle = self._candles.get(symbol, {}).get(timeframe)
        if candle and candle.is_valid:
            data = candle.to_dict()
            data["timeframe"] = timeframe
            data["is_closed"] = False
            return data
        return None
    
    def get_all_current_candles(self, symbol: str) -> Dict[str, Dict[str, Any]]:
        """Get all current candles for a symbol"""
        result = {}
        for timeframe in self.TIMEFRAME_MS.keys():
            candle = self.get_current_candle(symbol, timeframe)
            if candle:
                result[timeframe] = candle
        return result
    
    async def flush_all_candles(self) -> None:
        """Flush all pending candles to storage"""
        for symbol, timeframes in self._candles.items():
            for timeframe, candle in timeframes.items():
                if candle.is_valid:
                    await self._finalize_candle(candle, timeframe)
        
        self._candles.clear()
        logger.info("Flushed all candles")
    
    async def get_historical_candles(
        self,
        symbol: str,
        timeframe: str,
        limit: int = 500,
        start_time: Optional[int] = None,
        end_time: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        """Get historical candles from SQLite"""
        candles = await self.sqlite_client.get_ohlc(
            timeframe=timeframe,
            symbol=symbol,
            limit=limit,
            start_time=start_time,
            end_time=end_time,
        )
        
        # Add current (incomplete) candle if within range
        current = self.get_current_candle(symbol, timeframe)
        if current:
            if not start_time or current["timestamp"] >= start_time:
                if not end_time or current["timestamp"] <= end_time:
                    candles.insert(0, current)
        
        return candles

