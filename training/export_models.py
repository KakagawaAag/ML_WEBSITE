
from ultralytics import YOLO
from pathlib import Path
import shutil

models = {
    "model_1": "../runs/yolo11n/weights/best.pt",
    "model_2": "../runs/yolo11s/weights/best.pt",
    "model_3": "../runs/yolo11m/weights/best.pt",
}

output_dir = Path("../models")
output_dir.mkdir(exist_ok=True)

for model_name, weights_path in models.items():

    weights_path = Path(weights_path)

    if not weights_path.exists():
        print(f"Missing weights: {weights_path}")
        continue

    model = YOLO(str(weights_path))

    exported = model.export(
        format="onnx",
        imgsz=640,
        simplify=True,
        dynamic=False
    )

    shutil.copy(
        exported,
        output_dir / f"{model_name}.onnx"
    )

    print(f"Exported: {model_name}")
