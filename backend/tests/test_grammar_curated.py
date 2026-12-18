"""Hand-written grammar lessons: loader validation, startup seeding and protection from AI overwrites."""
import asyncio
import json
import logging

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from models import Base, GrammarSharedLesson
from services import grammar_curated, grammar_drills, grammar_pregenerate
from services.ai_exercises import CURATED_TEACHING_VERSION, SERVABLE_TEACHING_VERSIONS, TEACHING_VERSION

TOPIC = 'a1-parts-of-speech'


def curated_lesson():
    return {
        'title': 'So‘z turkumlari: noun, verb, adjective, adverb',
        'material': ('Ingliz tilida har bir so‘z turkumning o‘z vazifasi bor. Ot (noun) kishi, joy yoki narsani '
                     'bildiradi, fe’l (verb) harakatni, sifat (adjective) otni tavsiflaydi, ravish (adverb) esa '
                     'harakat qanday bajarilganini ko‘rsatadi.'),
        'examples': ['She reads books every day. — U har kuni kitob o‘qiydi.',
                     'The cat is very small. — Mushuk juda kichik.',
                     'He runs quickly. — U tez yuguradi.'],
        'teaching': {
            'objective_uz': 'Gapdagi so‘zlarning turkumini aniqlash',
            'formula': 'Subject + verb + object',
            'usage_uz': 'Gapdagi so‘zning vazifasini bilish uchun turkumni aniqlaymiz.',
            'explanation_uz': (
                'Har bir so‘z gapda ma’lum turkumga kiradi va o‘z vazifasini bajaradi. Ot kishi yoki narsaning nomi, '
                'masalan, book va teacher.\n\n'
                'Fe’l harakat yoki holatni bildiradi, masalan, read va run. Sifat va ravish esa so‘zlarni tavsiflaydi. '
                'O‘zbek tilidan farqi shundaki, ingliz tilida so‘z tartibi turkumni ko‘p hollarda belgilaydi.\n\n'
                'Ko‘pincha so‘z oxiriga qarab turkumni taxmin qilish mumkin, lekin istisnolar ham bor.'),
            'forms': [{'label_uz': 'Ot', 'pattern': 'the + noun', 'example': 'the book'},
                      {'label_uz': 'Fe’l', 'pattern': 'subject + verb', 'example': 'I read'},
                      {'label_uz': 'Sifat', 'pattern': 'be + adjective', 'example': 'It is big'}],
            'usage_cases_uz': ['Gap tarkibini tahlil qilganda', 'Lug‘at yozganda turkumni belgilashda',
                               'Gap tuzishda so‘z o‘rnini tanlashda'],
            'signal_words': ['noun', 'verb'],
            'examples': [
                {'en': 'The dog runs fast.', 'uz': 'It tez yuguradi.', 'note_uz': 'dog — ot, runs — fe’l, fast — ravish'},
                {'en': 'She is happy.', 'uz': 'U xursand.', 'note_uz': 'happy — sifat'},
                {'en': 'They play football.', 'uz': 'Ular futbol o‘ynashadi.', 'note_uz': 'play — fe’l'},
                {'en': 'My car is red.', 'uz': 'Mening mashinam qizil.', 'note_uz': 'car — ot, red — sifat'},
                {'en': 'He works hard.', 'uz': 'U qattiq mehnat qiladi.', 'note_uz': 'hard — ravish'},
                {'en': 'The book is old.', 'uz': 'Kitob eski.', 'note_uz': 'book — ot, old — sifat'},
            ],
            'mistakes': [
                {'wrong': 'He is good runner.', 'right': 'He is a good runner.', 'why_uz': 'Ot oldidan artikl kerak.'},
                {'wrong': 'She speaks very good.', 'right': 'She speaks very well.', 'why_uz': 'Fe’lni ravish tavsiflaydi.'},
                {'wrong': 'I have a information.', 'right': 'I have some information.', 'why_uz': 'Information sanalmaydi.'},
            ],
            'compare': {'topic': 'Sifat va ravish',
                        'explanation_uz': 'Sifat otni, ravish fe’lni tavsiflaydi.',
                        'examples': [{'en': 'a quick reply', 'uz': 'tez javob'},
                                     {'en': 'reply quickly', 'uz': 'tez javob berish'}]},
            'ielts_tip_uz': '',
            'discovery': {
                'context_uz': 'Do‘stingiz sizga ikki xil gap yozib yuborgan. Farqini kuzating.',
                'examples': [{'en': 'She is careful.', 'uz': 'U ehtiyotkor.'},
                             {'en': 'She works carefully.', 'uz': 'U ehtiyotkorlik bilan ishlaydi.'}],
                'question': {'prompt': 'Qaysi so‘z "careful" va "carefully" farqini ko‘rsatadi?',
                             'options': ['Ot va fe’l', 'Sifat va ravish', 'Olmosh va ravish'],
                             'answer': 'Sifat va ravish', 'explanation_uz': 'careful otni, carefully fe’lni tavsiflaydi.'},
            },
            'guided': [
                {'prompt': 'The girl is ___.', 'options': ['happy', 'happily', 'happiness', 'happen'],
                 'answer': 'happy', 'explanation_uz': 'Be fe’lidan keyin sifat keladi.',
                 'hint_uz': 'be fe’lidan keyin qaysi turkum keladi?'},
                {'prompt': 'He speaks ___.', 'options': ['clear', 'clearly', 'clearness', 'clean'],
                 'answer': 'clearly', 'explanation_uz': 'Fe’lni ravish tavsiflaydi.',
                 'hint_uz': 'fe’lni qanday tavsiflaymiz?'},
            ],
            'production': {'prompt_uz': 'Ingliz tilida bitta o‘z gapingizni yozing.',
                           'context_uz': 'Bugun nima qilganingiz haqida gapiring.', 'starter': ''},
        },
        'questions': [
            {'prompt': 'The sun is very ___.', 'options': ['hot', 'hotly', 'heat', 'heats'], 'answer': 'hot',
             'level': 'A1', 'explanation_uz': 'Very dan keyin sifat keladi.'},
            {'prompt': 'My sister ___ English every day.', 'options': ['speaks', 'speak', 'speaker', 'speaking'],
             'answer': 'speaks', 'level': 'A1', 'explanation_uz': 'Fe’l shaklini tanlang.'},
            {'prompt': 'This is a ___ box.', 'options': ['wooden', 'wood', 'woodenly', 'woods'], 'answer': 'wooden',
             'level': 'A1', 'explanation_uz': 'Ot oldidagi so‘z sifat bo‘ladi.'},
            {'prompt': 'They walked ___ to school.', 'options': ['slowly', 'slow', 'slowness', 'slows'],
             'answer': 'slowly', 'level': 'A1', 'explanation_uz': 'Fe’lni tavsiflaydigan ravish.'},
            {'prompt': 'The ___ is on the table.', 'options': ['pencil', 'pencilly', 'penciled', 'pencils too'],
             'answer': 'pencil', 'level': 'A1', 'explanation_uz': 'Ot gapning ega bo‘lib keladi.'},
        ],
        'drills': [
            dict(kind='choose', prompt_uz='Qaysi gap toʼgʼri?', options=['She is a doctor.', 'She are a doctor.'],
                 answer='She is a doctor.', explanation_uz='She bilan is ishlatiladi.'),
            dict(kind='choose', prompt_uz='Qaysi gap toʼgʼri?', options=['They am happy.', 'They are happy.', 'They is happy.'],
                 answer='They are happy.', explanation_uz='They bilan are ishlatiladi.'),
            dict(kind='order', translation_uz='Men talabaman.', answer='I am a student', distractors=['is'],
                 explanation_uz='I bilan am.'),
            dict(kind='order', translation_uz='Biz uyda emasmiz.', answer="We aren't at home.", distractors=["isn't", 'am'],
                 explanation_uz='We bilan are not.'),
            dict(kind='gap', sentence='My brother ___ tall.', hint='(be)', answer='is', explanation_uz='Birlik: is.'),
            dict(kind='gap', sentence='You ___ not late.', hint='(be)', answer='are', explanation_uz='You bilan are.'),
        ],
    }


def write_json(directory, name, data):
    directory.mkdir(parents=True, exist_ok=True)
    (directory / name).write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')


def with_database(callback):
    async def run():
        engine = create_async_engine('sqlite+aiosqlite:///:memory:')
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        factory = async_sessionmaker(engine, expire_on_commit=False)
        try:
            await callback(factory)
        finally:
            await engine.dispose()
    asyncio.run(run())


def test_loader_builds_stored_payload_from_fixture(tmp_path):
    write_json(tmp_path, f'{TOPIC}.json', curated_lesson())
    payloads = grammar_curated.load_curated(tmp_path)
    payload = payloads[TOPIC]
    assert payload['teaching_version'] == CURATED_TEACHING_VERSION
    assert payload['difficulty'] == 'A1' and payload['skill'] == 'grammar'
    assert len(payload['examples']) == 3
    assert [q['id'] for q in payload['questions']] == [1, 2, 3, 4, 5]
    assert all(q['kind'] == 'multiple_choice' and q['level'] == 'A1' for q in payload['questions'])
    assert [g['id'] for g in payload['teaching']['guided']] == [1, 2]
    assert payload['teaching']['discovery']['question']['id'] == 1
    assert grammar_drills.has_drills(payload)
    assert len(payload['teaching']['drills']) == 6
    # Answer keys stay server-side: the browser-facing drill view has none.
    for drill in grammar_drills.public_drills(payload['teaching']['drills']):
        assert 'answer' not in drill and 'explanation_uz' not in drill


def test_invalid_and_unknown_files_are_skipped_with_a_log(tmp_path, caplog):
    write_json(tmp_path, f'{TOPIC}.json', curated_lesson())
    broken = curated_lesson()
    broken['questions'] = broken['questions'][:4]
    write_json(tmp_path, 'a1-verbs.json', broken)
    write_json(tmp_path, 'zz-not-in-syllabus.json', curated_lesson())
    (tmp_path / 'a2-broken.json').write_text('{not json', encoding='utf-8')
    with caplog.at_level(logging.WARNING, logger='selfeng.grammar_curated'):
        payloads = grammar_curated.load_curated(tmp_path)
    assert list(payloads) == [TOPIC]
    messages = ' '.join(record.getMessage() for record in caplog.records)
    assert 'a1-verbs' in messages and 'zz-not-in-syllabus' in messages and 'a2-broken' in messages


def test_missing_directory_loads_nothing(tmp_path):
    assert grammar_curated.load_curated(tmp_path / 'absent') == {}

    async def scenario(factory):
        assert await grammar_curated.seed_curated(factory, tmp_path / 'absent') == 0
    with_database(scenario)


def test_seeding_twice_is_idempotent(tmp_path):
    write_json(tmp_path, f'{TOPIC}.json', curated_lesson())

    async def scenario(factory):
        assert await grammar_curated.seed_curated(factory, tmp_path) == 1
        assert await grammar_curated.seed_curated(factory, tmp_path) == 0
        async with factory() as session:
            assert await session.scalar(select(func.count(GrammarSharedLesson.topic_id))) == 1
            row = await session.get(GrammarSharedLesson, TOPIC)
            assert row.payload == grammar_curated.load_curated(tmp_path)[TOPIC]
    with_database(scenario)


def test_seed_replaces_ai_lesson_and_ai_pregeneration_then_leaves_it_alone(tmp_path):
    write_json(tmp_path, f'{TOPIC}.json', curated_lesson())
    ai_payload = {'title': 'AI', 'teaching_version': TEACHING_VERSION, 'questions': []}

    async def scenario(factory):
        async with factory() as session:
            session.add(GrammarSharedLesson(topic_id=TOPIC, payload=ai_payload))
            await session.commit()
        assert await grammar_curated.seed_curated(factory, tmp_path) == 1
        assert await grammar_pregenerate._save(factory, TOPIC, dict(ai_payload, title='Newer AI')) is False
        async with factory() as session:
            row = await session.get(GrammarSharedLesson, TOPIC)
            assert row.payload['teaching_version'] == CURATED_TEACHING_VERSION
            assert row.payload['title'].startswith('So‘z turkumlari')
    with_database(scenario)


def test_curated_version_is_servable_and_not_regenerated():
    assert CURATED_TEACHING_VERSION == TEACHING_VERSION + 1
    assert CURATED_TEACHING_VERSION in SERVABLE_TEACHING_VERSIONS
    curated = grammar_curated.build_payload(TOPIC, curated_lesson())
    assert TOPIC not in [t['id'] for t in grammar_pregenerate.plan({TOPIC: grammar_pregenerate.lesson_version(curated)})]
    assert TOPIC not in [t['id'] for t in grammar_pregenerate.plan_drills({TOPIC: curated})]
