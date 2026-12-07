# AYVAM crop image screening models

AYVAM uses separate image classifiers for Rice, Cotton, and Chilli. These are
crop-specific screening tools, not laboratory diagnoses. Each classifier can
only choose among its listed training classes; none currently detects an
unknown crop or every possible cause of plant symptoms.

## Model scope

| Crop | Classes |
| --- | --- |
| Rice | Bacterialblight, Blast, Brownspot, Tungro |
| Cotton | Bacterial Blight, Curl Virus, Healthy Leaf, Herbicide Growth Damage, Leaf Hopper Jassids, Leaf Redding, Leaf Variegation |
| Chilli | cercospora, healthy, mites_and_trips, nutritional, powdery mildew |

Rice uses the existing `rice_mobilenetv2_v2.keras` model. Cotton and Chilli are
trained from the raw subsets only by `training/train_crop_model.py`; augmented
subsets are deliberately excluded to prevent derivative images leaking into
validation.

## Training

Use the project-local Python environment with TensorFlow and Hugging Face
Datasets installed:

```powershell
ml-model\venv\Scripts\python.exe ml-model\training\train_crop_model.py --crop cotton
ml-model\venv\Scripts\python.exe ml-model\training\train_crop_model.py --crop chilli
```

The script pins each source dataset revision, removes exact duplicate images,
creates a deterministic stratified 80/20 split, trains MobileNetV2 with
ImageNet initialization, and writes model weights, class names, and per-class
evaluation metrics. Generated model files and reports are required deployment
assets; the raw datasets and Python virtual environment are not.

For Cotton or Chilli, a fine-tuning experiment can compare an unpromoted
candidate against the current model on the same reproducible source-data split:

```powershell
ml-model\venv\Scripts\python.exe ml-model\training\experiment_finetune.py --crop chilli
```

Candidates are written under `ml-model/experiments/` and never replace the
production model by default. Adding `--promote` replaces the model only when
both source-split accuracy and macro-F1 improve, and preserves the previous
weights under `ml-model/experiments/`. This validation split is also used for
early stopping, so even an improved candidate is not independently validated
for farm use.

## Deployment checklist

Before deploying the backend:

1. Keep all six required assets in `ml-model/models/`: the Rice V2 model and
   class names, plus the Cotton and Chilli models and class names. The model
   allow-list in `ml-model/.gitignore` permits these files, but they must still
   be included in the deployment commit/artifact.
2. Install `ml-model/requirements.txt` in the backend's Python environment.
   Configure `PYTHON_PATH` to that environment's Python executable when it is
   not at the backend's default location.
3. Run
   `ml-model\venv\Scripts\python.exe ml-model\inference\validate_deployment.py`
   from the repository root to verify all model files load and their input and
   output shapes match the configured classes.
4. Run the website production build and exercise one upload for each supported
   crop against the deployed backend.
5. Before making field-performance claims, evaluate independently collected,
   expert-labeled images. Arrange them in one subfolder per exact model class
   name and run (replace the dataset path and source identifier):

   ```powershell
   ml-model\venv\Scripts\python.exe ml-model\inference\prepare_field_dataset.py `
     --crop all `
     --output-dir C:\field-data\ayvam

   ml-model\venv\Scripts\python.exe ml-model\inference\evaluate_field_validation.py `
     --crop chilli `
     --dataset-dir C:\field-data\ayvam\chilli `
     --dataset-source "Farm/site and collection date"
   ```

The checker verifies packaging and model compatibility, not field accuracy.
Cotton and Chilli metrics currently come from random held-out subsets of their
source datasets; Rice's duplicate-filtered holdout is also from its source
dataset. These are not independent farm trials. In particular, the Chilli
mites-and-thrips class has low recall. Collect independent, field-labeled
images and review per-class performance before relying on any model for
treatment decisions. Do not retrain or describe validation-set performance as
field performance.

The diagnosis screen has bundled draft UI text for all 23 app locales. The
model's original class names remain unchanged, and the backend's detailed
symptom/advice text is not translated by this catalog. Have fluent agricultural
reviewers verify localized wording and arrange reviewed translations for
disease names and detailed advice before advertising full multilingual
diagnosis support.

## Dataset sources and attribution

All three source datasets are labeled CC BY 4.0 in their Hugging Face dataset
cards. Retain the source citations and license attribution when redistributing
models trained from these data.

- Rice: [Project-AgML rice leaf disease classification India](https://huggingface.co/datasets/Project-AgML/rice_leaf_disease_classification_india),
  5,932 images, four disease classes. CC BY 4.0. Sethy et al., *Deep feature
  based rice leaf disease identification using support vector machine*,
  Computers and Electronics in Agriculture (2020).
- Cotton: [Project-AgML cotton leaf disease classification Bangladesh 2](https://huggingface.co/datasets/Project-AgML/cotton_leaf_disease_classification_bangladesh_2),
  raw subset of 2,137 images across seven classes. Bishshash et al., *A
  comprehensive cotton leaf disease dataset for enhanced detection and
  classification*, Data in Brief 57 (2024), 110913; Mendeley Data V2,
  DOI: 10.17632/b3jy2p6k8w.2.
- Chilli: [Project-AgML COLD chilli leaf disease classification](https://huggingface.co/datasets/Project-AgML/COLD_chili_leaf_disease_classification),
  raw subset of 532 images across five classes. Aishwarya and Reddy, *Dataset
  of chilli and onion plant leaf images for classification and detection*,
  Data in Brief 54 (2024), 110524; Mendeley Data V2,
  DOI: 10.17632/tf9dtfz9m6.2.

## Validation limitations

The Cotton and Chilli validation reports are based on held-out images from the
same source datasets, not independent farms or field trials. The Chilli raw
dataset is particularly small. Review each report in `reports/`, collect
independent field images, and verify per-class performance before enabling
these classifiers for production diagnosis or treatment decisions. A softmax
score is not a calibrated probability.
