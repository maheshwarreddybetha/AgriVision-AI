import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from tensorflow import keras


BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_CONFIGS = {
    "cotton": {
        "model": "cotton_mobilenetv2.keras",
        "classes": "cotton_class_names.json",
        "display_name": "AYVAM_Cotton_MobileNetV2",
    },
    "chilli": {
        "model": "chilli_mobilenetv2.keras",
        "classes": "chilli_class_names.json",
        "display_name": "AYVAM_Chilli_MobileNetV2",
    },
}
IMAGE_SIZE = (160, 160)


def main():
    if len(sys.argv) != 3:
        raise ValueError("Usage: predict_crop.py <cotton|chilli> <image-path>")

    crop = sys.argv[1].strip().lower()
    if crop not in MODEL_CONFIGS:
        raise ValueError(f"Unsupported crop model: {crop}")

    config = MODEL_CONFIGS[crop]
    model_path = BASE_DIR / "models" / config["model"]
    class_names_path = BASE_DIR / "models" / config["classes"]
    image_path = Path(sys.argv[2]).resolve()

    if not model_path.is_file():
        raise FileNotFoundError(f"{crop.title()} model not found: {model_path}")
    if not class_names_path.is_file():
        raise FileNotFoundError(
            f"{crop.title()} class names not found: {class_names_path}"
        )
    if not image_path.is_file():
        raise FileNotFoundError(f"Image not found: {image_path}")

    with class_names_path.open("r", encoding="utf-8") as file:
        class_names = json.load(file)
    if (
        not isinstance(class_names, list)
        or not class_names
        or not all(isinstance(name, str) for name in class_names)
    ):
        raise ValueError("Class names must be a non-empty list of strings.")

    model = keras.models.load_model(model_path)
    with Image.open(image_path) as source_image:
        original_width, original_height = source_image.size
        image = source_image.convert("RGB").resize(IMAGE_SIZE)
        image_array = np.asarray(image, dtype=np.float32)[np.newaxis, ...]

    predictions = model.predict(image_array, verbose=0)[0]
    if len(predictions) != len(class_names):
        raise ValueError("Model output count does not match the class names.")
    if not np.all(np.isfinite(predictions)):
        raise ValueError("Model returned invalid prediction values.")

    predicted_index = int(np.argmax(predictions))
    result = {
        "success": True,
        "crop": crop,
        "model": config["display_name"],
        "disease": class_names[predicted_index],
        "confidence": round(float(predictions[predicted_index]) * 100, 4),
        "originalSize": {
            "width": original_width,
            "height": original_height,
        },
        "probabilities": {
            name: round(float(predictions[index]) * 100, 4)
            for index, name in enumerate(class_names)
        },
    }
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(
            json.dumps(
                {"success": False, "message": str(error)},
                ensure_ascii=False,
            )
        )
        sys.exit(1)
