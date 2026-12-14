import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import auth, bookings, catalog
from .db import initialize


@asynccontextmanager
async def lifespan(app):
    auth.secret()
    initialize()
    yield


app = FastAPI(title="SDU Library Booking", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173").split(","),
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
for router in (auth.router, catalog.router, bookings.router):
    app.include_router(router)

from pathlib import Path
from fastapi.staticfiles import StaticFiles

app.mount("/", StaticFiles(directory=Path(__file__).with_name("static"), html=True), name="frontend")
