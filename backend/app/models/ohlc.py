"""
OHLC (Open-High-Low-Close) candle data models
"""

from pydantic import BaseModel, Field, field_validator
from typing import Optional, List
from datetime import datetime
from enum import Enum


class Timeframe(str, Enum):
    """Supported OHLC timeframes"""
    ONE_SECOND = "1s"
    ONE_MINUTE = "1m"
    FIVE_MINUTES = "5m"


class OHLCBase(BaseModel):
    """Base OHLC model with common fields"""
    symbol: str = Field(..., description="Trading symbol")
    timestamp: int = Field(..., description="Candle open time (Unix ms)")
    open: float = Field(..., gt=0, description="Opening price")
    high: float = Field(..., gt=0, description="Highest price")
    low: float = Field(..., gt=0, description="Lowest price")
    close: float = Field(..., gt=0, description="Closing price")
    volume: float = Field(..., ge=0, description="Total volume")


class OHLCCreate(OHLCBase):
    """Model for creating a new OHLC candle"""
    trade_count: int = Field(0, ge=0, description="Number of trades")
    vwap: Optional[float] = Field(None, description="Volume-weighted average price")


class OHLC(OHLCBase):
    """Full OHLC model with database fields"""
    id: int = Field(..., description="Database ID")
    trade_count: int = 0
    vwap: Optional[float] = None
    created_at: datetime = Field(default_factory=datetime.now)
    
    class Config:
        from_attributes = True


class OHLCResponse(BaseModel):
    """Response model for OHLC data"""
    symbol: str
    timestamp: int
    open: float
    high: float
    low: float
    close: float
    volume: float
    trade_count: int = 0
    vwap: Optional[float] = None
    
    # Computed fields for convenience
    @property
    def datetime_str(self) -> str:
        return datetime.fromtimestamp(self.timestamp / 1000).isoformat()


class OHLCUpload(BaseModel):
    """Model for uploading OHLC data from CSV"""
    symbol: str = Field(..., description="Trading symbol")
    timestamp: int = Field(..., description="Candle timestamp (Unix ms)")
    open: float = Field(..., gt=0)
    high: float = Field(..., gt=0)
    low: float = Field(..., gt=0)
    close: float = Field(..., gt=0)
    volume: float = Field(..., ge=0)
    
    @field_validator("timestamp")
    @classmethod
    def validate_timestamp(cls, v: int) -> int:
        """Ensure timestamp is in milliseconds"""
        # If timestamp looks like seconds (before year 2100 in seconds)
        if v < 4102444800:
            return v * 1000
        return v


class OHLCBulkUpload(BaseModel):
    """Model for bulk OHLC upload"""
    symbol: str = Field(..., description="Trading symbol for all rows")
    data: List[OHLCUpload] = Field(..., description="List of OHLC data")


class OHLCQuery(BaseModel):
    """Query parameters for OHLC data"""
    symbol: str
    timeframe: Timeframe = Timeframe.ONE_MINUTE
    limit: int = Field(500, ge=1, le=5000)
    start_time: Optional[int] = None
    end_time: Optional[int] = None


class CandleUpdate(BaseModel):
    """Model for real-time candle updates"""
    symbol: str
    timeframe: str
    timestamp: int
    open: float
    high: float
    low: float
    close: float
    volume: float
    is_closed: bool = False  # True when candle is complete

