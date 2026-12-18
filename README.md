# MagniSynth

**Full-Stack Machine Learning Platform for Artificial Magnetic Conductor (AMC) Forward & Inverse Design**

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.167-009688?logo=fastapi&logoColor=white)
![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-1.10-F7931E?logo=scikitlearn&logoColor=white)
![XGBoost](https://img.shields.io/badge/XGBoost-3.4-EB5A28)
![SciPy](https://img.shields.io/badge/SciPy-1.18-8CAAE6?logo=scipy&logoColor=white)
![Recharts](https://img.shields.io/badge/Recharts-2-22B5BF)

---

## Problem Statement & Solution

Designing an Artificial Magnetic Conductor (AMC) unit cell—a periodic metallic metasurface over a grounded dielectric substrate that exhibits an in-phase ($0^\circ$) reflection phase at a target frequency—traditionally requires hundreds of slow, trial-and-error full-wave electromagnetic simulations in commercial solvers such as **ANSYS HFSS** or **CST Microwave Studio**. Tuning a single geometry can take hours.

**MagniSynth** replaces repetitive full-wave sweeps with a **Forward & Inverse Machine Learning Surrogate Engine** backed by an analytical electromagnetic surface-impedance solver:
- **Inverse Synthesis:** Enter a target $0^\circ$ resonance frequency ($1.80\text{–}7.50\text{ GHz}$) and substrate to synthesize physical unit-cell dimensions ($L, G, p$) in milliseconds, verified immediately by the analytical EM solver.
- **Forward Surrogate Benchmarking:** Compare five regression models (`SVR (RBF)`, `MLP (64-64)`, `KNN (k=5)`, `Gradient Boosting`, `XGBoost`) on resonance frequency (`f0_GHz`) and $\pm 90^\circ$ AMC bandwidth (`BW_GHz`) prediction.
- **CSV Lab & Live Retraining:** Generate multi-substrate parametric datasets or upload external **HFSS / CST / openEMS** CSV sweeps to validate and retrain all models on the fly.

---

## System Architecture

```mermaid
flowchart LR
    UI["React + Tailwind Dashboard\n(4 Workspaces, Recharts, 2D SVG)"] <-->|"REST / JSON + Multipart CSV"| API["FastAPI + Pydantic v2\n(/api/* Endpoints, Lifespan, CORS)"]
    API <--> PHYS["EM Physics Engine\n(amc_solver.py: LC Surface Impedance,\n±180° Phase-Wrap Filter)"]
    API <--> ML["ML Pipeline\n(trainer.py & predictor.py:\n5 Forward + Inverse MLP + Nelder-Mead)"]
    ML <--> STORE["Joblib Models & CSV Store\n(saved_models/, data/)"]
```

---

## Key Features & Dashboard Workspaces

1. **Inverse Designer:** Interactive target-frequency and thickness sliders, quick-band presets (`2.45 GHz Wi-Fi`, `3.50 GHz 5G Sub-6`, `5.40 GHz Base Paper`), substrate material presets (`FR-4`, `Rogers RO4003C`, `RT/duroid 5880`, `Rogers RO3006`, or custom $\varepsilon_r$), physics refinement toggle, 5 live KPI cards, a Recharts reflection-phase curve with shaded $\pm 90^\circ$ AMC band, and a proportional 2D copper-patch SVG visualizer.
2. **ML Benchmark:** 5-model comparison table (`Test R²`, `5-Fold CV R²`, `MAE`, `RMSE`, `Train`, `Batch Pred`), horizontal MAE bar chart, interactive parity scatter plot ($y = x$), and a Forward Prediction Playground.
3. **Dataset & CSV Lab:** Drag-and-drop external HFSS/CST/openEMS `.csv` uploader with automatic schema validation and live retraining, parametric dataset generator, searchable 50-row preview table, and CSV export.
4. **Physics & Speedup:** Computational speedup comparison (~180 min full-wave sweep vs. millisecond ML inference) and electromagnetic principles cards (PEC vs. AMC reflection, parallel-LC model, $\pm 180^\circ$ phase-wrap filtering).

> **Screenshots (add captures to `docs/screenshots/`):**
> - `docs/screenshots/inverse-designer.png`
> - `docs/screenshots/ml-benchmark.png`
> - `docs/screenshots/dataset-lab.png`

---

## Measured ML Benchmark Results

All metrics below are measured directly from `backend/saved_models/metrics.json` (400-sample multi-substrate dataset, 80/20 train-test split, 5-fold shuffled cross-validation).

### Forward Surrogate Benchmark (`f0_GHz`)

| Model | Test R² | 5-Fold CV R² | MAE (MHz) | RMSE (MHz) | Train Time (ms) | Batch Pred (ms) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **SVR (RBF)** *(Best)* | `0.99938` | `0.99926` | `17.94` | `32.67` | `617.26` | `4.941` |
| **MLP (64-64)** | `0.99450` | `0.99125` | `77.57` | `97.50` | `2940.19` | `2.494` |
| **KNN (k=5)** | `0.94979` | `0.93507` | `199.67` | `294.48` | `15.46` | `10.209` |
| **Gradient Boosting** | `0.93307` | `0.95223` | `206.30` | `340.00` | `608.90` | `3.318` |
| **XGBoost** | `0.92518` | `0.93957` | `241.75` | `359.47` | `1255.17` | `4.107` |

### Inverse Design Verification (`h = 1.6 mm`, `eps_r = 4.4`, `refine = True`)

| Target $f_0$ | Predicted $L$ (mm) | Predicted $G$ (mm) | Periodicity $p$ (mm) | Verified $f_0$ (GHz) | $\pm 90^\circ$ BW (GHz) | Error (MHz) | Error (%) | Inference (ms) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **2.45 GHz** | `30.4695` | `0.2287` | `30.6983` | `2.4500` | `0.2014` | `0.02` | `0.001%` | `16.3673` |
| **3.50 GHz** | `21.0784` | `0.6584` | `21.7369` | `3.5000` | `0.4108` | `0.00` | `0.000%` | `0.6752` |
| **5.40 GHz** | `13.2842` | `1.5299` | `14.8141` | `5.4000` | `0.9774` | `0.00` | `0.000%` | `0.6455` |

### Speedup Comparison

- **Conventional Full-Wave 100-Point Sweep (HFSS / CST):** ~`180 min` (representative estimate)
- **MagniSynth ML Surrogate:** `< 2 ms` typical single-sample inference (`~99.9%` design-cycle reduction)

---

## Directory Structure

```text
MagniSynth/
├── .gitignore
├── README.md
├── PROJECT_PROGRESS.md
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py
│   │   ├── schemas.py
│   │   ├── api/
│   │   │   ├── __init__.py
│   │   │   └── routes.py
│   │   ├── ml/
│   │   │   ├── __init__.py
│   │   │   ├── dataset.py
│   │   │   ├── predictor.py
│   │   │   └── trainer.py
│   │   └── physics/
│   │       ├── __init__.py
│   │       └── amc_solver.py
│   ├── data/
│   │   └── amc_default_dataset.csv
│   ├── saved_models/
│   │   ├── bw_model.joblib
│   │   ├── forward_models.joblib
│   │   ├── inverse_model.joblib
│   │   └── metrics.json
│   └── tests/
│       ├── __init__.py
│       └── test_api.py
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── index.css
        ├── main.jsx
        ├── api/
        │   └── client.js
        └── components/
            ├── DatasetManager.jsx
            ├── InverseDesigner.jsx
            ├── ModelBenchmark.jsx
            ├── Navbar.jsx
            ├── PhysicsOverview.jsx
            ├── ReflectionPhaseChart.jsx
            └── UnitCellSVG.jsx
```

---

## REST API Endpoint Reference

| Method | Endpoint | Payload / Params | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | — | Returns service status, phase, `models_loaded`, `dataset_rows`, and `best_model`. |
| `GET` | `/api/models/metrics` | — | Returns `metrics.json` (benchmarks, parity data, substrates) + `speedup_comparison`. |
| `POST` | `/api/predict/inverse` | `{target_f0_ghz, h_mm, eps_r, refine}` | Synthesizes unit-cell dimensions (`L_mm`, `G_mm`, `p_mm`), verifies resonance, and returns error + 180-pt curve. |
| `POST` | `/api/predict/forward` | `{L_mm, G_mm, h_mm, eps_r, model_name}` | Predicts `f0_GHz` & `BW_GHz`, compares all 5 models, and returns physics verification + 180-pt curve. |
| `GET` | `/api/dataset/preview` | — | Returns dataset summary (`total_rows`, `f0`/`BW` bounds, `substrates`) and first 50 rows. |
| `GET` | `/api/dataset/export` | — | Streams active dataset as `magnisynth_amc_dataset.csv` (`text/csv`). |
| `POST` | `/api/dataset/generate` | `{n_samples, eps_r}` | Generates a fresh parametric dataset, retrains all ML models, and hot-reloads the predictor. |
| `POST` | `/api/dataset/upload` | `multipart/form-data` (`file` `.csv`) | Validates an external HFSS/CST/openEMS CSV sweep, retrains all models, and hot-reloads the predictor. |

---

## Local Setup & Running Instructions

### 1. Backend (FastAPI + ML)

**Windows PowerShell:**
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**macOS / Linux / WSL 2 (Ubuntu):**
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
> **Windows Smart App Control Note:** On Windows 11 systems with Smart App Control enabled, unsigned `.pyd` binaries inside `pandas`/`scipy`/`xgboost` may be blocked natively. Running the backend inside **WSL 2 (Ubuntu)** avoids this without modifying Windows Security settings.

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev -- --port 5173
```

### 3. Tests & Production Build
```bash
# Backend integration tests (from backend/)
pytest -v

# Frontend production bundle (from frontend/)
npm run build
```

---

## Importing External ANSYS HFSS / CST / openEMS Datasets

Upload any `.csv` parametric sweep in the **Dataset & CSV Lab** tab:
- **Required columns:** `L_mm`, `G_mm`, `h_mm`, `f0_GHz`, `BW_GHz`
- **Optional column:** `eps_r` (defaults to `4.4` if omitted)
- **Constraints:** Minimum `30` valid, strictly positive numeric rows.
- **$\pm 180^\circ$ Phase-Wrap Assumption:** When extracting `f0_GHz` and `BW_GHz` from raw full-wave phase sweeps, ensure $\pm 180^\circ$ wrap discontinuities are filtered (e.g., $|\Delta\phi| < 90^\circ$ across adjacent frequency steps) so false zero-crossings are not included.

---

## Future Roadmap

- Full-wave ANSYS HFSS / CST validation dataset benchmarking against the analytical surrogate.
- Support for slotted, Jerusalem-cross, and multi-band AMC unit-cell topologies.
- Oblique-incidence angle ($\theta$) and TE/TM polarization support.
- Docker Compose configuration for one-command backend + frontend deployment.
