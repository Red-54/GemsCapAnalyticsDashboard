"""
Alert models for rule-based notifications
"""

from pydantic import BaseModel, Field, field_validator
from typing import Optional, List
from datetime import datetime
from enum import Enum


class AlertRuleType(str, Enum):
    """Types of alert rules"""
    ZSCORE_ABOVE = "zscore_above"
    ZSCORE_BELOW = "zscore_below"
    PRICE_ABOVE = "price_above"
    PRICE_BELOW = "price_below"
    SPREAD_ABOVE = "spread_above"
    SPREAD_BELOW = "spread_below"
    CORRELATION_BELOW = "correlation_below"
    VOLUME_SPIKE = "volume_spike"


class AlertCondition(str, Enum):
    """Alert conditions"""
    GREATER_THAN = "gt"
    LESS_THAN = "lt"
    GREATER_EQUAL = "gte"
    LESS_EQUAL = "lte"
    EQUALS = "eq"
    CROSSES_ABOVE = "crosses_above"
    CROSSES_BELOW = "crosses_below"


class AlertRule(BaseModel):
    """Alert rule configuration"""
    rule_type: AlertRuleType
    condition: AlertCondition
    threshold: float
    symbol: Optional[str] = None  # Optional for pair-based metrics


class AlertBase(BaseModel):
    """Base alert model"""
    name: str = Field(..., min_length=1, max_length=100, description="Alert name")
    rule_type: AlertRuleType = Field(..., description="Type of alert rule")
    condition: AlertCondition = Field(..., description="Alert condition")
    threshold: float = Field(..., description="Threshold value")
    symbol: Optional[str] = Field(None, description="Symbol (optional for pair metrics)")


class AlertCreate(AlertBase):
    """Model for creating a new alert"""
    pass


class AlertUpdate(BaseModel):
    """Model for updating an alert"""
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    rule_type: Optional[AlertRuleType] = None
    condition: Optional[AlertCondition] = None
    threshold: Optional[float] = None
    symbol: Optional[str] = None
    is_active: Optional[bool] = None


class Alert(AlertBase):
    """Full alert model with database fields"""
    id: int = Field(..., description="Database ID")
    is_active: bool = True
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)
    
    class Config:
        from_attributes = True


class AlertResponse(BaseModel):
    """Response model for alert data"""
    id: int
    name: str
    rule_type: str
    condition: str
    threshold: float
    symbol: Optional[str] = None
    is_active: bool
    created_at: str
    updated_at: str


class AlertTrigger(BaseModel):
    """Model for a triggered alert"""
    alert_id: int
    alert_name: str
    rule_type: str
    condition: str
    threshold: float
    triggered_value: float
    symbol: Optional[str] = None
    message: str
    triggered_at: datetime = Field(default_factory=datetime.now)


class AlertHistoryItem(BaseModel):
    """Model for alert history item"""
    id: int
    alert_id: int
    triggered_value: float
    triggered_at: datetime
    message: Optional[str] = None
    
    class Config:
        from_attributes = True


class AlertsListResponse(BaseModel):
    """Response model for listing alerts"""
    alerts: List[AlertResponse]
    total: int
    active_count: int

