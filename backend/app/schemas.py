"""Pydantic v2 request and response schemas for the MagniSynth REST API."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class InversePredictRequest(BaseModel):
    target_f0_ghz: float = Field(
        ...,
        ge=1.8,
        le=7.5,
        description="Target 0-degree AMC resonance frequency in GHz",
    )
    h_mm: float = Field(
        1.6,
        ge=0.8,
        le=5.0,
        description="Dielectric substrate thickness in mm",
    )
    eps_r: float = Field(
        4.4,
        ge=1.5,
        le=12.0,
        description="Relative permittivity of substrate",
    )
    refine: bool = Field(
        True,
        description="Apply fast bounded physics refinement to inverse MLP output",
    )


class ForwardPredictRequest(BaseModel):
    L_mm: float = Field(
        ...,
        ge=5.0,
        le=30.0,
        description="Square copper patch length in mm",
    )
    G_mm: float = Field(
        ...,
        ge=0.1,
        le=5.0,
        description="Inter-patch gap width in mm",
    )
    h_mm: float = Field(
        1.6,
        ge=0.8,
        le=5.0,
        description="Dielectric substrate thickness in mm",
    )
    eps_r: float = Field(
        4.4,
        ge=1.5,
        le=12.0,
        description="Relative permittivity of substrate",
    )
    model_name: str = Field(
        "SVR (RBF)",
        description="Forward surrogate model name",
    )


class GenerateDatasetRequest(BaseModel):
    n_samples: int = Field(
        400,
        ge=100,
        le=1000,
        description="Number of valid AMC unit-cell samples to generate",
    )
    eps_r: float | None = Field(
        None,
        ge=1.5,
        le=12.0,
        description="Fixed substrate permittivity, or None for multi-substrate sampling",
    )


class CurvePoint(BaseModel):
    freq: float
    phase: float


class InversePredictResponse(BaseModel):
    target_f0_ghz: float
    h_mm: float
    eps_r: float
    refined: bool
    L_mm: float
    G_mm: float
    p_mm: float
    ml_init_L_mm: float
    ml_init_G_mm: float
    sim_f0_ghz: float
    sim_bw_ghz: float
    f_low_ghz: float
    f_high_ghz: float
    error_mhz: float
    error_pct: float
    inference_ms: float
    curve: list[CurvePoint]


class ForwardPredictResponse(BaseModel):
    L_mm: float
    G_mm: float
    h_mm: float
    eps_r: float
    model_name: str
    pred_f0_ghz: float
    pred_bw_ghz: float
    all_models_f0: dict[str, float]
    sim_f0_ghz: float
    sim_bw_ghz: float
    f_low_ghz: float
    f_high_ghz: float
    error_mhz: float
    error_pct: float
    inference_ms: float
    curve: list[CurvePoint]


class HealthResponse(BaseModel):
    status: str
    phase: int
    models_loaded: bool
    dataset_rows: int
    best_model: str


class DatasetActionResponse(BaseModel):
    message: str
    dataset_rows: int
    best_model: str
    benchmarks: list[dict[str, Any]]
