import json
import math
import os

import numpy as np
import tensorflow as tf
from datasets import load_from_disk
from tensorflow import keras
from tensorflow.keras import layers


# ============================================================
# AYVAM AI — Rice Disease Model V2
# MobileNetV2 + Transfer Learning
# ============================================================

DATASET_PATH = r".\datasets\rice_leaf_disease_split"

MODEL_PATH = r".\models\rice_mobilenetv2_v2.keras"

CLASS_NAMES_PATH = r".\models\rice_class_names.json"

IMAGE_SIZE = (160, 160)
BATCH_SIZE = 16

EPOCHS = 15
SEED = 42


# ------------------------------------------------------------
# 1. Load dataset
# ------------------------------------------------------------

print()
print("========================================")
print("AYVAM AI — Rice Disease Model V2")
print("========================================")
print()

print("Loading Rice dataset...")

dataset = load_from_disk(
    DATASET_PATH
)

train_data = dataset["train"]
validation_data = dataset["test"]

class_names = (
    train_data
    .features["label"]
    .names
)

num_classes = len(
    class_names
)

print()
print("Classes:")

for index, name in enumerate(
    class_names
):
    print(
        index,
        "->",
        name
    )

print()
print(
    "Training images:",
    len(train_data)
)

print(
    "Validation images:",
    len(validation_data)
)


# ------------------------------------------------------------
# 2. Calculate steps
# ------------------------------------------------------------

TRAIN_STEPS = math.ceil(
    len(train_data)
    / BATCH_SIZE
)

VALIDATION_STEPS = math.ceil(
    len(validation_data)
    / BATCH_SIZE
)

print()
print(
    "Training steps per epoch:",
    TRAIN_STEPS
)

print(
    "Validation steps:",
    VALIDATION_STEPS
)


# ------------------------------------------------------------
# 3. Image generator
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


train_dataset = tf.data.Dataset.from_generator(
    lambda: image_generator(
        train_data
    ),
    output_signature=output_signature,
)


validation_dataset = tf.data.Dataset.from_generator(
    lambda: image_generator(
        validation_data
    ),
    output_signature=output_signature,
)


# ------------------------------------------------------------
# 4. Prepare datasets
# ------------------------------------------------------------

train_dataset = (
    train_dataset
    .shuffle(
        buffer_size=min(
            len(train_data),
            1000,
        ),
        seed=SEED,
        reshuffle_each_iteration=True,
    )
    .batch(
        BATCH_SIZE
    )
    .repeat()
    .prefetch(
        tf.data.AUTOTUNE
    )
)


validation_dataset = (
    validation_dataset
    .batch(
        BATCH_SIZE
    )
    .repeat()
    .prefetch(
        tf.data.AUTOTUNE
    )
)


# ------------------------------------------------------------
# 5. Calculate class weights
# ------------------------------------------------------------

print()
print("Calculating class weights...")

labels = np.asarray(
    train_data["label"],
    dtype=np.int32,
)

class_counts = np.bincount(
    labels,
    minlength=num_classes,
)

total_samples = len(
    labels
)

class_weights = {}

for index in range(
    num_classes
):

    count = class_counts[index]

    if count > 0:

        weight = (
            total_samples
            / (
                num_classes
                * count
            )
        )

    else:

        weight = 1.0

    class_weights[index] = float(
        weight
    )

    print(
        class_names[index],
        "count:",
        count,
        "weight:",
        round(
            weight,
            4
        ),
    )


# ------------------------------------------------------------
# 6. Build MobileNetV2
# ------------------------------------------------------------

print()
print("Building MobileNetV2...")

data_augmentation = keras.Sequential(
    [
        layers.RandomFlip(
            "horizontal"
        ),

        layers.RandomRotation(
            0.08
        ),

        layers.RandomZoom(
            0.10
        ),

        layers.RandomContrast(
            0.10
        ),
    ],
    name="data_augmentation",
)


base_model = keras.applications.MobileNetV2(
    input_shape=(
        IMAGE_SIZE[0],
        IMAGE_SIZE[1],
        3,
    ),
    include_top=False,
    weights="imagenet",
)


# Freeze ImageNet feature extractor
base_model.trainable = False


inputs = keras.Input(
    shape=(
        IMAGE_SIZE[0],
        IMAGE_SIZE[1],
        3,
    )
)


x = data_augmentation(
    inputs
)


# MobileNetV2 preprocessing
x = keras.applications.mobilenet_v2.preprocess_input(
    x
)


x = base_model(
    x,
    training=False,
)


x = layers.GlobalAveragePooling2D()(
    x
)


x = layers.BatchNormalization()(
    x
)


x = layers.Dropout(
    0.30
)(
    x
)


outputs = layers.Dense(
    num_classes,
    activation="softmax",
    name="rice_disease_prediction",
)(
    x
)


model = keras.Model(
    inputs,
    outputs,
    name="AYVAM_Rice_MobileNetV2_V2",
)


# ------------------------------------------------------------
# 7. Compile
# ------------------------------------------------------------

model.compile(
    optimizer=keras.optimizers.Adam(
        learning_rate=0.0005
    ),

    loss=keras.losses.SparseCategoricalCrossentropy(),

    metrics=[
        keras.metrics.SparseCategoricalAccuracy(
            name="accuracy"
        )
    ],
)


print()
print("Model created:")
print(
    "Input:",
    model.input_shape
)

print(
    "Output:",
    model.output_shape
)


# ------------------------------------------------------------
# 8. Callbacks
# ------------------------------------------------------------

os.makedirs(
    os.path.dirname(
        MODEL_PATH
    ),
    exist_ok=True,
)


callbacks = [

    keras.callbacks.ModelCheckpoint(
        MODEL_PATH,
        monitor="val_accuracy",
        mode="max",
        save_best_only=True,
        verbose=1,
    ),

    keras.callbacks.EarlyStopping(
        monitor="val_accuracy",
        mode="max",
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


# ------------------------------------------------------------
# 9. Train
# ------------------------------------------------------------

print()
print("========================================")
print("Starting AYVAM Rice Model V2 training")
print("========================================")
print()


history = model.fit(
    train_dataset,

    validation_data=validation_dataset,

    epochs=EPOCHS,

    steps_per_epoch=TRAIN_STEPS,

    validation_steps=VALIDATION_STEPS,

    class_weight=class_weights,

    callbacks=callbacks,
)


# ------------------------------------------------------------
# 10. Save class names
# ------------------------------------------------------------

with open(
    CLASS_NAMES_PATH,
    "w",
    encoding="utf-8",
) as f:

    json.dump(
        class_names,
        f,
        indent=2,
    )


# ------------------------------------------------------------
# 11. Load best model
# ------------------------------------------------------------

print()
print("Loading best V2 model...")

best_model = keras.models.load_model(
    MODEL_PATH
)


# ------------------------------------------------------------
# 12. Final evaluation
# ------------------------------------------------------------

print()
print("Evaluating best V2 model...")

results = best_model.evaluate(
    validation_dataset,
    steps=VALIDATION_STEPS,
    verbose=1,
)


# ------------------------------------------------------------
# 13. Results
# ------------------------------------------------------------

print()
print("========================================")
print("AYVAM Rice Model V2 Training Complete")
print("========================================")

print()

print(
    "Validation loss:",
    results[0]
)

print(
    "Validation accuracy:",
    results[1]
)

print()

print(
    "Model saved to:"
)

print(
    MODEL_PATH
)

print()

print(
    "Class names saved to:"
)

print(
    CLASS_NAMES_PATH
)

print()

print("Classes:")

for index, name in enumerate(
    class_names
):

    print(
        index,
        "->",
        name
    )

print()
print("========================================")