from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from sharepointsync.settings import Settings
from sharepointsync.store import Store


@asynccontextmanager
async def _lifespan(app: FastAPI):
    store: Store = app.state.store
    scheduler = app.state.scheduler
    await store.init()
    await scheduler.start()
    yield
    await scheduler.stop()
    await store.close()


def create_app(settings: Settings) -> FastAPI:
    from sharepointsync.scheduler import SyncScheduler
    from sharepointsync.api.routes import auth, config, owui, relations, files

    store = Store(settings.db_path)
    scheduler = SyncScheduler(store)

    app = FastAPI(title="SharePointSync", lifespan=_lifespan)
    app.state.store = store
    app.state.scheduler = scheduler

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    for router in [auth.router, config.router, owui.router, relations.router, files.router]:
        app.include_router(router, prefix="/api")

    return app
