// Сферы дня: карточки-виджеты на экране «Сегодня» (сон, вода, шаги, тренировка, добавки,
// настроение, чтение, привычки «без…», близкие, блог, деньги, серии и медали, цикл и др.).
// Значения дня хранятся в полях дня с префиксом «w.», настройки экрана — в cfg.
import * as DB from './db.js';

let C = null;          // контекст из app.js
export let cfg = {};   // текущие настройки
export const recent = new Map(); // дата -> день (последние ~120 дней), сегодня берётся из S.day

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = n => Number(n || 0).toLocaleString('ru-RU');
const plural = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };

// ---------- значения по умолчанию ----------
const DEF = {
  'g.water': 8, 'g.steps': 7500, 'g.pages': 20, 'g.workouts': 3,
  supps: [{ id: 'd', name: 'Витамин D', time: '09:00' }, { id: 'mg', name: 'Магний', time: '21:00' }, { id: 'om', name: 'Омега-3', time: '13:00' }, { id: 'zn', name: 'Цинк', time: '13:00' }],
  habits: [{ id: 'sugar', name: 'Без сахара' }, { id: 'scroll', name: 'Без скроллинга ночью' }, { id: 'spend', name: 'Без лишних трат' }, { id: 'alc', name: 'Без алкоголя' }],
  people: [{ id: 'p1', name: 'Написать близкому' }, { id: 'p2', name: 'Позвонить маме' }, { id: 'p3', name: 'Сказать комплимент' }, { id: 'p4', name: 'Время вдвоём без телефонов' }],
  blog: [{ id: 'b1', name: 'Снять рилс' }, { id: 'b2', name: 'Сторис о дне' }, { id: 'b3', name: 'Ответить на комментарии' }, { id: 'b4', name: 'Записать идеи для постов' }],
  money: [{ id: 'm1', name: 'Записать траты' }, { id: 'm2', name: 'Без спонтанных покупок' }, { id: 'm3', name: 'Отложить в копилку' }],
  food: [{ id: 'f1', name: 'Овощи к обеду' }, { id: 'f2', name: 'Белок в каждом приёме пищи' }],
  sleepc: [{ id: 's1', name: 'Без кофеина после 14:00' }, { id: 's2', name: 'Одно время подъёма' }],
  weekHabit: { name: 'Завтрак без телефона' },
  cycle: { on: false, start: '', len: 28 }
};
const c = k => cfg[k] !== undefined ? cfg[k] : DEF[k];

// ---------- список карточек ----------
// w — примерная высота, чтобы ровно разложить карточки по двум колонкам
export const CARDS = {
  plan: { t: 'Твой день', i: '🗓️', w: 5 },
  morning: { t: 'Утренняя настройка', i: '🌅', w: 10 },
  horo: { t: 'Звёзды дня', i: '✨', w: 2 },
  water: { t: 'Еда и вода', i: '💧', w: 5 },
  sleep: { t: 'Сон', i: '🌙', w: 5 },
  steps: { t: 'Шаги', i: '👟', w: 4 },
  move: { t: 'Двигаться', i: '🏋️', w: 4 },
  supp: { t: 'Добавки', i: '💊', w: 3 },
  weather: { t: 'Как ты себя чувствуешь?', i: '🌤️', w: 2 },
  read: { t: 'Чтение', i: '📖', w: 3 },
  flow: { t: 'Поток дня', i: '✍️', w: 7 },
  photos: { t: 'Фото дня', i: '📷', w: 4 },
  habits: { t: 'Привычки «без…»', i: '🌿', w: 5 },
  week: { t: 'Привычка недели', i: '⭐', w: 3 },
  people: { t: 'Люди, которых я люблю', i: '🤎', w: 4 },
  blog: { t: 'Блог и контент', i: '🎬', w: 4 },
  money: { t: 'Деньги', i: '🪙', w: 4 },
  streak: { t: 'Серия', i: '🔥', w: 2 },
  medals: { t: 'Медали недели', i: '🏅', w: 2 },
  quote: { t: 'Мысль дня', i: '❝', w: 2 },
  breath: { t: 'Дыхание', i: '🫧', w: 2 },
  focus: { t: 'Фокус', i: '⏳', w: 2 },
  cycle: { t: 'Цикл', i: '🌸', w: 3 },
  evening: { t: 'Вечерний итог', i: '🕯️', w: 10 }
};
export const DEFAULT_ORDER = ['plan', 'morning', 'horo', 'water', 'sleep', 'steps', 'move', 'supp', 'weather', 'read', 'flow', 'photos', 'habits', 'week', 'people', 'blog', 'money', 'streak', 'medals', 'quote', 'breath', 'focus', 'evening', 'cycle'];
const DEFAULT_HIDDEN = ['cycle'];

export function order() {
  const o = (c('order') || []).filter(id => CARDS[id]);
  for (const id of DEFAULT_ORDER) if (!o.includes(id)) o.push(id);
  return o;
}
export const hidden = () => c('hidden') || DEFAULT_HIDDEN;
export const visibleOrder = () => order().filter(id => !hidden().includes(id));

export async function init(ctx) { C = ctx; cfg = await DB.getCfg(); }
export async function reloadCfg() { cfg = await DB.getCfg(); }
async function setCfg(k, v) { cfg[k] = v; await DB.setCfg(k, v); }

// ---------- даты ----------
const ds = d => DB.localDate(d);
const addDays = (date, n) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + n); return ds(d); };
export const weekDates = date => { const d = new Date(date + 'T12:00:00'); const sh = (d.getDay() + 6) % 7; const mon = addDays(date, -sh); return [0, 1, 2, 3, 4, 5, 6].map(i => addDays(mon, i)); };

export async function loadRecent(date) {
  recent.clear();
  const from = addDays(DB.localDate(), -120), to = addDays(date > DB.localDate() ? date : DB.localDate(), 7);
  const lo = date < from ? addDays(date, -60) : from;
  for (const d of await DB.daysRange(lo, to)) recent.set(d.date, d);
}
const dayAt = date => (C.S.day && C.S.day.date === date) ? C.S.day : recent.get(date);
// третий аргумент — конкретный день; если передан, но дня нет в базе (undefined), значение по умолчанию
function W(k, def = 0, ...rest) { const day = rest.length ? rest[0] : C.S.day; return day ? DB.fv(day, 'w.' + k, def) : def; }
function setW(k, v) { DB.setF(C.S.day, 'w.' + k, v); C.saveSoon(); recent.set(C.S.day.date, C.S.day); }

export function meaningful(v) {
  if (!v) return false;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'object') return Object.values(v).some(Boolean);
  return true;
}
export const dayHasEntry = d => !!d && (Object.entries(d.f || {}).some(([, x]) => x && meaningful(x.v)) || (d.notes || []).some(n => !n.deleted) || (d.photos || []).some(p => !p.deleted));

// ---------- оценка дня 0–100 ----------
export function score(day = C.S.day) {
  if (!day) return 0;
  let s = 0;
  const sl = W('sleep', 0, day); if (sl) s += sl >= 7 && sl <= 9 ? 15 : sl >= 6 ? 9 : 4;
  s += 15 * Math.min(1, W('water', 0, day) / c('g.water'));
  s += 15 * Math.min(1, W('steps', 0, day) / c('g.steps'));
  if (W('workout', false, day)) s += 10;
  const sp = c('supps'); if (sp.length) s += 10 * Math.min(1, (W('supp', [], day) || []).filter(id => sp.some(x => x.id === id)).length / sp.length);
  if (W('weather', '', day) !== '') s += 5;
  s += 10 * Math.min(1, W('pages', 0, day) / c('g.pages'));
  if (DB.fv(day, 'morning') || DB.fv(day, 'manifest') || (day.notes || []).some(n => !n.deleted)) s += 10;
  const hb = c('habits'); if (hb.length) { const o = W('hab', {}, day) || {}; s += 10 * hb.filter(h => o[h.id]).length / hb.length; }
  return Math.round(Math.min(100, s));
}

// ---------- серии ----------
function streak(pred, endDate = C.S.date) {
  let n = 0, d = endDate;
  if (!pred(dayAt(d))) d = addDays(d, -1); // сегодня ещё не отмечено — считаем до вчера
  while (pred(dayAt(d)) && n < 400) { n++; d = addDays(d, -1); }
  return n;
}
const MEDAL_STEPS = [3, 7, 14, 30, 60, 100, 365];
const nextMedal = n => MEDAL_STEPS.find(x => x > n) || null;
export const diaryStreak = () => streak(dayHasEntry);

// ---------- маленькие части ----------
const ring = (p, r = 46, sw = 10) => {
  const L = 2 * Math.PI * r, off = L * (1 - Math.max(0, Math.min(1, p)));
  const sz = (r + sw) * 2;
  return `<svg class="ring" viewBox="0 0 ${sz} ${sz}" aria-hidden="true"><circle cx="${sz / 2}" cy="${sz / 2}" r="${r}" class="rb" stroke-width="${sw}"/>
    <circle cx="${sz / 2}" cy="${sz / 2}" r="${r}" class="rf" stroke-width="${sw}" stroke-dasharray="${L.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 ${sz / 2} ${sz / 2})"/></svg>`;
};
const check = (on, act, attrs = '', label = '') => `<button class="ck ${on ? 'on' : ''}" data-act="${act}" ${attrs} aria-pressed="${on}" aria-label="${esc(label)}"><i></i></button>`;
const bar = (p, cls = '') => `<div class="pbar ${cls}"><i style="width:${Math.round(Math.max(0, Math.min(1, p)) * 100)}%"></i></div>`;
const segs = (n, of) => `<div class="segs">${Array.from({ length: Math.min(of, 12) }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>`;

function checklist(listKey, wKey) {
  const items = c(listKey), done = W(wKey, {}) || {};
  return `<div class="clist">${items.map(it => `<div class="crow">${check(!!done[it.id], 'w-check', `data-w="${wKey}" data-id="${esc(it.id)}"`, it.name)}<span>${esc(it.name)}</span></div>`).join('')}</div>`;
}
const doneCount = (listKey, wKey) => { const d = W(wKey, {}) || {}; return c(listKey).filter(x => d[x.id]).length; };

// ---------- карточки ----------
const R = {};

R.plan = () => {
  const items = (W('plan', []) || []).slice().sort((a, b) => (a.time || '99') < (b.time || '99') ? -1 : 1);
  const groups = [['Утро', x => x.time && x.time < '12:00'], ['День', x => x.time && x.time >= '12:00' && x.time < '18:00'], ['Вечер', x => x.time && x.time >= '18:00'], ['Без времени', x => !x.time]];
  const open = C.S.planOpen;
  let shown = 0;
  const html = groups.map(([g, f]) => {
    const l = items.filter(f); if (!l.length) return '';
    return `<div class="pg">${g}</div>` + l.map(x => {
      shown++;
      const hide = !open && shown > 8;
      return `<div class="prow ${x.done ? 'done' : ''}" ${hide ? 'hidden' : ''}><span class="pt">${esc(x.time || '—')}</span><span class="pl"></span><span class="px">${esc(x.text)}</span>
        <button class="mini" data-act="plan-del" data-id="${x.id}" aria-label="Убрать">×</button>${check(x.done, 'plan-done', `data-id="${x.id}"`, x.text)}</div>`;
    }).join('');
  }).join('');
  const done = items.filter(x => x.done).length;
  return {
    right: `<span class="pill">${done} из ${items.length}</span>${items.some(x => !x.done && x.time) ? '<button class="pill btnp" data-act="plan-late">⇄ Опаздываю</button>' : ''}`,
    body: `${items.length ? html : '<p class="empty">День свободен. Добавь первое дело.</p>'}
      ${items.length > 8 && !open ? `<button class="pill btnp" data-act="plan-more">Ещё ${items.length - 8}</button>` : ''}
      <div class="padd"><input type="time" id="plan-time" aria-label="Время"><input type="text" id="plan-text" placeholder="Новое дело" aria-label="Дело"><button class="gbtn" data-act="plan-add">Добавить</button></div>`
  };
};

R.water = () => {
  const n = W('water', 0), g = c('g.water'), p = Math.min(1, n / g);
  const top = 22, bot = 118, h = (bot - top) * p;
  return {
    right: `<button class="pill btnp" data-act="w-goal" data-k="g.water" data-l="Цель: стаканов воды в день (по 0,25 л)">Цель ${g}</button>`,
    body: `<div class="wrow"><button class="glass" data-act="water" data-d="1" aria-label="Плюс стакан">
        <svg viewBox="0 0 100 130"><defs><clipPath id="gclip"><path d="M14 14 L86 14 L78 122 Q77 126 72 126 L28 126 Q23 126 22 122 Z"/></clipPath></defs>
        ${n ? `<rect x="0" y="${(bot - h).toFixed(1)}" width="100" height="${(h + 12).toFixed(1)}" class="gw" clip-path="url(#gclip)"/>` : ''}
        <path d="M14 14 L86 14 L78 122 Q77 126 72 126 L28 126 Q23 126 22 122 Z" class="go"/></svg></button>
      <div class="wnum"><div class="big">${n}</div><div>из ${g} ${plural(g, 'стакана', 'стаканов', 'стаканов')}</div><div class="small">${(n * 0.25).toLocaleString('ru-RU')} л из ${(g * 0.25).toLocaleString('ru-RU')} л</div>
        ${segs(n, g)}
        <div class="chips"><button class="gbtn" data-act="water" data-d="1">+ стакан</button><button class="gbtn" data-act="water" data-d="2">+ бутылка 0,5</button><button class="gbtn" data-act="water" data-d="-1">Отменить</button></div></div></div>
      ${checklist('food', 'food')}`
  };
};

R.sleep = () => {
  const v = W('sleep', 0);
  const a = Math.PI * (1 - Math.min(12, v) / 12); // 0 ч слева, 12 ч справа
  const cx = 110, cy = 110, r = 86;
  const x = cx + r * Math.cos(a), y = cy - r * Math.sin(a);
  const arc = (from, to) => { const a1 = Math.PI * (1 - from / 12), a2 = Math.PI * (1 - to / 12); return `M${(cx + r * Math.cos(a1)).toFixed(1)} ${(cy - r * Math.sin(a1)).toFixed(1)} A${r} ${r} 0 0 1 ${(cx + r * Math.cos(a2)).toFixed(1)} ${(cy - r * Math.sin(a2)).toFixed(1)}`; };
  const ok = v >= 7 && v <= 9;
  return {
    right: `<span class="pill">${v ? (ok ? '↗ Получается' : v < 7 ? 'Маловато' : 'Многовато') : 'Цель: 7–9 ч'}</span>`,
    body: `<div class="arcwrap"><svg class="arc" viewBox="0 0 220 128" data-drag="sleep" role="slider" aria-label="Сон, часов" aria-valuemin="0" aria-valuemax="12" aria-valuenow="${v}" tabindex="0">
        <path d="${arc(0, 12)}" class="ab"/><path d="${arc(7, 9)}" class="at"/>${v ? `<path d="${arc(0, v)}" class="af"/>` : ''}
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" class="ak"/>
        <text x="110" y="92" class="moon" text-anchor="middle">☾</text></svg>
      <div class="big center">${v ? String(v).replace('.', ',') + ' ч' : '—'}</div><p class="small center">Потяни дугу или нажми ±</p>
      <div class="chips center"><button class="gbtn" data-act="sleep" data-d="-0.5">− 30 мин</button><button class="gbtn" data-act="sleep" data-d="0.5">+ 30 мин</button></div></div>
      ${checklist('sleepc', 'sleepc')}`
  };
};

R.steps = () => {
  const n = W('steps', 0), g = c('g.steps');
  return {
    right: `<button class="pill btnp" data-act="w-goal" data-k="g.steps" data-l="Цель: шагов в день">Цель ${nf(g)}</button>`,
    body: `<div class="wrow"><div class="ringbox" data-drag="steps" role="slider" aria-label="Шаги" aria-valuenow="${n}" tabindex="0">${ring(n / g, 52, 12)}<div class="rc"><b class="big">${nf(n)}</b><span class="small">из ${nf(g)}</span></div></div>
      <div class="chips col"><button class="gbtn" data-act="steps" data-d="1000">+1 000</button><button class="gbtn" data-act="steps" data-d="500">+500</button><button class="gbtn" data-act="steps-set">Ввести</button><button class="gbtn" data-act="steps" data-d="0">↺ Сброс</button></div></div>
      <p class="small">Тяни кольцо пальцем или добавляй кнопками.</p>`
  };
};

R.move = () => {
  const done = !!W('workout', false), g = c('g.workouts');
  const wk = weekDates(C.S.date).filter(d => W('workout', false, dayAt(d))).length;
  const type = W('wtype', '') || 'Зал';
  return {
    right: `<button class="pill btnp" data-act="w-goal" data-k="g.workouts" data-l="Цель: тренировок в неделю">Цель ${g}/нед</button>`,
    body: `<p class="small">Цель: ${g} ${plural(g, 'тренировка', 'тренировки', 'тренировок')} в неделю · на этой неделе ${wk} из ${g}</p>
      <div class="chips" style="margin:10px 0">${['Зал', 'Пилатес', 'Йога', 'Прогулка', 'Танцы', 'Бассейн'].map(t => `<button class="chip sm ${t === type ? 'on' : ''}" data-act="wtype" data-v="${t}">${t}</button>`).join('')}</div>
      <div class="big2">${esc(type)}</div>
      ${done ? `<div class="slide done"><span>Готово · засчитано в неделю</span><button class="mini" data-act="workout-undo" aria-label="Отменить">↺</button></div>`
        : `<div class="slide" data-drag="workout"><div class="knob">→</div><span>Сдвинь, когда сделаешь →</span></div>`}
      ${segs(wk, g)}`
  };
};

R.supp = () => {
  const l = c('supps'), taken = W('supp', []) || [];
  const n = l.filter(x => taken.includes(x.id)).length;
  return {
    right: `<span class="pill">${n}/${l.length}</span><button class="pill btnp" data-act="list-edit" data-k="supps" data-t="Добавки">✎ Настроить</button>`,
    body: l.length ? `<div class="tiles">${l.map(x => `<button class="tile ${taken.includes(x.id) ? 'on' : ''}" data-act="supp" data-id="${esc(x.id)}"><span class="pill2">💊</span><b>${esc(x.name)}</b><span class="small">${esc(x.time || '')}</span>${taken.includes(x.id) ? '<i class="tick">✓</i>' : ''}</button>`).join('')}</div>`
      : '<p class="empty">Добавь свои добавки кнопкой «Настроить».</p>'
  };
};

const WEATHER = [['Гроза', '⛈️'], ['Дождь', '🌧️'], ['Облачно', '☁️'], ['Переменно', '⛅'], ['Солнечно', '☀️']];
R.weather = () => {
  const v = W('weather', '');
  return { body: `<div class="wx">${WEATHER.map(([l, e], i) => `<button class="wxb ${String(v) === String(i) ? 'on' : ''}" data-act="weather" data-v="${i}" aria-label="${l}"><span>${e}</span></button>`).join('')}</div>
    <p class="small">${v !== '' ? WEATHER[v][0] : 'Выбери погоду внутри себя'}</p>` };
};

R.read = () => {
  const n = W('pages', 0), g = c('g.pages');
  return {
    right: `<button class="pill btnp" data-act="w-goal" data-k="g.pages" data-l="Цель: страниц в день">Цель ${g} стр.</button>`,
    body: `<div class="rd"><button class="round" data-act="pages" data-d="-1" data-hold aria-label="Минус страница">−</button><div class="center"><div class="big">${n}</div><div class="small">${plural(n, 'страница', 'страницы', 'страниц')} сегодня</div></div><button class="round" data-act="pages" data-d="1" data-hold aria-label="Плюс страница">+</button></div>
      ${bar(n / g)}<p class="small">Удерживай кнопку — ускорится</p>`
  };
};

R.habits = () => {
  const l = c('habits'), o = W('hab', {}) || {};
  return {
    right: `<button class="pill btnp" data-act="list-edit" data-k="habits" data-t="Привычки «без…»">✎ Настроить</button>`,
    body: l.length ? l.map(h => {
      const n = streak(d => !!(d && (DB.fv(d, 'w.hab', {}) || {})[h.id]));
      const nx = nextMedal(n), prev = [...MEDAL_STEPS].reverse().find(x => x <= n) || 0;
      return `<div class="hrow"><div class="ht"><b>${esc(h.name)}</b><span class="small">${nx ? `Следующая медаль через ${nx - n} ${plural(nx - n, 'день', 'дня', 'дней')}` : 'Все медали собраны'}</span>${bar(nx ? (n - prev) / (nx - prev) : 1, 'thin')}</div>
        <div class="hn"><b>${n}</b><span class="small">${plural(n, 'день', 'дня', 'дней')}</span></div>${check(!!o[h.id], 'hab', `data-id="${esc(h.id)}"`, h.name + ': держусь сегодня')}</div>`;
    }).join('') : '<p class="empty">Добавь привычки, от которых хочешь отказаться.</p>'
  };
};

R.week = () => {
  const wh = c('weekHabit'), days = weekDates(C.S.date), wd = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const marks = days.map(d => !!W('week', false, dayAt(d)));
  return {
    right: `<button class="pill btnp" data-act="week-name">Сменить</button>`,
    body: `<div class="big2">✦ ${esc(wh.name)}</div><p class="small">${marks.filter(Boolean).length} из 7 за неделю · одна привычка, но каждый день</p>
      <div class="wk">${days.map((d, i) => `<button class="wkd ${marks[i] ? 'on' : ''} ${d === DB.localDate() ? 'today' : ''}" data-act="week-mark" data-date="${d}" aria-label="${wd[i]}"><span>${wd[i]}</span><i>${marks[i] ? '✓' : ''}</i></button>`).join('')}</div>`
  };
};

R.people = () => ({ right: `<span class="pill">${doneCount('people', 'people')}/${c('people').length}</span><button class="pill btnp" data-act="list-edit" data-k="people" data-t="Люди, которых я люблю">✎</button>`, body: checklist('people', 'people') });
R.blog = () => ({ right: `<span class="pill">${doneCount('blog', 'blog')}/${c('blog').length}</span><button class="pill btnp" data-act="list-edit" data-k="blog" data-t="Блог и контент">✎</button>`, body: checklist('blog', 'blog') });
R.money = () => ({
  right: `<button class="pill btnp" data-act="list-edit" data-k="money" data-t="Деньги">✎</button>`,
  body: `<div class="mrow"><label><span class="small">Потрачено сегодня</span><input type="text" inputmode="decimal" data-w="spent" value="${esc(W('spent', ''))}" placeholder="0"></label>
    <label><span class="small">Отложено</span><input type="text" inputmode="decimal" data-w="saved" value="${esc(W('saved', ''))}" placeholder="0"></label></div>${checklist('money', 'money')}`
});

R.streak = () => {
  const n = diaryStreak();
  return { body: `<div class="stk"><span class="fire">🔥</span><div><div class="big">${n}</div><div class="small">${plural(n, 'день', 'дня', 'дней')} подряд с записями${n ? '' : ' · начни сегодня'}</div></div></div>` };
};

R.medals = () => {
  const m = medalsList().filter(x => x.got).slice(-4);
  return {
    right: `<button class="pill btnp" data-act="nav" data-to="medals">Все →</button>`,
    body: m.length ? `<div class="mds">${m.map(x => `<span class="md" title="${esc(x.name)}">${x.icon}</span>`).join('')}</div><p class="small">Последняя: ${esc(m[m.length - 1].name)}</p>`
      : `<p class="small">Первая медаль — за 3 дня подряд с водой, сном или привычкой.</p>`
  };
};

const QUOTES = [
  'Маленький шаг сегодня весит больше, чем идеальный план на завтра.',
  'Ты не обязана успеть всё. Достаточно успеть главное.',
  'Нежность к себе — тоже дисциплина.',
  'Каждый день, когда ты возвращаешься к себе, считается.',
  'Сначала состояние, потом дела. Так легче.',
  'Медленно — тоже движение вперёд.',
  'Ты строишь жизнь из обычных дней. Этот — один из них.',
  'Отдых — часть плана, а не награда за него.',
  'Выбери одно и сделай это красиво.',
  'Твоё тело слышит, как ты с ним говоришь.',
  'Привычка — это голос за ту, кем ты становишься.',
  'Не сравнивай свой первый шаг с чужим сотым.',
  'Спокойствие — тоже результат.',
  'Сегодня достаточно быть чуть добрее к себе, чем вчера.'
];
R.quote = () => {
  const d = new Date(C.S.date + 'T12:00:00'), i = (d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate()) % QUOTES.length;
  return { right: `<button class="pill btnp" data-act="quote-star" data-i="${i}" aria-label="В опоры">☆</button>`, body: `<p class="quote">${esc(QUOTES[i])}</p>` };
};

R.breath = () => ({ body: `<div class="brrow"><button class="bball" data-act="breath">Нажми</button><p class="small">Минута дыхания: вдох на 4, выдох на 6.</p></div>` });

let focusT = null;
R.focus = () => {
  const f = C.S.focus || { left: 25 * 60, end: 0 };
  const left = f.end ? Math.max(0, Math.round((f.end - Date.now()) / 1000)) : f.left;
  const n = W('focus', 0);
  return {
    right: `<span class="pill">${n} ${plural(n, 'сессия', 'сессии', 'сессий')}</span>`,
    body: `<div class="fc"><div class="big mono" id="focus-time">${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}</div>
      <div class="chips"><button class="gbtn" data-act="focus">${f.end ? 'Пауза' : left < 25 * 60 ? 'Дальше' : 'Начать'}</button><button class="gbtn" data-act="focus-reset">Сброс</button></div></div>`
  };
};

R.cycle = () => {
  const cy = c('cycle');
  const note = '<p class="small">Это не медицинский инструмент и не средство контрацепции. Данные остаются на твоих устройствах.</p>';
  if (!cy.on || !cy.start) return {
    body: `<p class="small">Отметь начало последнего цикла, и я покажу его день и ожидаемую дату следующего.</p>
      <div class="padd"><input type="date" id="cycle-start" value="${esc(cy.start || '')}" aria-label="Начало цикла"><button class="gbtn" data-act="cycle-on">Включить</button></div>${note}`
  };
  const len = cy.len || 28;
  const diff = Math.floor((new Date(C.S.date + 'T12:00:00') - new Date(cy.start + 'T12:00:00')) / 864e5);
  const day = ((diff % len) + len) % len + 1;
  const next = addDays(cy.start, Math.ceil((diff + 1) / len) * len);
  const nd = new Date(next + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  return {
    right: `<button class="pill btnp" data-act="cycle-off">Выключить</button>`,
    body: `<div class="stk"><div><div class="big">${day}</div><div class="small">день цикла из ~${len}</div></div><div class="small" style="text-align:right">Следующий ожидается<br><b>${nd}</b></div></div>
      <div class="chips" style="margin-top:10px"><button class="gbtn" data-act="cycle-today">Началось сегодня</button><button class="gbtn" data-act="cycle-len">Длина цикла</button></div>${note}`
  };
};

// ---------- медали ----------
export function medalsList() {
  const days = [...recent.values()];
  if (C.S.day) { const i = days.findIndex(d => d.date === C.S.day.date); if (i >= 0) days[i] = C.S.day; else days.push(C.S.day); }
  const today = DB.localDate();
  const best = pred => { // лучшая серия подряд
    const set = new Set(days.filter(pred).map(d => d.date)); let bestN = 0;
    for (const d of set) { if (set.has(addDays(d, -1))) continue; let n = 0, x = d; while (set.has(x)) { n++; x = addDays(x, 1); } bestN = Math.max(bestN, n); }
    return bestN;
  };
  const sum = f => days.reduce((m, d) => m + (Number(f(d)) || 0), 0);
  const out = [];
  const series = (key, icon, name, pred) => { const b = best(pred); for (const n of MEDAL_STEPS) out.push({ key: key + n, icon, name: `${name}: ${n} ${plural(n, 'день', 'дня', 'дней')} подряд`, got: b >= n, prog: Math.min(1, b / n) }); };
  series('diary', '🔥', 'Дневник', dayHasEntry);
  series('water', '💧', 'Вода', d => DB.fv(d, 'w.water', 0) >= c('g.water'));
  series('sleep', '🌙', 'Сон 7–9 ч', d => { const v = DB.fv(d, 'w.sleep', 0); return v >= 7 && v <= 9; });
  series('steps', '👟', 'Шаги', d => DB.fv(d, 'w.steps', 0) >= c('g.steps'));
  for (const h of c('habits')) series('hab' + h.id, '🌿', h.name, d => !!(DB.fv(d, 'w.hab', {}) || {})[h.id]);
  const wo = sum(d => DB.fv(d, 'w.workout', false) ? 1 : 0);
  for (const n of [1, 10, 25, 50, 100]) out.push({ key: 'wo' + n, icon: '🏋️', name: `${n} ${plural(n, 'тренировка', 'тренировки', 'тренировок')}`, got: wo >= n, prog: Math.min(1, wo / n) });
  const pg = sum(d => DB.fv(d, 'w.pages', 0));
  for (const n of [100, 500, 1000, 3000]) out.push({ key: 'pg' + n, icon: '📖', name: `${nf(n)} страниц`, got: pg >= n, prog: Math.min(1, pg / n) });
  void today;
  return out;
}

// ---------- обёртка карточки ----------
export function cardHTML(id, extra) {
  const meta = CARDS[id]; if (!meta) return '';
  const r = extra && extra[id] ? extra[id]() : R[id] ? R[id]() : null; if (!r) return '';
  return `<section class="gc" data-card="${id}"><header class="gh"><span class="gi" aria-hidden="true">${meta.i}</span><h3>${esc(meta.t)}</h3><span class="gr">${r.right || ''}</span></header>${r.body}</section>`;
}
export function refresh(id, extra) {
  const el = document.querySelector(`[data-card="${id}"]`); if (!el) return;
  const t = document.createElement('div'); t.innerHTML = cardHTML(id, extra); el.replaceWith(t.firstElementChild);
  C.onChange && C.onChange();
}

// ---------- «Расскажи про день» ----------
const NUMW = { 'один': 1, 'одну': 1, 'одна': 1, 'два': 2, 'две': 2, 'три': 3, 'четыре': 4, 'пять': 5, 'шесть': 6, 'семь': 7, 'восемь': 8, 'девять': 9, 'десять': 10 };
const num = s => { s = String(s).toLowerCase().replace(',', '.'); return NUMW[s] !== undefined ? NUMW[s] : parseFloat(s); };
const N = '(\\d+(?:[.,]\\d+)?|один|одну|одна|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять)';
export function quick(text) {
  const t = ' ' + text.toLowerCase().replace(/ё/g, 'е') + ' ';
  const done = [], touched = new Set();
  let m;
  if ((m = t.match(new RegExp(N + '\\s*стакан')))) { setW('water', W('water', 0) + num(m[1])); done.push(`вода +${num(m[1])}`); touched.add('water'); }
  else if (/стакан/.test(t)) { setW('water', W('water', 0) + 1); done.push('вода +1'); touched.add('water'); }
  if ((m = t.match(new RegExp(N + '?\\s*бутыл')))) { const k = m[1] ? num(m[1]) : 1; setW('water', W('water', 0) + 2 * k); done.push(`вода +${2 * k}`); touched.add('water'); }
  if ((m = t.match(/(\d[\d\s]*)\s*(?:тыс\w*\s*)?шаг/))) { let v = parseInt(m[1].replace(/\s/g, ''), 10); if (/тыс/.test(m[0]) || v < 100) v *= 1000; setW('steps', v); done.push(`шаги ${nf(v)}`); touched.add('steps'); }
  if ((m = t.match(new RegExp('(?:спала|сон|поспала)\\D{0,8}' + N + '\\s*(?:ч|час)'))) || (m = t.match(new RegExp(N + '\\s*(?:ч|час)\\w*\\s*(?:сна|спала)')))) { setW('sleep', Math.min(12, num(m[1]))); done.push(`сон ${num(m[1])} ч`); touched.add('sleep'); }
  if ((m = t.match(new RegExp(N + '\\s*стр')))) { setW('pages', W('pages', 0) + num(m[1])); done.push(`чтение +${num(m[1])} стр.`); touched.add('read'); }
  const sp = c('supps'), taken = new Set(W('supp', []) || []), before = taken.size;
  for (const x of sp) { const stem = x.name.toLowerCase().replace(/ё/g, 'е').split(/[\s-]/)[0].slice(0, 5); if (stem.length >= 3 && t.includes(stem)) taken.add(x.id); }
  if (/витамины|добавки|таблетки|бады|все добавк/.test(t) || (/витамин|добавк/.test(t) && taken.size === before)) sp.forEach(x => taken.add(x.id));
  if (taken.size !== before) { setW('supp', [...taken]); done.push('добавки'); touched.add('supp'); }
  if (/(^|[^а-я])(зал|бег|бегал|йог)|трениров|пилатес|бассейн|танц|фитнес|спортзал/.test(t)) {
    setW('workout', true);
    const ty = /пилатес/.test(t) ? 'Пилатес' : /йог/.test(t) ? 'Йога' : /бассейн/.test(t) ? 'Бассейн' : /танц/.test(t) ? 'Танцы' : /зал|фитнес/.test(t) ? 'Зал' : '';
    if (ty) setW('wtype', ty);
    done.push('тренировка'); touched.add('move');
  }
  return { done, touched: [...touched] };
}

// ---------- редакторы ----------
function goalSheet(k, label) {
  C.sheet(`<h3>${esc(label)}</h3><input type="text" inputmode="numeric" id="gv" value="${esc(c(k))}"><div class="row" style="margin-top:14px"><button class="btn grow" data-ok>Сохранить</button><button class="btn ghost grow" data-close>Отмена</button></div>`,
    (el, close) => { const i = el.querySelector('#gv'); setTimeout(() => i.focus(), 50); el.querySelector('[data-ok]').onclick = async () => { const v = parseInt(i.value.replace(/\s/g, ''), 10); if (v > 0) { await setCfg(k, v); close(); C.rerender(); } }; });
}
function listSheet(k, title) {
  let items = c(k).map(x => ({ ...x }));
  const withTime = k === 'supps';
  const draw = el => {
    el.querySelector('#le').innerHTML = items.map((x, i) => `<div class="row" style="margin-top:8px"><input type="text" class="grow" data-i="${i}" data-f="name" value="${esc(x.name)}" aria-label="Название">
      ${withTime ? `<input type="time" data-i="${i}" data-f="time" value="${esc(x.time || '')}" style="width:128px;flex:none" aria-label="Время">` : ''}<button class="icon" data-rm="${i}" aria-label="Убрать">×</button></div>`).join('') || '<p class="empty">Пусто</p>';
  };
  C.sheet(`<h3>${esc(title)}</h3><div id="le"></div><button class="btn soft" data-add style="margin-top:12px">+ Добавить</button>
    <div class="row" style="margin-top:16px"><button class="btn grow" data-ok>Сохранить</button><button class="btn ghost grow" data-close>Отмена</button></div>`, (el, close) => {
    draw(el);
    el.addEventListener('input', e => { const i = e.target.dataset.i; if (i !== undefined) items[i][e.target.dataset.f] = e.target.value; });
    el.addEventListener('click', e => {
      const rm = e.target.closest('[data-rm]'); if (rm) { items.splice(Number(rm.dataset.rm), 1); draw(el); }
      if (e.target.closest('[data-add]')) { items.push({ id: DB.uid(), name: '', time: '' }); draw(el); const l = el.querySelectorAll('#le input[data-f=name]'); l[l.length - 1].focus(); }
    });
    el.querySelector('[data-ok]').onclick = async () => { await setCfg(k, items.filter(x => x.name.trim()).map(x => ({ ...x, name: x.name.trim() }))); close(); C.rerender(); };
  });
}

// ---------- действия ----------
export async function handle(act, b) {
  const S = C.S;
  const re = id => refresh(id, C.extra);
  switch (act) {
    case 'water': { const d = Number(b.dataset.d); setW('water', Math.max(0, W('water', 0) + d)); re('water'); return true; }
    case 'w-check': { const k = b.dataset.w, o = { ...(W(k, {}) || {}) }; o[b.dataset.id] = !o[b.dataset.id]; setW(k, o); re(b.closest('[data-card]').dataset.card); return true; }
    case 'sleep': setW('sleep', Math.max(0, Math.min(12, W('sleep', 0) + Number(b.dataset.d)))); re('sleep'); return true;
    case 'steps': { const d = Number(b.dataset.d); setW('steps', d === 0 ? 0 : W('steps', 0) + d); re('steps'); return true; }
    case 'steps-set':
      C.sheet(`<h3>Сколько шагов сегодня?</h3><input type="text" inputmode="numeric" id="sv" value="${W('steps', 0) || ''}"><div class="row" style="margin-top:14px"><button class="btn grow" data-ok>Сохранить</button><button class="btn ghost grow" data-close>Отмена</button></div>`,
        (el, close) => { const i = el.querySelector('#sv'); setTimeout(() => i.focus(), 50); el.querySelector('[data-ok]').onclick = () => { setW('steps', parseInt(i.value.replace(/\s/g, ''), 10) || 0); close(); re('steps'); }; });
      return true;
    case 'w-goal': goalSheet(b.dataset.k, b.dataset.l); return true;
    case 'list-edit': listSheet(b.dataset.k, b.dataset.t); return true;
    case 'wtype': setW('wtype', b.dataset.v); re('move'); return true;
    case 'workout-undo': setW('workout', false); re('move'); return true;
    case 'supp': { const s = new Set(W('supp', []) || []); s.has(b.dataset.id) ? s.delete(b.dataset.id) : s.add(b.dataset.id); setW('supp', [...s]); re('supp'); return true; }
    case 'weather': { const v = Number(b.dataset.v); setW('weather', W('weather', '') === v ? '' : v); re('weather'); return true; }
    case 'pages': setW('pages', Math.max(0, W('pages', 0) + Number(b.dataset.d))); re('read'); return true;
    case 'hab': { const o = { ...(W('hab', {}) || {}) }; o[b.dataset.id] = !o[b.dataset.id]; setW('hab', o); re('habits'); re('medals'); return true; }
    case 'week-mark': {
      const date = b.dataset.date;
      if (date === S.day.date) setW('week', !W('week', false));
      else { const d = await DB.getDay(date); DB.setF(d, 'w.week', !DB.fv(d, 'w.week', false)); await DB.putDay(d); recent.set(date, d); }
      re('week'); return true;
    }
    case 'week-name':
      C.sheet(`<h3>Привычка недели</h3><input type="text" id="wh" value="${esc(c('weekHabit').name)}" placeholder="Например: стакан воды после пробуждения"><div class="row" style="margin-top:14px"><button class="btn grow" data-ok>Сохранить</button><button class="btn ghost grow" data-close>Отмена</button></div>`,
        (el, close) => { el.querySelector('[data-ok]').onclick = async () => { const v = el.querySelector('#wh').value.trim(); if (v) { await setCfg('weekHabit', { name: v }); close(); re('week'); } }; });
      return true;
    case 'plan-add': {
      const tx = document.getElementById('plan-text'), tm = document.getElementById('plan-time');
      if (!tx.value.trim()) { tx.focus(); return true; }
      setW('plan', [...(W('plan', []) || []), { id: DB.uid(), time: tm.value || '', text: tx.value.trim(), done: false }]);
      re('plan'); setTimeout(() => { const t = document.getElementById('plan-text'); t && t.focus(); }, 30); return true;
    }
    case 'plan-done': setW('plan', (W('plan', []) || []).map(x => x.id === b.dataset.id ? { ...x, done: !x.done } : x)); re('plan'); return true;
    case 'plan-del': setW('plan', (W('plan', []) || []).filter(x => x.id !== b.dataset.id)); re('plan'); return true;
    case 'plan-more': S.planOpen = true; re('plan'); return true;
    case 'plan-late': {
      const nowHM = new Date().toTimeString().slice(0, 5);
      const sh = t => { const [h, m] = t.split(':').map(Number); const x = Math.min(23 * 60 + 59, h * 60 + m + 30); return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
      setW('plan', (W('plan', []) || []).map(x => !x.done && x.time && (S.date !== DB.localDate() || x.time >= nowHM) ? { ...x, time: sh(x.time) } : x));
      C.toast('Сдвинула незавершённые дела на 30 минут'); re('plan'); return true;
    }
    case 'quote-star': await DB.putOpora({ id: DB.uid(), text: QUOTES[Number(b.dataset.i)], date: S.date, src: 'quote' }); C.toast('Добавлено в «Мои опоры»'); return true;
    case 'breath': C.breathing(60); return true;
    case 'focus': {
      const f = S.focus || { left: 25 * 60, end: 0 };
      if (f.end) { f.left = Math.max(0, Math.round((f.end - Date.now()) / 1000)); f.end = 0; clearInterval(focusT); }
      else { f.end = Date.now() + f.left * 1000; startFocus(); }
      S.focus = f; re('focus'); return true;
    }
    case 'focus-reset': clearInterval(focusT); S.focus = { left: 25 * 60, end: 0 }; re('focus'); return true;
    case 'cycle-on': { const v = document.getElementById('cycle-start').value; if (!v) { C.toast('Выбери дату начала'); return true; } await setCfg('cycle', { ...c('cycle'), on: true, start: v }); re('cycle'); return true; }
    case 'cycle-off': if (await C.ask('Выключить карточку цикла? Дата начала сотрётся.', 'Выключить')) { await setCfg('cycle', { on: false, start: '', len: c('cycle').len || 28 }); re('cycle'); } return true;
    case 'cycle-today': await setCfg('cycle', { ...c('cycle'), on: true, start: DB.localDate() }); re('cycle'); return true;
    case 'cycle-len': goalSheetCycle(); return true;
  }
  return false;
}
function goalSheetCycle() {
  C.sheet(`<h3>Средняя длина цикла, дней</h3><input type="text" inputmode="numeric" id="cl" value="${c('cycle').len || 28}"><div class="row" style="margin-top:14px"><button class="btn grow" data-ok>Сохранить</button><button class="btn ghost grow" data-close>Отмена</button></div>`,
    (el, close) => { el.querySelector('[data-ok]').onclick = async () => { const v = parseInt(el.querySelector('#cl').value, 10); if (v >= 18 && v <= 45) { await setCfg('cycle', { ...c('cycle'), len: v }); close(); refresh('cycle', C.extra); } else C.toast('Обычно от 21 до 35 дней'); }; });
}
function startFocus() {
  clearInterval(focusT);
  focusT = setInterval(() => {
    const f = C.S.focus; if (!f || !f.end) return clearInterval(focusT);
    const left = Math.max(0, Math.round((f.end - Date.now()) / 1000));
    const el = document.getElementById('focus-time'); if (el) el.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
    if (!left) {
      clearInterval(focusT); C.S.focus = { left: 25 * 60, end: 0 };
      if (C.S.day && C.S.day.date === DB.localDate()) setW('focus', W('focus', 0) + 1);
      C.toast('25 минут фокуса позади. Время на короткий отдых.', 4000); refresh('focus', C.extra);
    }
  }, 1000);
}

// ---------- перетаскивание: дуга сна, кольцо шагов, ползунок тренировки, удержание кнопок ----------
export function bindDrag(root) {
  root.addEventListener('pointerdown', e => {
    const hold = e.target.closest('[data-hold]');
    if (hold) {
      let delay = 420, t;
      const step = () => { handle(hold.dataset.act, hold).then(() => { const nb = document.querySelector(`[data-card="read"] [data-act="pages"][data-d="${hold.dataset.d}"]`); if (nb) hold.__ref = nb; }); delay = Math.max(60, delay * 0.8); t = setTimeout(step, delay); };
      t = setTimeout(step, delay);
      const stop = () => { clearTimeout(t); window.removeEventListener('pointerup', stop); window.removeEventListener('pointercancel', stop); };
      window.addEventListener('pointerup', stop); window.addEventListener('pointercancel', stop);
      return;
    }
    const el = e.target.closest('[data-drag]'); if (!el) return;
    const kind = el.dataset.drag;
    e.preventDefault();
    const rect = el.getBoundingClientRect();
    let moved = false;
    const at = ev => {
      if (kind === 'sleep') {
        const cx = rect.left + rect.width / 2, cy = rect.top + rect.height * (110 / 128);
        let a = Math.atan2(cy - ev.clientY, ev.clientX - cx); if (a < 0) a = ev.clientX < cx ? Math.PI : 0;
        const v = Math.round((1 - a / Math.PI) * 12 * 2) / 2;
        if (v !== W('sleep', 0)) { setW('sleep', v); refresh('sleep', C.extra); }
      } else if (kind === 'steps') {
        const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
        let a = Math.atan2(ev.clientX - cx, cy - ev.clientY); if (a < 0) a += 2 * Math.PI;
        const v = Math.round(a / (2 * Math.PI) * c('g.steps') / 100) * 100;
        if (v !== W('steps', 0)) { setW('steps', v); refresh('steps', C.extra); }
      } else if (kind === 'workout') {
        const knob = el.querySelector('.knob'); if (!knob) return;
        const max = rect.width - knob.offsetWidth - 8, x = Math.max(0, Math.min(max, ev.clientX - rect.left - knob.offsetWidth / 2));
        knob.style.transform = `translateX(${x}px)`; el.__p = x / max;
      }
    };
    const mv = ev => { moved = true; at(ev); };
    const up = ev => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      if (kind === 'workout') { if ((el.__p || 0) > 0.8) { setW('workout', true); refresh('move', C.extra); C.toast('Тренировка засчитана'); } else { const k = el.querySelector('.knob'); if (k) k.style.transform = ''; } }
      else if (!moved) at(ev);
    };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  });
  root.addEventListener('keydown', e => {
    const el = e.target.closest && e.target.closest('[data-drag]'); if (!el) return;
    const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0; if (!d) return;
    e.preventDefault();
    if (el.dataset.drag === 'sleep') { setW('sleep', Math.max(0, Math.min(12, W('sleep', 0) + d * 0.5))); refresh('sleep', C.extra); }
    if (el.dataset.drag === 'steps') { setW('steps', Math.max(0, W('steps', 0) + d * 500)); refresh('steps', C.extra); }
    const n = document.querySelector(`[data-card] [data-drag="${el.dataset.drag}"]`); n && n.focus();
  });
}

// ---------- поля ввода внутри карточек (деньги) ----------
export function onInput(e) {
  const k = e.target.dataset.w; if (!k) return false;
  setW(k, e.target.value); C.onChange && C.onChange(); return true;
}

// ---------- редактирование экрана ----------
export function editHTML() {
  const o = order(), h = hidden();
  return `<section class="gc edit"><header class="gh"><span class="gi">✎</span><h3>Карточки на экране</h3><span class="gr"><button class="pill btnp" data-act="edit-reset">Вернуть как было</button></span></header>
    <p class="small">Стрелками меняй порядок, переключателем прячь или показывай карточку.</p>
    ${o.map((id, i) => `<div class="erow ${h.includes(id) ? 'off' : ''}"><span class="gi">${CARDS[id].i}</span><span class="grow">${esc(CARDS[id].t)}</span>
      <button class="icon" data-act="edit-move" data-id="${id}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Выше">↑</button>
      <button class="icon" data-act="edit-move" data-id="${id}" data-d="1" ${i === o.length - 1 ? 'disabled' : ''} aria-label="Ниже">↓</button>
      <button class="sw ${h.includes(id) ? '' : 'on'}" data-act="edit-toggle" data-id="${id}" aria-pressed="${!h.includes(id)}" aria-label="Показывать"><i></i></button></div>`).join('')}
  </section>`;
}
export async function handleEdit(act, b) {
  if (act === 'edit-move') {
    const o = order(), i = o.indexOf(b.dataset.id), j = i + Number(b.dataset.d);
    if (j < 0 || j >= o.length) return true;
    [o[i], o[j]] = [o[j], o[i]]; await setCfg('order', o); return 'rerender';
  }
  if (act === 'edit-toggle') {
    const h = [...hidden()], id = b.dataset.id, i = h.indexOf(id);
    i >= 0 ? h.splice(i, 1) : h.push(id); await setCfg('hidden', h); return 'rerender';
  }
  if (act === 'edit-reset') { await setCfg('order', DEFAULT_ORDER.slice()); await setCfg('hidden', DEFAULT_HIDDEN.slice()); return 'rerender'; }
  return false;
}
