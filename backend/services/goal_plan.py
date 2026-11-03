"""Muddat, o‘lchangan daraja va kunlik vaqtga mos Grammar/Vocabulary rejasi."""
from dataclasses import replace
from services.plan import build_plan
from services.grammar_course import TOPICS
from services.ai_exercises import LEVELS

VOCAB_TOPICS = {
    'A1': ['Daily life', 'Family and home', 'Food and shopping', 'School and work', 'Time and travel'],
    'A2': ['Health and habits', 'Holidays and transport', 'People and places', 'Plans and experiences'],
    'B1': ['Education', 'Environment', 'Technology', 'Culture and communication', 'Work and society'],
    'B2': ['Academic study', 'Economics', 'Sustainability', 'Science and innovation', 'Public policy'],
    'C1': ['Research and evidence', 'Global development', 'Ethics and society', 'Academic argument'],
}


def vocabulary_target(user) -> int:
    """Kunlik avvalgi 20 so‘z minimumi saqlanadi; intensiv rejada 30 ta."""
    minutes = getattr(user, 'daily_study_minutes', 60) or 60
    return 30 if minutes >= 90 and 0 < (getattr(user, 'goal_days', 0) or 0) <= 30 else 20


def build_goal_plan(days, *, level, target_level='B2', goal_type='ielts', target_band=7,
                    daily_minutes=60, weak_skills=(), completed_topics=()):
    """Kun/hafta oralig‘iga aniq mavzu, so‘z soni va vaqt taqsimoti biriktiriladi."""
    base = build_plan(days, weak_skills=list(weak_skills), daily_study_minutes=daily_minutes)
    current = LEVELS.index(level) if level in LEVELS else 0
    target = LEVELS.index(target_level) if target_level in LEVELS else 3
    if goal_type == 'ielts':
        target = 4 if target_band >= 7 else 3 if target_band >= 5.5 else 2
    target = max(current, target)
    start = max(0, current - 1) if 'grammar' in weak_skills else current
    candidates = [t for t in TOPICS if start <= LEVELS.index(t['level']) <= target and t['id'] not in completed_topics]
    per_day = max(1, min(3, int(daily_minutes * .4) // 12))
    word_goal = 30 if daily_minutes >= 90 and days <= 30 else 20
    grammar_minutes = max(5, round(daily_minutes * .4))
    vocabulary_minutes = max(5, round(daily_minutes * .35))
    other_minutes = max(0, daily_minutes - grammar_minutes - vocabulary_minutes)
    cursor = 0
    planned = []
    topics = VOCAB_TOPICS.get(level, VOCAB_TOPICS['A1'])
    for entry in base:
        chunk = candidates[cursor:cursor + per_day * entry.span_days]
        cursor += len(chunk)
        vocab_topic = topics[(entry.day_number - 1) % len(topics)]
        grammar_title = ', '.join(t['title'] for t in chunk[:3]) or 'O‘tilgan grammatika va xatolarni takrorlash'
        objectives = [
            f'Grammar · {grammar_minutes} daqiqa/kun: {grammar_title}. Har mavzuda kamida 80% oling.',
            f'Vocabulary · {vocabulary_minutes} daqiqa/kun: {vocab_topic} — {word_goal} ta so‘z; rasm, talaffuz, yozish va gap tuzish.',
            (f'IELTS Reading/Listening va xatolar tahlili · {other_minutes} daqiqa/kun.' if goal_type == 'ielts'
             else f'Kundalik inglizcha Reading/Listening va muloqot · {other_minutes} daqiqa/kun.'),
        ]
        tasks = dict(grammar_topic_ids=[t['id'] for t in chunk], grammar_topics_per_day=per_day,
                     vocabulary_topic=vocab_topic, vocabulary_daily_goal=word_goal,
                     minutes={'grammar': grammar_minutes, 'vocabulary': vocabulary_minutes, 'practice': other_minutes},
                     goal_type=goal_type, measured_level=level)
        note = f'{days} kunlik muddat, {level} daraja va kuniga {daily_minutes} daqiqaga mos. '
        note += f'Maqsad: IELTS {target_band:g}.' if goal_type == 'ielts' else f'Maqsad: {target_level} ingliz tili.'
        planned.append((replace(entry, title=grammar_title, focus_skills=['grammar', 'vocabulary', 'listening', 'reading'],
                                objectives=objectives, ai_note=note), tasks))
    return planned
