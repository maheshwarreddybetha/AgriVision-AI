import argparse
import hashlib
import json
import random
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import tensorflow as tf
from datasets import load_dataset
from PIL import Image
from tensorflow import keras
from tensorflow.keras import layers


BASE_DIR = Path(__file__).resolve().parents[1]
MODEL_DIR = BASE_DIR / "models"
REPORT_DIR = BASE_DIR / "reports"
IMAGE_SIZE = (160, 160)
BATCH_SIZE = 16
SEED = 42
EPOCHS = 10

DATASETS = {
    "cotton": {
        "repo": "Project-AgML/cotton_leaf_disease_classification_bangladesh_2",
        "revision": "514e78b8fcbdaee97bd134c81d798c613fd8c556",
        "source": "SAR-CLD-2024: A Comprehensive Cotton Leaf Disease Dataset for Enhanced Detection and Classification",
        "citation": "Bishshash et al., Data in Brief 57 (2024), 110913. Mendeley Data V2, doi:10.17632/b3jy2p6k8w.2.",
        "license": "CC-BY-4.0",
    },
    "chilli": {
        "repo": "Project-AgML/COLD_chili_leaf_disease_classification",
        "revision": "621010d7c9e745e6d1541cc7c02245fa3061d339",
        "source": "COLD Chili Leaf Disease Classification",
        "citation": "Aishwarya and Reddy, Dataset of chilli and onion plant leaf images for classification and detection, Data in Brief 54 (2024), 110524. Mendeley Data V2, doi:10.17632/tf9dtfz9m6.2.",
        "license": "CC-BY-4.0",
    },
}


def load_unique_images(dataset, class_names):
    records = {}

    for row in dataset:
        image = row["image"].convert("RGB")
        label = int(row["label"])
        digest = hashlib.sha256(
            image.size[0].to_bytes(4, "big")
            + image.size[1].to_bytes(4, "big")
            + image.tobytes()
        ).hexdigest()

        if digest not in records:
            records[digest] = {
                "label": label,
                "image": image.copy(),
                "count": 1,
                "conflicting_labels": set(),
            }
            continue

        record = records[digest]
        record["count"] += 1
        if record["label"] != label:
            record["conflicting_labels"].update((record["label"], label))

    unique = []
    duplicate_count = 0
    conflicting_duplicate_groups = 0
    conflicting_duplicate_images = 0

    for record in records.values():
        if record["conflicting_labels"]:
            conflicting_duplicate_groups += 1
            conflicting_duplicate_images += record["count"]
            labels = sorted(
                class_names[label]
                for label in record["conflicting_labels"]
            )
            print(
                "Excluding identical image assigned conflicting labels:",
                ", ".join(labels),
            )
            continue

        duplicate_count += record["count"] - 1
        unique.append((record["label"], record["image"]))

    return (
        unique,
        duplicate_count,
        conflicting_duplicate_groups,
        conflicting_duplicate_images,
    )


def split_by_class(examples, class_names):
    grouped = defaultdict(list)
    for label, image in examples:
        grouped[label].append(image)

    rng = random.Random(SEED)
    train_images, train_labels = [], []
    validation_images, validation_labels = [], []

    for label, class_name in enumerate(class_names):
        images = grouped[label]
        if len(images) < 5:
            raise ValueError(
                f"Class {class_name!r} has only {len(images)} unique images; "
                "at least five are required for a train/validation split."
            )

        rng.shuffle(images)
        validation_count = max(1, round(len(images) * 0.2))
        if validation_count >= len(images):
            validation_count = len(images) - 1

        for image in images[validation_count:]:
            train_images.append(image)
            train_labels.append(label)
        for image in images[:validation_count]:
            validation_images.append(image)
            validation_labels.append(label)

    return (
        train_images,
        np.asarray(train_labels, dtype=np.int32),
        validation_images,
        np.asarray(validation_labels, dtype=np.int32),
    )


def prepare_images(images):
    prepared = []
    for image in images:
        resized = image.resize(IMAGE_SIZE, resample=Image.Resampling.BILINEAR)
        prepared.append(np.asarray(resized, dtype=np.float32))
    return np.stack(prepared)


def build_model(class_count):
    augmentation = keras.Sequential(
        [
            layers.RandomFlip("horizontal"),
            layers.RandomRotation(0.06),
            layers.RandomZoom(0.08),
            layers.RandomContrast(0.08),
        ],
        name="data_augmentation",
    )

    base_model = keras.applications.MobileNetV2(
        input_shape=(*IMAGE_SIZE, 3),
        include_top=False,
        weights="imagenet",
    )
    base_model.trainable = False

    inputs = keras.Input(shape=(*IMAGE_SIZE, 3))
    x = augmentation(inputs)
    x = layers.Rescaling(1 / 127.5, offset=-1)(x)
    x = base_model(x, training=False)
    x = layers.GlobalAveragePooling2D()(x)
    x = layers.BatchNormalization()(x)
    x = layers.Dropout(0.3)(x)
    outputs = layers.Dense(class_count, activation="softmax")(x)
    model = keras.Model(inputs, outputs)
    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=0.0003),
        loss=keras.losses.SparseCategoricalCrossentropy(),
        metrics=[keras.metrics.SparseCategoricalAccuracy(name="accuracy")],
    )
    return model


def build_metrics(true_labels, predicted_labels, class_names):
    confusion = np.zeros(
        (len(class_names), len(class_names)),
        dtype=np.int64,
    )
    for true_label, predicted_label in zip(true_labels, predicted_labels):
        confusion[int(true_label), int(predicted_label)] += 1

    per_class = {}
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
        per_class[name] = {
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1": round(f1, 4),
            "support": actual_count,
        }

    accuracy = float(np.trace(confusion) / confusion.sum())
    return {
        "accuracy": round(accuracy, 4),
        "macro_f1": round(
            float(np.mean([values["f1"] for values in per_class.values()])),
            4,
        ),
        "per_class": per_class,
        "confusion_matrix": confusion.tolist(),
    }


def train(crop):
    tf.keras.utils.set_random_seed(SEED)
    source = DATASETS[crop]
    print(f"Loading raw {crop} data from {source['repo']}...", flush=True)
    dataset = load_dataset(
        source["repo"],
        "raw",
        split="train",
        revision=source["revision"],
    )
    class_names = dataset.features["label"].names
    (
        examples,
        duplicate_count,
        conflicting_duplicate_groups,
        conflicting_duplicate_images,
    ) = load_unique_images(dataset, class_names)
    counts = Counter(label for label, _ in examples)

    print(f"Unique images after exact duplicate removal: {len(examples)}")
    print(f"Exact duplicates removed: {duplicate_count}")
    print(
        "Conflicting-label duplicate groups excluded:",
        conflicting_duplicate_groups,
    )
    print("Class counts:", {class_names[k]: v for k, v in sorted(counts.items())})

    (
        train_images,
        train_labels,
        validation_images,
        validation_labels,
    ) = split_by_class(examples, class_names)
    train_x = prepare_images(train_images)
    validation_x = prepare_images(validation_images)

    train_data = (
        tf.data.Dataset.from_tensor_slices((train_x, train_labels))
        .shuffle(len(train_labels), seed=SEED, reshuffle_each_iteration=True)
        .batch(BATCH_SIZE)
        .prefetch(tf.data.AUTOTUNE)
    )
    validation_data = (
        tf.data.Dataset.from_tensor_slices((validation_x, validation_labels))
        .batch(BATCH_SIZE)
        .prefetch(tf.data.AUTOTUNE)
    )

    class_counts = np.bincount(train_labels, minlength=len(class_names))
    class_weights = {
        index: float(len(train_labels) / (len(class_names) * count))
        for index, count in enumerate(class_counts)
        if count > 0
    }

    model_path = MODEL_DIR / f"{crop}_mobilenetv2.keras"
    class_names_path = MODEL_DIR / f"{crop}_class_names.json"
    report_path = REPORT_DIR / f"{crop}_evaluation.json"
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    REPORT_DIR.mkdir(parents=True, exist_ok=True)

    model = build_model(len(class_names))
    callbacks = [
        keras.callbacks.ModelCheckpoint(
            model_path,
            monitor="val_loss",
            mode="min",
            save_best_only=True,
            verbose=1,
        ),
        keras.callbacks.EarlyStopping(
            monitor="val_loss",
            mode="min",
            patience=4,
            restore_best_weights=True,
            verbose=1,
        ),
        keras.callbacks.ReduceLROnPlateau(
            monitor="val_loss",
            mode="min",
            factor=0.5,
            patience=2,
            min_lr=1e-6,
            verbose=1,
        ),
    ]

    model.fit(
        train_data,
        validation_data=validation_data,
        epochs=EPOCHS,
        class_weight=class_weights,
        callbacks=callbacks,
        verbose=2,
    )

    best_model = keras.models.load_model(model_path)
    probabilities = best_model.predict(validation_data, verbose=0)
    predicted_labels = np.argmax(probabilities, axis=1)
    metrics = build_metrics(validation_labels, predicted_labels, class_names)

    with class_names_path.open("w", encoding="utf-8") as file:
        json.dump(class_names, file, indent=2, ensure_ascii=False)

    report = {
        "crop": crop,
        "model": model_path.name,
        "dataset": source["repo"],
        "dataset_revision": source["revision"],
        "dataset_config": "raw",
        "license": source["license"],
        "source": source["source"],
        "citation": source["citation"],
        "split": {
            "strategy": "stratified 80/20 split after exact-pixel duplicate removal",
            "seed": SEED,
            "train_images": int(len(train_labels)),
            "validation_images": int(len(validation_labels)),
            "exact_duplicates_removed": duplicate_count,
            "conflicting_duplicate_groups_removed": (
                conflicting_duplicate_groups
            ),
            "images_in_conflicting_duplicate_groups_removed": (
                conflicting_duplicate_images
            ),
            "class_counts_before_split": {
                class_names[index]: int(count)
                for index, count in sorted(counts.items())
            },
        },
        "metrics": metrics,
        "limitations": [
            "Validation uses a random split of the source dataset; it is not an independent field-trial evaluation.",
            "The classifier only predicts among the listed dataset classes and has no out-of-distribution detector.",
            "A high softmax score is not a calibrated probability or a laboratory diagnosis.",
        ],
    }
    with report_path.open("w", encoding="utf-8") as file:
        json.dump(report, file, indent=2, ensure_ascii=False)

    print(f"Saved model: {model_path}")
    print(f"Saved class names: {class_names_path}")
    print(f"Saved evaluation: {report_path}")
    print(json.dumps(metrics, indent=2))


def main():
    parser = argparse.ArgumentParser(
        description="Train an AYVAM crop-specific leaf screening model."
    )
    parser.add_argument("--crop", choices=sorted(DATASETS), required=True)
    args = parser.parse_args()
    train(args.crop)


if __name__ == "__main__":
    main()
