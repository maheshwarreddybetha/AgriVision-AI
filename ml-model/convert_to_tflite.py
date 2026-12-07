#!/usr/bin/env python3
"""Convert the deployed crop classifiers to browser-ready quantized TFLite."""

import argparse
import json
import os
import tempfile
from pathlib import Path

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")

import numpy as np
import tensorflow as tf
from tensorflow import keras


ROOT = Path(__file__).resolve().parent
MODEL_DIR = ROOT / "models"
PUBLIC_MODEL_DIR = ROOT.parent / "website" / "public" / "models"
IMAGE_SIZE = 160
MODEL_CONFIGS = {
    "rice": {
        "model": "rice_mobilenetv2_v2.keras",
        "classes": "rice_class_names.json",
    },
    "cotton": {
        "model": "cotton_mobilenetv2.keras",
        "classes": "cotton_class_names.json",
    },
    "chilli": {
        "model": "chilli_mobilenetv2.keras",
        "classes": "chilli_class_names.json",
    },
}


def load_class_names(path):
    with path.open("r", encoding="utf-8") as file:
        class_names = json.load(file)
    if (
        not isinstance(class_names, list)
        or not class_names
        or not all(isinstance(name, str) and name.strip() for name in class_names)
        or len(set(class_names)) != len(class_names)
    ):
        raise ValueError(f"Invalid class names in {path}")
    return class_names


def atomic_write(path, contents):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(
        dir=path.parent,
        prefix=f".{path.name}.",
        delete=False,
    ) as temporary:
        temporary.write(contents)
        temporary_path = Path(temporary.name)
    temporary_path.replace(path)


def validate_model(model, class_names, crop):
    input_shape = tuple(model.input_shape)
    output_shape = tuple(model.output_shape)
    if input_shape != (None, IMAGE_SIZE, IMAGE_SIZE, 3):
        raise ValueError(
            f"{crop} input shape is {input_shape}; expected "
            f"(None, {IMAGE_SIZE}, {IMAGE_SIZE}, 3)."
        )
    if output_shape[-1] != len(class_names):
        raise ValueError(
            f"{crop} has {output_shape[-1]} outputs but "
            f"{len(class_names)} class names."
        )


def convert_model(crop, source_dir=MODEL_DIR, output_dir=PUBLIC_MODEL_DIR,
                  quantization="dynamic-range"):
    if crop not in MODEL_CONFIGS:
        raise ValueError(f"Unsupported crop model: {crop}")
    if quantization not in {"dynamic-range", "float16"}:
        raise ValueError("Quantization must be dynamic-range or float16.")

    config = MODEL_CONFIGS[crop]
    model_path = Path(source_dir) / config["model"]
    class_path = Path(source_dir) / config["classes"]
    if not model_path.is_file():
        raise FileNotFoundError(f"Trained model not found: {model_path}")
    if not class_path.is_file():
        raise FileNotFoundError(f"Class names not found: {class_path}")

    class_names = load_class_names(class_path)
    model = keras.models.load_model(model_path, compile=False)
    validate_model(model, class_names, crop)

    fixed_input = keras.Input(
        batch_size=1,
        shape=(IMAGE_SIZE, IMAGE_SIZE, 3),
        dtype=tf.float32,
    )
    fixed_model = keras.Model(
        inputs=fixed_input,
        outputs=model(fixed_input, training=False),
    )
    converter = tf.lite.TFLiteConverter.from_keras_model(fixed_model)
    converter.optimizations = [tf.lite.Optimize.DEFAULT]
    if quantization == "float16":
        converter.target_spec.supported_types = [tf.float16]
    converted = converter.convert()

    interpreter = tf.lite.Interpreter(model_content=converted)
    interpreter.allocate_tensors()
    input_detail = interpreter.get_input_details()[0]
    output_detail = interpreter.get_output_details()[0]
    expected_input_shape = (1, IMAGE_SIZE, IMAGE_SIZE, 3)
    if (
        tuple(input_detail["shape"]) != expected_input_shape
        or tuple(input_detail["shape_signature"]) != expected_input_shape
    ):
        raise ValueError(f"Unexpected {crop} TFLite input shape.")

    sample = np.zeros((1, IMAGE_SIZE, IMAGE_SIZE, 3), dtype=np.float32)
    interpreter.set_tensor(input_detail["index"], sample)
    interpreter.invoke()
    probabilities = interpreter.get_tensor(output_detail["index"])
    if (
        probabilities.shape != (1, len(class_names))
        or not np.all(np.isfinite(probabilities))
        or not np.isclose(float(probabilities.sum()), 1.0, atol=0.05)
    ):
        raise ValueError(f"{crop} TFLite smoke inference returned invalid output.")

    model_name = f"{crop}_mobilenetv2_{quantization}.tflite"
    output_path = Path(output_dir) / model_name
    atomic_write(output_path, converted)
    atomic_write(
        Path(output_dir) / config["classes"],
        class_path.read_bytes(),
    )
    keras_predictions = model.predict(sample, verbose=0)
    if not np.all(np.isfinite(keras_predictions)):
        raise ValueError(f"{crop} Keras reference inference returned invalid output.")
    maximum_error = float(np.max(np.abs(keras_predictions - probabilities)))
    if maximum_error > 0.15:
        raise ValueError(
            f"{crop} TFLite output differs from Keras by {maximum_error:.3f} "
            "on the smoke input."
        )
    return {
        "crop": crop,
        "model": model_name,
        "classes": config["classes"],
        "inputShape": [IMAGE_SIZE, IMAGE_SIZE, 3],
        "inputDtype": "float32",
        "inputPixelRange": "0-255 RGB; preprocessing is embedded in the model",
        "output": "softmax probabilities in class_names order",
        "quantization": quantization,
        "bytes": len(converted),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--crop",
        choices=(*MODEL_CONFIGS, "all"),
        default="all",
        help="Crop model to convert (default: all three).",
    )
    parser.add_argument(
        "--quantization",
        choices=("dynamic-range", "float16"),
        default="dynamic-range",
        help="Weight quantization scheme; both keep float32 input/output.",
    )
    parser.add_argument(
        "--source-dir",
        type=Path,
        default=MODEL_DIR,
        help="Directory containing the trained Keras models and class names.",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=PUBLIC_MODEL_DIR,
        help="Output directory (defaults to website/public/models).",
    )
    args = parser.parse_args()

    crops = MODEL_CONFIGS if args.crop == "all" else (args.crop,)
    results = [
        convert_model(
            crop,
            source_dir=args.source_dir,
            output_dir=args.output_dir,
            quantization=args.quantization,
        )
        for crop in crops
    ]
    manifest = {
        "imageSize": [IMAGE_SIZE, IMAGE_SIZE],
        "colorSpace": "RGB",
        "inputPixelRange": "0-255 float32; model preprocessing is embedded",
        "models": results,
    }
    atomic_write(
        args.output_dir / "manifest.json",
        json.dumps(manifest, indent=2).encode("utf-8"),
    )
    for result in results:
        print(
            f"{result['crop']}: {result['model']} "
            f"({result['bytes'] / (1024 * 1024):.2f} MiB)"
        )
    print(f"Manifest: {args.output_dir / 'manifest.json'}")


if __name__ == "__main__":
    main()
