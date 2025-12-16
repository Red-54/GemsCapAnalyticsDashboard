"""
SQLite Client for persistent data storage
Uses WAL mode for better concurrent read/write performance
"""

import aiosqlite
import json
from typing import Any, List, Dict, Optional
from datetime import datetime
from pathlib import Path

from app.config import Settings
from app.utils.logging import get_logger

logger = get_logger(__name__)


class SQLiteClient:
    """
    Async SQLite client for persistent data storage
    
    Tables:
    - ticks: Raw tick data
    - ohlc_1s, ohlc_1m, ohlc_5m: OHLC candles at different timeframes
    - alerts: Alert rules and history
    """
    
    def __init__(self, settings: Settings):
        self.settings = settings
        self.db_path = settings.sqlite_db_path
        self._connection: Optional[aiosqlite.Connection] = None
        self._is_connected = False
    
    @property
    def is_connected(self) -> bool:
        return self._is_connected
    
    async def connect(self) -> None:
        """Establish connection to SQLite database"""
        try:
            # Ensure data directory exists
            Path(self.db_path).parent.mkdir(parents=True, exist_ok=True)
            
            self._connection = await aiosqlite.connect(self.db_path)
            
            # Enable WAL mode for better concurrent access
            await self._connection.execute("PRAGMA journal_mode=WAL")
            await self._connection.execute("PRAGMA synchronous=NORMAL")
            await self._connection.execute("PRAGMA cache_size=10000")
            
            self._is_connected = True
            logger.info("Connected to SQLite", path=self.db_path)
        except Exception as e:
            logger.error("Failed to connect to SQLite", error=str(e))
            raise
    
    async def disconnect(self) -> None:
        """Close SQLite connection"""
        if self._connection:
            await self._connection.close()
        self._is_connected = False
        logger.info("Disconnected from SQLite")
    
    async def initialize_tables(self) -> None:
        """Create database tables if they don't exist"""
        if not self._connection:
            raise RuntimeError("SQLite not connected")
        
        # Ticks table
        await self._connection.execute("""
            CREATE TABLE IF NOT EXISTS ticks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                symbol TEXT NOT NULL,
                price REAL NOT NULL,
                quantity REAL NOT NULL,
                timestamp INTEGER NOT NULL,
                trade_id TEXT,
                is_buyer_maker INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        
        # Create indexes for ticks
        await self._connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_ticks_symbol_timestamp 
            ON ticks(symbol, timestamp DESC)
        """)
        
        # OHLC tables for different timeframes
        for timeframe in ["1s", "1m", "5m"]:
            await self._connection.execute(f"""
                CREATE TABLE IF NOT EXISTS ohlc_{timeframe} (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    symbol TEXT NOT NULL,
                    timestamp INTEGER NOT NULL,
                    open REAL NOT NULL,
                    high REAL NOT NULL,
                    low REAL NOT NULL,
                    close REAL NOT NULL,
                    volume REAL NOT NULL,
                    trade_count INTEGER DEFAULT 0,
                    vwap REAL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(symbol, timestamp)
                )
            """)
            
            await self._connection.execute(f"""
                CREATE INDEX IF NOT EXISTS idx_ohlc_{timeframe}_symbol_timestamp 
                ON ohlc_{timeframe}(symbol, timestamp DESC)
            """)
        
        # Alerts table
        await self._connection.execute("""
            CREATE TABLE IF NOT EXISTS alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                rule_type TEXT NOT NULL,
                symbol TEXT,
                condition TEXT NOT NULL,
                threshold REAL NOT NULL,
                is_active INTEGER DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        
        # Alert history table
        await self._connection.execute("""
            CREATE TABLE IF NOT EXISTS alert_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                alert_id INTEGER NOT NULL,
                triggered_value REAL NOT NULL,
                triggered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                message TEXT,
                FOREIGN KEY (alert_id) REFERENCES alerts(id)
            )
        """)
        
        # Uploaded OHLC data table
        await self._connection.execute("""
            CREATE TABLE IF NOT EXISTS uploaded_ohlc (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                symbol TEXT NOT NULL,
                timestamp INTEGER NOT NULL,
                open REAL NOT NULL,
                high REAL NOT NULL,
                low REAL NOT NULL,
                close REAL NOT NULL,
                volume REAL NOT NULL,
                source TEXT DEFAULT 'upload',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(symbol, timestamp, source)
            )
        """)
        
        await self._connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_uploaded_ohlc_symbol_timestamp 
            ON uploaded_ohlc(symbol, timestamp DESC)
        """)
        
        await self._connection.commit()
        logger.info("Database tables initialized")
    
    # ==================== Tick Operations ====================
    
    async def insert_tick(
        self,
        symbol: str,
        price: float,
        quantity: float,
        timestamp: int,
        trade_id: Optional[str] = None,
        is_buyer_maker: bool = False,
    ) -> int:
        """
        Insert a tick into the database
        
        Returns:
            Inserted row ID
        """
        if not self._connection:
            raise RuntimeError("SQLite not connected")
        
        cursor = await self._connection.execute(
            """
            INSERT INTO ticks (symbol, price, quantity, timestamp, trade_id, is_buyer_maker)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (symbol, price, quantity, timestamp, trade_id, int(is_buyer_maker)),
        )
        await self._connection.commit()
        return cursor.lastrowid
    
    async def get_ticks(
        self,
        symbol: str,
        limit: int = 100,
        start_time: Optional[int] = None,
        end_time: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        """Get ticks for a symbol"""
        if not self._connection:
            raise RuntimeError("SQLite not connected")
        
        query = "SELECT * FROM ticks WHERE symbol = ?"
        params: List[Any] = [symbol]
        
        if start_time:
            query += " AND timestamp >= ?"
            params.append(start_time)
        if end_time:
            query += " AND timestamp <= ?"
            params.append(end_time)
        
        query += " ORDER BY timestamp DESC LIMIT ?"
        params.append(limit)
        
        cursor = await self._connection.execute(query, params)
        rows = await cursor.fetchall()
        columns = [description[0] for description in cursor.description]
        
        return [dict(zip(columns, row)) for row in rows]
    
    # ==================== OHLC Operations ====================
    
    async def insert_ohlc(
        self,
        timeframe: str,
        symbol: str,
        timestamp: int,
        open_price: float,
        high: float,
        low: float,
        close: float,
        volume: float,
        trade_count: int = 0,
        vwap: Optional[float] = None,
    ) -> int:
        """
        Insert or update an OHLC candle
        
        Returns:
            Inserted/updated row ID
        """
        if not self._connection:
            raise RuntimeError("SQLite not connected")
        
        table = f"ohlc_{timeframe}"
        
        cursor = await self._connection.execute(
            f"""
            INSERT INTO {table} (symbol, timestamp, open, high, low, close, volume, trade_count, vwap)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(symbol, timestamp) DO UPDATE SET
                high = MAX({table}.high, excluded.high),
                low = MIN({table}.low, excluded.low),
                close = excluded.close,
                volume = {table}.volume + excluded.volume,
                trade_count = {table}.trade_count + excluded.trade_count,
                vwap = excluded.vwap
            """,
            (symbol, timestamp, open_price, high, low, close, volume, trade_count, vwap),
        )
        await self._connection.commit()
        return cursor.lastrowid
    
    async def get_ohlc(
        self,
        timeframe: str,
        symbol: str,
        limit: int = 500,
        start_time: Optional[int] = None,
        end_time: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        """Get OHLC candles for a symbol"""
        if not self._connection:
            raise RuntimeError("SQLite not connected")
        
        table = f"ohlc_{timeframe}"
        query = f"SELECT * FROM {table} WHERE symbol = ?"
        params: List[Any] = [symbol]
        
        if start_time:
            query += " AND timestamp >= ?"
            params.append(start_time)
        if end_time:
            query += " AND timestamp <= ?"
            params.append(end_time)
        
        query += " ORDER BY timestamp DESC LIMIT ?"
        params.append(limit)
        
        cursor = await self._connection.execute(query, params)
        rows = await cursor.fetchall()
        columns = [description[0] for description in cursor.description]
        
        return [dict(zip(columns, row)) for row in rows]
    
    async def get_latest_ohlc(self, timeframe: str, symbol: str) -> Optional[Dict[str, Any]]:
        """Get the most recent OHLC candle"""
        candles = await self.get_ohlc(timeframe, symbol, limit=1)
        return candles[0] if candles else None
    
    # ==================== Uploaded OHLC Operations ====================
    
    async def insert_uploaded_ohlc(
        self,
        symbol: str,
        timestamp: int,
        open_price: float,
        high: float,
        low: float,
        close: float,
        volume: float,
        source: str = "upload",
    ) -> int:
        """Insert uploaded OHLC data"""
        if not self._connection:
            raise RuntimeError("SQLite not connected")
        
        cursor = await self._connection.execute(
            """
            INSERT OR REPLACE INTO uploaded_ohlc (symbol, timestamp, open, high, low, close, volume, source)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (symbol, timestamp, open_price, high, low, close, volume, source),
        )
        await self._connection.commit()
        return cursor.lastrowid
    
    async def bulk_insert_uploaded_ohlc(self, rows: List[Dict[str, Any]], source: str = "upload") -> int:
        """Bulk insert uploaded OHLC data"""
        if not self._connection:
            raise RuntimeError("SQLite not connected")
        
        data = [
            (
                row["symbol"],
                row["timestamp"],
                row["open"],
                row["high"],
                row["low"],
                row["close"],
                row["volume"],
                source,
            )
            for row in rows
        ]
        
        await self._connection.executemany(
            """
            INSERT OR REPLACE INTO uploaded_ohlc (symbol, timestamp, open, high, low, close, volume, source)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            data,
        )
        await self._connection.commit()
        return len(data)
    
    async def get_uploaded_ohlc(
        self,
        symbol: str,
        limit: int = 500,
        start_time: Optional[int] = None,
        end_time: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        """Get uploaded OHLC data"""
        if not self._connection:
            raise RuntimeError("SQLite not connected")
        
        query = "SELECT * FROM uploaded_ohlc WHERE symbol = ?"
        params: List[Any] = [symbol]
        
        if start_time:
            query += " AND timestamp >= ?"
            params.append(start_time)
        if end_time:
            query += " AND timestamp <= ?"
            params.append(end_time)
        
        query += " ORDER BY timestamp DESC LIMIT ?"
        params.append(limit)
        
        cursor = await self._connection.execute(query, params)
        rows = await cursor.fetchall()
        columns = [description[0] for description in cursor.description]
        
        return [dict(zip(columns, row)) for row in rows]
    
    # ==================== Alert Operations ====================
    
    async def create_alert(
        self,
        name: str,
        rule_type: str,
        condition: str,
        threshold: float,
        symbol: Optional[str] = None,
    ) -> int:
        """Create a new alert rule"""
        if not self._connection:
            raise RuntimeError("SQLite not connected")
        
        cursor = await self._connection.execute(
            """
            INSERT INTO alerts (name, rule_type, symbol, condition, threshold)
            VALUES (?, ?, ?, ?, ?)
            """,
            (name, rule_type, symbol, condition, threshold),
        )
        await self._connection.commit()
        return cursor.lastrowid
    
    async def get_alerts(self, active_only: bool = True) -> List[Dict[str, Any]]:
        """Get all alert rules"""
        if not self._connection:
            raise RuntimeError("SQLite not connected")
        
        query = "SELECT * FROM alerts"
        if active_only:
            query += " WHERE is_active = 1"
        query += " ORDER BY created_at DESC"
        
        cursor = await self._connection.execute(query)
        rows = await cursor.fetchall()
        columns = [description[0] for description in cursor.description]
        
        return [dict(zip(columns, row)) for row in rows]
    
    async def get_alert(self, alert_id: int) -> Optional[Dict[str, Any]]:
        """Get a specific alert by ID"""
        if not self._connection:
            raise RuntimeError("SQLite not connected")
        
        cursor = await self._connection.execute(
            "SELECT * FROM alerts WHERE id = ?",
            (alert_id,),
        )
        row = await cursor.fetchone()
        if row:
            columns = [description[0] for description in cursor.description]
            return dict(zip(columns, row))
        return None
    
    async def update_alert(self, alert_id: int, **kwargs) -> bool:
        """Update an alert rule"""
        if not self._connection:
            raise RuntimeError("SQLite not connected")
        
        allowed_fields = ["name", "rule_type", "symbol", "condition", "threshold", "is_active"]
        updates = {k: v for k, v in kwargs.items() if k in allowed_fields}
        
        if not updates:
            return False
        
        set_clause = ", ".join(f"{k} = ?" for k in updates.keys())
        values = list(updates.values()) + [alert_id]
        
        await self._connection.execute(
            f"UPDATE alerts SET {set_clause}, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            values,
        )
        await self._connection.commit()
        return True
    
    async def delete_alert(self, alert_id: int) -> bool:
        """Delete an alert rule"""
        if not self._connection:
            raise RuntimeError("SQLite not connected")
        
        cursor = await self._connection.execute(
            "DELETE FROM alerts WHERE id = ?",
            (alert_id,),
        )
        await self._connection.commit()
        return cursor.rowcount > 0
    
    async def record_alert_trigger(
        self,
        alert_id: int,
        triggered_value: float,
        message: Optional[str] = None,
    ) -> int:
        """Record an alert trigger event"""
        if not self._connection:
            raise RuntimeError("SQLite not connected")
        
        cursor = await self._connection.execute(
            """
            INSERT INTO alert_history (alert_id, triggered_value, message)
            VALUES (?, ?, ?)
            """,
            (alert_id, triggered_value, message),
        )
        await self._connection.commit()
        return cursor.lastrowid
    
    async def get_alert_history(
        self,
        alert_id: Optional[int] = None,
        limit: int = 100,
    ) -> List[Dict[str, Any]]:
        """Get alert trigger history"""
        if not self._connection:
            raise RuntimeError("SQLite not connected")
        
        query = "SELECT * FROM alert_history"
        params: List[Any] = []
        
        if alert_id:
            query += " WHERE alert_id = ?"
            params.append(alert_id)
        
        query += " ORDER BY triggered_at DESC LIMIT ?"
        params.append(limit)
        
        cursor = await self._connection.execute(query, params)
        rows = await cursor.fetchall()
        columns = [description[0] for description in cursor.description]
        
        return [dict(zip(columns, row)) for row in rows]

