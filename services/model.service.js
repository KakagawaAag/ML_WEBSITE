import * as ort from "onnxruntime-node";
import { MODELS } from "../config/models.js";

// Keep one ONNX Runtime session per model for reuse across requests.
export const modelSessions = {};

export async function loadModels() {
    for (const [key, config] of Object.entries(MODELS)) {
        const session = await ort.InferenceSession.create(config.path);

        modelSessions[key] = session;

        console.log(`Loaded model: ${config.label}`);
        console.log("Input:", session.inputNames);
        console.log("Output:", session.outputNames);
    }
}

// Start loading once when this module is imported.
export const modelsReady = loadModels();
