"""
Correlation Analytics Module
Rolling correlation and cross-correlation analysis
"""

import numpy as np
import pandas as pd
from typing import Dict, Any, Optional, List, Tuple
from scipy import stats
from scipy.signal import correlate

from app.models.analytics import CorrelationResult, CorrelationHeatmap
from app.utils.logging import get_logger

logger = get_logger(__name__)


class CorrelationAnalytics:
    """
    Correlation analytics for pair trading
    
    Features:
    - Rolling Pearson correlation
    - Cross-correlation with lag analysis
    - Correlation heatmaps for multiple symbols
    - Correlation stability metrics
    """
    
    @staticmethod
    def compute_pearson_correlation(
        x: np.ndarray,
        y: np.ndarray,
    ) -> Tuple[float, float]:
        """
        Compute Pearson correlation coefficient
        
        Args:
            x: First series
            y: Second series
            
        Returns:
            Tuple of (correlation, p-value)
        """
        if len(x) != len(y) or len(x) < 3:
            return 0.0, 1.0
        
        try:
            corr, p_value = stats.pearsonr(x, y)
            return float(corr), float(p_value)
        except Exception as e:
            logger.error("Pearson correlation failed", error=str(e))
            return 0.0, 1.0
    
    @staticmethod
    def compute_rolling_correlation(
        x: np.ndarray,
        y: np.ndarray,
        window: int,
    ) -> np.ndarray:
        """
        Compute rolling Pearson correlation
        
        Args:
            x: First series
            y: Second series
            window: Rolling window size
            
        Returns:
            Rolling correlation array
        """
        if len(x) != len(y):
            raise ValueError("Series must have same length")
        
        if len(x) < window:
            # Not enough data points, return zeros
            return np.zeros(len(x))
        
        # Initialize result array
        rolling_corr = np.zeros(len(x))
        
        # Compute rolling correlation for each window
        for i in range(window - 1, len(x)):
            window_x = x[i - window + 1 : i + 1]
            window_y = y[i - window + 1 : i + 1]
            
            # Check if we have enough variance (at least 2 distinct values)
            if len(window_x) >= 2 and (np.std(window_x) > 1e-10 or np.std(window_y) > 1e-10):
                try:
                    corr, _ = stats.pearsonr(window_x, window_y)
                    rolling_corr[i] = float(corr) if not np.isnan(corr) else 0.0
                except Exception:
                    rolling_corr[i] = 0.0
            else:
                rolling_corr[i] = 0.0
        
        return rolling_corr
    
    @staticmethod
    def compute_cross_correlation(
        x: np.ndarray,
        y: np.ndarray,
        max_lag: int = 20,
    ) -> Dict[str, Any]:
        """
        Compute cross-correlation with lag analysis
        
        Args:
            x: First series
            y: Second series
            max_lag: Maximum lag to analyze
            
        Returns:
            Dictionary with cross-correlation results
        """
        if len(x) != len(y) or len(x) < max_lag:
            return {
                "correlations": {},
                "optimal_lag": 0,
                "max_correlation": 0.0,
            }
        
        # Normalize series
        x_norm = (x - np.mean(x)) / np.std(x)
        y_norm = (y - np.mean(y)) / np.std(y)
        
        correlations = {}
        
        for lag in range(-max_lag, max_lag + 1):
            if lag < 0:
                corr, _ = stats.pearsonr(x_norm[:lag], y_norm[-lag:])
            elif lag > 0:
                corr, _ = stats.pearsonr(x_norm[lag:], y_norm[:-lag])
            else:
                corr, _ = stats.pearsonr(x_norm, y_norm)
            
            correlations[lag] = float(corr) if not np.isnan(corr) else 0.0
        
        # Find optimal lag
        optimal_lag = max(correlations, key=lambda k: abs(correlations[k]))
        max_correlation = correlations[optimal_lag]
        
        return {
            "correlations": correlations,
            "optimal_lag": optimal_lag,
            "max_correlation": max_correlation,
        }
    
    def compute_correlation_result(
        self,
        x: np.ndarray,
        y: np.ndarray,
        symbol_1: str,
        symbol_2: str,
        window: int,
        timestamp: int,
    ) -> CorrelationResult:
        """
        Compute comprehensive correlation result
        
        Args:
            x: First series (e.g., BTC prices)
            y: Second series (e.g., ETH prices)
            symbol_1: First symbol name
            symbol_2: Second symbol name
            window: Rolling window for correlation
            timestamp: Current timestamp
            
        Returns:
            CorrelationResult with all metrics
        """
        # Current correlation
        current_corr, _ = self.compute_pearson_correlation(x, y)
        
        # Rolling correlation
        rolling_corr = self.compute_rolling_correlation(x, y, window)
        
        # Rolling correlation statistics (using valid values)
        valid_corr = rolling_corr[~np.isnan(rolling_corr)]
        if len(valid_corr) > 0:
            corr_mean = float(np.mean(valid_corr))
            corr_std = float(np.std(valid_corr))
            corr_min = float(np.min(valid_corr))
            corr_max = float(np.max(valid_corr))
        else:
            corr_mean = current_corr
            corr_std = 0.0
            corr_min = current_corr
            corr_max = current_corr
        
        # Cross-correlation
        cross_corr = self.compute_cross_correlation(x, y)
        
        return CorrelationResult(
            symbol_1=symbol_1,
            symbol_2=symbol_2,
            pearson_correlation=current_corr,
            window=window,
            correlation_mean=corr_mean,
            correlation_std=corr_std,
            correlation_min=corr_min,
            correlation_max=corr_max,
            max_lag_correlation=cross_corr.get("max_correlation"),
            optimal_lag=cross_corr.get("optimal_lag"),
            timestamp=timestamp,
        )
    
    @staticmethod
    def compute_correlation_matrix(
        data: Dict[str, np.ndarray],
    ) -> Tuple[List[str], np.ndarray]:
        """
        Compute correlation matrix for multiple symbols
        
        Args:
            data: Dictionary mapping symbol to price array
            
        Returns:
            Tuple of (symbol list, correlation matrix)
        """
        symbols = list(data.keys())
        n = len(symbols)
        
        if n < 2:
            return symbols, np.array([[1.0]])
        
        # Ensure all arrays have same length
        min_len = min(len(v) for v in data.values())
        aligned_data = {k: v[-min_len:] for k, v in data.items()}
        
        # Create correlation matrix
        matrix = np.zeros((n, n))
        
        for i, sym_i in enumerate(symbols):
            for j, sym_j in enumerate(symbols):
                if i == j:
                    matrix[i, j] = 1.0
                elif j > i:
                    corr, _ = stats.pearsonr(aligned_data[sym_i], aligned_data[sym_j])
                    matrix[i, j] = float(corr) if not np.isnan(corr) else 0.0
                    matrix[j, i] = matrix[i, j]
        
        return symbols, matrix
    
    def compute_correlation_heatmap(
        self,
        data: Dict[str, np.ndarray],
        window: int,
        timestamp: int,
    ) -> CorrelationHeatmap:
        """
        Compute correlation heatmap for multiple symbols
        
        Args:
            data: Dictionary mapping symbol to price array
            window: Window description (for reference)
            timestamp: Current timestamp
            
        Returns:
            CorrelationHeatmap model
        """
        symbols, matrix = self.compute_correlation_matrix(data)
        
        return CorrelationHeatmap(
            symbols=symbols,
            correlation_matrix=matrix.tolist(),
            window=window,
            timestamp=timestamp,
        )
    
    @staticmethod
    def compute_correlation_stability(
        rolling_correlation: np.ndarray,
        threshold: float = 0.1,
    ) -> Dict[str, Any]:
        """
        Analyze stability of correlation over time
        
        Args:
            rolling_correlation: Rolling correlation series
            threshold: Threshold for significant change
            
        Returns:
            Dictionary with stability metrics
        """
        valid = rolling_correlation[~np.isnan(rolling_correlation)]
        
        if len(valid) < 10:
            return {
                "is_stable": True,
                "volatility": 0.0,
                "sign_changes": 0,
                "breakdown_periods": 0,
            }
        
        # Correlation volatility
        volatility = float(np.std(valid))
        
        # Sign changes
        sign_changes = int(np.sum(np.diff(np.sign(valid)) != 0))
        
        # Breakdown periods (correlation near zero)
        breakdown_periods = int(np.sum(np.abs(valid) < 0.3))
        
        # Stability assessment
        is_stable = volatility < threshold and sign_changes < len(valid) * 0.1
        
        return {
            "is_stable": is_stable,
            "volatility": volatility,
            "sign_changes": sign_changes,
            "breakdown_periods": breakdown_periods,
            "breakdown_pct": breakdown_periods / len(valid) * 100,
        }
    
    @staticmethod
    def get_correlation_time_series(
        x: np.ndarray,
        y: np.ndarray,
        timestamps: np.ndarray,
        window: int,
    ) -> List[Dict[str, Any]]:
        """
        Get correlation time series for charting
        
        Args:
            x: First series
            y: Second series
            timestamps: Timestamp array
            window: Rolling window
            
        Returns:
            List of timestamp-value pairs
        """
        rolling_corr = CorrelationAnalytics.compute_rolling_correlation(x, y, window)
        
        return [
            {"timestamp": int(t), "value": float(c) if not np.isnan(c) else 0.0}
            for t, c in zip(timestamps, rolling_corr)
        ]

