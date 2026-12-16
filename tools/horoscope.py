# Забирает ежедневный гороскоп Весов и кладёт в horoscope.json.
# Источники по очереди: ignio.com (XML), horo.mail.ru (страница). При ошибке оставляет прежний файл.
import json, re, sys, html, time, urllib.request, xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta

OUT = sys.argv[1] if len(sys.argv) > 1 else 'horoscope.json'
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36'
MSK = timezone(timedelta(hours=3))

def get(url, timeout=40, tries=2):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'ru-RU,ru;q=0.9'})
            return urllib.request.urlopen(req, timeout=timeout).read()
        except Exception as e:
            last = e; time.sleep(3)
    raise last

def iso(d):
    dd, mm, yy = d.split('.')
    return f'{yy}-{mm}-{dd}'

def ignio():
    root = ET.fromstring(get('https://ignio.com/r/export/utf/xml/daily/com.xml'))
    dates = root.find('date').attrib
    libra = root.find('libra')
    days = {}
    for key in ('yesterday', 'today', 'tomorrow', 'tomorrow02'):
        el = libra.find(key)
        if el is not None and key in dates and (el.text or '').strip():
            days[iso(dates[key])] = ' '.join(el.text.split())
    return days

def page_text(raw):
    s = raw.decode('utf-8', 'replace')
    s = re.sub(r'(?is)<(script|style|noscript)[^>]*>.*?</\1>', ' ', s)
    paras = [html.unescape(re.sub(r'<[^>]+>', ' ', p)) for p in re.findall(r'(?is)<p[^>]*>(.*?)</p>', s)]
    paras = [' '.join(p.split()) for p in paras]
    paras = [p for p in paras if len(p) > 60 and re.search('[а-яА-Я]', p)]
    return ' '.join(paras[:6])

def mail():
    days = {}
    today = datetime.now(MSK).date()
    for key, d in (('today', today), ('tomorrow', today + timedelta(days=1))):
        t = page_text(get(f'https://horo.mail.ru/prediction/libra/{key}/'))
        if len(t) > 80:
            days[d.isoformat()] = t[:1200]
    return days

days, source = {}, ''
for name, fn in (('ignio.com', ignio), ('horo.mail.ru', mail)):
    try:
        days = fn()
        if days:
            source = name; print('ok', name, list(days)); break
        print('empty', name)
    except Exception as e:
        print('failed', name, e)

if days:
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump({'source': source, 'updated': datetime.now(timezone.utc).isoformat(timespec='minutes'), 'days': days}, f, ensure_ascii=False, indent=1)
    print(json.dumps(days, ensure_ascii=False)[:500])
else:
    print('all sources failed, keeping old file')
