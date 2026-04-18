from __future__ import annotations

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from localfeed.collector import Collector
from localfeed.processor import Processor
from localfeed.settings import Settings
from localfeed.store import Store


@asynccontextmanager
async def lifespan(app: FastAPI):
    store: Store = app.state.store
    collector: Collector = app.state.collector
    await store.init()
    await collector.start()
    yield
    await collector.stop()
    await store.close()


def create_app(settings: Settings) -> FastAPI:
    app = FastAPI(title="LocalFeed", version="0.1.0", lifespan=lifespan)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    store = Store(settings.db_path, settings.media_dir)
    processor = Processor(settings.litellm_base_url, settings.litellm_api_key, settings.litellm_model)
    collector = Collector(store, processor, settings.media_dir)

    app.state.store = store
    app.state.collector = collector

    # Serve downloaded images
    if os.path.isdir(settings.media_dir):
        app.mount("/media/images", StaticFiles(directory=settings.media_dir), name="media")

    from localfeed.api.routes import config, feed, sources
    app.include_router(feed.router, prefix="/api")
    app.include_router(sources.router, prefix="/api")
    app.include_router(config.router, prefix="/api")

    return app
