#!/usr/bin/env python3
"""
Single-command runner for Gemscap Quant Analytics Backend
Usage: python run.py
"""

import uvicorn
import os
import sys

# Add the backend directory to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.config import get_settings

settings = get_settings()


def main():
    """Run the FastAPI application"""
    # Ensure data directory exists
    os.makedirs("data", exist_ok=True)
    
    print(f"""
    ╔══════════════════════════════════════════════════════════════╗
    ║         Gemscap Quantitative Analytics Backend               ║
    ║                                                              ║
    ║  Starting server on http://localhost:8000                    ║
    ║  API Docs: http://localhost:8000/docs                        ║
    ║  Symbols: {', '.join(s.upper() for s in settings.symbols):<40} ║
    ╚══════════════════════════════════════════════════════════════╝
    """)
    
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=settings.debug,
        log_level="debug" if settings.debug else "info",
    )


if __name__ == "__main__":
    main()

