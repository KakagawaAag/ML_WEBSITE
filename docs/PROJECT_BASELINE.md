# Project Baseline

**Repository:** `KakagawaAag/ML_WEBSITE`  
**Baseline branch:** `main`  
**Baseline commit:** `72280064d09fdcf97d540f8b8ca8b025d1bdcbe5`  
**Recorded:** 2026-12-07

This document records the repository's observed state before restructuring. It is documentation only; no application behavior is changed by this baseline.

## 1. Current architecture

| Area | Current implementation |
|---|---|
| Frontend | Static HTML, CSS, and browser JavaScript in `public/` |
| Backend | Express application in root-level `server.js` |
| Authentication / database | Supabase browser client in `public/supabase.js` |
| Image preprocessing | Sharp; resize, letterbox padding, RGB conversion, normalization |
| Inference | ONNX Runtime Node.js |
| Detection models | Separate Durian, Lemon, and Rambutan ONNX models |
| Model training | Ultralytics YOLO scripts in `training/` |
| Hosting | Existing Vercel project; `main` is the production branch |

## 2. Repository structure observed

```text
ML_WEBSITE/
├── .postman/
├── .vercel/
├── dataset/
├── dataset_split/
├── docs/
├── models/
├── node_modules/
├── postman/
├── public/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   ├── detect.js
│   │   └── navigation.js
│   ├── dashboard.html
│   ├── detect.html
│   ├── index.html
│   ├── model-performance.html
│   ├── register.html
│   ├── supabase.js
│   └── user-management.html
├── runs/
├── training/
│   ├── export_models.py
│   ├── model_debug.py
│   ├── train_models.py
│   └── YOLO11 pretrained weights
├── package-lock.json
├── package.json
└── server.js
```

The Git tree contained 2,428 entries at the baseline commit. This includes 1,411 entries under the committed `node_modules/` directory.

## 3. Backend routes observed

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/status` | Waits for model loading and reports backend/model status |
| POST | `/api/detect` | Runs single-image detection |
| POST | `/api/detect/batch` | Runs detection on multiple uploaded images |

The backend currently loads the three ONNX sessions during startup. Combined detection runs all three models and merges their detections.

## 4. Models and training assets

- `models/durian.onnx`
- `models/lemon.onnx`
- `models/rambutan.onnx`
- Training scripts are stored in `training/`.
- YOLO training outputs, evaluation images, CSV results, and checkpoints are stored in `runs/`.
- Dataset files and a separate split dataset are committed under `dataset/` and `dataset_split/`.

## 5. Existing integration points

- Supabase URL and a publishable key are configured in `public/supabase.js`.
- The frontend imports the Supabase browser client directly.
- The Express application serves static files from `public/`.
- The app is configured not to call `app.listen()` when `process.env.VERCEL` is set.

## 6. Findings to address during later milestones

These are observations, not changes made in this commit:

1. **Frontend API URL:** `public/detect.html` sends single-image requests to `http://localhost:3000/api/detect`. This will not target the deployed domain when used in production.
2. **Deployment configuration:** No root-level `vercel.json` was present in the inspected tree. The current Vercel routing/build behavior needs to be verified before changing the backend layout.
3. **Repository contents:** `node_modules/`, datasets, model files, training weights, and training outputs are committed. The current `.gitignore` only contains `.vercel` and `.env*`.
4. **Dataset portability:** `dataset/data.yaml` contains an absolute Windows path. This may not work on another machine without adjustment.
5. **Debug output:** `server.js` contains detailed image and tensor diagnostic logging. We should review which logs are useful outside local debugging.
6. **Frontend completeness:** The detection page contains controls and placeholder messaging for features that are not fully connected; the model-performance page also contains placeholder analytics/history.

## 7. Restructuring goals

1. Preserve the existing production domain and Supabase project.
2. Preserve working login, registration, account settings, and detection behavior.
3. Separate frontend pages/assets, backend routes, services, and configuration without changing behavior unnecessarily.
4. Decide which model and dataset assets belong in Git versus external storage or training-only locations.
5. Make local and Vercel API routing consistent.
6. Verify the hosting limits and runtime compatibility before choosing the final inference deployment design.
7. Add tests and validate each small change before considering it complete.

## 8. Baseline status

- [x] Repository and current branch inspected
- [x] Existing architecture documented
- [x] Existing API routes recorded
- [x] Initial deployment and organization risks recorded
- [ ] Restructuring started
- [ ] Backend modules separated
- [ ] Frontend resources reorganized
- [ ] Deployment compatibility verified
- [ ] Regression checks completed

**Baseline rule:** Do not delete or replace an existing feature, model, dataset, or integration until its purpose and dependencies have been checked and a safe alternative has been verified.
