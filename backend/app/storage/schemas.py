"""
Database schemas and SQL definitions
This module provides schema definitions for reference and documentation
"""

# SQL Schema Definitions

TICKS_SCHEMA = """
CREATE TABLE IF NOT EXISTS ticks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    symbol TEXT NOT NULL,
    price REAL NOT NULL,
    quantity REAL NOT NULL,
    timestamp INTEGER NOT NULL,
    trade_id TEXT,
    is_buyer_maker INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ticks_symbol_timestamp 
ON ticks(symbol, timestamp DESC);
"""

OHLC_SCHEMA_TEMPLATE = """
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
);

CREATE INDEX IF NOT EXISTS idx_ohlc_{timeframe}_symbol_timestamp 
ON ohlc_{timeframe}(symbol, timestamp DESC);
"""

ALERTS_SCHEMA = """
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
);
"""

ALERT_HISTORY_SCHEMA = """
CREATE TABLE IF NOT EXISTS alert_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    alert_id INTEGER NOT NULL,
    triggered_value REAL NOT NULL,
    triggered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    message TEXT,
    FOREIGN KEY (alert_id) REFERENCES alerts(id)
);
"""

UPLOADED_OHLC_SCHEMA = """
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
);

CREATE INDEX IF NOT EXISTS idx_uploaded_ohlc_symbol_timestamp 
ON uploaded_ohlc(symbol, timestamp DESC);
"""


# Redis Key Patterns

REDIS_KEY_PATTERNS = {
    "tick_stream": "ticks:{symbol}",  # List of recent ticks
    "price_latest": "price:{symbol}",  # Latest price for symbol
    "analytics": "analytics:{type}",  # Cached analytics results
    "ohlc_channel": "ohlc:{symbol}:{timeframe}",  # Pub/sub channel for OHLC updates
    "alerts_channel": "alerts:triggered",  # Pub/sub channel for alert notifications
}

