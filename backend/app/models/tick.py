"""
Tick data models for real-time trade data
"""

from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class TickBase(BaseModel):
    """Base tick model with common fields"""
    symbol: str = Field(..., description="Trading symbol (e.g., 'btcusdt')")
    price: float = Field(..., gt=0, description="Trade price")
    quantity: float = Field(..., gt=0, description="Trade quantity/size")
    timestamp: int = Field(..., description="Unix timestamp in milliseconds")


class TickCreate(TickBase):
    """Model for creating a new tick"""
    trade_id: Optional[str] = Field(None, description="Exchange trade ID")
    is_buyer_maker: bool = Field(False, description="True if buyer was the maker")


class Tick(TickBase):
    """Full tick model with database fields"""
    id: int = Field(..., description="Database ID")
    trade_id: Optional[str] = None
    is_buyer_maker: bool = False
    created_at: datetime = Field(default_factory=datetime.now)
    
    class Config:
        from_attributes = True


class TickResponse(BaseModel):
    """Response model for tick data"""
    symbol: str
    price: float
    quantity: float
    timestamp: int
    trade_id: Optional[str] = None
    is_buyer_maker: bool = False


class TickStreamData(BaseModel):
    """Model for tick data from Binance WebSocket stream"""
    e: str = Field(..., alias="eventType", description="Event type")
    E: int = Field(..., alias="eventTime", description="Event time")
    s: str = Field(..., alias="symbol", description="Symbol")
    t: int = Field(..., alias="tradeId", description="Trade ID")
    p: str = Field(..., alias="price", description="Price")
    q: str = Field(..., alias="quantity", description="Quantity")
    b: int = Field(..., alias="buyerOrderId", description="Buyer order ID")
    a: int = Field(..., alias="sellerOrderId", description="Seller order ID")
    T: int = Field(..., alias="tradeTime", description="Trade time")
    m: bool = Field(..., alias="isBuyerMaker", description="Is buyer maker")
    M: bool = Field(..., alias="ignore", description="Ignore field")
    
    class Config:
        populate_by_name = True


class PriceUpdate(BaseModel):
    """Model for real-time price updates"""
    symbol: str
    price: float
    timestamp: int
    change_24h: Optional[float] = None
    change_percent_24h: Optional[float] = None


class TickBuffer(BaseModel):
    """Model for buffered tick data"""
    symbol: str
    ticks: list[TickResponse]
    count: int
    oldest_timestamp: Optional[int] = None
    newest_timestamp: Optional[int] = None

