import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
from PIL import Image
from tensorflow import keras


BASE_DIR = Path(__file__).resolve().parents[1]
MODEL_DIR = BASE_DIR / "models"
IMAGE_SIZE = (160, 160)
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MODELS = {
    "rice": ("rice_mobilenetv2_v2.keras", "rice_class_names.json"),
    "cotton": ("cotton_mobilenetv2.keras", "cotton_class_names.json"),
    "chilli": ("chilli_mobilenetv2.keras", "chilli_class_names.json"),
}


def image_digest(path):
    with Image.open(path) as source:
        image = source.convert("RGB")
        payload = (
            image.width.to_bytes(4, "big")
            + image.height.to_bytes(4, "big")
            + image.tobytes()
        )
    return hashlib.sha256(payload).hexdigest()


def collect_examples(dataset_dir, class_names):
    records = {}
    class_directories = {
        child.name for child in dataset_dir.iterdir() if child.is_dir()
    }
    missing = set(class_names) - class_directories
    extra = class_directories - set(class_names)
    if missing or extra:
        raise ValueError(
            f"Dataset folders must match model classes exactly. "
            f"Missing: {sorted(missing)}; unexpected: {sorted(extra)}"
        )

    duplicate_images = 0
    conflicting_groups = set()
    for label, class_name in enumerate(class_names):
        class_dir = dataset_dir / class_name
        image_paths = sorted(
            path
            for path in class_dir.rglob("*")
            if path.is_file() and path.suffix.lower() in IMAGE_EXTENSIONS
        )
        if not image_paths:
            raise ValueError(f"No supported images found for class {class_name!r}")

        for path in image_paths:
            digest = image_digest(path)
            existing = records.get(digest)
            if existing is None:
                records[digest] = {
                    "label": label,
                    "path": path,
                    "count": 1,
                    "conflicting": False,
                }
                continue

            existing["count"] += 1
            duplicate_images += 1
            if existing["label"] != label:
                existing["conflicting"] = True
                conflicting_groups.add(digest)

    examples = [
        record
        for digest, record in records.items()
        if digest not in conflicting_groups
    ]
    for label, class_name in enumerate(class_names):
        if not any(record["label"] == label for record in examples):
            raise ValueError(
                f"No duplicate-free validation images remain for {class_name!r}"
            )

    return examples, duplicate_images, len(conflicting_groups)


def load_batch(records):
    images = []
    for record in records:
        with Image.open(record["path"]) as source:
            image = source.convert("RGB").resize(IMAGE_SIZE)
            images.append(np.asarray(image, dtype=np.float32))
    return np.asarray(images, dtype=np.float32)


def calculate_metrics(confusion, class_names):
    total = int(confusion.sum())
    accuracy = float(np.trace(confusion) / total)
    per_class = {}
    f1_scores = []

    for index, name in enumerate(class_names):
        true_positive = int(confusion[index, index])
        predicted_count = int(confusion[:, index].sum())
        actual_count = int(confusion[index, :].sum())
        precision = true_positive / predicted_count if predicted_count else 0.0
        recall = true_positive / actual_count if actual_count else 0.0
        f1 = (
            2 * precision * recall / (precision + recall)
            if precision + recall
            else 0.0
        )
        f1_scores.append(f1)
        per_class[name] = {
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1": round(f1, 4),
            "support": actual_count,
        }

    return {
        "accuracy": round(accuracy, 4),
        "macro_f1": round(float(np.mean(f1_scores)), 4),
        "per_class": per_class,
        "confusion_matrix": confusion.tolist(),
    }


def evaluate(crop, dataset_dir, dataset_source, output_path):
    model_name, classes_name = MODELS[crop]
    with (MODEL_DIR / classes_name).open("r", encoding="utf-8") as file:
        class_names = json.load(file)

    examples, duplicate_images, conflicting_groups = collect_examples(
        dataset_dir, class_names
    )
    model = keras.models.load_model(MODEL_DIR / model_name)
    confusion = np.zeros((len(class_names), len(class_names)), dtype=np.int64)

    for start in range(0, len(examples), 32):
        batch_records = examples[start : start + 32]
        probabilities = model.predict(load_batch(batch_records), verbose=0)
        predicted_labels = np.argmax(probabilities, axis=1)
        for record, predicted_label in zip(batch_records, predicted_labels):
            confusion[record["label"], int(predicted_label)] += 1

    report = {
        "crop": crop,
        "model": model_name,
        "dataset_source": dataset_source,
        "dataset_directory": str(dataset_dir.resolve()),
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
        "deduplication": {
            "strategy": "Exact RGB pixel match after conversion",
            "duplicate_images_removed": duplicate_images,
            "conflicting_label_groups_removed": conflicting_groups,
            "evaluated_images": int(confusion.sum()),
        },
        "metrics": calculate_metrics(confusion, class_names),
        "limitations": [
            "This evaluator does not establish that the dataset is independent of training data; verify provenance.",
            "Results do not establish clinical or agricultural suitability without expert review and field trials.",
            "Model scores are not calibrated probabilities.",
        ],
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8") as file:
        json.dump(report, file, indent=2, ensure_ascii=False)
    print(json.dumps(report, indent=2, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(
        description="Evaluate an AYVAM crop model on independently collected field images."
    )
    parser.add_argument("--crop", choices=sorted(MODELS), required=True)
    parser.add_argument(
        "--dataset-dir",
        type=Path,
        required=True,
        help="Folder containing one subfolder per exact model class name.",
    )
    parser.add_argument(
        "--dataset-source",
        required=True,
        help="Field/site and collection identifier for validation provenance.",
    )
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()

    output_path = args.output or (
        BASE_DIR / "reports" / f"{args.crop}_field_validation.json"
    )
    evaluate(args.crop, args.dataset_dir, args.dataset_source, output_path)


if __name__ == "__main__":
    main()
