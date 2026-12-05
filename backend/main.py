"""ASTRAVIGIL Unified Backend Entrypoint (Render single-service FastAPI app).

Combines:
  - Orbital Risk Engine (backend/orbital_risk) -> /api/orbital/* (+ /api/orbital/health)
  - Mission Intelligence Engine (backend/mission_intelligence) -> /api/mission/* (+ /api/mission/health)

Start command (from backend/ rootDir):
    uvicorn main:app --host 0.0.0.0 --port $PORT
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

from fastapi import APIRouter, FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

BACKEND_DIR = Path(__file__).resolve().parent
ORBITAL_RISK_DIR = BACKEND_DIR / "orbital_risk"

for _path in (str(ORBITAL_RISK_DIR), str(BACKEND_DIR)):
    if _path not in sys.path:
        sys.path.insert(0, _path)

# Existing Orbital Risk Engine modules (uses `app.*` relative to backend/orbital_risk)
from app.core.config import parse_allowed_origins  # noqa: E402
from app.orbital_engine.router import (  # noqa: E402
    get_health as orbital_get_health,
    router as orbital_router,
)
from app.schemas.orbital import HealthResponse as OrbitalHealthResponse  # noqa: E402

# Existing Mission Intelligence modules (package under backend/mission_intelligence)
from mission_intelligence.mission_routes import (  # noqa: E402
    MissionApiError,
    health_check as mission_health_check,
    router as mission_router,
)
from mission_intelligence.schemas import (  # noqa: E402
    ErrorDetail as MissionErrorDetail,
    HealthResponse as MissionHealthResponse,
    StandardErrorResponse as MissionStandardErrorResponse,
)


def _without_root_health(source_router: APIRouter) -> APIRouter:
    """Clone routes except conflicting root `/health` so unified `/health` stays unambiguous."""
    filtered = APIRouter()
    for route in source_router.routes:
        if getattr(route, "path", None) == "/health":
            continue
        filtered.routes.append(route)
    return filtered


app = FastAPI(
    title="ASTRAVIGIL Unified Space Intelligence API",
    description=(
        "Combined ASTRAVIGIL backend hosting Orbital Risk Engine (/api/orbital/*) "
        "and Mission Intelligence Engine (/api/mission/*) as a single FastAPI service."
    ),
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# Read CORS allowed origins strictly from ALLOWED_ORIGINS (safe localhost defaults, never '*')
app.add_middleware(
    CORSMiddleware,
    allow_origins=parse_allowed_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(MissionApiError)
async def mission_api_error_handler(_request: Request, exc: MissionApiError) -> JSONResponse:
    body = MissionStandardErrorResponse(
        error=MissionErrorDetail(
            code=exc.code,
            message=exc.message,
            status=exc.status_code,
            details=exc.details,
        )
    )
    return JSONResponse(status_code=exc.status_code, content=body.model_dump())


@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException) -> JSONResponse:
    code = (
        "NOT_FOUND"
        if exc.status_code == status.HTTP_404_NOT_FOUND
        else "BAD_REQUEST"
        if exc.status_code == status.HTTP_400_BAD_REQUEST
        else f"HTTP_{exc.status_code}"
    )
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": {
                "code": code,
                "message": str(exc.detail),
                "status": exc.status_code,
                "details": None,
            },
            "detail": exc.detail,
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    _request: Request, exc: RequestValidationError
) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "Invalid request parameter",
                "status": 422,
                "details": exc.errors(),
            },
            "detail": exc.errors(),
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, _exc: Exception) -> JSONResponse:
    return JSONResponse(
        status_code=500,
        content={
            "error": {
                "code": "INTERNAL_SERVER_ERROR",
                "message": "An unexpected error occurred in the ASTRAVIGIL API.",
                "status": 500,
                "details": None,
            }
        },
    )


@app.get("/", tags=["System"])
async def root():
    """Unified service banner."""
    return {
        "platform": "ASTRAVIGIL",
        "tagline": "Beyond Collision Detection. Protecting What Satellites Make Possible.",
        "services": ["orbital_risk", "mission_intelligence"],
        "health": "/health",
        "documentation": "/docs",
    }


@app.get("/health", tags=["System"])
async def health():
    """Fast Render health check endpoint with zero heavy work."""
    return {"status": "ok"}


# Preserve sub-service health endpoints under non-conflicting paths
app.add_api_route(
    "/api/orbital/health",
    orbital_get_health,
    methods=["GET"],
    response_model=OrbitalHealthResponse,
    summary="Orbital Engine Health & Telemetry",
    tags=["Orbital Risk Engine"],
)
app.add_api_route(
    "/api/mission/health",
    mission_health_check,
    methods=["GET"],
    response_model=MissionHealthResponse,
    summary="Mission Intelligence Health & Telemetry",
    tags=["ASTRAVIGIL Mission Intelligence"],
)

# Reuse both engines' routers cleanly without duplicating business logic
app.include_router(_without_root_health(orbital_router))
app.include_router(_without_root_health(mission_router))


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("main:app", host="0.0.0.0", port=port)
