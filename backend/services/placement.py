"""O‘quvchi tanlagan darajada AI diagnostikasi, kalit serverda saqlanadi."""
import uuid

from fastapi import HTTPException
from sqlalchemy import select

from crud import check_answer
from models import LearningAttempt
from services.ai_exercises import LEVELS, generate_exercise, public_questions
from services import tts
from services.content.generate import save_listening_audio

TITLES = {'grammar': 'Grammatika', 'reading': 'O‘qish', 'listening': 'Tinglash'}


async def prepare(session, user, level: str, listening_count: int, refresh: bool = False):
    attempt = None
    if not refresh:
        candidates = (await session.scalars(select(LearningAttempt).where(
            LearningAttempt.user_id == user.id, LearningAttempt.kind == 'placement',
            LearningAttempt.level == level, LearningAttempt.result.is_(None)
        ).order_by(LearningAttempt.created_at.desc()).limit(10))).all()
        attempt = next((a for a in candidates if a.payload['listening_count'] == listening_count), None)
    if attempt is None:
        attempt = LearningAttempt(id=uuid.uuid4().hex, user_id=user.id, kind='placement', level=level,
            payload={'exercises': [], 'listening_count': listening_count})
        session.add(attempt)
        await session.commit()
    # Provayder token limitini birdan uch so‘rov bilan to‘ldirmaymiz.
    # Har tayyor bo‘lim yoziladi: uzilishdan keyin faqat yetishmagani yaratiladi.
    for skill, count, topic in [('grammar', 20, 'Balanced placement grammar test'),
                               ('reading', 5, 'An original short reading assessment'),
                               ('listening', listening_count, 'An original listening assessment')]:
        exercises = attempt.payload['exercises']
        if any(e['skill'] == skill for e in exercises):
            continue
        exercise = await generate_exercise(skill, level, count, topic)
        offset = sum(len(e['questions']) for e in exercises)
        for question in exercise['questions']:
            offset += 1
            question['id'] = offset
            question['level'] = level
        attempt.payload = {**attempt.payload, 'exercises': [*exercises, exercise]}
        await session.commit()
    if not attempt.payload.get('audio_url'):
        script = next(e['material'] for e in attempt.payload['exercises'] if e['skill'] == 'listening')
        try:
            audio, _, _ = await tts.synthesize(script, lang='en', rate='-15%' if level in ('A1', 'A2') else '+0%')
        except tts.TTSError as exc:
            raise HTTPException(503, 'Listening audiosi yaratilmay qoldi. Qayta urining — tayyor test saqlangan.') from exc
        filename = save_listening_audio(audio)
        attempt.payload = {**attempt.payload, 'audio_url': f'/api/content/listening/audio/{filename}'}
        await session.commit()
    return attempt


def public_test(attempt):
    exercises = attempt.payload['exercises']
    sections = [dict(skill=e['skill'], title_uz=TITLES[e['skill']],
                     intro_uz=f"{attempt.level} daraja · {len(e['questions'])} ta savol. " +
                     ('Avval audioni tinglang, keyin javob bering.' if e['skill'] == 'listening' else 'Har bir savolga javob bering.'),
                     questions=public_questions(e['questions'])) for e in exercises]
    return dict(attempt_id=attempt.id, level=attempt.level, sections=sections,
                reading_passage=next(e['material'] for e in exercises if e['skill'] == 'reading'),
                listening_audio_url=attempt.payload['audio_url'],
                total_questions=sum(len(e['questions']) for e in exercises), estimated_minutes=30,
                instructions_uz='AI tuzgan boshlang‘ich diagnostika. Daraja tanlovi natija emas — barcha bo‘limlarni topshiring.')


def grade(attempt, answers):
    sections = []
    for exercise in attempt.payload['exercises']:
        questions = exercise['questions']
        if any(not str(answers.get(str(q['id']), '')).strip() for q in questions):
            raise HTTPException(422, 'Diagnostikadagi barcha savollarga javob bering.')
        correct = sum(check_answer(q['kind'], answers.get(str(q['id'])), q['answer']) for q in questions)
        percent = round(correct / len(questions) * 100, 1)
        base = {'A1': 2.0, 'A2': 3.5, 'B1': 5.0, 'B2': 6.0, 'C1': 7.0}[attempt.level]
        band = max(1, min(8, base + (0.5 if percent >= 85 else -1 if percent < 40 else 0)))
        sections.append(dict(skill=exercise['skill'], title_uz=TITLES[exercise['skill']], correct=correct,
                             total=len(questions), percent=percent, band=band, weak=percent < 75))
    percent = round(sum(s['percent'] for s in sections) / len(sections), 1)
    index = LEVELS.index(attempt.level)
    level = LEVELS[max(0, min(len(LEVELS) - 1, index + (1 if percent >= 85 else -1 if percent < 40 else 0)))]
    return dict(sections=sections, correct=sum(s['correct'] for s in sections),
                total=sum(s['total'] for s in sections), percent=percent,
                overall_band=round(sum(s['band'] for s in sections) / len(sections) * 2) / 2,
                level=level, weak_skills=[s['skill'] for s in sections if s['weak']])
