import json
from pathlib import Path

from tensorflow import keras


BASE_DIR = Path(__file__).resolve().parents[1]
MODEL_DIR = BASE_DIR / "models"
EXPECTED_MODELS = {
    "rice": ("rice_mobilenetv2_v2.keras", "rice_class_names.json", 4),
    "cotton": ("cotton_mobilenetv2.keras", "cotton_class_names.json", 7),
    "chilli": ("chilli_mobilenetv2.keras", "chilli_class_names.json", 5),
}


def main():
    for crop, (model_name, classes_name, expected_count) in EXPECTED_MODELS.items():
        model_path = MODEL_DIR / model_name
        classes_path = MODEL_DIR / classes_name
        if not model_path.is_file():
            raise FileNotFoundError(f"Missing {crop} model: {model_path}")
        if not classes_path.is_file():
            raise FileNotFoundError(f"Missing {crop} class names: {classes_path}")

        with classes_path.open("r", encoding="utf-8") as file:
            class_names = json.load(file)
        if (
            not isinstance(class_names, list)
            or len(class_names) != expected_count
            or not all(isinstance(name, str) and name for name in class_names)
            or len(set(class_names)) != len(class_names)
        ):
            raise ValueError(f"Invalid {crop} class names in {classes_path}")

        model = keras.models.load_model(model_path)
        if tuple(model.input_shape[1:]) != (160, 160, 3):
            raise ValueError(
                f"Unexpected {crop} model input shape: {model.input_shape}"
            )
        if model.output_shape[-1] != len(class_names):
            raise ValueError(
                f"{crop} model outputs {model.output_shape[-1]} classes, "
                f"but {len(class_names)} class names are configured."
            )
        print(f"{crop}: OK ({model_name}, {len(class_names)} classes)")


if __name__ == "__main__":
    main()
