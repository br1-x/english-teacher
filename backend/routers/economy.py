"""/api/economy and /api/pair — wallet, shop, hearts, daily chest and the pair streak."""
from __future__ import annotations

from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_session
from deps import get_current_user
from models import User
from services import economy, pair_streak
from services.daily_vocabulary import user_lock

router = APIRouter(prefix="/api", tags=["economy"])


class RequestId(BaseModel):
    request_id: str = Field(..., min_length=8, max_length=48, pattern=r"^[A-Za-z0-9_-]+$")


class OutfitBuy(BaseModel):
    outfit: str = Field(..., max_length=24)
    pay: Literal["xp", "coin"] = "xp"


class OutfitEquip(BaseModel):
    outfit: str | None = Field(None, max_length=24)


class PairInvite(BaseModel):
    username: str = Field(..., min_length=3, max_length=33)


class PairAnswer(BaseModel):
    accept: bool


def fail(exc: economy.EconomyError) -> HTTPException:
    return HTTPException(exc.status, str(exc))


@router.get("/economy", summary="XP hamyoni, yuraklar, muzlatishlar va kiyimlar")
async def wallet(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return await economy.summary(session, user)


@router.get("/economy/hearts", summary="Yuraklar holati")
async def hearts(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    state = await economy.hearts_state(session, user.id)
    await session.commit()
    return state


@router.post("/economy/hearts/refill", summary="Yuraklarni XP evaziga toʼldirish")
async def hearts_refill(body: RequestId, user: User = Depends(get_current_user),
                        session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    async with user_lock(user.id):
        try:
            return await economy.refill_hearts(session, user.id, body.request_id)
        except economy.EconomyError as exc:
            raise fail(exc) from exc


@router.post("/economy/freeze", summary="Seriya muzlatishini XP evaziga olish")
async def freeze_buy(body: RequestId, user: User = Depends(get_current_user),
                     session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    async with user_lock(user.id):
        try:
            return await economy.buy_freeze(session, user, body.request_id)
        except economy.EconomyError as exc:
            raise fail(exc) from exc


@router.post("/economy/outfits/buy", summary="Selfi kiyimini sotib olish")
async def outfit_buy(body: OutfitBuy, user: User = Depends(get_current_user),
                     session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    async with user_lock(user.id):
        try:
            return await economy.buy_outfit(session, user, body.outfit, body.pay)
        except economy.EconomyError as exc:
            raise fail(exc) from exc


@router.post("/economy/outfits/equip", summary="Selfi kiyimini kiyish yoki yechish")
async def outfit_equip(body: OutfitEquip, user: User = Depends(get_current_user),
                       session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    try:
        return await economy.equip_outfit(session, user, body.outfit)
    except economy.EconomyError as exc:
        raise fail(exc) from exc


@router.get("/economy/chest", summary="Kunlik sandiq holati")
async def chest(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return await economy.chest_status(session, user)


@router.post("/economy/chest/open", summary="Kunlik sandiqni ochish (kuniga bir marta)")
async def chest_open(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    async with user_lock(user.id):
        try:
            return await economy.open_chest(session, user)
        except economy.EconomyError as exc:
            raise fail(exc) from exc


@router.get("/pair", summary="Juftlik seriyasi")
async def pair(user: User = Depends(get_current_user), session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    return await pair_streak.summary(session, user)


@router.post("/pair/invite", summary="Doʼstni login orqali juftlik seriyasiga taklif qilish")
async def pair_invite(body: PairInvite, user: User = Depends(get_current_user),
                      session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    async with user_lock(user.id):
        try:
            return await pair_streak.invite(session, user, body.username)
        except economy.EconomyError as exc:
            raise fail(exc) from exc


@router.post("/pair/{pair_id}/respond", summary="Taklifni qabul qilish yoki rad etish")
async def pair_respond(pair_id: int, body: PairAnswer, user: User = Depends(get_current_user),
                       session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    async with user_lock(user.id):
        try:
            return await pair_streak.respond(session, user, pair_id, body.accept)
        except economy.EconomyError as exc:
            raise fail(exc) from exc


@router.post("/pair/{pair_id}/leave", summary="Juftlik seriyasidan chiqish")
async def pair_leave(pair_id: int, user: User = Depends(get_current_user),
                     session: AsyncSession = Depends(get_session)) -> dict[str, Any]:
    try:
        return await pair_streak.leave(session, user, pair_id)
    except economy.EconomyError as exc:
        raise fail(exc) from exc
