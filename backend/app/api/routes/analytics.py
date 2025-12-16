"""
Analytics API Routes
Endpoints for quantitative analytics
"""

from fastapi import APIRouter, HTTPException, Request, Query
from typing import Optional, List
import numpy as np
import time

from app.models.analytics import (
    PriceStats,
    HedgeRatioResult,
    SpreadResult,
    ZScoreResult,
    ADFTestResult,
    CorrelationResult,
    BacktestResult,
    RegressionMethod,
    AnalyticsSummary,
)
from app.analytics.price_stats import PriceStatistics
from app.analytics.regression import RegressionAnalytics
from app.analytics.spread import SpreadAnalytics
from app.analytics.stationarity import StationarityTests
from app.analytics.correlation import CorrelationAnalytics
from app.analytics.backtest import MeanReversionBacktest

router = APIRouter()

# Analytics instances (stateless or managed separately for Kalman)
regression_analytics = RegressionAnalytics()
spread_analytics = SpreadAnalytics()
correlation_analytics = CorrelationAnalytics()


async def _get_price_arrays(
    request: Request,
    window: int,
    timeframe: str = "1s",
) -> tuple:
    """Helper to get aligned price arrays for BTC and ETH"""
    sampler = request.app.state.sampler
    settings_symbols = ["btcusdt", "ethusdt"]
    
    # Get OHLC data for both symbols
    btc_candles = await sampler.get_historical_candles(
        symbol="btcusdt",
        timeframe=timeframe,
        limit=window,
    )
    
    eth_candles = await sampler.get_historical_candles(
        symbol="ethusdt",
        timeframe=timeframe,
        limit=window,
    )
    
    if not btc_candles or not eth_candles:
        return None, None, None
    
    # Create DataFrames and align by timestamp
    btc_dict = {c["timestamp"]: c["close"] for c in btc_candles}
    eth_dict = {c["timestamp"]: c["close"] for c in eth_candles}
    
    # Find common timestamps
    common_timestamps = sorted(set(btc_dict.keys()) & set(eth_dict.keys()))
    
    if len(common_timestamps) < 10:
        return None, None, None
    
    btc_prices = np.array([btc_dict[t] for t in common_timestamps])
    eth_prices = np.array([eth_dict[t] for t in common_timestamps])
    timestamps = np.array(common_timestamps)
    
    return btc_prices, eth_prices, timestamps


@router.get("/stats", response_model=PriceStats)
async def get_price_stats(
    request: Request,
    symbol: str = Query(..., description="Trading symbol"),
    window: int = Query(100, ge=10, le=5000, description="Number of data points"),
    timeframe: str = Query("1s", description="Timeframe for OHLC data"),
):
    """
    Get price statistics for a symbol
    
    - **symbol**: Trading symbol
    - **window**: Number of candles to analyze
    - **timeframe**: OHLC timeframe
    """
    symbol = symbol.lower()
    sampler = request.app.state.sampler
    
    candles = await sampler.get_historical_candles(
        symbol=symbol,
        timeframe=timeframe,
        limit=window,
    )
    
    if not candles or len(candles) < 2:
        raise HTTPException(
            status_code=404,
            detail=f"Insufficient data for symbol: {symbol}"
        )
    
    stats = PriceStatistics.compute_from_ohlc(candles, symbol)
    if not stats:
        raise HTTPException(status_code=500, detail="Failed to compute statistics")
    
    return stats


@router.get("/hedge-ratio", response_model=HedgeRatioResult)
async def get_hedge_ratio(
    request: Request,
    method: RegressionMethod = Query(RegressionMethod.OLS, description="Regression method"),
    window: int = Query(100, ge=10, le=5000, description="Rolling window"),
    timeframe: str = Query("1s", description="OHLC timeframe"),
):
    """
    Compute hedge ratio between BTC and ETH
    
    - **method**: ols, kalman, huber, or theil_sen
    - **window**: Number of data points
    - **timeframe**: OHLC timeframe
    """
    btc_prices, eth_prices, timestamps = await _get_price_arrays(request, window, timeframe)
    
    if btc_prices is None:
        raise HTTPException(status_code=404, detail="Insufficient data for hedge ratio calculation")
    
    result = regression_analytics.compute_hedge_ratio(
        x=btc_prices,
        y=eth_prices,
        method=method,
        window=len(btc_prices),
        timestamp=int(timestamps[-1]),
    )
    
    return result


@router.get("/hedge-ratio/all")
async def get_all_hedge_ratios(
    request: Request,
    window: int = Query(100, ge=10, le=5000, description="Rolling window"),
    timeframe: str = Query("1s", description="OHLC timeframe"),
):
    """
    Compute hedge ratio using all available methods
    
    Returns comparison of OLS, Kalman, Huber, and Theil-Sen methods
    """
    btc_prices, eth_prices, timestamps = await _get_price_arrays(request, window, timeframe)
    
    if btc_prices is None:
        raise HTTPException(status_code=404, detail="Insufficient data")
    
    results = RegressionAnalytics.compute_all_methods(
        x=btc_prices,
        y=eth_prices,
        window=len(btc_prices),
        timestamp=int(timestamps[-1]),
    )
    
    return {method: result.model_dump() for method, result in results.items()}


@router.get("/spread", response_model=SpreadResult)
async def get_spread(
    request: Request,
    window: int = Query(100, ge=10, le=5000, description="Rolling window for z-score"),
    method: RegressionMethod = Query(RegressionMethod.OLS, description="Hedge ratio method"),
    timeframe: str = Query("1s", description="OHLC timeframe"),
):
    """
    Get spread analytics between BTC and ETH
    
    Returns spread, z-score, half-life, and related metrics
    """
    btc_prices, eth_prices, timestamps = await _get_price_arrays(request, window, timeframe)
    
    if btc_prices is None:
        raise HTTPException(status_code=404, detail="Insufficient data")
    
    result = spread_analytics.compute_spread_analytics(
        x=btc_prices,
        y=eth_prices,
        window=min(window, len(btc_prices)),
        timestamp=int(timestamps[-1]),
        method=method,
    )
    
    return result


@router.get("/zscore", response_model=ZScoreResult)
async def get_zscore(
    request: Request,
    window: int = Query(100, ge=10, le=5000, description="Rolling window"),
    timeframe: str = Query("1s", description="OHLC timeframe"),
):
    """
    Get current z-score of the spread
    
    Returns z-score with trading signal (long/short/neutral)
    """
    btc_prices, eth_prices, timestamps = await _get_price_arrays(request, window, timeframe)
    
    if btc_prices is None:
        raise HTTPException(status_code=404, detail="Insufficient data")
    
    # Get hedge ratio first
    hedge_result = regression_analytics.compute_ols(
        x=btc_prices,
        y=eth_prices,
        window=len(btc_prices),
        timestamp=int(timestamps[-1]),
    )
    
    result = spread_analytics.compute_zscore_result(
        x=btc_prices,
        y=eth_prices,
        beta=hedge_result.beta,
        window=min(window, len(btc_prices)),
        timestamp=int(timestamps[-1]),
    )
    
    return result


@router.get("/adf-test", response_model=ADFTestResult)
async def get_adf_test(
    request: Request,
    window: int = Query(100, ge=10, le=5000, description="Number of data points"),
    timeframe: str = Query("1s", description="OHLC timeframe"),
):
    """
    Perform ADF test on the spread
    
    Tests if the spread is stationary (mean-reverting)
    """
    btc_prices, eth_prices, timestamps = await _get_price_arrays(request, window, timeframe)
    
    if btc_prices is None:
        raise HTTPException(status_code=404, detail="Insufficient data")
    
    # Compute spread
    hedge_result = regression_analytics.compute_ols(
        x=btc_prices, y=eth_prices, window=len(btc_prices), timestamp=int(timestamps[-1])
    )
    spread = eth_prices - hedge_result.beta * btc_prices
    
    result = StationarityTests.adf_test(
        series=spread,
        timestamp=int(timestamps[-1]),
    )
    
    return result


@router.get("/correlation", response_model=CorrelationResult)
async def get_correlation(
    request: Request,
    window: int = Query(50, ge=10, le=5000, description="Rolling window"),
    timeframe: str = Query("1s", description="OHLC timeframe"),
):
    """
    Get correlation between BTC and ETH prices
    
    Returns Pearson correlation with rolling statistics
    """
    btc_prices, eth_prices, timestamps = await _get_price_arrays(request, window, timeframe)
    
    if btc_prices is None:
        raise HTTPException(status_code=404, detail="Insufficient data")
    
    result = correlation_analytics.compute_correlation_result(
        x=btc_prices,
        y=eth_prices,
        symbol_1="btcusdt",
        symbol_2="ethusdt",
        window=min(window, len(btc_prices)),
        timestamp=int(timestamps[-1]),
    )
    
    return result


@router.get("/backtest", response_model=BacktestResult)
async def run_backtest(
    request: Request,
    window: int = Query(100, ge=20, le=5000, description="Z-score rolling window"),
    entry_threshold: float = Query(2.0, ge=0.5, le=5.0, description="Entry z-score threshold"),
    exit_threshold: float = Query(0.0, ge=-2.0, le=2.0, description="Exit z-score threshold"),
    timeframe: str = Query("1m", description="OHLC timeframe"),
    data_points: int = Query(500, ge=50, le=5000, description="Number of data points to backtest"),
):
    """
    Run mean-reversion backtest
    
    - **window**: Rolling window for z-score
    - **entry_threshold**: Z-score threshold for entry (|Z| > threshold)
    - **exit_threshold**: Z-score threshold for exit
    - **timeframe**: OHLC timeframe
    - **data_points**: Number of historical data points
    """
    btc_prices, eth_prices, timestamps = await _get_price_arrays(
        request, data_points, timeframe
    )
    
    if btc_prices is None or len(btc_prices) < window:
        raise HTTPException(status_code=404, detail="Insufficient data for backtest")
    
    backtest = MeanReversionBacktest(
        entry_threshold=entry_threshold,
        exit_threshold=exit_threshold,
    )
    
    result = backtest.run_backtest(
        x=btc_prices,
        y=eth_prices,
        timestamps=timestamps,
        window=window,
    )
    
    return result


@router.get("/summary", response_model=AnalyticsSummary)
async def get_analytics_summary(
    request: Request,
    window: int = Query(100, ge=10, le=5000, description="Rolling window"),
    timeframe: str = Query("1s", description="OHLC timeframe"),
):
    """
    Get summary of all key analytics
    
    Returns a comprehensive overview for dashboard display
    """
    btc_prices, eth_prices, timestamps = await _get_price_arrays(request, window, timeframe)
    
    if btc_prices is None:
        raise HTTPException(status_code=404, detail="Insufficient data")
    
    current_timestamp = int(timestamps[-1])
    
    # Hedge ratio (OLS)
    hedge_result = regression_analytics.compute_ols(
        x=btc_prices, y=eth_prices, window=len(btc_prices), timestamp=current_timestamp
    )
    
    # Spread analytics
    spread_result = spread_analytics.compute_spread_analytics(
        x=btc_prices, y=eth_prices, window=window, timestamp=current_timestamp
    )
    
    # Z-score result
    zscore_result = spread_analytics.compute_zscore_result(
        x=btc_prices, y=eth_prices, beta=hedge_result.beta,
        window=window, timestamp=current_timestamp
    )
    
    # ADF test
    spread = eth_prices - hedge_result.beta * btc_prices
    adf_result = StationarityTests.adf_test(spread, current_timestamp)
    
    # Correlation
    corr_result = correlation_analytics.compute_correlation_result(
        x=btc_prices, y=eth_prices, symbol_1="btcusdt", symbol_2="ethusdt",
        window=window, timestamp=current_timestamp
    )
    
    return AnalyticsSummary(
        btc_price=float(btc_prices[-1]),
        eth_price=float(eth_prices[-1]),
        spread=spread_result.current_spread,
        zscore=spread_result.zscore,
        spread_mean=spread_result.spread_mean,
        spread_std=spread_result.spread_std,
        hedge_ratio=hedge_result.beta,
        hedge_method=hedge_result.method.value,
        r_squared=hedge_result.r_squared,
        is_stationary=adf_result.is_stationary,
        adf_pvalue=adf_result.p_value,
        correlation=corr_result.pearson_correlation,
        timestamp=current_timestamp,
        signal=zscore_result.signal,
        signal_strength=zscore_result.signal_strength,
    )


@router.get("/time-series")
async def get_analytics_time_series(
    request: Request,
    window: int = Query(100, ge=10, le=5000),
    timeframe: str = Query("1m"),
    data_points: int = Query(500, ge=50, le=5000),
):
    """
    Get time series data for charting
    
    Returns spread, z-score, and correlation over time
    """
    btc_prices, eth_prices, timestamps = await _get_price_arrays(
        request, data_points, timeframe
    )
    
    if btc_prices is None:
        raise HTTPException(status_code=404, detail="Insufficient data")
    
    # Compute hedge ratio
    hedge_result = regression_analytics.compute_ols(
        x=btc_prices, y=eth_prices, window=len(btc_prices), timestamp=int(timestamps[-1])
    )
    
    # Get time series
    spread_ts = spread_analytics.get_spread_time_series(
        x=btc_prices, y=eth_prices, timestamps=timestamps,
        beta=hedge_result.beta, window=window
    )
    
    correlation_ts = CorrelationAnalytics.get_correlation_time_series(
        x=btc_prices, y=eth_prices, timestamps=timestamps, window=window
    )
    
    # Price series
    btc_ts = [
        {"timestamp": int(t), "value": float(p)}
        for t, p in zip(timestamps, btc_prices)
    ]
    eth_ts = [
        {"timestamp": int(t), "value": float(p)}
        for t, p in zip(timestamps, eth_prices)
    ]
    
    return {
        "spread": spread_ts["spread"],
        "zscore": spread_ts["zscore"],
        "correlation": correlation_ts,
        "btc_price": btc_ts,
        "eth_price": eth_ts,
        "window": window,
        "timeframe": timeframe,
    }

