import express from "express";
import multer from "multer";
import { IMAGE_SIZE, MODELS } from "./config/models.js";
import { modelSessions, modelsReady } from "./services/model.service.js";
import { preprocessImage } from "./services/image.service.js";
import { runDetection, runCombinedDetection } from "./services/inference.service.js";
import path from "path";
import { createHash } from "crypto";
import { fileURLToPath } from "url";

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.static(path.join(__dirname, "public")));


// --------------------------------------------------
// IMAGE UPLOAD CONFIGURATION
// --------------------------------------------------

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024
    },
    fileFilter: (req, file, callback) => {
        if (!file.mimetype.startsWith("image/")) {
            return callback(new Error("Only image files are allowed."));
        }

        callback(null, true);
    }
});

// ONNX model configuration and sessions are initialized by model.service.js.

// Image preprocessing and tensor creation are handled by image.service.js.

// YOLO decoding and non-maximum suppression are handled by detection.service.js.

// Inference orchestration is handled by inference.service.js.

// --------------------------------------------------
// API ROUTES
// --------------------------------------------------

app.get("/api/status", async (req, res) => {
    try {
        await modelsReady;

        res.json({
            status: "online",
            message: "Node.js backend and ONNX models are running",
            models: Object.keys(modelSessions)
        });

    } catch (error) {
        res.status(500).json({
            status: "error",
            error: error.message
        });
    }
});

// SINGLE IMAGE DETECTION

app.post("/api/detect", upload.single("image"), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({
            error: "No image uploaded"
        });
    }

    console.log("IMAGE DEBUG:", {
    filename: req.file.originalname,
    mimetype: req.file.mimetype,
    size: req.file.size,
    bufferLength: req.file.buffer.length,
    signature: req.file.buffer.subarray(0, 12).toString("hex")
    });

    console.log("IMAGE HASH:",
    createHash("sha256").update(req.file.buffer).digest("hex")
    );


    try {
        const selectedModel = req.body.model;
        const confidence = Number(req.body.confidence ?? 50) / 100;

        if (selectedModel !== "combined" && !MODELS[selectedModel]) {
            return res.status(400).json({
                error: "Invalid model selection"
        });
}

        if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
            return res.status(400).json({
                error: "Confidence must be between 0 and 100"
            });
        }

        const result = selectedModel === "combined"
        ? await runCombinedDetection(req.file.buffer, confidence)
        : await runDetection(req.file.buffer, selectedModel, confidence);

        res.json({
            filename: req.file.originalname,
            ...result
        });

    } catch (error) {
        console.error("Detection error:", error);

        res.status(500).json({
            error: "Detection failed",
            details: error.message
        });
    }
});

// MULTIPLE IMAGE DETECTION

app.post("/api/detect/batch", upload.array("images", 20), async (req, res) => {
    if (!req.files || req.files.length === 0) {
        return res.status(400).json({
            error: "No images uploaded"
        });
    }

    try {
        const selectedModel = req.body.model;
        const confidence = Number(req.body.confidence ?? 50) / 100;

        if (selectedModel !== "combined" && !MODELS[selectedModel]) {
        return res.status(400).json({
            error: "Invalid model selection"
        });
}

        if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
            return res.status(400).json({
                error: "Confidence must be between 0 and 100"
            });
        }

        const results = [];

        // Process sequentially to avoid excessive memory usage.
        for (const file of req.files) {
            const result = selectedModel === "combined"
            ? await runCombinedDetection(file.buffer, confidence)
            : await runDetection(file.buffer, selectedModel, confidence);

            results.push({
                filename: file.originalname,
                ...result
            });
        }

        res.json({
            totalImages: results.length,
            totalObjects: results.reduce(
                (sum, item) => sum + item.objectCount,
                0
            ),
            results
        });

    } catch (error) {
        console.error("Batch detection error:", error);

        res.status(500).json({
            error: "Batch detection failed",
            details: error.message
        });
    }
});

// --------------------------------------------------
// ERROR HANDLING
// --------------------------------------------------

app.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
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
