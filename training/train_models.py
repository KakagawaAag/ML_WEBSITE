
from ultralytics import YOLO
from pathlib import Path
import pandas as pd
import matplotlib.pyplot as plt

# Project paths
ROOT = Path(__file__).resolve().parent.parent
DATASET = ROOT / "dataset" / "data.yaml"
RUNS_DIR = ROOT / "runs" / "detect"

MODELS = [
    "yolo11n.pt",
    "yolo11s.pt",
    "yolo11m.pt"
]


def generate_learning_curve(csv_path, output_path):

    df = pd.read_csv(csv_path)

    # Remove whitespace from column names
    df.columns = df.columns.str.strip()

    epochs = df["epoch"]

    # Training and validation losses
    loss_columns = [
        "train/box_loss",
        "train/cls_loss",
        "train/dfl_loss",
        "val/box_loss",
        "val/cls_loss",
        "val/dfl_loss"
    ]

    loss_columns = [
        col for col in loss_columns
        if col in df.columns
    ]

    # Detection metrics
    metric_columns = [
        "metrics/precision(B)",
        "metrics/recall(B)",
        "metrics/mAP50(B)",
        "metrics/mAP50-95(B)"
    ]

    metric_columns = [
        col for col in metric_columns
        if col in df.columns
    ]

    fig, axes = plt.subplots(
        2, 1,
        figsize=(12, 10)
    )

    # Plot losses
    for col in loss_columns:
        axes[0].plot(
            epochs,
            df[col],
            label=col
        )

    axes[0].set_title("Training and Validation Loss")
    axes[0].set_xlabel("Epoch")
    axes[0].set_ylabel("Loss")
    axes[0].legend()
    axes[0].grid(True)

    # Plot detection metrics
    for col in metric_columns:
        axes[1].plot(
            epochs,
            df[col],
            label=col
        )

    axes[1].set_title("Detection Metrics")
    axes[1].set_xlabel("Epoch")
    axes[1].set_ylabel("Score")
    axes[1].legend()
    axes[1].grid(True)

    plt.tight_layout()
    plt.savefig(
        output_path,
        dpi=300
    )

    plt.close(fig)


for model_name in MODELS:

    run_name = model_name.replace(".pt", "")

    print(f"\nTraining {model_name}")

    model = YOLO(model_name)

    model.train(
        data=str(DATASET),
        epochs=100,
        imgsz=640,
        batch=8,
        workers=2,
        device="cpu",
        project=str(RUNS_DIR),
        name=run_name,
        exist_ok=True
    )

    # Training directory
    run_dir = RUNS_DIR / run_name

    # Generate learning curve
    csv_path = run_dir / "results.csv"

    if csv_path.exists():

        generate_learning_curve(
            csv_path,
            run_dir / "learning_curve.png"
        )

        print("Learning curve generated.")

    else:
        print("results.csv not found.")

    print(f"Finished training {model_name}")
