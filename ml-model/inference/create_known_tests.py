from pathlib import Path

from datasets import load_from_disk


DATASET_PATH = r".\datasets\rice_leaf_disease_split"
OUTPUT_DIR = Path(r".\inference\known_tests")


print("Loading validation dataset...")

dataset = load_from_disk(DATASET_PATH)
data = dataset["test"]

class_names = data.features["label"].names

OUTPUT_DIR.mkdir(exist_ok=True)

seen = set()

for index in range(len(data)):
    label = data[index]["label"]

    if label in seen:
        continue

    image = data[index]["image"].convert("RGB")

    filename = f"{class_names[label]}.jpg"
    output_path = OUTPUT_DIR / filename

    image.save(output_path)

    seen.add(label)

    print(
        f"Created: {output_path} "
        f"(actual class: {class_names[label]})"
    )

    if len(seen) == len(class_names):
        break


print("\nFinished.")
print("Classes:", class_names)