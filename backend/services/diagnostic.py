"""
Qat'iy kalibrlangan diagnostik test (Phase 3.3).

Birinchi marta kirgan o'quvchi darajasini aniqlash uchun. Test **qat'iy**
(qo'lda yozilgan, o'zgarmas) va **kalibrlangan** (ball -> band jadvali
qo'lda belgilangan).

=== Nega model yozmaydi? ===
Modeldan savol so'ralsa, har safar boshqa savollar chiqadi va natijani
oldingi urinish bilan solishtirib bo'lmaydi. Diagnostika "o'sha o'lchov"
bo'lishi kerak — shuning uchun savollar shu faylda qo'lda yozilgan.
(Repetitor suhbati va mashqlari esa modeldan olinadi — bu boshqa ish.)

=== Nega A2/B1/B2 aralash? ===
Bir xil darajadagi savollar "5/6" dan boshqa natija bermaydi — past ham,
yuqori ham o'quvchi bir xil ball olardi. Shuning uchun har bo'limda
2 ta A2, 2 ta B1 va 2 ta B2 savol bor. Ball ham shunga yarasha
VAZNLANGAN (`LEVEL_WEIGHT`): B2 savoli A2 savolidan uch barobar qimmat.

=== Javob qanday tekshiriladi? ===
Bu modul o'z tekshiruvini YOZMAYDI — `crud.check_answer` ishlatiladi
(`web/src/features/quiz/grade.ts` dagi `checkAnswer` bilan bir xil qoidalar to'plami).
Shu sababli diagnostikada `drag_drop` yo'q: u dict javob talab qiladi va
UI'ni murakkablashtiradi, diagnostika uchun esa foyda bermaydi.

Saqlash ham o'z yo'li bilan: har bir bo'lim `crud.save_test_result` ga
alohida topshiriladi. Shunda `skill_stats` haqiqiy o'lchov bilan
yangilanadi va zaif tomonlar / reja o'sha ma'lumotdan kelib chiqadi —
diagnostika uchun alohida jadval yaratilmaydi (models.py tamoyili).
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any

# Javobni tekshirishning YAGONA qoidasi (`web/src/features/quiz/grade.ts` dagi
# `checkAnswer` bilan bir xil). Diagnostika o'z tekshiruvini yozmaydi.
from crud import check_answer

# IELTS yaxlitlash qoidasi (`.25`/`.75` YUQORIGA) `services/writing.py` da
# allaqachon bor va u yerda testlar bilan qoplangan. Ikkinchi nusxa
# yozilmaydi — qoida bitta joyda turishi kerak (CLAUDE.md: takrorlangan
# mantiq vaqt o'tib ajralib ketadi).
from services.writing import _round_half_up

logger = logging.getLogger(__name__)

# Savol darajasi -> vazn. B2 savolini to'g'ri javoblash A2 savolidan
# uch barobar qimmat: shu tufayli test past va yuqori o'quvchini ajratadi.
LEVEL_WEIGHT: dict[str, int] = {"A2": 1, "B1": 2, "B2": 3}

# Kalibrlangan jadval: vaznli ball foizi -> IELTS band.
#
# Bu `crud.estimate_band` dan ATAYLAB farq qiladi. U yerdagi evristika
# "qancha to'g'ri javob berdi" ni qiyinlik bonusi bilan tuzatadi — bu
# bitta mashq uchun yetarli. Bu yerda esa savollar tarkibi qat'iy
# ma'lum, shuning uchun jadval to'g'ridan-to'g'ri o'lchovga bog'langan.
# Pastdan yuqoriga: birinchi mos kelgan qator olinadi.
BAND_TABLE: tuple[tuple[float, float], ...] = (
    (92.0, 8.0),
    (83.0, 7.5),
    (75.0, 7.0),
    (66.0, 6.5),
    (58.0, 6.0),
    (50.0, 5.5),
    (40.0, 5.0),
    (25.0, 4.5),
)
# Jadvalning eng past chegarasidan ham past natija.
FLOOR_BAND = 4.0

# Bu foizdan past bo'lgan ko'nikma "zaif" hisoblanadi.
# `crud.get_weak_areas` dagi 75% chegarasi bilan bir xil mantiq.
WEAK_BELOW_PERCENT = 75.0

# Foydalanuvchiga ko'rsatiladigan taxminiy vaqt (daqiqa). Savollar soni
# o'zgarsa, buni ham qo'lda yangilang.
ESTIMATED_MINUTES = 10


@dataclass(frozen=True)
class Question:
    """Bitta diagnostika savoli."""

    id: int
    kind: str
    prompt: str
    # `crud.check_answer` kutgan ko'rinish. `multiple_choice` va
    # `true_false_not_given` uchun — MATN (indeks emas), chunki backend
    # javobni normallashtirilgan satr sifatida solishtiradi.
    answer: Any
    options: tuple[str, ...] = ()
    level: str = "B1"
    # Xatolar jurnalida to'g'ri toifalanishi uchun (`crud.classify_error`
    # savol matnidan taxmin qiladi — bu yerda aniq ko'rsatamiz).
    error_category: str | None = None
    explanation_uz: str = ""

    @property
    def weight(self) -> int:
        return LEVEL_WEIGHT.get(self.level, 2)

    def as_payload_question(self) -> dict[str, Any]:
        """
        `crud.save_test_result` kutgan ko'rinish (javob BILAN).

        Bu lug'at faqat serverda qoladi — javoblar frontendga
        yuborilmaydi (`as_public_question` ga qarang).
        """
        return {
            "id": self.id,
            "kind": self.kind,
            "prompt": self.prompt,
            "options": list(self.options),
            "answer": self.answer,
            "explanation_uz": self.explanation_uz,
            "error_category": self.error_category,
        }

    def as_public_question(self) -> dict[str, Any]:
        """
        Frontend ko'radigan ko'rinish — `answer` va `error_category` YO'Q.

        Javobni yuborish o'quvchini aldashga yo'l ochadi (brauzer
        konsolidan to'g'ri javobni o'qib olish mumkin). Test "qat'iy"
        bo'lgani uchun kalit faqat serverda turadi.
        """
        return {
            "id": self.id,
            "kind": self.kind,
            "prompt": self.prompt,
            "options": list(self.options),
            "level": self.level,
        }


@dataclass(frozen=True)
class Section:
    """Bir ko'nikma bo'limi (o'z `skill` nomi bilan saqlanadi)."""

    skill: str
    title_uz: str
    intro_uz: str
    questions: tuple[Question, ...] = ()

    @property
    def max_weight(self) -> int:
        """Bo'limda to'plash mumkin bo'lgan eng yuqori vaznli ball."""
        return sum(q.weight for q in self.questions)

    def as_payload(self) -> dict[str, Any]:
        """
        `crud.save_test_result` uchun to'liq payload (javoblar bilan).

        `difficulty` — "B1": bu faqat `test_results` jadvalidagi yozuv
        uchun. Umumiy band `crud.estimate_band` emas, quyidagi
        `BAND_TABLE` dan olinadi (routers/onboarding.py ga qarang).
        """
        return {
            "title": f"Diagnostika: {self.title_uz}",
            "skill": self.skill,
            "difficulty": "B1",
            "questions": [q.as_payload_question() for q in self.questions],
        }

    def as_public(self) -> dict[str, Any]:
        return {
            "skill": self.skill,
            "title_uz": self.title_uz,
            "intro_uz": self.intro_uz,
            "questions": [q.as_public_question() for q in self.questions],
        }


# =============================================================================
#  O'qish matni
# =============================================================================
#  Reading bo'limi shu matnga tayanadi — savollar matnsiz ma'nosiz.

_READING_PASSAGE = """The city of Groningen in the Netherlands has become \
famous for its approach to transport. In the 1970s the city centre was \
dominated by cars, and traffic accidents were common. A decision was taken to \
restrict cars in the centre and to build a network of cycle paths instead. \
Today, more than half of all journeys within the city are made by bicycle.

Visitors often assume that the change happened because the city had always \
been flat and compact, but local planners insist that the political decision \
mattered far more than the geography. Other cities have tried to copy the \
model, yet few have matched its success. Researchers suggest that the \
difference lies in consistency: Groningen has spent fifty years steadily \
improving the same network, rather than rebuilding its strategy every few \
years."""


# =============================================================================
#  Savollar banki (QAT'IY — o'zgartirsangiz kalibrlashni qayta ko'rib chiqing)
# =============================================================================

SECTIONS: tuple[Section, ...] = (
    Section(
        skill="grammar",
        title_uz="Grammatika",
        intro_uz="Gaplarni to'ldiring. Har bir savolda bitta to'g'ri javob bor.",
        questions=(
            Question(
                id=1,
                kind="multiple_choice",
                prompt="She ___ to school every day.",
                options=("go", "goes", "going", "gone"),
                answer="goes",
                level="A2",
                error_category="tense",
                explanation_uz=(
                    "Present Simple'da uchinchi shaxs birlikda fe'lga -s qo'shiladi: "
                    "she goes."
                ),
            ),
            Question(
                id=2,
                kind="fill_blank",
                prompt="There ___ two books on the table. (be fe'lini to'g'ri shaklda yozing)",
                answer="are",
                level="A2",
                error_category="grammar",
                explanation_uz=(
                    "'There' dan keyin ko'plik kelgani uchun 'are' ishlatiladi: "
                    "there are two books."
                ),
            ),
            Question(
                id=3,
                kind="multiple_choice",
                prompt="By the time we arrived, the film ___.",
                options=(
                    "already started",
                    "had already started",
                    "has already started",
                    "was already starting",
                ),
                answer="had already started",
                level="B1",
                error_category="tense",
                explanation_uz=(
                    "O'tmishdagi ikki hodisadan OLDIN bo'lgani — Past Perfect: "
                    "had already started."
                ),
            ),
            Question(
                id=4,
                kind="fill_blank",
                prompt="If I ___ more time, I would learn another language. (have fe'lini to'g'ri shaklda yozing)",
                answer="had",
                level="B1",
                error_category="tense",
                explanation_uz=(
                    "Ikkinchi tur shartli gap (unreal present): If + Past Simple, "
                    "would + fe'l. Shuning uchun 'had'."
                ),
            ),
            Question(
                id=5,
                kind="multiple_choice",
                prompt="Not only ___ the exam, but she also got the highest score.",
                options=("she passed", "did she pass", "she did pass", "passed she"),
                answer="did she pass",
                level="B2",
                error_category="word_order",
                explanation_uz=(
                    "'Not only' gap boshida kelsa — inversion: yordamchi fe'l "
                    "egadan oldin turadi (did she pass)."
                ),
            ),
            Question(
                id=6,
                kind="multiple_choice",
                prompt="The report, ___ was published last week, caused a stir.",
                options=("that", "which", "who", "what"),
                answer="which",
                level="B2",
                error_category="grammar",
                explanation_uz=(
                    "Vergul bilan ajratilgan (non-defining) bo'lakda 'that' "
                    "ishlatilmaydi — 'which' bo'ladi."
                ),
            ),
        ),
    ),
    Section(
        skill="vocabulary",
        title_uz="Lug'at",
        intro_uz="Ma'noga eng mos so'zni tanlang yoki javobni yozing.",
        questions=(
            Question(
                id=7,
                kind="multiple_choice",
                prompt="Choose the word closest in meaning to 'huge'.",
                options=("tiny", "enormous", "narrow", "quiet"),
                answer="enormous",
                level="A2",
                error_category="vocabulary",
                explanation_uz="'Huge' va 'enormous' — ikkalasi ham 'juda katta'.",
            ),
            Question(
                id=8,
                kind="multiple_choice",
                prompt="I need to ___ a decision about my future.",
                options=("do", "make", "take", "give"),
                answer="make",
                level="A2",
                error_category="vocabulary",
                explanation_uz="Ingliz tilida 'make a decision' — turg'un birikma.",
            ),
            Question(
                id=9,
                kind="multiple_choice",
                prompt="The government decided to ___ the new policy next month.",
                options=("implement", "imply", "impose", "impress"),
                answer="implement",
                level="B1",
                error_category="vocabulary",
                explanation_uz=(
                    "'Implement a policy' — siyosatni amalda joriy qilish. "
                    "'Impose' esa majburlash ma'nosini beradi."
                ),
            ),
            Question(
                id=10,
                kind="short_answer",
                prompt="Write ONE word that means 'to make something better'.",
                # Bitta kalit so'z — `check_answer` short_answer uchun
                # kalitlarning 60% ini talab qiladi, shuning uchun bir nechta
                # sinonimni "|" bilan yozib bo'lmaydi (1/3 = 33% < 60%).
                answer="improve",
                level="B1",
                error_category="vocabulary",
                explanation_uz="'Improve' — yaxshilash. 'Enhance' ham to'g'ri ma'no.",
            ),
            Question(
                id=11,
                kind="multiple_choice",
                prompt="The evidence is ___; we cannot draw a firm conclusion.",
                options=("conclusive", "inconclusive", "concluding", "conclusively"),
                answer="inconclusive",
                level="B2",
                error_category="vocabulary",
                explanation_uz=(
                    "Qat'iy xulosa chiqarib bo'lmaydigan dalil — 'inconclusive' "
                    "(to'liq bo'lmagan, yetarli bo'lmagan)."
                ),
            ),
            Question(
                id=12,
                kind="multiple_choice",
                prompt="Many species are now on the ___ of extinction.",
                options=("edge", "brink", "border", "margin"),
                answer="brink",
                level="B2",
                error_category="vocabulary",
                explanation_uz="'On the brink of' — yoqasida, ostonasida (turg'un birikma).",
            ),
        ),
    ),
    Section(
        skill="reading",
        title_uz="O'qib tushunish",
        intro_uz=(
            "Matnni o'qing va savollarga javob bering. "
            "TRUE / FALSE / NOT GIVEN variantlari bor."
        ),
        questions=(
            Question(
                id=13,
                kind="true_false_not_given",
                prompt="Groningen is in the Netherlands.",
                options=("TRUE", "FALSE", "NOT GIVEN"),
                answer="TRUE",
                level="A2",
                error_category="comprehension",
                explanation_uz="Matnning birinchi gapida aynan shunday deyilgan.",
            ),
            Question(
                id=14,
                kind="true_false_not_given",
                prompt="The city banned bicycles from the centre.",
                options=("TRUE", "FALSE", "NOT GIVEN"),
                answer="FALSE",
                level="A2",
                error_category="comprehension",
                explanation_uz=(
                    "Matnda velosiped yo'llari QURILGANI aytilgan — velosiped "
                    "taqiqlangani yo'q."
                ),
            ),
            Question(
                id=15,
                kind="true_false_not_given",
                prompt=(
                    "Local planners believe that geography was the main reason "
                    "for the change."
                ),
                options=("TRUE", "FALSE", "NOT GIVEN"),
                answer="FALSE",
                level="B1",
                error_category="comprehension",
                explanation_uz=(
                    "Plannerlar buning AKSINI aytadi: siyosiy qaror geografiyadan "
                    "muhimroq bo'lgan."
                ),
            ),
            Question(
                id=16,
                kind="multiple_choice",
                prompt=(
                    "According to the passage, why have few cities matched "
                    "Groningen's success?"
                ),
                options=(
                    "They do not have flat terrain.",
                    "They change their strategy too often.",
                    "They do not employ enough researchers.",
                    "They restrict cars too strictly.",
                ),
                answer="They change their strategy too often.",
                level="B1",
                error_category="comprehension",
                explanation_uz=(
                    "Oxirgi gap: muvaffaqiyat sababi — izchillik. Groningen bir "
                    "tarmoqni 50 yil yaxshiladi, boshqalar esa strategiyani tez-tez "
                    "almashtiradi."
                ),
            ),
            Question(
                id=17,
                kind="true_false_not_given",
                prompt=(
                    "The passage states that Groningen's cycle network is larger "
                    "than any other city's."
                ),
                options=("TRUE", "FALSE", "NOT GIVEN"),
                answer="NOT GIVEN",
                level="B2",
                error_category="comprehension",
                explanation_uz=(
                    "Matnda boshqa shaharlar undan o'rnak olgani aytilgan, lekin "
                    "tarmoq HAJMI solishtirilmagan — bu ma'lumot berilmagan."
                ),
            ),
            Question(
                id=18,
                kind="multiple_choice",
                prompt="What does the writer suggest about the role of geography?",
                options=(
                    "It was irrelevant to the outcome.",
                    "It mattered, but less than political choices.",
                    "It was the decisive factor.",
                    "It has never been studied.",
                ),
                answer="It mattered, but less than political choices.",
                level="B2",
                error_category="comprehension",
                explanation_uz=(
                    "'...the political decision mattered FAR MORE than the "
                    "geography' — ya'ni geografiya muhim, lekin hal qiluvchi emas."
                ),
            ),
        ),
    ),
)

# Barcha savollar ID'si bo'yicha indeks — javoblarni tekshirish uchun.
QUESTIONS_BY_ID: dict[int, Question] = {
    q.id: q for section in SECTIONS for q in section.questions
}

TOTAL_QUESTIONS = len(QUESTIONS_BY_ID)
TOTAL_WEIGHT = sum(section.max_weight for section in SECTIONS)


# =============================================================================
#  Kalibrlash
# =============================================================================


def band_for_percent(percent: float) -> float:
    """
    Vaznli ball foizini IELTS bandiga aylantiradi (qat'iy jadval).

    `BAND_TABLE` pastdan yuqoriga tekshiriladi. Jadvalning eng past
    chegarasidan ham past bo'lsa — `FLOOR_BAND`.
    """
    for threshold, band in BAND_TABLE:
        if percent >= threshold:
            return band
    return FLOOR_BAND


def level_for_band(band: float) -> str:
    """
    IELTS bandini CEFR darajasiga aylantiradi.

    Bu taxminiy moslik (rasmiy IELTS konversiyasi emas), lekin u butun
    ilova bo'ylab ishlatiladigan `users.level` va `skill_stats.
    current_difficulty` qiymatlari bilan bir shkalada bo'lishi kerak:
    A2 -> B1 -> B2 -> C1 (`crud.LEVEL_ORDER`).
    """
    if band < 5.0:
        return "A2"
    if band < 6.0:
        return "B1"
    if band < 7.0:
        return "B2"
    return "C1"


def grade(answers: dict[str, Any]) -> dict[str, Any]:
    """
    Javoblarni tekshiradi va bo'limlar + umumiy bandni qaytaradi.

    Args:
        answers: `{savol_id: javob}`. Kalit satr ham, butun son ham
            bo'lishi mumkin (JSON'dan kelganda satr bo'ladi).

    Returns:
        {
          "sections": [{"skill", "title_uz", "correct", "total",
                        "percent", "band", "weak"}],
          "overall_band": 6.5,
          "level": "B2",
          "weak_skills": ["grammar"],
          "correct": 12, "total": 18, "percent": 66.7,
        }

    Bu funksiya bazaga TEGMAYDI — sof hisob-kitob, shuning uchun test
    qilish oson (tests/test_diagnostic.py).
    """
    section_results: list[dict[str, Any]] = []
    weak_skills: list[str] = []
    total_correct = 0
    total_questions = 0

    for section in SECTIONS:
        earned = 0
        correct = 0

        for question in section.questions:
            given = answers.get(str(question.id), answers.get(question.id))
            if check_answer(question.kind, given, question.answer):
                correct += 1
                earned += question.weight

        # Bo'lim foizi VAZNLANGAN ball bo'yicha — savol soni bo'yicha emas.
        percent = (
            round(earned / section.max_weight * 100, 1) if section.max_weight else 0.0
        )
        band = band_for_percent(percent)
        weak = percent < WEAK_BELOW_PERCENT

        if weak:
            weak_skills.append(section.skill)

        section_results.append(
            {
                "skill": section.skill,
                "title_uz": section.title_uz,
                "correct": correct,
                "total": len(section.questions),
                "percent": percent,
                "band": band,
                "weak": weak,
            }
        )

        total_correct += correct
        total_questions += len(section.questions)

    # Umumiy band — bo'limlar bandlarining O'RTACHASI, IELTS qoidasi
    # bo'yicha eng yaqin yarim ballgacha (yuqoriga).
    overall = (
        _round_half_up(sum(s["band"] for s in section_results) / len(section_results))
        if section_results
        else FLOOR_BAND
    )

    return {
        "sections": section_results,
        "overall_band": overall,
        "level": level_for_band(overall),
        "weak_skills": weak_skills,
        "correct": total_correct,
        "total": total_questions,
        "percent": (
            round(sum(s["percent"] for s in section_results) / len(section_results), 1) if section_results else 0.0
        ),
    }


def public_test() -> dict[str, Any]:
    """
    Frontend uchun test (javoblarsiz).

    `reading_passage` alohida qaytariladi — Reading bo'limi savollari
    shunga tayanadi va uni har bir savol ichida takrorlash ortiqcha
    bo'lardi.
    """
    return {
        "sections": [section.as_public() for section in SECTIONS],
        "reading_passage": _READING_PASSAGE,
        "total_questions": TOTAL_QUESTIONS,
        "estimated_minutes": ESTIMATED_MINUTES,
        "instructions_uz": (
            "Bu test darajangizni aniqlaydi. Vaqt chegarasi yo'q — "
            "shoshilmasdan javob bering. Taxminan "
            f"{ESTIMATED_MINUTES} daqiqa ketadi."
        ),
    }
