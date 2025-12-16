"""
Configuration settings for the Quantitative Analytics Backend
Uses Pydantic Settings for type-safe configuration management
"""

from pydantic_settings import BaseSettings
from pydantic import Field
from typing import List
from functools import lru_cache


class Settings(BaseSettings):
    """Application configuration settings"""
    
    # Application
    app_name: str = "Gemscap Quant Analytics"
    debug: bool = False
    
    # Binance WebSocket
    binance_ws_base_url: str = "wss://stream.binance.com:9443/ws"
    symbols: List[str] = Field(default=["btcusdt", "ethusdt"])
    
    # Redis Configuration
    redis_host: str = "localhost"
    redis_port: int = 6379
    redis_db: int = 0
    redis_password: str | None = None
    
    # Redis Keys
    redis_tick_stream_prefix: str = "ticks:"
    redis_price_key_prefix: str = "price:"
    redis_analytics_key: str = "analytics:latest"
    redis_alerts_channel: str = "alerts:triggered"
    
    # SQLite Configuration
    sqlite_db_path: str = "data/quant_analytics.db"
    
    # Sampling Configuration
    tick_buffer_size: int = 10000  # Max ticks to keep in memory per symbol
    sampling_intervals: List[str] = Field(default=["1s", "1m", "5m"])
    
    # Analytics Configuration
    default_rolling_window: int = 100
    zscore_lookback: int = 100
    correlation_window: int = 50
    
    # WebSocket Server
    ws_broadcast_interval_ms: int = 500  # Broadcast interval for live updates
    
    # Backtest Configuration
    backtest_entry_zscore: float = 2.0
    backtest_exit_zscore: float = 0.0
    
    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    """Get cached settings instance"""
    return Settings()

