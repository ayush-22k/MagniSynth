"""FastAPI application entry point for MagniSynth."""

from __future__ import annotations

import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import routes
from app.ml.dataset import generate_parametric_dataset
from app.ml.predictor import AMCPredictor
from app.ml.trainer import train_and_save_models

BACKEND_ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = BACKEND_ROOT / "data"
SAVED_MODELS_DIR = BACKEND_ROOT / "saved_models"
DEFAULT_DATASET_PATH = DATA_DIR / "amc_default_dataset.csv"
ACTIVE_DATASET_PATH = DATA_DIR / "amc_active_dataset.csv"
REQUIRED_MODEL_FILES = (
    "forward_models.joblib",
    "bw_model.joblib",
    "inverse_model.joblib",
    "metrics.json",
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    SAVED_MODELS_DIR.mkdir(parents=True, exist_ok=True)

    if not DEFAULT_DATASET_PATH.exists():
        df = generate_parametric_dataset(n_samples=400, eps_r=None, seed=42)
        df.to_csv(DEFAULT_DATASET_PATH, index=False)

    models_missing = any(
        not (SAVED_MODELS_DIR / filename).exists()
        for filename in REQUIRED_MODEL_FILES
    )
    if models_missing:
        train_and_save_models(
            dataset_path=str(DEFAULT_DATASET_PATH),
            save_dir=str(SAVED_MODELS_DIR),
        )

    app.state.predictor = AMCPredictor(save_dir=str(SAVED_MODELS_DIR))
    app.state.active_dataset_path = (
        ACTIVE_DATASET_PATH if ACTIVE_DATASET_PATH.exists() else DEFAULT_DATASET_PATH
    )
    yield


app = FastAPI(
    title="MagniSynth API",
    version="1.0.0",
    description="ML-Assisted Artificial Magnetic Conductor Forward & Inverse Design API",
    lifespan=lifespan,
)

allowed_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]
extra_origin = os.getenv("FRONTEND_ORIGIN")
if extra_origin and extra_origin not in allowed_origins:
    allowed_origins.append(extra_origin)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(routes.router)
