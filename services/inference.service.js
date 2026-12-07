import { MODELS } from "../config/models.js";
import { modelSessions, modelsReady } from "./model.service.js";
import { preprocessImage } from "./image.service.js";
import { applyNMS, decodeOutput } from "./detection.service.js";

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

export { filterDetections, runDetection, runCombinedDetection };
