// Режим без ИИ: метки, отклики и итог подбираются по словам из заметок.
// Используется, пока модель не скачана, или если телефон её не тянет.

export const TAGS = ['Важный момент', 'Выгрузка напряжения', 'Идея / Зафиксировать', 'Личный фокус', 'Дорога / Вне дома'];

const W = {
  'Выгрузка напряжения': ['устал', 'устала', 'тревог', 'бесит', 'раздраж', 'злюсь', 'злая', 'злит', 'нерв', 'страш', 'боюсь', 'плак', 'тяжел', 'тяжко', 'не могу', 'надоел', 'обид', 'груст', 'выгор', 'стресс', 'паник', 'плохо', 'больно', 'сил нет', 'напряж', 'переж', 'волну'],
  'Идея / Зафиксировать': ['идея', 'придумал', 'придумала', 'надо бы', 'хочу сделать', 'запомн', 'записать', 'не забыть', 'план', 'а что если', 'можно сделать', 'попробовать', 'контент', 'пост', 'рилс', 'сторис', 'съёмк', 'съемк'],
  'Дорога / Вне дома': ['еду', 'дорог', 'такси', 'метро', 'самолёт', 'самолет', 'аэропорт', 'рейс', 'в пути', 'поезд', 'улиц', 'кафе', 'в городе', 'гуляю', 'прогулк', 'grab', 'байк'],
  'Личный фокус': ['я хочу', 'для себя', 'мне важно', 'чувствую', 'тело', 'спорт', 'йог', 'медитац', 'дыхан', 'сон', 'отдых', 'уход', 'красот', 'себя', 'внутри', 'намерен'],
  'Важный момент': ['важно', 'наконец', 'получилось', 'радост', 'счаст', 'люблю', 'встреч', 'разговор', 'решила', 'решил', 'понял', 'поняла', 'впервые', 'благодар', 'круто', 'ура', 'классн', 'красив']
};

const TENSION = W['Выгрузка напряжения'];
const GOOD = ['радост', 'счаст', 'получилось', 'люблю', 'спасибо', 'благодар', 'приятн', 'спокойн', 'тепл', 'красив', 'вкусн', 'смеял', 'обня', 'ура', 'классн', 'хорош', 'нравит', 'вдохнов', 'легко', 'светл'];

const low = s => (s || '').toLowerCase().replace(/ё/g, 'е');
const has = (t, list) => list.some(w => t.includes(low(w)));

export function tagNote(text) {
  const t = low(text);
  let best = null, score = 0;
  for (const tag of TAGS) {
    const n = W[tag].filter(w => t.includes(low(w))).length;
    if (n > score) { score = n; best = tag; }
  }
  return best || 'Важный момент';
}

export function isTense(text) { return has(low(text), TENSION); }

function firstSentence(text, max = 140) {
  const s = (text || '').trim().split(/(?<=[.!?…])\s+/)[0] || '';
  return s.length > max ? s.slice(0, max - 1).trim() + '…' : s;
}

const SUPPORT = [
  'Слышу тебя. Такое состояние нормально, особенно в плотный день.',
  'Понимаю, это правда может выматывать. С тобой всё в порядке.',
  'Очень понятная реакция. Ты не обязана быть ровной всё время.'
];
const STEPS = [
  'Сделай три медленных выдоха и опусти плечи.',
  'Выпей воды и минуту посмотри в окно.',
  'Выбери одно дело на ближайший час, остальное подождёт.',
  'Поставь ноги на пол и почувствуй опору под стопами.'
];
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

export function respond(text) {
  const tag = tagNote(text);
  const essence = firstSentence(text);
  if (isTense(text)) {
    return { tag: 'Выгрузка напряжения', essence, reply: `${pick(SUPPORT)} Можно сказать себе так: «Я замечаю, что мне сейчас непросто, и делаю один маленький шаг». ${pick(STEPS)}` };
  }
  return { tag, essence, reply: '' };
}

export function isGood(text) { return has(low(text), GOOD); }

export function eveningSummary(notes) {
  if (!notes.length) return 'Сегодня заметок почти нет, и это нормально. Можно просто отметить одну вещь, за которую ты благодарна.';
  const good = notes.filter(n => n.tag !== 'Выгрузка напряжения' && !isTense(n.text) && (isGood(n.text) || ['Важный момент', 'Личный фокус', 'Идея / Зафиксировать'].includes(n.tag) || n.kind === 'event'));
  const lines = good.slice(0, 5).map(n => '• ' + firstSentence(n.text, 110));
  const tense = notes.some(n => n.tag === 'Выгрузка напряжения' || isTense(n.text));
  if (tense) lines.push('• Днём было напряжение, и ты его заметила и выгрузила. Это тоже забота о себе.');
  if (!lines.length) lines.push('• Ты прожила этот день и нашла время для себя, уже это опора.');
  return 'Хорошие моменты и опоры дня:\n' + lines.join('\n') + '\n\nМожно отпустить этот день. Всё, что не успелось, подождёт до завтра.';
}

export function suggestManifest(morning, state) {
  const st = low(state);
  if (st.includes('спок')) return 'Я двигаюсь спокойно и делаю по одному шагу.';
  if (st.includes('энерг')) return 'Я наполнена энергией и трачу её на главное.';
  if (st.includes('уверен')) return 'Я говорю ясно и доверяю своему выбору.';
  if (st.includes('мягк') || st.includes('нежн')) return 'Я бережна к себе и оставляю место для отдыха.';
  if (isTense(morning)) return 'Я замечаю напряжение и выбираю самый лёгкий следующий шаг.';
  return 'Я действую ясно и спокойно, выбирая главное без лишней суеты.';
}

export function beforeEvent(answers) {
  const [what, want, state] = answers;
  return `Событие: ${what || '—'}\nГлавное, чего хочу: ${want || '—'}\nМоё состояние: ${state || 'спокойная уверенность'}\nОпора: перед началом три медленных выдоха, спина прямая, говорю медленнее, чем хочется.`;
}

export function stopCrane(text) {
  const items = (text || '').split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
  const main = items[0] || 'Одно дело, которое сильнее всего облегчит день';
  const later = items.slice(1);
  return { main, later, pause: 'Сейчас пауза на 2 минуты: вдох на 4 счёта, выдох на 6. Остальное подождёт, ничего не сгорит.' };
}

// Повторяющиеся паттерны за последние дни
export function patterns(days) {
  const recent = days.slice(0, 7);
  const out = [];
  const count = (pred) => recent.filter(pred).length;
  const tense = count(d => (d.notes || []).some(n => !n.deleted && n.tag === 'Выгрузка напряжения'));
  if (tense >= 3) out.push(`Напряжение появлялось в заметках ${tense} дня из последних ${recent.length}. Может, стоит заметить, что его запускает.`);
  const words = {};
  for (const d of recent) {
    const seen = new Set();
    for (const n of (d.notes || []).filter(n => !n.deleted && isGood(n.text))) {
      for (const w of low(n.text).match(/[а-я]{5,}/g) || []) seen.add(w);
    }
    for (const w of seen) words[w] = (words[w] || 0) + 1;
  }
  const stop = new Set(['сегодня', 'вообще', 'потому', 'просто', 'только', 'очень', 'когда', 'которые', 'теперь', 'после', 'чтобы', 'сейчас', 'хочется', 'хорошо']);
  const res = Object.entries(words).filter(([w, n]) => n >= 3 && !stop.has(w)).sort((a, b) => b[1] - a[1])[0];
  if (res) out.push(`«${res[0]}» несколько дней подряд рядом с хорошими моментами. Похоже на твой источник ресурса.`);
  return out;
}
