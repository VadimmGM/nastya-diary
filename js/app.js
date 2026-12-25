// Дневник Анастасии Преннель — интерфейс.
import * as DB from './db.js';
import * as AI from './ai.js';
import * as FB from './fallback.js';
import * as AU from './audio.js';
import * as SY from './sync.js';
import * as SP from './spheres.js';
import * as GO from './goals.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app'), tabs = $('#tabs'), side = $('#side');

let aiText = '';
const S = { editing: false, planOpen: false, focus: null, gkind: 'goal', gopen: null, view: 'today', date: DB.localDate(), openedOn: DB.localDate(), day: null, mode: 'free', event: null, crane: null, month: null, onb: 0, horo: null, opora: null };

const MOODS = ['Спокойно', 'Светло', 'Нежно', 'Воодушевлённо', 'Устала', 'Тревожно', 'Задумчиво'];
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

const I = {
  today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 4h10l4 4v12H5z"/><path d="M8 11h8M8 15h6"/></svg>',
  archive: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="8"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01" stroke-width="2.6" stroke-linecap="round"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 4l2.4 5 5.4.7-4 3.7 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.7 5.4-.7z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5l11 7-11 7z"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>',
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15 5l-7 7 7 7"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 5l7 7-7 7"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>',
  target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/></svg>',
  medal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 3l2.5 6M16 3l-2.5 6"/><circle cx="12" cy="15" r="5.5"/><path d="M12 12.5l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z" stroke-width="1.1"/></svg>'
};

// ---------- мелочи ----------
function toast(t, ms = 2600) {
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = t;
  document.body.appendChild(d); setTimeout(() => d.remove(), ms);
}
function sheet(html, onBind) {
  const s = document.createElement('div'); s.className = 'sheet';
  s.innerHTML = `<div class="in">${html}</div>`;
  s.addEventListener('click', e => { if (e.target === s || e.target.closest('[data-close]')) s.remove(); });
  document.body.appendChild(s);
  if (onBind) onBind(s.firstElementChild, () => s.remove());
  return s;
}
function ask(question, yes = 'Да', no = 'Отмена') {
  return new Promise(res => {
    sheet(`<h3>${esc(question)}</h3><div class="row" style="margin-top:16px"><button class="btn grow" data-y>${esc(yes)}</button><button class="btn ghost grow" data-close>${esc(no)}</button></div>`,
      (el, close) => { el.querySelector('[data-y]').onclick = () => { close(); res(true); }; el.querySelector('[data-close]').addEventListener('click', () => res(false)); });
  });
}
const hm = (d = new Date()) => d.toTimeString().slice(0, 5);
function dateLabel(date) {
  const d = new Date(date + 'T12:00:00');
  const s = d.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function greet() { const h = new Date().getHours(); return h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер'; }
const F = k => DB.fv(S.day, k, '');
let saveT = null;
function saveSoon() { clearTimeout(saveT); saveT = setTimeout(() => DB.putDay(S.day), 350); }
function flush() { if (saveT) { clearTimeout(saveT); saveT = null; DB.putDay(S.day); } }
const liveNotes = () => (S.day.notes || []).filter(n => !n.deleted);
const livePhotos = () => (S.day.photos || []).filter(p => !p.deleted);
function dayEmpty(d) { return !SP.dayHasEntry(d); }
const isToday = () => S.date === DB.localDate();
const mic = target => SR ? `<button class="icon" data-act="mic" data-target="${target}" aria-label="Надиктовать">${I.mic}</button>` : '';

// ---------- обложка и знакомство ----------
const ONB = [
  ['Записывай, как есть', 'Без лишних правил. 15–30 секунд на заметку, голосом или текстом. Ничего не «просрочено».'],
  ['Задавай состояние, а не только список дел', 'Простая формула: Состояние → Поведение → Шаг. И короткие аудио-настройки на 2–4 минуты.'],
  ['Один лист на весь день', 'Утром настройка, днём живые заметки и мягкие отклики, вечером тёплый итог.']
];

function renderCover() {
  tabs.hidden = true; side.hidden = true;
  app.className = '';
  if (S.onb === 0) {
    app.innerHTML = `<div class="cover"><div>
      <div class="marker">Личный дневник и настройка состояния</div>
      <h1>Дневник Анастасии Преннель</h1>
      <p class="lead">Живая хроника дня, быстрые заметки и мягкая манифест-терапия в твоём темпе.</p>
      <div class="petal" aria-hidden="true"></div>
      <p class="slogan">«Твой живой ритм, ясные намерения и тишина внутри»</p></div>
      <button class="btn wide" data-act="onb-next">Открыть сегодняшний лист</button></div>`;
    return;
  }
  const [h, p] = ONB[S.onb - 1];
  app.innerHTML = `<div class="cover onb"><div>
    <div class="steps">${ONB.map((_, i) => `<i class="${i < S.onb ? 'on' : ''}"></i>`).join('')}</div>
    <div class="marker">Шаг ${S.onb} из 3</div><h2>${esc(h)}</h2><p>${esc(p)}</p>
    <div class="petal" aria-hidden="true" style="aspect-ratio:2"></div></div>
    <div class="row"><button class="btn ghost" data-act="onb-skip">Пропустить</button><button class="btn grow" data-act="onb-next">${S.onb === 3 ? 'Начать' : 'Дальше'}</button></div></div>`;
}

// ---------- страница дня ----------
function player(name) {
  const on = AU.nowPlaying() === name;
  const min = Math.round(AU.totalSeconds(name) / 60);
  return `<div class="player" data-player="${esc(name)}">
    <button class="icon fill" data-act="${on ? 'stop' : 'play'}" data-name="${esc(name)}" aria-label="${on ? 'Остановить' : 'Слушать'}">${on ? I.stop : I.play}</button>
    <div class="t"><b>${esc(name.startsWith('Вечер') ? 'Замедление перед сном' : 'Настройка: ' + name.toLowerCase())}</b><span class="small">≈${min} мин</span><div class="bar"><i></i></div></div></div>`;
}

function horoHTML() {
  const h = S.horo, text = isToday() && h && h.days && h.days[S.date];
  return `<div class="horo"><div class="sign">♎︎</div><div>
    <div class="meta">Весы · гороскоп на ${isToday() ? 'сегодня' : 'сегодня, открой текущий день'}</div>
    <p>${text ? esc(text) : isToday() ? 'Гороскоп появится, когда телефон будет в интернете.' : 'Гороскоп показывается только на сегодняшнем листе.'}</p>
    ${text && h.source ? `<div class="small" style="margin-top:4px">Источник: ${esc(h.source)}</div>` : ''}</div></div>`;
}

function photosHTML() {
  const ph = livePhotos();
  return ph.map(p => `<button class="ph" data-act="photo" data-id="${p.id}" aria-label="Фото"><img src="${p.data}" alt=""></button>`).join('') +
    `<label class="ph add">Добавить фото<input type="file" accept="image/*" multiple hidden data-act="add-photo"></label>`;
}

function noteHTML(n) {
  const special = n.kind === 'event' || n.kind === 'crane';
  return `<article class="note" data-id="${n.id}">
    <div class="top"><span class="meta">${esc(n.time)}</span>
      ${special ? `<span class="tag">${n.kind === 'event' ? 'Перед событием' : 'Стоп-кран'}</span>` : n.tag ? `<button class="tag" data-act="retag">${esc(n.tag)}</button>` : `<button class="tag" data-act="retag">без метки</button>`}
      ${n.busy ? '<span class="small">думаю…</span>' : ''}</div>
    <div class="txt">${esc(n.text)}</div>
    ${n.card ? `<div class="cheat">${esc(n.card)}</div>` : ''}
    ${n.ess && n.text.length > 160 ? `<div class="ess"><b>Суть:</b> ${esc(n.ess)}</div>` : ''}
    ${n.rep ? `<div class="rep">${esc(n.rep)}</div>` : ''}
    <div class="acts"><button class="icon" data-act="star-note" aria-label="В опоры">${I.star}</button><button class="icon" data-act="del-note" aria-label="Удалить">${I.trash}</button></div>
  </article>`;
}
function notesHTML() {
  const l = liveNotes();
  return l.length ? l.map(noteHTML).join('') : '<p class="empty">Здесь появятся твои заметки за день.</p>';
}

function composerHTML() {
  if (S.mode === 'event') {
    const Q = ['Что за событие?', 'Чего ты хочешь добиться или почувствовать?', 'В каком состоянии хочешь там быть?'];
    const e = S.event || { i: 0, a: [] };
    return `<div class="small" style="padding:4px 6px">Вопрос ${e.i + 1} из 3</div>
      <div class="row"><textarea class="grow" id="flowtext" placeholder="${esc(Q[e.i])}"></textarea>${mic('flowtext')}</div>
      <div class="row" style="justify-content:flex-end"><button class="btn" data-act="event-next">${e.i < 2 ? 'Дальше' : 'Собрать шпаргалку'}</button></div>`;
  }
  if (S.mode === 'crane') {
    if (S.crane) {
      const c = S.crane;
      return `<div style="padding:4px 6px"><span class="label" style="margin-top:0">Один главный шаг</span><p class="manifest">${esc(c.main)}</p>
        ${c.later.length ? `<span class="label">Пока убрано, подождёт</span><p class="small">${esc(c.later.join(', '))}</p>` : ''}
        <span class="label">Пауза</span><p>${esc(c.pause)}</p>
        <div class="row" style="margin-top:12px;flex-wrap:wrap"><button class="btn" data-act="pause">Пауза 2 минуты</button><button class="btn ghost" data-act="crane-done">Готово</button></div></div>`;
    }
    return `<div class="small" style="padding:4px 6px">Перечисли всё, что сейчас на тебе висит. Выберем одно.</div>
      <div class="row"><textarea class="grow" id="flowtext" placeholder="Например: ответить клиенту, разобрать фото, позвонить маме…"></textarea>${mic('flowtext')}</div>
      <div class="row" style="justify-content:flex-end"><button class="btn" data-act="crane-go">Выбрать главное</button></div>`;
  }
  return `<div class="row"><textarea class="grow" id="flowtext" placeholder="${S.mode === 'fast' ? 'Одна мысль, без категорий' : 'Что сейчас в голове?'}"></textarea>${mic('flowtext')}
    <button class="icon fill" data-act="add-note" aria-label="Записать">${I.send}</button></div>`;
}

// Карточки дневника (утро, фото, поток, вечер, гороскоп) — в общем наборе карточек
const EXTRA = {
  horo: () => ({ body: horoHTML() }),
  morning: () => {
    const state = F('state'), practice = AU.MORNING_STATES.includes(state) ? state : 'Спокойствие';
    return { body: `<p class="sub">1–2 минуты: как ты и чего ждёшь от дня.</p>
    <div class="row" style="align-items:flex-start"><textarea class="grow" id="morning" data-f="morning" placeholder="Как ты сейчас? Чего ждёшь от сегодня?">${esc(F('morning'))}</textarea>${mic('morning')}</div>
    <span class="label">Состояние → Поведение → Шаг</span>
    <div class="chips">${AU.MORNING_STATES.map(x => `<button class="chip ${x === state ? 'on' : ''}" data-act="state" data-v="${x}">${x}</button>`).join('')}</div>
    <div class="formula" style="margin-top:10px">
      <input type="text" data-f="state" value="${esc(state)}" placeholder="Состояние: как я хочу себя чувствовать" aria-label="Состояние">
      <input type="text" data-f="behavior" value="${esc(F('behavior'))}" placeholder="Поведение: как я действую сегодня" aria-label="Поведение">
      <input type="text" data-f="step" value="${esc(F('step'))}" placeholder="Шаг: первый маленький шаг" aria-label="Шаг">
    </div>
    <span class="label">Главные фокусы, до трёх</span>
    ${[1, 2, 3].map(i => `<input type="text" class="bare" data-f="focus${i}" value="${esc(F('focus' + i))}" placeholder="${i}." aria-label="Фокус ${i}">`).join('')}
    <span class="label">Манифест дня</span>
    <textarea class="manifest bare" id="manifest" data-f="manifest" rows="2" placeholder="Я действую ясно и спокойно, выбирая главное без лишней суеты.">${esc(F('manifest'))}</textarea>
    <div class="row" style="margin-top:6px"><button class="chip sm" data-act="suggest-manifest">Подсказать формулу</button><span class="grow"></span><button class="icon" data-act="star-manifest" aria-label="Манифест в опоры">${I.star}</button></div>
    ${player(practice)}` };
  },
  photos: () => ({ body: `<p class="sub">Кадры, которые хочется сохранить в этом листе.</p><div class="photos" id="photos">${photosHTML()}</div>` }),
  flow: () => ({ body: `<p class="sub">Пиши или надиктовывай как есть. Время и мягкая метка поставятся сами.</p>
    <div class="chips" style="margin-bottom:10px">
      ${[['fast', '15 сек / На ходу'], ['event', 'Перед событием'], ['crane', 'Стоп-кран']].map(([m, l]) => `<button class="chip ${S.mode === m ? 'on' : ''}" data-act="mode" data-v="${m}">${l}</button>`).join('')}
    </div>
    <div class="composer" id="composer">${composerHTML()}</div>
    <p class="small" id="aistat" style="margin-top:6px"></p>
    <div class="notes" id="notes">${notesHTML()}</div>` }),
  evening: () => ({ body: `<p class="sub">Хорошие моменты, благодарность и мягкий переход ко сну.</p>
    <button class="btn soft" data-act="evening">Собрать хорошие моменты дня</button>
    <textarea style="margin-top:10px" id="summary" data-f="summary" placeholder="Здесь соберутся хорошие моменты и опоры дня. Можно дописать своё.">${esc(F('summary'))}</textarea>
    <span class="label">Ключевое настроение дня</span>
    <div class="chips">${MOODS.map(m => `<button class="chip ${F('mood') === m ? 'on' : ''}" data-act="mood" data-v="${m}">${m}</button>`).join('')}</div>
    <span class="label">Благодарность</span>
    ${[1, 2, 3].map(i => `<input type="text" class="bare" data-f="grat${i}" value="${esc(F('grat' + i))}" placeholder="Сегодня я благодарна за…" aria-label="Благодарность ${i}">`).join('')}
    <span class="label">Настрой на сон</span>
    <textarea data-f="sleep" placeholder="Что я отпускаю сегодня? С каким чувством засыпаю?">${esc(F('sleep'))}</textarea>
    ${player('Вечер: замедление')}` })
};

function scoreHTML() {
  const v = SP.score(), r = 34, L = 2 * Math.PI * r;
  return `<div class="score" title="Оценка дня по сферам"><div class="ringbox sm"><svg class="ring" viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="${r}" class="rb" stroke-width="7"/><circle cx="42" cy="42" r="${r}" class="rf" stroke-width="7" stroke-dasharray="${L.toFixed(1)}" stroke-dashoffset="${(L * (1 - v / 100)).toFixed(1)}" transform="rotate(-90 42 42)"/></svg><div class="rc"><b class="mono">${v}</b></div></div><span class="small">оценка <br>дня</span></div>`;
}
function weekHTML() {
  const wd = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], today = DB.localDate();
  return `<div class="weekstrip">${SP.weekDates(S.date).map((d, i) => {
    const day = d === S.date ? S.day : SP.recent.get(d);
    return `<button class="wd ${d === S.date ? 'on' : ''} ${d === today ? 'today' : ''}" data-act="open-day" data-date="${d}" aria-label="${esc(dateLabel(d))}"><span>${wd[i]}</span><b>${Number(d.slice(8))}</b><i class="${SP.dayHasEntry(day) ? 'has' : ''}"></i></button>`;
  }).join('')}</div>`;
}
function updateHead() {
  const a = $('.score'); if (a) a.outerHTML = scoreHTML();
  const b = $('.weekstrip'); if (b) b.outerHTML = weekHTML();
}
const twoCols = () => (app.clientWidth || window.innerWidth) >= 720;
function cardsHTML() {
  const ids = SP.visibleOrder();
  if (!twoCols()) return `<div class="cols one"><div class="col">${ids.map(id => SP.cardHTML(id, EXTRA)).join('')}</div></div>`;
  const cols = [[], []], w = [0, 0];
  for (const id of ids) { const k = w[0] <= w[1] ? 0 : 1; cols[k].push(id); w[k] += SP.CARDS[id].w; }
  return `<div class="cols">${cols.map(l => `<div class="col">${l.map(id => SP.cardHTML(id, EXTRA)).join('')}</div>`).join('')}</div>`;
}

function renderToday() {
  tabs.hidden = false; setTabs();
  const d = S.day, empty = dayEmpty(d), today = isToday();
  app.className = 'wide';
  app.innerHTML = `
  <header class="tophead">
    <div class="th-l"><div class="date">${esc(dateLabel(S.date))}</div>
      ${today ? `<h1>${greet()}, Анастасия</h1>` : `<h1>Лист этого дня</h1>`}
      <p class="slogan">${today ? 'Твой живой ритм, ясные намерения и тишина внутри' : ''}</p></div>
    <div class="th-r">${weekHTML()}${scoreHTML()}</div>
  </header>
  <div class="quickbar"><span class="spark" aria-hidden="true">✦</span><input type="text" id="quick" enterkeyhint="done" placeholder="Расскажи про день: «выпила витамины, 2 стакана, зал»" aria-label="Расскажи про день">${mic('quick')}<button class="qbtn" data-act="quick">Готово</button></div>
  <div class="toolrow">${!today ? `<button class="pill btnp" data-act="to-today">← К сегодня</button>` : today && empty ? `<button class="pill btnp" data-act="go" data-to="morning">Утренняя настройка</button><button class="pill btnp" data-act="go" data-to="flowtext">Выгрузить мысли</button>` : ''}
    <span class="grow"></span><button class="pill btnp" data-act="edit-screen">${S.editing ? '✓ Готово' : '✎ Изменить экран'}</button></div>
  ${S.editing ? `<div class="cols one"><div class="col">${SP.editHTML()}</div></div>` : cardsHTML()}`;
  updateAiStat();
}

// ---------- цели и медали ----------
async function renderGoals() {
  tabs.hidden = false; setTabs(); app.className = 'wide';
  app.innerHTML = await GO.render();
}
async function renderMedals() {
  tabs.hidden = false; setTabs(); app.className = 'wide';
  for (const d of await DB.allDays()) if (!SP.recent.has(d.date)) SP.recent.set(d.date, d);
  const l = SP.medalsList(), got = l.filter(x => x.got);
  const groups = {};
  for (const m of l) { const g = m.name.split(':')[0].replace(/^\d.*/, m.icon === '🏋️' ? 'Тренировки' : 'Чтение'); (groups[g] = groups[g] || []).push(m); }
  app.innerHTML = `<header class="dayhead"><div class="date">Награды</div><h1>Медали</h1>
    <p class="slogan">${got.length ? `Собрано ${got.length} из ${l.length}. Серия дневника сейчас: ${SP.diaryStreak()}.` : 'Первая медаль — за 3 дня подряд с водой, сном, шагами или привычкой.'}</p></header>
    <div class="cols1">${Object.entries(groups).map(([g, ms]) => `<section class="gc"><header class="gh"><span class="gi">${ms[0].icon}</span><h3>${esc(g)}</h3><span class="gr"><span class="pill">${ms.filter(x => x.got).length}/${ms.length}</span></span></header>
      <div class="mgrid">${ms.map(m => `<div class="mtile ${m.got ? 'got' : ''}" title="${esc(m.name)}"><span class="md">${m.icon}</span><span class="small">${esc(m.name.includes(':') ? m.name.split(': ')[1] : m.name)}</span>${m.got ? '' : `<div class="pbar thin"><i style="width:${Math.round(m.prog * 100)}%"></i></div>`}</div>`).join('')}</div></section>`).join('')}</div>`;
}

function updateAiStat() {
  const el = $('#aistat'); if (!el) return;
  const st = AI.status();
  el.textContent = st === 'ready' ? 'Отклики пишет ИИ на этом устройстве.' : st === 'loading' ? 'ИИ загружается…' : 'Метки подбираются по словам. ИИ на устройстве можно включить во вкладке «Ещё».';
}

// ---------- архив ----------
async function renderArchive() {
  tabs.hidden = false; setTabs(); app.className = '';
  const days = (await DB.allDays()).filter(d => !dayEmpty(d));
  const map = new Map(days.map(d => [d.date, d]));
  const pats = FB.patterns(days);
  const base = S.month || DB.localDate().slice(0, 7);
  const [y, m] = base.split('-').map(Number);
  const first = new Date(y, m - 1, 1), n = new Date(y, m, 0).getDate();
  const shift = (first.getDay() + 6) % 7;
  const title = first.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
  let cells = '';
  for (let i = 0; i < shift; i++) cells += '<span></span>';
  for (let i = 1; i <= n; i++) {
    const ds = `${y}-${String(m).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
    const d = map.get(ds);
    cells += `<button class="d ${d ? 'has' : ''} ${ds === DB.localDate() ? 'today' : ''}" data-act="open-day" data-date="${ds}" aria-label="${ds}">${i}${d ? '<i></i>' : ''}</button>`;
  }
  app.innerHTML = `<header class="dayhead"><div class="date">Архив дней</div><h1>Календарь состояний</h1></header>
    ${pats.map(p => `<div class="accent" style="margin-bottom:12px"><p>${esc(p)}</p></div>`).join('')}
    <section class="card">
      <div class="mnav"><button class="icon" data-act="month" data-d="-1" aria-label="Предыдущий месяц">${I.left}</button><b style="text-transform:capitalize">${esc(title)}</b><button class="icon" data-act="month" data-d="1" aria-label="Следующий месяц">${I.right}</button></div>
      <div class="month">${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(w => `<span class="wd">${w}</span>`).join('')}${cells}</div>
    </section>
    <div class="daylist">${days.length ? days.map(d => {
      const ph = (d.photos || []).find(p => !p.deleted);
      const man = DB.fv(d, 'manifest'), mood = DB.fv(d, 'mood');
      return `<button class="dayrow" data-act="open-day" data-date="${d.date}">${ph ? `<img src="${ph.data}" alt="">` : ''}<div>
        <div class="meta">${esc(dateLabel(d.date))}${mood ? ' · ' + esc(mood) : ''}</div>
        <div class="m">${man ? esc(man) : '<span class="small">Без манифест-строки</span>'}</div></div></button>`;
    }).join('') : '<p class="empty">Прошлые дни появятся здесь.</p>'}</div>`;
}

// ---------- опоры ----------
async function renderOpory() {
  tabs.hidden = false; setTabs(); app.className = '';
  const list = await DB.allOpory();
  app.innerHTML = `<header class="dayhead"><div class="date">Копилка</div><h1>Мои опоры</h1>
      <p class="slogan">Фразы и осознания, к которым можно вернуться в сложный момент.</p></header>
    ${list.length ? `<button class="btn soft" data-act="random-opora">Открыть случайную опору</button>` : ''}
    ${S.opora ? `<div class="accent block"><p class="manifest">${esc(S.opora)}</p></div>` : ''}
    <div class="composer block"><textarea id="newopora" placeholder="Своя фраза-опора"></textarea>
      <div class="row" style="justify-content:flex-end"><button class="btn" data-act="add-opora">Сохранить</button></div></div>
    <div class="notes">${list.length ? list.map(o => `<article class="note" data-id="${o.id}"><div class="txt manifest" style="font-size:18px">${esc(o.text)}</div>
      <div class="top" style="margin-top:6px"><span class="meta">${o.date ? esc(dateLabel(o.date)) : ''}</span><span class="grow" style="flex:1"></span>
      <button class="icon" data-act="del-opora" aria-label="Убрать">${I.trash}</button></div></article>`).join('')
      : '<p class="empty">Нажимай звёздочку у заметки или манифеста, и они появятся здесь.</p>'}</div>`;
}

// ---------- ещё ----------
async function renderMore() {
  tabs.hidden = false; setTabs(); app.className = '';
  const st = AI.status(), last = await SY.lastSync();
  const own = {};
  for (const n of Object.keys(AU.PRACTICES)) own[n] = await AU.hasOwn(n);
  app.innerHTML = `<header class="dayhead"><div class="date">Настройки</div><h1>Ещё</h1></header>
  <section class="card"><h3>ИИ на этом устройстве</h3>
    <p class="small" id="aimore" style="margin:6px 0 12px"></p>
    ${st === 'ready' ? `<button class="btn ghost" data-act="ai-forget">Удалить модель с устройства</button>`
      : st === 'loading' ? '' : `<p style="margin-bottom:12px">ИИ разбирает заметки прямо на устройстве, записи никуда не уходят. Один раз скачивается модель ${AI.modelSize()}, лучше по Wi-Fi.</p>
      <button class="btn" data-act="ai-on">Скачать и включить ИИ</button>`}
  </section>
  <section class="card block"><h3>Экран «Сегодня»</h3>
    <p style="margin:6px 0 12px">Порядок карточек-сфер и какие из них показывать.</p>
    <button class="btn" data-act="edit-screen-more">Изменить экран</button>
  </section>
  <section class="card block"><h3>Синхронизация</h3>
    <p class="small" style="margin:6px 0 12px">${SY.configured() ? (last ? 'Последний раз: ' + esc(new Date(last).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })) : 'Ещё не было. Нужен вход в Google один раз на каждом устройстве.') : 'Синхронизацию через Google Диск ещё не настроили.'}</p>
    <p style="margin-bottom:12px">iPhone, iPad и компьютер обмениваются записями, сферами и целями через скрытую папку дневника на твоём Google Диске. Только по кнопке.</p>
    <button class="btn" data-act="sync" ${SY.configured() ? '' : 'disabled'}>Синхронизировать</button>
  </section>
  <section class="card block"><h3>Копия дневника</h3>
    <p style="margin:6px 0 12px">Все записи и фото хранятся на этом устройстве. Время от времени сохраняй копию в файл.</p>
    <div class="row" style="flex-wrap:wrap"><button class="btn" data-act="export">Сохранить копию</button>
    <label class="btn ghost">Восстановить из копии<input type="file" accept="application/json,.json" hidden data-act="import"></label></div>
  </section>
  <section class="card block"><h3>Свои аудио-настройки</h3>
    <p style="margin:6px 0 12px">Можно заменить голос устройства своей записью.</p>
    ${Object.keys(AU.PRACTICES).map(n => `<div class="row" style="margin-top:8px"><span class="grow">${esc(n)}${own[n] ? ' <span class="small">· своя запись</span>' : ''}</span>
      ${own[n] ? `<button class="chip sm" data-act="own-del" data-name="${esc(n)}">Убрать</button>` : `<label class="chip sm">Загрузить<input type="file" accept="audio/*" hidden data-act="own-add" data-name="${esc(n)}"></label>`}</div>`).join('')}
  </section>
  <section class="card block"><h3>Как поставить на экран «Домой»</h3>
    <p style="margin-top:6px">iPhone и iPad: в Safari нажми «Поделиться», потом «На экран „Домой“». Компьютер: в Chrome или Edge значок установки в адресной строке.</p>
    <button class="btn ghost" style="margin-top:12px" data-act="replay-onb">Показать знакомство ещё раз</button>
  </section>`;
  updateAiMore();
}
function updateAiMore() {
  const el = $('#aimore'); if (!el) return;
  const st = AI.status();
  el.textContent = st === 'ready' || st === 'loading' || st === 'error' || st === 'unsupported' ? aiText : 'Сейчас метки и итог подбираются по словам.';
}

// ---------- навигация ----------
const NAV = () => [['today', 'Сегодня', I.sun], ['goals', 'Цели', I.target], ['medals', 'Медали', I.medal], ['archive', 'Архив', I.archive], ['opory', 'Опоры', I.heart], ['more', 'Ещё', I.more]];
function setTabs() {
  const t = NAV();
  tabs.innerHTML = t.map(([v, l, ic]) => `<button class="${S.view === v ? 'on' : ''}" data-tab="${v}">${ic}<span>${l}</span></button>`).join('');
  side.hidden = false;
  side.innerHTML = `<div class="brand"><span class="mono-a">А</span><div><b>Дневник</b><span class="small">Анастасия · 2027</span></div></div>
    ${t.map(([v, l, ic]) => `<button class="${S.view === v ? 'on' : ''}" data-tab="${v}">${ic}<span>${v === 'goals' ? 'Цели 2027' : l}</span></button>`).join('')}`;
}
async function go(view) {
  flush();
  S.view = view;
  if (view === 'today') { if (!S.day || S.day.date !== S.date) S.day = await DB.getDay(S.date); await SP.loadRecent(S.date); renderToday(); }
  else if (view === 'goals') await renderGoals();
  else if (view === 'medals') await renderMedals();
  else if (view === 'archive') await renderArchive();
  else if (view === 'opory') await renderOpory();
  else if (view === 'more') await renderMore();
  window.scrollTo(0, 0);
}
function onNav(e) {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  if (b.dataset.tab === 'today' && !isToday()) { S.date = DB.localDate(); S.day = null; }
  S.editing = false;
  go(b.dataset.tab);
}
tabs.addEventListener('click', onNav);
side.addEventListener('click', onNav);

// ---------- заметки ----------
async function addNote(text, mode) {
  text = text.trim(); if (!text) return;
  DB.persist();
  const n = { id: DB.uid(), t: DB.now(), at: Date.now(), time: hm(), text, kind: 'note', tag: mode === 'fast' ? '' : FB.tagNote(text) };
  if (mode !== 'fast') n.busy = true;
  S.day.notes.push(n);
  await DB.putDay(S.day);
  if ($('#notes')) $('#notes').innerHTML = notesHTML();
  updateHead();
  if (mode === 'fast') return;
  const r = await AI.noteReply(text);
  Object.assign(n, { tag: r.tag, ess: r.essence, rep: r.reply, busy: false, t: DB.now() });
  delete n.busy;
  await DB.putDay(S.day);
  if ($('#notes')) $('#notes').innerHTML = notesHTML();
}

// ---------- фото ----------
function compress(file, max = 1600) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Не получилось открыть фото')); };
    img.src = url;
  });
}
function openPhoto(id) {
  const p = (S.day.photos || []).find(x => x.id === id); if (!p) return;
  const v = document.createElement('div'); v.className = 'viewer';
  v.innerHTML = `<img src="${p.data}" alt=""><div class="bar"><input type="text" class="grow" value="${esc(p.cap || '')}" placeholder="Подпись к фото" style="flex:1">
    <button class="btn ghost" data-del style="color:#fff;border-color:#444">Удалить</button><button class="btn" data-x>Готово</button></div>`;
  document.body.appendChild(v);
  const inp = v.querySelector('input');
  v.querySelector('[data-x]').onclick = async () => { if (inp.value !== (p.cap || '')) { p.cap = inp.value; p.t = DB.now(); await DB.putDay(S.day); } v.remove(); };
  v.querySelector('[data-del]').onclick = async () => {
    if (!(await ask('Удалить это фото из дня?', 'Удалить'))) return;
    p.deleted = true; p.data = ''; p.t = DB.now(); await DB.putDay(S.day); v.remove(); $('#photos').innerHTML = photosHTML();
  };
}

// ---------- пауза-дыхание ----------
function breathing(sec = 120) {
  sheet(`<h3>Пауза</h3><p class="small">Вдох на 4 счёта, выдох на 6. Остальное подождёт.</p><div class="breath" id="br">Вдох</div><p class="small" style="text-align:center" id="brt"></p>
    <button class="btn ghost wide" data-close style="margin-top:12px">Закончить</button>`, (el, close) => {
    const b = el.querySelector('#br'), t = el.querySelector('#brt'); let left = sec, phase = 0;
    const tick = () => {
      if (!document.body.contains(el)) return clearInterval(iv);
      left--; t.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      phase = (phase + 1) % 10; const inh = phase < 4; b.classList.toggle('in', inh); b.textContent = inh ? 'Вдох' : 'Выдох';
      if (left <= 0) { clearInterval(iv); b.textContent = 'Готово'; b.classList.remove('in'); }
    };
    b.classList.add('in'); const iv = setInterval(tick, 1000);
  });
}

// ---------- голос ----------
let rec = null;
function dictate(btn) {
  const target = document.getElementById(btn.dataset.target); if (!target || !SR) return;
  if (rec) { rec.stop(); return; }
  rec = new SR(); rec.lang = 'ru-RU'; rec.interimResults = false; rec.continuous = false;
  btn.classList.add('on');
  rec.onresult = e => {
    const t = [...e.results].map(r => r[0].transcript).join(' ');
    target.value = (target.value ? target.value.trimEnd() + ' ' : '') + t;
    target.dispatchEvent(new Event('input', { bubbles: true }));
  };
  rec.onerror = () => toast('Не получилось распознать. Можно надиктовать с клавиатуры, значок микрофона на ней.');
  rec.onend = () => { btn.classList.remove('on'); rec = null; };
  try { rec.start(); } catch (e) { rec = null; btn.classList.remove('on'); }
}

// ---------- копия ----------
async function exportCopy() {
  const data = await DB.exportAll();
  const name = `Дневник-копия-${DB.localDate()}.json`;
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}

// ---------- синхронизация ----------
async function runSync() {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = 'Синхронизирую…'; document.body.appendChild(t);
  try {
    const r = await SY.sync(s => { t.textContent = s; });
    t.remove();
    if (!r) return; // ушли на вход в Google
    toast(r.pulled || r.pushed ? `Готово: получено ${r.pulled}, отправлено ${r.pushed}` : 'Всё уже совпадает');
    S.day = await DB.getDay(S.date);
    go(S.view);
  } catch (e) { t.remove(); toast(e.message === 'not-configured' ? 'Синхронизацию ещё не настроили' : 'Не получилось: ' + e.message, 4000); }
}

// ---------- события ----------
app.addEventListener('input', e => {
  if (SP.onInput(e)) return;
  if (e.target.matches('[data-g-range]')) { GO.onRange(e); return; }
  const k = e.target.dataset.f; if (!k || !S.day) return;
  DB.setF(S.day, k, e.target.value); saveSoon();
  if (['morning', 'manifest'].includes(k)) updateHead();
  if (k === 'state') document.querySelectorAll('[data-act=state]').forEach(b => b.classList.toggle('on', b.dataset.v === e.target.value));
});

app.addEventListener('change', async e => {
  const el = e.target, act = el.dataset.act;
  if (act === 'add-photo') {
    for (const f of el.files) {
      try { const data = await compress(f); S.day.photos.push({ id: DB.uid(), t: DB.now(), at: Date.now(), data, cap: '' }); }
      catch (err) { toast(err.message); }
    }
    DB.persist(); await DB.putDay(S.day); $('#photos').innerHTML = photosHTML();
  } else if (act === 'import') {
    try { const data = JSON.parse(await el.files[0].text()); await DB.importAll(data); toast('Копия восстановлена'); S.day = await DB.getDay(S.date); }
    catch (err) { toast('Не получилось: ' + err.message, 4000); }
    el.value = '';
  } else if (act === 'own-add') {
    const f = el.files[0]; if (!f) return;
    await AU.setOwn(el.dataset.name, f); toast('Запись сохранена'); renderMore();
  }
});

app.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'INPUT') return;
  const act = b.dataset.act, noteEl = b.closest('.note'), nid = noteEl && noteEl.dataset.id;
  if (act.startsWith('g-')) { await GO.handle(act, b); return; }
  if (act.startsWith('edit-') && act !== 'edit-screen' && act !== 'edit-screen-more') { if (await SP.handleEdit(act, b)) renderToday(); return; }
  if (S.day && await SP.handle(act, b)) { updateHead(); return; }
  switch (act) {
    case 'edit-screen': S.editing = !S.editing; renderToday(); break;
    case 'edit-screen-more': S.editing = true; S.view = 'today'; await go('today'); break;
    case 'nav': S.editing = false; go(b.dataset.to); break;
    case 'quick': await quickSubmit(); break;
    case 'onb-next':
      if (S.onb < 3) { S.onb++; renderCover(); } else { await DB.setMeta('onboarded', true); go('today'); }
      break;
    case 'onb-skip': await DB.setMeta('onboarded', true); go('today'); break;
    case 'replay-onb': S.onb = 0; renderCover(); break;
    case 'go': { const el = document.getElementById(b.dataset.to); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => el.focus(), 350); } break; }
    case 'to-today': S.date = DB.localDate(); S.day = null; S.planOpen = false; go('today'); break;
    case 'state': {
      const v = F('state') === b.dataset.v ? '' : b.dataset.v;
      DB.setF(S.day, 'state', v); saveSoon();
      document.querySelectorAll('[data-act=state]').forEach(x => x.classList.toggle('on', x.dataset.v === v));
      const inp = app.querySelector('input[data-f=state]'); if (inp) inp.value = v;
      const pl = $('[data-card=morning] .player'); if (pl && !AU.nowPlaying()) pl.outerHTML = player(AU.MORNING_STATES.includes(v) ? v : 'Спокойствие');
      break;
    }
    case 'mood': {
      const v = F('mood') === b.dataset.v ? '' : b.dataset.v;
      DB.setF(S.day, 'mood', v); saveSoon(); updateHead();
      document.querySelectorAll('[data-act=mood]').forEach(x => x.classList.toggle('on', x.dataset.v === v));
      break;
    }
    case 'suggest-manifest': {
      b.disabled = true; b.textContent = 'Думаю…';
      const m = await AI.manifest(F('morning'), F('state'), F('behavior'), F('step'));
      const el = $('#manifest'); el.value = m; DB.setF(S.day, 'manifest', m); saveSoon();
      b.disabled = false; b.textContent = 'Подсказать ещё';
      break;
    }
    case 'star-manifest': {
      const m = F('manifest').trim(); if (!m) { toast('Сначала напиши манифест-строку'); break; }
      await DB.putOpora({ id: DB.uid(), text: m, date: S.date, src: 'manifest' }); toast('Добавлено в «Мои опоры»'); break;
    }
    case 'play': {
      const name = b.dataset.name;
      AU.play(name, p => { const bar = document.querySelector(`[data-player="${CSS.escape(name)}"] .bar i`); if (bar) bar.style.width = Math.round(p * 100) + '%'; });
      break;
    }
    case 'stop': AU.stop(); break;
    case 'mode':
      S.mode = S.mode === b.dataset.v ? 'free' : b.dataset.v; S.event = null; S.crane = null;
      document.querySelectorAll('[data-act=mode]').forEach(x => x.classList.toggle('on', x.dataset.v === S.mode));
      $('#composer').innerHTML = composerHTML(); $('#flowtext') && $('#flowtext').focus();
      break;
    case 'add-note': { const t = $('#flowtext'); const v = t.value; t.value = ''; await addNote(v, S.mode); break; }
    case 'event-next': {
      const t = $('#flowtext'); S.event = S.event || { i: 0, a: [] }; S.event.a[S.event.i] = t.value.trim();
      if (S.event.i < 2) { S.event.i++; $('#composer').innerHTML = composerHTML(); $('#flowtext').focus(); break; }
      b.disabled = true; b.textContent = 'Собираю…';
      const card = await AI.beforeEvent(S.event.a);
      S.day.notes.push({ id: DB.uid(), t: DB.now(), at: Date.now(), time: hm(), kind: 'event', text: S.event.a[0] || 'Перед событием', card });
      await DB.putDay(S.day); S.mode = 'free'; S.event = null;
      renderToday(); setTimeout(() => { const l = document.querySelector('#notes .note:last-child'); l && l.scrollIntoView({ block: 'center' }); }, 50);
      break;
    }
    case 'crane-go': {
      const t = $('#flowtext'); if (!t.value.trim()) { toast('Перечисли хотя бы пару дел'); break; }
      b.disabled = true; b.textContent = 'Выбираю…';
      const v = t.value; S.crane = await AI.stopCrane(v); S.crane.src = v;
      $('#composer').innerHTML = composerHTML(); break;
    }
    case 'crane-done': {
      const c = S.crane;
      S.day.notes.push({ id: DB.uid(), t: DB.now(), at: Date.now(), time: hm(), kind: 'crane', text: 'Главный шаг: ' + c.main, card: c.later.length ? 'Подождёт: ' + c.later.join(', ') : '' });
      await DB.putDay(S.day); S.mode = 'free'; S.crane = null; renderToday(); break;
    }
    case 'pause': breathing(120); break;
    case 'retag': {
      const n = S.day.notes.find(x => x.id === nid); if (!n) break;
      sheet(`<h3>Метка заметки</h3><div class="chips">${FB.TAGS.map(t => `<button class="chip ${t === n.tag ? 'on' : ''}" data-t="${t}">${t}</button>`).join('')}<button class="chip" data-t="">Без метки</button></div>`,
        (el, close) => el.addEventListener('click', async ev => { const c = ev.target.closest('[data-t]'); if (!c) return; n.tag = c.dataset.t; n.t = DB.now(); await DB.putDay(S.day); close(); $('#notes').innerHTML = notesHTML(); }));
      break;
    }
    case 'star-note': {
      const n = S.day.notes.find(x => x.id === nid); if (!n) break;
      await DB.putOpora({ id: DB.uid(), text: n.ess && n.text.length > 160 ? n.ess : n.text, date: S.date, src: 'note' }); toast('Добавлено в «Мои опоры»'); break;
    }
    case 'del-note': {
      const n = S.day.notes.find(x => x.id === nid); if (!n) break;
      if (!(await ask('Удалить эту заметку?', 'Удалить'))) break;
      n.deleted = true; n.text = ''; n.card = ''; n.rep = ''; n.ess = ''; n.t = DB.now(); await DB.putDay(S.day); $('#notes').innerHTML = notesHTML(); break;
    }
    case 'photo': openPhoto(b.dataset.id); break;
    case 'evening': {
      b.disabled = true; b.textContent = 'Собираю…';
      const g = [1, 2, 3].map(i => F('grat' + i)).filter(Boolean).join('; ');
      const s = await AI.evening(liveNotes().filter(n => n.text), g);
      const cur = F('summary').trim();
      const v = cur ? cur + '\n\n' + s : s;
      $('#summary').value = v; DB.setF(S.day, 'summary', v); saveSoon();
      b.disabled = false; b.textContent = 'Собрать ещё раз';
      break;
    }
    case 'month': {
      const base = S.month || DB.localDate().slice(0, 7); const [y, m] = base.split('-').map(Number);
      const d = new Date(y, m - 1 + Number(b.dataset.d), 1); S.month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      renderArchive(); break;
    }
    case 'open-day': flush(); S.date = b.dataset.date; S.day = await DB.getDay(S.date); S.mode = 'free'; S.planOpen = false; S.view = 'today'; await SP.loadRecent(S.date); renderToday(); window.scrollTo(0, 0); break;
    case 'random-opora': { const l = await DB.allOpory(); S.opora = l.length ? l[Math.floor(Math.random() * l.length)].text : null; renderOpory(); break; }
    case 'add-opora': { const t = $('#newopora').value.trim(); if (!t) break; await DB.putOpora({ id: DB.uid(), text: t, date: DB.localDate(), src: 'own' }); renderOpory(); break; }
    case 'del-opora': {
      const id = b.closest('.note').dataset.id;
      if (!(await ask('Убрать эту опору?', 'Убрать'))) break;
      const all = await DB.allOporyRaw(); const o = all.find(x => x.id === id); if (o) { o.deleted = true; await DB.putOpora(o); }
      renderOpory(); break;
    }
    case 'ai-on': AI.init(); renderMore(); break;
    case 'ai-forget': if (await ask('Удалить модель ИИ с устройства? Записи останутся.', 'Удалить')) { await AI.forget(); renderMore(); } break;
    case 'sync': runSync(); break;
    case 'export': exportCopy(); break;
    case 'own-del': await AU.removeOwn(b.dataset.name); renderMore(); break;
    case 'mic': dictate(b); break;
  }
});

// ---------- «Расскажи про день» ----------
async function quickSubmit() {
  const inp = $('#quick'); if (!inp) return;
  const v = inp.value.trim(); if (!v) { inp.focus(); return; }
  inp.value = '';
  const r = SP.quick(v);
  if (r.done.length) { r.touched.forEach(id => SP.refresh(id, EXTRA)); updateHead(); toast('Записала: ' + r.done.join(', ')); }
  else { await addNote(v, 'free'); toast('Добавила в «Поток дня»'); }
}
app.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'quick') { e.preventDefault(); quickSubmit(); } });

// ---------- контекст для карточек-сфер и целей ----------
const CTX = {
  S, toast, sheet, ask, breathing, saveSoon, extra: EXTRA,
  onChange: () => updateHead(),
  rerender: async () => { const y = window.scrollY; await go(S.view); window.scrollTo(0, y); }
};
SP.bindDrag(app);
let lastCols = null;
window.addEventListener('resize', () => {
  if (S.view !== 'today' || S.editing) return;
  const c2 = twoCols(); if (lastCols === null) { lastCols = c2; return; }
  if (c2 !== lastCols && !(document.activeElement && document.activeElement.matches('input,textarea'))) { lastCols = c2; renderToday(); }
});

// ---------- статус ИИ и аудио ----------
AI.onStatus((st, text) => { aiText = text; updateAiStat(); updateAiMore(); if (S.view === 'more' && (st === 'ready' || st === 'error' || st === 'unsupported')) renderMore(); });
AU.setOnChange(() => {
  document.querySelectorAll('.player').forEach(p => {
    const name = p.dataset.player, on = AU.nowPlaying() === name;
    const btn = p.querySelector('[data-act]'); btn.dataset.act = on ? 'stop' : 'play'; btn.innerHTML = on ? I.stop : I.play;
    if (!on) { const bar = p.querySelector('.bar i'); if (bar && bar.style.width === '100%') setTimeout(() => { bar.style.width = '0'; }, 1500); }
  });
});

// ---------- гороскоп ----------
async function loadHoro() {
  try {
    const r = await fetch('horoscope.json', { cache: 'no-cache' });
    if (r.ok) { S.horo = await r.json(); if (S.view === 'today' && isToday()) { const el = document.querySelector('.horo'); if (el) el.outerHTML = horoHTML(); } }
  } catch (e) {}
}

// ---------- запуск ----------
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { flush(); return; }
  const today = DB.localDate();
  // наступил новый день, пока был открыт вчерашний «сегодняшний» лист
  if (today !== S.openedOn) {
    const wasToday = S.date === S.openedOn; S.openedOn = today;
    if (wasToday && S.view === 'today' && !document.activeElement.matches('input,textarea')) { S.date = today; S.day = null; go('today'); }
    loadHoro();
  }
});
window.addEventListener('pagehide', flush);

(async function start() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const back = await SY.handleRedirect();
  await SP.init(CTX); GO.init(CTX);
  S.day = await DB.getDay(S.date);
  if (!(await DB.getMeta('onboarded', false))) renderCover(); else go('today');
  loadHoro();
  AI.autoStart();
  if (back) runSync();
})();
