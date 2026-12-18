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

## Machine Learning Models & Benchmark Results

Implemented in [`backend/app/ml/trainer.py`](backend/app/ml/trainer.py) and [`backend/app/ml/predictor.py`](backend/app/ml/predictor.py):

- **Forward Resonance Surrogates:** Five regression architectures (`SVR (RBF)`, `MLP (64-64)`, `KNN (k=5)`, `Gradient Boosting`, `XGBoost`) trained on `[L_mm, G_mm, h_mm, eps_r] -> f0_GHz` using an 80/20 train/test split and 5-fold cross-validation.
- **Forward Bandwidth Surrogate:** `SVR (RBF)` predicting the $\pm 90^\circ$ AMC operating bandwidth `BW_GHz`.
- **Inverse Synthesis Engine:** Multi-output `MLPRegressor (64-64-32)` mapping `[target_f0_GHz, h_mm, eps_r] -> [L_mm, G_mm]`, paired with bounded Nelder-Mead physics refinement and instant EM curve verification.

### Achieved Forward Benchmark (`backend/saved_models/metrics.json`, 400 Samples)

| Model | Test R² | 5-Fold CV R² | MAE (MHz) | RMSE (MHz) | Train (ms) | Batch Pred (ms) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **SVR (RBF)** *(Best)* | `0.99938` | `0.99926` | `17.94` | `32.67` | `162.54` | `1.813` |
| **MLP (64-64)** | `0.99450` | `0.99125` | `77.57` | `97.50` | `571.86` | `0.400` |
| **KNN (k=5)** | `0.94979` | `0.93507` | `199.67` | `294.48` | `9.93` | `3.816` |
| **Gradient Boosting** | `0.93307` | `0.95223` | `206.30` | `340.00` | `170.65` | `0.640` |
| **XGBoost** | `0.92518` | `0.93957` | `241.75` | `359.47` | `247.06` | `3.141` |

---

## REST API Endpoint Reference

Implemented in [`backend/app/schemas.py`](backend/app/schemas.py), [`backend/app/api/routes.py`](backend/app/api/routes.py), and [`backend/app/main.py`](backend/app/main.py) (prefix: `/api`):

| Method | Endpoint | Payload / Params | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | — | Returns service status, phase, model-loaded flag, active dataset row count, and best model name. |
| `GET` | `/api/models/metrics` | — | Returns `metrics.json` (benchmarks, parity data, substrates) enriched with `speedup_comparison`. |
| `POST` | `/api/predict/inverse` | `{target_f0_ghz, h_mm, eps_r, refine}` | Synthesizes unit-cell dimensions (`L_mm`, `G_mm`, `p_mm`), verifies resonance via physics solver, and returns error metrics + 180-pt phase curve. |
| `POST` | `/api/predict/forward` | `{L_mm, G_mm, h_mm, eps_r, model_name}` | Predicts resonance (`f0_GHz`) and bandwidth (`BW_GHz`), compares all 5 models, and returns physics verification + 180-pt phase curve. |
| `GET` | `/api/dataset/preview` | — | Returns summary statistics (`total_rows`, `f0`/`BW` bounds, substrates) and the first 50 rows of the active dataset. |
| `GET` | `/api/dataset/export` | — | Streams the active CSV dataset as `magnisynth_amc_dataset.csv` (`text/csv`). |
| `POST` | `/api/dataset/generate` | `{n_samples, eps_r}` | Generates a new parametric dataset, retrains all ML models, hot-reloads the predictor, and returns updated benchmarks. |
| `POST` | `/api/dataset/upload` | `multipart/form-data` (`file` `.csv`) | Validates an external HFSS/CST/openEMS CSV sweep, retrains all ML models, hot-reloads the predictor, and returns updated benchmarks. |

---

## Frontend Dashboard Features

Implemented in [`frontend/src/`](frontend/src/App.jsx) with React, Vite, Tailwind CSS, Recharts, and Lucide React:

1. **Inverse Designer (`InverseDesigner.jsx`, `ReflectionPhaseChart.jsx`, `UnitCellSVG.jsx`):**
   - Interactive sliders/inputs for target $0^\circ$ resonance (`1.80–7.50 GHz`), substrate thickness (`1.2–3.6 mm`), substrate material presets (`FR-4`, `Rogers RO4003C`, `RT/duroid 5880`, `Rogers RO3006`, or custom $\varepsilon_r$), quick-preset buttons (`2.45 GHz`, `3.50 GHz`, `5.40 GHz`), and physics refinement toggle.
   - 5 live KPI cards, a Recharts reflection-phase curve (`-180°` to `+180°`) with shaded $\pm 90^\circ$ AMC band, and a proportional 2D copper-patch unit-cell SVG visualizer.
2. **ML Benchmark (`ModelBenchmark.jsx`):**
   - 5-model comparison table (`Test R²`, `5-Fold CV R²`, `MAE`, `RMSE`, `Train`, `Batch Pred`), horizontal MAE bar chart, interactive parity scatter plot (`y = x`), and a Forward Prediction Playground.
3. **Dataset & CSV Lab (`DatasetManager.jsx`):**
   - Drag-and-drop external HFSS / CST / openEMS `.csv` uploader with automatic validation & live model retraining, parametric dataset generator, searchable 50-row preview table, and CSV export.
4. **Physics & Speedup (`PhysicsOverview.jsx`):**
   - Side-by-side computational speedup comparison (`~180 min` full-wave sweep vs. `< 2 ms` ML surrogate) and cards explaining PEC vs. AMC reflection, the equivalent parallel-LC model, and $\pm 180^\circ$ phase-wrap filtering.

---

## Planned Architecture & Features

- **Phase 2 — Electromagnetic Physics Engine:** Analytical Transmission-Line / Parallel-LC Surface Impedance solver (1–10 GHz), ±180° phase-wrap filter, and HFSS/CST/openEMS CSV validator. *(Completed)*
- **Phase 3 — ML Training & Benchmarking:** Five forward regressors + inverse multi-output MLP with bounded physics refinement. *(Completed)*
- **Phase 4 — FastAPI REST API:** Health, metrics, forward/inverse inference, dataset generation, and CSV upload/retraining endpoints. *(Completed)*
- **Phase 5 — Scientific Engineering Dashboard:** Four-workspace dark-themed React UI (Inverse Designer, ML Benchmark, Dataset & CSV Lab, Physics & Speedup). *(Completed)*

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
