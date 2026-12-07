import json
import math

import numpy as np
import tensorflow as tf
from datasets import load_from_disk
from tensorflow import keras


# ------------------------------------------------------------
# Configuration
# ------------------------------------------------------------

DATASET_PATH = r".\datasets\rice_leaf_disease_split"
MODEL_PATH = r".\models\rice_mobilenetv2.keras"
CLASS_NAMES_PATH = r".\models\rice_class_names.json"

IMAGE_SIZE = (160, 160)
BATCH_SIZE = 16


# ------------------------------------------------------------
# Load validation dataset
# ------------------------------------------------------------

print("Loading validation dataset...")

dataset = load_from_disk(DATASET_PATH)

validation_data = dataset["test"]

with open(
    CLASS_NAMES_PATH,
    "r",
    encoding="utf-8",
) as f:
    class_names = json.load(f)


VALIDATION_IMAGES = len(validation_data)

VALIDATION_STEPS = math.ceil(
    VALIDATION_IMAGES / BATCH_SIZE
)


print("Validation images:", VALIDATION_IMAGES)
print("Validation steps:", VALIDATION_STEPS)
print("Classes:", class_names)


# ------------------------------------------------------------
# Load model
# ------------------------------------------------------------

print("\nLoading model...")

model = keras.models.load_model(
    MODEL_PATH
)

print("Model loaded.")


# ------------------------------------------------------------
# Validation image generator
# ------------------------------------------------------------

def image_generator(data):

    for example in data:

        image = example["image"]

        if image.mode != "RGB":
            image = image.convert("RGB")

        image = image.resize(
            IMAGE_SIZE
        )

        image = np.asarray(
            image,
            dtype=np.float32,
        )

        label = np.int32(
            example["label"]
        )

        yield image, label


# ------------------------------------------------------------
# TensorFlow dataset
# ------------------------------------------------------------

output_signature = (
    tf.TensorSpec(
        shape=(
            IMAGE_SIZE[0],
            IMAGE_SIZE[1],
            3,
        ),
        dtype=tf.float32,
    ),
    tf.TensorSpec(
        shape=(),
        dtype=tf.int32,
    ),
)


validation_dataset = tf.data.Dataset.from_generator(
    lambda: image_generator(validation_data),
    output_signature=output_signature,
)


validation_dataset = (
    validation_dataset
    .batch(BATCH_SIZE)
    .prefetch(tf.data.AUTOTUNE)
)


# ------------------------------------------------------------
# Generate predictions
# ------------------------------------------------------------

print("\nRunning predictions on validation set...")

probabilities = model.predict(
    validation_dataset,
    steps=VALIDATION_STEPS,
    verbose=1,
)


# ------------------------------------------------------------
# Convert probabilities to predicted labels
# ------------------------------------------------------------

predicted_labels = np.argmax(
    probabilities,
    axis=1,
)


# ------------------------------------------------------------
# Get true labels
# ------------------------------------------------------------

true_labels = np.asarray(
    validation_data["label"],
    dtype=np.int32,
)


# ------------------------------------------------------------
# Safety checks
# ------------------------------------------------------------

print("\nChecking prediction counts...")

print(
    "Predictions generated:",
    len(predicted_labels),
)

print(
    "Expected labels:",
    len(true_labels),
)


if len(predicted_labels) != len(true_labels):

    raise RuntimeError(
        "Prediction count does not match "
        "validation label count."
    )


# ------------------------------------------------------------
# Verify label range
# ------------------------------------------------------------

if np.any(true_labels < 0):

    raise RuntimeError(
        "Validation dataset contains an invalid "
        "negative label."
    )


if np.any(true_labels >= len(class_names)):

    raise RuntimeError(
        "Validation dataset contains a label "
        "outside the class range."
    )


# ------------------------------------------------------------
# Confusion matrix
# ------------------------------------------------------------

confusion_matrix = np.zeros(
    (
        len(class_names),
        len(class_names),
    ),
    dtype=np.int32,
)


for true_label, predicted_label in zip(
    true_labels,
    predicted_labels,
):

    confusion_matrix[
        true_label,
        predicted_label
    ] += 1


# ------------------------------------------------------------
# Display confusion matrix
# ------------------------------------------------------------

print("\n========================================")
print("Rice Disease Evaluation")
print("========================================")

print("\nConfusion Matrix")
print("Rows = Actual")
print("Columns = Predicted\n")


header = "Actual/Predicted".ljust(20)

for class_name in class_names:

    header += (
        class_name[:12]
        .ljust(14)
    )


print(header)


for index, class_name in enumerate(
    class_names
):

    row = class_name.ljust(20)

    for value in confusion_matrix[index]:

        row += str(value).ljust(14)

    print(row)


# ------------------------------------------------------------
# Per-class metrics
# ------------------------------------------------------------

print("\nPer-class metrics:\n")


total_correct = 0

total_samples = len(
    true_labels
)


for index, class_name in enumerate(
    class_names
):

    true_positive = (
        confusion_matrix[
            index,
            index
        ]
    )


    false_positive = (
        confusion_matrix[:, index].sum()
        - true_positive
    )


    false_negative = (
        confusion_matrix[index, :].sum()
        - true_positive
    )


    precision_denominator = (
        true_positive
        + false_positive
    )


    recall_denominator = (
        true_positive
        + false_negative
    )


    if precision_denominator > 0:

        precision = (
            true_positive
            / precision_denominator
        )

    else:

        precision = 0.0


    if recall_denominator > 0:

        recall = (
            true_positive
            / recall_denominator
        )

    else:

        recall = 0.0


    if (precision + recall) > 0:

        f1 = (
            2
            * precision
            * recall
            / (precision + recall)
        )

    else:

        f1 = 0.0


    total_correct += true_positive


    print(class_name)

    print(
        "  Precision: {:.2f}%".format(
            precision * 100
        )
    )

    print(
        "  Recall:    {:.2f}%".format(
            recall * 100
        )
    )

    print(
        "  F1 Score:  {:.2f}%".format(
            f1 * 100
        )
    )

    print()


# ------------------------------------------------------------
# Overall accuracy
# ------------------------------------------------------------

accuracy = (
    total_correct
    / total_samples
)


print("========================================")

print(
    "Overall validation accuracy: {:.2f}%".format(
        accuracy * 100
    )
)

print(
    "Correct predictions:",
    total_correct,
)

print(
    "Total predictions:",
    total_samples,
)

print("========================================")