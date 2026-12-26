// Цели и желания на 2027 год: по сферам жизни, у цели есть шаги и прогресс, у желания — «сбылось».
import * as DB from './db.js';

let C = null;
export function init(ctx) { C = ctx; }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const SPHERES = [
  { id: 'health', t: 'Здоровье и спорт', i: '🌿', ideas: ['Тренироваться 3 раза в неделю', 'Спать 8 часов', 'Пить 2 литра воды в день', 'Пройти чек-ап'] },
  { id: 'beauty', t: 'Красота и уход', i: '🌸', ideas: ['Свой уход утром и вечером', 'Курс массажа', 'Найти «свой» аромат'] },
  { id: 'love', t: 'Любовь и близкие', i: '🤎', ideas: ['Свидание раз в неделю', 'Звонить маме каждое воскресенье', 'Путешествие вдвоём'] },
  { id: 'money', t: 'Деньги', i: '🪙', ideas: ['Подушка безопасности', 'Записывать траты', 'Откладывать 10% дохода'] },
  { id: 'travel', t: 'Путешествия', i: '✈️', ideas: ['Новая страна', 'Море весной', 'Выходные в новом городе'] },
  { id: 'study', t: 'Учёба и развитие', i: '📚', ideas: ['Прочитать 24 книги', 'Выучить язык до разговорного', 'Пройти курс'] },
  { id: 'blog', t: 'Блог и творчество', i: '🎬', ideas: ['Публиковать 3 рилса в неделю', '10 000 подписчиков', 'Контент-план на месяц'] },
  { id: 'home', t: 'Дом и уют', i: '🕯️', ideas: ['Разобрать гардероб', 'Уголок для себя', 'Растения дома'] },
  { id: 'soul', t: 'Душа и отдых', i: '🫧', ideas: ['Медитация 10 минут', 'Цифровой детокс в выходные', 'Новое хобби'] }
];

const sp = id => SPHERES.find(s => s.id === id) || SPHERES[SPHERES.length - 1];
export const progress = g => g.kind === 'wish' ? (g.done ? 1 : 0) : g.done ? 1 : (g.steps && g.steps.length) ? g.steps.filter(s => s.done).length / g.steps.length : (g.p || 0) / 100;
const pct = g => Math.round(progress(g) * 100);

function ring(p) {
  const r = 46, L = 2 * Math.PI * r;
  return `<svg class="ring" viewBox="0 0 112 112" aria-hidden="true"><circle cx="56" cy="56" r="${r}" class="rb" stroke-width="10"/><circle cx="56" cy="56" r="${r}" class="rf" stroke-width="10" stroke-dasharray="${L.toFixed(1)}" stroke-dashoffset="${(L * (1 - p)).toFixed(1)}" transform="rotate(-90 56 56)"/></svg>`;
}

// Скрытые сферы и примеры — в настройках (синхронизируются вместе с остальными)
async function hiddenSets() {
  const cfg = await DB.getCfg();
  return { sph: new Set(cfg.goalSphHidden || []), idea: new Set(cfg.goalIdeaHidden || []) };
}
const ideaKey = (sid, t) => sid + '|' + t;

export async function render() {
  const S = C.S, all = await DB.allGoals();
  const hid = await hiddenSets(); C.hidSph = hid.sph;
  const shown = SPHERES.filter(s => !hid.sph.has(s.id));
  const hiddenCount = hid.sph.size + hid.idea.size;
  const kind = S.gkind || 'goal';
  const goals = all.filter(g => g.kind !== 'wish'), wishes = all.filter(g => g.kind === 'wish');
  const avg = goals.length ? goals.reduce((m, g) => m + progress(g), 0) / goals.length : 0;
  const list = kind === 'wish' ? wishes : goals;
  return `<header class="dayhead"><div class="date">План на год</div><h1>Цели и желания 2027</h1>
      <p class="slogan">Чего ты хочешь — и маленькие шаги, чтобы это случилось.</p></header>
    <section class="gc gsum"><div class="ringbox">${ring(avg)}<div class="rc"><b class="big">${Math.round(avg * 100)}</b><span class="small">%</span></div></div>
      <div><p><b>${goals.length}</b> ${goals.length === 1 ? 'цель' : goals.length > 1 && goals.length < 5 ? 'цели' : 'целей'} · <b>${goals.filter(g => g.done).length}</b> достигнуто</p>
      <p><b>${wishes.length}</b> ${wishes.length === 1 ? 'желание' : wishes.length > 1 && wishes.length < 5 ? 'желания' : 'желаний'} · <b>${wishes.filter(g => g.done).length}</b> сбылось</p>
      <button class="gbtn" data-act="g-new" style="margin-top:10px">+ ${kind === 'wish' ? 'Желание' : 'Цель'}</button></div></section>
    <div class="seg"><button class="${kind === 'goal' ? 'on' : ''}" data-act="g-kind" data-v="goal">Цели</button><button class="${kind === 'wish' ? 'on' : ''}" data-act="g-kind" data-v="wish">Желания</button></div>
    <div class="cols1">${shown.map(s => {
      const l = list.filter(g => (g.sphere || 'soul') === s.id);
      const ideas = s.ideas.filter(x => !hid.idea.has(ideaKey(s.id, x)));
      return `<section class="gc"><header class="gh"><span class="gi">${s.i}</span><h3>${esc(s.t)}</h3><span class="gr">${l.length ? `<span class="pill">${l.filter(g => g.done).length}/${l.length}</span>` : ''}<button class="pill btnp" data-act="g-new" data-s="${s.id}" aria-label="Добавить">+</button><button class="pill btnp" data-act="g-sph-hide" data-s="${s.id}" aria-label="Убрать сферу «${esc(s.t)}»">×</button></span></header>
        ${l.length ? l.map(g => goalHTML(g)).join('') : ideas.length ? `<p class="small" style="margin-bottom:8px">Примеры: нажми, чтобы сделать целью, × — убрать пример.</p><div class="chips">${ideas.map(x => `<span class="ichip"><button class="chip sm" data-act="g-idea" data-s="${s.id}" data-t="${esc(x)}">${esc(x)}</button><button class="ix" data-act="g-idea-hide" data-s="${s.id}" data-t="${esc(x)}" aria-label="Убрать пример «${esc(x)}»">×</button></span>`).join('')}</div>` : '<p class="small">Пока пусто. Нажми «+», чтобы добавить своё.</p>'}</section>`;
    }).join('')}</div>
    ${hiddenCount ? `<div class="toolrow"><span class="grow"></span><button class="pill btnp" data-act="g-unhide">Вернуть убранное (${hiddenCount})</button></div>` : ''}`;
}

function goalHTML(g) {
  const open = C.S.gopen === g.id;
  if (g.kind === 'wish') return `<div class="goal ${g.done ? 'done' : ''}" data-id="${g.id}"><div class="grow1"><button class="ck ${g.done ? 'on' : ''}" data-act="g-done" aria-pressed="${!!g.done}" aria-label="Сбылось"><i></i></button>
      <button class="gt" data-act="g-open"><b>${esc(g.title)}</b>${g.due ? `<span class="small"> · ${esc(monthLabel(g.due))}</span>` : ''}</button></div>
      ${open ? `<div class="gx">${g.note ? `<p class="small">${esc(g.note)}</p>` : ''}<div class="chips"><button class="gbtn" data-act="g-edit">Изменить</button><button class="gbtn" data-act="g-del">Удалить</button></div></div>` : ''}</div>`;
  const p = pct(g);
  return `<div class="goal ${g.done ? 'done' : ''}" data-id="${g.id}">
    <button class="gt" data-act="g-open"><b>${esc(g.title)}</b><span class="small">${p}%${g.due ? ' · до ' + esc(monthLabel(g.due)) : ''}${g.steps && g.steps.length ? ` · шагов ${g.steps.filter(s => s.done).length}/${g.steps.length}` : ''}</span></button>
    <div class="pbar"><i style="width:${p}%"></i></div>
    ${open ? `<div class="gx">
      ${g.note ? `<p class="small">${esc(g.note)}</p>` : ''}
      ${(g.steps || []).map(s => `<div class="crow"><button class="ck ${s.done ? 'on' : ''}" data-act="g-step" data-sid="${s.id}" aria-pressed="${!!s.done}" aria-label="Шаг выполнен"><i></i></button><span class="grow">${esc(s.text)}</span>
        <button class="mini" data-act="g-plan" data-sid="${s.id}" title="В план на сегодня" aria-label="В план на сегодня">→ день</button><button class="mini" data-act="g-step-del" data-sid="${s.id}" aria-label="Убрать шаг">×</button></div>`).join('')}
      <div class="padd"><input type="text" placeholder="Новый шаг" data-step-input aria-label="Новый шаг"><button class="gbtn" data-act="g-step-add">Добавить</button></div>
      ${!(g.steps && g.steps.length) ? `<label class="small">Прогресс вручную: <b>${g.p || 0}%</b><input type="range" min="0" max="100" step="5" value="${g.p || 0}" data-g-range></label>` : ''}
      <div class="chips"><button class="gbtn" data-act="g-done">${g.done ? 'Вернуть в работу' : 'Достигнуто ✓'}</button><button class="gbtn" data-act="g-edit">Изменить</button><button class="gbtn" data-act="g-del">Удалить</button></div></div>` : ''}
  </div>`;
}

const monthLabel = m => { const [y, mm] = m.split('-').map(Number); return new Date(y, mm - 1, 1).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }); };

function editor(g) {
  const isNew = !g.id;
  g = { kind: C.S.gkind || 'goal', sphere: 'health', title: '', note: '', due: '', steps: [], ...g };
  const months = Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, '0')}`);
  C.sheet(`<h3>${isNew ? (g.kind === 'wish' ? 'Новое желание' : 'Новая цель') : 'Изменить'}</h3>
    <div class="seg" style="margin:4px 0 10px"><button class="${g.kind !== 'wish' ? 'on' : ''}" data-k="goal">Цель</button><button class="${g.kind === 'wish' ? 'on' : ''}" data-k="wish">Желание</button></div>
    <input type="text" id="gt" value="${esc(g.title)}" placeholder="Что хочу в 2027?">
    <span class="label">Сфера</span><select id="gs">${SPHERES.filter(s => !C.hidSph || !C.hidSph.has(s.id) || s.id === g.sphere).map(s => `<option value="${s.id}" ${s.id === g.sphere ? 'selected' : ''}>${s.i} ${esc(s.t)}</option>`).join('')}</select>
    <span class="label">К какому месяцу</span><select id="gd"><option value="">Без срока</option>${months.map(m => `<option value="${m}" ${m === g.due ? 'selected' : ''}>${esc(monthLabel(m))}</option>`).join('')}</select>
    <span class="label">Зачем мне это (по желанию)</span><textarea id="gn" placeholder="Как я буду себя чувствовать, когда это случится?">${esc(g.note)}</textarea>
    ${isNew ? `<span class="label" data-steps-l>Первые шаги, каждый с новой строки</span><textarea id="gst" data-steps-l placeholder="Например:\nНайти студию рядом с домом\nКупить коврик"></textarea>` : ''}
    <div class="row" style="margin-top:16px"><button class="btn grow" data-ok>Сохранить</button><button class="btn ghost grow" data-close>Отмена</button></div>`, (el, close) => {
    const t = el.querySelector('#gt'); setTimeout(() => t.focus(), 50);
    const showSteps = () => el.querySelectorAll('[data-steps-l]').forEach(x => { x.hidden = g.kind === 'wish'; });
    showSteps();
    el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { g.kind = b.dataset.k; el.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('on', x === b)); showSteps(); });
    el.querySelector('[data-ok]').onclick = async () => {
      const title = t.value.trim(); if (!title) { t.focus(); return; }
      const out = { ...g, id: g.id || DB.uid(), title, sphere: el.querySelector('#gs').value, due: el.querySelector('#gd').value, note: el.querySelector('#gn').value.trim() };
      const st = el.querySelector('#gst');
      if (st && out.kind !== 'wish') out.steps = st.value.split('\n').map(x => x.trim()).filter(Boolean).map(text => ({ id: DB.uid(), text, done: false }));
      if (isNew) { out.created = Date.now(); out.year = 2027; }
      await DB.putGoal(out); C.S.gkind = out.kind; C.S.gopen = out.id; close(); C.rerender();
    };
  });
}

export async function handle(act, b) {
  if (!act.startsWith('g-')) return false;
  const row = b.closest('.goal'), id = row && row.dataset.id;
  const all = await DB.allGoals(), g = id && all.find(x => x.id === id);
  switch (act) {
    case 'g-kind': C.S.gkind = b.dataset.v; break;
    case 'g-new': editor({ sphere: b.dataset.s || 'health' }); return true;
    case 'g-idea': editor({ sphere: b.dataset.s, title: b.dataset.t }); return true;
    case 'g-idea-hide': {
      const cfg = await DB.getCfg(), l = new Set(cfg.goalIdeaHidden || []);
      l.add(ideaKey(b.dataset.s, b.dataset.t)); await DB.setCfg('goalIdeaHidden', [...l]); break;
    }
    case 'g-sph-hide': {
      const sid = b.dataset.s, s = sp(sid), mine = all.filter(x => (x.sphere || 'soul') === sid);
      if (mine.length && !(await C.ask(`Убрать сферу «${s.t}»? Её цели (${mine.length}) не удалятся, их можно вернуть кнопкой «Вернуть убранное».`, 'Убрать'))) return true;
      const cfg = await DB.getCfg(), l = new Set(cfg.goalSphHidden || []);
      l.add(sid); await DB.setCfg('goalSphHidden', [...l]); break;
    }
    case 'g-unhide': await DB.setCfg('goalSphHidden', []); await DB.setCfg('goalIdeaHidden', []); C.toast('Все сферы и примеры вернулись'); break;
    case 'g-open': C.S.gopen = C.S.gopen === id ? null : id; break;
    case 'g-edit': editor(g); return true;
    case 'g-done': g.done = !g.done; await DB.putGoal(g); if (g.done) C.toast(g.kind === 'wish' ? 'Сбылось! 🤎' : 'Цель достигнута! 🤎'); break;
    case 'g-del': if (!(await C.ask('Удалить «' + g.title + '»?', 'Удалить'))) return true; g.deleted = true; await DB.putGoal(g); break;
    case 'g-step': { const s = g.steps.find(x => x.id === b.dataset.sid); s.done = !s.done; await DB.putGoal(g); break; }
    case 'g-step-del': g.steps = g.steps.filter(x => x.id !== b.dataset.sid); await DB.putGoal(g); break;
    case 'g-step-add': { const inp = row.querySelector('[data-step-input]'); const v = inp.value.trim(); if (!v) { inp.focus(); return true; } g.steps = [...(g.steps || []), { id: DB.uid(), text: v, done: false }]; await DB.putGoal(g); break; }
    case 'g-plan': {
      const s = g.steps.find(x => x.id === b.dataset.sid);
      const d = (C.S.day && C.S.day.date === DB.localDate()) ? C.S.day : await DB.getDay(DB.localDate());
      DB.setF(d, 'w.plan', [...(DB.fv(d, 'w.plan', []) || []), { id: DB.uid(), time: '', text: s.text, done: false }]);
      await DB.putDay(d);
      C.toast('Шаг добавлен в «Твой день» на сегодня'); return true;
    }
    default: return false;
  }
  C.rerender(); return true;
}

export async function onRange(e) {
  if (!e.target.matches('[data-g-range]')) return false;
  const id = e.target.closest('.goal').dataset.id, g = (await DB.allGoals()).find(x => x.id === id);
  g.p = Number(e.target.value); await DB.putGoal(g);
  const lab = e.target.parentElement.querySelector('b'); if (lab) lab.textContent = g.p + '%';
  const bar = e.target.closest('.goal').querySelector('.pbar i'); if (bar) bar.style.width = g.p + '%';
  return true;
}
