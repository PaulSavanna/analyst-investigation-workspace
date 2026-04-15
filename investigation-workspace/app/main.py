from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import auth, cases, health, jobs, logs
from app.core.config import Settings, get_settings
from app.db.session import create_database_engine, create_session_factory
from app.models import workspace  # noqa: F401
from app.services.seed import init_database


def create_app(settings: Settings | None = None) -> FastAPI:
    app_settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        engine = create_database_engine(app_settings.database_url)
        session_factory = create_session_factory(engine)

        app.state.settings = app_settings
        app.state.engine = engine
        app.state.session_factory = session_factory

        init_database(
            engine=engine,
            session_factory=session_factory,
            seed_demo_data=app_settings.seed_demo_data,
        )

        try:
            yield
        finally:
            engine.dispose()

    app = FastAPI(
        title=app_settings.app_name,
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=app_settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health.router, prefix=app_settings.api_prefix)
    app.include_router(auth.router, prefix=app_settings.api_prefix)
    app.include_router(cases.router, prefix=app_settings.api_prefix)
    app.include_router(logs.router, prefix=app_settings.api_prefix)
    app.include_router(jobs.router, prefix=app_settings.api_prefix)

    return app


app = create_app()
