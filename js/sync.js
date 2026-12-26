// Синхронизация между iPhone, iPad и компьютером через Google Диск Насти.
// Данные лежат в скрытой папке приложения на её Диске (appDataFolder):
// их видит только этот дневник, в обычном списке файлов Диска их нет.
// Запускается только по кнопке.
import { GOOGLE_CLIENT_ID } from './config.js';
import { getMeta, setMeta, allDays, saveMergedDay, allOporyRaw, mergeOpory, getCfgRaw, mergeCfg, allGoalsRaw, mergeGoals, allCardsRaw, mergeCards } from './db.js';

const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const API = 'https://www.googleapis.com/drive/v3';
const UP = 'https://www.googleapis.com/upload/drive/v3';

export const configured = () => !!GOOGLE_CLIENT_ID;

async function S() { return (await getMeta('sync', null)) || { token: '', exp: 0, seen: {}, pushed: {}, last: 0 }; }
async function saveS(s) { await setMeta('sync', s); }

const redirectUri = () => location.origin + location.pathname;

export function connect() {
  const p = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID, redirect_uri: redirectUri(), response_type: 'token',
    scope: SCOPE, include_granted_scopes: 'true', state: 'diary-sync'
  });
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + p.toString();
}

// Вызывается при запуске: если вернулись от Google с ключом доступа, сохраняем его.
export async function handleRedirect() {
  if (!location.hash.includes('access_token=')) return false;
  const h = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, '', location.pathname);
  if (h.get('state') !== 'diary-sync') return false;
  const s = await S();
  s.token = h.get('access_token');
  s.exp = Date.now() + (parseInt(h.get('expires_in') || '3600', 10) - 60) * 1000;
  await saveS(s);
  return true;
}

export async function lastSync() { return (await S()).last; }

async function api(token, url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: { ...(opt.headers || {}), Authorization: 'Bearer ' + token } });
  if (r.status === 401) { const e = new Error('auth'); e.auth = true; throw e; }
  if (!r.ok) throw new Error('Google Диск ответил ошибкой ' + r.status);
  return r;
}

function multipart(meta, body) {
  const b = 'diary' + Math.random().toString(36).slice(2);
  const data = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`;
  return { body: data, headers: { 'Content-Type': 'multipart/related; boundary=' + b } };
}

async function upload(token, existing, name, obj, u) {
  const body = JSON.stringify(obj);
  if (existing) {
    const m = multipart({ appProperties: { u: String(u) } }, body);
    await api(token, `${UP}/files/${existing.id}?uploadType=multipart`, { method: 'PATCH', ...m });
  } else {
    const m = multipart({ name, parents: ['appDataFolder'], appProperties: { u: String(u) } }, body);
    await api(token, `${UP}/files?uploadType=multipart`, { method: 'POST', ...m });
  }
}

const strip = d => JSON.stringify({ f: d.f, notes: d.notes, photos: d.photos });

// Возвращает {pulled, pushed} или бросает ошибку. Если ключ устарел — уходит на вход в Google.
export async function sync(onStep = () => {}) {
  if (!configured()) throw new Error('not-configured');
  const s = await S();
  if (!s.token || Date.now() > s.exp) { connect(); return null; }
  try {
    onStep('Смотрю, что есть на Диске…');
    const list = await (await api(s.token, `${API}/files?spaces=appDataFolder&pageSize=1000&fields=files(id,name,appProperties)`)).json();
    const remote = new Map((list.files || []).map(f => [f.name, f]));
    let pulled = 0, pushed = 0;
    const remoteDays = new Map();

    for (const [name, f] of remote) {
      const ru = (f.appProperties && f.appProperties.u) || '0';
      if (s.seen[name] === ru) continue;
      onStep('Забираю записи с других устройств…');
      const obj = await (await api(s.token, `${API}/files/${f.id}?alt=media`)).json();
      if (name === 'opory.json') { await mergeOpory(obj.opory || []); }
      else if (name === 'cfg.json') { await mergeCfg(obj.cfg || {}); }
      else if (name === 'goals.json') { await mergeGoals(obj.goals || []); }
      else if (name === 'wallet.json') { await mergeCards(obj.wallet || []); }
      else if (name.startsWith('day-')) { await saveMergedDay(obj); remoteDays.set(obj.date, strip(obj)); }
      s.seen[name] = ru; pulled++;
    }

    onStep('Отправляю новые записи…');
    for (const d of await allDays()) {
      const name = `day-${d.date}.json`;
      const changedHere = (d.u || 0) > (s.pushed[d.date] || 0);
      const differs = remoteDays.has(d.date) && remoteDays.get(d.date) !== strip(d);
      if (!changedHere && !differs) continue;
      const u = Math.max(d.u || 0, Date.now());
      await upload(s.token, remote.get(name), name, d, u);
      s.pushed[d.date] = d.u || 0; s.seen[name] = String(u); pushed++;
    }

    const opory = await allOporyRaw();
    const ou = opory.reduce((m, o) => Math.max(m, o.t || 0), 0);
    if (ou > (s.pushed.__opory || 0)) {
      const u = Date.now();
      await upload(s.token, remote.get('opory.json'), 'opory.json', { opory }, u);
      s.pushed.__opory = ou; s.seen['opory.json'] = String(u); pushed++;
    }

    // настройки экрана и сфер
    const cfg = await getCfgRaw();
    const cu = Object.values(cfg).reduce((m, x) => Math.max(m, (x && x.t) || 0), 0);
    if (cu > (s.pushed.__cfg || 0)) {
      const u = Date.now();
      await upload(s.token, remote.get('cfg.json'), 'cfg.json', { cfg }, u);
      s.pushed.__cfg = cu; s.seen['cfg.json'] = String(u); pushed++;
    }
    // цели и желания
    const goals = await allGoalsRaw();
    const gu = goals.reduce((m, g) => Math.max(m, g.t || 0), 0);
    if (gu > (s.pushed.__goals || 0)) {
      const u = Date.now();
      await upload(s.token, remote.get('goals.json'), 'goals.json', { goals }, u);
      s.pushed.__goals = gu; s.seen['goals.json'] = String(u); pushed++;
    }

    // кошелёк
    const wallet = await allCardsRaw();
    const wu = wallet.reduce((m, c) => Math.max(m, c.t || 0), 0);
    if (wu > (s.pushed.__wallet || 0)) {
      const u = Date.now();
      await upload(s.token, remote.get('wallet.json'), 'wallet.json', { wallet }, u);
      s.pushed.__wallet = wu; s.seen['wallet.json'] = String(u); pushed++;
    }

    s.last = Date.now();
    await saveS(s);
    return { pulled, pushed };
  } catch (e) {
    if (e.auth) { s.token = ''; await saveS(s); connect(); return null; }
    await saveS(s);
    throw e;
  }
}

export async function disconnect() { const s = await S(); s.token = ''; s.exp = 0; await saveS(s); }
