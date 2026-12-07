import express from "express";
import { MulterError } from "./middleware/upload.js";
import { modelSessions, modelsReady } from "./services/model.service.js";
import path from "path";
import { createHash } from "crypto";
import { fileURLToPath } from "url";
import statusRoutes from "./routes/status.routes.js";
import detectionRoutes from "./routes/detection.routes.js";

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.static(path.join(__dirname, "public")));

app.use("/api", statusRoutes);
app.use("/api", detectionRoutes);


// ONNX model configuration and sessions are initialized by model.service.js.

// Image preprocessing and tensor creation are handled by image.service.js.

// YOLO decoding and non-maximum suppression are handled by detection.service.js.

// Inference orchestration is handled by inference.service.js.

// API endpoints are registered from dedicated route modules.

// --------------------------------------------------
// ERROR HANDLING
// --------------------------------------------------

app.use((error, req, res, next) => {
    if (error instanceof MulterError) {
        return res.status(400).json({
            error: error.message
        });
    }

    console.error(error);

    res.status(500).json({
        error: error.message || "Internal server error"
    });
});

// --------------------------------------------------
// START SERVER
// --------------------------------------------------

if (!process.env.VERCEL) {
    const PORT = 3000;

    app.listen(PORT, async () => {
        console.log(`Server running at http://localhost:${PORT}`);

        try {
            await modelsReady;
            console.log("All ONNX models are ready.");
        } catch (error) {
            console.error("Model loading failed:", error);
        }
    });
}

export default app;
