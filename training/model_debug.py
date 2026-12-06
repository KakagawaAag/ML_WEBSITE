from ultralytics import YOLO
import os

models = {
    "Durian": "C:/Users/Kakagawa/Desktop/Programming/GithubClone/mlwebsite2/ML_WEBSITE/runs/detect/yolo11m/weights/best.pt",
    "Lemon": "C:/Users/Kakagawa/Desktop/Programming/GithubClone/mlwebsite2/ML_WEBSITE/runs/detect/yolo11s/weights/best.pt",
    "Rambutan": "C:/Users/Kakagawa/Desktop/Programming/GithubClone/mlwebsite2/ML_WEBSITE/runs/detect/yolo11m/weights/best.pt"
}

for name, path in models.items():
    print(f"/n===== {name} =====")
    print("Path:", os.path.abspath(path))
    print("Exists:", os.path.exists(path))

    model = YOLO(path)

    print("Task:", model.task)
    print("Number of classes:", len(model.names))
    print("Class names:", model.names)