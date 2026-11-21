"""O‘quvchi tanlagan darajada AI diagnostikasi, kalit serverda saqlanadi."""
import uuid

from fastapi import HTTPException
from sqlalchemy import select

from crud import check_answer
from models import LearningAttempt
from services.ai_exercises import LEVELS, generate_exercise, public_questions
from services import test_pool, tts
from services.content.generate import save_listening_audio

TITLES = {'grammar': 'Grammatika', 'reading': 'O‘qish', 'listening': 'Tinglash'}


CALIBRATION_VERSION = 3
GRAMMAR_DISTRIBUTION = {
    'A1': [('A1', 14), ('A2', 2), ('B1', 2), ('B2', 1), ('C1', 1)],
    'A2': [('A1', 2), ('A2', 12), ('B1', 3), ('B2', 2), ('C1', 1)],
    'B1': [('A1', 2), ('A2', 2), ('B1', 12), ('B2', 2), ('C1', 2)],
    'B2': [('A1', 2), ('A2', 2), ('B1', 2), ('B2', 12), ('C1', 2)],
    'C1': [('A1', 2), ('A2', 2), ('B1', 2), ('B2', 2), ('C1', 12)],
}


def question_level_schedule(level, skill, count):
    """Asosiy savollar tanlangan darajada, kamroq savollar esa yuqoriroq darajalarda."""
    if skill == 'grammar':
        return [value for value, number in GRAMMAR_DISTRIBUTION[level] for _ in range(number)]
    if skill == 'reading':
        tail = {'A1': ['B1', 'B2'], 'A2': ['B1', 'B2'], 'B1': ['B2', 'C1'],
                'B2': ['C1'], 'C1': ['B2']}[level]
    else:
        tail = {'A1': ['A2', 'C1'], 'A2': ['B1', 'C1'], 'B1': ['B2', 'C1'],
                'B2': ['C1'], 'C1': ['B2']}[level]
        if count == 10 and level in ('A1', 'A2'):
            tail = [tail[0], 'B2', 'C1']
    return [level] * (count - len(tail)) + tail


def measured_level(stats, selected):
    """Tanlangan daraja chegaralamaydi; kamida ikki savollik dalil va quyi tayanchlar tekshiriladi."""
    observed = [value for value in LEVELS if stats.get(value, {}).get('total', 0) >= 2]
    if not observed:
        return selected
    result = 'A1'
    for value in observed:
        sample = stats[value]
        accuracy = sample['correct'] / sample['total']
        threshold = 1.0 if sample['total'] < 4 else .75
        supported = all(stats[lower]['correct'] / stats[lower]['total'] >= .65
                        for lower in observed if LEVELS.index(lower) < LEVELS.index(value))
        if accuracy >= threshold and supported:
            result = value
    return result


def _sections(listening_count):
    return [('grammar', 20, 'Balanced placement grammar test'),
            ('reading', 5, 'An original short reading assessment'),
            ('listening', listening_count, 'An original listening assessment')]


async def generate_sections(level, listening_count, exercises, on_section=None):
    """Yetishmagan bo‘limlarni yaratadi; har tayyor bo‘limdan keyin `on_section` chaqiriladi."""
    for skill, count, topic in _sections(listening_count):
        if any(e['skill'] == skill for e in exercises):
            continue
        exercise = await generate_exercise(skill, level, count, topic, question_levels=question_level_schedule(level, skill, count))
        offset = sum(len(e['questions']) for e in exercises)
        for question in exercise['questions']:
            offset += 1
            question['id'] = offset
            if question.get('level') not in LEVELS:
                raise HTTPException(502, 'Savol darajasi ko‘rsatilmagan. Testni qayta yarating.')
        exercises = [*exercises, exercise]
        if on_section:
            await on_section(exercises)
    return exercises


async def generate_audio(level, exercises):
    script = next(e['material'] for e in exercises if e['skill'] == 'listening')
    try:
        audio, _, _ = await tts.synthesize(script, lang='en', rate='-15%' if level in ('A1', 'A2') else '+0%')
    except tts.TTSError as exc:
        raise HTTPException(503, 'Listening audiosi yaratilmay qoldi. Qayta urining — tayyor test saqlangan.') from exc
    return f'/api/content/listening/audio/{save_listening_audio(audio)}'


def pool_payload(payload):
    return {key: payload[key] for key in ('exercises', 'audio_url', 'listening_count', 'calibration_version')}


async def generate_pool_payload(level, listening_count):
    """Umumiy pool uchun to‘liq test: uchala bo‘lim va bir marta yaratilgan audio."""
    exercises = await generate_sections(level, listening_count, [])
    return {'exercises': exercises, 'audio_url': await generate_audio(level, exercises),
            'listening_count': listening_count, 'calibration_version': CALIBRATION_VERSION}


async def prepare(session, user, level: str, listening_count: int, refresh: bool = False):
    attempt = None
    if not refresh:
        candidates = (await session.scalars(select(LearningAttempt).where(
            LearningAttempt.user_id == user.id, LearningAttempt.kind == 'placement',
            LearningAttempt.level == level, LearningAttempt.result.is_(None)
        ).order_by(LearningAttempt.created_at.desc()).limit(10))).all()
        attempt = next((a for a in candidates if a.payload['listening_count'] == listening_count and a.payload.get('calibration_version') == CALIBRATION_VERSION), None)
    key = test_pool.placement_key(listening_count)
    if attempt is None:
        # Avval umumiy pooldan: o‘quvchi hali olmagan variant, AI chaqirilmaydi.
        item = await test_pool.pick(session, user.id, test_pool.PLACEMENT, level, key, CALIBRATION_VERSION, 'placement')
        payload = test_pool.private_copy(item) if item else {
            'exercises': [], 'listening_count': listening_count, 'calibration_version': CALIBRATION_VERSION}
        attempt = LearningAttempt(id=uuid.uuid4().hex, user_id=user.id, kind='placement', level=level, payload=payload)
        session.add(attempt)
        await session.commit()
    if attempt.payload.get('pool_id'):
        return attempt

    # Pool bo‘sh: jonli yaratish. Provayder token limitini birdan uch so‘rov bilan to‘ldirmaymiz.
    # Har tayyor bo‘lim yoziladi: uzilishdan keyin faqat yetishmagani yaratiladi.
    async def save(exercises):
        attempt.payload = {**attempt.payload, 'exercises': exercises}
        await session.commit()
    await generate_sections(level, listening_count, attempt.payload['exercises'], save)
    if not attempt.payload.get('audio_url'):
        attempt.payload = {**attempt.payload, 'audio_url': await generate_audio(level, attempt.payload['exercises'])}
        await session.commit()
    # Keyingi o‘quvchilar shu testni AI siz oladi.
    item = await test_pool.store(session, test_pool.PLACEMENT, level, key, CALIBRATION_VERSION, pool_payload(attempt.payload))
    if item:
        attempt.payload = {**attempt.payload, 'pool_id': item.id}
        await session.commit()
    return attempt


def public_test(attempt):
    exercises = attempt.payload['exercises']
    sections = [dict(skill=e['skill'], title_uz=TITLES[e['skill']],
                     intro_uz=f"Asosiy daraja {attempt.level} · {len(e['questions'])} ta aralash darajali savol. " +
                     ('Avval audioni tinglang, keyin javob bering.' if e['skill'] == 'listening' else 'Har bir savolga javob bering.'),
                     questions=public_questions(e['questions'])) for e in exercises]
    return dict(attempt_id=attempt.id, level=attempt.level, calibration_version=CALIBRATION_VERSION, sections=sections,
                reading_passage=next(e['material'] for e in exercises if e['skill'] == 'reading'),
                listening_audio_url=attempt.payload['audio_url'],
                total_questions=sum(len(e['questions']) for e in exercises), estimated_minutes=30,
                instructions_uz='AI tuzgan boshlang‘ich diagnostika. Daraja tanlovi natija emas — barcha bo‘limlarni topshiring.')


def grade(attempt, answers):
    if attempt.payload.get('calibration_version') != CALIBRATION_VERSION:
        raise HTTPException(409, 'Diagnostika yangilandi. Aralash darajali testni qayta oling.')
    sections, all_stats = [], {}
    bands = {'A1': 2.0, 'A2': 3.5, 'B1': 5.0, 'B2': 6.0, 'C1': 7.0}
    for exercise in attempt.payload['exercises']:
        questions = exercise['questions']
        stats, correct = {}, 0
        if any(not isinstance(answers.get(str(q['id'])), str)
               or not answers[str(q['id'])].strip() for q in questions):
            raise HTTPException(422, 'Diagnostikadagi barcha savollarga javob bering.')
        for question in questions:
            question_level = question['level']
            passed = check_answer(question['kind'], answers.get(str(question['id'])), question['answer'])
            correct += passed
            for collection in (stats, all_stats):
                group = collection.setdefault(question_level, {'correct': 0, 'total': 0})
                group['total'] += 1
                group['correct'] += passed
        percent = round(correct / len(questions) * 100, 1)
        section_level = measured_level(stats, attempt.level)
        band = min(8, bands[section_level] + (.5 if percent >= 85 else 0))
        sections.append(dict(skill=exercise['skill'], title_uz=TITLES[exercise['skill']], correct=correct,
                             total=len(questions), percent=percent, band=band, weak=percent < 75,
                             level=section_level, level_evidence=stats))
    percent = round(sum(section['percent'] for section in sections) / len(sections), 1)
    level = measured_level(all_stats, attempt.level)
    return dict(sections=sections, correct=sum(s['correct'] for s in sections),
                total=sum(s['total'] for s in sections), percent=percent, level=level,
                overall_band=min(8, bands[level] + (.5 if percent >= 85 else 0)),
                weak_skills=[s['skill'] for s in sections if s['weak']], level_evidence=all_stats)
