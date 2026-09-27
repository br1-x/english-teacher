"""
Umumiy FastAPI dependency'lari.

Bu yerdagi `get_current_user` butun ilova bo'ylab ishlatiladi: hozircha
bitta o'quvchi (.env dagi STUDENT_NAME), lekin autentifikatsiya qo'shilsa
faqat shu funksiya o'zgaradi — qolgan kod tegmaydi.
"""

from __future__ import annotations

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from crud import get_or_create_user
from database import get_session
from models import User


async def get_current_user(
    session: AsyncSession = Depends(get_session),
) -> User:
    """
    Joriy o'quvchini qaytaradi (bo'lmasa — yaratadi).

    Birinchi so'rovda foydalanuvchi + 10 kunlik reja + ko'nikma
    statistikasi avtomatik yaratiladi.
    """
    return await get_or_create_user(session, settings.student_name)
