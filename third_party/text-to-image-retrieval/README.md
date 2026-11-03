# Text-to-Image Retrieval attribution

Source: https://github.com/hz01/Text-to-Image-Retrieval
Reviewed commit: `998224ec50708132dbbbb3fca6bad348ed2da628`
Author: Hazem Zein. License: MIT (see the adjacent LICENSE).

`backend/services/semantic_images.py` adapts the project's retrieval approach:
CLIP text/image embeddings, L2 normalization and cosine similarity. SelfENG
uses CPU ONNX inference and caches image vectors on disk. Image candidates come
from Yandex Images or a learner's local `data/vocabulary_dataset/` directory.
The English meaning helps disambiguate vocabulary words.

Model: https://huggingface.co/Xenova/clip-vit-base-patch32 (MIT).
CLIP attribution is preserved in `../clip/LICENSE`.
