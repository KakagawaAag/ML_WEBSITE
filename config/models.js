import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

export const IMAGE_SIZE = 640;

export const MODELS = {
    durian: {
        path: path.join(projectRoot, "models", "durian.onnx"),
        label: "Durian"
    },
    lemon: {
        path: path.join(projectRoot, "models", "lemon.onnx"),
        label: "Lemon"
    },
    rambutan: {
        path: path.join(projectRoot, "models", "rambutan.onnx"),
        label: "Rambutan"
    }
};
