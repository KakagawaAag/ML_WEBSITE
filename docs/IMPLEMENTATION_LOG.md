# Implementation Log

**Repository:** `KakagawaAag/ML_WEBSITE`  
**Branch:** `main`  
**Purpose:** Record each restructuring change, its commit, scope, and verification status.

> Changes are committed directly to `main`, which is the Vercel production branch. A commit may trigger a production deployment. A GitHub commit or static source inspection does not, by itself, prove that the deployed application works.

## 2026-12-07 — Backend modularization

### Step 1 — Extract ONNX model configuration and session loading

**Status:** Source changes committed; runtime verification pending.

**Files added**
- `config/models.js` — centralizes the 640px model input size and the Durian, Lemon, and Rambutan ONNX file paths and labels.
- `services/model.service.js` — creates and retains one ONNX Runtime session for each configured model and exposes the shared `modelsReady` promise.

**File updated**
- `server.js` — imports the model configuration, sessions, and readiness promise from the new modules.

**Behavior intentionally preserved**
- Existing model filenames and labels.
- ONNX Runtime session creation at application startup.
- Shared sessions reused by single-image and combined detection.

**Commits**
- `27c13317b7e94be825bf647a80e9e1837c286177` — extract model configuration.
- `375f979357b78389776722201378397087a160c1` — isolate model session loading.
- `58b0264654d8e5d1a62e47d635fc58a7031898cb` — update server imports and references.

**Verification**
- Re-fetched the committed files from `main`.
- Confirmed all three model keys remain configured and the session service creates sessions from those configured paths.
- Runtime inference and Vercel deployment have not yet been tested.

### Step 2 — Extract image preprocessing

**Status:** Source changes committed; runtime verification pending.

**File added**
- `services/image.service.js` — owns Sharp image decoding/rotation, aspect-ratio-preserving resize, 114-valued letterbox padding, RGB conversion, normalization, and ONNX tensor construction.

**File updated**
- `server.js` — imports and calls `preprocessImage()`; preprocessing-specific Sharp and tensor-construction code has been removed from the server module.

**Behavior intentionally preserved**
- 640 × 640 input dimensions.
- Aspect ratio and centered letterbox calculations.
- Padding value RGB(114, 114, 114).
- RGB channel order and normalization by 255.
- Float32 tensor layout `[1, 3, 640, 640]`.
- Original image dimensions and letterbox metadata returned for bounding-box coordinate restoration.
- Existing diagnostic logging within preprocessing.

**Commits**
- `2a8022e4886a5cf13ca986e263148a700012a56e` — add image preprocessing service.
- `f27bc8026f2566a48bce7687a375b45d6a2a2054` — update server to use the service.

**Verification**
- Re-fetched the committed files from `main`.
- Confirmed the server imports and calls the new preprocessing service.
- Confirmed the server no longer imports Sharp or constructs ONNX tensors directly.
- Confirmed the preprocessing service imports Sharp and ONNX Runtime, uses the configured image size, and returns the letterbox metadata required by the decoder.
- Confirmed the YOLO decoder and single/combined inference functions remain in `server.js`.
- These are source-level checks only; no local inference or deployed smoke test has been run.


### Step 3 — Extract YOLO decoding and non-maximum suppression

**Status:** Source changes committed; runtime verification pending.

**File added**
- `services/detection.service.js` — owns IoU calculation, non-maximum suppression, and YOLO output decoding.

**File updated**
- `server.js` — imports `applyNMS()` and `decodeOutput()` from the detection service. The API routes and inference orchestration remain in the server module for now.

**Behavior intentionally preserved**
- Both supported YOLO output tensor layouts.
- Class-score selection and confidence threshold comparison.
- Normalized-coordinate handling.
- Letterbox padding removal and original-image coordinate restoration.
- Coordinate clipping and invalid-box rejection.
- Per-class NMS behavior and the existing IoU threshold of `0.45`.
- Existing class-name mapping.

**Commits**
- `56f0a1ed6833ef869637b51da86712757ec65a73` — add detection service.
- `dd73bd0cd729c4ff89ed6f9ee53dfd0416bbc0d7` — update server imports and references.

**Verification**
- Re-fetched the committed files from `main`.
- Confirmed the server imports the decoder and NMS functions and no longer defines duplicate copies.
- Confirmed the detection service uses the configured input size, preserves letterbox coordinate restoration, and retains the 0.45 NMS threshold.
- Confirmed single-image and batch API routes remain present.
- These are source-level checks only; runtime inference and deployed behavior have not yet been tested.



### Step 4 — Extract inference orchestration

**Status:** Source changes committed; runtime verification pending.

**File added**
- `services/inference.service.js` — coordinates preprocessing, ONNX session execution, YOLO decoding, model-specific class filtering, and combined-model NMS.

**File updated**
- `server.js` — imports `runDetection()` and `runCombinedDetection()`; API route handlers continue to call these functions with the same arguments.

**Behavior intentionally preserved**
- Single-model inference waits for the shared model-loading promise and uses the selected model session.
- Combined inference preprocesses the image once, runs all three model sessions, merges detections, and applies NMS.
- Existing model labels, confidence handling, response fields, and diagnostic output remain unchanged.

**Commits**
- `cdef243c453f3dd07e7e61a4b456fa29c1eace24` — add inference service.
- `d2abcd45993bfc8a9509bea99f7bf6a9ea588ee9` — update server to delegate inference.

**Verification**
- Re-fetched the committed files from `main`.
- Confirmed the server imports both inference functions and no longer contains their implementations.
- Confirmed the inference service connects the model, preprocessing, and detection services.
- Confirmed the single-image and batch API routes remain in the server.
- These are source-level checks only; runtime inference and deployed behavior have not yet been tested.



### Step 5 — Extract upload middleware and API routes

**Status:** Source changes committed; runtime verification pending.

**Files added**
- `middleware/upload.js` — owns Multer memory storage, the 10 MB file-size limit, and the existing image MIME-type filter. It also exports Multer's error class for the shared error handler.
- `routes/status.routes.js` — owns `GET /api/status`.
- `routes/detection.routes.js` — owns `POST /api/detect` and `POST /api/detect/batch`.

**File updated**
- `server.js` — registers the status and detection routers under `/api`, retains static-file serving, shared error handling, local startup, and the default Express app export.

**Behavior intentionally preserved**
- Existing API URLs and HTTP methods.
- In-memory upload handling, 10 MB per-file limit, and image MIME filter.
- Single-image and sequential batch detection behavior and response structures.
- Existing model/confidence validation and diagnostic hash logging.
- Multer errors continue to receive HTTP 400 handling.
- Local `app.listen()` remains disabled when `process.env.VERCEL` is set.

**Commits**
- `2308d4b082095b577599087f92a59187d8c8d308` — add upload middleware.
- `17e770bfc7f73571a0a88b942f7602b6f963fbdd` — add status route.
- `45a3f628c9f7018d43e2ae607e264e3c3db79f16` — add detection routes.
- `91452911caa24b51ec14befaf0f40302e4eed1be` — register modular routes in server.

**Follow-up cleanup commit**
- `b319cbaf7a515c4b9a6f7999459696f3c00765f8` — remove unused `modelSessions` and `createHash` imports from `server.js` after their responsibilities moved to the route modules.

**Verification**
- Re-fetched all changed files from `main`.
- Confirmed both routers are registered under `/api`, preserving the original endpoint paths.
- Confirmed upload storage, size limit, MIME filter, Multer error handling, model readiness check, and local startup guard remain present.
- Confirmed the server no longer defines the upload configuration or API route handlers.
- These are source-level checks only; no local HTTP request, ONNX inference, or Vercel deployment has yet been tested.


## Pending validation

- [ ] Run a JavaScript syntax check and start the backend locally.
- [ ] Confirm all three ONNX models load.
- [ ] Test single-image detection for Durian, Lemon, and Rambutan.
- [ ] Test combined detection and batch detection.
- [ ] Compare sample predictions against the pre-refactor behavior.
- [ ] Verify ONNX Runtime native binaries and model assets on Vercel.
- [ ] Check the live deployment after a confirmed successful build.

## Next planned step

Extract YOLO output decoding and non-maximum suppression into a dedicated detection service. Keep the current decoding logic, class mapping, confidence handling, coordinate restoration, and NMS threshold unchanged during extraction.
