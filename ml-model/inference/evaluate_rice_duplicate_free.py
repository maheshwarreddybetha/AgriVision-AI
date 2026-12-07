from datasets import load_from_disk
from tensorflow import keras
from sklearn.metrics import classification_report, confusion_matrix, accuracy_score
import hashlib
import json
import numpy as np

DATASET_PATH = r".\datasets\rice_leaf_disease_split"
MODEL_PATH = r".\models\rice_mobilenetv2_v2.keras"
CLASS_NAMES_PATH = r".\models\rice_class_names.json"
IMAGE_SIZE = (160, 160)

def image_hash(example):
    image = example["image"].convert("RGB")
    payload = f"{image.width}x{image.height}|".encode() + image.tobytes()
    return hashlib.sha256(payload).hexdigest()

print("Loading dataset...")
dataset = load_from_disk(DATASET_PATH)
train_data = dataset["train"]
test_data = dataset["test"]

with open(CLASS_NAMES_PATH, "r", encoding="utf-8") as f:
    class_names = json.load(f)

print("Hashing training images...")
train_hashes = {image_hash(example) for example in train_data}

print("Selecting test images with no exact training match...")
keep_indices = [
    i for i, example in enumerate(test_data)
    if image_hash(example) not in train_hashes
]

if not keep_indices:
    raise RuntimeError("No duplicate-free test images found.")

print("Loading V2 model...")
model = keras.models.load_model(MODEL_PATH)

images = []
true_labels = []

for i in keep_indices:
    example = test_data[i]
    image = example["image"].convert("RGB").resize(IMAGE_SIZE)
    images.append(np.asarray(image, dtype=np.float32))
    true_labels.append(int(example["label"]))

images = np.asarray(images, dtype=np.float32)
true_labels = np.asarray(true_labels, dtype=np.int32)

print("Predicting...")
probabilities = model.predict(images, batch_size=16, verbose=1)
predicted_labels = np.argmax(probabilities, axis=1)

print("\n--- DUPLICATE-FREE EVALUATION ---")
print("Original test images:", len(test_data))
print("Test images with exact training matches:", len(test_data) - len(keep_indices))
print("Test images without exact training matches:", len(keep_indices))
print(f"Accuracy: {accuracy_score(true_labels, predicted_labels) * 100:.2f}%")

print("\nPer-class report:")
print(classification_report(
    true_labels, predicted_labels,
    labels=list(range(len(class_names))),
    target_names=class_names,
    digits=4,
    zero_division=0
))

print("Confusion matrix (rows=actual, columns=predicted):")
print(confusion_matrix(
    true_labels, predicted_labels,
    labels=list(range(len(class_names)))
))
