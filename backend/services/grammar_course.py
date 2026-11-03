"""A1 dan C1 gacha ketma-ket grammatika yo‘l xaritasi."""
from services.ai_exercises import LEVELS

SYLLABUS = {
    'A1': [
        ('be', 'To be: am, is, are'), ('pronouns', 'Kishilik va egalik olmoshlari'),
        ('articles', 'A / an / the artikllari'), ('plurals', 'Birlik va ko‘plik otlar'),
        ('demonstratives', 'This, that, these, those'), ('possessives', 'Egalik: ’s va whose'),
        ('have', 'Have / has va have got'), ('there-is', 'There is / there are'),
        ('present-simple', 'Present Simple: darak gap'), ('present-questions', 'Present Simple: inkor va savol'),
        ('question-words', 'Who, what, where, when, why, how'), ('frequency', 'Takrorlanish ravishlari'),
        ('imperatives', 'Buyruq gaplar va let’s'), ('can', 'Can / can’t: qobiliyat va ruxsat'),
        ('prepositions-place', 'Joy predloglari: in, on, at'), ('prepositions-time', 'Vaqt predloglari: in, on, at'),
        ('present-continuous', 'Present Continuous'), ('some-any', 'Some / any va sanaladigan otlar'),
    ],
    'A2': [
        ('past-be', 'Was / were'), ('past-simple', 'Past Simple: regular va irregular verbs'),
        ('past-questions', 'Past Simple: inkor va savol'), ('past-continuous', 'Past Continuous'),
        ('past-contrast', 'Past Simple va Past Continuous farqi'), ('future-going-to', 'Be going to'),
        ('future-will', 'Will / won’t va kelasi zamon'), ('future-arrangements', 'Present Continuous: kelajakdagi rejalar'),
        ('comparatives', 'Comparative sifatlar'), ('superlatives', 'Superlative sifatlar'),
        ('adverbs', 'Sifat va ravishlar'), ('quantifiers', 'Much, many, a lot, few, little'),
        ('obligation', 'Must, have to, should'), ('present-perfect', 'Present Perfect asoslari'),
        ('perfect-markers', 'Ever, never, just, already, yet, for, since'),
        ('gerund-infinitive', 'Gerund va infinitive asoslari'), ('zero-first', 'Zero va First Conditional'),
        ('connectors', 'And, but, because, so, although'),
    ],
    'B1': [
        ('perfect-vs-past', 'Present Perfect va Past Simple'), ('perfect-continuous', 'Present Perfect Continuous'),
        ('past-perfect', 'Past Perfect'), ('used-to', 'Used to / would: o‘tgan odatlar'),
        ('future-continuous', 'Future Continuous'), ('future-perfect', 'Future Perfect'),
        ('second-conditional', 'Second Conditional'), ('third-conditional', 'Third Conditional'),
        ('passive', 'Passive Voice: asosiy zamonlar'), ('reported-speech', 'Reported Speech: darak gap'),
        ('reported-questions', 'Reported questions va buyruqlar'), ('relative-defining', 'Defining relative clauses'),
        ('relative-nondefining', 'Non-defining relative clauses'), ('modal-deduction', 'Must, might, can’t: taxmin'),
        ('indirect-questions', 'Indirect questions'), ('question-tags', 'Question tags'),
        ('verb-patterns', 'Verb patterns: gerund va infinitive'), ('phrasal-verbs', 'Phrasal verbs tuzilishi'),
    ],
    'B2': [
        ('past-perfect-continuous', 'Past Perfect Continuous'), ('future-perfect-continuous', 'Future Perfect Continuous'),
        ('tense-review', 'Barcha zamonlarni aralash qo‘llash'), ('mixed-conditionals', 'Mixed Conditionals'),
        ('wish', 'Wish / if only'), ('past-modals', 'Should / could / might have'),
        ('advanced-passive', 'Murakkab passive va reporting passive'), ('causative', 'Have / get something done'),
        ('participle-clauses', 'Participle clauses'), ('reduced-relatives', 'Reduced relative clauses'),
        ('concession', 'Despite, in spite of, whereas, even though'), ('purpose-result', 'Purpose va result clauses'),
        ('articles-advanced', 'Zero article va artikllarning murakkab qo‘llanishi'),
        ('determiners', 'All, both, either, neither, each, every'), ('inversion', 'Negative inversion'),
        ('emphasis', 'Cleft sentences: it is / what'), ('reported-advanced', 'Advanced reporting verbs'),
    ],
    'C1': [
        ('inversion-conditional', 'Conditional inversion: had, were, should'),
        ('subjunctive', 'Subjunctive va unreal past'), ('fronting', 'Fronting va murakkab urg‘u'),
        ('ellipsis', 'Ellipsis va substitution'), ('nominalisation', 'Nominalisation'),
        ('hedging', 'Hedging va ehtiyotkor akademik fikr'), ('complex-noun-phrases', 'Complex noun phrases'),
        ('advanced-modality', 'Advanced modality va modal perfect'),
        ('tense-aspect', 'Tense va aspect: ma’no nozikliklari'), ('nonfinite', 'Non-finite va verbless clauses'),
        ('advanced-comparison', 'Murakkab taqqoslash tuzilmalari'), ('discourse', 'Discourse markers va cohesion'),
        ('register', 'Formal / informal grammar va register'), ('punctuation', 'Gap chegaralari va punktuatsiya'),
        ('agreement', 'Murakkab subject–verb agreement'), ('academic-synthesis', 'Akademik matnda grammatikani birlashtirish'),
    ],
}
TOPICS = [dict(id=f'{level.lower()}-{slug}', title=title, level=level, order=index)
          for index, (level, slug, title) in enumerate(
              (level, slug, title) for level in LEVELS for slug, title in SYLLABUS[level])]
BY_ID = {topic['id']: topic for topic in TOPICS}
