"""
FastAPI Application Entry Point
Gemscap Quantitative Analytics Backend
"""

import asyncio
from contextlib import asynccontextmanager, suppress
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.utils.logging import setup_logging, get_logger
from app.storage.redis_client import RedisClient
from app.storage.sqlite_client import SQLiteClient
from app.services.binance_ws import BinanceWebSocketClient
from app.services.data_ingestion import DataIngestionService
from app.services.sampler import OHLCSampler
from app.services.alert_manager import AlertManager
from app.api.routes import data_router, analytics_router, alerts_router, export_router
from app.api.websocket import router as websocket_router

settings = get_settings()
logger = get_logger(__name__)

# Global service instances
redis_client: RedisClient | None = None
sqlite_client: SQLiteClient | None = None
binance_ws: BinanceWebSocketClient | None = None
data_ingestion: DataIngestionService | None = None
sampler: OHLCSampler | None = None
alert_manager: AlertManager | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan manager
    Handles startup and shutdown of services
    """
    global redis_client, sqlite_client, binance_ws, data_ingestion, sampler, alert_manager
    
    setup_logging(debug=settings.debug)
    logger.info("Starting Gemscap Quant Analytics Backend", version="1.0.0")
    
    # Initialize storage clients
    redis_client = RedisClient(settings)
    sqlite_client = SQLiteClient(settings)
    
    await redis_client.connect()
    await sqlite_client.connect()
    await sqlite_client.initialize_tables()
    
    # Initialize services
    alert_manager = AlertManager(sqlite_client, redis_client)
    sampler = OHLCSampler(sqlite_client, redis_client)
    data_ingestion = DataIngestionService(
        redis_client=redis_client,
        sqlite_client=sqlite_client,
        sampler=sampler,
        alert_manager=alert_manager,
    )
    
    # Initialize Binance WebSocket client
    binance_ws = BinanceWebSocketClient(
        settings=settings,
        on_tick_callback=data_ingestion.process_tick,
    )
    
    # Store references in app state for access in routes
    app.state.redis_client = redis_client
    app.state.sqlite_client = sqlite_client
    app.state.data_ingestion = data_ingestion
    app.state.sampler = sampler
    app.state.alert_manager = alert_manager
    app.state.binance_ws = binance_ws
    
    # Start WebSocket connection in background
    ws_task = asyncio.create_task(binance_ws.connect())
    
    logger.info("All services initialized successfully")
    
    yield
    
    # Shutdown
    logger.info("Shutting down services...")
    
    if binance_ws:
        await binance_ws.disconnect()
    
    ws_task.cancel()
    with suppress(asyncio.CancelledError):
        await ws_task
    
    if redis_client:
        await redis_client.disconnect()
    
    if sqlite_client:
        await sqlite_client.disconnect()
    
    logger.info("Shutdown complete")


# Create FastAPI application
app = FastAPI(
    title=settings.app_name,
    description="Real-time quantitative analytics for crypto trading",
    version="1.0.0",
    lifespan=lifespan,
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify allowed origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(data_router, prefix="/api/data", tags=["Data"])
app.include_router(analytics_router, prefix="/api/analytics", tags=["Analytics"])
app.include_router(alerts_router, prefix="/api/alerts", tags=["Alerts"])
app.include_router(export_router, prefix="/api/export", tags=["Export"])
app.include_router(websocket_router, prefix="/ws", tags=["WebSocket"])


@app.get("/")
async def root():
    """Root endpoint - health check"""
    return {
        "name": settings.app_name,
        "version": "1.0.0",
        "status": "running",
        "symbols": settings.symbols,
    }


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "redis": redis_client.is_connected if redis_client else False,
        "sqlite": sqlite_client.is_connected if sqlite_client else False,
        "websocket": binance_ws.is_connected if binance_ws else False,
    }

