import express from "express";
import { createHash } from "crypto";
import { MODELS } from "../config/models.js";
import upload from "../middleware/upload.js";
import { runDetection, runCombinedDetection } from "../services/inference.service.js";

const router = express.Router();

router.post("/detect", upload.single("image"), async (req, res) => {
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

router.post("/detect/batch", upload.array("images", 20), async (req, res) => {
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

export default router;
