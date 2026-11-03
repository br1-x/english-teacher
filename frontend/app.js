/* =============================================================================
 * Easy Vocabulary — frontend mantig'i (Vanilla JS, kutubxonasiz)
 * =============================================================================
 *
 * Bo'limlar:
 *   1.  Konfiguratsiya va holat
 *   2.  Yordamchi funksiyalar (DOM, matn, toast)
 *   3.  API qatlami
 *   4.  NDJSON oqim o'quvchi
 *   5.  Chat ko'rsatish
 *   6.  Test komponentlari (5 xil savol turi)
 *   7.  Javoblarni yig'ish va tekshirish
 *   8.  Ovoz: yozib olish (STT) va tinglash (TTS)
 *   9.  Taraqqiyot paneli
 *   10. Modal oynalar
 *   11. Ishga tushirish
 *
 * MUHIM ARXITEKTURA QARORI:
 *   Test JSON'i BACKEND tomonidan ajratib olinadi va alohida
 *   {"type":"test"} hodisasi sifatida keladi. Frontend JSON'ni
 *   parse qilish bilan shug'ullanmaydi — u faqat UI chizadi.
 *   Sabab: LLM'lar buzilgan JSON berishi mumkin, uni tuzatish
 *   backend'da ishonchliroq (qarang: prompts/system_prompt.py).
 * ========================================================================== */

'use strict';

/* =============================================================================
 * 1. KONFIGURATSIYA VA HOLAT
 * ========================================================================== */

const CONFIG = {
  // Sukut bo'yicha TTS ovozi (foydalanuvchi o'zgartirishi mumkin).
  voiceEn: 'en-GB-SoniaNeural',
  voiceUz: 'uz-UZ-SardorNeural',
  // Ovoz yozishning maksimal davomiyligi (millisekund).
  maxRecordMs: 120000,
};

/** Ilovaning joriy holati. */
const state = {
  conversationId: null,
  isStreaming: false,
  recorder: null,
  recordChunks: [],
  recordTimer: null,
  recordStream: null,
  recordCancelled: false,
  // O'qish matni (co-pilot rejimi)
  passage: { title: '', text: '' },
  // Test holati — hozir ko'rsatilayotgan testlar
  tests: new Map(), // testId -> { payload, element, submitted }
  testCounter: 0,
  // TTS kesh: matn -> blob URL
  ttsCache: new Map(),
  speakingElement: null,
  speakingButton: null,
  // Kutib olish ekrani HTML'i — "Yangi dars" uchun saqlab qo'yamiz.
  welcomeHtml: '',
};

/* =============================================================================
 * 2. YORDAMCHI FUNKSIYALAR
 * ========================================================================== */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/** HTML maxsus belgilarini xavfsizlashtiradi (XSS himoyasi). */
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Minimal Markdown renderer.
 * DIQQAT: avval HTML escape qilinadi, keyin Markdown qo'llanadi — shu
 * tartib XSS'dan himoya qiladi. AI matni ishonchsiz deb hisoblanadi.
 */
function renderMarkdown(text) {
  const escaped = escapeHtml(text);

  const lines = escaped.split('\n');
  const out = [];
  let listType = null; // 'ul' | 'ol' | null

  const closeList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trim();

    // Bo'sh qator — ro'yxatni yopamiz, lekin bo'sh <p> ochmaymiz.
    if (!line) {
      closeList();
      continue;
    }

    // Belgili ro'yxat: "- nima" yoki "• nima"
    const bullet = line.match(/^\s*[-•*]\s+(.*)$/);
    if (bullet) {
      if (listType !== 'ul') { closeList(); out.push('<ul>'); listType = 'ul'; }
      out.push(`<li>${inline(bullet[1])}</li>`);
      continue;
    }

    // Raqamli ro'yxat: "1. nima"
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (numbered) {
      if (listType !== 'ol') { closeList(); out.push('<ol>'); listType = 'ol'; }
      out.push(`<li>${inline(numbered[1])}</li>`);
      continue;
    }

    closeList();
    out.push(`<p>${inline(line)}</p>`);
  }
  closeList();

  // Bo'laklarni bo'sh joysiz birlashtiramiz: konteynerda
  // `whitespace-pre-wrap` bor, oradagi \n qo'shimcha bo'sh qator berardi.
  return out.join('');
}

/** Qator ichidagi Markdown: **qalin**, *kursiv*, `kod`. */
function inline(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/`([^`]+?)`/g, '<code>$1</code>');
}

/** Toast bildirishnoma ko'rsatadi. */
function toast(message, type = 'info', durationMs = 4000) {
  const colors = {
    info:    'bg-ink-700 border-ink-600 text-slate-200',
    success: 'bg-good/15 border-good/30 text-good',
    error:   'bg-bad/15 border-bad/30 text-bad',
    warn:    'bg-warn/15 border-warn/30 text-warn',
  };

  const el = document.createElement('div');
  el.className = `fade-up max-w-sm px-4 py-3 rounded-xl border text-sm shadow-lg
                  ${colors[type] || colors.info}`;
  el.textContent = message;
  $('#toasts').appendChild(el);

  setTimeout(() => {
    el.style.transition = 'opacity .3s, transform .3s';
    el.style.opacity = '0';
    el.style.transform = 'translateX(12px)';
    setTimeout(() => el.remove(), 300);
  }, durationMs);
}

/** Matnni vaqtincha "Nusxa olindi" qilib ko'rsatadi. */
function flashButton(btn, label = '✓') {
  const original = btn.innerHTML;
  btn.innerHTML = label;
  setTimeout(() => { btn.innerHTML = original; }, 1200);
}

/* =============================================================================
 * 3. API QATLAMI
 * ========================================================================== */

/**
 * Oddiy JSON so'rov.
 * Xato bo'lsa — serverning `detail` maydonini o'qib, tushunarli xato beradi.
 */
async function api(path, { method = 'GET', body, isForm = false } = {}) {
  const options = { method, headers: {} };

  if (body && !isForm) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  } else if (isForm) {
    options.body = body; // FormData — Content-Type'ni brauzer o'zi qo'yadi
  }

  const response = await fetch(path, options);

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const data = await response.json();
      detail = data.detail || detail;
    } catch { /* JSON emas — standart xabar qoladi */ }
    throw new Error(detail);
  }

  const contentType = response.headers.get('content-type') || '';
  return contentType.includes('application/json') ? response.json() : response;
}

const API = {
  health:        () => api('/api/health'),
  summary:       () => api('/api/progress/summary'),
  skills:        () => api('/api/progress/skills'),
  plan:          () => api('/api/progress/plan'),
  mistakes:      () => api('/api/progress/mistakes?limit=30'),
  vocabulary:    () => api('/api/progress/vocabulary?limit=200'),
  dueVocabulary: () => api('/api/progress/vocabulary/due?limit=20'),
  systemPrompt:  () => api('/api/ai/system-prompt'),
  reviewWord:    (id, quality) =>
    api(`/api/progress/vocabulary/${id}/review`, { method: 'POST', body: { quality } }),
  saveTest:      (payload, answers, durationSeconds) =>
    api('/api/progress/tests', {
      method: 'POST',
      body: {
        conversation_id: state.conversationId,
        payload,
        user_answers: answers,
        duration_seconds: durationSeconds ?? null,
      },
    }),
};

/* =============================================================================
 * 4. NDJSON OQIM O'QUVCHI
 * ========================================================================== */

/**
 * Serverdan kelayotgan NDJSON oqimini bo'laklab o'qiydi.
 *
 * Nega `fetch` + `ReadableStream`, `EventSource` emas?
 *   EventSource faqat GET so'rovlarini qo'llaydi, bizga esa POST kerak
 *   (suhbat tarixi va sozlamalar yuboriladi).
 *
 * @param {string} path
 * @param {object} body
 * @param {(event: object) => void} onEvent — har bir qator uchun chaqiriladi
 */
async function streamNDJSON(path, body, onEvent) {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const data = await response.json();
      detail = data.detail || detail;
    } catch { /* ignore */ }
    throw new Error(detail);
  }
  if (!response.body) throw new Error('Brauzer oqimni qo\'llab-quvvatlamaydi.');

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    // `stream: true` — ko'p baytli belgi (o', g') bo'linib kelishi mumkin.
    buffer += decoder.decode(value, { stream: true });

    // To'liq qatorlarni ajratib olamiz.
    let newlineIndex;
    while ((newlineIndex = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, newlineIndex).trim();
      buffer = buffer.slice(newlineIndex + 1);
      if (!line) continue;
      try {
        onEvent(JSON.parse(line));
      } catch (err) {
        console.error('Buzuq NDJSON qatori:', line, err);
      }
    }
  }

  // Oxirgi qator (agar \n bilan tugamagan bo'lsa).
  const tail = buffer.trim();
  if (tail) {
    try { onEvent(JSON.parse(tail)); } catch { /* ignore */ }
  }
}

/* =============================================================================
 * 5. CHAT KO'RSATISH
 * ========================================================================== */

function scrollToBottom() {
  const box = $('#messages');
  box.scrollTop = box.scrollHeight;
}

/** Foydalanuvchi xabarini qo'shadi. */
function appendUserMessage(text, isVoice = false) {
  const el = document.createElement('div');
  el.className = 'fade-up flex justify-end';
  el.innerHTML = `
    <div class="max-w-[85%] sm:max-w-[70%]">
      <div class="bg-brand-600 text-white rounded-2xl rounded-br-md px-4 py-2.5
                  text-sm leading-relaxed whitespace-pre-wrap break-words">
        ${escapeHtml(text)}
      </div>
      <div class="text-[10px] text-slate-600 text-right mt-1 pr-1">
        ${isVoice ? '🎤 ovoz orqali' : ''}
      </div>
    </div>`;
  $('#messages').appendChild(el);
  scrollToBottom();
  return el;
}

/** Bo'sh assistant xabar konteynerini yaratadi (keyin to'ldiriladi). */
function createAssistantMessage() {
  const wrapper = document.createElement('div');
  wrapper.className = 'fade-up flex gap-2.5';

  wrapper.innerHTML = `
    <div class="shrink-0 w-8 h-8 rounded-lg bg-accent-500/20 flex items-center
                justify-center text-base">🎓</div>
    <div class="min-w-0 flex-1 max-w-[90%]">
      <div class="content prose-ai text-[15px] leading-relaxed text-slate-200
                  break-words"></div>
      <div class="typing flex items-center gap-0.5 mt-1.5">
        <span></span><span></span><span></span>
      </div>
      <div class="actions hidden mt-2 gap-1.5">
        <button class="act-speak text-[11px] px-2 py-1 rounded-md bg-ink-700
                       hover:bg-ink-600 text-slate-400 transition" title="Tinglash">
          🔊 Tinglash
        </button>
        <button class="act-copy text-[11px] px-2 py-1 rounded-md bg-ink-700
                       hover:bg-ink-600 text-slate-400 transition" title="Nusxa olish">
          📋 Nusxa
        </button>
      </div>
    </div>`;

  $('#messages').appendChild(wrapper);
  scrollToBottom();
  return wrapper;
}

/** Assistant xabariga matn bo'lagini qo'shadi (streaming). */
function appendAssistantText(element, delta, rawRef) {
  rawRef.text += delta;
  const content = $('.content', element);
  content.innerHTML = renderMarkdown(rawRef.text);
  scrollToBottom();
}

/**
 * Yozish tugagan — indikatorni o'chirib, amallar tugmalarini ko'rsatadi.
 *
 * IDEMPOTENT: `done` hodisasi va `finally` bloki ikkalasi ham chaqiradi.
 * Busiz tugmalarga ikki marta tinglovchi ulanib, "Tinglash" bosilganda
 * ijro darhol to'xtab qolardi.
 */
function finishAssistantMessage(element, rawRef) {
  if (element.dataset.finished === '1') return;
  element.dataset.finished = '1';

  const typing = $('.typing', element);
  if (typing) typing.remove();

  const actions = $('.actions', element);
  if (actions) {
    actions.classList.remove('hidden');
    actions.classList.add('flex');

    $('.act-speak', actions).addEventListener('click', (event) => {
      speakText(rawRef.text, event.currentTarget);
    });

    $('.act-copy', actions).addEventListener('click', async (event) => {
      try {
        await navigator.clipboard.writeText(rawRef.text);
        flashButton(event.currentTarget);
      } catch {
        toast('Nusxa olish imkonsiz (brauzer ruxsati kerak).', 'warn');
      }
    });
  }
}

/** Xato xabarini ko'rsatadi. */
function appendErrorMessage(message) {
  const el = document.createElement('div');
  el.className = 'fade-up flex gap-2.5';
  el.innerHTML = `
    <div class="shrink-0 w-8 h-8 rounded-lg bg-bad/20 flex items-center
                justify-center text-base">⚠️</div>
    <div class="flex-1 bg-bad/10 border border-bad/25 rounded-xl px-4 py-3
                text-sm text-bad/90 leading-relaxed">
      ${escapeHtml(message)}
    </div>`;
  $('#messages').appendChild(el);
  scrollToBottom();
}

/* =============================================================================
 * 6. TEST KOMPONENTLARI
 * ========================================================================== */

/**
 * Dars blokini (`[[LESSON]]`) MATN ko'rinishida yozadi.
 *
 * Nega to'liq kartochka emas? Bu eski UI — u bosqichma-bosqich
 * almashtirilmoqda (`web/` dagi React ilovasi `LessonCard` bilan).
 * Lekin kontent YO'QOLMASLIGI kerak: system prompt endi modeldan dars
 * blokini so'raydi, va bu yerda uni e'tiborsiz qoldirsak, o'quvchi
 * savoliga javobning katta qismini ko'rmay qolardi.
 *
 * Shu sababli dars markdown sifatida qo'shiladi — u `renderMarkdown`
 * orqali o'tadi, ya'ni qalin/kursiv/ro'yxat ishlaydi.
 *
 * @param {object} data — backend tekshirgan dars JSON'i
 * @returns {string} markdown matn
 */
function renderLessonAsText(data) {
  const parts = [];

  const topic = (data.topic || '').trim();
  parts.push(`📘 **${topic || 'Dars'}**`);

  if (data.hook_uz) parts.push(data.hook_uz);
  if (data.rule_uz) parts.push(`**Qoida.** ${data.rule_uz}`);

  const examples = data.examples || [];
  if (examples.length) {
    const lines = examples
      .map((ex) => {
        if (typeof ex === 'string') return `- ${ex}`;
        const note = ex.note_uz ? ` — ${ex.note_uz}` : '';
        const uz = ex.uz ? ` (${ex.uz})` : '';
        return `- ${ex.en}${uz}${note}`;
      })
      .join('\n');
    parts.push(`**Misollar**\n${lines}`);
  }

  // Eslab qolish savollari — bu yerda FAQAT matn. Interaktiv testni
  // qayta chizish eski UI'da ikkinchi baholash yo'lini ochardi, va
  // CLAUDE.md dagi "bitta tekshiruv qoidasi" invarianti buzilardi.
  const recall = data.recall || {};
  const questions = recall.questions || [];
  if (questions.length) {
    const lines = questions.map((q) => `- ${q.prompt}`).join('\n');
    parts.push(`**${recall.title || 'Tekshirib ko\'ramiz'}**\n${lines}`);
  }

  if (data.mnemonic_uz) parts.push(`🔑 **Eslab qolish.** ${data.mnemonic_uz}`);
  if (data.pitfall_uz) parts.push(`⚠️ **Odatiy xato.** ${data.pitfall_uz}`);

  return parts.join('\n\n');
}

/**
 * Testni chat oqimida chizadi.
 * @param {object} payload — backend tekshirgan va normallashtirgan test JSON'i
 */
function renderTest(payload) {
  const testId = `test-${++state.testCounter}`;
  const questions = payload.questions || [];

  const wrapper = document.createElement('div');
  wrapper.className = 'fade-up flex gap-2.5';
  wrapper.dataset.testId = testId;

  wrapper.innerHTML = `
    <div class="shrink-0 w-8 h-8 rounded-lg bg-brand-500/20 flex items-center
                justify-center text-base">📝</div>
    <div class="flex-1 min-w-0 bg-ink-800 border border-brand-500/25 rounded-2xl
                overflow-hidden">

      <!-- Sarlavha -->
      <div class="px-4 py-3 bg-brand-500/10 border-b border-brand-500/20">
        <div class="flex items-center gap-2 flex-wrap">
          <h3 class="font-semibold text-white text-sm">${escapeHtml(payload.title || 'Test')}</h3>
          ${payload.skill ? `<span class="text-[10px] px-2 py-0.5 rounded-full
            bg-ink-700 text-slate-400">${escapeHtml(payload.skill)}</span>` : ''}
          ${payload.difficulty ? `<span class="text-[10px] px-2 py-0.5 rounded-full
            bg-accent-500/20 text-accent-400">${escapeHtml(payload.difficulty)}</span>` : ''}
        </div>
        <p class="text-[11px] text-slate-500 mt-1">
          ${questions.length} ta savol · javoblaringizni belgilab, «Tekshirish»ni bosing
        </p>
      </div>

      <!-- Savollar -->
      <div class="questions p-4 space-y-5"></div>

      <!-- Natija -->
      <div class="result hidden px-4 py-3 border-t border-ink-600"></div>

      <!-- Amallar -->
      <div class="actions px-4 py-3 border-t border-ink-600 flex items-center gap-2 flex-wrap">
        <button class="check-btn px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-500
                       text-white text-sm font-medium transition">
          Tekshirish
        </button>
        <button class="retry-btn hidden px-4 py-2 rounded-lg bg-ink-700 hover:bg-ink-600
                       text-slate-300 text-sm transition">
          Qaytadan
        </button>
        <button class="explain-btn hidden px-4 py-2 rounded-lg bg-accent-500/20
                       hover:bg-accent-500/30 text-accent-400 text-sm transition">
          🎓 Xatolarni tahlil qil
        </button>
      </div>
    </div>`;

  // Savollarni chizamiz.
  const container = $('.questions', wrapper);
  questions.forEach((q, index) => {
    container.appendChild(renderQuestion(q, index + 1, testId));
  });

  $('#messages').appendChild(wrapper);
  scrollToBottom();

  const testState = { payload, element: wrapper, submitted: false, startedAt: Date.now() };
  state.tests.set(testId, testState);

  wireTestActions(testId, testState);
  return wrapper;
}

/** Savol turiga qarab tegishli komponentni qaytaradi. */
function renderQuestion(q, number, testId) {
  const box = document.createElement('div');
  box.className = 'question';
  box.dataset.qid = q.id;
  box.dataset.kind = q.kind;

  const header = `
    <div class="flex items-start gap-2 mb-2.5">
      <span class="shrink-0 w-5 h-5 rounded-md bg-ink-700 text-slate-400 text-[11px]
                   flex items-center justify-center font-medium mt-0.5">${number}</span>
      <p class="text-sm text-slate-200 leading-relaxed flex-1">${escapeHtml(q.prompt)}</p>
    </div>`;

  const renderers = {
    multiple_choice: renderMultipleChoice,
    fill_blank:      renderFillBlank,
    true_false:      renderTrueFalse,
    short_answer:    renderShortAnswer,
    drag_drop:       renderDragDrop,
  };

  const render = renderers[q.kind] || renderShortAnswer;
  box.innerHTML = header + render(q, testId);
  return box;
}

/* ---------- multiple_choice: radio tugmalar ---------- */

function renderMultipleChoice(q, testId) {
  const options = q.options || [];
  const items = options.map((opt, i) => `
    <label class="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-ink-700/60
                  hover:bg-ink-700 cursor-pointer transition border border-transparent
                  has-[:checked]:border-brand-500 has-[:checked]:bg-brand-500/10">
      <input type="radio" name="${testId}-q${q.id}" value="${escapeHtml(opt)}"
             class="accent-brand-500 shrink-0">
      <span class="text-sm text-slate-300">
        <span class="text-slate-500 mr-1">${String.fromCharCode(65 + i)}.</span>${escapeHtml(opt)}
      </span>
    </label>`).join('');

  return `<div class="space-y-1.5 ml-7">${items}</div>`;
}

/* ---------- fill_blank: matn maydoni ---------- */

function renderFillBlank(q, testId) {
  return `
    <div class="ml-7">
      <input type="text" id="${testId}-q${q.id}" autocomplete="off" spellcheck="false"
             placeholder="Javobingizni yozing…"
             class="w-full sm:w-72 bg-ink-700 border border-ink-600 rounded-lg px-3 py-2
                    text-sm text-slate-200 placeholder-slate-500
                    focus:outline-none focus:border-brand-500 focus:ring-1
                    focus:ring-brand-500/30 transition">
    </div>`;
}

/* ---------- true_false: ikkita tugma ---------- */

function renderTrueFalse(q, testId) {
  const btn = (value, label, icon, color) => `
    <label class="flex-1 sm:flex-none">
      <input type="radio" name="${testId}-q${q.id}" value="${value}" class="peer sr-only">
      <div class="px-5 py-2 rounded-lg bg-ink-700 border border-ink-600 cursor-pointer
                  text-sm text-slate-300 text-center transition
                  peer-checked:border-${color} peer-checked:bg-${color}/10
                  peer-checked:text-${color} hover:bg-ink-600">
        ${icon} ${label}
      </div>
    </label>`;

  return `<div class="flex gap-2 ml-7">
    ${btn('true', "To'g'ri", '✓', 'good')}
    ${btn('false', "Noto'g'ri", '✗', 'bad')}
  </div>`;
}

/* ---------- short_answer: katta matn maydoni ---------- */

function renderShortAnswer(q, testId) {
  return `
    <div class="ml-7">
      <textarea id="${testId}-q${q.id}" rows="2" spellcheck="false"
                placeholder="Javobingizni yozing…"
                class="w-full bg-ink-700 border border-ink-600 rounded-lg px-3 py-2
                       text-sm text-slate-200 placeholder-slate-500 resize-y
                       focus:outline-none focus:border-brand-500 focus:ring-1
                       focus:ring-brand-500/30 transition"></textarea>
    </div>`;
}

/* ---------- drag_drop: sudrab tashlash (+ bosish bilan ham ishlaydi) ---------- */

function renderDragDrop(q, testId) {
  const items = q.items || [];
  const targets = q.targets || [];

  const itemChips = items.map((item) => `
    <div class="drag-item px-3 py-1.5 rounded-lg bg-ink-600 border border-ink-600
                hover:border-brand-500 text-sm text-slate-200 transition"
         draggable="true" data-item-id="${escapeHtml(item.id)}"
         data-test="${testId}" data-qid="${q.id}">
      ${escapeHtml(item.text)}
    </div>`).join('');

  const targetZones = targets.map((target) => `
    <div class="flex items-center gap-3">
      <div class="drop-zone flex-1 min-h-[42px] rounded-lg border-2 border-dashed
                  border-ink-600 px-3 py-2 flex items-center transition"
           data-target-id="${escapeHtml(target.id)}"
           data-test="${testId}" data-qid="${q.id}">
        <span class="text-xs text-slate-600">bu yerga tashlang</span>
      </div>
      <div class="w-1/2 text-sm text-slate-400 shrink-0">${escapeHtml(target.label)}</div>
    </div>`).join('');

  return `
    <div class="ml-7 space-y-3" data-drag-root="${testId}-${q.id}">
      <div class="flex flex-wrap gap-2 p-2.5 rounded-lg bg-ink-900/50 min-h-[46px]"
           data-item-pool="${testId}-${q.id}">
        ${itemChips}
      </div>
      <div class="space-y-2">${targetZones}</div>
      <p class="text-[11px] text-slate-600">
        So'zni sudrab tashlang yoki bosing (avval so'z, keyin ma'no).
      </p>
    </div>`;
}

/* =============================================================================
 * 7. JAVOBLARNI YIG'ISH VA TEKSHIRISH
 * ========================================================================== */

/**
 * drag_drop javoblarini yig'adi: {itemId: targetId}
 * Har bir drop zonadagi `data-item-id` dan o'qiladi.
 */
function collectDragDrop(testId, qid) {
  const assignment = {};
  $$(`.drop-zone[data-test="${testId}"][data-qid="${qid}"]`).forEach((zone) => {
    const itemId = zone.dataset.itemId;
    if (itemId) assignment[itemId] = zone.dataset.targetId;
  });
  return assignment;
}

/** Bitta test uchun barcha javoblarni yig'adi. */
function collectAnswers(testId) {
  const testState = state.tests.get(testId);
  if (!testState) return {};

  const answers = {};
  for (const q of testState.payload.questions || []) {
    switch (q.kind) {
      case 'multiple_choice':
      case 'true_false': {
        const checked = $(`input[name="${testId}-q${q.id}"]:checked`);
        if (!checked) { answers[q.id] = null; break; }
        answers[q.id] = q.kind === 'true_false' ? checked.value === 'true' : checked.value;
        break;
      }
      case 'fill_blank':
      case 'short_answer': {
        const input = document.getElementById(`${testId}-q${q.id}`);
        answers[q.id] = input ? input.value.trim() || null : null;
        break;
      }
      case 'drag_drop':
        answers[q.id] = collectDragDrop(testId, q.id);
        break;
      default:
        answers[q.id] = null;
    }
  }
  return answers;
}

/** Backend bilan bir xil normallashtirish (crud._normalize). */
function normalizeAnswer(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'object') {
    return Object.keys(value).sort().map((k) => `${k}=${value[k]}`).join('|');
  }
  return String(value).trim().toLowerCase();
}

/** Backend bilan bir xil tekshirish mantig'i (crud.check_answer). */
/**
 * Javobni taqqoslanadigan to'plamga aylantiradi (`multi_select` uchun).
 * "a|b" ko'rinishidagi javob ham qabul qilinadi.
 */
function answerSet(value) {
  const items = Array.isArray(value)
    ? value
    : value === null || value === undefined
      ? []
      : String(value).split('|');

  const set = new Set();
  for (const item of items) {
    const key = normalizeAnswer(item);
    if (key) set.add(key);
  }
  return set;
}

/** Ikki to'plam aynan tengmi (tartib muhim emas). */
function setsEqual(a, b) {
  if (a.size !== b.size) return false;
  for (const item of a) if (!b.has(item)) return false;
  return true;
}

function checkAnswer(kind, given, expected) {
  if (given === null || given === undefined) return false;

  // IELTS Listening "Choose TWO letters": javob — to'plam.
  // `backend/crud.py` va `web/src/features/quiz/grade.ts` bilan bir xil.
  if (kind === 'multi_select') {
    const givenSet = answerSet(given);
    return givenSet.size > 0 && setsEqual(givenSet, answerSet(expected));
  }

  if (kind === 'drag_drop') {
    return normalizeAnswer(given) === normalizeAnswer(expected);
  }

  if (kind === 'short_answer') {
    const keywords = Array.isArray(expected) ? expected : String(expected).split('|');
    const text = normalizeAnswer(given);
    const hits = keywords.filter((kw) => text.includes(normalizeAnswer(kw))).length;
    return hits / Math.max(1, keywords.length) >= 0.6;
  }

  // Massiv — muqobil javoblar ("30 / thirty"): biri yetarli.
  const alternatives = Array.isArray(expected) ? expected : [expected];
  const text = normalizeAnswer(given);
  return alternatives.some((alt) => text === normalizeAnswer(alt));
}

/** Testni tekshiradi: mahalliy baho + serverga saqlash. */
async function submitTest(testId) {
  const testState = state.tests.get(testId);
  if (!testState || testState.submitted) return;

  const answers = collectAnswers(testId);
  const questions = testState.payload.questions || [];

  const answeredCount = Object.values(answers).filter(
    (a) => a !== null && !(typeof a === 'object' && Object.keys(a).length === 0)
  ).length;

  if (answeredCount === 0) {
    toast('Avval javoblaringizni belgilang.', 'warn');
    return;
  }

  // --- Mahalliy baholash (darhol natija ko'rsatish uchun) ---
  let correctCount = 0;
  const details = questions.map((q) => {
    const given = answers[q.id];
    const isCorrect = checkAnswer(q.kind, given, q.answer);
    if (isCorrect) correctCount += 1;
    return { q, given, isCorrect };
  });

  const total = questions.length;
  const percent = total ? Math.round((correctCount / total) * 1000) / 10 : 0;

  // --- Har bir savolga vizual belgi ---
  $$('.question', testState.element).forEach((box) => {
    // Matn sifatida solishtiramiz: model `id` ni ba'zan son, ba'zan
    // satr sifatida beradi — `Number()` ishlatilsa mos kelmay qolardi.
    const detail = details.find((d) => String(d.q.id) === box.dataset.qid);
    if (!detail) return;

    box.classList.add('rounded-lg', 'p-2', '-m-2');
    box.classList.add(detail.isCorrect ? 'bg-good/5' : 'bg-bad/5');

    const mark = document.createElement('div');
    mark.className = `answer-mark mt-2 ml-7 text-xs rounded-lg px-3 py-2 border
      ${detail.isCorrect
        ? 'bg-good/10 border-good/25 text-good'
        : 'bg-bad/10 border-bad/25 text-bad'}`;
    mark.innerHTML = `
      <div class="font-medium mb-0.5">
        ${detail.isCorrect ? "✓ To'g'ri" : '✗ Xato'}
      </div>
      ${!detail.isCorrect ? `<div class="text-slate-400 mb-1">
        To'g'ri javob: <span class="text-good font-medium">${
          escapeHtml(formatAnswer(detail.q.answer))}</span>
      </div>` : ''}
      ${detail.q.explanation_uz ? `<div class="text-slate-400 leading-relaxed">
        ${escapeHtml(detail.q.explanation_uz)}</div>` : ''}`;
    box.appendChild(mark);

    // Kiritish maydonlarini bloklaymiz.
    $$('input, textarea', box).forEach((el) => { el.disabled = true; });
  });

  testState.submitted = true;
  testState.details = details;

  // --- Natija paneli ---
  const resultBox = $('.result', testState.element);
  const passed = percent >= 75;
  resultBox.className = `result px-4 py-3 border-t border-ink-600
    ${passed ? 'bg-good/10' : 'bg-warn/10'}`;
  resultBox.innerHTML = `
    <div class="flex items-center gap-3 flex-wrap">
      <span class="text-2xl">${percent >= 90 ? '🏆' : passed ? '👍' : '💪'}</span>
      <div>
        <div class="text-sm font-semibold ${passed ? 'text-good' : 'text-warn'}">
          ${correctCount} / ${total} to'g'ri · ${percent}%
        </div>
        <div class="text-[11px] text-slate-500" data-band></div>
      </div>
    </div>`;

  // --- Tugmalar ---
  $('.check-btn', testState.element).classList.add('hidden');
  $('.retry-btn', testState.element).classList.remove('hidden');
  $('.explain-btn', testState.element).classList.remove('hidden');

  // --- Serverga saqlash ---
  try {
    const durationSeconds = Math.round((Date.now() - testState.startedAt) / 1000);
    const saved = await API.saveTest(testState.payload, answers, durationSeconds);
    const bandEl = $('[data-band]', resultBox);
    if (bandEl && saved.band_estimate) {
      bandEl.textContent = `Taxminiy band: ${saved.band_estimate} · ${saved.message || ''}`;
    }
    loadProgress(); // statistikani yangilaymiz
  } catch (err) {
    toast(`Natija saqlanmadi: ${err.message}`, 'error');
  }

  scrollToBottom();
}

/** Javobni o'qish uchun qulay ko'rinishga keltiradi. */
function formatAnswer(answer) {
  if (answer === null || answer === undefined) return '—';
  if (typeof answer === 'boolean') return answer ? "To'g'ri" : "Noto'g'ri";
  if (typeof answer === 'object') {
    return Object.entries(answer).map(([k, v]) => `${k} → ${v}`).join(', ');
  }
  return String(answer);
}

/** Test tugmalarini ulaydi. */
function wireTestActions(testId, testState) {
  $('.check-btn', testState.element)
    .addEventListener('click', () => submitTest(testId));

  $('.retry-btn', testState.element).addEventListener('click', () => {
    testState.submitted = false;
    // Vizual belgilarni olib tashlaymiz.
    $$('.question', testState.element).forEach((box) => {
      box.classList.remove('bg-good/5', 'bg-bad/5', 'rounded-lg', 'p-2', '-m-2');
      const mark = $('.answer-mark', box);
      if (mark) mark.remove();
      $$('input, textarea', box).forEach((el) => {
        el.disabled = false;
        if (el.type === 'radio' || el.type === 'checkbox') el.checked = false;
        else el.value = '';
      });
    });
    // drag_drop: hamma so'zni havzaga qaytaramiz.
    resetDragDrop(testState.element);
    $('.result', testState.element).className = 'result hidden';
    $('.check-btn', testState.element).classList.remove('hidden');
    $('.retry-btn', testState.element).classList.add('hidden');
    $('.explain-btn', testState.element).classList.add('hidden');
  });

  $('.explain-btn', testState.element).addEventListener('click', () => {
    const wrong = (testState.details || []).filter((d) => !d.isCorrect);
    if (!wrong.length) {
      toast("Barcha javoblar to'g'ri — tahlil qiladigan narsa yo'q! 🎉", 'success');
      return;
    }
    const list = wrong.map((d) =>
      `- "${d.q.prompt}" → men "${formatAnswer(d.given)}" dedim, to'g'risi "${formatAnswer(d.q.answer)}"`
    ).join('\n');

    $('#input').value =
      `Testda ${wrong.length} ta xato qildim:\n${list}\n\n` +
      `Shu xatolarni tahlil qilib, qaysi mavzularni takrorlashim kerakligini ayt.`;
    autoGrow($('#input'));
    $('#input').focus();
  });
}

/** drag_drop: barcha so'zlarni havzaga qaytaradi. */
function resetDragDrop(scope) {
  $$('.drop-zone', scope).forEach((zone) => returnItemToPool(zone));
}

/** So'z chipiga sudrash va bosish hodisalarini ulaydi. */
function attachDragHandlers(chip) {
  chip.addEventListener('dragstart', (event) => {
    event.dataTransfer.setData('text/plain', chip.dataset.itemId);
    event.dataTransfer.effectAllowed = 'move';
    chip.classList.add('dragging');
  });

  chip.addEventListener('dragend', () => chip.classList.remove('dragging'));

  // Bosish orqali tanlash (mobil va qulaylik uchun).
  chip.addEventListener('click', () => {
    const alreadySelected = chip.classList.contains('selected');
    // Boshqa tanlanganlarni olib tashlaymiz (bitta faol tanlov).
    $$('.drag-item.selected').forEach((el) => el.classList.remove('selected'));
    if (!alreadySelected) chip.classList.add('selected');
  });
}

/** Drop zonasiga tashlash hodisalarini ulaydi. */
function attachDropHandlers(zone) {
  zone.addEventListener('dragover', (event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    zone.classList.add('over');
  });

  zone.addEventListener('dragleave', () => zone.classList.remove('over'));

  zone.addEventListener('drop', (event) => {
    event.preventDefault();
    zone.classList.remove('over');
    const itemId = event.dataTransfer.getData('text/plain');
    if (itemId) placeItemInZone(zone, itemId);
  });

  // Bosish: tanlangan so'zni shu zonaga joylashtiradi.
  zone.addEventListener('click', () => {
    const selected = $('.drag-item.selected');
    if (!selected) {
      // Tanlov yo'q — zonadagi so'zni havzaga qaytaramiz.
      if (zone.dataset.itemId) returnItemToPool(zone);
      return;
    }
    placeItemInZone(zone, selected.dataset.itemId, selected);
  });
}

/** So'zni havdadan drop zonaga joylashtiradi. */
function placeItemInZone(zone, itemId, sourceChip = null) {
  // Chip'ni FAQAT shu savol doirasida qidiramiz: turli testlarda bir xil
  // `item.id` (masalan "i1") bo'lishi mumkin — global qidiruv begona
  // testning so'zini olib qo'yardi.
  const root = zone.closest('[data-drag-root]');
  const chip = sourceChip
    || (root ? $(`.drag-item[data-item-id="${CSS.escape(itemId)}"]`, root) : null);
  if (!chip) return;

  // Zonada allaqachon so'z bo'lsa — uni havzaga qaytaramiz.
  if (zone.dataset.itemId) returnItemToPool(zone);

  zone.dataset.itemId = itemId;
  zone.dataset.itemText = chip.textContent.trim();
  zone.classList.add('filled');
  zone.innerHTML = '';
  zone.appendChild(chip);
  chip.classList.remove('selected');
  chip.setAttribute('draggable', 'false');
}

/** Zonadagi so'zni havzaga qaytaradi. */
function returnItemToPool(zone) {
  const itemId = zone.dataset.itemId;
  if (!itemId) return;

  const root = zone.closest('[data-drag-root]');
  const pool = root ? $('[data-item-pool]', root) : null;
  const chip = root
    ? $(`.drag-item[data-item-id="${CSS.escape(itemId)}"]`, root)
    : null;

  if (chip && pool) {
    pool.appendChild(chip);
    chip.setAttribute('draggable', 'true');
    chip.classList.remove('selected');
  }

  delete zone.dataset.itemId;
  delete zone.dataset.itemText;
  zone.classList.remove('filled');
  zone.innerHTML = '<span class="text-xs text-slate-600">bu yerga tashlang</span>';
}

/** Testdagi barcha drag&drop komponentlarini ishga tushiradi. */
function initDragDrop(scope = document) {
  $$('.drag-item', scope).forEach(attachDragHandlers);
  $$('.drop-zone', scope).forEach(attachDropHandlers);
}

/* =============================================================================
 * 8. OVOZ — STT (yozib olish) va TTS (tinglash)
 * ========================================================================== */

/* ---------------------------------------------------------------- Yozib olish */

/** Mikrofon ruxsatini so'rab, yozishni boshlaydi. */
async function startRecording() {
  if (state.recorder) return;

  if (!navigator.mediaDevices?.getUserMedia) {
    toast('Brauzer mikrofonni qo\'llab-quvvatlamaydi. HTTPS yoki localhost kerak.', 'error');
    return;
  }
  if (typeof MediaRecorder === 'undefined') {
    toast('Brauzer ovoz yozishni qo\'llab-quvvatlamaydi.', 'error');
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });

    // Brauzer qo'llab-quvvatlaydigan formatni tanlaymiz.
    // Whisper/PyAV webm va ogg'ni o'qiydi.
    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
    const mimeType = candidates.find((t) => MediaRecorder.isTypeSupported(t));

    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    state.recorder = recorder;
    state.recordStream = stream;
    state.recordChunks = [];

    recorder.addEventListener('dataavailable', (event) => {
      if (event.data && event.data.size > 0) state.recordChunks.push(event.data);
    });

    recorder.addEventListener('stop', onRecordingStopped);
    recorder.start();

    // --- UI ---
    $('#mic-btn').classList.add('recording', 'bg-bad', 'text-white');
    $('#mic-btn').classList.remove('bg-ink-700');
    showVoiceStatus('Yozib olinmoqda… Gapiring.');

    // Xavfsizlik: juda uzoq yozishni avtomatik to'xtatamiz.
    state.recordTimer = setTimeout(() => {
      if (state.recorder) stopRecording();
    }, CONFIG.maxRecordMs);

  } catch (err) {
    console.error(err);
    const message = err.name === 'NotAllowedError'
      ? 'Mikrofonga ruxsat berilmadi. Brauzer sozlamalaridan ruxsat bering.'
      : `Mikrofonni ochib bo'lmadi: ${err.message}`;
    toast(message, 'error', 6000);
    resetRecordingUI();
  }
}

/** Yozishni to'xtatadi (natija `onRecordingStopped` da qayta ishlanadi). */
function stopRecording() {
  if (state.recorder && state.recorder.state !== 'inactive') {
    state.recorder.stop();
  }
  clearTimeout(state.recordTimer);
  state.recordTimer = null;
}

/** Yozish to'xtagach: audioni serverga yuborib, matnni oladi. */
async function onRecordingStopped() {
  const chunks = state.recordChunks;
  const mimeType = state.recorder?.mimeType || 'audio/webm';
  const cancelled = state.recordCancelled;

  // Resurslarni bo'shatamiz.
  state.recordStream?.getTracks().forEach((t) => t.stop());
  state.recorder = null;
  state.recordStream = null;
  state.recordChunks = [];
  state.recordCancelled = false;

  // Foydalanuvchi o'zi bekor qildi — hech narsa demaymiz.
  if (cancelled) {
    resetRecordingUI();
    return;
  }

  if (!chunks.length) {
    resetRecordingUI();
    toast('Ovoz yozilmadi.', 'warn');
    return;
  }

  const blob = new Blob(chunks, { type: mimeType });
  // Juda qisqa yozuv (masalan, tasodifiy bosish) — yubormaymiz.
  if (blob.size < 2000) {
    resetRecordingUI();
    toast('Juda qisqa — qaytadan urinib ko\'ring.', 'warn');
    return;
  }

  showVoiceStatus('Matnga aylantirilmoqda…', true);

  try {
    const form = new FormData();
    form.append('file', blob, 'recording.webm');

    const result = await api('/api/voice/stt', { method: 'POST', body: form, isForm: true });

    resetRecordingUI();

    if (!result.text) {
      toast("Ovoz eshitildi, lekin so'z aniqlanmadi. Qaytadan urinib ko'ring.", 'warn');
      return;
    }

    // Matnni kiritish maydoniga qo'yib, darhol yuboramiz.
    sendMessage(result.text, {
      isVoice: true,
      confidence: result.language_probability,
    });

  } catch (err) {
    resetRecordingUI();
    toast(`Ovozni matnga aylantirib bo'lmadi: ${err.message}`, 'error', 6000);
  }
}

/** Yozishni bekor qiladi (natijani yubormaydi). */
function cancelRecording() {
  // Bayroq `onRecordingStopped` ga "jimgina to'xta" deb aytadi —
  // aks holda bekor qilganda ham "Ovoz yozilmadi" ogohlantirishi chiqardi.
  state.recordCancelled = true;
  if (state.recorder) stopRecording();
  resetRecordingUI();
}

function showVoiceStatus(text, busy = false) {
  const box = $('#voice-status');
  box.classList.remove('hidden');
  box.classList.add('flex');
  $('#voice-status-text').textContent = text;
  $('#voice-cancel').classList.toggle('hidden', busy);
}

function resetRecordingUI() {
  clearTimeout(state.recordTimer);
  state.recordTimer = null;

  const btn = $('#mic-btn');
  btn.classList.remove('recording', 'bg-bad', 'text-white');
  btn.classList.add('bg-ink-700');

  $('#voice-status').classList.add('hidden');
  $('#voice-status').classList.remove('flex');
}

/* ------------------------------------------------------------------- Tinglash */

/**
 * Matn tilini taxmin qiladi (TTS ovozi uchun).
 * Oddiy evristika: o'zbekcha so'zlar va harflar bo'lsa — "uz".
 */
function detectLanguage(text) {
  const sample = text.toLowerCase().slice(0, 400);
  const uzMarkers = [
    "o'", "g'", 'ʻ', ' ning ', ' uchun ', ' bilan ', ' haqida ', ' bo\'ladi',
    ' kerak ', ' mumkin ', ' emas ', ' shunday ', ' quyidagi ', ' demak ',
    ' ya\'ni ', ' masalan ', ' javob ', ' savol ', ' e\'tibor ',
  ];
  const hits = uzMarkers.filter((m) => sample.includes(m)).length;
  return hits >= 2 ? 'uz' : 'en';
}

/** Markdown belgilarini olib tashlaydi — ovoz ularni o'qimasligi uchun. */
function stripForSpeech(text) {
  return text
    .replace(/```[\s\S]*?```/g, ' ')     // kod bloklari
    .replace(/`([^`]+?)`/g, '$1')        // inline kod
    .replace(/\*\*(.+?)\*\*/g, '$1')     // qalin
    .replace(/\*(.+?)\*/g, '$1')         // kursiv
    .replace(/^\s*[-•*]\s+/gm, '')       // ro'yxat belgilari
    .replace(/^\s*\d+[.)]\s+/gm, '')     // raqamli ro'yxat
    .replace(/\[\[TEST\]\][\s\S]*?\[\[\/TEST\]\]/g, ' ') // test JSON
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Matnni ovozga aylantirib o'qiydi.
 * Natija keshlanadi — bir xil matn qayta so'ralsa, serverga murojaat qilinmaydi.
 */
async function speakText(text, buttonEl = null) {
  const clean = stripForSpeech(text);
  if (!clean) {
    toast('O\'qish uchun matn yo\'q.', 'warn');
    return;
  }

  // Biror narsa o'qilayotgan bo'lsa — avval to'xtatamiz.
  if (state.speakingElement) {
    const sameButton = state.speakingButton === buttonEl;
    state.speakingElement.pause();
    state.speakingElement = null;
    if (state.speakingButton) state.speakingButton.textContent = '🔊 Tinglash';
    state.speakingButton = null;
    // Aynan shu tugma qayta bosildi -> bu "to'xtatish" degani.
    if (sameButton) return;
  }

  const lang = detectLanguage(clean);
  const cacheKey = `${lang}:${clean.slice(0, 300)}`;

  if (buttonEl) buttonEl.textContent = '⏳';

  try {
    let url = state.ttsCache.get(cacheKey);

    if (!url) {
      const response = await fetch('/api/voice/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: clean.slice(0, 4000),
          lang,
          voice: lang === 'uz' ? CONFIG.voiceUz : CONFIG.voiceEn,
        }),
      });

      if (!response.ok) {
        let detail = `HTTP ${response.status}`;
        try { detail = (await response.json()).detail || detail; } catch { /* ignore */ }
        throw new Error(detail);
      }

      const blob = await response.blob();
      url = URL.createObjectURL(blob);
      state.ttsCache.set(cacheKey, url);
    }

    const audio = new Audio(url);
    state.speakingElement = audio;
    state.speakingButton = buttonEl;

    if (buttonEl) buttonEl.textContent = '⏸ To\'xtatish';

    audio.addEventListener('ended', () => {
      state.speakingElement = null;
      state.speakingButton = null;
      if (buttonEl) buttonEl.textContent = '🔊 Tinglash';
    });

    await audio.play();

  } catch (err) {
    state.speakingElement = null;
    state.speakingButton = null;
    if (buttonEl) buttonEl.textContent = '🔊 Tinglash';
    toast(`Ovoz ijro etilmadi: ${err.message}`, 'error', 6000);
  }
}

/* =============================================================================
 * 9. TARAQQIYOT PANELI
 * ========================================================================== */

/** Ko'nikma nomlarini o'zbekcha ko'rsatish. */
const SKILL_LABELS = {
  vocabulary: 'Lug\'at',
  grammar: 'Grammatika',
  reading: 'O\'qish',
  listening: 'Tinglash',
  writing: 'Yozuv',
  speaking: 'Gapirish',
  sentence_structure: 'Gap tuzilishi',
  fluency: 'Ravonlik',
};

/** Taraqqiyot ma'lumotlarini yuklab, sidebar'ni yangilaydi. */
async function loadProgress() {
  try {
    const [summary, skills, plan] = await Promise.all([
      API.summary(), API.skills(), API.plan(),
    ]);

    // --- Header ---
    $('#student-name').textContent = summary.student_name;
    $('#welcome-name').textContent = summary.student_name;
    $('#level-badge').textContent = summary.level;
    $('#band-badge').textContent = `${summary.estimated_band} → ${summary.target_band}`;

    // --- Statistika ---
    $('#stat-streak').textContent = summary.streak_days;
    $('#stat-tests').textContent = summary.tests_taken;
    $('#stat-vocab').textContent = summary.vocabulary_total;

    // --- Takrorlash eslatmasi ---
    const dueBox = $('#due-banner');
    if (summary.vocabulary_due_today > 0) {
      $('#due-count').textContent = summary.vocabulary_due_today;
      dueBox.classList.remove('hidden');
    } else {
      dueBox.classList.add('hidden');
    }

    renderSkills(skills);
    renderPlan(plan);
    renderWeakAreas(summary.weak_areas);

  } catch (err) {
    console.error('Taraqqiyot yuklanmadi:', err);
  }
}

/** Ko'nikmalar ro'yxatini (aniqlik ko'rsatkichlari bilan) chizadi. */
function renderSkills(skills) {
  const container = $('#skills-list');
  const measured = skills.filter((s) => s.attempts > 0);

  if (!measured.length) {
    container.innerHTML = `<p class="text-xs text-slate-600">
      Hali mashq qilinmagan. Darsni boshlang!</p>`;
    return;
  }

  container.innerHTML = measured
    .sort((a, b) => a.accuracy - b.accuracy)
    .map((s) => {
      const color = s.accuracy >= 75 ? 'bg-good' : s.accuracy >= 50 ? 'bg-warn' : 'bg-bad';
      return `
        <div>
          <div class="flex items-center justify-between text-[11px] mb-1">
            <span class="text-slate-400">${SKILL_LABELS[s.skill] || s.skill}</span>
            <span class="text-slate-500">${s.accuracy}% · ${s.difficulty}</span>
          </div>
          <div class="h-1.5 rounded-full bg-ink-700 overflow-hidden">
            <div class="h-full ${color} rounded-full transition-all duration-500"
                 style="width: ${Math.min(100, s.accuracy)}%"></div>
          </div>
        </div>`;
    })
    .join('');
}

/** 10 kunlik rejani chizadi. */
function renderPlan(plan) {
  const container = $('#plan-list');

  container.innerHTML = plan.map((day) => {
    const icon = day.is_completed ? '✅' : day.is_current ? '▶️' : '○';
    const classes = day.is_current
      ? 'bg-brand-500/10 border-brand-500/30'
      : 'bg-ink-700/40 border-transparent';

    return `
      <div class="flex items-start gap-2 px-2.5 py-2 rounded-lg border ${classes}"
           title="${escapeHtml((day.objectives || []).join(' · '))}">
        <span class="text-xs shrink-0 mt-0.5">${icon}</span>
        <div class="min-w-0">
          <div class="text-[11px] leading-tight ${day.is_completed
            ? 'text-slate-500 line-through' : 'text-slate-300'}">
            ${day.day_number}. ${escapeHtml(day.title)}
          </div>
        </div>
      </div>`;
  }).join('');
}

/** Zaif tomonlar teglarini chizadi. */
function renderWeakAreas(areas) {
  const container = $('#weak-areas');

  if (!areas || !areas.length) {
    container.innerHTML = '<span class="text-xs text-slate-600">Aniqlanmoqda…</span>';
    return;
  }

  container.innerHTML = areas.map((area) => `
    <span class="text-[10px] px-2 py-1 rounded-full bg-bad/10 text-bad/80
                 border border-bad/20">
      ${escapeHtml(area)}
    </span>`).join('');
}

/* =============================================================================
 * 10. MODAL OYNALAR
 * ========================================================================== */

function openModal(title, html) {
  $('#modal-title').textContent = title;
  $('#modal-body').innerHTML = html;
  $('#modal').classList.remove('hidden');
}

function closeModal() {
  $('#modal').classList.add('hidden');
}

/** Xatolar jurnalini ko'rsatadi. */
async function showMistakes() {
  openModal("📕 Xatolar jurnali", '<p class="text-sm text-slate-500">Yuklanmoqda…</p>');
  try {
    const mistakes = await API.mistakes();

    if (!mistakes.length) {
      $('#modal-body').innerHTML =
        '<p class="text-sm text-slate-500">Hali xato yo\'q. Test topshirib ko\'ring!</p>';
      return;
    }

    $('#modal-body').innerHTML = `
      <p class="text-xs text-slate-500 mb-4">
        Oxirgi ${mistakes.length} ta xato. AI keyingi darslarda shularga
        qaratilgan mashqlar tuzadi.
      </p>
      <div class="space-y-3">
        ${mistakes.map((m) => `
          <div class="bg-ink-700/50 rounded-xl p-3.5 border border-ink-600">
            <div class="text-sm text-slate-300 mb-2">${escapeHtml(m.prompt)}</div>
            <div class="flex flex-wrap gap-2 text-[11px] mb-2">
              <span class="px-2 py-1 rounded-md bg-bad/15 text-bad">
                Siz: ${escapeHtml(formatAnswer(m.user_answer))}
              </span>
              <span class="px-2 py-1 rounded-md bg-good/15 text-good">
                To'g'ri: ${escapeHtml(formatAnswer(m.correct_answer))}
              </span>
              ${m.error_category ? `<span class="px-2 py-1 rounded-md bg-ink-600
                text-slate-400">${escapeHtml(m.error_category)}</span>` : ''}
            </div>
            ${m.explanation_uz ? `<div class="text-xs text-slate-500 leading-relaxed">
              ${escapeHtml(m.explanation_uz)}</div>` : ''}
          </div>`).join('')}
      </div>`;
  } catch (err) {
    $('#modal-body').innerHTML =
      `<p class="text-sm text-bad">Yuklab bo'lmadi: ${escapeHtml(err.message)}</p>`;
  }
}

/** Lug'at bankini ko'rsatadi. */
async function showVocabulary() {
  openModal("📚 Lug'at banki", '<p class="text-sm text-slate-500">Yuklanmoqda…</p>');
  try {
    const words = await API.vocabulary();

    if (!words.length) {
      $('#modal-body').innerHTML = `<p class="text-sm text-slate-500">
        Lug'at banki bo'sh. Dars davomida yangi so'zlar avtomatik qo'shiladi.</p>`;
      return;
    }

    const statusLabels = {
      new:       { text: 'Yangi',     cls: 'bg-brand-500/15 text-brand-400' },
      learning:  { text: "O'rganilmoqda", cls: 'bg-warn/15 text-warn' },
      reviewing: { text: 'Takrorlash', cls: 'bg-accent-500/15 text-accent-400' },
      mastered:  { text: "O'zlashtirilgan", cls: 'bg-good/15 text-good' },
    };

    $('#modal-body').innerHTML = `
      <p class="text-xs text-slate-500 mb-4">
        Jami ${words.length} ta so'z · takrorlash sanalari SM-2 algoritmi
        bilan hisoblanadi.
      </p>
      <div class="space-y-2">
        ${words.map((w) => {
          const s = statusLabels[w.status] || statusLabels.new;
          return `
            <div class="bg-ink-700/50 rounded-xl p-3.5 border border-ink-600">
              <div class="flex items-center gap-2 flex-wrap mb-1.5">
                <span class="font-medium text-white">${escapeHtml(w.word)}</span>
                ${w.phonetic ? `<span class="text-xs text-slate-500">
                  ${escapeHtml(w.phonetic)}</span>` : ''}
                <span class="text-[10px] px-2 py-0.5 rounded-full ${s.cls}">${s.text}</span>
                ${w.times_seen ? `<span class="text-[10px] text-slate-500">
                  ${w.accuracy}% (${w.times_correct}/${w.times_seen})</span>` : ''}
              </div>
              ${w.translation_uz ? `<div class="text-sm text-slate-400">
                ${escapeHtml(w.translation_uz)}</div>` : ''}
              ${w.definition_en ? `<div class="text-xs text-slate-500 italic">
                ${escapeHtml(w.definition_en)}</div>` : ''}
              ${w.example_en ? `<div class="text-xs text-slate-600 mt-1 border-l-2
                border-ink-600 pl-2">${escapeHtml(w.example_en)}</div>` : ''}
            </div>`;
        }).join('')}
      </div>`;
  } catch (err) {
    $('#modal-body').innerHTML =
      `<p class="text-sm text-bad">Yuklab bo'lmadi: ${escapeHtml(err.message)}</p>`;
  }
}

/** AI olayotgan system prompt'ni ko'rsatadi (debug). */
async function showSystemPrompt() {
  openModal('🧠 AI ko\'rsatmasi', '<p class="text-sm text-slate-500">Yuklanmoqda…</p>');
  try {
    const data = await API.systemPrompt();
    $('#modal-body').innerHTML = `
      <div class="flex gap-3 mb-4 text-xs flex-wrap">
        <span class="px-2.5 py-1 rounded-lg bg-ink-700 text-slate-400">
          ${data.characters.toLocaleString()} belgi
        </span>
        <span class="px-2.5 py-1 rounded-lg bg-ink-700 text-slate-400">
          ~${data.estimated_tokens.toLocaleString()} token
        </span>
      </div>
      <p class="text-xs text-slate-500 mb-3">
        Quyidagi matn har bir suhbatda AI'ga yuboriladi. Bu — uning
        "shaxsiyati" va sizning profilingiz.
      </p>
      <pre class="text-[11px] leading-relaxed text-slate-400 whitespace-pre-wrap
                  bg-ink-900 rounded-xl p-4 border border-ink-600
                  max-h-[55vh] overflow-y-auto">${escapeHtml(data.prompt)}</pre>`;
  } catch (err) {
    $('#modal-body').innerHTML =
      `<p class="text-sm text-bad">Yuklab bo'lmadi: ${escapeHtml(err.message)}</p>`;
  }
}

/* =============================================================================
 * 11. ASOSIY OQIM: XABAR YUBORISH
 * ========================================================================== */

/**
 * Xabar yuboradi va javobni oqim sifatida qabul qiladi.
 *
 * @param {string} text
 * @param {object} options — { isVoice, confidence }
 */
async function sendMessage(text, { isVoice = false, confidence = null } = {}) {
  const content = String(text || '').trim();
  if (!content || state.isStreaming) return;

  // Kutib olish ekranini olib tashlaymiz.
  const welcome = $('#welcome');
  if (welcome) welcome.remove();

  appendUserMessage(content, isVoice);

  // --- UI: yuborishni bloklaymiz ---
  state.isStreaming = true;
  updateComposerState();

  const assistantEl = createAssistantMessage();
  const rawRef = { text: '' };
  let receivedTest = false;

  try {
    await streamNDJSON(
      '/api/ai/chat/stream',
      {
        messages: [{ role: 'user', content }],
        conversation_id: state.conversationId,
        mode: state.passage.text ? 'reading' : 'chat',
        is_voice: isVoice,
        transcript_confidence: confidence,
        // O'qish matni ochiq bo'lsa — AI'ga kontekst sifatida yuboramiz.
        extra_context: state.passage.text
          ? `Passage title: ${state.passage.title}\n\n${state.passage.text}`
          : null,
      },
      (event) => {
        switch (event.type) {
          case 'start':
            // Suhbat ID'sini eslab qolamiz — keyingi xabarlar shu davom etadi.
            if (event.conversation_id) state.conversationId = event.conversation_id;
            break;

          case 'text':
            appendAssistantText(assistantEl, event.delta, rawRef);
            break;

          case 'test':
            receivedTest = true;
            // Matn bo'lagi bo'lsa, avval uni ko'rsatamiz.
            if (rawRef.text.trim()) {
              $('.content', assistantEl).innerHTML = renderMarkdown(rawRef.text);
            }
            // Tinglovchilarni FAQAT shu test doirasida ulaymiz: global
            // (`document`) qilsak, oldingi testlardagi so'zlarga har safar
            // yangi tinglovchi qo'shilib, bosish ishlamay qolardi.
            initDragDrop(renderTest(event.data));
            break;

          case 'lesson':
            // Dars bloki matnga aylantirilib qo'shiladi — kontent
            // yo'qolmasligi kerak (yuqoridagi izohga qarang).
            appendAssistantText(
              assistantEl,
              (rawRef.text.trim() ? '\n\n' : '') + renderLessonAsText(event.data),
              rawRef
            );
            break;

          case 'done':
            finishAssistantMessage(assistantEl, rawRef);
            break;

          case 'error':
            appendErrorMessage(event.message);
            finishAssistantMessage(assistantEl, rawRef);
            break;
        }
      },
    );

  } catch (err) {
    appendErrorMessage(
      `${err.message}\n\nServer ishlayaptimi? \`docker compose logs -f backend\` bilan tekshiring.`
    );
    finishAssistantMessage(assistantEl, rawRef);
  } finally {
    // Bo'sh javob bo'lsa — konteynerni olib tashlaymiz.
    if (!rawRef.text.trim() && !receivedTest) {
      assistantEl.remove();
    } else {
      finishAssistantMessage(assistantEl, rawRef);
    }

    state.isStreaming = false;
    updateComposerState();
  }
}

/** Yuborish tugmasi va maydon holatini yangilaydi. */
function updateComposerState() {
  const busy = state.isStreaming;
  $('#send-btn').disabled = busy;
  $('#mic-btn').disabled = busy;
  // Matn maydoni ATAYLAB bloklanmaydi: javob yozilayotganda ham keyingi
  // xabarni tayyorlab turish mumkin. Yuborishni `submitInput` to'xtatadi.
}

/**
 * Kiritish maydonidagi matnni yuboradi.
 *
 * MUHIM: maydonni tozalashdan OLDIN yuborish mumkinligini tekshiramiz.
 * Aks holda band paytda Enter bosilsa, matn o'chib ketardi-yu,
 * hech qayerga yuborilmasdi.
 */
function submitInput() {
  const input = $('#input');
  const text = input.value;

  if (state.isStreaming) {
    toast('Avval javob yozib bo\'lishini kuting.', 'warn');
    return;
  }
  if (!text.trim()) return;

  input.value = '';
  autoGrow(input);
  sendMessage(text);
}

/** Matn maydonini balandligini mazmunga moslaydi. */
function autoGrow(el) {
  el.style.height = 'auto';
  el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
}

/* =============================================================================
 * 12. O'QISH CO-PILOT (split-screen)
 * ============================================================================= */

/** Namunali IELTS o'qish matnlari (internetsiz ishlaydi). */
const SAMPLE_PASSAGES = [
  {
    title: 'The Decline of Urban Bees',
    text: `Urban beekeeping has grown remarkably over the past decade. City
councils from Paris to Tokyo now sponsor rooftop hives, and hobbyists
eagerly install boxes on balconies. The appeal is easy to understand:
bees are charismatic, honey is a tangible reward, and keeping them
appears to strike a blow for the environment.

Yet a growing number of ecologists argue that this enthusiasm may be
misplaced. Honeybees, they point out, are not endangered. They are a
managed livestock species, transported in their millions to pollinate
commercial crops. Introducing thousands of them into a city does not
restore a damaged ecosystem; it adds a competitor to one.

The distinction matters because wild pollinators — solitary bees,
hoverflies, beetles and butterflies — are genuinely in trouble. These
species pollinate a wider range of plants than honeybees do, and many
have specialised relationships with particular flowers. When hives are
placed densely, managed honeybees can monopolise the available nectar,
leaving less for the insects that actually need help.

None of this means urban beekeeping is worthless. It reconnects city
dwellers with natural processes, and well-designed projects can fund
habitat restoration. But ecologists increasingly recommend a different
emphasis: planting diverse native flowers, leaving patches of ground
undisturbed, and resisting the urge to install another hive.`,
  },
  {
    title: 'Why We Forget What We Read',
    text: `Readers often report a puzzling experience: they finish a chapter,
close the book, and realise they cannot recall what happened. The words
were processed — the pages turned — yet nothing seems to have stuck.

Cognitive scientists suggest the problem lies partly in how we read.
When text is easy to process, the brain interprets that fluency as a
signal that the material is simple and therefore requires no effort to
retain. Psychologists call this the fluency illusion. It explains why
readers who skim feel more confident about their comprehension than
those who struggle, even when objective tests reveal the opposite.

A second factor is the absence of retrieval. Memory is strengthened not
by exposure but by the act of pulling information back out. Students
who reread a passage typically outperform those who do nothing, but
they are outperformed by students who close the book and attempt to
summarise it from memory. The effort of reconstruction, even when it
fails, appears to be what consolidates learning.

The practical implications are straightforward, if uncomfortable.
Comfortable reading is often unproductive reading. Slowing down,
pausing to predict what comes next, and testing oneself afterwards all
feel harder — and that difficulty is precisely the point.`,
  },
  {
    title: 'The Economics of Free Time',
    text: `When economists began measuring household labour in the 1960s,
they assumed that rising productivity would eventually deliver
something close to universal leisure. Machines would do the work; people
would enjoy the results. The prediction has not come true.

Several explanations compete. One holds that consumption expanded to
absorb whatever time was saved: households that once owned one
television now own several, and the labour required to maintain a
larger stock of possessions is considerable. Another attributes the
shortfall to the nature of modern employment, in which availability
itself is valued. A worker who answers messages at midnight is
rewarded, however modestly, and the incentive spreads.

A third explanation is more sociological. In many professions, long
hours function as a signal of commitment. Because commitment is
difficult to observe directly, employers rely on visible proxies, and
time is the most visible proxy available. The result is a competition
that no individual can win by withdrawing unilaterally.

What makes the puzzle durable is that the costs are diffuse. No single
decision to answer one more email seems consequential. The aggregate
effect — a workforce with less discretionary time than its
counterparts enjoyed half a century ago — is visible only in the
statistics, and only to those looking for it.`,
  },
];

/** Co-pilot panelini ochadi. */
function openPassagePane(passage = null) {
  const pane = $('#passage-pane');
  pane.classList.remove('hidden');
  pane.classList.add('flex');

  if (passage) {
    setPassage(passage.title, passage.text);
  } else {
    renderPassageEmpty();
  }
}

/** O'qish matnini o'rnatadi. */
function setPassage(title, text) {
  state.passage = { title: title || '', text: text || '' };
  $('#passage-title').textContent = title || '';
  $('#passage-text').textContent = text || '';

  if (state.passage.text) {
    toast('O\'qish matni o\'rnatildi. Endi AI undan kontekst sifatida foydalanadi.', 'success');
  }
}

/** Matn tanlanmagan holatdagi ko'rinish. */
function renderPassageEmpty() {
  $('#passage-title').textContent = '';
  $('#passage-text').innerHTML = `
    <div class="text-sm text-slate-500 space-y-4">
      <p>Chap tomonda o'qish matni ko'rinadi. Matnni biriktirsangiz, AI
      kontekstni bilgan holda qiyin so'zlarni tushuntiradi va
      tushunishni tekshiruvchi savollar beradi.</p>

      <div>
        <label class="block text-xs text-slate-400 mb-1.5">
          Matnni shu yerga joylashtiring:
        </label>
        <textarea id="passage-input" rows="8"
                  placeholder="Ingliz tilidagi matnni bu yerga qo'ying…"
                  class="w-full bg-ink-700 border border-ink-600 rounded-lg px-3 py-2
                         text-sm text-slate-200 placeholder-slate-600 resize-y
                         focus:outline-none focus:border-brand-500 transition"></textarea>
        <div class="flex gap-2 mt-2 flex-wrap">
          <button id="passage-apply"
                  class="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500
                         text-white text-xs font-medium transition">
            Matnni biriktirish
          </button>
          <button id="passage-sample"
                  class="px-3 py-1.5 rounded-lg bg-ink-700 hover:bg-ink-600
                         text-slate-300 text-xs transition">
            Namunali matn yuklash
          </button>
        </div>
      </div>

      <p class="text-xs text-slate-600">
        Maslahat: matn biriktirilgach, «Bu matndagi qiyin so'zlarni
        tushuntir» yoki «Menga 3 ta tushunish savoli ber» deb yozing.
      </p>
    </div>`;

  $('#passage-apply').addEventListener('click', () => {
    const text = $('#passage-input').value.trim();
    if (!text) {
      toast('Avval matn kiriting.', 'warn');
      return;
    }
    setPassage('Reading passage', text);
  });

  $('#passage-sample').addEventListener('click', () => {
    const sample = SAMPLE_PASSAGES[Math.floor(Math.random() * SAMPLE_PASSAGES.length)];
    setPassage(sample.title, sample.text);
  });
}

/* =============================================================================
 * 13. ISHGA TUSHIRISH
 * ============================================================================= */

/** Tizim holatini tekshirib, indikatorni yangilaydi. */
async function checkHealth() {
  const dot = $('#status-dot');
  const text = $('#status-text');

  try {
    const health = await API.health();

    if (health.status === 'ok') {
      dot.className = 'w-2 h-2 rounded-full bg-good';
      text.textContent = 'Tayyor';
      $('#student-name').textContent = health.student_name;
      $('#welcome-name').textContent = health.student_name;
    } else {
      dot.className = 'w-2 h-2 rounded-full bg-warn';

      if (!health.ollama.reachable) {
        text.textContent = 'Ollama yo\'q';
        toast(
          'Ollama serveriga ulanib bo\'lmadi. `docker compose ps` bilan tekshiring.',
          'error', 10000,
        );
      } else if (!health.ollama.model_available) {
        text.textContent = 'Model yo\'q';
        toast(
          `Model yuklanmagan. Terminalda: docker compose exec ollama ollama pull ${health.ollama.model}`,
          'warn', 15000,
        );
      } else {
        text.textContent = 'Nosoz';
      }
    }

    if (!health.whisper.loaded) {
      console.info('Whisper hali yuklanmagan — birinchi ovozli xabar sekinroq bo\'ladi.');
    }
  } catch (err) {
    dot.className = 'w-2 h-2 rounded-full bg-bad';
    text.textContent = 'Aloqa yo\'q';
    console.error('Health tekshiruvi muvaffaqiyatsiz:', err);
  }
}

/** Barcha hodisa tinglovchilarini ulaydi. */
function wireEvents() {
  const input = $('#input');

  // --- Yuborish ---
  $('#send-btn').addEventListener('click', submitInput);

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submitInput();
    }
  });

  input.addEventListener('input', () => autoGrow(input));

  // --- Mikrofon ---
  $('#mic-btn').addEventListener('click', () => {
    if (state.recorder) stopRecording();
    else startRecording();
  });

  $('#voice-cancel').addEventListener('click', cancelRecording);

  // --- Yangi dars ---
  $('#new-lesson').addEventListener('click', () => {
    if (state.isStreaming) {
      toast('Avval javob yozib bo\'lishini kuting.', 'warn');
      return;
    }

    // Suhbatni unutamiz — keyingi xabar yangi suhbat ochadi.
    // Tarix bazada qoladi (u yo'qolmaydi).
    state.conversationId = null;
    state.tests.clear();
    state.testCounter = 0;
    state.passage = { title: '', text: '' };

    // Kutib olish ekranini qaytaramiz.
    $('#messages').innerHTML = state.welcomeHtml;
    closeSidebar();
    toast('Yangi dars boshlandi.', 'success');
  });

  // --- Sidebar (mobil) ---
  const sidebar = $('#sidebar');
  const overlay = $('#sidebar-overlay');

  const closeSidebar = () => {
    sidebar.classList.add('-translate-x-full');
    overlay.classList.add('hidden');
  };

  $('#sidebar-toggle').addEventListener('click', () => {
    const isOpen = !sidebar.classList.contains('-translate-x-full');
    if (isOpen) closeSidebar();
    else {
      sidebar.classList.remove('-translate-x-full');
      overlay.classList.remove('hidden');
    }
  });

  overlay.addEventListener('click', closeSidebar);

  // --- Co-pilot ---
  $('#passage-close').addEventListener('click', () => {
    const pane = $('#passage-pane');
    pane.classList.add('hidden');
    pane.classList.remove('flex');
    state.passage = { title: '', text: '' };
  });

  // --- Modal ---
  $('#modal-close').addEventListener('click', closeModal);
  $('#modal').addEventListener('click', (event) => {
    if (event.target === $('#modal')) closeModal();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeModal();
  });

  // --- Sidebar tugmalari ---
  $('#btn-mistakes').addEventListener('click', showMistakes);
  $('#btn-vocab').addEventListener('click', showVocabulary);
  $('#btn-prompt').addEventListener('click', showSystemPrompt);

  // --- Taklif tugmalari ---
  document.addEventListener('click', (event) => {
    const suggestion = event.target.closest('.suggestion');
    if (!suggestion) return;

    const text = suggestion.textContent.trim();

    if (text.includes('Reading co-pilot')) {
      openPassagePane(SAMPLE_PASSAGES[0]);
      toast('Matn yuklandi. Endi u haqida so\'rashingiz mumkin.', 'info');
      return;
    }

    sendMessage(text);
  });
}

/** Ilovani ishga tushiradi. */
async function init() {
  // Kutib olish ekranini eslab qolamiz — "Yangi dars" uni shu yerdan tiklaydi.
  state.welcomeHtml = $('#welcome')?.outerHTML || '';

  wireEvents();
  autoGrow($('#input'));

  // Health va taraqqiyotni parallel yuklaymiz.
  await Promise.allSettled([checkHealth(), loadProgress()]);

  // Whisper fonda yuklanayotgan bo'lishi mumkin — holatni keyinroq qayta tekshiramiz.
  setTimeout(checkHealth, 20000);

  $('#input').focus();
}

document.addEventListener('DOMContentLoaded', init);
