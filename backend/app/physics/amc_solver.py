"""Analytical electromagnetic physics engine for periodic square-patch AMC unit cells.

Implements the Transmission-Line / Parallel-LC Surface Impedance model
(Sievenpiper / Luukkonen formulation) for normal-incidence plane-wave reflection
and phase-wrap-safe extraction of 0° resonance and ±90° AMC bandwidth.
"""

from __future__ import annotations

import numpy as np

# Physical constants
C0: float = 299_792_458.0        # Speed of light in vacuum (m/s)
EPS0: float = 8.854187817e-12    # Vacuum permittivity (F/m)
ETA0: float = 376.730313668      # Free-space wave impedance (Ohms)


def simulate_amc_phase(
    L_mm: float,
    G_mm: float,
    h_mm: float,
    eps_r: float = 4.4,
    tan_d: float = 0.02,
    f_min: float = 1.0,
    f_max: float = 10.0,
    n_pts: int = 901,
) -> tuple[np.ndarray, np.ndarray]:
    """Compute normal-incidence reflection phase (degrees) across frequency.

    Parameters
    ----------
    L_mm : float
        Square metallic patch side length in millimeters.
    G_mm : float
        Inter-patch gap width in millimeters.
    h_mm : float
        Grounded dielectric substrate thickness in millimeters.
    eps_r : float, default=4.4
        Relative permittivity of the dielectric substrate.
    tan_d : float, default=0.02
        Dielectric loss tangent.
    f_min : float, default=1.0
        Start frequency in GHz.
    f_max : float, default=10.0
        Stop frequency in GHz.
    n_pts : int, default=901
        Number of frequency samples.

    Returns
    -------
    tuple[np.ndarray, np.ndarray]
        Frequency array in GHz and reflection phase in degrees [-180, +180].
    """
    L = float(L_mm) * 1e-3
    G = float(G_mm) * 1e-3
    h = float(h_mm) * 1e-3
    p = L + G

    freqs_ghz = np.linspace(float(f_min), float(f_max), int(n_pts))
    omega = 2.0 * np.pi * freqs_ghz * 1e9

    # Effective patch-array capacitive grid impedance (Sievenpiper / Luukkonen)
    arg = np.clip(np.pi * G / (2.0 * p), 1e-5, np.pi / 2.0 - 1e-5)
    C_grid = (p * EPS0 * (eps_r + 1.0) / np.pi) * np.log(1.0 / np.sin(arg))

    # Complex dielectric properties and grounded slab input impedance
    eps_c = eps_r * (1.0 - 1j * tan_d)
    sqrt_eps = np.sqrt(eps_c)
    k_d = omega * sqrt_eps / C0
    Z_d = 1j * (ETA0 / sqrt_eps) * np.tan(k_d * h)

    # Capacitive grid impedance in parallel with grounded dielectric slab
    Z_g = 1.0 / (1j * omega * C_grid)
    Z_s = (Z_g * Z_d) / (Z_g + Z_d)

    # Normal-incidence reflection coefficient and phase in [-180, +180] deg
    Gamma = (Z_s - ETA0) / (Z_s + ETA0)
    phase_deg = np.degrees(np.angle(Gamma))

    return freqs_ghz, phase_deg


def extract_amc_metrics(freqs_ghz: np.ndarray, phase_deg: np.ndarray) -> dict:
    """Extract 0° AMC resonance frequency and ±90° operating bandwidth.

    Strictly filters out ±180° phase-wrap discontinuities by requiring
    adjacent sample deltas to be smaller than 90° at every crossing.
    """
    freqs = np.asarray(freqs_ghz, dtype=float)
    phase = np.asarray(phase_deg, dtype=float)

    empty_result = {
        "f0_ghz": None,
        "bw_ghz": None,
        "f_low_ghz": None,
        "f_high_ghz": None,
        "valid": False,
    }

    if len(freqs) < 2 or len(freqs) != len(phase):
        return empty_result

    f0_ghz: float | None = None
    cross_idx: int | None = None

    # 1. Detect genuine downward 0° crossing while rejecting ±180° phase wraps
    for i in range(len(phase) - 1):
        p1 = phase[i]
        p2 = phase[i + 1]
        if p1 >= 0.0 and p2 < 0.0 and abs(p1 - p2) < 90.0:
            frac = p1 / (p1 - p2)
            f0_ghz = float(freqs[i] + frac * (freqs[i + 1] - freqs[i]))
            cross_idx = i
            break

    if f0_ghz is None or cross_idx is None:
        return empty_result

    # 2. Walk backward from resonance to locate +90° crossing (lower band edge)
    f_low_ghz: float | None = None
    for j in range(cross_idx, 0, -1):
        p_prev = phase[j - 1]
        p_curr = phase[j]
        if p_prev >= 90.0 and p_curr < 90.0 and abs(p_prev - p_curr) < 90.0:
            frac_low = (p_prev - 90.0) / (p_prev - p_curr)
            f_low_ghz = float(freqs[j - 1] + frac_low * (freqs[j] - freqs[j - 1]))
            break

    # 3. Walk forward from resonance to locate -90° crossing (upper band edge)
    f_high_ghz: float | None = None
    for j in range(cross_idx, len(phase) - 1):
        p_curr = phase[j]
        p_next = phase[j + 1]
        if p_curr >= -90.0 and p_next < -90.0 and abs(p_curr - p_next) < 90.0:
            frac_high = (p_curr + 90.0) / (p_curr - p_next)
            f_high_ghz = float(freqs[j] + frac_high * (freqs[j + 1] - freqs[j]))
            break

    bw_ghz: float | None = None
    if f_low_ghz is not None and f_high_ghz is not None:
        bw_ghz = float(f_high_ghz - f_low_ghz)

    valid = (
        f0_ghz is not None
        and f_low_ghz is not None
        and f_high_ghz is not None
        and bw_ghz is not None
        and bw_ghz > 0.0
    )

    return {
        "f0_ghz": f0_ghz,
        "bw_ghz": bw_ghz,
        "f_low_ghz": f_low_ghz,
        "f_high_ghz": f_high_ghz,
        "valid": bool(valid),
    }
