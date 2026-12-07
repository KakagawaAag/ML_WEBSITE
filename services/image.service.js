import * as ort from "onnxruntime-node";
import sharp from "sharp";
import { IMAGE_SIZE } from "../config/models.js";

// Convert an uploaded image into the normalized NCHW tensor expected by YOLO.
async function preprocessImage(buffer) {
    const metadata = await sharp(buffer)
        .rotate()
        .metadata();

    const originalWidth = metadata.width;
    const originalHeight = metadata.height;

    if (!originalWidth || !originalHeight) {
        throw new Error("Could not determine image dimensions.");
    }

    // Preserve aspect ratio.
    const scale = Math.min(
        IMAGE_SIZE / originalWidth,
        IMAGE_SIZE / originalHeight
    );

    const resizedWidth = Math.round(originalWidth * scale);
    const resizedHeight = Math.round(originalHeight * scale);

    const left = Math.floor((IMAGE_SIZE - resizedWidth) / 2);
    const top = Math.floor((IMAGE_SIZE - resizedHeight) / 2);

    const resizedImage = await sharp(buffer)
        .rotate()
        .resize(resizedWidth, resizedHeight, {
            fit: "fill"
        })
        .removeAlpha()
        .toColourspace("srgb")
        .raw()
        .toBuffer();

    let resizedMin = Infinity;
let resizedMax = -Infinity;
let resizedSum = 0;

for (let i = 0; i < resizedImage.length; i++) {
    const value = resizedImage[i];

    if (value < resizedMin) resizedMin = value;
    if (value > resizedMax) resizedMax = value;

    resizedSum += value;
}

console.log("RESIZED IMAGE DEBUG:", {
    width: resizedWidth,
    height: resizedHeight,
    length: resizedImage.length,
    firstValues: Array.from(resizedImage.slice(0, 20)),
    centerValues: Array.from(
        resizedImage.slice(
            (Math.floor(resizedHeight / 2) * resizedWidth +
             Math.floor(resizedWidth / 2)) * 3,
            (Math.floor(resizedHeight / 2) * resizedWidth +
             Math.floor(resizedWidth / 2)) * 3 + 3
        )
    ),
    min: resizedMin,
    max: resizedMax,
    average: resizedSum / resizedImage.length
});

    // Create a 640 x 640 RGB image.
    // Convert resized raw RGB pixels into an encoded PNG.
let paddedImage;

if (resizedWidth === IMAGE_SIZE && resizedHeight === IMAGE_SIZE) {

    // No padding needed. Use the resized RGB pixels directly.
    paddedImage = resizedImage;

} else {

    const resizedPng = await sharp(resizedImage, {
        raw: {
            width: resizedWidth,
            height: resizedHeight,
            channels: 3
        }
    })
        .png()
        .toBuffer();

    paddedImage = await sharp({
        create: {
            width: IMAGE_SIZE,
            height: IMAGE_SIZE,
            channels: 3,
            background: {
                r: 114,
                g: 114,
                b: 114
            }
        }
    })
        .composite([{
            input: resizedPng,
            left,
            top
        }])
        .raw()
        .toBuffer();
}

    const centerIndex = (320 * IMAGE_SIZE + 320) * 3;

    console.log("IMAGE COMPARISON:", {
        resizedDimensions: [resizedWidth, resizedHeight],
        padding: { left, top },

        resizedCenter: Array.from(
            resizedImage.slice(
                (Math.floor(resizedHeight / 2) * resizedWidth +
                Math.floor(resizedWidth / 2)) * 3,
                (Math.floor(resizedHeight / 2) * resizedWidth +
                Math.floor(resizedWidth / 2)) * 3 + 3
            )
        ),

        paddedCenter: Array.from(
            paddedImage.slice(centerIndex, centerIndex + 3)
        )
    });

    // Convert HWC RGB into normalized CHW RGB.
    const tensorData = new Float32Array(
        3 * IMAGE_SIZE * IMAGE_SIZE
    );

    const planeSize = IMAGE_SIZE * IMAGE_SIZE;

    // Convert HWC RGB pixels into normalized CHW channels.
    for (let i = 0; i < planeSize; i++) {
        tensorData[i] = paddedImage[i * 3] / 255;
        tensorData[planeSize + i] = paddedImage[i * 3 + 1] / 255;
        tensorData[planeSize * 2 + i] = paddedImage[i * 3 + 2] / 255;
    }

    // DEBUG: Compare RGB channel statistics.
    // DEBUG: Compare RGB channel statistics.
    for (let c = 0; c < 3; c++) {
        const channel = tensorData.slice(
            c * planeSize,
            (c + 1) * planeSize
        );

        let min = Infinity;
        let max = -Infinity;
        let sum = 0;

        for (let i = 0; i < channel.length; i++) {
            const value = channel[i];

            if (value < min) min = value;
            if (value > max) max = value;

            sum += value;
        }

        console.log(["R", "G", "B"][c], {
            mean: sum / channel.length,
            min,
            max
        });

        console.log("CENTER PIXEL:", [
            tensorData[320 * IMAGE_SIZE + 320],
            tensorData[planeSize + 320 * IMAGE_SIZE + 320],
            tensorData[planeSize * 2 + 320 * IMAGE_SIZE + 320]
        ]);
    }

    const tensor = new ort.Tensor(
        "float32",
        tensorData,
        [1, 3, IMAGE_SIZE, IMAGE_SIZE]
    );

    return {
        tensor,
        originalWidth,
        originalHeight,
        scale,
        left,
        top
    };
}

export { preprocessImage };
