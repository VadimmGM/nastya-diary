// Хранилище дневника: IndexedDB в браузере устройства.
// Данные: дни (по дате), опоры, служебные значения.
// Каждое поле дня и каждая заметка хранят время изменения (t), чтобы синхронизация
// могла сливать записи с разных устройств без потерь.

const DB_NAME = 'nastya-diary';
const DB_VER = 1;
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, DB_VER);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('days')) db.createObjectStore('days', { keyPath: 'date' });
      if (!db.objectStoreNames.contains('opory')) db.createObjectStore('opory', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}

function tx(store, mode, fn) {
  return open().then(db => new Promise((res, rej) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let out;
    Promise.resolve(fn(s)).then(v => { out = v; });
    t.oncomplete = () => res(out);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  }));
}

const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const now = () => Date.now();
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function localDate(d = new Date()) {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

export function emptyDay(date) {
  return { date, f: {}, notes: [], photos: [], u: 0 };
}

export async function getDay(date) {
  const d = await tx('days', 'readonly', s => req(s.get(date)));
  return d || emptyDay(date);
}

export async function putDay(day) {
  day.u = now();
  await tx('days', 'readwrite', s => req(s.put(day)));
  return day;
}

// Дни в промежутке дат (включительно), без чтения всего дневника
export async function daysRange(from, to) {
  const list = await tx('days', 'readonly', s => req(s.getAll(IDBKeyRange.bound(from, to))));
  return list || [];
}

export async function allDays() {
  const list = await tx('days', 'readonly', s => req(s.getAll()));
  return (list || []).sort((a, b) => a.date < b.date ? 1 : -1);
}

// Значение поля дня
export const fv = (day, k, def = '') => (day.f[k] && day.f[k].v !== undefined) ? day.f[k].v : def;
export function setF(day, k, v) { day.f[k] = { v, t: now() }; }

export async function allOpory() {
  const l = await tx('opory', 'readonly', s => req(s.getAll()));
  return (l || []).filter(o => !o.deleted).sort((a, b) => b.t - a.t);
}
export async function allOporyRaw() { return (await tx('opory', 'readonly', s => req(s.getAll()))) || []; }
export async function putOpora(o) { o.t = now(); await tx('opory', 'readwrite', s => req(s.put(o))); }

export async function getMeta(k, def = null) {
  const v = await tx('meta', 'readonly', s => req(s.get(k)));
  return v === undefined ? def : v;
}
export async function setMeta(k, v) { await tx('meta', 'readwrite', s => req(s.put(v, k))); }

// ---- Слияние (для синхронизации и восстановления из копии) ----
function mergeList(a = [], b = []) {
  const m = new Map();
  for (const x of a) m.set(x.id, x);
  for (const x of b) { const o = m.get(x.id); if (!o || (x.t || 0) > (o.t || 0)) m.set(x.id, x); }
  return [...m.values()];
}

export function mergeDay(local, remote) {
  if (!local) return remote;
  if (!remote) return local;
  const out = emptyDay(local.date);
  const keys = new Set([...Object.keys(local.f || {}), ...Object.keys(remote.f || {})]);
  for (const k of keys) {
    const a = (local.f || {})[k], b = (remote.f || {})[k];
    out.f[k] = !a ? b : !b ? a : ((b.t || 0) > (a.t || 0) ? b : a);
  }
  out.notes = mergeList(local.notes, remote.notes).sort((x, y) => (x.at || 0) - (y.at || 0));
  out.photos = mergeList(local.photos, remote.photos).sort((x, y) => (x.at || 0) - (y.at || 0));
  out.u = Math.max(local.u || 0, remote.u || 0);
  return out;
}

export async function saveMergedDay(remote) {
  const local = await tx('days', 'readonly', s => req(s.get(remote.date)));
  const m = mergeDay(local, remote);
  await tx('days', 'readwrite', s => req(s.put(m)));
  return m;
}

export async function mergeOpory(list) {
  const cur = await allOporyRaw();
  const merged = mergeList(cur, list);
  await tx('opory', 'readwrite', s => { for (const o of merged) s.put(o); });
}

// ---- Настройки экрана и сфер (синхронизируются по полям) ----
export async function getCfgRaw() { return (await getMeta('cfg', null)) || {}; }
export async function getCfg() {
  const raw = await getCfgRaw(), out = {};
  for (const k of Object.keys(raw)) out[k] = raw[k].v;
  return out;
}
export async function setCfg(k, v) {
  const raw = await getCfgRaw(); raw[k] = { v, t: now() }; await setMeta('cfg', raw);
}
export async function mergeCfg(remote = {}) {
  const raw = await getCfgRaw();
  for (const k of Object.keys(remote)) { const a = raw[k], b = remote[k]; if (b && (!a || (b.t || 0) > (a.t || 0))) raw[k] = b; }
  await setMeta('cfg', raw);
}

// ---- Цели и желания ----
export async function allGoalsRaw() { return (await getMeta('goals', null)) || []; }
export async function allGoals() { return (await allGoalsRaw()).filter(g => !g.deleted); }
export async function putGoal(g) {
  g.t = now();
  const l = await allGoalsRaw(), i = l.findIndex(x => x.id === g.id);
  if (i >= 0) l[i] = g; else l.push(g);
  await setMeta('goals', l);
}
export async function mergeGoals(list = []) { await setMeta('goals', mergeList(await allGoalsRaw(), list)); }

// ---- Кошелёк: карты магазинов ----
export async function allCardsRaw() { return (await getMeta('wallet', null)) || []; }
export async function allCards() { return (await allCardsRaw()).filter(c => !c.deleted); }
export async function putCard(c) {
  c.t = now();
  const l = await allCardsRaw(), i = l.findIndex(x => x.id === c.id);
  if (i >= 0) l[i] = c; else l.push(c);
  await setMeta('wallet', l);
}
export async function mergeCards(list = []) { await setMeta('wallet', mergeList(await allCardsRaw(), list)); }

// Полная копия всех данных
export async function exportAll() {
  const days = await tx('days', 'readonly', s => req(s.getAll()));
  const opory = await allOporyRaw();
  return { app: 'nastya-diary', v: 1, exported: new Date().toISOString(), days, opory, cfg: await getCfgRaw(), goals: await allGoalsRaw(), wallet: await allCardsRaw() };
}

export async function importAll(data) {
  if (!data || data.app !== 'nastya-diary') throw new Error('Это не копия дневника');
  for (const d of data.days || []) await saveMergedDay(d);
  await mergeOpory(data.opory || []);
  if (data.cfg) await mergeCfg(data.cfg);
  if (data.goals) await mergeGoals(data.goals);
  if (data.wallet) await mergeCards(data.wallet);
}

export async function persist() {
  try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (e) {}
  return false;
}
