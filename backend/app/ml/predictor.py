"""Live forward/inverse inference and EM physics verification engine."""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any

import joblib
import numpy as np
from scipy.optimize import minimize

from app.physics.amc_solver import extract_amc_metrics, simulate_amc_phase

BACKEND_ROOT = Path(__file__).resolve().parents[2]
L_INIT_BOUNDS: tuple[float, float] = (6.0, 26.0)
L_REFINE_BOUNDS: tuple[float, float] = (5.0, 36.0)
G_BOUNDS: tuple[float, float] = (0.2, 3.5)


def _resolve_save_dir(dir_str: str) -> Path:
    path = Path(dir_str)
    if path.is_absolute() or path.exists():
        return path
    return BACKEND_ROOT / path


def _downsample_curve(
    freqs_ghz: np.ndarray,
    phase_deg: np.ndarray,
    target_pts: int = 180,
) -> list[dict[str, float]]:
    """Downsample reflection-phase curve cleanly for frontend plotting."""
    if len(freqs_ghz) == 0:
        return []
    count = min(target_pts, len(freqs_ghz))
    indices = np.unique(np.linspace(0, len(freqs_ghz) - 1, count, dtype=int))
    return [
        {"freq": round(float(freqs_ghz[i]), 4), "phase": round(float(phase_deg[i]), 2)}
        for i in indices
    ]


class AMCPredictor:
    """Loads serialized surrogate models and runs verified forward/inverse inference."""

    def __init__(self, save_dir: str = "saved_models") -> None:
        self.save_dir = _resolve_save_dir(save_dir)
        self.forward_models: dict[str, Any] = {}
        self.bw_model: Any = None
        self.inverse_model: Any = None
        self.metrics: dict[str, Any] = {}
        if (self.save_dir / "forward_models.joblib").exists():
            self.reload()

    def reload(self) -> None:
        """Hot-reload trained models and benchmark metadata from disk."""
        fwd_path = self.save_dir / "forward_models.joblib"
        bw_path = self.save_dir / "bw_model.joblib"
        inv_path = self.save_dir / "inverse_model.joblib"
        metrics_path = self.save_dir / "metrics.json"

        if not (fwd_path.exists() and bw_path.exists() and inv_path.exists()):
            raise FileNotFoundError(
                f"Trained model artifacts not found in {self.save_dir}. "
                "Run `python -m app.ml.trainer` first."
            )

        self.forward_models = joblib.load(fwd_path)
        self.bw_model = joblib.load(bw_path)
        self.inverse_model = joblib.load(inv_path)
        if metrics_path.exists():
            with metrics_path.open("r", encoding="utf-8") as fp:
                self.metrics = json.load(fp)
        else:
            self.metrics = {}

    def _ensure_loaded(self) -> None:
        if not self.forward_models or self.bw_model is None or self.inverse_model is None:
            self.reload()

    def predict_forward(
        self,
        L_mm: float,
        G_mm: float,
        h_mm: float,
        eps_r: float = 4.4,
        model_name: str = "SVR (RBF)",
    ) -> dict[str, Any]:
        """Predict resonance and bandwidth from geometry and verify via EM physics."""
        self._ensure_loaded()
        if model_name not in self.forward_models:
            available = ", ".join(self.forward_models.keys())
            raise ValueError(f"Unknown model_name '{model_name}'. Available: {available}")

        features = np.array([[float(L_mm), float(G_mm), float(h_mm), float(eps_r)]])
        selected_model = self.forward_models[model_name]

        t0 = time.perf_counter()
        pred_f0_ghz = float(selected_model.predict(features)[0])
        pred_bw_ghz = float(self.bw_model.predict(features)[0])
        inference_ms = round((time.perf_counter() - t0) * 1000.0, 4)

        all_models_f0 = {
            name: round(float(estimator.predict(features)[0]), 4)
            for name, estimator in self.forward_models.items()
        }

        freqs_ghz, phase_deg = simulate_amc_phase(
            L_mm=float(L_mm),
            G_mm=float(G_mm),
            h_mm=float(h_mm),
            eps_r=float(eps_r),
        )
        sim_metrics = extract_amc_metrics(freqs_ghz, phase_deg)
        sim_f0_ghz = sim_metrics["f0_ghz"]
        sim_bw_ghz = sim_metrics["bw_ghz"]

        if sim_f0_ghz is not None and sim_f0_ghz > 0.0:
            error_mhz = round(abs(pred_f0_ghz - sim_f0_ghz) * 1000.0, 2)
            error_pct = round(abs(pred_f0_ghz - sim_f0_ghz) / sim_f0_ghz * 100.0, 3)
        else:
            error_mhz = None
            error_pct = None

        return {
            "L_mm": round(float(L_mm), 4),
            "G_mm": round(float(G_mm), 4),
            "h_mm": round(float(h_mm), 4),
            "eps_r": round(float(eps_r), 4),
            "model_name": model_name,
            "pred_f0_ghz": round(pred_f0_ghz, 4),
            "pred_bw_ghz": round(pred_bw_ghz, 4),
            "all_models_f0": all_models_f0,
            "sim_f0_ghz": round(float(sim_f0_ghz), 4) if sim_f0_ghz is not None else None,
            "sim_bw_ghz": round(float(sim_bw_ghz), 4) if sim_bw_ghz is not None else None,
            "f_low_ghz": (
                round(float(sim_metrics["f_low_ghz"]), 4)
                if sim_metrics["f_low_ghz"] is not None
                else None
            ),
            "f_high_ghz": (
                round(float(sim_metrics["f_high_ghz"]), 4)
                if sim_metrics["f_high_ghz"] is not None
                else None
            ),
            "valid": bool(sim_metrics["valid"]),
            "error_mhz": error_mhz,
            "error_pct": error_pct,
            "inference_ms": inference_ms,
            "curve": _downsample_curve(freqs_ghz, phase_deg, target_pts=180),
        }

    def predict_inverse(
        self,
        target_f0_ghz: float,
        h_mm: float,
        eps_r: float = 4.4,
        refine: bool = True,
    ) -> dict[str, Any]:
        """Synthesize unit-cell dimensions for a target frequency and verify via physics."""
        self._ensure_loaded()
        target_f0 = float(target_f0_ghz)
        h_val = float(h_mm)
        eps_val = float(eps_r)

        inv_input = np.array([[target_f0, h_val, eps_val]])
        t0 = time.perf_counter()
        raw_pred = self.inverse_model.predict(inv_input)[0]
        inference_ms = round((time.perf_counter() - t0) * 1000.0, 4)

        l_init = float(np.clip(raw_pred[0], L_INIT_BOUNDS[0], L_INIT_BOUNDS[1]))
        g_init = float(np.clip(raw_pred[1], G_BOUNDS[0], G_BOUNDS[1]))

        l_final, g_final = l_init, g_init

        if refine:
            def _objective(params: np.ndarray) -> float:
                l_cand = float(params[0])
                g_cand = float(params[1])
                if not (
                    L_REFINE_BOUNDS[0] <= l_cand <= L_REFINE_BOUNDS[1]
                    and G_BOUNDS[0] <= g_cand <= G_BOUNDS[1]
                ):
                    penalty = 100.0 * (
                        max(0.0, L_REFINE_BOUNDS[0] - l_cand) ** 2
                        + max(0.0, l_cand - L_REFINE_BOUNDS[1]) ** 2
                        + max(0.0, G_BOUNDS[0] - g_cand) ** 2
                        + max(0.0, g_cand - G_BOUNDS[1]) ** 2
                    )
                    return 50.0 + penalty

                freqs_c, phase_c = simulate_amc_phase(
                    L_mm=l_cand,
                    G_mm=g_cand,
                    h_mm=h_val,
                    eps_r=eps_val,
                    n_pts=451,
                )
                metrics_c = extract_amc_metrics(freqs_c, phase_c)
                if not metrics_c["valid"] or metrics_c["f0_ghz"] is None:
                    return 50.0
                return abs(float(metrics_c["f0_ghz"]) - target_f0)

            step_l = max(1.0, 0.08 * l_init)
            step_g = 0.15 if g_init + 0.15 <= G_BOUNDS[1] else -0.15
            initial_simplex = np.array(
                [
                    [l_init, g_init],
                    [min(L_REFINE_BOUNDS[1], l_init + step_l), g_init],
                    [l_init, float(np.clip(g_init + step_g, G_BOUNDS[0], G_BOUNDS[1]))],
                ],
                dtype=float,
            )

            res = minimize(
                _objective,
                x0=np.array([l_init, g_init], dtype=float),
                method="Nelder-Mead",
                options={
                    "initial_simplex": initial_simplex,
                    "maxiter": 60,
                    "xatol": 1e-3,
                    "fatol": 1e-4,
                },
            )
            l_opt = float(np.clip(res.x[0], L_REFINE_BOUNDS[0], L_REFINE_BOUNDS[1]))
            g_opt = float(np.clip(res.x[1], G_BOUNDS[0], G_BOUNDS[1]))

            # Keep refined dimensions if they improve or remain valid
            if _objective(np.array([l_opt, g_opt])) <= _objective(np.array([l_init, g_init])):
                l_final, g_final = l_opt, g_opt

        p_mm = l_final + g_final

        freqs_ghz, phase_deg = simulate_amc_phase(
            L_mm=l_final,
            G_mm=g_final,
            h_mm=h_val,
            eps_r=eps_val,
        )
        sim_metrics = extract_amc_metrics(freqs_ghz, phase_deg)
        sim_f0_ghz = sim_metrics["f0_ghz"]
        sim_bw_ghz = sim_metrics["bw_ghz"]

        if sim_f0_ghz is not None:
            error_mhz = round(abs(float(sim_f0_ghz) - target_f0) * 1000.0, 2)
            error_pct = round(abs(float(sim_f0_ghz) - target_f0) / target_f0 * 100.0, 3)
        else:
            error_mhz = None
            error_pct = None

        return {
            "target_f0_ghz": round(target_f0, 4),
            "h_mm": round(h_val, 4),
            "eps_r": round(eps_val, 4),
            "refined": bool(refine),
            "L_mm": round(l_final, 4),
            "G_mm": round(g_final, 4),
            "p_mm": round(p_mm, 4),
            "ml_init_L_mm": round(l_init, 4),
            "ml_init_G_mm": round(g_init, 4),
            "sim_f0_ghz": round(float(sim_f0_ghz), 4) if sim_f0_ghz is not None else None,
            "sim_bw_ghz": round(float(sim_bw_ghz), 4) if sim_bw_ghz is not None else None,
            "f_low_ghz": (
                round(float(sim_metrics["f_low_ghz"]), 4)
                if sim_metrics["f_low_ghz"] is not None
                else None
            ),
            "f_high_ghz": (
                round(float(sim_metrics["f_high_ghz"]), 4)
                if sim_metrics["f_high_ghz"] is not None
                else None
            ),
            "error_mhz": error_mhz,
            "error_pct": error_pct,
            "inference_ms": inference_ms,
            "curve": _downsample_curve(freqs_ghz, phase_deg, target_pts=180),
        }
