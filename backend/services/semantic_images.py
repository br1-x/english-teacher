"""CLIP bilan matn→rasm qidiruvi; manba va MIT izohi third_party/ da."""
from __future__ import annotations

import asyncio
import hashlib
import io
import logging
from pathlib import Path
import threading
import time
from urllib.request import Request, urlopen

from config import settings

logger = logging.getLogger(__name__)
FILES = ('tokenizer.json', 'text_model_quantized.onnx', 'vision_model_quantized.onnx')
BASE = 'https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/'
_ranker = None
_task = None
_error = False
_failed_at = 0.0
_sync_lock = threading.Lock()


def model_dir():
    return settings.data_dir / 'clip_models'


def image_dir():
    directory = settings.content_cache_dir / 'vocabulary_images'
    directory.mkdir(parents=True, exist_ok=True)
    return directory


def save_image(data: bytes):
    """Yuklangan rasmni tekshirib, metadatasiz JPEG shaklida saqlash."""
    from PIL import Image, ImageOps
    if len(data) > 5_000_000:
        raise ValueError('Rasm juda katta.')
    with Image.open(io.BytesIO(data)) as source:
        if source.width * source.height > 20_000_000:
            raise ValueError('Rasm o‘lchami juda katta.')
        picture = ImageOps.exif_transpose(source).convert('RGB')
        picture.thumbnail((1024, 1024))
        output = io.BytesIO()
        picture.save(output, format='JPEG', quality=88)
    normalized = output.getvalue()
    name = hashlib.sha256(normalized).hexdigest() + '.jpg'
    target = image_dir() / name
    if not target.exists():
        target.write_bytes(normalized)
    return target


class ClipRanker:
    def __init__(self):
        import onnxruntime as ort
        from tokenizers import Tokenizer
        directory = model_dir()
        directory.mkdir(parents=True, exist_ok=True)
        for name in FILES:
            path = directory / name
            if path.exists() and path.stat().st_size > 1000:
                continue
            remote = BASE + (name if name == 'tokenizer.json' else 'onnx/' + name)
            temporary = path.with_suffix('.part')
            with urlopen(Request(remote, headers={'User-Agent': 'EasyVocabulary/1.0'}), timeout=120) as response, temporary.open('wb') as output:
                expected = int(response.headers.get('Content-Length', 0))
                size = 0
                while chunk := response.read(1024 * 1024):
                    output.write(chunk); size += len(chunk)
                if expected and expected != size:
                    raise ValueError('Model to‘liq yuklanmadi.')
            temporary.replace(path)
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        self.text = ort.InferenceSession(str(directory / FILES[1]), sess_options=options, providers=['CPUExecutionProvider'])
        self.vision = ort.InferenceSession(str(directory / FILES[2]), sess_options=options, providers=['CPUExecutionProvider'])
        self.tokenizer = Tokenizer.from_file(str(directory / FILES[0]))
        self.tokenizer.enable_truncation(max_length=77)
        self.tokenizer.enable_padding(length=77, pad_id=49407, pad_token='<|endoftext|>')

    def text_embedding(self, text):
        import numpy as np
        encoded = self.tokenizer.encode(text)
        tensors = {'input_ids': np.array([encoded.ids], dtype=np.int64),
                   'attention_mask': np.array([encoded.attention_mask], dtype=np.int64)}
        output = self.text.run(None, {i.name: tensors[i.name] for i in self.text.get_inputs()})
        names = [i.name for i in self.text.get_outputs()]
        vector = output[names.index('text_embeds') if 'text_embeds' in names else 0].reshape(-1)
        return vector / max(float(np.linalg.norm(vector)), 1e-12)

    def image_embedding(self, path):
        import numpy as np
        from PIL import Image
        cache = path.with_suffix('.clip.npy')
        if cache.exists():
            return np.load(cache, allow_pickle=False)
        with Image.open(path) as image:
            image = image.convert('RGB')
            scale = 224 / min(image.size)
            image = image.resize((round(image.width * scale), round(image.height * scale)), Image.Resampling.BICUBIC)
            left, top = (image.width - 224) // 2, (image.height - 224) // 2
            pixels = np.asarray(image.crop((left, top, left + 224, top + 224)), dtype=np.float32) / 255
        pixels = (pixels - np.array([.48145466, .4578275, .40821073], dtype=np.float32)) / np.array([.26862954, .26130258, .27577711], dtype=np.float32)
        output = self.vision.run(None, {'pixel_values': np.transpose(pixels, (2, 0, 1))[None]})
        names = [i.name for i in self.vision.get_outputs()]
        vector = output[names.index('image_embeds') if 'image_embeds' in names else 0].reshape(-1)
        vector = vector / max(float(np.linalg.norm(vector)), 1e-12)
        np.save(cache, vector, allow_pickle=False)
        return vector

    def rank(self, query, candidates):
        import numpy as np
        target = self.text_embedding(query)
        negatives = [self.text_embedding(text) for text in (
            'a screenshot of a text document with printed words', 'a company logo or advertisement')]
        scored = []
        for candidate in candidates:
            try:
                vector = self.image_embedding(candidate['path'])
                similarity = float(np.dot(target, vector))
                negative = max(float(np.dot(v, vector)) for v in negatives)
                if similarity >= settings.vocabulary_image_min_similarity and similarity >= negative - .01:
                    scored.append((similarity - max(0, negative - similarity) * 2, similarity, candidate))
            except (OSError, ValueError):
                logger.warning('CLIP rasmni o‘qiy olmadi: %s', candidate['path'].name)
        if not scored:
            return {}
        _, similarity, chosen = max(scored, key=lambda item: item[0])
        return {**{k: v for k, v in chosen.items() if k != 'path'},
                'url': '/api/ai/vocabulary/image/file/' + chosen['path'].name,
                'score': round(similarity, 4), 'provider': 'CLIP semantic search', 'status': 'ready'}


def _load():
    global _ranker, _error
    with _sync_lock:
        if _ranker is None:
            _ranker = ClipRanker()
        _error = False
    return _ranker


async def _prepare():
    global _error, _failed_at
    try:
        await asyncio.to_thread(_load)
    except Exception:
        _error = True
        _failed_at = time.monotonic()
        logger.exception('CLIP modelini tayyorlashda xato')


def ready():
    global _task, _error
    if _ranker is not None:
        return True
    if _error and time.monotonic() - _failed_at < 30:
        return False
    if _task is None or _task.done():
        _error = False
        _task = asyncio.create_task(_prepare())
    return False


async def rank_images(query, candidates):
    return await asyncio.to_thread(_ranker.rank, query, candidates)


def failed():
    return _error
