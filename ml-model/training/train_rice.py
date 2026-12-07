import json
import os
import math

import numpy as np
import tensorflow as tf
from datasets import load_from_disk
from tensorflow import keras
from tensorflow.keras import layers


# ============================================================
# AYVAM AI — Rice Disease Model
# Model: MobileNetV2 + Transfer Learning
# ============================================================

DATASET_PATH = r".\datasets\rice_leaf_disease_split"
MODEL_PATH = r".\models\rice_mobilenetv2.keras"
CLASS_NAMES_PATH = r".\models\rice_class_names.json"

IMAGE_SIZE = (160, 160)
BATCH_SIZE = 16
EPOCHS = 10
SEED = 42


# ------------------------------------------------------------
# 1. Load dataset
# ------------------------------------------------------------

print("\nLoading Rice dataset...")

dataset = load_from_disk(DATASET_PATH)

train_data = dataset["train"]
validation_data = dataset["test"]

class_names = train_data.features["label"].names
num_classes = len(class_names)

print("Classes:", class_names)
print("Training images:", len(train_data))
print("Validation images:", len(validation_data))


# ------------------------------------------------------------
# 2. Calculate training steps
# ------------------------------------------------------------

TRAIN_STEPS = math.ceil(len(train_data) / BATCH_SIZE)
VALIDATION_STEPS = math.ceil(len(validation_data) / BATCH_SIZE)

print("Training steps per epoch:", TRAIN_STEPS)
print("Validation steps:", VALIDATION_STEPS)


# ------------------------------------------------------------
# 3. Convert Hugging Face images into TensorFlow datasets
# ------------------------------------------------------------

def image_generator(data):
    for example in data:
        image = example["image"]

        # Ensure RGB
        if image.mode != "RGB":
            image = image.convert("RGB")

        # Resize
        image = image.resize(IMAGE_SIZE)

        # Convert to NumPy
        image = np.asarray(image, dtype=np.float32)

        label = np.int32(example["label"])

        yield image, label


output_signature = (
    tf.TensorSpec(
        shape=(IMAGE_SIZE[0], IMAGE_SIZE[1], 3),
        dtype=tf.float32,
    ),
    tf.TensorSpec(
        shape=(),
        dtype=tf.int32,
    ),
)


train_dataset = tf.data.Dataset.from_generator(
    lambda: image_generator(train_data),
    output_signature=output_signature,
)

validation_dataset = tf.data.Dataset.from_generator(
    lambda: image_generator(validation_data),
    output_signature=output_signature,
)


# ------------------------------------------------------------
# 4. Prepare datasets
# ------------------------------------------------------------

train_dataset = (
    train_dataset
    .shuffle(
        buffer_size=min(len(train_data), 1000),
        seed=SEED,
        reshuffle_each_iteration=True,
    )
    .batch(BATCH_SIZE)
    .repeat()
    .prefetch(tf.data.AUTOTUNE)
)

validation_dataset = (
    validation_dataset
    .batch(BATCH_SIZE)
    .repeat()
    .prefetch(tf.data.AUTOTUNE)
)


# ------------------------------------------------------------
# 5. Build MobileNetV2
# ------------------------------------------------------------

print("\nBuilding MobileNetV2...")

data_augmentation = keras.Sequential(
    [
        layers.RandomFlip("horizontal"),
        layers.RandomRotation(0.08),
        layers.RandomZoom(0.10),
    ],
    name="data_augmentation",
)


base_model = keras.applications.MobileNetV2(
    input_shape=(IMAGE_SIZE[0], IMAGE_SIZE[1], 3),
    include_top=False,
    weights="imagenet",
)

# Freeze pretrained layers for the first training phase
base_model.trainable = False


inputs = keras.Input(
    shape=(IMAGE_SIZE[0], IMAGE_SIZE[1], 3),
)

x = data_augmentation(inputs)

x = keras.applications.mobilenet_v2.preprocess_input(x)

x = base_model(
    x,
    training=False,
)

x = layers.GlobalAveragePooling2D()(x)

x = layers.Dropout(0.25)(x)

outputs = layers.Dense(
    num_classes,
    activation="softmax",
    name="rice_disease_prediction",
)(x)


model = keras.Model(
    inputs,
    outputs,
    name="AYVAM_Rice_MobileNetV2",
)


# ------------------------------------------------------------
# 6. Compile
# ------------------------------------------------------------

model.compile(
    optimizer=keras.optimizers.Adam(
        learning_rate=0.001
    ),
    loss=keras.losses.SparseCategoricalCrossentropy(),
    metrics=[
        keras.metrics.SparseCategoricalAccuracy(
            name="accuracy"
        )
    ],
)


model.summary()


# ------------------------------------------------------------
# 7. Callbacks
# ------------------------------------------------------------

os.makedirs(
    os.path.dirname(MODEL_PATH),
    exist_ok=True,
)


callbacks = [
    keras.callbacks.ModelCheckpoint(
        MODEL_PATH,
        monitor="val_accuracy",
        save_best_only=True,
        verbose=1,
    ),

    keras.callbacks.EarlyStopping(
        monitor="val_accuracy",
        patience=3,
        restore_best_weights=True,
        verbose=1,
    ),

    keras.callbacks.ReduceLROnPlateau(
        monitor="val_loss",
        factor=0.5,
        patience=2,
        min_lr=1e-6,
        verbose=1,
    ),
]


# ------------------------------------------------------------
# 8. Train
# ------------------------------------------------------------

print("\n========================================")
print("Starting Rice disease model training")
print("========================================\n")

history = model.fit(
    train_dataset,
    validation_data=validation_dataset,
    epochs=EPOCHS,
    steps_per_epoch=TRAIN_STEPS,
    validation_steps=VALIDATION_STEPS,
    callbacks=callbacks,
)


# ------------------------------------------------------------
# 9. Save class names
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
# 10. Final evaluation
# ------------------------------------------------------------

print("\nEvaluating best model...")

best_model = keras.models.load_model(
    MODEL_PATH
)

results = best_model.evaluate(
    validation_dataset,
    steps=VALIDATION_STEPS,
    verbose=1,
)


# ------------------------------------------------------------
# 11. Results
# ------------------------------------------------------------

print("\n========================================")
print("Training complete")
print("========================================")

print("Validation loss:", results[0])
print("Validation accuracy:", results[1])

print("\nModel saved to:")
print(MODEL_PATH)

print("\nClass names saved to:")
print(CLASS_NAMES_PATH)

print("\nClasses:")

for index, name in enumerate(class_names):
    print(index, "->", name)