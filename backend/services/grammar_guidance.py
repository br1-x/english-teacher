"""Teacher notes per grammar topic, added to the lesson prompt.

The syllabus title alone leaves the model guessing what a lesson must cover; these notes
pin down scope, the forms to show, the contrasts Uzbek speakers need and what to avoid.
"""
from __future__ import annotations

PASSIVE_CORE = (
    "Show active -> passive transformation (object becomes subject), be + past participle (V3), "
    "and that the doer is added with 'by' only when it matters. "
)

GUIDANCE: dict[str, str] = {
    "a1-parts-of-speech": (
        "Teach what each part of speech is by the question it answers, written in Uzbek: "
        "Noun (ot) answers 'kim? nima?' (teacher, book, London); "
        "Verb (fe'l) answers 'nima qilyapti? nima qiladi?' (run, eat, is); "
        "Adjective (sifat) answers 'qanday? qanaqa?' and describes a noun (big, happy, red); "
        "Adverb (ravish) answers 'qanday qilib? qachon? qayerda? qanchalik?' and describes a verb "
        "(quickly, today, here, very); also Pronoun (olmosh: I, she, it), Preposition (predlog: in, on, at) "
        "and Conjunction (bog'lovchi: and, but, because). Use one sentence and label every word in it, "
        "e.g. 'My little sister runs quickly in the park.' Forms: one row per part of speech "
        "(label, what it answers, examples). An adjective can also stand after be/look (She is happy), so never "
        "say adjectives always come with a noun. In identification questions only one option may be of the "
        "asked type (do not offer 'outside' and 'happily' together when asking for the adverb). "
        "Mistakes: adjective used as adverb (He runs quick), "
        "adjective with plural -s (beautifuls flowers), missing verb (She happy). "
        "Compare with: adjective vs adverb. No tense rules here."
    ),
    "a1-word-order": (
        "English word order is fixed: Subject + Verb + Object (+ place + time). Contrast with Uzbek, "
        "where the verb comes last (Men olma yeyman -> I eat an apple). Show place before time "
        "(I study at home every day), adjective before noun (a red car), and questions with an auxiliary "
        "(Do you like tea?). Mistakes: verb at the end (I apple eat), time before place, missing subject "
        "(Is cold -> It is cold). Compare with: Uzbek word order."
    ),
    "a1-adjectives": (
        "An adjective describes a noun and answers 'qanday? qanaqa?'. Position: before the noun "
        "(a tall man) or after be/look/feel (He is tall). Adjectives never take plural -s and do not change "
        "for he/she. Use a/an with adjective + singular noun (an old house). Mistakes: 'a man tall', "
        "'reds apples', 'She is a beautiful' (missing noun or wrong article). "
        "Compare with: adverbs (quick vs quickly). Keep comparatives for A2."
    ),
    "a1-adverbs-basic": (
        "An adverb describes a verb (and sometimes an adjective) and answers 'qanday qilib? qachon? "
        "qayerda? qanchalik?'. Types: manner (slowly, well), time (today, now, tomorrow), place "
        "(here, there, home), degree (very, really). Show adjective + -ly -> adverb (slow -> slowly), "
        "irregular good -> well, fast/hard unchanged. Position: manner adverb after the verb/object "
        "(She speaks English well), never between verb and object (She speaks well English). "
        "Compare with: adjectives. Do not teach frequency adverbs in depth (separate topic)."
    ),
    "a1-pronouns": (
        "Subject pronouns only: I, you, he, she, it, we, they. Uzbek has one 'u' for he/she/it: explain "
        "choosing he (man), she (woman), it (thing/animal). Pronoun replaces the noun and is never doubled "
        "(My brother he is a doctor -> My brother is a doctor). 'I' is always capital. Forms: a table "
        "of person -> pronoun -> be form. Compare with: object pronouns (I vs me)."
    ),
    "a1-object-pronouns": (
        "Object pronouns: me, you, him, her, it, us, them, used after a verb (She loves him) and after "
        "a preposition (with me, for them). Show subject -> object pairs. Mistakes: 'She loves he', "
        "'between you and I', 'Give it to I'. Compare with: subject pronouns."
    ),
    "a1-possessive-adjectives": (
        "Possessive adjectives: my, your, his, her, its, our, their, always followed by a noun "
        "(my book). Uzbek uses a suffix (kitobim) but English uses a word before the noun. Stress his vs her "
        "(owner's gender, not the object's), its vs it's, their vs there. Mistakes: 'the my book', "
        "'She loves his mother' when meaning her own mother, 'it's tail'. "
        "Compare with: possessive pronouns (my vs mine)."
    ),
    "a1-possessives": (
        "Possessive 's for people and animals (Ali's car, the dog's bed), s' for plural nouns ending in -s "
        "(my parents' house), and 'whose' for questions (Whose bag is this?). Use 'of' for things "
        "(the end of the film). Compare with: possessive adjectives."
    ),
    "a2-possessive-pronouns": (
        "Possessive pronouns stand alone without a noun: mine, yours, his, hers, ours, theirs "
        "(This book is mine). Contrast directly with possessive adjectives: my book = mine, her bag = hers. "
        "There is no 'its' as a pronoun in normal use, and no apostrophe (yours, not your's). Show "
        "'a friend of mine'. Mistakes: 'This is mine book', 'It is her', 'your's'. "
        "Compare with: possessive adjectives."
    ),
    "a2-reflexive-pronouns": (
        "Reflexive pronouns: myself, yourself, himself, herself, itself, ourselves, yourselves, themselves. "
        "Use when subject and object are the same person (She hurt herself) and for emphasis (I made it "
        "myself), 'by myself' = alone. Verbs that are NOT reflexive in English though they may feel so: "
        "relax, feel, meet, wash/dress (usually). Mistakes: 'hisself', 'theirselves', 'I relaxed myself'. "
        "Compare with: each other."
    ),
    "b1-indefinite-pronouns": (
        "some-/any-/no-/every- + -one/-body/-thing/-where. some- in positive sentences and offers, any- in "
        "questions and negatives, no- with a positive verb (Nobody came; not 'Nobody didn't come'), "
        "every- takes a singular verb (Everyone is here). Mistakes: double negatives, 'Everybody are', "
        "'I didn't see nobody'. Compare with: some/any."
    ),
    "a1-articles": (
        "a/an for one non-specific countable noun, a vs an by SOUND (an hour, a university), the for "
        "something specific or already mentioned or unique (the sun), no article for plural/uncountable "
        "general meaning (I like music). Uzbek has no articles: stress the most frequent omission errors "
        "(She is teacher). Compare with: zero article."
    ),
    "b2-articles-advanced": (
        "Zero article with generic plurals/uncountables, institutions (go to school/hospital vs go to the "
        "school for a meeting), the with superlatives, rivers/oceans/plural country names, and academic "
        "generic 'the + singular noun' (The computer has changed work). IELTS tip on articles in Writing."
    ),
    "a2-passive-intro": (
        PASSIVE_CORE + "Only Present Simple passive (is/are + V3) and Past Simple passive (was/were + V3). "
        "Real-life uses: Rice is grown in Asia. The phone was made in Korea. Mistakes: 'It made in China', "
        "'The house was build', 'English is speak here'. Compare with: active voice."
    ),
    "b1-passive": (
        PASSIVE_CORE + "Present Simple, Past Simple, Present Perfect (has/have been + V3), will be + V3 and "
        "Present Continuous (is being + V3). Give a table of tense -> active -> passive. Mistakes: missing "
        "'be', V2 instead of V3, passive of intransitive verbs (It was happened). Compare with: active voice. "
        "IELTS tip: passive in formal writing and Task 1."
    ),
    "b1-passive-modals": (
        PASSIVE_CORE + "modal + be + V3: can be done, must be done, should be done, might be done, "
        "has to be done. Uses: rules, instructions, possibilities (Phones must be switched off). "
        "Mistakes: 'must be do', 'can done', 'should been'. Compare with: active modals. "
        "IELTS tip: recommendations in Task 2 (More funding should be given to...)."
    ),
    "b2-advanced-passive": (
        PASSIVE_CORE + "Continuous and perfect passives (was being repaired, had been built, will have been "
        "finished), passive infinitives and gerunds (wants to be promoted, hates being interrupted) and "
        "reporting passive (It is said that... / He is believed to have...). Mistakes: 'is believed that he', "
        "'had been build'. Compare with: B1 passive tenses. IELTS tip: impersonal academic style."
    ),
    "b2-process-passive": (
        "Describing a process or how something is made, as in IELTS Writing Task 1 process diagrams. "
        "Present Simple passive throughout (The leaves are picked, then they are dried), sequencers "
        "(first, next, after that, once, finally, at the following stage), 'is + V3 + to + place' "
        "(are transported to the factory), reduced forms (After being washed, ...). Show a 6-step mini "
        "process for tea or bricks. Mistakes: mixing active/passive, wrong V3, missing sequencers. "
        "Compare with: describing a natural cycle in active voice (Water evaporates)."
    ),
    "b1-perfect-vs-past": (
        "Present Perfect (have/has + V3) for life experience, unfinished time and present results; "
        "Past Simple for finished time with a time word (yesterday, in 2019, ago, last week). Key rule: "
        "never 'ago/yesterday/last' with Present Perfect. Contrast pairs: I have lost my keys (still lost) / "
        "I lost my keys yesterday. Signal words for each. Compare with: Past Simple. IELTS tip: Task 1 "
        "uses past for past dates, Present Perfect for trends up to now."
    ),
    "a2-past-contrast": (
        "Past Continuous for the longer background action, Past Simple for the short action that interrupts "
        "it: I was cooking when the phone rang. while + continuous, when + simple. Compare with: Past Simple."
    ),
    "b2-tense-review": (
        "Contrast the main tenses by meaning on a timeline: simple (fact/complete), continuous "
        "(in progress/temporary), perfect (before another time/result). Give minimal pairs. "
        "IELTS tip: keeping tenses consistent in essays and Task 1."
    ),
    "a2-adverbs": (
        "Adjective vs adverb: adjectives describe nouns and follow linking verbs (look, seem, feel, taste, "
        "sound, be), adverbs describe actions. good/well, hard/hardly, late/lately, fast. "
        "Compare with: A1 adjectives and adverbs."
    ),
    "b1-ed-ing-adjectives": (
        "-ed adjectives describe how a person feels (bored, interested), -ing adjectives describe the thing "
        "that causes the feeling (boring, interesting). Classic Uzbek-speaker error: 'I am boring' meaning "
        "'I am bored'. Pairs: tired/tiring, excited/exciting, confused/confusing, surprised/surprising. "
        "Compare with: present participle verbs."
    ),
    "a2-too-enough": (
        "too + adjective = more than needed (too hot to drink), adjective + enough = sufficient (old enough "
        "to drive), enough + noun (enough money). Mistakes: 'enough old', 'too much hot', 'very hot to drink'. "
        "Compare with: very."
    ),
    "a2-comparatives": "Short adjectives -er + than, long ones more + than, irregular good/better, bad/worse, far/further. Mistakes: 'more bigger', 'than' vs 'then'.",
    "a2-superlatives": "the -est / the most, in/of after superlatives, irregular best/worst. Mistakes: 'the most biggest', missing 'the'.",
    "b1-second-conditional": "If + past simple, would + infinitive for unreal present/future; 'If I were'. Compare with: first conditional.",
    "b1-third-conditional": "If + past perfect, would have + V3 for unreal past and regrets. Compare with: second conditional.",
    "b1-reported-speech": "Backshift of tenses and pronoun/time changes (said that / told me that). Compare with: direct speech.",
    "b1-relative-defining": "who/which/that/where/whose for essential information, no commas; omitting the object pronoun. Compare with: non-defining clauses.",
    "b1-relative-nondefining": "Extra information with commas, never 'that'. Compare with: defining clauses. IELTS tip: adding detail in Task 2.",
}


def guidance_for(topic_id: str | None) -> str:
    return GUIDANCE.get(topic_id or "", "")
