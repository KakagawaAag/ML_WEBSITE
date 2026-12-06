import cv2
import numpy as np

image = cv2.imread(
    r"C:/Users/Kakagawa/Desktop/Programming/durian_test2.jpg"
)

image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)

tensor = image.transpose(2, 0, 1)
tensor = np.expand_dims(tensor, axis=0).astype(np.float32) / 255.0

print("TENSOR SHAPE:", tensor.shape)

for c, name in enumerate(["R", "G", "B"]):
    print(name, {
        "mean": float(tensor[0, c].mean()),
        "min": float(tensor[0, c].min()),
        "max": float(tensor[0, c].max())
    })

print("CENTER PIXEL:", tensor[0, :, 320, 320])