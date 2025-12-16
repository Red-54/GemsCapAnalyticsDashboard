"""
Data Export API Routes
Endpoints for downloading data and analytics as CSV
"""

from fastapi import APIRouter, HTTPException, Request, Query
from fastapi.responses import StreamingResponse
from typing import Optional
from enum import Enum
import csv
import io
from datetime import datetime

from app.models.ohlc import Timeframe

router = APIRouter()


class ExportType(str, Enum):
    """Export data types"""
    OHLC = "ohlc"
    TICKS = "ticks"
    ANALYTICS = "analytics"
    BACKTEST = "backtest"


def generate_csv(data: list, columns: list) -> str:
    """Generate CSV string from data"""
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=columns, extrasaction='ignore')
    writer.writeheader()
    
    for row in data:
        # Convert any complex types to strings
        row_dict = {}
        for col in columns:
            value = row.get(col, "")
            if isinstance(value, (list, dict)):
                value = str(value)
            row_dict[col] = value
        writer.writerow(row_dict)
    
    return output.getvalue()


@router.get("/csv")
async def export_csv(
    request: Request,
    type: ExportType = Query(..., description="Type of data to export"),
    symbol: Optional[str] = Query(None, description="Symbol filter"),
    timeframe: Timeframe = Query(Timeframe.ONE_MINUTE, description="OHLC timeframe"),
    limit: int = Query(1000, ge=1, le=10000, description="Maximum rows"),
    start_time: Optional[int] = Query(None, description="Start timestamp"),
    end_time: Optional[int] = Query(None, description="End timestamp"),
):
    """
    Export data as CSV file
    
    - **type**: ohlc, ticks, analytics, or backtest
    - **symbol**: Symbol to export (required for ohlc/ticks)
    - **timeframe**: OHLC timeframe
    - **limit**: Maximum rows to export
    """
    sampler = request.app.state.sampler
    redis_client = request.app.state.redis_client
    
    if type == ExportType.OHLC:
        if not symbol:
            raise HTTPException(status_code=400, detail="Symbol required for OHLC export")
        
        symbol = symbol.lower()
        data = await sampler.get_historical_candles(
            symbol=symbol,
            timeframe=timeframe.value,
            limit=limit,
            start_time=start_time,
            end_time=end_time,
        )
        
        if not data:
            raise HTTPException(status_code=404, detail="No data found")
        
        columns = ["timestamp", "symbol", "open", "high", "low", "close", "volume", "trade_count", "vwap"]
        filename = f"{symbol}_ohlc_{timeframe.value}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
        
    elif type == ExportType.TICKS:
        if not symbol:
            raise HTTPException(status_code=400, detail="Symbol required for ticks export")
        
        symbol = symbol.lower()
        
        if redis_client.is_connected:
            data = await redis_client.get_recent_ticks(symbol, limit)
        else:
            data_ingestion = request.app.state.data_ingestion
            data = data_ingestion.get_recent_ticks(symbol, limit)
        
        if not data:
            raise HTTPException(status_code=404, detail="No tick data found")
        
        columns = ["timestamp", "symbol", "price", "quantity", "trade_id", "is_buyer_maker"]
        filename = f"{symbol}_ticks_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
        
    elif type == ExportType.ANALYTICS:
        # Export analytics summary over time
        from app.analytics.regression import RegressionAnalytics
        from app.analytics.spread import SpreadAnalytics
        from app.analytics.correlation import CorrelationAnalytics
        import numpy as np
        
        # Get data for both symbols
        btc_candles = await sampler.get_historical_candles(
            symbol="btcusdt", timeframe=timeframe.value, limit=limit
        )
        eth_candles = await sampler.get_historical_candles(
            symbol="ethusdt", timeframe=timeframe.value, limit=limit
        )
        
        if not btc_candles or not eth_candles:
            raise HTTPException(status_code=404, detail="Insufficient data")
        
        # Align data
        btc_dict = {c["timestamp"]: c for c in btc_candles}
        eth_dict = {c["timestamp"]: c for c in eth_candles}
        common_timestamps = sorted(set(btc_dict.keys()) & set(eth_dict.keys()))
        
        btc_prices = np.array([btc_dict[t]["close"] for t in common_timestamps])
        eth_prices = np.array([eth_dict[t]["close"] for t in common_timestamps])
        
        # Compute analytics
        regression = RegressionAnalytics()
        spread_analytics = SpreadAnalytics()
        
        hedge_result = regression.compute_ols(
            btc_prices, eth_prices, len(btc_prices), common_timestamps[-1]
        )
        spread = eth_prices - hedge_result.beta * btc_prices
        
        window = min(100, len(btc_prices))
        zscore = spread_analytics.compute_zscore(spread, window)
        correlation = CorrelationAnalytics.compute_rolling_correlation(btc_prices, eth_prices, window)
        
        # Build export data
        data = []
        for i, ts in enumerate(common_timestamps):
            data.append({
                "timestamp": ts,
                "btc_price": btc_prices[i],
                "eth_price": eth_prices[i],
                "spread": spread[i],
                "zscore": zscore[i] if i < len(zscore) else None,
                "correlation": correlation[i] if i < len(correlation) else None,
                "hedge_ratio": hedge_result.beta,
            })
        
        columns = ["timestamp", "btc_price", "eth_price", "spread", "zscore", "correlation", "hedge_ratio"]
        filename = f"analytics_{timeframe.value}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
        
    elif type == ExportType.BACKTEST:
        # Run backtest and export results
        from app.analytics.backtest import MeanReversionBacktest
        import numpy as np
        
        btc_candles = await sampler.get_historical_candles(
            symbol="btcusdt", timeframe=timeframe.value, limit=limit
        )
        eth_candles = await sampler.get_historical_candles(
            symbol="ethusdt", timeframe=timeframe.value, limit=limit
        )
        
        if not btc_candles or not eth_candles:
            raise HTTPException(status_code=404, detail="Insufficient data")
        
        # Align data
        btc_dict = {c["timestamp"]: c["close"] for c in btc_candles}
        eth_dict = {c["timestamp"]: c["close"] for c in eth_candles}
        common_timestamps = sorted(set(btc_dict.keys()) & set(eth_dict.keys()))
        
        btc_prices = np.array([btc_dict[t] for t in common_timestamps])
        eth_prices = np.array([eth_dict[t] for t in common_timestamps])
        timestamps = np.array(common_timestamps)
        
        backtest = MeanReversionBacktest()
        result = backtest.run_backtest(
            btc_prices, eth_prices, timestamps, window=100
        )
        
        # Export trades
        data = [t.model_dump() for t in result.trades]
        columns = ["entry_time", "entry_price", "entry_zscore", "exit_time", "exit_price", "exit_zscore", "pnl", "pnl_percent", "direction", "is_open"]
        filename = f"backtest_trades_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    
    else:
        raise HTTPException(status_code=400, detail=f"Unknown export type: {type}")
    
    # Generate CSV
    csv_content = generate_csv(data, columns)
    
    return StreamingResponse(
        io.BytesIO(csv_content.encode('utf-8')),
        media_type="text/csv",
        headers={
            "Content-Disposition": f"attachment; filename={filename}",
            "Content-Type": "text/csv; charset=utf-8",
        }
    )


@router.get("/stats-table")
async def export_stats_table(
    request: Request,
    timeframe: Timeframe = Query(Timeframe.ONE_MINUTE),
    intervals: int = Query(60, ge=5, le=500, description="Number of time intervals"),
):
    """
    Generate stats table for different time intervals
    
    Returns a table with analytics at each interval, suitable for display
    """
    sampler = request.app.state.sampler
    
    from app.analytics.regression import RegressionAnalytics
    from app.analytics.spread import SpreadAnalytics
    from app.analytics.stationarity import StationarityTests
    import numpy as np
    
    # Get data
    btc_candles = await sampler.get_historical_candles(
        symbol="btcusdt", timeframe=timeframe.value, limit=intervals + 100
    )
    eth_candles = await sampler.get_historical_candles(
        symbol="ethusdt", timeframe=timeframe.value, limit=intervals + 100
    )
    
    if not btc_candles or not eth_candles:
        raise HTTPException(status_code=404, detail="Insufficient data")
    
    # Align
    btc_dict = {c["timestamp"]: c for c in btc_candles}
    eth_dict = {c["timestamp"]: c for c in eth_candles}
    common_timestamps = sorted(set(btc_dict.keys()) & set(eth_dict.keys()))
    
    if len(common_timestamps) < 20:
        raise HTTPException(status_code=404, detail="Insufficient aligned data")
    
    btc_prices = np.array([btc_dict[t]["close"] for t in common_timestamps])
    eth_prices = np.array([eth_dict[t]["close"] for t in common_timestamps])
    
    regression = RegressionAnalytics()
    spread_analytics = SpreadAnalytics()
    
    # Build stats for each interval
    window = 50
    stats_rows = []
    
    step = max(1, (len(common_timestamps) - window) // intervals)
    
    for i in range(window, len(common_timestamps), step):
        if len(stats_rows) >= intervals:
            break
            
        ts = common_timestamps[i]
        btc_slice = btc_prices[:i+1]
        eth_slice = eth_prices[:i+1]
        
        # Compute metrics
        hedge = regression.compute_ols(btc_slice, eth_slice, len(btc_slice), ts)
        spread = eth_slice - hedge.beta * btc_slice
        zscore = spread_analytics.compute_zscore(spread, min(window, len(spread)))
        
        stats_rows.append({
            "timestamp": ts,
            "datetime": datetime.fromtimestamp(ts / 1000).isoformat(),
            "btc_price": float(btc_prices[i]),
            "eth_price": float(eth_prices[i]),
            "hedge_ratio": round(hedge.beta, 6),
            "r_squared": round(hedge.r_squared or 0, 4),
            "spread": round(float(spread[-1]), 4),
            "zscore": round(float(zscore[-1]) if len(zscore) > 0 else 0, 4),
            "spread_mean": round(float(np.mean(spread[-window:])), 4),
            "spread_std": round(float(np.std(spread[-window:])), 4),
        })
    
    return {
        "columns": ["datetime", "btc_price", "eth_price", "hedge_ratio", "r_squared", "spread", "zscore", "spread_mean", "spread_std"],
        "rows": stats_rows,
        "count": len(stats_rows),
        "timeframe": timeframe.value,
    }

