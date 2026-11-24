"""Shadowing: listen to a native sentence (TTS), say it back, compare word by word.

Sentence sets are written for this app, grouped by CEFR level and topic. Numbers are spelled
out and contractions kept rare so the speech recogniser's transcript compares fairly.
"""
from __future__ import annotations

import re
from functools import lru_cache
from typing import Any

from prompts import load_json_object

MAX_SECONDS = 25
PASS_ACCURACY = 70
XP_PER_SENTENCE = 3

# Learner-requested topics: AI writes a set once, it is stored for that learner only.
LEVELS = ("A2", "B1", "B2", "C1")
CUSTOM_SENTENCES = 8
CUSTOM_MIN_SENTENCES = 5
CUSTOM_PER_DAY = 10
CUSTOM_KEPT = 30
CUSTOM_EMOJI = "✨"
TOPIC_MIN, TOPIC_MAX = 3, 80
_SENTENCE_CHARS = re.compile(r"^[A-Za-z0-9 ,.'?!;:()%-]+$")
_QUOTES = str.maketrans({"’": "'", "‘": "'", "“": "", "”": "", '"': "", "—": ", ", "–": "-"})

# Text-to-speech rates the learner can pick (edge-tts prosody rate).
SPEEDS = ({"id": "slow", "label": "Sekin", "rate": "-30%"},
          {"id": "steady", "label": "Oʼrtacha", "rate": "-15%"},
          {"id": "natural", "label": "Tabiiy", "rate": "+0%"})

SETS: tuple[dict[str, Any], ...] = (
    {"id": "a2-daily", "level": "A2", "title": "Kundalik hayot", "emoji": "☀️", "sentences": (
        "I usually get up early and have breakfast with my family.",
        "My sister works in a small shop near our house.",
        "We often go to the park on Sunday afternoons.",
        "I would like a cup of tea with some lemon, please.",
        "The bus was late again this morning.",
        "Could you tell me the way to the station?",
    )},
    {"id": "a2-food", "level": "A2", "title": "Taomlar", "emoji": "🍲", "sentences": (
        "My favourite meal is rice with meat and carrots.",
        "We have dinner together every evening at home.",
        "I do not eat much sugar because it is bad for my teeth.",
        "This soup is hot, so please be careful.",
        "On holidays my grandmother cooks for the whole family.",
        "Fresh fruit is cheap in the market in summer.",
    )},
    {"id": "b1-study", "level": "B1", "title": "Oʼqish va ish", "emoji": "📚", "sentences": (
        "I chose this subject because I have always been interested in science.",
        "The most difficult part of my course is writing long reports.",
        "If I had more free time, I would learn another language.",
        "My teacher encouraged me to take part in the competition.",
        "Working in a team helps me to share ideas and solve problems faster.",
        "I am planning to apply for a scholarship next year.",
    )},
    {"id": "b1-travel", "level": "B1", "title": "Sayohat", "emoji": "✈️", "sentences": (
        "Last summer we travelled to the mountains for a week.",
        "The view from the top of the hill was absolutely beautiful.",
        "I prefer travelling by train because I can relax and read.",
        "We got lost on the first day, but a local family helped us.",
        "Before a trip I always check the weather and book a hotel.",
        "Visiting new places teaches you a lot about other cultures.",
    )},
    {"id": "b2-tech", "level": "B2", "title": "Texnologiya", "emoji": "💻", "sentences": (
        "Smartphones have completely changed the way people communicate.",
        "Many experts believe that artificial intelligence will create new kinds of jobs.",
        "Spending too much time online can have a negative effect on sleep.",
        "Online courses give people in remote areas access to good education.",
        "Companies should be more careful about how they collect personal data.",
        "Although technology saves time, it can also make us less patient.",
    )},
    {"id": "b2-environment", "level": "B2", "title": "Atrof-muhit", "emoji": "🌍", "sentences": (
        "Air pollution has become a serious problem in many large cities.",
        "Governments could encourage people to use public transport instead of cars.",
        "Recycling plastic is important, but reducing waste is even better.",
        "Rising temperatures are affecting farmers and the food they grow.",
        "Planting trees in cities makes the air cleaner and the streets cooler.",
        "Individuals can make a difference by changing their daily habits.",
    )},
    {"id": "c1-society", "level": "C1", "title": "Jamiyat", "emoji": "🏛️", "sentences": (
        "It could be argued that education is the most effective way to reduce inequality.",
        "Urbanisation has brought undeniable benefits, yet it has also weakened traditional communities.",
        "Public health campaigns are far more effective when they target young people.",
        "There is a growing tendency for people to delay starting a family.",
        "Investing in public libraries is a relatively inexpensive way to support lifelong learning.",
        "Whether this trend is positive largely depends on how governments respond to it.",
    )},
    {"id": "c1-ielts", "level": "C1", "title": "IELTS iboralar", "emoji": "🎯", "sentences": (
        "That is a difficult question, but I would say the answer depends on the situation.",
        "From my point of view, the advantages clearly outweigh the disadvantages.",
        "Something that particularly stands out in my memory is my first day at university.",
        "I have never really thought about it before, but it is an interesting idea.",
        "On the one hand it saves money, while on the other hand it takes more time.",
        "Looking back, I realise that experience taught me to be more independent.",
    )},
    {"id": "a2-home", "level": "A2", "title": "Uy va oila", "emoji": "🏠", "sentences": (
        "I live in a flat with my parents and my younger brother.",
        "Our kitchen is small, but it is very bright and clean.",
        "My father likes to watch football on television in the evening.",
        "On Saturdays we clean the house together.",
        "My grandparents live in a village not far from the city.",
        "I share my room with my brother, and sometimes we argue.",
    )},
    {"id": "a2-shopping", "level": "A2", "title": "Xarid", "emoji": "🛒", "sentences": (
        "How much does this jacket cost?",
        "Do you have these shoes in a bigger size?",
        "I am just looking, thank you.",
        "Can I pay by card, or only in cash?",
        "This shirt is too small for me. Can I change it?",
        "The supermarket near my house is open until ten at night.",
    )},
    {"id": "a2-weather", "level": "A2", "title": "Ob-havo", "emoji": "⛅", "sentences": (
        "It is very cold today, so take a warm coat.",
        "I love sunny days because I can go outside with my friends.",
        "It rained all night, and the streets are wet.",
        "In my country summer is hot and dry.",
        "The weather forecast says it will snow tomorrow.",
        "Spring is my favourite season because everything is green.",
    )},
    {"id": "a2-phone", "level": "A2", "title": "Telefonda", "emoji": "📞", "sentences": (
        "Hello, this is Aziz. Can I speak to Sarah, please?",
        "Sorry, she is not here at the moment.",
        "Could you ask her to call me back later?",
        "Can you speak a little more slowly, please?",
        "I am sorry, I think you have the wrong number.",
        "Thank you for calling. Have a nice day.",
    )},
    {"id": "b1-health", "level": "B1", "title": "Sogʼliq", "emoji": "🏥", "sentences": (
        "I have had a terrible headache since yesterday morning.",
        "The doctor told me to drink more water and get some rest.",
        "I try to walk for at least thirty minutes every day.",
        "Eating too much fast food is not good for your health.",
        "I need to make an appointment with the dentist.",
        "When I feel stressed, I listen to music or go for a run.",
    )},
    {"id": "b1-restaurant", "level": "B1", "title": "Restoranda", "emoji": "🍽️", "sentences": (
        "Good evening. I would like to book a table for four people.",
        "Could we see the menu, please?",
        "What would you recommend for someone who does not eat meat?",
        "I am afraid this soup is a bit too cold.",
        "Could we have the bill, please? We are in a hurry.",
        "The service was excellent, so we left a good tip.",
    )},
    {"id": "b1-airport", "level": "B1", "title": "Aeroport va mehmonxona", "emoji": "🛫", "sentences": (
        "Where is the check-in desk for the flight to London?",
        "I would like a window seat, if possible.",
        "My suitcase did not arrive. Who should I talk to?",
        "I have a reservation under the name of Karimov.",
        "Is breakfast included in the price of the room?",
        "Could you call a taxi to take me to the airport at six?",
    )},
    {"id": "b1-hobbies", "level": "B1", "title": "Qiziqishlar", "emoji": "🎨", "sentences": (
        "In my free time I enjoy drawing and taking photos.",
        "I started playing the guitar when I was twelve years old.",
        "Reading before bed helps me to relax after a long day.",
        "My friends and I play football every weekend.",
        "I have recently become interested in cooking new dishes.",
        "A hobby is a great way to forget about your problems for a while.",
    )},
    {"id": "b1-interview", "level": "B1", "title": "Ish suhbati", "emoji": "💼", "sentences": (
        "Thank you for inviting me to this interview.",
        "I have two years of experience in customer service.",
        "My greatest strength is that I learn new things quickly.",
        "I am looking for a job where I can grow professionally.",
        "I work well under pressure and always meet deadlines.",
        "Could you tell me more about the team I would be working with?",
    )},
    {"id": "b2-business", "level": "B2", "title": "Biznes uchrashuv", "emoji": "📊", "sentences": (
        "Let us start by reviewing the results of the last quarter.",
        "Our sales have increased by fifteen percent compared to last year.",
        "I would like to suggest a different approach to this problem.",
        "Could you clarify what you mean by a flexible budget?",
        "We need to make a decision before the end of the week.",
        "To sum up, the project is on schedule but slightly over budget.",
    )},
    {"id": "b2-negotiation", "level": "B2", "title": "Muzokara", "emoji": "🤝", "sentences": (
        "We are interested in your offer, but the price is a little too high.",
        "If you can lower the price, we are ready to sign a longer contract.",
        "What is the best discount you can offer for a large order?",
        "I am afraid we cannot accept those payment terms.",
        "Let us find a solution that works for both sides.",
        "I think we have a deal. I will send you the contract tomorrow.",
    )},
    {"id": "b2-customer", "level": "B2", "title": "Mijozlar bilan ishlash", "emoji": "🎧", "sentences": (
        "I completely understand your frustration, and I apologise for the delay.",
        "Could you give me your order number, please?",
        "I will look into the problem and get back to you within an hour.",
        "As a goodwill gesture, we would like to offer you a full refund.",
        "Is there anything else I can help you with today?",
        "Thank you for your patience. Your issue has now been resolved.",
    )},
    {"id": "b2-education", "level": "B2", "title": "Taʼlim", "emoji": "🎓", "sentences": (
        "Many students find it difficult to balance study and part-time work.",
        "I believe practical skills are just as important as academic knowledge.",
        "Studying abroad helps young people become more independent.",
        "Teachers should encourage students to ask questions and think critically.",
        "Online learning is convenient, but it requires a lot of self-discipline.",
        "Exams do not always show what a student is really capable of.",
    )},
    {"id": "b2-media", "level": "B2", "title": "Media va reklama", "emoji": "📺", "sentences": (
        "Advertising often persuades people to buy things they do not really need.",
        "Social media allows news to spread faster than ever before.",
        "It is becoming harder to tell the difference between real and fake news.",
        "Young people are especially influenced by celebrities online.",
        "I usually read the news on my phone rather than in a newspaper.",
        "Governments should control advertising aimed at children.",
    )},
    {"id": "b2-money", "level": "B2", "title": "Pul va moliya", "emoji": "💰", "sentences": (
        "I try to save at least ten percent of my salary every month.",
        "Using a credit card is easy, but it can lead to serious debt.",
        "Many young people cannot afford to buy their own home.",
        "Before making a big purchase, I always compare prices online.",
        "Learning how to manage money should be part of the school curriculum.",
        "Prices have risen sharply over the past few years.",
    )},
    {"id": "c1-ielts-part3", "level": "C1", "title": "IELTS Part 3 fikrlar", "emoji": "🧠", "sentences": (
        "I would argue that this is largely a matter of personal choice.",
        "There are several reasons for this, the most obvious being cost.",
        "It is difficult to generalise, but older people tend to be more cautious.",
        "In the long run, I suspect this will have a positive impact on society.",
        "That said, there are certainly some drawbacks we should not ignore.",
        "If I had to choose, I would say the government bears more responsibility.",
    )},
    {"id": "c1-science", "level": "C1", "title": "Fan va tadqiqot", "emoji": "🔬", "sentences": (
        "Scientific research requires both patience and a considerable amount of funding.",
        "The findings of the study were later confirmed by independent researchers.",
        "Space exploration has led to many inventions that we now use every day.",
        "Some argue that the money spent on research should be used to tackle poverty.",
        "Advances in medicine have significantly increased life expectancy.",
        "It remains to be seen whether these results can be applied in practice.",
    )},
    {"id": "c1-global", "level": "C1", "title": "Globallashuv", "emoji": "🌐", "sentences": (
        "Globalisation has made it possible to buy products from almost anywhere.",
        "Critics claim that it threatens local cultures and traditional industries.",
        "International cooperation is essential for solving problems like climate change.",
        "Multinational companies often have more influence than small countries.",
        "Travelling abroad has never been as affordable as it is today.",
        "Nevertheless, the benefits have not been distributed equally.",
    )},
    {"id": "c1-presentation", "level": "C1", "title": "Taqdimot", "emoji": "🎤", "sentences": (
        "Good morning everyone, and thank you for coming today.",
        "In this presentation I will focus on three main areas.",
        "If you look at this chart, you will notice a significant drop in March.",
        "This brings me to my next point, which is customer feedback.",
        "I would be happy to answer any questions at the end.",
        "To conclude, I would like to thank my colleagues for their support.",
    )},
)


@lru_cache(maxsize=1)
def sentence_index() -> dict[str, str]:
    """`set-id:index` -> sentence."""
    return {f"{s['id']}:{i}": text for s in SETS for i, text in enumerate(s["sentences"])}


def sets_payload(best: dict[str, float]) -> list[dict[str, Any]]:
    """Sets with sentences and the learner's best accuracy per sentence (None before the first try)."""
    return [{"id": s["id"], "level": s["level"], "title": s["title"], "emoji": s["emoji"],
             "sentences": [{"index": i, "text": text, "best": best.get(f"{s['id']}:{i}")}
                           for i, text in enumerate(s["sentences"])]}
            for s in SETS]


def custom_id(row_id: int) -> str:
    return f"u{row_id}"


def parse_custom_id(set_id: str) -> int | None:
    return int(set_id[1:]) if re.fullmatch(r"u[1-9][0-9]{0,9}", set_id) else None


def clean_topic(topic: str) -> str:
    return " ".join(topic.split())[:TOPIC_MAX]


def build_custom_prompt(topic: str, level: str) -> tuple[str, str]:
    system = ("You write English shadowing practice for an Uzbek learner preparing for IELTS. "
              "Reply with one JSON object only.")
    prompt = f"""Topic or situation (the learner may write it in Uzbek or English): {topic}
CEFR level: {level}

Write {CUSTOM_SENTENCES} sentences a person would really SAY in this situation, so the learner can listen and repeat them.
- Natural spoken English at {level} level, 6 to 22 words each; mix statements, questions and polite replies.
- Use the vocabulary and set phrases typical for this topic (e.g. for a negotiation: rates, terms, a counter-offer).
- Write numbers as words, avoid abbreviations, symbols and quotation marks, and use few contractions.
- Each sentence must make sense on its own; no names of real companies.
- If the topic is unsafe or meaningless, use a close everyday version of it instead.

Return: {{"title": "short English title of the topic, max 5 words", "sentences": ["...", "..."]}}"""
    return system, prompt


def _clean_sentence(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    text = " ".join(value.translate(_QUOTES).split()).strip(" ,;:-")
    if text and text[-1] not in ".?!":
        text += "."
    words = len(text.split())
    if not 3 <= words <= 30 or not _SENTENCE_CHARS.match(text):
        return None
    return text


def parse_custom(raw: str) -> dict[str, Any] | None:
    """AI reply -> {title, sentences}; None when fewer than CUSTOM_MIN_SENTENCES usable sentences."""
    data = load_json_object(raw or "")
    if not isinstance(data, dict) or not isinstance(data.get("sentences"), list):
        return None
    sentences: list[str] = []
    for item in data["sentences"]:
        text = _clean_sentence(item)
        if text and text.lower() not in {s.lower() for s in sentences}:
            sentences.append(text)
    if len(sentences) < CUSTOM_MIN_SENTENCES:
        return None
    title = data.get("title")
    title = " ".join(title.split())[:60] if isinstance(title, str) and title.strip() else ""
    return {"title": title, "sentences": sentences[:CUSTOM_SENTENCES]}


def custom_payload(row: Any, best: dict[str, float]) -> dict[str, Any]:
    set_id = custom_id(row.id)
    return {"id": set_id, "level": row.level, "title": row.topic, "subtitle": row.title, "emoji": CUSTOM_EMOJI,
            "custom": True, "sentences": [{"index": i, "text": text, "best": best.get(f"{set_id}:{i}")}
                                          for i, text in enumerate(row.sentences)]}
