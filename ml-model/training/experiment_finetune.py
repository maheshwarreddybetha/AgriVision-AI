import argparse
import json
import shutil
from collections import Counter
from pathlib import Path

import numpy as np
import tensorflow as tf
from datasets import load_dataset
from tensorflow import keras

from train_crop_model import (
    BATCH_SIZE,
    DATASETS,
    MODEL_DIR,
    REPORT_DIR,
    SEED,
    build_metrics,
    load_unique_images,
    prepare_images,
    split_by_class,
)


BASE_DIR = Path(__file__).resolve().parents[1]
EXPERIMENT_DIR = BASE_DIR / "experiments"
UNFREEZE_LAYERS = 30


def build_data(crop):
    source = DATASETS[crop]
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
        conflicting_groups,
        conflicting_images,
    ) = load_unique_images(dataset, class_names)
    train_images, train_labels, validation_images, validation_labels = (
        split_by_class(examples, class_names)
    )

    train_x = prepare_images(train_images)
    validation_x = prepare_images(validation_images)
    train_data = (
        tf.data.Dataset.from_tensor_slices((train_x, train_labels))
        .shuffle(
            len(train_labels),
            seed=SEED,
            reshuffle_each_iteration=True,
        )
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

    return {
        "source": source,
        "class_names": class_names,
        "train_data": train_data,
        "train_labels": train_labels,
        "validation_data": validation_data,
        "validation_labels": validation_labels,
        "class_weights": class_weights,
        "split": {
            "strategy": "stratified 80/20 split after exact-pixel duplicate removal",
            "seed": SEED,
            "train_images": int(len(train_labels)),
            "validation_images": int(len(validation_labels)),
            "exact_duplicates_removed": duplicate_count,
            "conflicting_duplicate_groups_removed": conflicting_groups,
            "images_in_conflicting_duplicate_groups_removed": conflicting_images,
            "class_counts_before_split": {
                class_names[index]: int(count)
                for index, count in sorted(
                    Counter(label for label, _ in examples).items()
                )
            },
        },
    }


def evaluate_model(model, validation_data, validation_labels, class_names):
    probabilities = model.predict(validation_data, verbose=0)
    predicted_labels = np.argmax(probabilities, axis=1)
    return build_metrics(validation_labels, predicted_labels, class_names)


def fine_tune(crop, epochs, promote):
    tf.keras.utils.set_random_seed(SEED)
    model_name = f"{crop}_mobilenetv2.keras"
    baseline_path = MODEL_DIR / model_name
    if not baseline_path.is_file():
        raise FileNotFoundError(f"Baseline model not found: {baseline_path}")

    data = build_data(crop)
    class_names = data["class_names"]
    baseline_model = keras.models.load_model(baseline_path)
    baseline_metrics = evaluate_model(
        baseline_model,
        data["validation_data"],
        data["validation_labels"],
        class_names,
    )

    candidate = keras.models.load_model(baseline_path)
    backbone = next(
        (
            layer
            for layer in candidate.layers
            if isinstance(layer, keras.Model)
            and layer.name.startswith("mobilenetv2")
        ),
        None,
    )
    if backbone is None:
        raise ValueError(f"Could not locate MobileNetV2 backbone in {crop} model.")

    backbone.trainable = True
    trainable_tail = min(UNFREEZE_LAYERS, len(backbone.layers))
    frozen_until = len(backbone.layers) - trainable_tail
    for index, layer in enumerate(backbone.layers):
        layer.trainable = (
            index >= frozen_until
            and not isinstance(layer, keras.layers.BatchNormalization)
        )

    candidate.compile(
        optimizer=keras.optimizers.Adam(learning_rate=1e-5),
        loss=keras.losses.SparseCategoricalCrossentropy(),
        metrics=[
            keras.metrics.SparseCategoricalAccuracy(name="accuracy")
        ],
    )

    EXPERIMENT_DIR.mkdir(parents=True, exist_ok=True)
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    candidate_path = EXPERIMENT_DIR / f"{crop}_finetuned_candidate.keras"
    report_path = REPORT_DIR / f"{crop}_finetune_experiment.json"
    callbacks = [
        keras.callbacks.ModelCheckpoint(
            candidate_path,
            monitor="val_loss",
            mode="min",
            save_best_only=True,
            verbose=1,
        ),
        keras.callbacks.EarlyStopping(
            monitor="val_loss",
            mode="min",
            patience=3,
            restore_best_weights=True,
            verbose=1,
        ),
        keras.callbacks.ReduceLROnPlateau(
            monitor="val_loss",
            mode="min",
            factor=0.5,
            patience=2,
            min_lr=1e-7,
            verbose=1,
        ),
    ]
    candidate.fit(
        data["train_data"],
        validation_data=data["validation_data"],
        shuffle=False,
        epochs=epochs,
        class_weight=data["class_weights"],
        callbacks=callbacks,
        verbose=2,
    )

    best_candidate = keras.models.load_model(candidate_path)
    candidate_metrics = evaluate_model(
        best_candidate,
        data["validation_data"],
        data["validation_labels"],
        class_names,
    )
    is_better = (
        candidate_metrics["accuracy"] >= baseline_metrics["accuracy"]
        and candidate_metrics["macro_f1"] >= baseline_metrics["macro_f1"]
        and (
            candidate_metrics["accuracy"] > baseline_metrics["accuracy"]
            or candidate_metrics["macro_f1"] > baseline_metrics["macro_f1"]
        )
    )
    promoted = bool(promote and is_better)
    baseline_backup = None
    if promote and not is_better:
        raise RuntimeError(
            "Candidate did not improve both validation accuracy and macro-F1; "
            "production model was left unchanged."
        )
    if promoted:
        backup_path = EXPERIMENT_DIR / f"{crop}_production_backup.keras"
        shutil.copy2(baseline_path, backup_path)
        shutil.copy2(candidate_path, baseline_path)
        baseline_backup = str(backup_path.relative_to(BASE_DIR))

    report = {
        "crop": crop,
        "baseline_model": model_name,
        "candidate_model": str(candidate_path.relative_to(BASE_DIR)),
        "dataset": data["source"]["repo"],
        "dataset_revision": data["source"]["revision"],
        "split": data["split"],
        "experiment": {
            "strategy": "Fine-tune last MobileNetV2 layers from existing weights",
            "unfrozen_layers": trainable_tail,
            "epochs_max": epochs,
            "learning_rate": 1e-5,
            "candidate_promoted": promoted,
            "baseline_backup": baseline_backup,
        },
        "baseline_metrics": baseline_metrics,
        "candidate_metrics": candidate_metrics,
        "limitations": [
            "Baseline and candidate use the same source dataset and validation split.",
            "The validation split was used for early stopping and is not an independent test set.",
            "Promotion is based only on same-source validation; field performance remains unverified.",
            "Model scores are not calibrated probabilities.",
        ],
    }
    with report_path.open("w", encoding="utf-8") as file:
        json.dump(report, file, indent=2, ensure_ascii=False)
    print(json.dumps(report, indent=2, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(
        description="Fine-tune a candidate without replacing production weights."
    )
    parser.add_argument("--crop", choices=sorted(DATASETS), required=True)
    parser.add_argument("--epochs", type=int, default=8)
    parser.add_argument(
        "--promote",
        action="store_true",
        help=(
            "Replace production weights only if validation accuracy and "
            "macro-F1 both improve; keeps a baseline backup."
        ),
    )
    args = parser.parse_args()
    if args.epochs < 1:
        parser.error("--epochs must be at least one.")
    fine_tune(args.crop, args.epochs, args.promote)


if __name__ == "__main__":
    main()
