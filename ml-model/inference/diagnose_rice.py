import numpy as np
from datasets import load_from_disk
from tensorflow import keras


DATASET_PATH = r".\datasets\rice_leaf_disease_split"
MODEL_PATH = r".\models\rice_mobilenetv2.keras"

IMAGE_SIZE = (160, 160)


print("Loading validation dataset...")

dataset = load_from_disk(DATASET_PATH)
data = dataset["test"]

class_names = data.features["label"].names

print("Loading model...")

model = keras.models.load_model(
    MODEL_PATH
)

print("Model loaded.\n")


seen = set()

for index in range(len(data)):

    actual_label = int(data[index]["label"])

    if actual_label in seen:
        continue

    seen.add(actual_label)

    image = data[index]["image"].convert("RGB")

    original_size = image.size

    image = image.resize(IMAGE_SIZE)

    image_array = np.asarray(
        image,
        dtype=np.float32,
    )

    image_array = np.expand_dims(
        image_array,
        axis=0,
    )

    image_array = keras.applications.mobilenet_v2.preprocess_input(
        image_array
    )

    predictions = model.predict(
        image_array,
        verbose=0,
    )[0]

    predicted_index = int(
        np.argmax(predictions)
    )

    actual_class = class_names[actual_label]
    predicted_class = class_names[predicted_index]
    confidence = float(
        predictions[predicted_index] * 100
    )

    print("========================================")
    print("Sample index:", index)
    print("Original size:", original_size)
    print("Actual class:", actual_class)
    print("Predicted class:", predicted_class)
    print("Confidence: {:.2f}%".format(confidence))

    print("\nAll probabilities:")

    for class_index, class_name in enumerate(class_names):
        print(
            "{}: {:.2f}%".format(
                class_name,
                predictions[class_index] * 100,
            )
        )

    print()

    if len(seen) == len(class_names):
        break


print("========================================")
print("Diagnostic complete.")
print("========================================")