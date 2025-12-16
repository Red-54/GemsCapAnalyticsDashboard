"""
Regression Analytics Module
OLS, Kalman Filter, and Robust Regression for hedge ratio estimation
"""

import numpy as np
import pandas as pd
from typing import Dict, Any, Optional, List, Tuple
from scipy import stats
from sklearn.linear_model import HuberRegressor, TheilSenRegressor
import warnings

from app.models.analytics import HedgeRatioResult, KalmanState, RegressionMethod
from app.utils.logging import get_logger

logger = get_logger(__name__)

# Suppress warnings from pykalman if available
warnings.filterwarnings('ignore', category=DeprecationWarning)

try:
    from pykalman import KalmanFilter
    KALMAN_AVAILABLE = True
except ImportError:
    KALMAN_AVAILABLE = False
    logger.warning("pykalman not available, Kalman filter will be disabled")


class RegressionAnalytics:
    """
    Regression analytics for hedge ratio estimation
    
    Methods:
    - OLS (Ordinary Least Squares)
    - Kalman Filter (dynamic hedge estimation)
    - Huber Regression (robust to outliers)
    - Theil-Sen Regression (median-based, very robust)
    """
    
    def __init__(self):
        # Store Kalman filter state for online updates
        self._kalman_state: Optional[KalmanState] = None
        self._kalman_filter: Optional[Any] = None
    
    @staticmethod
    def compute_ols(
        x: np.ndarray,
        y: np.ndarray,
        window: int,
        timestamp: int,
    ) -> HedgeRatioResult:
        """
        Compute OLS regression: y = beta * x + alpha
        
        Args:
            x: Independent variable (e.g., BTC prices)
            y: Dependent variable (e.g., ETH prices)
            window: Number of data points used
            timestamp: Current timestamp
            
        Returns:
            HedgeRatioResult with OLS parameters
        """
        # Add constant for intercept
        X = np.column_stack([np.ones(len(x)), x])
        
        # OLS: (X'X)^-1 X'y
        try:
            XtX_inv = np.linalg.inv(X.T @ X)
            coefficients = XtX_inv @ X.T @ y
            
            alpha = float(coefficients[0])
            beta = float(coefficients[1])
            
            # Predictions and residuals
            y_pred = alpha + beta * x
            residuals = y - y_pred
            
            # R-squared
            ss_res = np.sum(residuals ** 2)
            ss_tot = np.sum((y - np.mean(y)) ** 2)
            r_squared = float(1 - ss_res / ss_tot) if ss_tot > 0 else 0.0
            
            # Standard error of beta
            n = len(x)
            dof = n - 2  # degrees of freedom
            mse = ss_res / dof if dof > 0 else 0
            var_beta = mse * XtX_inv[1, 1]
            std_error = float(np.sqrt(var_beta)) if var_beta > 0 else 0.0
            
            # T-statistic and p-value for beta
            t_stat = float(beta / std_error) if std_error > 0 else 0.0
            p_value = float(2 * (1 - stats.t.cdf(abs(t_stat), dof))) if dof > 0 else 1.0
            
            return HedgeRatioResult(
                method=RegressionMethod.OLS,
                beta=beta,
                alpha=alpha,
                r_squared=r_squared,
                std_error=std_error,
                t_statistic=t_stat,
                p_value=p_value,
                window=window,
                timestamp=timestamp,
            )
            
        except np.linalg.LinAlgError as e:
            logger.error("OLS computation failed", error=str(e))
            return HedgeRatioResult(
                method=RegressionMethod.OLS,
                beta=1.0,
                alpha=0.0,
                r_squared=0.0,
                window=window,
                timestamp=timestamp,
            )
    
    def compute_kalman(
        self,
        x: np.ndarray,
        y: np.ndarray,
        window: int,
        timestamp: int,
        delta: float = 1e-5,
        reset: bool = False,
    ) -> HedgeRatioResult:
        """
        Compute dynamic hedge ratio using Kalman Filter
        
        The state vector is [alpha, beta] and we model:
        y_t = alpha_t + beta_t * x_t + noise
        
        Args:
            x: Independent variable array
            y: Dependent variable array
            window: Number of data points
            timestamp: Current timestamp
            delta: Process noise multiplier
            reset: Reset the Kalman filter state
            
        Returns:
            HedgeRatioResult with Kalman-estimated parameters
        """
        if not KALMAN_AVAILABLE:
            logger.warning("Kalman filter not available, falling back to OLS")
            return self.compute_ols(x, y, window, timestamp)
        
        if reset or self._kalman_filter is None:
            # Initialize Kalman Filter
            trans_cov = delta / (1 - delta) * np.eye(2)
            
            self._kalman_filter = KalmanFilter(
                n_dim_obs=1,
                n_dim_state=2,
                initial_state_mean=np.array([0, 1]),  # [alpha, beta]
                initial_state_covariance=np.ones((2, 2)),
                transition_matrices=np.eye(2),
                observation_covariance=np.array([[1.0]]),
                transition_covariance=trans_cov,
            )
        
        # Prepare observations
        obs = y.reshape(-1, 1)
        obs_mat = np.column_stack([np.ones(len(x)), x]).reshape(-1, 1, 2)
        
        try:
            # Run Kalman filter
            state_means, state_covs = self._kalman_filter.filter(obs)
            
            # Get latest state
            alpha = float(state_means[-1, 0])
            beta = float(state_means[-1, 1])
            
            # Variance of beta estimate
            beta_variance = float(state_covs[-1, 1, 1])
            
            # Store state for future updates
            self._kalman_state = KalmanState(
                beta=beta,
                alpha=alpha,
                beta_variance=beta_variance,
                alpha_variance=float(state_covs[-1, 0, 0]),
                observation_noise=1.0,
                process_noise=delta,
                timestamp=timestamp,
            )
            
            return HedgeRatioResult(
                method=RegressionMethod.KALMAN,
                beta=beta,
                alpha=alpha,
                beta_variance=beta_variance,
                window=window,
                timestamp=timestamp,
            )
            
        except Exception as e:
            logger.error("Kalman filter failed", error=str(e))
            return self.compute_ols(x, y, window, timestamp)
    
    @staticmethod
    def compute_huber(
        x: np.ndarray,
        y: np.ndarray,
        window: int,
        timestamp: int,
        epsilon: float = 1.35,
    ) -> HedgeRatioResult:
        """
        Compute robust hedge ratio using Huber Regression
        
        Huber regression is less sensitive to outliers than OLS
        
        Args:
            x: Independent variable array
            y: Dependent variable array
            window: Number of data points
            timestamp: Current timestamp
            epsilon: Huber threshold parameter
            
        Returns:
            HedgeRatioResult with Huber parameters
        """
        try:
            huber = HuberRegressor(epsilon=epsilon, max_iter=200)
            X = x.reshape(-1, 1)
            huber.fit(X, y)
            
            beta = float(huber.coef_[0])
            alpha = float(huber.intercept_)
            
            return HedgeRatioResult(
                method=RegressionMethod.HUBER,
                beta=beta,
                alpha=alpha,
                window=window,
                timestamp=timestamp,
            )
            
        except Exception as e:
            logger.error("Huber regression failed", error=str(e))
            return RegressionAnalytics.compute_ols(x, y, window, timestamp)
    
    @staticmethod
    def compute_theil_sen(
        x: np.ndarray,
        y: np.ndarray,
        window: int,
        timestamp: int,
    ) -> HedgeRatioResult:
        """
        Compute robust hedge ratio using Theil-Sen Regression
        
        Theil-Sen is a median-based estimator, very robust to outliers
        (breakdown point of ~29%)
        
        Args:
            x: Independent variable array
            y: Dependent variable array
            window: Number of data points
            timestamp: Current timestamp
            
        Returns:
            HedgeRatioResult with Theil-Sen parameters
        """
        try:
            theil_sen = TheilSenRegressor(random_state=42, max_subpopulation=1000)
            X = x.reshape(-1, 1)
            theil_sen.fit(X, y)
            
            beta = float(theil_sen.coef_[0])
            alpha = float(theil_sen.intercept_)
            
            return HedgeRatioResult(
                method=RegressionMethod.THEIL_SEN,
                beta=beta,
                alpha=alpha,
                window=window,
                timestamp=timestamp,
            )
            
        except Exception as e:
            logger.error("Theil-Sen regression failed", error=str(e))
            return RegressionAnalytics.compute_ols(x, y, window, timestamp)
    
    def compute_hedge_ratio(
        self,
        x: np.ndarray,
        y: np.ndarray,
        method: RegressionMethod,
        window: int,
        timestamp: int,
        **kwargs,
    ) -> HedgeRatioResult:
        """
        Compute hedge ratio using specified method
        
        Args:
            x: Independent variable (e.g., BTC prices)
            y: Dependent variable (e.g., ETH prices)
            method: Regression method to use
            window: Number of data points
            timestamp: Current timestamp
            **kwargs: Additional method-specific parameters
            
        Returns:
            HedgeRatioResult
        """
        if len(x) != len(y) or len(x) < 2:
            raise ValueError("Invalid input arrays")
        
        if method == RegressionMethod.OLS:
            return self.compute_ols(x, y, window, timestamp)
        elif method == RegressionMethod.KALMAN:
            return self.compute_kalman(x, y, window, timestamp, **kwargs)
        elif method == RegressionMethod.HUBER:
            return self.compute_huber(x, y, window, timestamp, **kwargs)
        elif method == RegressionMethod.THEIL_SEN:
            return self.compute_theil_sen(x, y, window, timestamp)
        else:
            raise ValueError(f"Unknown method: {method}")
    
    def get_kalman_state(self) -> Optional[KalmanState]:
        """Get current Kalman filter state"""
        return self._kalman_state
    
    def reset_kalman(self) -> None:
        """Reset Kalman filter state"""
        self._kalman_filter = None
        self._kalman_state = None
    
    @staticmethod
    def compute_all_methods(
        x: np.ndarray,
        y: np.ndarray,
        window: int,
        timestamp: int,
    ) -> Dict[str, HedgeRatioResult]:
        """
        Compute hedge ratio using all available methods
        
        Returns:
            Dictionary mapping method name to result
        """
        analytics = RegressionAnalytics()
        
        results = {
            "ols": analytics.compute_ols(x, y, window, timestamp),
            "huber": analytics.compute_huber(x, y, window, timestamp),
            "theil_sen": analytics.compute_theil_sen(x, y, window, timestamp),
        }
        
        if KALMAN_AVAILABLE:
            results["kalman"] = analytics.compute_kalman(x, y, window, timestamp)
        
        return results

