"""
Price Statistics Analytics Module
Computes basic and advanced price statistics
"""

import numpy as np
import pandas as pd
from typing import Dict, Any, Optional, List
from scipy import stats

from app.models.analytics import PriceStats
from app.utils.logging import get_logger

logger = get_logger(__name__)


class PriceStatistics:
    """
    Computes price statistics from OHLC or tick data
    
    Features:
    - Basic statistics (mean, std, min, max, median)
    - VWAP calculation
    - Returns analysis (mean, std, skewness, kurtosis)
    - Rolling statistics
    """
    
    @staticmethod
    def compute_from_ticks(
        ticks: List[Dict[str, Any]],
        symbol: str,
    ) -> Optional[PriceStats]:
        """
        Compute statistics from tick data
        
        Args:
            ticks: List of tick dictionaries
            symbol: Trading symbol
            
        Returns:
            PriceStats model or None if insufficient data
        """
        if not ticks or len(ticks) < 2:
            return None
        
        # Extract price and volume data
        prices = np.array([t["price"] for t in ticks])
        quantities = np.array([t["quantity"] for t in ticks])
        timestamps = np.array([t["timestamp"] for t in ticks])
        
        # Basic statistics
        mean_price = float(np.mean(prices))
        std_price = float(np.std(prices))
        min_price = float(np.min(prices))
        max_price = float(np.max(prices))
        median_price = float(np.median(prices))
        
        # VWAP
        total_volume = float(np.sum(quantities))
        vwap = float(np.sum(prices * quantities) / total_volume) if total_volume > 0 else None
        
        # Returns (percentage changes)
        returns = np.diff(prices) / prices[:-1] * 100
        
        returns_stats = {}
        if len(returns) > 2:
            returns_stats = {
                "returns_mean": float(np.mean(returns)),
                "returns_std": float(np.std(returns)),
                "returns_skew": float(stats.skew(returns)) if len(returns) > 3 else None,
                "returns_kurtosis": float(stats.kurtosis(returns)) if len(returns) > 3 else None,
            }
        
        return PriceStats(
            symbol=symbol,
            window=len(ticks),
            count=len(ticks),
            mean=mean_price,
            std=std_price,
            min=min_price,
            max=max_price,
            median=median_price,
            vwap=vwap,
            total_volume=total_volume,
            last_price=float(prices[0]),  # Assuming newest first
            last_timestamp=int(timestamps[0]),
            **returns_stats,
        )
    
    @staticmethod
    def compute_from_ohlc(
        candles: List[Dict[str, Any]],
        symbol: str,
        use_close: bool = True,
    ) -> Optional[PriceStats]:
        """
        Compute statistics from OHLC data
        
        Args:
            candles: List of OHLC dictionaries
            symbol: Trading symbol
            use_close: Use close prices (True) or typical price (False)
            
        Returns:
            PriceStats model or None if insufficient data
        """
        if not candles or len(candles) < 2:
            return None
        
        # Create DataFrame for easier manipulation
        df = pd.DataFrame(candles)
        
        # Calculate price series
        if use_close:
            prices = df["close"].values
        else:
            # Typical price: (H + L + C) / 3
            prices = (df["high"] + df["low"] + df["close"]).values / 3
        
        volumes = df["volume"].values if "volume" in df else np.zeros(len(df))
        
        # Basic statistics
        mean_price = float(np.mean(prices))
        std_price = float(np.std(prices))
        min_price = float(np.min(prices))
        max_price = float(np.max(prices))
        median_price = float(np.median(prices))
        
        # VWAP
        total_volume = float(np.sum(volumes))
        if total_volume > 0:
            vwap = float(np.sum(prices * volumes) / total_volume)
        else:
            vwap = mean_price
        
        # Returns
        returns = np.diff(prices) / prices[:-1] * 100
        
        returns_stats = {}
        if len(returns) > 2:
            returns_stats = {
                "returns_mean": float(np.mean(returns)),
                "returns_std": float(np.std(returns)),
                "returns_skew": float(stats.skew(returns)) if len(returns) > 3 else None,
                "returns_kurtosis": float(stats.kurtosis(returns)) if len(returns) > 3 else None,
            }
        
        # Get latest values
        latest_candle = candles[0]  # Assuming newest first
        
        return PriceStats(
            symbol=symbol,
            window=len(candles),
            count=len(candles),
            mean=mean_price,
            std=std_price,
            min=min_price,
            max=max_price,
            median=median_price,
            vwap=vwap,
            total_volume=total_volume,
            last_price=float(latest_candle["close"]),
            last_timestamp=int(latest_candle["timestamp"]),
            **returns_stats,
        )
    
    @staticmethod
    def compute_rolling_stats(
        prices: np.ndarray,
        window: int,
    ) -> Dict[str, np.ndarray]:
        """
        Compute rolling statistics
        
        Args:
            prices: Price array
            window: Rolling window size
            
        Returns:
            Dictionary of rolling statistics arrays
        """
        if len(prices) < window:
            return {}
        
        df = pd.Series(prices)
        
        return {
            "rolling_mean": df.rolling(window).mean().values,
            "rolling_std": df.rolling(window).std().values,
            "rolling_min": df.rolling(window).min().values,
            "rolling_max": df.rolling(window).max().values,
        }
    
    @staticmethod
    def compute_volatility(
        prices: np.ndarray,
        window: int = 20,
        annualize: bool = True,
        periods_per_year: int = 252 * 24 * 60,  # Minutes in trading year
    ) -> Dict[str, float]:
        """
        Compute volatility metrics
        
        Args:
            prices: Price array
            window: Window for rolling volatility
            annualize: Whether to annualize volatility
            periods_per_year: Number of periods in a year
            
        Returns:
            Dictionary with volatility metrics
        """
        if len(prices) < 2:
            return {}
        
        # Log returns
        log_returns = np.diff(np.log(prices))
        
        # Historical volatility
        hist_vol = float(np.std(log_returns))
        
        if annualize:
            hist_vol *= np.sqrt(periods_per_year)
        
        # Rolling volatility
        rolling_vol = None
        if len(log_returns) >= window:
            df = pd.Series(log_returns)
            rolling_std = df.rolling(window).std().iloc[-1]
            rolling_vol = float(rolling_std)
            if annualize:
                rolling_vol *= np.sqrt(periods_per_year)
        
        return {
            "historical_volatility": hist_vol,
            "rolling_volatility": rolling_vol,
            "window": window,
            "annualized": annualize,
        }
    
    @staticmethod
    def compute_returns_distribution(
        prices: np.ndarray,
    ) -> Dict[str, Any]:
        """
        Compute returns distribution statistics
        
        Args:
            prices: Price array
            
        Returns:
            Dictionary with distribution statistics
        """
        if len(prices) < 3:
            return {}
        
        returns = np.diff(prices) / prices[:-1]
        
        percentiles = [1, 5, 10, 25, 50, 75, 90, 95, 99]
        
        return {
            "mean": float(np.mean(returns)),
            "std": float(np.std(returns)),
            "skewness": float(stats.skew(returns)),
            "kurtosis": float(stats.kurtosis(returns)),
            "percentiles": {
                f"p{p}": float(np.percentile(returns, p))
                for p in percentiles
            },
            "positive_returns_pct": float(np.mean(returns > 0) * 100),
            "max_return": float(np.max(returns)),
            "min_return": float(np.min(returns)),
        }

