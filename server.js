import express from "express";
import multer from "multer";
import { IMAGE_SIZE, MODELS } from "./config/models.js";
import { modelSessions, modelsReady } from "./services/model.service.js";
import { preprocessImage } from "./services/image.service.js";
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

// --------------------------------------------------
// NON-MAXIMUM SUPPRESSION
// --------------------------------------------------

function calculateIoU(a, b) {
    const x1 = Math.max(a.x1, b.x1);
    const y1 = Math.max(a.y1, b.y1);
    const x2 = Math.min(a.x2, b.x2);
    const y2 = Math.min(a.y2, b.y2);

    const intersection =
        Math.max(0, x2 - x1) *
        Math.max(0, y2 - y1);

    const areaA =
        (a.x2 - a.x1) *
        (a.y2 - a.y1);

    const areaB =
        (b.x2 - b.x1) *
        (b.y2 - b.y1);

    return intersection / (areaA + areaB - intersection + 1e-7);
}

function applyNMS(detections, threshold = 0.45) {
    const sorted = [...detections].sort(
        (a, b) => b.confidence - a.confidence
    );

    const selected = [];

    while (sorted.length > 0) {
        const current = sorted.shift();

        selected.push(current);

        for (let i = sorted.length - 1; i >= 0; i--) {
            if (
                sorted[i].classId === current.classId &&
                calculateIoU(current, sorted[i]) > threshold
            ) {
                sorted.splice(i, 1);
            }
        }
    }

    return selected;
}

// --------------------------------------------------
// YOLO OUTPUT DECODING
// --------------------------------------------------

function decodeOutput(output, imageInfo, modelLabel, confidenceThreshold) {
    const dimensions = output.dims;
    const data = output.data;

    // Expected YOLO11 output:
    // [1, 4 + number_of_classes, number_of_predictions]
    // or
    // [1, number_of_predictions, 4 + number_of_classes]

    if (dimensions.length !== 3 || dimensions[0] !== 1) {
        throw new Error(
            `Unsupported YOLO output dimensions: ${dimensions.join(" x ")}`
        );
    }

    let featureCount;
    let predictionCount;
    let transposed;

    if (dimensions[1] < dimensions[2]) {
        featureCount = dimensions[1];
        predictionCount = dimensions[2];
        transposed = true;
    } else {
        featureCount = dimensions[2];
        predictionCount = dimensions[1];
        transposed = false;
    }

    const numberOfClasses = featureCount - 4;

    if (numberOfClasses < 1) {
        throw new Error("Invalid YOLO output: no class scores found.");
    }

    function getValue(prediction, feature) {
        if (transposed) {
            return data[feature * predictionCount + prediction];
        }

        return data[prediction * featureCount + feature];
    }

    const detections = [];

    for (let i = 0; i < predictionCount; i++) {
        const centerX = getValue(i, 0);
        const centerY = getValue(i, 1);
        const width = getValue(i, 2);
        const height = getValue(i, 3);

        let bestScore = 0;
        let bestClass = 0;

        for (let c = 0; c < numberOfClasses; c++) {
            const score = getValue(i, c + 4);

            if (score > bestScore) {
                bestScore = score;
                bestClass = c;
            }
        }

        if (bestScore < confidenceThreshold) {
            continue;
        }

        // Convert center coordinates to corners.
        let x1 = centerX - width / 2;
        let y1 = centerY - height / 2;
        let x2 = centerX + width / 2;
        let y2 = centerY + height / 2;

        // Handle normalized coordinates if present.
        if (Math.max(
            Math.abs(centerX),
            Math.abs(centerY),
            Math.abs(width),
            Math.abs(height)
        ) <= 2) {
            x1 *= IMAGE_SIZE;
            y1 *= IMAGE_SIZE;
            x2 *= IMAGE_SIZE;
            y2 *= IMAGE_SIZE;
        }

        // Remove letterbox padding and restore original dimensions.
        x1 = (x1 - imageInfo.left) / imageInfo.scale;
        y1 = (y1 - imageInfo.top) / imageInfo.scale;
        x2 = (x2 - imageInfo.left) / imageInfo.scale;
        y2 = (y2 - imageInfo.top) / imageInfo.scale;

        // Clip coordinates to the original image.
        x1 = Math.max(0, Math.min(imageInfo.originalWidth, x1));
        y1 = Math.max(0, Math.min(imageInfo.originalHeight, y1));
        x2 = Math.max(0, Math.min(imageInfo.originalWidth, x2));
        y2 = Math.max(0, Math.min(imageInfo.originalHeight, y2));

        if (x2 <= x1 || y2 <= y1) {
            continue;
        }

        const CLASS_NAMES = {
            0: "Durian",
            1: "Lemon",
            2: "Rambutan"
        };

        detections.push({
            classId: bestClass,
            className: CLASS_NAMES[bestClass] ?? `Class ${bestClass}`,
            confidence: Number(bestScore.toFixed(4)),
            x1: Number(x1.toFixed(2)),
            y1: Number(y1.toFixed(2)),
            x2: Number(x2.toFixed(2)),
            y2: Number(y2.toFixed(2))
        });
    }

    return applyNMS(detections);
}

// --------------------------------------------------
// RUN INFERENCE
// --------------------------------------------------
function filterDetections(detections, selectedModel) {
    if (selectedModel === "combined") {
        return detections;
    }

    const selectedClass = {
        durian: 0,
        lemon: 1,
        rambutan: 2
    };

    return detections.filter(
        detection => detection.classId === selectedClass[selectedModel]
    );
}

async function runDetection(buffer, selectedModel, confidence) {

    await modelsReady;

    const session = modelSessions[selectedModel];

    if (!session) {
        throw new Error("Selected model is unavailable.");
    }

    const modelInfo = MODELS[selectedModel];

    // Preprocess the uploaded image.
    const imageInfo = await preprocessImage(buffer);

    // Run ONNX inference.
    const inputName = session.inputNames[0];

    const results = await session.run({
        [inputName]: imageInfo.tensor
    });

    // Retrieve model output.
    const outputName = session.outputNames[0];
    const output = results[outputName];

    if (!output) {
        throw new Error("Model output was not found.");
    }

    // Output diagnostics.
    console.log("MODEL OUTPUT INFO:", {
        outputName,
        dimensions: output.dims,
        firstValues: Array.from(output.data.slice(0, 20))
    });

    // Decode predictions and apply confidence filtering.
    const decodedDetections = decodeOutput(
        output,
        imageInfo,
        modelInfo.label,
        confidence
    );

    const detections = filterDetections(
        decodedDetections,
        selectedModel
    );

    console.log(`COMBINED MODEL: ${modelInfo.label}`, {
        outputDimensions: output.dims,
        confidenceThreshold: confidence,
        detectionCount: detections.length,
        detections
    });

    return {
        model: modelInfo.label,
        imageWidth: imageInfo.originalWidth,
        imageHeight: imageInfo.originalHeight,
        objectCount: detections.length,
        detections
    };
}




async function runCombinedDetection(buffer, confidence) {
    await modelsReady;

    const imageInfo = await preprocessImage(buffer);

    const combinedDetections = [];

    for (const [modelKey, session] of Object.entries(modelSessions)) {

        const modelInfo = MODELS[modelKey];

        const inputName = session.inputNames[0];

        const results = await session.run({
            [inputName]: imageInfo.tensor
        });

        const outputName = session.outputNames[0];
        const output = results[outputName];

        if (!output) {
            throw new Error(`Output not found for ${modelInfo.label}`);
        }

        const detections = decodeOutput(
            output,
            imageInfo,
            modelInfo.label,
            confidence
        );

        console.log(`${modelInfo.label} detections:`, detections);

        // Assign the global class based on the producing model.
        for (const detection of detections) {
            combinedDetections.push(detection);
        }
    }

    // Apply NMS after combining all model predictions.
    const finalDetections = applyNMS(combinedDetections);

    return {
        model: "Combined",
        imageWidth: imageInfo.originalWidth,
        imageHeight: imageInfo.originalHeight,
        objectCount: finalDetections.length,
        detections: finalDetections
    };
}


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
