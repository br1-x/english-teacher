import asyncio
import json

import pytest
from fastapi import HTTPException
from sqlalchemy import func, select

from models import GrammarPracticeLog, Mistake, User, XpEvent
from routers import grammar_stories as router
from services import grammar_stories as gs
from test_daily_vocabulary import database_scenario


def raw_story(**changes):
    story = {
        'title_uz': 'Bozorda', 'setting_uz': 'Selfi va Aziz Chorsu bozorida meva olishyapti.',
        'lines': [
            {'speaker': 'Aziz', 'text_en': 'Selfi, where are you?', 'text_uz': 'Selfi, qayerdasan?'},
            {'speaker': 'Selfi', 'text_en': 'I am here, next to the apples.', 'text_uz': 'Men shu yerdaman, olmalar yonida.'},
            {'speaker': 'Aziz', 'text_en': 'Are they fresh?', 'text_uz': 'Ular yangimi?'},
            {'speaker': 'Selfi', 'text_en': 'Yes, they are very fresh.', 'text_uz': 'Ha, ular juda yangi.'},
            {'speaker': 'Aziz', 'text_en': 'My mother? She is at home.', 'text_uz': 'Onam-mi? U uyda.'},
            {'speaker': 'Selfi', 'text_en': 'She is happy with apples.', 'text_uz': 'U olmadan xursand.'},
        ],
        'questions': [
            {'after_line': 1, 'prompt_uz': 'Selfi qanday javob beradi?', 'options': ['I am here.', 'I is here.'],
             'answer': 'I am here.', 'explanation_uz': 'I bilan doim am ishlatiladi.'},
            {'after_line': 3, 'prompt_uz': 'Qaysi gap toʼgʼri?', 'options': ['They are fresh.', 'They is fresh.'],
             'answer': 'They are fresh.', 'explanation_uz': 'They bilan are keladi.'},
            {'after_line': 4, 'prompt_uz': 'Onasi haqida qaysi gap toʼgʼri?', 'options': ['She is at home.', 'She are at home.', 'She am at home.'],
             'answer': 'She is at home.', 'explanation_uz': 'She bilan is ishlatiladi.'},
        ],
    }
    story.update(changes)
    return story


def test_valid_story_is_kept_and_public_view_hides_keys():
    story = gs.validate_story(raw_story())
    assert [line['id'] for line in story['lines']] == [1, 2, 3, 4, 5, 6]
    public = json.dumps(gs.public_story(story), ensure_ascii=False)
    assert 'explanation_uz' not in public and '"answer"' not in public
    assert gs.grade(story['questions'][0], 'I am here.')['correct']
    assert not gs.grade(story['questions'][0], 'I is here.')['correct']
    assert gs.as_drill(story['questions'][2])['kind'] == 'choose'


@pytest.mark.parametrize('changes, reason', [
    (dict(lines=raw_story()['lines'][:4]), 'lines'),
    (dict(lines=[{**line, 'speaker': 'Aziz' if line['speaker'] == 'Selfi' else line['speaker']} for line in raw_story()['lines']]), 'Selfi'),
    (dict(questions=raw_story()['questions'][:2]), 'questions'),
    (dict(questions=[{**raw_story()['questions'][0], 'answer': 'I are here.'}, *raw_story()['questions'][1:]]), 'answer'),
    (dict(questions=list(reversed(raw_story()['questions']))), 'after_line'),
    (dict(questions=[{**raw_story()['questions'][0], 'after_line': 9}, *raw_story()['questions'][1:]]), 'after_line'),
    # A question asks about the line that follows it, never one the learner can already read.
    (dict(questions=[{**raw_story()['questions'][0], 'after_line': 2}, *raw_story()['questions'][1:]]), 'must be what line'),
])

def test_invalid_stories_are_rejected_with_a_reason(changes, reason):
    with pytest.raises(ValueError, match=reason):
        gs.validate_story(raw_story(**changes))


def test_story_flow_is_cached_idempotent_and_records_mistakes(monkeypatch):
    calls = []

    async def generate(title, level, teaching):
        calls.append(title)
        return gs.validate_story(raw_story())

    monkeypatch.setattr(gs, 'generate_story', generate)

    async def scenario(session, user):
        opened = await router.open_story('a1-be', user, session)
        assert opened['story']['title_uz'] == 'Bozorda' and opened['answers'] == {} and not opened['done']
        assert 'answer' not in json.dumps(opened['story']['questions'])
        assert (await router.open_story('a1-be', user, session))['attempt_id'] == opened['attempt_id']

        other = User(name='Second learner')
        session.add(other)
        await session.commit()
        await router.open_story('a1-be', other, session)
        assert calls == ['To be: am, is, are']  # one generation, shared by both learners

        aid = opened['attempt_id']
        with pytest.raises(HTTPException) as exc:  # only the owner answers
            await router.answer_story('a1-be', router.StoryAnswer(attempt_id=aid, question_id=1, answer='I am here.'), other, session)
        assert exc.value.status_code == 404
        with pytest.raises(HTTPException) as exc:
            await router.answer_story('a1-be', router.StoryAnswer(attempt_id=aid, question_id=1, answer='I be here.'), user, session)
        assert exc.value.status_code == 422

        wrong = await router.answer_story('a1-be', router.StoryAnswer(attempt_id=aid, question_id=1, answer='I is here.'), user, session)
        assert not wrong['correct'] and wrong['answer'] == 'I am here.'
        # The first answer counts; the mistake goes to the review notebook once.
        again = await router.answer_story('a1-be', router.StoryAnswer(attempt_id=aid, question_id=1, answer='I am here.'), user, session)
        assert not again['correct']
        assert await session.scalar(select(func.count(Mistake.id)).where(Mistake.user_id == user.id)) == 1

        await router.answer_story('a1-be', router.StoryAnswer(attempt_id=aid, question_id=2, answer='They are fresh.'), user, session)
        last = await router.answer_story('a1-be', router.StoryAnswer(attempt_id=aid, question_id=3, answer='She is at home.'), user, session)
        assert last['done'] and last['xp'] == gs.STORY_XP and last['correct_count'] == 2
        # A finished story is logged once as practice of its topic (weekly summary, crowns, crack repair).
        log = (await session.execute(select(GrammarPracticeLog).where(GrammarPracticeLog.user_id == user.id))).scalars().all()
        assert [(row.source, row.topic_id, row.correct, row.total) for row in log] == [('story', 'a1-be', 2, 3)]
        assert last['mastery']['topic_id'] == 'a1-be'
        await router.answer_story('a1-be', router.StoryAnswer(attempt_id=aid, question_id=3, answer='She is at home.'), user, session)
        assert await session.scalar(select(func.sum(XpEvent.amount)).where(
            XpEvent.user_id == user.id, XpEvent.source == 'grammar_story')) == gs.STORY_XP

        with pytest.raises(HTTPException) as exc:
            await router.open_story('no-such-topic', user, session)
        assert exc.value.status_code == 404

    asyncio.run(database_scenario(scenario))


def test_generation_failure_is_a_friendly_503(monkeypatch):
    async def generate(title, level, teaching):
        raise ValueError('bad json')

    monkeypatch.setattr(gs, 'generate_story', generate)

    async def scenario(session, user):
        with pytest.raises(HTTPException) as exc:
            await router.open_story('a1-be', user, session)
        assert exc.value.status_code == 503

    asyncio.run(database_scenario(scenario))


def test_uzbek_text_gets_the_app_apostrophe():
    story = gs.validate_story(raw_story(title_uz="Do'stlar bilan", setting_uz='Bu ‘yaxshi’ kun, o‘qishdan keyin koʻchada.'))
    assert story['title_uz'] == 'Doʼstlar bilan'
    assert story['setting_uz'] == 'Bu ‘yaxshi’ kun, oʼqishdan keyin koʼchada.'


def test_story_reports_reach_the_quality_review_and_regenerate_separately(monkeypatch):
    from models import DrillReport
    from services import drill_quality as dq

    stories = [gs.validate_story(raw_story()),
               gs.validate_story(raw_story(title_uz='Yangi hikoya'))]

    async def generate(title, level, teaching):
        return stories.pop(0)

    monkeypatch.setattr(gs, 'generate_story', generate)

    async def scenario(session, user):
        opened = await router.open_story('a1-be', user, session)
        aid = opened['attempt_id']
        report = router.StoryReport(attempt_id=aid, target='line', item_id=2, reason='translation', comment='tarjima xato')
        assert await router.report_story('a1-be', report, user, session) == {'ok': True}
        await router.report_story('a1-be', report.model_copy(update={'reason': 'meaningless'}), user, session)
        await router.report_story('a1-be', router.StoryReport(attempt_id=aid, target='question', item_id=1,
                                                              reason='answer'), user, session)
        with pytest.raises(HTTPException) as exc:
            await router.report_story('a1-be', router.StoryReport(attempt_id=aid, target='line', item_id=12,
                                                                  reason='other'), user, session)
        assert exc.value.status_code == 404
        # A drill report of the same topic must survive the story regeneration.
        session.add(DrillReport(user_id=user.id, topic_id='a1-be', drill_key='ch:x', reason='answer', drill={'id': 1}))
        await session.commit()

        groups = await dq.open_reports(session)
        story_groups = [g for g in groups if g['source'] == 'story']
        assert len(story_groups) == 2 and all(g['in_cache'] for g in story_groups)
        line = next(g for g in story_groups if g['drill']['kind'] == 'story_line')
        assert line['drill']['text_en'] == 'I am here, next to the apples.' and line['reasons'] == {'meaningless': 1}

        result = await dq.regenerate_story(session, 'a1-be')
        assert result['resolved'] == 2
        remaining = await dq.open_reports(session)
        assert [g['drill_key'] for g in remaining] == ['ch:x']
        # The learner keeps the story they started; new readers get the new one.
        assert (await router.open_story('a1-be', user, session))['story']['title_uz'] == 'Bozorda'

    asyncio.run(database_scenario(scenario))
