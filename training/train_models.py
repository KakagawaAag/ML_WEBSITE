
from ultralytics import YOLO

DATASET = "../dataset/data.yaml"

MODELS = [
    "yolo11n.pt",
    "yolo11s.pt",
    "yolo11m.pt"
]

for model_name in MODELS:

    print(f"\nTraining {model_name}")

    model = YOLO(model_name)

    model.train(
        data=DATASET,
        epochs=100,
        imgsz=640,
        batch=8,
        workers=2,
        device="cpu",
        project="runs",
        name=model_name.replace(".pt", ""),
        exist_ok=True
    )
