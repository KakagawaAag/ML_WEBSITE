import express from "express";
import { modelSessions, modelsReady } from "../services/model.service.js";

const router = express.Router();

router.get("/status", async (req, res) => {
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

export default router;
