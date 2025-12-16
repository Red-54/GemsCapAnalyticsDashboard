# Gemscap Quantitative Analytics Backend

A real-time quantitative analytics backend for crypto pair trading, built with FastAPI. This system ingests live tick data from Binance WebSocket, computes statistical arbitrage analytics, and provides both REST and WebSocket APIs for frontend consumption.

## Features

### Data Ingestion
- **Real-time tick streaming** from Binance WebSocket (BTCUSDT, ETHUSDT)
- **OHLC sampling** at 1s, 1m, and 5m intervals
- **Redis caching** for real-time data access
- **SQLite persistence** for historical data storage
- **CSV upload** support for historical OHLC data

### Analytics Engine
- **Price Statistics**: Mean, std, VWAP, returns distribution
- **Hedge Ratio Estimation**:
  - OLS (Ordinary Least Squares)
  - Kalman Filter (dynamic hedge)
  - Huber Regression (robust)
  - Theil-Sen Regression (median-based)
- **Spread & Z-Score**: Real-time spread calculation with rolling z-score
- **Half-Life Estimation**: Mean reversion speed
- **ADF Test**: Augmented Dickey-Fuller for stationarity
- **Rolling Correlation**: Pearson correlation with lag analysis
- **Mean Reversion Backtest**: Z-score based entry/exit strategy

### Alert System
- Rule-based alerts (z-score, price, spread thresholds)
- Multiple condition types (>, <, crosses above/below)
- WebSocket notifications
- Alert history tracking

### APIs
- **REST API**: Data retrieval, analytics computation, alert management
- **WebSocket API**: Real-time streaming of prices, analytics, alerts
- **Export API**: CSV download for OHLC, analytics, backtest results

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      Binance WebSocket                          │
└─────────────────────────────────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Data Ingestion Service                       │
│  • Tick processing                                              │
│  • OHLC sampling (1s, 1m, 5m)                                  │
│  • Alert evaluation                                             │
└─────────────────────────────────────────────────────────────────┘
                    │                         │
                    ▼                         ▼
        ┌──────────────────┐      ┌──────────────────┐
        │   Redis Cache    │      │  SQLite Storage  │
        │  • Tick buffer   │      │  • OHLC history  │
        │  • Latest prices │      │  • Alerts        │
        │  • Pub/Sub       │      │  • Uploads       │
        └──────────────────┘      └──────────────────┘
                    │                         │
                    └───────────┬─────────────┘
                                ▼
        ┌─────────────────────────────────────────────────────────┐
        │                  Analytics Engine                       │
        │  • PriceStatistics  • RegressionAnalytics              │
        │  • SpreadAnalytics  • StationarityTests                │
        │  • CorrelationAnalytics  • MeanReversionBacktest       │
        └─────────────────────────────────────────────────────────┘
                                │
                                ▼
        ┌─────────────────────────────────────────────────────────┐
        │                     API Layer                           │
        │  REST: /api/data, /api/analytics, /api/alerts          │
        │  WebSocket: /ws/live, /ws/alerts                       │
        │  Export: /api/export/csv                               │
        └─────────────────────────────────────────────────────────┘
```

## Quick Start

### Prerequisites

- Python 3.10+
- Redis server (optional, graceful fallback to in-memory)

### Installation

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

### Running the Server

```bash
# Simple start
python run.py

# Or with uvicorn directly
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

The server will start at `http://localhost:8000`

### API Documentation

- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc

## API Endpoints

### Data Endpoints (`/api/data`)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/ticks` | GET | Get recent tick data |
| `/ohlc` | GET | Get OHLC candles |
| `/prices` | GET | Get latest prices |
| `/prices/{symbol}` | GET | Get price for symbol |
| `/current-candles/{symbol}` | GET | Get current incomplete candles |
| `/upload-ohlc` | POST | Upload OHLC CSV file |
| `/uploaded` | GET | Get uploaded OHLC data |
| `/stats` | GET | Get ingestion statistics |
| `/symbols` | GET | Get available symbols |

### Analytics Endpoints (`/api/analytics`)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/stats` | GET | Price statistics |
| `/hedge-ratio` | GET | Compute hedge ratio |
| `/hedge-ratio/all` | GET | All regression methods |
| `/spread` | GET | Spread analytics |
| `/zscore` | GET | Current z-score |
| `/adf-test` | GET | ADF stationarity test |
| `/correlation` | GET | Rolling correlation |
| `/backtest` | GET | Run mean-reversion backtest |
| `/summary` | GET | All analytics summary |
| `/time-series` | GET | Time series for charting |

### Alert Endpoints (`/api/alerts`)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | List all alerts |
| `/` | POST | Create new alert |
| `/{id}` | GET | Get alert by ID |
| `/{id}` | PUT | Update alert |
| `/{id}` | DELETE | Delete alert |
| `/{id}/toggle` | POST | Toggle alert status |
| `/history/all` | GET | All alert history |
| `/{id}/history` | GET | Alert trigger history |

### Export Endpoints (`/api/export`)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/csv` | GET | Export data as CSV |
| `/stats-table` | GET | Stats table for display |

### WebSocket Endpoints

| Endpoint | Description |
|----------|-------------|
| `/ws/live` | Main real-time stream |
| `/ws/alerts` | Alert notifications |

## WebSocket Usage

Connect to `/ws/live` and subscribe to channels:

```javascript
const ws = new WebSocket('ws://localhost:8000/ws/live');

ws.onopen = () => {
  // Subscribe to channels
  ws.send(JSON.stringify({
    action: 'subscribe',
    channels: ['analytics', 'prices', 'alerts']
  }));
};

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log(data);
};
```

Available channels: `ticks`, `prices`, `analytics`, `alerts`, `ohlc`

## Configuration

Environment variables (can be set in `.env` file):

| Variable | Default | Description |
|----------|---------|-------------|
| `DEBUG` | `false` | Enable debug mode |
| `REDIS_HOST` | `localhost` | Redis host |
| `REDIS_PORT` | `6379` | Redis port |
| `SQLITE_DB_PATH` | `data/quant_analytics.db` | SQLite database path |

## Analytics Methodology

### Hedge Ratio (β)

The hedge ratio is computed as: `ETH = β × BTC + α`

- **OLS**: Standard least squares regression
- **Kalman Filter**: Time-varying β for dynamic hedging
- **Huber**: Robust to outliers (uses Huber loss)
- **Theil-Sen**: Median-based, very robust (29% breakdown point)

### Spread & Z-Score

```
Spread = ETH - β × BTC
Z-Score = (Spread - μ_spread) / σ_spread
```

### Half-Life

Estimated via AR(1) regression on spread:
```
ΔS_t = λ × S_{t-1} + ε
Half-Life = -ln(2) / λ
```

### ADF Test

Tests H0: Series has unit root (non-stationary)
- p-value < 0.05 indicates stationarity (mean reversion)

### Backtest Strategy

- **Entry**: |Z-score| > 2
  - Z > 2: Short spread (expect reversion down)
  - Z < -2: Long spread (expect reversion up)
- **Exit**: Z-score crosses 0

## Project Structure

```
backend/
├── app/
│   ├── __init__.py
│   ├── main.py              # FastAPI application
│   ├── config.py            # Configuration settings
│   ├── models/              # Pydantic models
│   │   ├── tick.py
│   │   ├── ohlc.py
│   │   ├── alerts.py
│   │   └── analytics.py
│   ├── services/            # Core services
│   │   ├── binance_ws.py    # Binance WebSocket client
│   │   ├── data_ingestion.py
│   │   ├── sampler.py       # OHLC aggregation
│   │   └── alert_manager.py
│   ├── analytics/           # Analytics modules
│   │   ├── price_stats.py
│   │   ├── regression.py    # OLS, Kalman, Robust
│   │   ├── spread.py        # Spread & Z-score
│   │   ├── stationarity.py  # ADF test
│   │   ├── correlation.py
│   │   └── backtest.py
│   ├── storage/             # Data storage
│   │   ├── redis_client.py
│   │   └── sqlite_client.py
│   ├── api/                 # API layer
│   │   ├── routes/
│   │   │   ├── data.py
│   │   │   ├── analytics.py
│   │   │   ├── alerts.py
│   │   │   └── export.py
│   │   └── websocket.py
│   └── utils/
│       └── logging.py
├── requirements.txt
├── run.py                   # Entry point
└── README.md
```

## Dependencies

- **FastAPI**: Web framework
- **uvicorn**: ASGI server
- **websockets**: WebSocket client
- **redis**: Redis async client
- **aiosqlite**: Async SQLite
- **numpy/pandas**: Data processing
- **scipy/statsmodels**: Statistical analysis
- **scikit-learn**: Robust regression
- **pykalman**: Kalman filter
- **structlog**: Structured logging

## License

MIT License

