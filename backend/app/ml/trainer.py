"""ML training, cross-validation benchmarking, and serialization pipeline."""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.model_selection import KFold, cross_val_score, train_test_split
from sklearn.neighbors import KNeighborsRegressor
from sklearn.neural_network import MLPRegressor
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVR
from xgboost import XGBRegressor

BACKEND_ROOT = Path(__file__).resolve().parents[2]


def _resolve_input_path(path_str: str) -> Path:
    path = Path(path_str)
    if path.is_absolute() or path.exists():
        return path
    return BACKEND_ROOT / path


def _resolve_output_dir(dir_str: str) -> Path:
    path = Path(dir_str)
    if path.is_absolute() or (Path.cwd() / "app").is_dir():
        return path
    return BACKEND_ROOT / path


def _build_forward_candidates() -> dict[str, Any]:
    """Instantiate the five forward resonance surrogate regressors."""
    return {
        "SVR (RBF)": Pipeline(
            [
                ("scaler", StandardScaler()),
                ("model", SVR(C=50.0, gamma="scale", epsilon=0.005)),
            ]
        ),
        "MLP (64-64)": Pipeline(
            [
                ("scaler", StandardScaler()),
                (
                    "model",
                    MLPRegressor(
                        hidden_layer_sizes=(64, 64),
                        max_iter=2000,
                        early_stopping=True,
                        random_state=42,
                    ),
                ),
            ]
        ),
        "XGBoost": XGBRegressor(
            n_estimators=250,
            max_depth=5,
            learning_rate=0.06,
            random_state=42,
            verbosity=0,
        ),
        "Gradient Boosting": GradientBoostingRegressor(
            n_estimators=250,
            max_depth=4,
            learning_rate=0.06,
            random_state=42,
        ),
        "KNN (k=5)": Pipeline(
            [
                ("scaler", StandardScaler()),
                ("model", KNeighborsRegressor(n_neighbors=5, weights="distance")),
            ]
        ),
    }


def train_and_save_models(
    df: pd.DataFrame | None = None,
    dataset_path: str = "data/amc_default_dataset.csv",
    save_dir: str = "saved_models",
) -> dict[str, Any]:
    """Train forward/inverse AMC surrogate models, benchmark them, and serialize artifacts."""
    if df is None:
        resolved_dataset = _resolve_input_path(dataset_path)
        df = pd.read_csv(resolved_dataset)

    X = df[["L_mm", "G_mm", "h_mm", "eps_r"]].values
    y_f0 = df["f0_GHz"].values
    y_bw = df["BW_GHz"].values
    X_inv = df[["f0_GHz", "h_mm", "eps_r"]].values
    y_inv = df[["L_mm", "G_mm"]].values

    X_train, X_test, y_train, y_test = train_test_split(
        X, y_f0, test_size=0.2, random_state=42
    )

    cv_splitter = KFold(n_splits=5, shuffle=True, random_state=42)
    forward_candidates = _build_forward_candidates()
    trained_forward_models: dict[str, Any] = {}
    benchmarks: list[dict[str, Any]] = []
    parity_data: dict[str, list[dict[str, float]]] = {}

    for name, estimator in forward_candidates.items():
        t_train_start = time.perf_counter()
        estimator.fit(X_train, y_train)
        train_time_ms = round((time.perf_counter() - t_train_start) * 1000.0, 2)

        t_pred_start = time.perf_counter()
        y_pred = estimator.predict(X_test)
        batch_predict_ms = round((time.perf_counter() - t_pred_start) * 1000.0, 3)

        test_r2 = round(float(r2_score(y_test, y_pred)), 5)
        cv_scores = cross_val_score(
            _build_forward_candidates()[name], X, y_f0, cv=cv_splitter, scoring="r2"
        )
        cv5_r2 = round(float(np.mean(cv_scores)), 5)
        mae_mhz = round(float(mean_absolute_error(y_test, y_pred) * 1000.0), 2)
        rmse_mhz = round(float(root_mean_squared_error(y_test, y_pred) * 1000.0), 2)

        trained_forward_models[name] = estimator
        parity_data[name] = [
            {"actual": round(float(a), 4), "predicted": round(float(p), 4)}
            for a, p in zip(y_test, y_pred)
        ]
        benchmarks.append(
            {
                "model": name,
                "test_r2": test_r2,
                "cv5_r2": cv5_r2,
                "mae_mhz": mae_mhz,
                "rmse_mhz": rmse_mhz,
                "train_time_ms": train_time_ms,
                "batch_predict_ms": batch_predict_ms,
            }
        )

    benchmarks.sort(key=lambda item: item["mae_mhz"])
    best_model = benchmarks[0]["model"]

    # Forward bandwidth surrogate model trained on full dataset
    bw_model = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("model", SVR(C=50.0, gamma="scale", epsilon=0.005)),
        ]
    )
    bw_model.fit(X, y_bw)

    # Inverse geometry synthesis model trained on full dataset
    inverse_model = Pipeline(
        [
            ("scaler", StandardScaler()),
            (
                "model",
                MLPRegressor(
                    hidden_layer_sizes=(64, 64, 32),
                    max_iter=2500,
                    random_state=42,
                ),
            ),
        ]
    )
    inverse_model.fit(X_inv, y_inv)

    resolved_save_dir = _resolve_output_dir(save_dir)
    resolved_save_dir.mkdir(parents=True, exist_ok=True)

    joblib.dump(trained_forward_models, resolved_save_dir / "forward_models.joblib")
    joblib.dump(bw_model, resolved_save_dir / "bw_model.joblib")
    joblib.dump(inverse_model, resolved_save_dir / "inverse_model.joblib")

    metrics_payload: dict[str, Any] = {
        "best_model": best_model,
        "dataset_rows": int(len(df)),
        "f0_min_ghz": round(float(df["f0_GHz"].min()), 4),
        "f0_max_ghz": round(float(df["f0_GHz"].max()), 4),
        "substrates": [round(float(val), 4) for val in sorted(df["eps_r"].unique())],
        "benchmarks": benchmarks,
        "parity_data": parity_data,
    }

    with (resolved_save_dir / "metrics.json").open("w", encoding="utf-8") as fp:
        json.dump(metrics_payload, fp, indent=2)

    return metrics_payload


def main() -> None:
    """Train all models on the default dataset and print a formatted benchmark table."""
    metrics = train_and_save_models()
    print(f"Best Forward Model: {metrics['best_model']}")
    print(
        f"Dataset: {metrics['dataset_rows']} rows | "
        f"f0 range: {metrics['f0_min_ghz']:.4f} - {metrics['f0_max_ghz']:.4f} GHz | "
        f"Substrates: {metrics['substrates']}"
    )
    print()
    header = (
        f"{'Model':<20} | {'Test R2':>9} | {'CV5 R2':>9} | "
        f"{'MAE (MHz)':>10} | {'RMSE (MHz)':>10} | {'Train (ms)':>10} | {'Pred (ms)':>9}"
    )
    print(header)
    print("-" * len(header))
    for row in metrics["benchmarks"]:
        print(
            f"{row['model']:<20} | {row['test_r2']:>9.5f} | {row['cv5_r2']:>9.5f} | "
            f"{row['mae_mhz']:>10.2f} | {row['rmse_mhz']:>10.2f} | "
            f"{row['train_time_ms']:>10.2f} | {row['batch_predict_ms']:>9.3f}"
        )


if __name__ == "__main__":
    main()
