import json
import numpy as np

from datasets import load_from_disk
from tensorflow import keras


# ------------------------------------------------------------
# Configuration
# ------------------------------------------------------------

DATASET_PATH = r".\datasets\rice_leaf_disease_split"
MODEL_PATH = r".\models\rice_mobilenetv2.keras"
CLASS_NAMES_PATH = r".\models\rice_class_names.json"

IMAGE_SIZE = (160, 160)

# One sample from each class
SAMPLE_INDICES = [0, 2, 5, 11]


# ------------------------------------------------------------
# Load dataset
# ------------------------------------------------------------

print("Loading validation dataset...")

dataset = load_from_disk(DATASET_PATH)
validation_data = dataset["test"]


# ------------------------------------------------------------
# Load class names
# ------------------------------------------------------------

with open(
    CLASS_NAMES_PATH,
    "r",
    encoding="utf-8",
) as f:
    class_names = json.load(f)


print("Classes:", class_names)


# ------------------------------------------------------------
# Load model
# ------------------------------------------------------------

print("\nLoading model...")

model = keras.models.load_model(
    MODEL_PATH
)

print("Model loaded.")
print("Model name:", model.name)


# ------------------------------------------------------------
# Inspect predictions
# ------------------------------------------------------------

print("\n========================================")
print("Rice Model Prediction Inspection")
print("========================================")


for index in SAMPLE_INDICES:

    example = validation_data[index]

    image = example["image"].convert("RGB")

    actual_index = int(
        example["label"]
    )

    actual_class = class_names[
        actual_index
    ]

    image = image.resize(
        IMAGE_SIZE
    )

    image_array = np.asarray(
        image,
        dtype=np.float32,
    )

    # Add batch dimension
    image_array = np.expand_dims(
        image_array,
        axis=0,
    )

    # EXACT MobileNetV2 preprocessing
    image_array = (
        keras.applications.mobilenet_v2.preprocess_input(
            image_array
        )
    )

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

    print()
    print("----------------------------------------")
    print("Sample index:", index)
    print("Actual class:", actual_class)
    print("Predicted class:", predicted_class)
    print()

    print("Raw probabilities:")

    for class_index, class_name in enumerate(
        class_names
    ):

        probability = (
            float(predictions[class_index])
            * 100
        )

        print(
            f"  {class_name}: "
            f"{probability:.6f}%"
        )


# ------------------------------------------------------------
# Final message
# ------------------------------------------------------------

print()
print("========================================")
print("Inspection complete")
print("========================================")