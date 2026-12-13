"""FastAPI application entrypoint for JanVoice."""

from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import router
from app.api.civic_intake import router as civic_intake_router
from app.config import settings
from app.database.db import init_db
from app.utils.errors import JanVoiceError
from app.security.auth_context import reset_current_user_email, reset_current_user_id, set_current_user_email, set_current_user_id
from app.security.firebase import verify_bearer_token


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Voice-first multilingual civic grievance filing agent (100% local, zero paid APIs).",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def require_firebase_identity(request: Request, call_next):
    """Protect all API routes in the hosted deployment; local development stays simple."""
    if (
        (not settings.require_firebase_auth and not request.url.path.startswith("/api/v1/"))
        or not request.url.path.startswith("/api/")
        or request.method == "OPTIONS"
    ):
        return await call_next(request)

    authorization = request.headers.get("authorization", "")
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        return JSONResponse(
            status_code=401,
            content={"detail": {"error_code": "AUTH_REQUIRED", "message": "Sign in to continue.", "recoverable": True}},
        )

    try:
        identity = verify_bearer_token(token.strip())
    except Exception:
        return JSONResponse(
            status_code=401,
            content={"detail": {"error_code": "AUTH_INVALID", "message": "Your session expired. Please try again.", "recoverable": True}},
        )

    context_token = set_current_user_id(identity["uid"])
    email_token = set_current_user_email(identity.get("email"))
    try:
        return await call_next(request)
    finally:
        reset_current_user_id(context_token)
        reset_current_user_email(email_token)


@app.exception_handler(JanVoiceError)
async def janvoice_error_handler(_request: Request, exc: JanVoiceError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.to_dict()},
    )


app.include_router(router)
app.include_router(civic_intake_router)

if not settings.require_firebase_auth and settings.database_backend == "sqlite":
    from app.api.pan import router as pan_router

    app.include_router(pan_router)
