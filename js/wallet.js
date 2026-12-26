// Кошелёк: карты магазинов и скидочные карты. Карта добавляется сканом камеры, с фото или номером вручную,
// хранится на устройстве (и синхронизируется вместе с дневником) и показывается штрихкодом или QR для кассы.
// Распознавание: ZXing (MIT), рисование линейных штрихкодов: JsBarcode (MIT) — оба лежат в vendor/.
import * as DB from './db.js';

let C = null;
export function init(ctx) { C = ctx; }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const scripts = {};
function loadScript(src) {
  if (!scripts[src]) scripts[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete scripts[src]; rej(new Error('Не загрузилось: ' + src)); }; document.head.appendChild(s); });
  return scripts[src];
}
const libs = () => Promise.all([loadScript('vendor/zxing.min.js'), loadScript('vendor/jsbarcode.min.js')]);

const COLORS = [['Шоколад', '#5A3221', '#2E160D'], ['Карамель', '#B07A50', '#6E4330'], ['Латте', '#D9AE88', '#9A6E4F'], ['Вишня', '#7A2E36', '#3E1218'], ['Олива', '#5E6236', '#2F311A'], ['Графит', '#4A4440', '#1F1B19']];
const grad = i => { const c = COLORS[i % COLORS.length]; return `linear-gradient(140deg,${c[1]},${c[2]})`; };
const FORMATS = { AUTO: 'Определить само', CODE_128: 'Штрихкод CODE 128', EAN_13: 'Штрихкод EAN-13', EAN_8: 'Штрихкод EAN-8', UPC_A: 'Штрихкод UPC-A', CODE_39: 'Штрихкод CODE 39', ITF: 'Штрихкод ITF', QR_CODE: 'QR-код', DATA_MATRIX: 'Data Matrix', AZTEC: 'Aztec' };
const JSB = { CODE_128: 'CODE128', EAN_13: 'EAN13', EAN_8: 'EAN8', UPC_A: 'UPC', UPC_E: 'UPCE', CODE_39: 'CODE39', ITF: 'ITF', CODABAR: 'codabar', CODE_93: 'CODE128' };

function eanOk(d) { const n = d.split('').map(Number), c = n.pop(); const s = n.reverse().reduce((m, x, i) => m + x * (i % 2 ? 1 : 3), 0); return (10 - s % 10) % 10 === c; }
export function guessFormat(code) {
  const v = String(code).trim();
  if (/^\d{13}$/.test(v) && eanOk(v)) return 'EAN_13';
  if (/^\d{8}$/.test(v) && eanOk(v)) return 'EAN_8';
  if (/^\d{12}$/.test(v) && eanOk(v)) return 'UPC_A';
  if (/^[\x20-\x7e]{1,80}$/.test(v)) return 'CODE_128';
  return 'QR_CODE';
}
const tail = code => { const v = String(code || '').replace(/\s/g, ''); return v.length > 4 ? '•••• ' + v.slice(-4) : v; };

// ---------- экран ----------
export async function render() {
  const cards = (await DB.allCards()).sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ru'));
  return `<header class="dayhead"><div class="date">Карты магазинов</div><h1>Кошелёк</h1>
      <p class="slogan">Скидочные и клубные карты всегда под рукой.</p></header>
    <div class="toolrow"><button class="btn" data-act="w-add">+ Добавить карту</button><span class="grow"></span></div>
    ${cards.length ? `<div class="wgrid">${cards.map(c => `<button class="wcard" data-act="w-open" data-id="${c.id}" style="background:${grad(c.color || 0)}">
        <b>${esc(c.name)}</b><span class="mono">${c.code ? esc(tail(c.code)) : 'фото карты'}</span><i aria-hidden="true">${/QR|DATA|AZTEC/.test(c.format || '') ? '▦' : '▮▯▮▮▯▮'}</i></button>`).join('')}</div>`
      : `<section class="gc"><p>Здесь будут твои карты магазинов. Нажми «Добавить карту» и отсканируй штрихкод камерой, выбери фото карты или впиши номер.</p></section>`}
    <p class="small" style="margin-top:14px">Только карты магазинов и скидочные карты. Банковские карты сюда не добавляй.</p>`;
}

// ---------- рисование кода ----------
function drawMatrix(m, scale = 8) {
  const w = m.getWidth(), h = m.getHeight(), q = 2;
  const cv = document.createElement('canvas'); cv.width = (w + q * 2) * scale; cv.height = (h + q * 2) * scale;
  const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#000';
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m.get(x, y)) g.fillRect((x + q) * scale, (y + q) * scale, scale, scale);
  return cv;
}
async function codeEl(card) {
  await libs();
  const Z = window.ZXing, f = card.format || guessFormat(card.code);
  try {
    if (f === 'QR_CODE') { const svg = new Z.BrowserQRCodeSvgWriter().write(card.code, 320, 320); svg.setAttribute('class', 'qr'); return svg; }
    if (f === 'DATA_MATRIX') return drawMatrix(new Z.DataMatrixWriter().encode(card.code, Z.BarcodeFormat.DATA_MATRIX, 0, 0, new Map()));
    if (f === 'AZTEC') return drawMatrix(new Z.AztecCodeWriter().encode(card.code, Z.BarcodeFormat.AZTEC, 0, 0, new Map()));
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    window.JsBarcode(svg, card.code, { format: JSB[f] || 'CODE128', displayValue: false, margin: 12, height: 110, width: 2.4, background: '#ffffff', lineColor: '#000000' });
    svg.setAttribute('class', 'bar'); return svg;
  } catch (e) {
    if (f !== 'CODE_128') return codeEl({ ...card, format: 'CODE_128' });
    throw e;
  }
}

async function openCard(id) {
  const c = (await DB.allCards()).find(x => x.id === id); if (!c) return;
  const v = document.createElement('div'); v.className = 'wview';
  v.innerHTML = `<div class="wv-in"><div class="wv-top" style="background:${grad(c.color || 0)}"><b>${esc(c.name)}</b>${c.note ? `<span class="small">${esc(c.note)}</span>` : ''}</div>
    <div class="wv-code" id="wv-code">${c.code ? '<p class="small">Рисую код…</p>' : ''}${c.photo ? `<img src="${c.photo}" alt="Фото карты">` : ''}</div>
    ${c.code ? `<div class="wv-num mono">${esc(c.code)}</div>` : ''}
    <p class="wv-tip">Прибавь яркость экрана, если касса не считывает.</p>
    <div class="row wv-acts"><button class="btn ghost grow" data-e>Изменить</button><button class="btn grow" data-x>Готово</button></div></div>`;
  document.body.appendChild(v);
  v.querySelector('[data-x]').onclick = () => v.remove();
  v.querySelector('[data-e]').onclick = () => { v.remove(); editor(c); };
  v.addEventListener('click', e => { if (e.target === v) v.remove(); });
  if (c.code) {
    const box = v.querySelector('#wv-code');
    try { const el = await codeEl(c); box.querySelector('p') && box.querySelector('p').remove(); box.prepend(el); }
    catch (e) { box.querySelector('p').textContent = 'Не получилось нарисовать код. Покажи кассиру номер ниже.'; }
  }
}

// ---------- распознавание ----------
function hints() {
  const Z = window.ZXing, h = new Map();
  h.set(Z.DecodeHintType.TRY_HARDER, true);
  return h;
}
const fmtName = r => window.ZXing.BarcodeFormat[r.getBarcodeFormat()] || 'CODE_128';

async function decodeImage(file) {
  await libs();
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Не открылось фото')); i.src = url; });
    const tryScale = async max => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      const i2 = new Image(); i2.src = cv.toDataURL('image/png'); await new Promise(r => { i2.onload = r; });
      return new window.ZXing.BrowserMultiFormatReader(hints()).decodeFromImageElement(i2);
    };
    let r = null;
    for (const m of [1400, 2200, 900]) { try { r = await tryScale(m); break; } catch (e) { /* пробуем другой размер */ } }
    return { result: r, img };
  } finally { URL.revokeObjectURL(url); }
}
function photoThumb(img, max = 1200) {
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/jpeg', 0.82);
}

function liveScan(onCode) {
  const ov = document.createElement('div'); ov.className = 'scan';
  ov.innerHTML = `<video playsinline muted autoplay></video><div class="scan-frame" aria-hidden="true"></div>
    <div class="scan-bar"><p>Наведи камеру на штрихкод или QR-код карты</p><button class="btn ghost" data-c>Отмена</button></div>`;
  document.body.appendChild(ov);
  let reader = null, done = false;
  const stop = () => { done = true; try { reader && reader.reset(); } catch (e) {} const vid = ov.querySelector('video'); if (vid.srcObject) vid.srcObject.getTracks().forEach(t => t.stop()); ov.remove(); };
  ov.querySelector('[data-c]').onclick = stop;
  libs().then(() => {
    if (done) return;
    reader = new window.ZXing.BrowserMultiFormatReader(hints());
    return reader.decodeFromConstraints({ video: { facingMode: { ideal: 'environment' } } }, ov.querySelector('video'), r => {
      if (r && !done) { const code = r.getText(), f = fmtName(r); stop(); onCode(code, f); }
    });
  }).catch(e => { stop(); C.toast(e && e.name === 'NotAllowedError' ? 'Нет доступа к камере. Можно выбрать фото карты.' : 'Камера не открылась. Можно выбрать фото карты.', 4000); });
}

// ---------- добавление и правка ----------
function editor(card) {
  const isNew = !card || !card.id;
  const c = { name: '', code: '', format: 'AUTO', color: 0, note: '', photo: '', ...(card || {}) };
  C.sheet(`<h3>${isNew ? 'Новая карта' : 'Изменить карту'}</h3>
    <div class="chips" style="margin-bottom:10px"><button class="gbtn" data-scan>📷 Сканировать камерой</button><label class="gbtn" style="cursor:pointer">🖼 Из фото<input type="file" accept="image/*" hidden data-photo></label></div>
    <p class="small" id="w-stat"></p>
    <span class="label">Магазин</span><input type="text" id="w-name" value="${esc(c.name)}" placeholder="Например: Золотое яблоко">
    <span class="label">Номер карты</span><input type="text" id="w-code" value="${esc(c.code)}" placeholder="Заполнится после скана или впиши вручную" autocomplete="off" inputmode="text">
    <span class="label">Вид кода</span><select id="w-fmt">${Object.entries(FORMATS).map(([k, l]) => `<option value="${k}" ${k === (c.format || 'AUTO') ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <span class="label">Цвет</span><div class="chips" id="w-col">${COLORS.map((x, i) => `<button class="wcol ${i === (c.color || 0) ? 'on' : ''}" data-col="${i}" style="background:${grad(i)}" aria-label="${x[0]}"></button>`).join('')}</div>
    <span class="label">Заметка (по желанию)</span><input type="text" id="w-note" value="${esc(c.note)}" placeholder="Скидка 5%, пин-код не храню">
    <div id="w-ph">${c.photo ? `<div class="row" style="margin-top:10px"><img src="${c.photo}" alt="" class="wthumb"><button class="mini" data-rmph>Убрать фото</button></div>` : ''}</div>
    <div class="row" style="margin-top:16px"><button class="btn grow" data-ok>Сохранить</button>${isNew ? '' : '<button class="btn ghost" data-del>Удалить</button>'}<button class="btn ghost grow" data-close>Отмена</button></div>`, (el, close) => {
    const stat = el.querySelector('#w-stat'), code = el.querySelector('#w-code'), fmt = el.querySelector('#w-fmt'), name = el.querySelector('#w-name');
    const got = (txt, f) => { code.value = txt; fmt.value = FORMATS[f] ? f : 'AUTO'; c.format = fmt.value; stat.textContent = `Код считан: ${FORMATS[f] || f}.`; if (!name.value) name.focus(); };
    el.querySelector('[data-scan]').onclick = () => liveScan(got);
    el.querySelector('[data-photo]').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      stat.textContent = 'Ищу штрихкод на фото…';
      try {
        const { result, img } = await decodeImage(f);
        if (result) got(result.getText(), fmtName(result));
        else { c.photo = photoThumb(img); el.querySelector('#w-ph').innerHTML = `<div class="row" style="margin-top:10px"><img src="${c.photo}" alt="" class="wthumb"><button class="mini" data-rmph>Убрать фото</button></div>`; stat.textContent = 'Код на фото не нашёлся. Сохраню само фото карты, его можно показать на кассе, или впиши номер.'; }
      } catch (err) { stat.textContent = 'Не получилось открыть фото.'; }
      e.target.value = '';
    };
    el.addEventListener('click', ev => {
      const col = ev.target.closest('[data-col]'); if (col) { c.color = Number(col.dataset.col); el.querySelectorAll('[data-col]').forEach(x => x.classList.toggle('on', x === col)); }
      if (ev.target.closest('[data-rmph]')) { c.photo = ''; el.querySelector('#w-ph').innerHTML = ''; }
    });
    const del = el.querySelector('[data-del]');
    if (del) del.onclick = async () => { if (await C.ask(`Удалить карту «${c.name}»?`, 'Удалить')) { c.deleted = true; c.code = ''; c.photo = ''; await DB.putCard(c); close(); C.rerender(); } };
    el.querySelector('[data-ok]').onclick = async () => {
      const n = name.value.trim(), v = code.value.trim();
      if (!n) { name.focus(); stat.textContent = 'Впиши название магазина.'; return; }
      if (!v && !c.photo) { code.focus(); stat.textContent = 'Нужен номер карты, скан или фото.'; return; }
      if (/^\d{15,19}$/.test(v.replace(/[\s-]/g, '')) && luhn(v.replace(/[\s-]/g, '')) && !c.okBank) {
        c.okBank = true; stat.textContent = 'Номер похож на банковскую карту. Банковские карты сюда не сохраняй. Если это карта магазина, нажми «Сохранить» ещё раз.'; return;
      }
      const f = fmt.value === 'AUTO' ? (v ? guessFormat(v) : '') : fmt.value;
      delete c.okBank;
      const out = { ...c, id: c.id || DB.uid(), name: n, code: v, format: f, note: el.querySelector('#w-note').value.trim() };
      if (isNew) out.created = Date.now();
      await DB.putCard(out); close(); C.toast('Карта сохранена'); C.rerender();
    };
  });
}
function luhn(d) { let s = 0; for (let i = 0; i < d.length; i++) { let n = Number(d[d.length - 1 - i]); if (i % 2) { n *= 2; if (n > 9) n -= 9; } s += n; } return s % 10 === 0; }

export async function handle(act, b) {
  if (act === 'w-add') { editor(null); libs().catch(() => {}); return true; }
  if (act === 'w-open') { openCard(b.dataset.id); return true; }
  return false;
}
