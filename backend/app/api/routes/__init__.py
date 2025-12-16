"""API route modules"""

from .data import router as data_router
from .analytics import router as analytics_router
from .alerts import router as alerts_router
from .export import router as export_router

__all__ = [
    "data_router",
    "analytics_router",
    "alerts_router",
    "export_router",
]

