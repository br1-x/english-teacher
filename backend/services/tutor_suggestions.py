"""Fast, account-scoped tutor prompts derived from actual learning evidence."""
from __future__ import annotations

from sqlalchemy import select

from crud import get_due_vocabulary, get_mistakes, get_skill_overview
from models import Conversation, GrammarProgress, LearningAttempt, Message
from services.grammar_course import BY_ID, TOPICS


async def suggestions(session, user, rotation: int = 0):
    level = user.level
    candidates = []

    def add(key, skill, title, reason, prompt):
        candidates.append(dict(id=key, skill=skill, title=title, reason=reason, prompt=prompt))

    attempts = (await session.scalars(select(LearningAttempt).where(
        LearningAttempt.user_id == user.id, LearningAttempt.kind == 'grammar',
        LearningAttempt.result.is_not(None)
    ).order_by(LearningAttempt.created_at.desc(), LearningAttempt.id.desc()).limit(8))).all()
    for attempt in attempts:
        missed = [q for q in (attempt.result or {}).get('details', []) if not q.get('correct')]
        if not missed:
            continue
        topic = BY_ID.get(attempt.topic_id)
        if not topic:
            continue
        item = missed[rotation % len(missed)]
        add('topic-' + topic['id'], 'grammar', topic['title'],
            f"Oxirgi sinov: {attempt.result['percent']}%. Xato ustida ishlaymiz.",
            f"Men {topic['title']} mavzusida qiynaldim. Darajam {level}. "
            f"Oldingi savol: {item['prompt'][:500]}. Men {str(item.get('given', ''))[:120]} deb javob berdim. "
            f"Baholangan javob: {str(item.get('answer', ''))[:200]}. Izoh: {str(item.get('explanation_uz', ''))[:500]}. "
            'Xatoni sodda tushuntir, boshqa vaziyatdan yangi misol ber va menga bitta yangi savol ber. '
            'Javobimni kut, to‘g‘ri javobni oldindan aytma.')

    mistakes = await get_mistakes(session, user.id, limit=12)
    for mistake in mistakes:
        add(f'mistake-{mistake.id}', 'practice', 'Shu xatoni qaytarmaylik',
            'Oxirgi testdagi javobingiz asosida.',
            f"Darajam {level}. Oldingi testda bu savolda xato qildim: {mistake.prompt[:500]}. "
            f"Mening javobim: {str(mistake.user_answer)[:120]}. "
            f"Server tekshirgan javob: {str(mistake.correct_answer)[:200]}. "
            f"Baholash izohi: {(mistake.explanation_uz or '')[:500]}. "
            'Asl matn yoki audio berilmagan bo‘lsa, uning tafsilotlarini o‘ylab topma. '
            'Avval nima uchun adashganimni tushuntir. Keyin shu ko‘nikmani tekshiradigan '
            'yangi misol va bitta savol ber, javobimni kut.')

    due = await get_due_vocabulary(session, user.id, limit=8)
    if due:
        words = due[rotation % len(due):] + due[:rotation % len(due)]
        words = ', '.join(word.word for word in words[:3])
        add('due-words', 'vocabulary', 'Esdan chiqmasidan takrorlaymiz',
            'Takrorlash vaqti kelgan so‘zlaringiz.',
            f"{level} darajamga mos qilib {words} so‘zlarini takrorlat. "
            'Ularni yangi hayotiy vaziyatda ishlat. Birinchi bo‘sh joyli gapni ber va javobimni kut.')

    skills = await get_skill_overview(session, user.id)
    for stat in skills:
        if stat['attempts'] == 0 or stat['accuracy'] >= 75:
            continue
        skill = stat['skill']
        add('skill-' + skill, skill, f'{skill.capitalize()} ustida ishlaymiz',
            f"Mashqlardagi aniqlik: {stat['accuracy']:.0f}%.",
            f"Mening {skill} natijam {stat['accuracy']:.0f}%. Darajam {level}. "
            'Shu ko‘nikma uchun qisqa strategiya va yangi kichik mashq ber. Birinchi javobimni kut.')

    records = {r.topic_id: r for r in (await session.scalars(select(GrammarProgress).where(
        GrammarProgress.user_id == user.id))).all()}
    pending = [t for t in TOPICS if t['level'] == level and
               (t['id'] not in records or not records[t['id']].completed_at)]
    for topic in pending[:6]:
        styles = ['kundalik hayot', 'sayohat', 'o‘qish va ish', 'do‘stlar bilan suhbat']
        context = styles[rotation % len(styles)]
        add('learn-' + topic['id'], 'grammar', topic['title'],
            f'{level} yo‘l xaritangizdagi hali yakunlanmagan mavzu.',
            f"{topic['title']} mavzusini {level} darajada {context} misollari bilan tushuntir. "
            'Qisqa qoida va yangi misol ber. Keyin bitta savol berib, javobimni kut.')
    add('vocabulary-new', 'vocabulary', 'So‘zdan gapga o‘tamiz', f'{level} darajangizga mos mashq.',
        f"{level} darajamga mos {['kundalik hayot', 'ta’lim', 'sayohat', 'ish'][rotation % 4]} "
        'mavzusidan 3 ta foydali birikma ber. Keyin ulardan bittasi bilan gap tuzishimni so‘ra.')
    add('reading-strategy', 'reading', 'Matnning asosiy fikrini toping', f'{level} darajada tushunish mashqi.',
        f"{level} darajada {['tabiat', 'texnologiya', 'sayohat', 'ta’lim'][rotation % 4]} haqida "
        'yangi qisqa inglizcha matn yoz. Asosiy fikrni topish uchun bitta savol ber, javobimni kut.')
    if user.goal_type == 'ielts':
        add('writing-goal', 'writing', 'Fikrni dalil bilan yozamiz', 'IELTS maqsadingiz uchun.',
            f"Darajam {level}. IELTS Writing uchun {['ta’lim', 'atrof-muhit', 'transport', 'texnologiya'][rotation % 4]} "
            'haqida yangi fikr ber va uni bitta dalil bilan rivojlantirishimni so‘ra. Javobimdan keyin tahrir qil.')

    # Avoid showing prompts already sent, including after leaving/reopening the page.
    recent = set((await session.scalars(select(Message.content).join(Conversation).where(
        Conversation.user_id == user.id, Message.role == 'user'
    ).order_by(Message.id.desc()).limit(30))).all())
    unique, seen_ids = [], set()
    for item in candidates:
        if item['id'] not in seen_ids:
            unique.append(item)
            seen_ids.add(item['id'])
    fresh = [item for item in unique if item['prompt'] not in recent] or unique
    # Keep evidence-based items first; rotation offers alternatives within each pool.
    evidence = [item for item in fresh if item['id'].startswith(('topic-', 'mistake-', 'due-', 'skill-'))]
    other = [item for item in fresh if item not in evidence]
    def rotate(items):
        if not items:
            return []
        index = rotation % len(items)
        return items[index:] + items[:index]
    ordered = rotate(evidence)[:2] + rotate(other)
    chosen, seen_skills = [], set()
    for item in ordered:
        if item['skill'] in seen_skills:
            continue
        chosen.append(item)
        seen_skills.add(item['skill'])
        if len(chosen) == 4:
            break
    return dict(level=level, suggestions=chosen)
