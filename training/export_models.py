from pathlib import Path
from ultralytics import YOLO
import shutil

# Locate project directories
SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = SCRIPT_DIR.parent

MODELS = {
    "Durian": PROJECT_ROOT / "runs/detect/yolo11n/weights/best.pt",
    "Lemon": PROJECT_ROOT / "runs/detect/yolo11s/weights/best.pt",
    "Rambutan": PROJECT_ROOT / "runs/detect/yolo11m/weights/best.pt"
}

OUTPUT_DIR = PROJECT_ROOT / "models"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

for name, model_path in MODELS.items():

    print(f"\nExporting {name}...")
    print(f"Source: {model_path}")

    if not model_path.exists():
        print(f"ERROR: Model not found: {model_path}")
        continue

    try:
        model = YOLO(str(model_path))

        exported_path = Path(model.export(
            format="onnx",
            imgsz=640,
            simplify=True,
            dynamic=False
        ))

        destination = OUTPUT_DIR / f"{name.lower()}.onnx"

        shutil.move(str(exported_path), str(destination))

        print(f"SUCCESS: {name} exported to {destination}")

    except Exception as e:
        print(f"FAILED: {name} - {e}")

print("\nExport process finished.")