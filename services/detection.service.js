import { IMAGE_SIZE } from "../config/models.js";

// Calculate intersection over union for two bounding boxes.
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

export { calculateIoU, applyNMS, decodeOutput };
