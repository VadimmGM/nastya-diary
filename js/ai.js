// ИИ на самом устройстве (WebLLM + WebGPU). Заметки никуда не отправляются:
// из интернета один раз скачиваются только файлы модели, дальше всё работает офлайн.
// Если модели нет или устройство её не тянет, работает режим по словам (fallback.js).
import * as FB from './fallback.js';
import { getMeta, setMeta } from './db.js';

const MODELS = {
  big: { f16: 'Qwen3.5-2B-q4f16_1-MLC', f32: 'Qwen3.5-2B-q4f32_1-MLC', size: '≈1,1 ГБ' },
  small: { f16: 'Qwen3.5-0.8B-q4f16_1-MLC', f32: 'Qwen3.5-0.8B-q4f32_1-MLC', size: '≈0,5 ГБ' }
};

const SYSTEM = `Ты — бережная, ясная и умная собеседница внутри личного дневника Анастасии. Говоришь с ней на «ты», тепло и по-дружески, как лучшая подруга.
Правила:
1. Никаких нотаций и оценок. Никогда не стыди за пропуски и невыполненные дела.
2. Без эзотерики и клише. Переводи тревогу и спешку в конкретную опору: тело, внимание, следующий маленький шаг (Состояние → Поведение → Шаг).
3. Коротко и по делу, 1–3 предложения, живым голосом.
4. Если есть усталость, раздражение или тревога: сначала поддержи и нормализуй, потом одна спокойная переформулировка и одно посильное действие.
Пиши только по-русски. Не используй списки, если тебя о них не просят.`;

let engine = null;
let state = 'off';           // off | loading | ready | error | unsupported
let progressText = '';
let listeners = new Set();
let modelId = null;
const emit = () => listeners.forEach(f => { try { f(state, progressText); } catch (e) {} });

export const onStatus = f => { listeners.add(f); f(state, progressText); return () => listeners.delete(f); };
export const status = () => state;
export const ready = () => state === 'ready';

async function gpuInfo() {
  if (!('gpu' in navigator)) return null;
  try {
    const a = await navigator.gpu.requestAdapter();
    if (!a) return null;
    return { f16: a.features.has('shader-f16') };
  } catch (e) { return null; }
}

export async function supported() { return !!(await gpuInfo()); }

export async function init(size) {
  if (state === 'loading' || state === 'ready') return;
  const g = await gpuInfo();
  if (!g) { state = 'unsupported'; progressText = 'Это устройство не поддерживает ИИ в браузере. Работает подбор по словам.'; emit(); return; }
  size = size || (await getMeta('aiSize', 'big'));
  const id = MODELS[size][g.f16 ? 'f16' : 'f32'];
  state = 'loading'; progressText = 'Готовлю ИИ…'; emit();
  try {
    const webllm = await import('../vendor/web-llm.js');
    const worker = new Worker(new URL('./llm-worker.js', import.meta.url), { type: 'module' });
    engine = await webllm.CreateWebWorkerMLCEngine(worker, id, {
      initProgressCallback: r => {
        const p = Math.round((r.progress || 0) * 100);
        progressText = /fetch|загруз|download/i.test(r.text || '') ? `Скачиваю модель: ${p}%` : `Загружаю ИИ в память: ${p}%`;
        emit();
      }
    });
    modelId = id;
    await setMeta('aiEnabled', true);
    await setMeta('aiSize', size);
    state = 'ready'; progressText = size === 'big' ? 'ИИ работает на устройстве.' : 'ИИ работает на устройстве (облегчённая модель).';
    emit();
  } catch (e) {
    console.error(e);
    engine = null;
    if (size === 'big') {
      progressText = 'Большая модель не поместилась, пробую облегчённую…'; emit();
      state = 'off';
      return init('small');
    }
    state = 'error';
    progressText = 'ИИ не запустился на этом устройстве. Работает подбор по словам.';
    emit();
  }
}

export async function autoStart() {
  if (await getMeta('aiEnabled', false)) init();
}

export async function forget() {
  try {
    const webllm = await import('../vendor/web-llm.js');
    for (const s of Object.values(MODELS)) for (const id of [s.f16, s.f32]) {
      try { await webllm.deleteModelAllInfoInCache(id); } catch (e) {}
    }
  } catch (e) {}
  try { if (engine) await engine.unload(); } catch (e) {}
  engine = null; state = 'off'; progressText = ''; await setMeta('aiEnabled', false); emit();
}

export const modelSize = () => MODELS.big.size;

let queue = Promise.resolve();
async function ask(user, maxTokens = 220) {
  if (!ready()) throw new Error('no-ai');
  const run = async () => {
    const r = await engine.chat.completions.create({
      messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }],
      temperature: 0.6, max_tokens: maxTokens,
      extra_body: { enable_thinking: false }
    });
    let t = (r.choices[0].message.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    return t;
  };
  const p = queue.then(run, run);
  queue = p.catch(() => {});
  return p;
}

const line = (t, k) => { const m = t.match(new RegExp(k + '\\s*:\\s*(.+)', 'i')); return m ? m[1].trim() : ''; };

export async function noteReply(text) {
  const fb = FB.respond(text);
  if (!ready()) return { ...fb, ai: false };
  try {
    const t = await ask(`Заметка Анастасии из дневника:
«${text}»

Ответь ровно в три строки:
Метка: одна из [${FB.TAGS.join('; ')}]
Суть: суть заметки за 1–2 предложения её же голосом
Отклик: если в заметке есть усталость, раздражение или тревога — поддержка, одна спокойная переформулировка и одно посильное действие (до 3 предложений). Если напряжения нет — одна короткая тёплая фраза или пусто.`, 200);
    let tag = line(t, 'Метка').replace(/[\[\]«»."]/g, '').trim();
    tag = FB.TAGS.find(x => x.toLowerCase() === tag.toLowerCase()) || FB.TAGS.find(x => tag.toLowerCase().includes(x.split(' ')[0].toLowerCase())) || fb.tag;
    return { tag, essence: line(t, 'Суть') || fb.essence, reply: line(t, 'Отклик') || '', ai: true };
  } catch (e) { return { ...fb, ai: false }; }
}

export async function evening(notes, gratitude) {
  const fb = FB.eveningSummary(notes);
  if (!ready() || !notes.length) return fb;
  try {
    const list = notes.map(n => `- ${n.time}: ${n.text}`).join('\n').slice(0, 3000);
    const t = await ask(`Вот заметки Анастасии за день:
${list}
${gratitude ? 'Её благодарности: ' + gratitude : ''}

Собери тёплый вечерний итог: 2–4 коротких пункта «хорошие моменты и опоры дня» (каждый с новой строки, начинай с «• »), затем одно предложение-поддержку на сон. Без оценок продуктивности.`, 300);
    return t || fb;
  } catch (e) { return fb; }
}

export async function manifest(morning, state, behavior, step) {
  const fb = FB.suggestManifest(morning, state);
  if (!ready()) return fb;
  try {
    const t = await ask(`Утренняя заметка: «${morning || '—'}». Состояние: ${state || '—'}. Поведение: ${behavior || '—'}. Шаг: ${step || '—'}.
Сформулируй одну манифест-строку дня: короткая формула намерения в настоящем времени от первого лица, связанная с поведением, без эзотерики. Только саму строку, до 15 слов.`, 60);
    return t.split('\n')[0].replace(/^["«]|["»]$/g, '').trim() || fb;
  } catch (e) { return fb; }
}

export async function beforeEvent(answers) {
  const fb = FB.beforeEvent(answers);
  if (!ready()) return fb;
  try {
    return await ask(`Анастасия готовится к событию.
Что за событие: ${answers[0] || '—'}
Чего она хочет добиться: ${answers[1] || '—'}
В каком состоянии хочет быть: ${answers[2] || '—'}
Сделай карточку-шпаргалку из 4 строк: «Событие:», «Главное:», «Состояние:», «Опора:» (опора — одно телесное действие перед началом и одна фраза себе).`, 220) || fb;
  } catch (e) { return fb; }
}

export async function stopCrane(text) {
  const fb = FB.stopCrane(text);
  if (!ready()) return fb;
  try {
    const t = await ask(`Анастасия перегружена. Вот всё, что на ней висит:
«${text}»
Помоги выбрать ОДИН главный шаг на ближайший час. Ответь в три строки:
Шаг: один конкретный шаг
Потом: что можно отложить, коротко через запятую
Пауза: одна короткая пауза на 1–2 минуты (дыхание или тело)`, 200);
    const later = line(t, 'Потом');
    return { main: line(t, 'Шаг') || fb.main, later: later ? later.split(/,\s*/) : fb.later, pause: line(t, 'Пауза') || fb.pause };
  } catch (e) { return fb; }
}
