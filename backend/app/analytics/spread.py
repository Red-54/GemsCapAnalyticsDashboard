"""
Spread Analytics Module
Computes spread, z-score, and half-life for pair trading
"""

import numpy as np
import pandas as pd
from typing import Dict, Any, Optional, List
from scipy import stats

from app.models.analytics import SpreadResult, ZScoreResult
from app.analytics.regression import RegressionAnalytics, RegressionMethod
from app.utils.logging import get_logger

logger = get_logger(__name__)


class SpreadAnalytics:
    """
    Spread analytics for statistical arbitrage
    
    Features:
    - Spread calculation (y - beta * x)
    - Z-score computation
    - Half-life estimation (mean reversion speed)
    - Rolling spread statistics
    """
    
    def __init__(self):
        self.regression = RegressionAnalytics()
        
        # Cache for incremental updates
        self._spread_history: List[float] = []
        self._max_history = 10000
    
    def compute_spread(
        self,
        x: np.ndarray,
        y: np.ndarray,
        beta: Optional[float] = None,
        method: RegressionMethod = RegressionMethod.OLS,
    ) -> np.ndarray:
        """
        Compute spread series
        
        Spread = y - beta * x
        
        Args:
            x: Independent variable (e.g., BTC prices)
            y: Dependent variable (e.g., ETH prices)
            beta: Hedge ratio (computed if None)
            method: Regression method for hedge ratio
            
        Returns:
            Spread series as numpy array
        """
        if beta is None:
            # Compute hedge ratio
            result = self.regression.compute_hedge_ratio(
                x, y, method, len(x), 0
            )
            beta = result.beta
        
        return y - beta * x
    
    def compute_zscore(
        self,
        spread: np.ndarray,
        window: int,
    ) -> np.ndarray:
        """
        Compute rolling z-score of spread
        
        Z = (spread - rolling_mean) / rolling_std
        
        Args:
            spread: Spread series
            window: Rolling window size
            
        Returns:
            Z-score series
        """
        if len(spread) < window:
            # Use all available data if window is larger
            mean = np.mean(spread)
            std = np.std(spread)
            return (spread - mean) / std if std > 0 else np.zeros_like(spread)
        
        df = pd.Series(spread)
        rolling_mean = df.rolling(window).mean()
        rolling_std = df.rolling(window).std()
        
        zscore = (df - rolling_mean) / rolling_std
        return zscore.fillna(0).values
    
    def compute_half_life(
        self,
        spread: np.ndarray,
    ) -> Optional[float]:
        """
        Compute half-life of mean reversion
        
        Uses OLS regression on spread changes:
        ΔS_t = λ * S_{t-1} + ε
        Half-life = -ln(2) / λ
        
        Args:
            spread: Spread series
            
        Returns:
            Half-life in periods, or None if not mean-reverting
        """
        if len(spread) < 3:
            return None
        
        # Lagged spread
        spread_lag = spread[:-1]
        spread_diff = np.diff(spread)
        
        # Remove any NaN values
        mask = ~(np.isnan(spread_lag) | np.isnan(spread_diff))
        spread_lag = spread_lag[mask]
        spread_diff = spread_diff[mask]
        
        if len(spread_lag) < 2:
            return None
        
        # OLS regression
        X = np.column_stack([np.ones(len(spread_lag)), spread_lag])
        try:
            coefficients = np.linalg.lstsq(X, spread_diff, rcond=None)[0]
            lambda_coef = coefficients[1]
            
            # Half-life = -ln(2) / lambda
            if lambda_coef >= 0:
                return None  # Not mean-reverting
            
            half_life = -np.log(2) / lambda_coef
            return float(half_life) if half_life > 0 else None
            
        except Exception as e:
            logger.error("Half-life computation failed", error=str(e))
            return None
    
    def compute_spread_analytics(
        self,
        x: np.ndarray,
        y: np.ndarray,
        window: int,
        timestamp: int,
        method: RegressionMethod = RegressionMethod.OLS,
    ) -> SpreadResult:
        """
        Compute comprehensive spread analytics
        
        Args:
            x: Independent variable array (e.g., BTC prices)
            y: Dependent variable array (e.g., ETH prices)
            window: Rolling window for z-score
            timestamp: Current timestamp
            method: Regression method for hedge ratio
            
        Returns:
            SpreadResult with all metrics
        """
        # Get hedge ratio
        hedge_result = self.regression.compute_hedge_ratio(
            x, y, method, len(x), timestamp
        )
        beta = hedge_result.beta
        
        # Compute spread
        spread = self.compute_spread(x, y, beta)
        
        # Compute z-score series
        zscore_series = self.compute_zscore(spread, window)
        
        # Current values
        current_spread = float(spread[-1])
        current_zscore = float(zscore_series[-1])
        
        # Spread statistics
        spread_mean = float(np.mean(spread[-window:] if len(spread) >= window else spread))
        spread_std = float(np.std(spread[-window:] if len(spread) >= window else spread))
        
        # Half-life
        half_life = self.compute_half_life(spread)
        
        return SpreadResult(
            current_spread=current_spread,
            spread_mean=spread_mean,
            spread_std=spread_std,
            zscore=current_zscore,
            half_life=half_life,
            window=window,
            timestamp=timestamp,
            hedge_ratio=beta,
            hedge_method=method.value,
        )
    
    def compute_zscore_result(
        self,
        x: np.ndarray,
        y: np.ndarray,
        beta: float,
        window: int,
        timestamp: int,
    ) -> ZScoreResult:
        """
        Compute z-score result with signal
        
        Args:
            x: Independent variable array
            y: Dependent variable array
            beta: Hedge ratio
            window: Rolling window
            timestamp: Current timestamp
            
        Returns:
            ZScoreResult with signal
        """
        spread = self.compute_spread(x, y, beta)
        zscore_series = self.compute_zscore(spread, window)
        
        current_spread = float(spread[-1])
        current_zscore = float(zscore_series[-1])
        spread_mean = float(np.mean(spread[-window:] if len(spread) >= window else spread))
        spread_std = float(np.std(spread[-window:] if len(spread) >= window else spread))
        
        # Determine signal
        if current_zscore > 2:
            signal = "short"  # Short the spread (expect reversion down)
        elif current_zscore < -2:
            signal = "long"  # Long the spread (expect reversion up)
        else:
            signal = "neutral"
        
        return ZScoreResult(
            zscore=current_zscore,
            spread=current_spread,
            spread_mean=spread_mean,
            spread_std=spread_std,
            timestamp=timestamp,
            signal=signal,
            signal_strength=abs(current_zscore),
        )
    
    def get_spread_time_series(
        self,
        x: np.ndarray,
        y: np.ndarray,
        timestamps: np.ndarray,
        beta: float,
        window: int,
    ) -> Dict[str, List[Dict[str, Any]]]:
        """
        Get spread and z-score time series for charting
        
        Args:
            x: Independent variable array
            y: Dependent variable array
            timestamps: Timestamp array
            beta: Hedge ratio
            window: Rolling window
            
        Returns:
            Dictionary with spread and zscore time series
        """
        spread = self.compute_spread(x, y, beta)
        zscore_series = self.compute_zscore(spread, window)
        
        return {
            "spread": [
                {"timestamp": int(t), "value": float(s)}
                for t, s in zip(timestamps, spread)
            ],
            "zscore": [
                {"timestamp": int(t), "value": float(z)}
                for t, z in zip(timestamps, zscore_series)
            ],
        }
    
    @staticmethod
    def compute_spread_statistics(
        spread: np.ndarray,
    ) -> Dict[str, float]:
        """
        Compute detailed spread statistics
        
        Args:
            spread: Spread series
            
        Returns:
            Dictionary of statistics
        """
        return {
            "mean": float(np.mean(spread)),
            "std": float(np.std(spread)),
            "min": float(np.min(spread)),
            "max": float(np.max(spread)),
            "median": float(np.median(spread)),
            "skewness": float(stats.skew(spread)) if len(spread) > 3 else 0.0,
            "kurtosis": float(stats.kurtosis(spread)) if len(spread) > 3 else 0.0,
            "range": float(np.max(spread) - np.min(spread)),
            "positive_pct": float(np.mean(spread > 0) * 100),
        }

