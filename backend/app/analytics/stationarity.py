"""
Stationarity Tests Module
Augmented Dickey-Fuller (ADF) test for unit root detection
"""

import numpy as np
from typing import Dict, Any, Optional
from statsmodels.tsa.stattools import adfuller, kpss

from app.models.analytics import ADFTestResult
from app.utils.logging import get_logger

logger = get_logger(__name__)


class StationarityTests:
    """
    Statistical tests for time series stationarity
    
    Features:
    - Augmented Dickey-Fuller (ADF) test
    - KPSS test (optional)
    - Automatic lag selection
    """
    
    @staticmethod
    def adf_test(
        series: np.ndarray,
        timestamp: int,
        max_lag: Optional[int] = None,
        regression: str = "c",
    ) -> ADFTestResult:
        """
        Perform Augmented Dickey-Fuller test for unit root
        
        H0: Series has a unit root (non-stationary)
        H1: Series is stationary
        
        Args:
            series: Time series data
            timestamp: Current timestamp
            max_lag: Maximum lag for ADF test (auto if None)
            regression: Regression type ('c': constant, 'ct': constant+trend, 'n': none)
            
        Returns:
            ADFTestResult with test statistics
        """
        if len(series) < 10:
            logger.warning("Series too short for ADF test")
            return ADFTestResult(
                test_statistic=0.0,
                p_value=1.0,
                used_lag=0,
                n_observations=len(series),
                critical_values={"1%": 0.0, "5%": 0.0, "10%": 0.0},
                is_stationary=False,
                timestamp=timestamp,
            )
        
        try:
            # Run ADF test
            result = adfuller(
                series,
                maxlag=max_lag,
                regression=regression,
                autolag="AIC",
            )
            
            test_statistic = float(result[0])
            p_value = float(result[1])
            used_lag = int(result[2])
            n_obs = int(result[3])
            critical_values = {
                "1%": float(result[4]["1%"]),
                "5%": float(result[4]["5%"]),
                "10%": float(result[4]["10%"]),
            }
            
            # Series is stationary if p-value < 0.05
            is_stationary = p_value < 0.05
            
            return ADFTestResult(
                test_statistic=test_statistic,
                p_value=p_value,
                used_lag=used_lag,
                n_observations=n_obs,
                critical_values=critical_values,
                is_stationary=is_stationary,
                timestamp=timestamp,
            )
            
        except Exception as e:
            logger.error("ADF test failed", error=str(e))
            return ADFTestResult(
                test_statistic=0.0,
                p_value=1.0,
                used_lag=0,
                n_observations=len(series),
                critical_values={"1%": 0.0, "5%": 0.0, "10%": 0.0},
                is_stationary=False,
                timestamp=timestamp,
            )
    
    @staticmethod
    def kpss_test(
        series: np.ndarray,
        regression: str = "c",
        n_lags: Optional[int] = None,
    ) -> Dict[str, Any]:
        """
        Perform KPSS test for stationarity
        
        H0: Series is stationary
        H1: Series has a unit root (non-stationary)
        
        Note: KPSS tests the opposite hypothesis of ADF
        
        Args:
            series: Time series data
            regression: 'c' for level, 'ct' for trend
            n_lags: Number of lags (auto if None)
            
        Returns:
            Dictionary with test results
        """
        if len(series) < 10:
            return {
                "test_statistic": 0.0,
                "p_value": 1.0,
                "lags": 0,
                "critical_values": {},
                "is_stationary": False,
                "error": "Series too short",
            }
        
        try:
            result = kpss(
                series,
                regression=regression,
                nlags=n_lags if n_lags else "auto",
            )
            
            test_statistic = float(result[0])
            p_value = float(result[1])
            lags = int(result[2])
            critical_values = {k: float(v) for k, v in result[3].items()}
            
            # Series is stationary if p-value > 0.05
            is_stationary = p_value > 0.05
            
            return {
                "test_statistic": test_statistic,
                "p_value": p_value,
                "lags": lags,
                "critical_values": critical_values,
                "is_stationary": is_stationary,
            }
            
        except Exception as e:
            logger.error("KPSS test failed", error=str(e))
            return {
                "test_statistic": 0.0,
                "p_value": 1.0,
                "lags": 0,
                "critical_values": {},
                "is_stationary": False,
                "error": str(e),
            }
    
    @staticmethod
    def combined_test(
        series: np.ndarray,
        timestamp: int,
    ) -> Dict[str, Any]:
        """
        Perform both ADF and KPSS tests and provide combined assessment
        
        Interpretation:
        - ADF rejects H0, KPSS fails to reject H0 → Stationary
        - ADF fails to reject H0, KPSS rejects H0 → Non-stationary
        - Both reject → Difference stationary
        - Neither reject → Trend stationary
        
        Args:
            series: Time series data
            timestamp: Current timestamp
            
        Returns:
            Dictionary with combined test results
        """
        adf_result = StationarityTests.adf_test(series, timestamp)
        kpss_result = StationarityTests.kpss_test(series)
        
        # Combined assessment
        adf_stationary = adf_result.is_stationary
        kpss_stationary = kpss_result.get("is_stationary", False)
        
        if adf_stationary and kpss_stationary:
            conclusion = "stationary"
            confidence = "high"
        elif adf_stationary and not kpss_stationary:
            conclusion = "difference_stationary"
            confidence = "medium"
        elif not adf_stationary and kpss_stationary:
            conclusion = "trend_stationary"
            confidence = "medium"
        else:
            conclusion = "non_stationary"
            confidence = "high"
        
        return {
            "adf": {
                "test_statistic": adf_result.test_statistic,
                "p_value": adf_result.p_value,
                "is_stationary": adf_result.is_stationary,
                "critical_values": adf_result.critical_values,
            },
            "kpss": kpss_result,
            "conclusion": conclusion,
            "confidence": confidence,
            "is_stationary": conclusion == "stationary",
            "timestamp": timestamp,
        }
    
    @staticmethod
    def check_cointegration_residuals(
        residuals: np.ndarray,
        timestamp: int,
    ) -> Dict[str, Any]:
        """
        Check if regression residuals are stationary (cointegration test)
        
        For pair trading, we want the spread (residuals) to be stationary,
        which indicates the pair is cointegrated
        
        Args:
            residuals: Regression residuals (spread)
            timestamp: Current timestamp
            
        Returns:
            Dictionary with cointegration assessment
        """
        adf_result = StationarityTests.adf_test(residuals, timestamp)
        
        # For cointegration, use stricter threshold
        is_cointegrated = adf_result.p_value < 0.05
        
        strength = "none"
        if adf_result.p_value < 0.01:
            strength = "strong"
        elif adf_result.p_value < 0.05:
            strength = "moderate"
        elif adf_result.p_value < 0.10:
            strength = "weak"
        
        return {
            "is_cointegrated": is_cointegrated,
            "cointegration_strength": strength,
            "adf_statistic": adf_result.test_statistic,
            "p_value": adf_result.p_value,
            "critical_values": adf_result.critical_values,
            "timestamp": timestamp,
        }

