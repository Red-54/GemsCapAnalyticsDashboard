"""
Mean Reversion Backtest Module
Simple backtesting engine for z-score based trading strategies
"""

import numpy as np
import pandas as pd
from typing import Dict, Any, Optional, List
from dataclasses import dataclass, field

from app.models.analytics import BacktestResult, BacktestTrade
from app.analytics.spread import SpreadAnalytics
from app.analytics.regression import RegressionMethod
from app.utils.logging import get_logger

logger = get_logger(__name__)


@dataclass
class Position:
    """Represents an open trading position"""
    direction: str  # 'long' or 'short'
    entry_time: int
    entry_price: float
    entry_zscore: float
    size: float = 1.0


class MeanReversionBacktest:
    """
    Backtesting engine for mean reversion strategies
    
    Strategy:
    - Entry: Z-score crosses threshold (e.g., |Z| > 2)
    - Exit: Z-score crosses zero or opposite threshold
    
    Features:
    - Long/short positions on spread
    - PnL tracking
    - Performance metrics (Sharpe, win rate, etc.)
    """
    
    def __init__(
        self,
        entry_threshold: float = 2.0,
        exit_threshold: float = 0.0,
        stop_loss_zscore: Optional[float] = None,
    ):
        """
        Initialize backtest engine
        
        Args:
            entry_threshold: Z-score threshold for entry (|Z| > threshold)
            exit_threshold: Z-score threshold for exit (|Z| < threshold)
            stop_loss_zscore: Optional stop loss z-score level
        """
        self.entry_threshold = entry_threshold
        self.exit_threshold = exit_threshold
        self.stop_loss_zscore = stop_loss_zscore
        
        self.spread_analytics = SpreadAnalytics()
        
        # State
        self._current_position: Optional[Position] = None
        self._trades: List[BacktestTrade] = []
        self._equity_curve: List[float] = []
    
    def reset(self) -> None:
        """Reset backtest state"""
        self._current_position = None
        self._trades = []
        self._equity_curve = []
    
    def run_backtest(
        self,
        x: np.ndarray,
        y: np.ndarray,
        timestamps: np.ndarray,
        window: int,
        beta: Optional[float] = None,
        method: RegressionMethod = RegressionMethod.OLS,
    ) -> BacktestResult:
        """
        Run backtest on historical data
        
        Args:
            x: Independent variable array (e.g., BTC prices)
            y: Dependent variable array (e.g., ETH prices)
            timestamps: Timestamp array
            window: Rolling window for z-score
            beta: Hedge ratio (computed if None)
            method: Regression method for hedge ratio
            
        Returns:
            BacktestResult with all metrics and trades
        """
        self.reset()
        
        if len(x) != len(y) or len(x) != len(timestamps):
            raise ValueError("Input arrays must have same length")
        
        if len(x) < window:
            return self._empty_result(timestamps[-1] if len(timestamps) > 0 else 0)
        
        # Compute hedge ratio if not provided
        if beta is None:
            from app.analytics.regression import RegressionAnalytics
            regression = RegressionAnalytics()
            hedge_result = regression.compute_hedge_ratio(
                x, y, method, len(x), int(timestamps[-1])
            )
            beta = hedge_result.beta
        
        # Compute spread and z-score
        spread = self.spread_analytics.compute_spread(x, y, beta)
        zscore = self.spread_analytics.compute_zscore(spread, window)
        
        # Run through each bar
        for i in range(window, len(timestamps)):
            current_zscore = zscore[i]
            current_spread = spread[i]
            current_time = int(timestamps[i])
            
            self._process_bar(
                zscore=current_zscore,
                spread=current_spread,
                timestamp=current_time,
            )
            
            # Track equity
            equity = self._calculate_equity(current_spread)
            self._equity_curve.append(equity)
        
        # Close any open position at the end
        if self._current_position:
            self._close_position(
                spread=spread[-1],
                zscore=zscore[-1],
                timestamp=int(timestamps[-1]),
                reason="end_of_data",
            )
        
        return self._build_result(
            timestamp=int(timestamps[-1]),
            current_zscore=float(zscore[-1]),
            window=window,
        )
    
    def _process_bar(
        self,
        zscore: float,
        spread: float,
        timestamp: int,
    ) -> None:
        """Process a single bar"""
        # Check for exit first
        if self._current_position:
            should_exit = False
            
            if self._current_position.direction == "short":
                # Exit short when z-score drops below exit threshold
                should_exit = zscore <= self.exit_threshold
            else:  # long
                # Exit long when z-score rises above exit threshold
                should_exit = zscore >= -self.exit_threshold
            
            # Stop loss check
            if self.stop_loss_zscore:
                if self._current_position.direction == "short" and zscore > self.stop_loss_zscore:
                    should_exit = True
                elif self._current_position.direction == "long" and zscore < -self.stop_loss_zscore:
                    should_exit = True
            
            if should_exit:
                self._close_position(spread, zscore, timestamp)
        
        # Check for entry (only if no position)
        if not self._current_position:
            if zscore > self.entry_threshold:
                # Short the spread (expect reversion down)
                self._open_position("short", spread, zscore, timestamp)
            elif zscore < -self.entry_threshold:
                # Long the spread (expect reversion up)
                self._open_position("long", spread, zscore, timestamp)
    
    def _open_position(
        self,
        direction: str,
        spread: float,
        zscore: float,
        timestamp: int,
    ) -> None:
        """Open a new position"""
        self._current_position = Position(
            direction=direction,
            entry_time=timestamp,
            entry_price=spread,
            entry_zscore=zscore,
        )
        
        # Add open trade
        self._trades.append(BacktestTrade(
            entry_time=timestamp,
            entry_price=spread,
            entry_zscore=zscore,
            direction=direction,
            is_open=True,
        ))
    
    def _close_position(
        self,
        spread: float,
        zscore: float,
        timestamp: int,
        reason: str = "signal",
    ) -> None:
        """Close current position"""
        if not self._current_position:
            return
        
        # Calculate PnL
        if self._current_position.direction == "short":
            pnl = self._current_position.entry_price - spread
        else:  # long
            pnl = spread - self._current_position.entry_price
        
        pnl_percent = (pnl / abs(self._current_position.entry_price)) * 100 if self._current_position.entry_price != 0 else 0
        
        # Update the last trade
        if self._trades:
            self._trades[-1] = BacktestTrade(
                entry_time=self._current_position.entry_time,
                entry_price=self._current_position.entry_price,
                entry_zscore=self._current_position.entry_zscore,
                exit_time=timestamp,
                exit_price=spread,
                exit_zscore=zscore,
                pnl=pnl,
                pnl_percent=pnl_percent,
                direction=self._current_position.direction,
                is_open=False,
            )
        
        self._current_position = None
    
    def _calculate_equity(self, current_spread: float) -> float:
        """Calculate current equity including unrealized PnL"""
        realized_pnl = sum(t.pnl or 0 for t in self._trades if not t.is_open)
        
        # Unrealized PnL
        unrealized_pnl = 0.0
        if self._current_position:
            if self._current_position.direction == "short":
                unrealized_pnl = self._current_position.entry_price - current_spread
            else:
                unrealized_pnl = current_spread - self._current_position.entry_price
        
        return realized_pnl + unrealized_pnl
    
    def _build_result(
        self,
        timestamp: int,
        current_zscore: float,
        window: int,
    ) -> BacktestResult:
        """Build backtest result"""
        closed_trades = [t for t in self._trades if not t.is_open]
        
        if not closed_trades:
            return self._empty_result(timestamp)
        
        # Calculate metrics
        total_trades = len(closed_trades)
        winning_trades = sum(1 for t in closed_trades if (t.pnl or 0) > 0)
        losing_trades = total_trades - winning_trades
        win_rate = winning_trades / total_trades if total_trades > 0 else 0.0
        
        pnls = [t.pnl or 0 for t in closed_trades]
        total_pnl = sum(pnls)
        avg_pnl = total_pnl / total_trades if total_trades > 0 else 0.0
        
        pnl_percents = [t.pnl_percent or 0 for t in closed_trades]
        total_pnl_percent = sum(pnl_percents)
        
        # Max drawdown
        max_drawdown = self._calculate_max_drawdown()
        
        # Sharpe ratio (simplified)
        sharpe_ratio = self._calculate_sharpe_ratio(pnls)
        
        # Sortino ratio
        sortino_ratio = self._calculate_sortino_ratio(pnls)
        
        # Current position
        current_position = None
        if self._current_position:
            current_position = self._current_position.direction
        
        return BacktestResult(
            entry_threshold=self.entry_threshold,
            exit_threshold=self.exit_threshold,
            window=window,
            total_trades=total_trades,
            winning_trades=winning_trades,
            losing_trades=losing_trades,
            win_rate=win_rate,
            total_pnl=total_pnl,
            total_pnl_percent=total_pnl_percent,
            avg_pnl_per_trade=avg_pnl,
            max_drawdown=max_drawdown,
            sharpe_ratio=sharpe_ratio,
            sortino_ratio=sortino_ratio,
            trades=self._trades,
            current_position=current_position,
            current_zscore=current_zscore,
            timestamp=timestamp,
        )
    
    def _calculate_max_drawdown(self) -> float:
        """Calculate maximum drawdown from equity curve"""
        if not self._equity_curve:
            return 0.0
        
        equity = np.array(self._equity_curve)
        running_max = np.maximum.accumulate(equity)
        drawdown = running_max - equity
        
        return float(np.max(drawdown)) if len(drawdown) > 0 else 0.0
    
    def _calculate_sharpe_ratio(
        self,
        pnls: List[float],
        risk_free_rate: float = 0.0,
    ) -> Optional[float]:
        """Calculate Sharpe ratio"""
        if len(pnls) < 2:
            return None
        
        pnl_array = np.array(pnls)
        excess_returns = pnl_array - risk_free_rate
        
        if np.std(excess_returns) == 0:
            return None
        
        sharpe = np.mean(excess_returns) / np.std(excess_returns)
        return float(sharpe)
    
    def _calculate_sortino_ratio(
        self,
        pnls: List[float],
        risk_free_rate: float = 0.0,
    ) -> Optional[float]:
        """Calculate Sortino ratio (downside deviation)"""
        if len(pnls) < 2:
            return None
        
        pnl_array = np.array(pnls)
        excess_returns = pnl_array - risk_free_rate
        
        # Downside deviation (only negative returns)
        negative_returns = excess_returns[excess_returns < 0]
        
        if len(negative_returns) == 0:
            return None
        
        downside_std = np.std(negative_returns)
        
        if downside_std == 0:
            return None
        
        sortino = np.mean(excess_returns) / downside_std
        return float(sortino)
    
    def _empty_result(self, timestamp: int) -> BacktestResult:
        """Return empty result when no trades"""
        return BacktestResult(
            entry_threshold=self.entry_threshold,
            exit_threshold=self.exit_threshold,
            window=0,
            total_trades=0,
            winning_trades=0,
            losing_trades=0,
            win_rate=0.0,
            total_pnl=0.0,
            total_pnl_percent=0.0,
            avg_pnl_per_trade=0.0,
            max_drawdown=0.0,
            sharpe_ratio=None,
            sortino_ratio=None,
            trades=[],
            current_position=None,
            current_zscore=0.0,
            timestamp=timestamp,
        )
    
    def get_equity_curve(self) -> List[float]:
        """Get the equity curve"""
        return self._equity_curve.copy()
    
    def get_trade_history(self) -> List[BacktestTrade]:
        """Get all trades"""
        return self._trades.copy()

