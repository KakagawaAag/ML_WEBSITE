# Target Architecture — Local ONNX Inference

**Target:** Retain the existing ONNX Runtime inference architecture while reorganizing the project into maintainable modules. The application must continue using the Durian, Lemon, and Rambutan ONNX models.

## 1. Target request flow

```text
Browser (public/)
    |
    | multipart image + model + confidence
    v
Node.js / Express API
    |
    | validate upload and request
    v
Sharp preprocessing
    |
    | resize, letterbox, RGB, normalize
    v
ONNX Runtime
    |
    | run selected model(s)
    v
Detection decoder + NMS
    |
    | normalized application response
    v
Browser: bounding boxes, labels, object count

Supabase remains responsible for authentication, profiles, and detection history.
```

Inference remains in the Node.js backend using the local ONNX model files. The browser must not load the ONNX models or perform inference.

## 2. Proposed repository structure

```text
ML_WEBSITE/
├── config/
│   └── models.js                 # Model paths, labels, image settings
├── docs/
│   ├── PROJECT_BASELINE.md
│   └── TARGET_ARCHITECTURE.md
├── middleware/
│   └── upload.js                 # Multer upload validation and limits
├── models/
│   ├── durian.onnx
│   ├── lemon.onnx
│   └── rambutan.onnx
├── public/
│   ├── css/
│   ├── js/
│   │   ├── detect.js             # Detection page behavior
│   │   └── navigation.js
│   └── ...                       # Existing HTML pages retained
├── routes/
│   ├── detection.routes.js       # /api/detect and /api/detect/batch
│   └── status.routes.js          # /api/status
├── services/
│   ├── model.service.js          # ONNX session loading and inference
│   ├── image.service.js          # Sharp preprocessing
│   └── detection.service.js      # Decoding, NMS, and response assembly
├── training/                     # Training/export scripts, retained
├── server.js                     # Express app composition and startup
├── package.json
└── vercel.json                   # Add or revise only after verifying deployment needs
```

This is a target layout, not a claim that these files already exist. Existing paths and behavior will be retained until each migration step is tested. Dataset and training-output cleanup is a separate decision; do not delete those assets as part of this code reorganization.

## 3. Existing API contract to preserve

Single-image detection should continue returning:

- `filename`
- `model`
- `imageWidth` and `imageHeight`
- `objectCount`
- `detections[]`, each containing `classId`, `className`, `confidence`, `x1`, `y1`, `x2`, and `y2`

Batch detection should preserve `totalImages`, `totalObjects`, and `results[]`.

The frontend should call a same-origin path such as `/api/detect`, not a hardcoded localhost URL, so local and deployed environments can use the same client code.

## 4. Model behavior

- `durian`, `lemon`, and `rambutan` select their respective ONNX sessions.
- `combined` runs all three models and merges predictions.
- Confidence filtering, coordinate restoration, and non-maximum suppression remain backend responsibilities.
- Keep the current model input contract (640 × 640 RGB, normalized float32, NCHW) unless model metadata and regression tests establish that a change is required.

## 5. Dependencies and configuration

The current inference dependencies are:

- `onnxruntime-node` — ONNX model execution.
- `sharp` — image preprocessing.
- `express` — HTTP API and static frontend.
- `multer` — multipart image uploads.

Keep Supabase browser configuration separate from server-only secrets. Do not commit service-role keys, private credentials, or local `.env` files.

## 6. Migration sequence

1. Confirm and document the current ONNX model files, input/output tensor shapes, and class mapping.
2. Separate model configuration and ONNX session loading into a service without changing API behavior.
3. Separate Sharp preprocessing and tensor construction.
4. Separate output decoding, coordinate mapping, and NMS.
5. Move API handlers into route modules while preserving endpoint paths and response shapes.
6. Connect the frontend to same-origin API routes and verify single-image detection.
7. Migrate and test batch detection.
8. Connect camera detection separately, with deliberate frame-rate and request-volume limits.
9. Review Vercel runtime compatibility, deployment bundle size, model storage, and request limits before changing deployment configuration.
10. Review repository hygiene (dependencies, datasets, model weights, training outputs) separately and only remove tracked assets after confirming they are not required.

## 7. Safety and deployment rules

- `main` is the Vercel production branch; each push may deploy to the live site.
- Do not delete or replace the ONNX models or training assets during the initial reorganization.
- Do not change model preprocessing, tensor layout, class mapping, or output decoding without comparing results against known test images.
- Validate file type, size, selected model, and confidence range on the backend.
- Avoid logging uploaded image contents or sensitive user data.
- Confirm that the deployed Vercel runtime can package and load the required ONNX Runtime binaries and model assets. If it cannot, choose a compatible ONNX hosting arrangement rather than silently switching inference providers.
- Test each endpoint locally and with a controlled production check before marking a migration step complete.

## 8. Current known issues to address

- The current `public/detect.html` contains a hardcoded `http://localhost:3000/api/detect` request; it must be changed to a same-origin API path.
- The current frontend detection code is largely embedded in `detect.html`, while `public/js/detect.js` is only a small fetch fragment. Consolidate carefully without losing canvas rendering or camera controls.
- The current backend contains diagnostic logging and all inference logic in one file; separate these responsibilities incrementally.
- The current repository tracks `node_modules/`, datasets, ONNX models, and training artifacts. Determine the proper long-term storage and deployment treatment before cleanup.
