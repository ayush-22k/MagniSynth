"""Parametric AMC dataset generator and external HFSS/CST/openEMS CSV validator."""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

from app.physics.amc_solver import extract_amc_metrics, simulate_amc_phase

STANDARD_SUBSTRATES: tuple[float, ...] = (2.2, 3.55, 4.4, 6.15)
REQUIRED_UPLOAD_COLUMNS: tuple[str, ...] = ("L_mm", "G_mm", "h_mm", "f0_GHz", "BW_GHz")
DATASET_COLUMNS: list[str] = ["L_mm", "G_mm", "h_mm", "eps_r", "f0_GHz", "BW_GHz"]
DEFAULT_DATASET_PATH = Path(__file__).resolve().parents[2] / "data" / "amc_default_dataset.csv"


def generate_parametric_dataset(
    n_samples: int = 400,
    eps_r: float | None = None,
    seed: int = 42,
) -> pd.DataFrame:
    """Generate a clean parametric AMC dataset using the analytical EM physics engine."""
    if n_samples <= 0:
        raise ValueError("n_samples must be a positive integer.")

    rng = np.random.default_rng(seed)
    rows: list[dict[str, float]] = []
    max_attempts = max(n_samples * 25, 2000)
    attempts = 0

    while len(rows) < n_samples and attempts < max_attempts:
        attempts += 1
        l_mm = float(rng.uniform(8.0, 22.0))
        g_mm = float(rng.uniform(0.3, 2.5))
        h_mm = float(rng.uniform(1.2, 3.6))
        sub_eps = float(eps_r) if eps_r is not None else float(rng.choice(STANDARD_SUBSTRATES))

        freqs_ghz, phase_deg = simulate_amc_phase(
            L_mm=l_mm,
            G_mm=g_mm,
            h_mm=h_mm,
            eps_r=sub_eps,
        )
        metrics = extract_amc_metrics(freqs_ghz, phase_deg)

        if not metrics["valid"]:
            continue

        f0_ghz = metrics["f0_ghz"]
        bw_ghz = metrics["bw_ghz"]
        if f0_ghz is None or bw_ghz is None:
            continue

        if 1.8 <= f0_ghz <= 7.5 and bw_ghz > 0.02:
            rows.append(
                {
                    "L_mm": round(l_mm, 4),
                    "G_mm": round(g_mm, 4),
                    "h_mm": round(h_mm, 4),
                    "eps_r": round(sub_eps, 4),
                    "f0_GHz": round(f0_ghz, 4),
                    "BW_GHz": round(bw_ghz, 4),
                }
            )

    if len(rows) < n_samples:
        raise RuntimeError(
            f"Only collected {len(rows)} valid AMC samples after {attempts} attempts "
            f"(requested {n_samples})."
        )

    return pd.DataFrame(rows, columns=DATASET_COLUMNS)


def validate_uploaded_csv(df: pd.DataFrame) -> pd.DataFrame:
    """Validate and clean an external HFSS, CST, or openEMS parametric sweep CSV."""
    cleaned = df.copy()
    cleaned.columns = [str(col).strip() for col in cleaned.columns]

    missing_cols = [col for col in REQUIRED_UPLOAD_COLUMNS if col not in cleaned.columns]
    if missing_cols:
        raise ValueError(
            f"Missing required CSV columns: {', '.join(missing_cols)}. "
            f"Expected at minimum: {', '.join(REQUIRED_UPLOAD_COLUMNS)}."
        )

    if "eps_r" not in cleaned.columns:
        cleaned["eps_r"] = 4.4

    cleaned = cleaned[DATASET_COLUMNS].copy()
    for col in DATASET_COLUMNS:
        cleaned[col] = pd.to_numeric(cleaned[col], errors="coerce")

    cleaned = cleaned.replace([np.inf, -np.inf], np.nan).dropna()

    positive_mask = (cleaned[DATASET_COLUMNS] > 0).all(axis=1)
    cleaned = cleaned.loc[positive_mask].reset_index(drop=True)

    if len(cleaned) < 30:
        raise ValueError(
            f"Dataset must contain at least 30 valid positive rows after cleaning; "
            f"found only {len(cleaned)}."
        )

    return cleaned[DATASET_COLUMNS]


def main() -> None:
    """Generate the default multi-substrate parametric dataset and print summary stats."""
    df = generate_parametric_dataset(n_samples=400, eps_r=None, seed=42)
    DEFAULT_DATASET_PATH.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(DEFAULT_DATASET_PATH, index=False)

    nan_count = int(df.isna().sum().sum())
    print(f"Saved default dataset to: {DEFAULT_DATASET_PATH}")
    print(f"Total rows: {len(df)}")
    print(f"Total NaNs: {nan_count}")
    print(f"f0_GHz range: {df['f0_GHz'].min():.4f} - {df['f0_GHz'].max():.4f} GHz")
    print(f"BW_GHz range: {df['BW_GHz'].min():.4f} - {df['BW_GHz'].max():.4f} GHz")
    print("Counts per substrate (eps_r):")
    for eps_val, count in df["eps_r"].value_counts().sort_index().items():
        print(f"  eps_r = {eps_val}: {count}")


if __name__ == "__main__":
    main()
