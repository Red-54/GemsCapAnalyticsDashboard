"""
Analytics result models for quantitative analysis outputs
"""

from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum


class RegressionMethod(str, Enum):
    """Supported regression methods"""
    OLS = "ols"
    KALMAN = "kalman"
    HUBER = "huber"
    THEIL_SEN = "theil_sen"


class PriceStats(BaseModel):
    """Price statistics model"""
    symbol: str
    window: int
    count: int
    mean: float
    std: float
    min: float
    max: float
    median: float
    vwap: Optional[float] = None
    total_volume: float
    last_price: float
    last_timestamp: int
    
    # Returns
    returns_mean: Optional[float] = None
    returns_std: Optional[float] = None
    returns_skew: Optional[float] = None
    returns_kurtosis: Optional[float] = None


class HedgeRatioResult(BaseModel):
    """Hedge ratio calculation result"""
    method: RegressionMethod
    beta: float = Field(..., description="Hedge ratio (slope)")
    alpha: float = Field(..., description="Intercept")
    r_squared: Optional[float] = Field(None, description="R-squared (OLS only)")
    std_error: Optional[float] = Field(None, description="Standard error of beta")
    t_statistic: Optional[float] = Field(None, description="T-statistic for beta")
    p_value: Optional[float] = Field(None, description="P-value for beta")
    
    # Kalman-specific
    beta_variance: Optional[float] = Field(None, description="Kalman beta variance")
    
    # Data info
    window: int
    timestamp: int
    
    class Config:
        use_enum_values = True


class KalmanState(BaseModel):
    """Kalman filter state for dynamic hedge estimation"""
    beta: float
    alpha: float
    beta_variance: float
    alpha_variance: float
    observation_noise: float
    process_noise: float
    timestamp: int


class SpreadResult(BaseModel):
    """Spread calculation result"""
    current_spread: float
    spread_mean: float
    spread_std: float
    zscore: float
    half_life: Optional[float] = Field(None, description="Mean reversion half-life in periods")
    
    # Spread series info
    window: int
    timestamp: int
    
    # Hedge ratio used
    hedge_ratio: float
    hedge_method: str


class ZScoreResult(BaseModel):
    """Z-score calculation result"""
    zscore: float
    spread: float
    spread_mean: float
    spread_std: float
    timestamp: int
    
    # Signal
    signal: str = Field(..., description="'long', 'short', or 'neutral'")
    signal_strength: float = Field(..., description="Absolute z-score value")


class ADFTestResult(BaseModel):
    """Augmented Dickey-Fuller test result"""
    test_statistic: float
    p_value: float
    used_lag: int
    n_observations: int
    critical_values: Dict[str, float] = Field(
        ..., 
        description="Critical values at 1%, 5%, 10% levels"
    )
    is_stationary: bool = Field(
        ..., 
        description="True if p-value < 0.05"
    )
    timestamp: int


class CorrelationResult(BaseModel):
    """Correlation analysis result"""
    symbol_1: str
    symbol_2: str
    pearson_correlation: float
    window: int
    
    # Rolling correlation stats
    correlation_mean: float
    correlation_std: float
    correlation_min: float
    correlation_max: float
    
    # Cross-correlation
    max_lag_correlation: Optional[float] = None
    optimal_lag: Optional[int] = None
    
    timestamp: int


class CorrelationHeatmap(BaseModel):
    """Correlation heatmap for multiple symbols"""
    symbols: List[str]
    correlation_matrix: List[List[float]]
    window: int
    timestamp: int


class BacktestTrade(BaseModel):
    """Individual trade in backtest"""
    entry_time: int
    entry_price: float
    entry_zscore: float
    exit_time: Optional[int] = None
    exit_price: Optional[float] = None
    exit_zscore: Optional[float] = None
    pnl: Optional[float] = None
    pnl_percent: Optional[float] = None
    direction: str  # 'long' or 'short'
    is_open: bool = True


class BacktestResult(BaseModel):
    """Mean reversion backtest results"""
    # Parameters
    entry_threshold: float
    exit_threshold: float
    window: int
    
    # Performance metrics
    total_trades: int
    winning_trades: int
    losing_trades: int
    win_rate: float
    
    total_pnl: float
    total_pnl_percent: float
    avg_pnl_per_trade: float
    max_drawdown: float
    
    sharpe_ratio: Optional[float] = None
    sortino_ratio: Optional[float] = None
    
    # Trade details
    trades: List[BacktestTrade]
    
    # Current state
    current_position: Optional[str] = None  # 'long', 'short', or None
    current_zscore: float
    
    timestamp: int


class AnalyticsSummary(BaseModel):
    """Summary of all analytics for dashboard"""
    # Prices
    btc_price: float
    eth_price: float
    
    # Spread & Z-score
    spread: float
    zscore: float
    spread_mean: float
    spread_std: float
    
    # Hedge ratio
    hedge_ratio: float
    hedge_method: str
    r_squared: Optional[float] = None
    
    # Stationarity
    is_stationary: bool
    adf_pvalue: float
    
    # Correlation
    correlation: float
    
    # Backtest (if available)
    backtest_pnl: Optional[float] = None
    backtest_win_rate: Optional[float] = None
    
    # Timestamp
    timestamp: int
    
    # Signal
    signal: str
    signal_strength: float


class LiveAnalyticsUpdate(BaseModel):
    """Real-time analytics update for WebSocket streaming"""
    type: str = "analytics_update"
    timestamp: int
    
    # Prices
    prices: Dict[str, float]
    
    # Core metrics
    spread: float
    zscore: float
    hedge_ratio: float
    correlation: float
    
    # Signal
    signal: str
    signal_strength: float
    
    # Alert triggers (if any)
    triggered_alerts: List[str] = []


class TimeSeriesPoint(BaseModel):
    """Single point in a time series"""
    timestamp: int
    value: float
    
    
class TimeSeriesData(BaseModel):
    """Time series data for charting"""
    name: str
    data: List[TimeSeriesPoint]
    
    
class AnalyticsTimeSeries(BaseModel):
    """Collection of time series for analytics dashboard"""
    spread: TimeSeriesData
    zscore: TimeSeriesData
    hedge_ratio: TimeSeriesData
    correlation: TimeSeriesData
    btc_price: TimeSeriesData
    eth_price: TimeSeriesData
    window: int
    timeframe: str

