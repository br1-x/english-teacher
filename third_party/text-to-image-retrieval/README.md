# Text-to-Image-Retrieval manbasi

Manba: https://github.com/hz01/Text-to-Image-Retrieval
Ko‘rilgan commit: 998224ec50708132dbbbb3fca6bad348ed2da628
Muallif: Hazem Zein. Litsenziya: MIT (yonidagi LICENSE).

`backend/services/semantic_images.py` shu loyihadagi CLIP matn/rasm
embeddinglari, L2 normalizatsiya va cosine similarity bilan retrieval
usulini ilovaga moslashtiradi. Bu versiya CPU uchun ONNX modellarini va
kichik, diskda keshlanadigan NumPy vektorlarini ishlatadi. Nomzod rasmlar
Yandex Images yoki foydalanuvchining mahalliy `data/vocabulary_dataset/`
papkasidan olinadi. Rasm tanlashda so‘zning inglizcha ma’nosi ham beriladi.

Model: https://huggingface.co/Xenova/clip-vit-base-patch32 (MIT).
