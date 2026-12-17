"""Automated integration test suite for the MagniSynth FastAPI backend."""

from __future__ import annotations

import io
from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.api import routes
from app.main import app
from app.ml.trainer import train_and_save_models

EXPECTED_MODELS = {
    "SVR (RBF)",
    "MLP (64-64)",
    "XGBoost",
    "Gradient Boosting",
    "KNN (k=5)",
}


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_health_check(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["phase"] == 4
    assert data["models_loaded"] is True
    assert data["dataset_rows"] >= 30
    assert isinstance(data["best_model"], str) and len(data["best_model"]) > 0


def test_models_metrics(client: TestClient) -> None:
    response = client.get("/api/models/metrics")
    assert response.status_code == 200
    data = response.json()

    model_names = {entry["model"] for entry in data["benchmarks"]}
    assert model_names == EXPECTED_MODELS
    assert "parity_data" in data
    for model_name in EXPECTED_MODELS:
        assert model_name in data["parity_data"]
        assert len(data["parity_data"][model_name]) > 0

    speedup = data["speedup_comparison"]
    assert speedup["full_wave_sweep_est_min"] == 180
    assert speedup["ml_single_inference_ms"] > 0
    assert speedup["design_cycle_reduction_pct"] == 99.9


@pytest.mark.parametrize("target_f0", [2.45, 3.50, 5.40])
def test_inverse_design_target_bands(client: TestClient, target_f0: float) -> None:
    response = client.post(
        "/api/predict/inverse",
        json={
            "target_f0_ghz": target_f0,
            "h_mm": 1.6,
            "eps_r": 4.4,
            "refine": True,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["error_pct"] < 2.0
    assert data["p_mm"] == pytest.approx(data["L_mm"] + data["G_mm"], rel=1e-3)
    assert len(data["curve"]) >= 100


def test_inverse_validation_bounds(client: TestClient) -> None:
    response = client.post(
        "/api/predict/inverse",
        json={
            "target_f0_ghz": 15.0,
            "h_mm": 1.6,
            "eps_r": 4.4,
            "refine": True,
        },
    )
    assert response.status_code == 422


def test_forward_prediction_and_invalid_model(client: TestClient) -> None:
    valid_res = client.post(
        "/api/predict/forward",
        json={
            "L_mm": 12.0,
            "G_mm": 1.0,
            "h_mm": 1.6,
            "eps_r": 4.4,
            "model_name": "SVR (RBF)",
        },
    )
    assert valid_res.status_code == 200
    data = valid_res.json()
    assert len(data["all_models_f0"]) == 5
    assert set(data["all_models_f0"].keys()) == EXPECTED_MODELS
    assert len(data["curve"]) >= 100
    assert data["sim_f0_ghz"] > 0

    invalid_res = client.post(
        "/api/predict/forward",
        json={
            "L_mm": 12.0,
            "G_mm": 1.0,
            "h_mm": 1.6,
            "eps_r": 4.4,
            "model_name": "RandomModel",
        },
    )
    assert invalid_res.status_code == 400
    assert "Unknown model_name" in invalid_res.json()["detail"]


def test_dataset_preview_and_export(client: TestClient) -> None:
    preview_res = client.get("/api/dataset/preview")
    assert preview_res.status_code == 200
    preview = preview_res.json()
    assert "summary" in preview
    assert preview["summary"]["total_rows"] >= 30
    assert isinstance(preview["rows"], list)
    assert 0 < len(preview["rows"]) <= 50

    export_res = client.get("/api/dataset/export")
    assert export_res.status_code == 200
    assert "text/csv" in export_res.headers["content-type"]
    assert len(export_res.text.splitlines()) > 30


def test_dataset_upload_invalid_and_valid(client: TestClient) -> None:
    default_path: Path = routes.DEFAULT_DATASET_PATH
    active_path: Path = routes.ACTIVE_DATASET_PATH

    # 1. Invalid CSV missing required columns -> HTTP 400
    bad_csv = b"L_mm,G_mm,h_mm,BW_GHz\n12.0,1.0,1.6,0.9\n"
    bad_res = client.post(
        "/api/dataset/upload",
        files={"file": ("bad_sweep.csv", bad_csv, "text/csv")},
    )
    assert bad_res.status_code == 400
    assert "f0_GHz" in bad_res.json()["detail"]

    # 2. Valid 40-row CSV -> HTTP 200 + live retrain, then restore default 400-row dataset
    try:
        df_40 = pd.read_csv(default_path).head(40)
        buf = io.BytesIO()
        df_40.to_csv(buf, index=False)
        valid_res = client.post(
            "/api/dataset/upload",
            files={"file": ("hfss_sweep_40.csv", buf.getvalue(), "text/csv")},
        )
        assert valid_res.status_code == 200
        payload = valid_res.json()
        assert payload["dataset_rows"] == 40
        assert len(payload["benchmarks"]) == 5
        assert payload["best_model"] in EXPECTED_MODELS
    finally:
        if active_path.exists():
            active_path.unlink()
        app.state.active_dataset_path = default_path
        train_and_save_models(
            dataset_path=str(default_path),
            save_dir=str(routes.SAVED_MODELS_DIR),
        )
        app.state.predictor.reload()
