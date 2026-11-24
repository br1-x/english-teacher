"""Predicted overall IELTS band from recent Reading, Listening, Writing and Speaking evidence.

Only band-bearing results count: imported Reading tests, mock and full Listening tests,
AI-estimated Writing and Speaking bands. Each result weighs by how much of a real exam it
is and fades with age, so the estimate follows the learner's current form. The response is
honest about thin evidence: a missing skill is reported, never guessed.
"""
from __future__ import annotations

import datetime as dt
import math
import re
from collections import defaultdict
from dataclasses import dataclass
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models import ReadingBankAttempt, SpeakingAttempt, TestAnswer, TestResult, User, WritingSubmission
from services import reading_bank
from services.engagement import _local_day, week_start
from services.study_clock import study_day

SKILLS = ('reading', 'listening', 'writing', 'speaking')
SKILL_LABELS = {'reading': 'Reading', 'listening': 'Listening', 'writing': 'Writing', 'speaking': 'Speaking'}
SKILL_PATHS = {'reading': '/practise/reading-tests', 'listening': '/listening', 'writing': '/writing',
               'speaking': '/practise/speaking'}
WINDOW_DAYS = 120
HALF_LIFE_DAYS = 45
RECENT_PER_SKILL = 8
TREND_WEEKS = 12
MIN_AREA_QUESTIONS = 4

AREA_LABELS = {
    'tfng': 'True / False / Not Given', 'ynng': 'Yes / No / Not Given', 'headings': 'Matching headings',
    'matching': 'Matching information', 'multiple_choice': 'Multiple choice', 'completion': 'Gap fill',
    'band_tr': 'Task Response', 'band_cc': 'Coherence and Cohesion', 'band_lr': 'Lexical Resource',
    'band_gra': 'Grammatical Range', 'band_fluency': 'Fluency and Coherence', 'band_lexical': 'Lexical Resource',
    'band_grammar': 'Grammatical Range', 'band_pronunciation': 'Pronunciation',
}
AREA_ADVICE = {
    'tfng': 'Har bir gapdagi kalit soʼzni matndan toping: zid boʼlsa FALSE, umuman aytilmagan boʼlsa NOT GIVEN.',
    'ynng': 'Muallifning fikrini qidiring: u rozi boʼlsa YES, qarshi boʼlsa NO, fikr bildirmagan boʼlsa NOT GIVEN.',
    'headings': 'Avval har paragrafning asosiy gʼoyasini bitta qisqa gapda yozing, keyin sarlavhalarni solishtiring.',
    'matching': 'Maʼlumotni paragrafma-paragraf qidiring va sinonimlarga eʼtibor bering — soʼz aynan takrorlanmaydi.',
    'multiple_choice': 'Variantlarni oʼqishdan oldin savolni matnda toping, keyin har bir variantni dalil bilan tekshiring.',
    'completion': 'Boʼsh joydan oldingi va keyingi soʼzlarga qarang: qaysi soʼz turkumi kerakligini avval aniqlang.',
    'band_tr': 'Savolning har bir qismiga javob bering va fikringizni aniq misol bilan asoslang.',
    'band_cc': 'Har paragrafda bitta asosiy gʼoya boʼlsin; bogʼlovchilarni xilma-xil, lekin oʼrinli ishlating.',
    'band_lr': 'Mavzuga oid aniq soʼz birikmalarini (collocations) oʼrganing va takrorlarni sinonim bilan almashtiring.',
    'band_gra': 'Murakkab gaplarni (which, although, if) koʼproq ishlating va har yozuvdan keyin xatolarni tekshiring.',
    'band_fluency': 'Javobni 2–3 gapga choʼzing: fikr + sabab + misol. Toʼxtab qolsangiz “Well, let me think…” deng.',
    'band_lexical': 'Oddiy soʼzlar oʼrniga aniqroq soʼz va iboralarni tanlang; mavzular boʼyicha soʼz banki tuzing.',
    'band_grammar': 'Oʼtgan va kelasi zamonlarni aralashtirib gapiring, murakkab gaplarni sinab koʼring.',
    'band_pronunciation': 'Soya usulida (shadowing) qisqa audiolarni takrorlang va urgʼuga eʼtibor bering.',
}
SKILL_ADVICE = {
    'reading': 'Haftada kamida 2 ta Reading testini bajaring va xatolarning izohini oʼqing.',
    'listening': 'Har kuni bitta Listening boʼlimini tinglang, keyin transkript bilan solishtiring.',
    'writing': 'Haftada bitta Task 2 yozing va AI izohidagi eng past mezonni tuzating.',
    'speaking': 'Har kuni 2–3 ta Speaking savoliga javob yozib oling va namunaviy javob bilan solishtiring.',
}
MISSING_ADVICE = {
    'reading': 'Reading hali baholanmagan — bitta Reading testini bajaring.',
    'listening': 'Listening hali baholanmagan — toʼliq Listening testini bajaring.',
    'writing': 'Writing hali baholanmagan — bitta Task 2 esse yozing.',
    'speaking': 'Speaking hali baholanmagan — bir nechta savolga ovozli javob bering.',
}
LISTENING_KINDS = {'multiple_choice': 'multiple_choice', 'fill_blank': 'completion', 'short_answer': 'completion',
                   'true_false': 'tfng', 'true_false_not_given': 'tfng', 'matching_headings': 'matching',
                   'drag_drop': 'matching'}


@dataclass(frozen=True)
class Evidence:
    skill: str
    day: dt.date
    band: float
    weight: float


def ielts_round(value: float) -> float:
    """Official overall rounding: .25 goes up to .5 and .75 up to the next whole band."""
    return math.floor(value * 2 + 0.5) / 2


def _valid(band: Any) -> bool:
    return isinstance(band, (int, float)) and math.isfinite(band) and 0 <= band <= 9


_INPUT = re.compile(r'<input\b[^>]*>')


def question_types(test: dict[str, Any]) -> dict[str, str]:
    """Question number -> IELTS question type, inferred from the answer key and the question HTML."""
    html = ''.join(part['passage_html'] + part['questions_html'] for part in test['parts'])
    selects = set(re.findall(r'<select\b[^>]*name="q(\d+)"', html))
    radios = set()
    for tag in _INPUT.findall(html):
        name = re.search(r'name="q(\d+)"', tag)
        if name and 'type="radio"' in tag:
            radios.add(name.group(1))
    grouped = {number for group in reading_bank.groups(test) for number in group}
    types: dict[str, str] = {}
    for number, expected in test['answers'].items():
        value = str(expected).strip()
        if number in grouped:
            types[number] = 'multiple_choice'
        elif value.upper() in {'TRUE', 'FALSE', 'NOT GIVEN'}:
            types[number] = 'tfng'
        elif value.upper() in {'YES', 'NO'}:
            types[number] = 'ynng'
        elif number in selects:
            types[number] = 'headings' if re.fullmatch(r'[ivxl]+', value.lower()) else 'matching'
        elif number in radios:
            types[number] = 'multiple_choice'
        else:
            types[number] = 'completion'
    return types


class Collected:
    """Every band-bearing result in the window plus per-area tallies for the advice."""

    def __init__(self) -> None:
        self.evidence: list[Evidence] = []
        # skill -> area -> [correct, total] (objective skills) or list of criterion bands.
        self.questions: dict[str, dict[str, list[int]]] = defaultdict(lambda: defaultdict(lambda: [0, 0]))
        self.criteria: dict[str, dict[str, list[float]]] = defaultdict(lambda: defaultdict(list))

    def tally(self, skill: str, area: str, correct: bool) -> None:
        cell = self.questions[skill][area]
        cell[0] += int(correct)
        cell[1] += 1


async def collect(session: AsyncSession, user_id: int, today: dt.date) -> Collected:
    since = dt.datetime.combine(today - dt.timedelta(days=WINDOW_DAYS + TREND_WEEKS * 7), dt.time())
    area_since = today - dt.timedelta(days=WINDOW_DAYS)
    out = Collected()

    for row in await session.scalars(select(ReadingBankAttempt).where(
            ReadingBankAttempt.user_id == user_id, ReadingBankAttempt.created_at >= since,
            ReadingBankAttempt.total > 0)):
        # Same rule as the XP award: a third of the questions answered makes it a real attempt.
        if not _valid(row.band) or len(row.answers or {}) * 3 < row.total:
            continue
        day = _local_day(row.created_at)
        out.evidence.append(Evidence('reading', day, float(row.band), 1.0 if row.total >= 30 else 0.5))
        test = reading_bank.get_test(row.test_id)
        if test is None or day < area_since:
            continue
        types = question_types(test)
        for number, result in reading_bank.grade(test, row.answers or {})['results'].items():
            out.tally('reading', types.get(number, 'completion'), result['correct'])

    tests = (await session.execute(select(
        TestResult.id, TestResult.skill, TestResult.band_estimate, TestResult.counts_for_band,
        TestResult.total_questions, TestResult.created_at,
    ).where(TestResult.user_id == user_id, TestResult.skill.in_(('reading', 'listening')),
            TestResult.is_completed.is_(True), TestResult.created_at >= since,
            TestResult.band_estimate.is_not(None)))).all()
    recent_tests: dict[int, str] = {}
    for test_id, skill, band, official, total, created in tests:
        # A short listening quiz is weak evidence; short AI reading quizzes are not IELTS format at all.
        if not _valid(band) or not (official or (skill == 'listening' and (total or 0) >= 10)):
            continue
        day = _local_day(created)
        out.evidence.append(Evidence(skill, day, float(band), 1.0 if official else 0.5))
        if day >= area_since:
            recent_tests[test_id] = skill
    if recent_tests:
        for test_id, kind, correct in await session.execute(select(
                TestAnswer.test_result_id, TestAnswer.kind, TestAnswer.is_correct)
                .where(TestAnswer.test_result_id.in_(recent_tests))):
            out.tally(recent_tests[test_id], LISTENING_KINDS.get(kind, 'completion'), bool(correct))

    for row in await session.scalars(select(WritingSubmission).where(
            WritingSubmission.user_id == user_id, WritingSubmission.created_at >= since)):
        if not _valid(row.band_estimate):
            continue
        day = _local_day(row.created_at)
        # Task 2 counts twice as much as Task 1 in the real Writing band.
        out.evidence.append(Evidence('writing', day, float(row.band_estimate), 1.0 if row.task_type == 'task2' else 0.5))
        if day >= area_since:
            for column in ('band_tr', 'band_cc', 'band_lr', 'band_gra'):
                if _valid(getattr(row, column)):
                    out.criteria['writing'][column].append(float(getattr(row, column)))

    for row in await session.scalars(select(SpeakingAttempt).where(
            SpeakingAttempt.user_id == user_id, SpeakingAttempt.created_at >= since)):
        if not _valid(row.overall_band):
            continue
        day = _local_day(row.created_at)
        # One recorded answer is a small slice of a 12-minute interview.
        out.evidence.append(Evidence('speaking', day, float(row.overall_band), 0.35))
        if day >= area_since:
            for column in ('band_fluency', 'band_lexical', 'band_grammar', 'band_pronunciation'):
                if _valid(getattr(row, column)):
                    out.criteria['speaking'][column].append(float(getattr(row, column)))
    return out


def skill_estimates(evidence: list[Evidence], as_of: dt.date) -> dict[str, dict[str, Any]]:
    """Recency-weighted band per skill from the latest results up to `as_of`."""
    estimates: dict[str, dict[str, Any]] = {}
    for skill in SKILLS:
        rows = sorted((e for e in evidence if e.skill == skill and as_of - dt.timedelta(days=WINDOW_DAYS) <= e.day <= as_of),
                      key=lambda e: e.day)[-RECENT_PER_SKILL:]
        if not rows:
            continue
        weights = [e.weight * 0.5 ** ((as_of - e.day).days / HALF_LIFE_DAYS) for e in rows]
        value = sum(w * e.band for w, e in zip(weights, rows)) / sum(weights)
        estimates[skill] = {'value': value, 'band': ielts_round(value), 'results': len(rows),
                            'evidence': round(sum(e.weight for e in rows), 2), 'last_date': rows[-1].day.isoformat()}
    return estimates


def overall(estimates: dict[str, dict[str, Any]]) -> tuple[float | None, str]:
    if not estimates:
        return None, 'none'
    value = ielts_round(sum(item['value'] for item in estimates.values()) / len(estimates))
    strong = [item for item in estimates.values() if item['evidence'] >= 2]
    if len(estimates) == len(SKILLS) and len(strong) == len(SKILLS):
        return value, 'high'
    if len(estimates) >= 3 and sum(item['evidence'] for item in estimates.values()) >= 4:
        return value, 'medium'
    return value, 'low'


def _areas(collected: Collected, skill: str) -> list[dict[str, Any]]:
    if skill in collected.criteria:
        rows = [{'key': key, 'label': AREA_LABELS[key], 'score': round(sum(values) / len(values), 1), 'unit': 'band',
                 'count': len(values)} for key, values in collected.criteria[skill].items() if values]
        return sorted(rows, key=lambda row: row['score'])
    rows = [{'key': key, 'label': AREA_LABELS[key], 'score': round(correct / total * 100), 'unit': 'percent',
             'count': total} for key, (correct, total) in collected.questions.get(skill, {}).items()
            if total >= MIN_AREA_QUESTIONS]
    return sorted(rows, key=lambda row: row['score'])


def weakest(collected: Collected, estimates: dict[str, dict[str, Any]]) -> dict[str, Any] | None:
    if not estimates:
        return None
    skill = min(estimates, key=lambda key: (estimates[key]['value'], estimates[key]['evidence']))
    areas = _areas(collected, skill)
    area = areas[0] if areas else None
    return {'skill': skill, 'label': SKILL_LABELS[skill], 'band': estimates[skill]['band'], 'area': area,
            'title': f"{SKILL_LABELS[skill]}: {area['label']}" if area else SKILL_LABELS[skill],
            'advice': AREA_ADVICE[area['key']] if area else SKILL_ADVICE[skill], 'path': SKILL_PATHS[skill]}


def trend(evidence: list[Evidence], today: dt.date) -> list[dict[str, Any]]:
    """Overall estimate at the end of each of the last weeks (the current week up to today)."""
    current = week_start(today)
    points = []
    for offset in range(TREND_WEEKS - 1, -1, -1):
        start = current - dt.timedelta(weeks=offset)
        as_of = min(today, start + dt.timedelta(days=6))
        estimates = skill_estimates(evidence, as_of)
        band, _ = overall(estimates)
        points.append({'week_start': start.isoformat(), 'band': band, 'skills': len(estimates),
                       'results': sum(1 for e in evidence if start <= e.day <= as_of)})
    return points


async def band_prediction(session: AsyncSession, user: User, today: dt.date | None = None) -> dict[str, Any]:
    today = today or study_day()
    collected = await collect(session, user.id, today)
    estimates = skill_estimates(collected.evidence, today)
    band, confidence = overall(estimates)
    margin = 0.5 if confidence in ('high', 'medium') else 1.0
    missing = [skill for skill in SKILLS if skill not in estimates]
    return {
        'band': band,
        'confidence': confidence,
        'range': [max(0.0, band - margin), min(9.0, band + margin)] if band is not None else None,
        'target_band': user.target_band,
        'skills': [{'skill': skill, 'label': SKILL_LABELS[skill], 'path': SKILL_PATHS[skill],
                    **({key: estimates[skill][key] for key in ('band', 'results', 'last_date')} if skill in estimates
                       else {'band': None, 'results': 0, 'last_date': None}),
                    'areas': _areas(collected, skill)} for skill in SKILLS],
        'missing': [{'skill': skill, 'label': SKILL_LABELS[skill], 'advice': MISSING_ADVICE[skill],
                     'path': SKILL_PATHS[skill]} for skill in missing],
        'weakest': weakest(collected, estimates),
        'trend': trend(collected.evidence, today),
    }
