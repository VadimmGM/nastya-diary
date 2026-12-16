# Забирает ежедневный гороскоп Весов (ignio.com, экспорт XML) и кладёт в horoscope.json.
# Запускается в GitHub Actions по расписанию. При ошибке оставляет прежний файл.
import json, sys, urllib.request, xml.etree.ElementTree as ET
from datetime import datetime, timezone

URL = 'https://ignio.com/r/export/utf/xml/daily/com.xml'
OUT = sys.argv[1] if len(sys.argv) > 1 else 'horoscope.json'

def iso(d):
    dd, mm, yy = d.split('.')
    return f'{yy}-{mm}-{dd}'

try:
    req = urllib.request.Request(URL, headers={'User-Agent': 'diary-horoscope/1.0'})
    root = ET.fromstring(urllib.request.urlopen(req, timeout=30).read())
    dates = root.find('date').attrib
    libra = root.find('libra')
    days = {}
    for key in ('yesterday', 'today', 'tomorrow', 'tomorrow02'):
        el = libra.find(key)
        if el is not None and key in dates and (el.text or '').strip():
            days[iso(dates[key])] = ' '.join(el.text.split())
    if not days:
        raise ValueError('пустой ответ')
    data = {'source': 'ignio.com', 'updated': datetime.now(timezone.utc).isoformat(timespec='minutes'), 'days': days}
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    print('ok', list(days))
except Exception as e:
    print('horoscope fetch failed, keeping old file:', e)
