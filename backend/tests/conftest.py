"""
Testlar uchun umumiy sozlash.

Testlar `backend/` papkasidagi modullarni to'g'ridan-to'g'ri import qiladi
(`crud`, `prompts`, `models` ...). Pytest standart holatda test fayli
turgan papkani (`tests/`) sys.path'ga qo'shadi, `backend/`ni emas —
shuning uchun qo'lda qo'shamiz.
"""

from __future__ import annotations

import sys
from pathlib import Path

# backend/tests/conftest.py -> backend/
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))
