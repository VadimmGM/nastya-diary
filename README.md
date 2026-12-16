# Дневник Анастасии Преннель

Веб-приложение (PWA) для iPhone, iPad и компьютера. Работает без интернета после первого открытия.
Записи и фото хранятся только на устройстве (IndexedDB), копия — кнопкой «Сохранить копию»,
синхронизация между устройствами — по кнопке через скрытую папку приложения на Google Диске Насти.

## Состав
- `index.html`, `css/style.css`, `js/app.js` — экраны: обложка и знакомство, лист дня (утро, фото дня, поток, вечер), архив, опоры, «Ещё».
- `js/db.js` — хранилище и слияние записей (по времени изменения каждого поля и заметки).
- `js/ai.js`, `js/llm-worker.js`, `vendor/web-llm.js` — ИИ на устройстве: WebLLM 0.2.89 (Apache-2.0), модель Qwen3.5-2B (≈1,1 ГБ, запасная Qwen3.5-0.8B). Скачивается по кнопке в «Ещё», дальше офлайн.
- `js/fallback.js` — режим без ИИ: метки, отклики, итог и паттерны по словам.
- `js/audio.js` — аудио-настройки голосом устройства (ru-RU), можно заменить своими записями.
- `js/sync.js`, `js/config.js` — синхронизация через Google Drive (appDataFolder, scope drive.appdata). Нужен `GOOGLE_CLIENT_ID` в `config.js`.
- `sw.js`, `manifest.webmanifest`, `icons/` — офлайн и установка на экран «Домой».
- `tools/horoscope.py`, `.github/workflows/site.yml` — каждое утро забирает гороскоп Весов (ignio.com) в `horoscope.json` и публикует сайт на GitHub Pages.

## Публикация (GitHub Pages)
1. Репозиторий (публичный, для бесплатных Pages), всё содержимое этой папки в ветку `main`.
2. Settings → Pages → Source: GitHub Actions.
3. Workflow «Дневник — гороскоп и публикация» запускается при push и по расписанию.

## Синхронизация (Google Cloud, проект moi-dela)
1. APIs & Services → Library → Google Drive API (уже включён для «Моих дел»).
2. Credentials → Create credentials → OAuth client ID → Web application.
   Authorized JavaScript origins: `https://<логин>.github.io`.
   Authorized redirect URIs: `https://<логин>.github.io/<репозиторий>/`.
3. OAuth consent screen → Data access: добавить scope `.../auth/drive.appdata`. Audience → Test users: Google-аккаунт Насти.
4. Client ID вписать в `js/config.js`.

## Проверено
- Логика экранов, сохранение, архив, опоры, режимы потока — в jsdom (без ошибок).
- Синхронизация двух устройств — на макете Google Drive API (записи сливаются, ничего не теряется).
- Не проверено: работа модели ИИ на iPhone (только на устройстве), вход в Google из приложения на экране «Домой».
