import json
import sys

import numpy as np
from PIL import Image
from tensorflow import keras


MODEL_PATH = r".\models\rice_mobilenetv2.keras"
CLASS_NAMES_PATH = r".\models\rice_class_names.json"

IMAGE_SIZE = (160, 160)


# ------------------------------------------------------------
# Check command-line argument
# ------------------------------------------------------------

if len(sys.argv) != 2:
    print("Usage:")
    print(r"python .\inference\test_rice.py <image_path>")
    sys.exit(1)


image_path = sys.argv[1]


# ------------------------------------------------------------
# Load class names
# ------------------------------------------------------------

with open(
    CLASS_NAMES_PATH,
    "r",
    encoding="utf-8",
) as f:
    class_names = json.load(f)


# ------------------------------------------------------------
# Load model
# ------------------------------------------------------------

print("Loading Rice model...")

model = keras.models.load_model(
    MODEL_PATH
)

print("Model loaded successfully.")


# ------------------------------------------------------------
# Load image
# ------------------------------------------------------------

print("Loading image:", image_path)

image = Image.open(image_path).convert("RGB")

original_size = image.size

image = image.resize(IMAGE_SIZE)

image_array = np.asarray(
    image,
    dtype=np.float32,
)

image_array = np.expand_dims(
    image_array,
    axis=0,
)


# ------------------------------------------------------------
# MobileNetV2 preprocessing
# ------------------------------------------------------------

image_array = keras.applications.mobilenet_v2.preprocess_input(
    image_array
)


# ------------------------------------------------------------
# Prediction
# ------------------------------------------------------------

print("\nRunning prediction...")

predictions = model.predict(
    image_array,
    verbose=0,
)[0]


predicted_index = int(
    np.argmax(predictions)
)

predicted_class = class_names[
    predicted_index
]

confidence = float(
    predictions[predicted_index] * 100
)


# ------------------------------------------------------------
# Display result
# ------------------------------------------------------------

print("\n========================================")
print("AgriVision AI — Rice Disease Test")
print("========================================")

print("Image:", image_path)
print("Original size:", original_size)

print("\nPrediction:")
print("Class:", predicted_class)
print("Confidence: {:.2f}%".format(confidence))

print("\nAll class probabilities:")

for index, class_name in enumerate(class_names):
    probability = predictions[index] * 100

    print(
        "{}: {:.2f}%".format(
            class_name,
            probability,
        )
    )

print("\n========================================")