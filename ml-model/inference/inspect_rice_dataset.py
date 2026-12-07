from datasets import load_from_disk
from collections import Counter


# ------------------------------------------------------------
# Configuration
# ------------------------------------------------------------

DATASET_PATH = r".\datasets\rice_leaf_disease_split"

SAMPLE_INDICES = [
    0,
    1,
    2,
    3,
    4,
    5,
    10,
    20,
    50,
    100,
]


# ------------------------------------------------------------
# Load dataset
# ------------------------------------------------------------

print("Loading Rice dataset...")

dataset = load_from_disk(
    DATASET_PATH
)

train_data = dataset["train"]

class_names = (
    train_data
    .features["label"]
    .names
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


# ------------------------------------------------------------
# Inspect samples
# ------------------------------------------------------------

print()
print("========================================")
print("Training Dataset Sample Inspection")
print("========================================")


for index in SAMPLE_INDICES:

    example = train_data[index]

    image = example["image"]

    label = int(
        example["label"]
    )

    class_name = class_names[
        label
    ]

    print()
    print("----------------------------------------")
    print("Index:", index)
    print("Label:", label)
    print("Class:", class_name)
    print("Image mode:", image.mode)
    print("Image size:", image.size)


# ------------------------------------------------------------
# Label distribution
# ------------------------------------------------------------

print()
print("========================================")
print("Training Label Distribution")
print("========================================")

counts = Counter(
    train_data["label"]
)

for index, name in enumerate(
    class_names
):

    print(
        name,
        "->",
        counts[index]
    )


print()
print("Inspection complete.")