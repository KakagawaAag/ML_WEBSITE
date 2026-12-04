
import express from "express";
import multer from "multer";

const app = express();

// Receive uploaded images in memory
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024 // 10 MB
    }
});

// Basic API test
app.get("/api/status", (req, res) => {
    res.json({
        status: "online",
        message: "Node.js backend is running"
    });
});

// Image detection endpoint (placeholder for now)
app.post("/api/detect", upload.single("image"), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({
            error: "No image uploaded"
        });
    }

    try {
        const confidence = Number(req.body.confidence);
        const selectedModel = req.body.model;

        console.log("Model:", selectedModel);
        console.log("Confidence:", confidence);
        console.log("Image:", req.file.originalname);
        console.log("Image size:", req.file.size);

        // Actual model inference will be added here.

        res.json({
            detections: [],
            message: "Image received successfully"
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: "Detection failed"
        });
    }
});

// Run locally, but let Vercel manage the server in deployment.
if (!process.env.VERCEL) {
    const PORT = 3000;

    app.listen(PORT, () => {
        console.log(`Server running at http://localhost:${PORT}`);
    });
}

export default app;
