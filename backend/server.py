"""Nexus Trade — FastAPI backend entry point."""
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import logging
import os

from fastapi import APIRouter, FastAPI
from motor.motor_asyncio import AsyncIOMotorClient
from starlette.middleware.cors import CORSMiddleware

import auth as auth_mod
import journal as journal_mod
import market as market_mod
import signals as signals_mod

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("nexus")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI(title="Nexus Trade API")

api_router = APIRouter(prefix="/api")


@api_router.get("/")
async def root():
    return {"app": "Nexus Trade", "status": "ok"}


@api_router.get("/health")
async def health():
    return {"ok": True}


# Mount sub-routers
auth_router = auth_mod.build_router(db)
api_router.include_router(auth_router)
api_router.include_router(market_mod.build_router())
api_router.include_router(signals_mod.build_router(db))
api_router.include_router(journal_mod.build_router(db, auth_router.get_current_user))

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origin_regex=r".*",
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    await auth_mod.ensure_indexes(db)
    await auth_mod.seed_admin(db)
    logger.info("Nexus Trade API started — admin seeded, indexes ensured")


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
