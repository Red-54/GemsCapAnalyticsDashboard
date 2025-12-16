"""
Data API Routes
Endpoints for tick and OHLC data retrieval and upload
"""

from fastapi import APIRouter, HTTPException, Request, Query, UploadFile, File, Form
from typing import Optional, List
from enum import Enum
import csv
import io
from datetime import datetime

from app.models.ohlc import Timeframe, OHLCResponse, OHLCUpload
from app.models.tick import TickResponse

router = APIRouter()


class DataSource(str, Enum):
    """Data source options"""
    LIVE = "live"
    UPLOADED = "uploaded"
    ALL = "all"


@router.get("/ticks", response_model=List[TickResponse])
async def get_ticks(
    request: Request,
    symbol: str = Query(..., description="Trading symbol (e.g., btcusdt)"),
    limit: int = Query(100, ge=1, le=10000, description="Number of ticks to return"),
    source: str = Query("live", description="Data source: live or memory"),
):
    """
    Get recent tick data for a symbol
    
    - **symbol**: Trading symbol (lowercase, e.g., btcusdt)
    - **limit**: Maximum number of ticks to return
    - **source**: 'live' for Redis buffer, 'memory' for in-memory buffer
    """
    symbol = symbol.lower()
    data_ingestion = request.app.state.data_ingestion
    redis_client = request.app.state.redis_client
    
    if source == "live" and redis_client.is_connected:
        ticks = await redis_client.get_recent_ticks(symbol, limit)
    else:
        ticks = data_ingestion.get_recent_ticks(symbol, limit)
    
    return ticks


@router.get("/ohlc", response_model=List[OHLCResponse])
async def get_ohlc(
    request: Request,
    symbol: str = Query(..., description="Trading symbol"),
    timeframe: Timeframe = Query(Timeframe.ONE_MINUTE, description="OHLC timeframe"),
    limit: int = Query(500, ge=1, le=5000, description="Number of candles"),
    start_time: Optional[int] = Query(None, description="Start timestamp (Unix ms)"),
    end_time: Optional[int] = Query(None, description="End timestamp (Unix ms)"),
    source: DataSource = Query(DataSource.LIVE, description="Data source"),
):
    """
    Get OHLC candle data
    
    - **symbol**: Trading symbol
    - **timeframe**: Candle timeframe (1s, 1m, 5m)
    - **limit**: Maximum candles to return
    - **start_time**: Optional start timestamp
    - **end_time**: Optional end timestamp
    - **source**: live, uploaded, or all
    """
    symbol = symbol.lower()
    sqlite_client = request.app.state.sqlite_client
    sampler = request.app.state.sampler
    
    candles = []
    
    if source in [DataSource.LIVE, DataSource.ALL]:
        # Get live OHLC data
        live_candles = await sampler.get_historical_candles(
            symbol=symbol,
            timeframe=timeframe.value,
            limit=limit,
            start_time=start_time,
            end_time=end_time,
        )
        candles.extend(live_candles)
    
    if source in [DataSource.UPLOADED, DataSource.ALL]:
        # Get uploaded OHLC data
        uploaded_candles = await sqlite_client.get_uploaded_ohlc(
            symbol=symbol,
            limit=limit,
            start_time=start_time,
            end_time=end_time,
        )
        candles.extend(uploaded_candles)
    
    # Sort by timestamp descending and limit
    candles.sort(key=lambda x: x.get("timestamp", 0), reverse=True)
    return candles[:limit]


@router.get("/prices")
async def get_latest_prices(request: Request):
    """
    Get latest prices for all tracked symbols
    
    Returns real-time prices from the WebSocket feed
    """
    data_ingestion = request.app.state.data_ingestion
    redis_client = request.app.state.redis_client
    
    # Try Redis first
    if redis_client.is_connected:
        prices = await redis_client.get_all_prices()
        if prices:
            return {"prices": prices, "source": "redis"}
    
    # Fall back to memory
    prices = data_ingestion.get_all_prices()
    return {"prices": prices, "source": "memory"}


@router.get("/prices/{symbol}")
async def get_symbol_price(
    request: Request,
    symbol: str,
):
    """
    Get latest price for a specific symbol
    
    - **symbol**: Trading symbol
    """
    symbol = symbol.lower()
    data_ingestion = request.app.state.data_ingestion
    redis_client = request.app.state.redis_client
    
    # Try Redis first
    if redis_client.is_connected:
        price_data = await redis_client.get_latest_price(symbol)
        if price_data:
            return {"symbol": symbol, **price_data, "source": "redis"}
    
    # Fall back to memory
    price_data = data_ingestion.get_latest_price(symbol)
    if price_data:
        return {"symbol": symbol, **price_data, "source": "memory"}
    
    raise HTTPException(status_code=404, detail=f"No price data for symbol: {symbol}")


@router.get("/current-candles/{symbol}")
async def get_current_candles(
    request: Request,
    symbol: str,
):
    """
    Get current (incomplete) candles for a symbol across all timeframes
    
    - **symbol**: Trading symbol
    """
    symbol = symbol.lower()
    sampler = request.app.state.sampler
    
    candles = sampler.get_all_current_candles(symbol)
    return {"symbol": symbol, "candles": candles}


@router.get("/stats")
async def get_data_stats(request: Request):
    """
    Get data ingestion statistics
    
    Returns information about tick counts, buffer sizes, etc.
    """
    data_ingestion = request.app.state.data_ingestion
    sampler = request.app.state.sampler
    binance_ws = request.app.state.binance_ws
    
    return {
        "ingestion": data_ingestion.stats,
        "sampler": sampler.stats,
        "websocket": binance_ws.stats if binance_ws else {},
    }


@router.get("/symbols")
async def get_available_symbols(request: Request):
    """
    Get list of available symbols
    """
    from app.config import get_settings
    settings = get_settings()
    
    return {
        "symbols": settings.symbols,
        "symbols_upper": [s.upper() for s in settings.symbols],
    }


@router.post("/upload-ohlc")
async def upload_ohlc(
    request: Request,
    file: UploadFile = File(..., description="CSV file with OHLC data"),
    symbol: str = Form(..., description="Trading symbol for the data"),
):
    """
    Upload OHLC data from CSV file
    
    Expected CSV format:
    - timestamp (Unix ms or seconds)
    - open
    - high
    - low
    - close
    - volume
    
    Headers can be: timestamp, open, high, low, close, volume
    Or positional columns in that order
    """
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="File must be a CSV")
    
    symbol = symbol.lower()
    sqlite_client = request.app.state.sqlite_client
    
    try:
        # Read CSV content
        content = await file.read()
        text_content = content.decode('utf-8')
        
        # Parse CSV
        reader = csv.DictReader(io.StringIO(text_content))
        
        # Check if we have headers or need to use positional
        fieldnames = reader.fieldnames
        has_headers = fieldnames and 'timestamp' in [f.lower() for f in fieldnames]
        
        if not has_headers:
            # Re-read with positional columns
            reader = csv.reader(io.StringIO(text_content))
            rows = []
            for row in reader:
                if len(row) >= 6:
                    try:
                        rows.append({
                            "symbol": symbol,
                            "timestamp": int(float(row[0])),
                            "open": float(row[1]),
                            "high": float(row[2]),
                            "low": float(row[3]),
                            "close": float(row[4]),
                            "volume": float(row[5]),
                        })
                    except (ValueError, IndexError):
                        continue
        else:
            rows = []
            # Normalize fieldnames to lowercase
            field_map = {f.lower(): f for f in fieldnames}
            
            reader = csv.DictReader(io.StringIO(text_content))
            for row in reader:
                try:
                    # Handle both lowercase and original case
                    timestamp = row.get(field_map.get('timestamp', 'timestamp'))
                    open_price = row.get(field_map.get('open', 'open'))
                    high = row.get(field_map.get('high', 'high'))
                    low = row.get(field_map.get('low', 'low'))
                    close = row.get(field_map.get('close', 'close'))
                    volume = row.get(field_map.get('volume', 'volume'), '0')
                    
                    if all([timestamp, open_price, high, low, close]):
                        ts = int(float(timestamp))
                        # Convert to milliseconds if in seconds
                        if ts < 4102444800:  # Year 2100 in seconds
                            ts *= 1000
                        
                        rows.append({
                            "symbol": symbol,
                            "timestamp": ts,
                            "open": float(open_price),
                            "high": float(high),
                            "low": float(low),
                            "close": float(close),
                            "volume": float(volume) if volume else 0,
                        })
                except (ValueError, KeyError) as e:
                    continue
        
        if not rows:
            raise HTTPException(status_code=400, detail="No valid data rows found in CSV")
        
        # Bulk insert
        inserted_count = await sqlite_client.bulk_insert_uploaded_ohlc(
            rows=rows,
            source=f"upload_{file.filename}",
        )
        
        # Get summary statistics
        timestamps = [r["timestamp"] for r in rows]
        
        return {
            "message": f"Successfully uploaded {inserted_count} OHLC records",
            "symbol": symbol,
            "records": inserted_count,
            "start_time": min(timestamps),
            "end_time": max(timestamps),
            "start_datetime": datetime.fromtimestamp(min(timestamps) / 1000).isoformat(),
            "end_datetime": datetime.fromtimestamp(max(timestamps) / 1000).isoformat(),
            "filename": file.filename,
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing file: {str(e)}")


@router.get("/uploaded")
async def get_uploaded_ohlc(
    request: Request,
    symbol: str = Query(..., description="Trading symbol"),
    limit: int = Query(500, ge=1, le=5000, description="Number of candles"),
    start_time: Optional[int] = Query(None, description="Start timestamp"),
    end_time: Optional[int] = Query(None, description="End timestamp"),
):
    """
    Get uploaded OHLC data
    """
    symbol = symbol.lower()
    sqlite_client = request.app.state.sqlite_client
    
    candles = await sqlite_client.get_uploaded_ohlc(
        symbol=symbol,
        limit=limit,
        start_time=start_time,
        end_time=end_time,
    )
    
    return {"symbol": symbol, "candles": candles, "count": len(candles)}


@router.delete("/uploaded/{symbol}")
async def delete_uploaded_ohlc(
    request: Request,
    symbol: str,
):
    """
    Delete all uploaded OHLC data for a symbol
    """
    symbol = symbol.lower()
    sqlite_client = request.app.state.sqlite_client
    
    # This would need a method added to sqlite_client
    # For now, return info
    return {
        "message": f"Delete uploaded data for {symbol} - endpoint placeholder",
        "symbol": symbol,
    }

