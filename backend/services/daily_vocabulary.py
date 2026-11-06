"""Automatic daily lessons, persisted independently of browser storage."""
from __future__ import annotations

import asyncio
import datetime as dt
from services.study_clock import study_day

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models import DailyVocabulary, User, Vocabulary, StudyPlanDay
from services.goal_plan import vocabulary_target
from services.ollama_client import ollama, OllamaError
from services.vocabulary import build_vocabulary_prompt, parse_vocabulary
from services.vocabulary_images import remember_query
from services import wisdom
from services.vocabulary_levels import starter_items

GOAL = 20
# Deterministic starter lesson also works when the model is unavailable.
STARTER = [
    ('apple', 'olma', '/ˈæpəl/', 'An apple is on the table.'),
    ('table', 'stol', '/ˈteɪbəl/', 'The table is next to the window.'),
    ('window', 'deraza', '/ˈwɪndəʊ/', 'Please open the window.'),
    ('book', 'kitob', '/bʊk/', 'I read a book every evening.'),
    ('water', 'suv', '/ˈwɔːtə/', 'I drink water after a walk.'),
    ('bread', 'non', '/bred/', 'We buy fresh bread every morning.'),
    ('garden', 'bog‘', '/ˈɡɑːdən/', 'There are flowers in the garden.'),
    ('school', 'maktab', '/skuːl/', 'The children walk to school.'),
    ('friend', 'do‘st', '/frend/', 'My friend lives near the park.'),
    ('family', 'oila', '/ˈfæməli/', 'My family eats dinner together.'),
    ('morning', 'ertalab', '/ˈmɔːnɪŋ/', 'I exercise in the morning.'),
    ('travel', 'sayohat qilmoq', '/ˈtrævəl/', 'I want to travel by train.'),
    ('learn', 'o‘rganmoq', '/lɜːn/', 'I learn a new word every day.'),
    ('healthy', 'sog‘lom', '/ˈhelθi/', 'A healthy breakfast gives me energy.'),
    ('weather', 'ob-havo', '/ˈweðə/', 'The weather is warm today.'),
    ('journey', 'safar', '/ˈdʒɜːni/', 'Our journey begins at the station.'),
    ('city', 'shahar', '/ˈsɪti/', 'This city has a beautiful park.'),
    ('work', 'ishlamoq', '/wɜːk/', 'I work in a small office.'),
    ('help', 'yordam bermoq', '/help/', 'I help my sister with her homework.'),
    ('happy', 'xursand', '/ˈhæpi/', 'I am happy to see my friend.'),
    ('orange', 'apelsin', '/ˈɒrɪndʒ/', 'I eat an orange after lunch.'),
    ('banana', 'banan', '/bəˈnɑːnə/', 'There is a banana in my bag.'),
    ('chair', 'stul', '/tʃeə/', 'Please sit on this chair.'),
    ('house', 'uy', '/haʊs/', 'Our house has a small garden.'),
    ('phone', 'telefon', '/fəʊn/', 'My phone is on the desk.'),
    ('tree', 'daraxt', '/triː/', 'A bird is sitting in the tree.'),
    ('dog', 'it', '/dɒɡ/', 'The dog is running in the park.'),
    ('cat', 'mushuk', '/kæt/', 'The cat is sleeping on a chair.'),
    ('road', 'yo‘l', '/rəʊd/', 'This road goes to the city.'),
    ('flower', 'gul', '/ˈflaʊə/', 'This flower is yellow.'),
]


def lesson_day() -> dt.date:
    return study_day()


# Single application process: serialize simultaneous lesson creation/completion.
# Database uniqueness remains the final guard across workers.
_locks: dict[int, asyncio.Lock] = {}


def user_lock(user_id: int) -> asyncio.Lock:
    return _locks.setdefault(user_id, asyncio.Lock())


async def assignments(session: AsyncSession, user_id: int, day: dt.date):
    return list((await session.execute(
        select(DailyVocabulary, Vocabulary).join(Vocabulary, Vocabulary.id == DailyVocabulary.card_id)
        .where(DailyVocabulary.user_id == user_id, DailyVocabulary.day == day)
        .order_by(DailyVocabulary.id)
    )).all())


class DailyVocabularyUnavailable(RuntimeError):
    """A complete requested batch could not be prepared."""


async def daily_plan(session: AsyncSession, user: User) -> tuple[int, str]:
    """Use the saved plan's quota; profile settings are the fallback."""
    plan_day = await session.scalar(select(StudyPlanDay).where(StudyPlanDay.user_id == user.id, StudyPlanDay.is_completed.is_(False)).order_by(StudyPlanDay.day_number).limit(1))
    tasks = (plan_day.tasks or {}) if plan_day else {}
    quota = tasks.get('vocabulary_daily_goal')
    goal = quota if isinstance(quota, int) and not isinstance(quota, bool) and quota > 0 else vocabulary_target(user)
    return goal, str(tasks.get('vocabulary_topic') or 'Daily English')


async def prepare_daily(session: AsyncSession, user: User, day: dt.date, *, target: int | None = None,
                        new_only: bool = False, replacement: DailyVocabulary | None = None):
    planned_goal, topic = await daily_plan(session, user)
    goal = target if target is not None else planned_goal
    rows = await assignments(session, user.id, day)
    selected = {row.card_id for row, _ in rows}
    if replacement is not None:
        goal = len(rows)
        rows = [(row, card) for row, card in rows if row.id != replacement.id]
    if len(rows) >= goal:
        return rows
    bank = list((await session.scalars(select(Vocabulary).where(Vocabulary.user_id == user.id))).all())
    # Unknown or lower-level legacy words stay in the bank/review, not new lessons.
    eligible = sorted((c for c in bank if c.id not in selected and c.level == user.level and c.status != 'skipped' and c.example_en and c.translation_uz
                       and (c.times_seen == 0 or (not new_only and c.due_at <= day))),
                      key=lambda c: (c.times_seen != 0, c.due_at, c.id))
    chosen = eligible[:goal - len(rows)]
    missing = goal - len(rows) - len(chosen)
    if missing:
        known = {c.word for c in bank}
        previous_lesson = await session.scalar(select(DailyVocabulary.id).where(
            DailyVocabulary.user_id == user.id, DailyVocabulary.day < day
        ).limit(1))
        starters = starter_items(user.level, STARTER)
        elementary = {word for word, *_ in STARTER} if user.level in ('B1', 'B2', 'C1') else set()

        async def add_items(items):
            nonlocal missing
            for item in items:
                word = item['word'].strip().lower()
                if word in known or word in elementary:
                    continue
                context_fields = {key: item[key] for key in ('translation_uz', 'example_en', 'definition_en')
                                  if item.get(key)}
                item = wisdom.enrich(item, await wisdom.lookup(word))
                if user.level != 'A1':
                    # Dictionary defaults can describe an easier/different sense.
                    # Keep the teaching context; still use dictionary pronunciation.
                    item.update(context_fields)
                card = Vocabulary(user_id=user.id, word=word, translation_uz=item['translation_uz'],
                                  example_en=item['example_en'], phonetic=item.get('phonetic', '')[:120],
                                  definition_en=item.get('definition_en'), source='daily', topic=topic[:60], due_at=day)
                card.level = user.level
                session.add(card)
                await session.flush()
                remember_query(word, item.get('image_query', word))
                chosen.append(card)
                known.add(word)
                missing -= 1
                if not missing:
                    break

        # Keep the existing first lesson usable without a model.
        if previous_lesson is None and (not rows or replacement is not None):
            await add_items(starters)
        # More words can be generated repeatedly, including on the first day.
        for _ in range((missing + 29) // 30 + 2 if missing else 0):
            batch_count = min(missing, 30)
            system, prompt = build_vocabulary_prompt(
                f'Daily practical English. Topic: {topic}. Use short complete example sentences. Avoid these words: '
                + ', '.join(sorted(known))[-12000:], 'vocabulary', user.level, count=batch_count)
            try:
                raw = await ollama.chat([{'role': 'system', 'content': system}, {'role': 'user', 'content': prompt}],
                                        temperature=0.5, num_predict=max(2200, batch_count * 300))
                await add_items(parse_vocabulary(raw or '', limit=batch_count))
            except OllamaError:
                break
            if not missing:
                break
        if missing:
            await add_items(starters)
        # If generation fails, keep the daily goal usable with existing words.
        if missing and not new_only:
            used = selected | {c.id for c in chosen}
            chosen += sorted((c for c in bank if c.id not in used and c.level == user.level and c.status != 'skipped' and c.example_en and c.translation_uz),
                             key=lambda c: (c.due_at, c.id))[:missing]
    if len(rows) + len(chosen) < goal:
        raise DailyVocabularyUnavailable('Darajangizga mos so‘zlar to‘liq tayyorlanmadi. Qayta urinib ko‘ring.')
    if replacement is not None:
        old_card = next(card for card in bank if card.id == replacement.card_id)
        old_card.status = 'skipped'
        replacement.replaced_card_ids = [*(replacement.replaced_card_ids or []), old_card.id]
        replacement.card_id = chosen[0].id
    else:
        for card in chosen:
            session.add(DailyVocabulary(user_id=user.id, day=day, card_id=card.id, completed=False))
    await session.commit()
    return await assignments(session, user.id, day)
