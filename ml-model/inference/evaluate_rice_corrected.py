import json
import math

import numpy as np
import tensorflow as tf
from datasets import load_from_disk
from tensorflow import keras


# ============================================================
# AYVAM AI — Rice Disease Model V2 Evaluation
# ============================================================

DATASET_PATH = r".\datasets\rice_leaf_disease_split"

MODEL_PATH = r".\models\rice_mobilenetv2_v2.keras"

CLASS_NAMES_PATH = r".\models\rice_class_names.json"

IMAGE_SIZE = (160, 160)
BATCH_SIZE = 16


# ------------------------------------------------------------
# 1. Load validation dataset
# ------------------------------------------------------------

print()
print("========================================")
print("AYVAM AI — Rice Model V2 Evaluation")
print("========================================")
print()

print("Loading validation dataset...")

dataset = load_from_disk(
    DATASET_PATH
)

validation_data = dataset["test"]


# ------------------------------------------------------------
# 2. Load class names
# ------------------------------------------------------------

with open(
    CLASS_NAMES_PATH,
    "r",
    encoding="utf-8",
) as f:

    class_names = json.load(f)


VALIDATION_IMAGES = len(
    validation_data
)

VALIDATION_STEPS = math.ceil(
    VALIDATION_IMAGES
    / BATCH_SIZE
)


print(
    "Validation images:",
    VALIDATION_IMAGES
)

print(
    "Validation steps:",
    VALIDATION_STEPS
)

print(
    "Classes:",
    class_names
)


# ------------------------------------------------------------
# 3. Load V2 model
# ------------------------------------------------------------

print()
print("Loading AYVAM Rice Model V2...")

model = keras.models.load_model(
    MODEL_PATH
)

print("Model loaded.")

print(
    "Model name:",
    model.name
)

print(
    "Input shape:",
    model.input_shape
)

print(
    "Output shape:",
    model.output_shape
)


# ------------------------------------------------------------
# 4. Validation image generator
# ------------------------------------------------------------
#
# IMPORTANT:
#
# AYVAM Rice Model V2 already contains:
#
#     mobilenet_v2.preprocess_input()
#
# inside the model.
#
# Therefore we MUST NOT preprocess the images here.
#
# Pipeline:
#
#     Raw image
#         ↓
#     Resize 160x160
#         ↓
#     AYVAM Model V2
#         ↓
#     MobileNetV2 preprocessing
#         ↓
#     Prediction
#
# ------------------------------------------------------------

def image_generator(data):

    for example in data:

        image = example["image"]

        # Ensure RGB
        if image.mode != "RGB":

            image = image.convert(
                "RGB"
            )

        # Resize
        image = image.resize(
            IMAGE_SIZE
        )

        # Convert to float32
        image = np.asarray(
            image,
            dtype=np.float32,
        )

        # DO NOT call preprocess_input here.
        #
        # The V2 model already performs
        # MobileNetV2 preprocessing internally.

        label = np.int32(
            example["label"]
        )

        yield image, label


# ------------------------------------------------------------
# 5. Create validation TensorFlow dataset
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


validation_dataset = (
    tf.data.Dataset.from_generator(
        lambda: image_generator(
            validation_data
        ),
        output_signature=output_signature,
    )
)


validation_dataset = (
    validation_dataset
    .batch(
        BATCH_SIZE
    )
    .prefetch(
        tf.data.AUTOTUNE
    )
)


# ------------------------------------------------------------
# 6. Generate predictions
# ------------------------------------------------------------

print()
print("Running predictions...")
print(
    "Evaluating",
    VALIDATION_IMAGES,
    "validation images."
)
print()


probabilities = model.predict(
    validation_dataset,
    steps=VALIDATION_STEPS,
    verbose=1,
)


# ------------------------------------------------------------
# 7. Convert probabilities to labels
# ------------------------------------------------------------

predicted_labels = np.argmax(
    probabilities,
    axis=1,
)


# ------------------------------------------------------------
# 8. Get true labels
# ------------------------------------------------------------

true_labels = np.asarray(
    validation_data["label"],
    dtype=np.int32,
)


# ------------------------------------------------------------
# 9. Safety checks
# ------------------------------------------------------------

print()
print("Checking prediction counts...")

print(
    "Predictions generated:",
    len(predicted_labels)
)

print(
    "Expected labels:",
    len(true_labels)
)


if (
    len(predicted_labels)
    != len(true_labels)
):

    raise RuntimeError(
        "Prediction count does not "
        "match validation label count."
    )


# ------------------------------------------------------------
# 10. Verify label range
# ------------------------------------------------------------

if np.any(
    true_labels < 0
):

    raise RuntimeError(
        "Validation dataset contains "
        "an invalid negative label."
    )


if np.any(
    true_labels >= len(class_names)
):

    raise RuntimeError(
        "Validation dataset contains "
        "a label outside the class range."
    )


# ------------------------------------------------------------
# 11. Confusion matrix
# ------------------------------------------------------------

confusion_matrix = np.zeros(
    (
        len(class_names),
        len(class_names),
    ),
    dtype=np.int32,
)


for (
    true_label,
    predicted_label
) in zip(
    true_labels,
    predicted_labels,
):

    confusion_matrix[
        true_label,
        predicted_label
    ] += 1


# ------------------------------------------------------------
# 12. Display confusion matrix
# ------------------------------------------------------------

print()
print("========================================")
print("Rice Disease V2 Evaluation")
print("========================================")

print()
print("Confusion Matrix")
print("Rows = Actual")
print("Columns = Predicted")
print()


header = (
    "Actual/Predicted"
    .ljust(20)
)


for class_name in class_names:

    header += (
        class_name[:12]
        .ljust(14)
    )


print(header)


for (
    index,
    class_name
) in enumerate(
    class_names
):

    row = class_name.ljust(
        20
    )

    for value in (
        confusion_matrix[index]
    ):

        row += (
            str(value)
            .ljust(14)
        )

    print(row)


# ------------------------------------------------------------
# 13. Per-class metrics
# ------------------------------------------------------------

print()
print("Per-class metrics:")
print()


total_correct = 0

total_samples = len(
    true_labels
)


for (
    index,
    class_name
) in enumerate(
    class_names
):

    true_positive = (
        confusion_matrix[
            index,
            index
        ]
    )


    false_positive = (
        confusion_matrix[
            :,
            index
        ].sum()
        - true_positive
    )


    false_negative = (
        confusion_matrix[
            index,
            :
        ].sum()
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


    if (
        precision_denominator
        > 0
    ):

        precision = (
            true_positive
            / precision_denominator
        )

    else:

        precision = 0.0


    if (
        recall_denominator
        > 0
    ):

        recall = (
            true_positive
            / recall_denominator
        )

    else:

        recall = 0.0


    if (
        precision + recall
        > 0
    ):

        f1 = (
            2
            * precision
            * recall
            / (
                precision
                + recall
            )
        )

    else:

        f1 = 0.0


    total_correct += (
        true_positive
    )


    print(
        class_name
    )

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
# 14. Overall accuracy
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
    total_correct
)

print(
    "Total predictions:",
    total_samples
)

print("========================================")


# ------------------------------------------------------------
# 15. Prediction distribution
# ------------------------------------------------------------

print()
print("Prediction distribution:")
print()


prediction_counts = np.bincount(
    predicted_labels,
    minlength=len(
        class_names
    ),
)


for (
    index,
    class_name
) in enumerate(
    class_names
):

    percentage = (
        prediction_counts[index]
        / total_samples
        * 100
    )

    print(
        "{}: {} ({:.2f}%)".format(
            class_name,
            prediction_counts[index],
            percentage,
        )
    )


# ------------------------------------------------------------
# 16. Final status
# ------------------------------------------------------------

print()
print("========================================")

if accuracy >= 0.95:

    print(
        "STATUS: Strong validation result"
    )

elif accuracy >= 0.85:

    print(
        "STATUS: Good validation result"
    )

else:

    print(
        "STATUS: Further model improvement required"
    )

print("========================================")