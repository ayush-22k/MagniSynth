# MagniSynth

**Full-Stack Machine Learning Platform for Artificial Magnetic Conductor (AMC) Forward & Inverse Design**

---

## Problem Statement

Designing an Artificial Magnetic Conductor (AMC) unit cell—a periodic metallic metasurface over a grounded dielectric substrate that exhibits a 0° reflection phase at a target frequency—traditionally requires hundreds of slow, trial-and-error full-wave electromagnetic simulations in commercial solvers such as ANSYS HFSS or CST Microwave Studio. Tuning a single geometry can take hours.

**MagniSynth** replaces repetitive full-wave sweeps with a **Forward & Inverse Machine Learning Surrogate Engine**:
- **Inverse Synthesis:** Enter a target operating frequency and substrate to receive the required physical unit-cell dimensions in milliseconds, verified immediately by an analytical electromagnetic physics engine.
- **Forward Surrogate Benchmarking:** Compare five regression models (SVR, MLP, XGBoost, Gradient Boosting, KNN) on resonance frequency and ±90° AMC bandwidth prediction.
- **CSV Lab & Live Retraining:** Generate parametric datasets or upload external HFSS / CST / openEMS CSV sweeps to retrain the models on the fly.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend API** | FastAPI, Uvicorn, Pydantic v2, Python-Multipart |
| **EM Physics & Data** | Python 3, NumPy, SciPy, Pandas |
| **Machine Learning** | Scikit-Learn, XGBoost, Joblib |
| **Frontend UI** | React, Vite, Tailwind CSS, Recharts, Lucide React, Axios |
| **Testing** | Pytest, HTTPX |

---

## Electromagnetic Physics Engine & Dataset

Implemented in [`backend/app/physics/amc_solver.py`](backend/app/physics/amc_solver.py) and [`backend/app/ml/dataset.py`](backend/app/ml/dataset.py):

- **Analytical Surface-Impedance Solver:** Models a periodic square-patch AMC unit cell over a grounded dielectric slab using the Sievenpiper / Luukkonen capacitive grid impedance ($Z_g$) in parallel with the lossy grounded substrate transmission-line impedance ($Z_d$) to compute normal-incidence reflection phase $\angle\Gamma(f)$ across `1.0–10.0 GHz`.
- **$\pm 180^\circ$ Phase-Wrap Filter:** `extract_amc_metrics` guards every crossing (`0°`, `+90°`, `-90°`) with $|\Delta\phi| < 90^\circ$ so phase-wrap jumps between $+180^\circ$ and $-180^\circ$ never produce false resonances, and linearly interpolates the exact $0^\circ$ resonance (`f0_GHz`) and $\pm 90^\circ$ operating bandwidth (`BW_GHz`).
- **Multi-Substrate Parametric Dataset:** Generates 400 clean samples across four standard microwave substrates (`eps_r` $\in \{2.2, 3.55, 4.4, 6.15\}$), saved to `backend/data/amc_default_dataset.csv`.
- **External HFSS / CST / openEMS CSV Schema:** Accepts parametric sweeps containing `L_mm`, `G_mm`, `h_mm`, `f0_GHz`, `BW_GHz` (and optional `eps_r`, defaulting to `4.4`), enforcing numeric coercion, positivity checks, and a minimum of 30 valid rows.

---

## Planned Architecture & Features

- **Phase 2 — Electromagnetic Physics Engine:** Analytical Transmission-Line / Parallel-LC Surface Impedance solver (1–10 GHz), ±180° phase-wrap filter, and HFSS/CST/openEMS CSV validator. *(Completed)*
- **Phase 3 — ML Training & Benchmarking:** Five forward regressors + inverse multi-output MLP with bounded physics refinement. *(Pending)*
- **Phase 4 — FastAPI REST API:** Health, metrics, forward/inverse inference, dataset generation, and CSV upload/retraining endpoints. *(Pending)*
- **Phase 5 — Scientific Engineering Dashboard:** Four-workspace dark-themed React UI (Inverse Designer, ML Benchmark, Dataset & CSV Lab, Physics & Speedup). *(Pending)*

---

## Local Setup (Phase 1 Scaffold)

### Backend
```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate | macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```
