import argparse
import json
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[1]
MODEL_DIR = BASE_DIR / "models"
CLASS_FILES = {
    "rice": "rice_class_names.json",
    "cotton": "cotton_class_names.json",
    "chilli": "chilli_class_names.json",
}


def load_class_names(crop):
    classes_path = MODEL_DIR / CLASS_FILES[crop]
    with classes_path.open("r", encoding="utf-8") as file:
        return json.load(file)


def main():
    parser = argparse.ArgumentParser(
        description="Create class folders for independently labeled field images."
    )
    parser.add_argument(
        "--crop",
        choices=["all", *sorted(CLASS_FILES)],
        default="all",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        required=True,
        help="New or existing directory where field images will be organized.",
    )
    args = parser.parse_args()

    crops = sorted(CLASS_FILES) if args.crop == "all" else [args.crop]
    root = args.output_dir.resolve()
    root.mkdir(parents=True, exist_ok=True)

    for crop in crops:
        crop_dir = root / crop
        crop_dir.mkdir(exist_ok=True)
        for class_name in load_class_names(crop):
            (crop_dir / class_name).mkdir(exist_ok=True)
        print(f"Prepared {crop}: {crop_dir}")

    print(
        "Place original field images in the matching class folders only after "
        "an agricultural expert confirms their labels."
    )


if __name__ == "__main__":
    main()
