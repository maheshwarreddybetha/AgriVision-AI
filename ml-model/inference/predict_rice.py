
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from tensorflow import keras


# AYVAM AI — Rice Disease Prediction V2

BASE_DIR = Path(__file__).resolve().parent.parent

MODEL_PATH = BASE_DIR / "models" / "rice_mobilenetv2_v2.keras"
CLASS_NAMES_PATH = BASE_DIR / "models" / "rice_class_names.json"

IMAGE_SIZE = (160, 160)


def main():
    if len(sys.argv) != 2:
        print(
            json.dumps({
                "success": False,
                "message": "Image path is required.",
            })
        )
        sys.exit(1)

    image_path = Path(sys.argv[1]).resolve()

    try:
        # Check required files
        if not MODEL_PATH.is_file():
            raise FileNotFoundError(
                f"Rice V2 model not found: {MODEL_PATH}"
            )

        if not CLASS_NAMES_PATH.is_file():
            raise FileNotFoundError(
                f"Class names file not found: {CLASS_NAMES_PATH}"
            )

        if not image_path.is_file():
            raise FileNotFoundError(
                f"Image not found: {image_path}"
            )

        # Load class names
        with open(CLASS_NAMES_PATH, "r", encoding="utf-8") as f:
            class_names = json.load(f)

        # Load the validated AYVAM Rice V2 model
        model = keras.models.load_model(MODEL_PATH)

        # Load image and convert to RGB
        with Image.open(image_path) as source_image:
            image = source_image.convert("RGB")
            original_width, original_height = image.size

            # Resize to the model's required input dimensions
            image = image.resize(IMAGE_SIZE)

            image_array = np.asarray(
                image,
                dtype=np.float32,
            )

        # Add batch dimension.
        # IMPORTANT: V2 performs MobileNetV2 preprocessing internally.
        # Do NOT call preprocess_input() here.
        image_array = np.expand_dims(image_array, axis=0)

        # Predict
        predictions = model.predict(
            image_array,
            verbose=0,
        )[0]

        if len(predictions) != len(class_names):
            raise ValueError(
                "Model output count does not match the class names."
            )

        if not np.all(np.isfinite(predictions)):
            raise ValueError(
                "Model returned invalid prediction values."
            )

        predicted_index = int(np.argmax(predictions))
        predicted_class = class_names[predicted_index]
        confidence = float(predictions[predicted_index] * 100)

        # Return probabilities for all four rice disease classes
        probabilities = {
            class_name: round(float(predictions[index]) * 100, 4)
            for index, class_name in enumerate(class_names)
        }

        result = {
            "success": True,
            "crop": "rice",
            "model": "AYVAM_Rice_MobileNetV2_V2",
            "disease": predicted_class,
            "confidence": round(confidence, 4),
            "originalSize": {
                "width": original_width,
                "height": original_height,
            },
            "probabilities": probabilities,
        }

        print(json.dumps(result, ensure_ascii=False))

    except Exception as error:
        print(
            json.dumps(
                {
                    "success": False,
                    "message": str(error),
                },
                ensure_ascii=False,
            )
        )
        sys.exit(1)


if __name__ == "__main__":
    main()
