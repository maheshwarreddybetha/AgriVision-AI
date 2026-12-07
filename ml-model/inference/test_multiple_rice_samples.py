
import json
from pathlib import Path

import numpy as np
from datasets import load_from_disk
from tensorflow import keras


# AYVAM AI — Rice Disease Model V2 Test

BASE_DIR = Path(__file__).resolve().parent.parent

DATASET_PATH = BASE_DIR / "datasets" / "rice_leaf_disease_split"
MODEL_PATH = BASE_DIR / "models" / "rice_mobilenetv2_v2.keras"
CLASS_NAMES_PATH = BASE_DIR / "models" / "rice_class_names.json"

IMAGE_SIZE = (160, 160)

# Multiple validation samples from different positions
INDICES = [20, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000]


def main():
    print("=" * 48)
    print("AYVAM AI — Rice Disease Model V2 Test")
    print("=" * 48)

    for path in [DATASET_PATH, MODEL_PATH, CLASS_NAMES_PATH]:
        if not path.exists():
            raise FileNotFoundError(f"Required file not found: {path}")

    dataset = load_from_disk(str(DATASET_PATH))
    validation_data = dataset["test"]

    with open(CLASS_NAMES_PATH, "r", encoding="utf-8") as f:
        class_names = json.load(f)

    print("Validation images:", len(validation_data))
    print("Classes:", class_names)
    print("Loading V2 model...")

    model = keras.models.load_model(str(MODEL_PATH))

    correct = 0
    tested = 0
    class_totals = {name: {"correct": 0, "total": 0} for name in class_names}

    for index in INDICES:
        if index < 0 or index >= len(validation_data):
            print(f"Skipping invalid validation index: {index}")
            continue

        example = validation_data[index]
        image = example["image"].convert("RGB")
        actual_index = int(example["label"])
        actual_class = class_names[actual_index]

        image = image.resize(IMAGE_SIZE)
        image_array = np.asarray(image, dtype=np.float32)
        image_array = np.expand_dims(image_array, axis=0)

        # V2 includes MobileNetV2 preprocessing internally.
        # Do NOT apply preprocess_input() a second time.
        predictions = model.predict(image_array, verbose=0)[0]

        if len(predictions) != len(class_names):
            raise ValueError("Model output does not match class names.")

        if not np.all(np.isfinite(predictions)):
            raise ValueError(f"Invalid prediction values at index {index}.")

        predicted_index = int(np.argmax(predictions))
        predicted_class = class_names[predicted_index]
        confidence = float(predictions[predicted_index] * 100)

        is_correct = predicted_index == actual_index
        correct += int(is_correct)
        tested += 1

        class_totals[actual_class]["total"] += 1
        class_totals[actual_class]["correct"] += int(is_correct)

        print()
        print("-" * 40)
        print(f"Validation index: {index}")
        print(f"Actual:           {actual_class}")
        print(f"Predicted:        {predicted_class}")
        print(f"Confidence:       {confidence:.2f}%")
        print(f"Correct:          {is_correct}")

    print()
    print("=" * 48)
    print("AYVAM AI — V2 Diagnostic Summary")
    print("=" * 48)
    print(f"Correct predictions: {correct}/{tested}")

    if tested:
        print(f"Sample accuracy: {correct / tested * 100:.2f}%")

    print()
    print("Results by actual class:")
    for class_name, counts in class_totals.items():
        total = counts["total"]
        class_correct = counts["correct"]

        if total:
            accuracy = class_correct / total * 100
            print(f"{class_name}: {class_correct}/{total} ({accuracy:.2f}%)")
        else:
            print(f"{class_name}: no selected samples")

    print("=" * 48)
    print("Note: This is a small diagnostic sample, not a replacement")
    print("for the full 1,187-image validation evaluation.")


if __name__ == "__main__":
    main()
