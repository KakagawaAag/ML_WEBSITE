# Target Architecture — Roboflow Hosted Inference

**Target:** Replace server-side ONNX execution with Roboflow-hosted inference while preserving the existing website, Supabase project, and Vercel domain.

## 1. Target request flow

```text
Browser (public/)
    |
    | multipart image + model + confidence
    v
Node.js / Express API (Vercel)
    |
    | authenticated server-to-server request
    v
Roboflow Serverless Hosted Inference
    |
    | predictions JSON
    v
Node.js response adapter
    |
    | stable application response
    v
Browser: bounding boxes, labels, object count

Supabase remains responsible for authentication, profiles, and detection history.
```

The browser must never receive the Roboflow API key. Store it as a server-side Vercel environment variable and read it only in backend code.

## 2. Proposed repository structure

```text
ML_WEBSITE/
├── api/
│   └── index.js                 # Vercel entry point (if required by final routing setup)
├── config/
│   └── models.js                # Friendly model names and Roboflow model IDs
├── docs/
│   ├── PROJECT_BASELINE.md
│   └── TARGET_ARCHITECTURE.md
├── public/
│   ├── css/
│   ├── js/
│   │   ├── detect.js            # Detection page behavior
│   │   └── navigation.js
│   ├── pages/                   # Optional later page organization
│   └── ...                      # Existing HTML pages retained during migration
├── routes/
│   ├── detection.routes.js      # /api/detect and /api/detect/batch
│   └── status.routes.js         # /api/status
├── services/
│   ├── roboflow.service.js      # Calls hosted inference
│   └── detection-adapter.js     # Normalizes Roboflow predictions
├── middleware/
│   └── upload.js                # Image upload validation and limits
├── server.js                    # Express app composition
├── package.json
└── vercel.json                  # Add only after confirming required routing
```

This is a target layout, not a claim that these files already exist. We will move code in small steps and retain compatibility until each step is tested.

## 3. API contract to preserve for the frontend

Single-image detection should continue returning an application-level object with:

- `filename`
- `model`
- `imageWidth` and `imageHeight`
- `objectCount`
- `detections[]`, each containing `classId`, `className`, `confidence`, `x1`, `y1`, `x2`, and `y2`

Roboflow object-detection predictions typically provide center coordinates (`x`, `y`) and dimensions (`width`, `height`). The adapter converts these to corner coordinates expected by the current canvas renderer.

Batch detection should preserve the existing `totalImages`, `totalObjects`, and `results[]` response shape.

## 4. Model routing

The backend will use friendly aliases such as `durian`, `lemon`, `rambutan`, and `combined`. The actual Roboflow model identifiers will be configuration values, not hardcoded throughout route handlers.

- A single-fruit selection calls its configured hosted model.
- `combined` calls each configured model and merges the predictions, applying any required cross-model duplicate suppression.
- If the Roboflow deployment is instead one unified three-class model, the configuration can map all selections to that model and filter predictions by class.

The final strategy depends on the actual deployed Roboflow model IDs and class names.

## 5. Environment variables

Expected server-side setting:

- `ROBOFLOW_API_KEY`

Model identifiers will be configured separately, for example:

- `ROBOFLOW_DURIAN_MODEL_ID`
- `ROBOFLOW_LEMON_MODEL_ID`
- `ROBOFLOW_RAMBUTAN_MODEL_ID` (final variable spelling will be standardized in implementation)

Do not commit API keys, private credentials, or `.env` files. Configure secrets in Vercel project environment settings and in a local, ignored `.env` file for development.

## 6. Migration sequence

1. Confirm the Roboflow deployment IDs, model type, and class labels.
2. Add server-side configuration and a Roboflow service without changing the live detection page.
3. Add and test a response adapter using a known sample image.
4. Route the existing single-image endpoint through Roboflow while preserving its response contract.
5. Migrate batch detection.
6. Connect camera inference separately, with a deliberate frame-rate and request-volume limit.
7. Remove ONNX Runtime, Sharp, and local ONNX loading only after all required detection paths have passed regression tests.
8. Review repository assets and Vercel deployment configuration in a separate cleanup step.

## 7. Safety and deployment rules

- `main` is the Vercel production branch; every push may deploy to the live site.
- Do not remove ONNX models or training assets during the initial migration.
- Do not expose the Roboflow API key in frontend JavaScript, HTML, browser network URLs, or client-visible configuration.
- Validate file type, size, selected model, and confidence range on the backend.
- Avoid logging uploaded image contents, credentials, or credential-bearing URLs.
- Confirm Vercel runtime compatibility and request/body limits before enabling large batch or continuous camera requests.
- Test each endpoint locally and with a controlled production check before marking a migration step complete.

## 8. Open decisions

- Exact Roboflow workspace/project/version or model IDs.
- Whether there are three separate hosted models or one unified three-class model.
- Exact class labels returned by each hosted model.
- Whether Roboflow Serverless Hosted API is the selected deployment tier for all models.
- Whether camera detection should use periodic still-image requests or a Roboflow video/workflow path.
