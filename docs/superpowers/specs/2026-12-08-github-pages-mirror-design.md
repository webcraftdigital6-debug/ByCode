# Зеркало фронтенда на GitHub Pages — дизайн

- **Дата:** 2026-12-08
- **Статус:** на ревью
- **Область:** фронтенд (`app/`), сервер (`server/`), деплой (`.github/workflows/`)

## 1. Контекст и цель

Сейчас приложение работает на одном origin: `https://bycode.onrender.com` отдаёт и
статику, и API. Задача — опубликовать фронтенд на GitHub Pages по адресу
`https://webcraftdigital6-debug.github.io/ByCode/`, оставив API на Render.

Render при этом продолжает работать как полноценный вход в приложение. Pages
становится вторым входом в то же самое приложение, а не заменой Render.

Аккаунт `partymaker19` не существует, поэтому адрес
`https://partymaker19.github.io/ByCode/` недостижим; публикуем на аккаунт
владельца репозитория — `webcraftdigital6-debug`.

## 2. Ограничения

| Факт | Следствие |
|---|---|
| GitHub Pages не отдаёт кастомные заголовки ответа | COOP/COEP придётся ставить service worker'ом |
| `SharedArrayBuffer` используется без фолбэка (`app/src/sandboxWorker.ts:66-96`, `app/src/ui/debugger.ts:19,94`) | Без изоляции падают синхронный `input()` и отладчик |
| Cookie сессии `bc_sid`: `sameSite: "lax"` (`server/index.js:73-81`) | На cross-site запрос с Pages cookie не уйдёт |
| CORS на сервере отсутствует полностью | Нужна миддлвара с `credentials` |
| ~20 вызовов API зашиты литералами `"/api/..."` в 9 файлах | Нужна общая константа базового URL |
| `fetch("/solutions/<id>.xml")` (`app/src/ui/solutions.ts:28,44`) | На подпути `/ByCode/` вернёт 404 |
| OAuth отдаёт 501, оплата выключена (`BILLING_PROVIDER=none`) | Редиректы провайдеров не трогаем |
| Render free: данные стираются при редеплое, инстанс засыпает | Зеркало этого не чинит — см. раздел 8 |

Статика уже относительная: `media/` (`app/src/index.ts:1557`), `ace/`
(`app/src/aceEditor.ts:38-41`), `libs/` (резолв от `self.location.href` воркера),
чанки webpack при `publicPath: auto`. Правок не требует.

## 3. Архитектура

```
Браузер
 ├─ GET https://webcraftdigital6-debug.github.io/ByCode/
 │     └─ GitHub Pages: index.html, bundle.js, чанки, media/, ace/, libs/, solutions/
 │          └─ service worker добавляет COOP + COEP (один раз перезагружает страницу)
 │
 └─ fetch https://bycode.onrender.com/api/…  (credentials: include)
       └─ Express
            ├─ CORS: Access-Control-Allow-Origin = CORS_ORIGIN, Allow-Credentials, Vary: Origin
            ├─ cookie bc_sid: SameSite=None; Secure; HttpOnly
            ├─ Cross-Origin-Resource-Policy: cross-origin
            └─ CSRF: проверка Origin для изменяющих методов
```

Поток данных не меняется: вход `POST /api/auth/login` ставит cookie, дальше
`/api/workspace`, `/api/progress`, `/api/feedback` и остальные вызовы уходят с
этой cookie. Меняется только origin статики и транспорт cookie.

## 4. Компоненты и изменения

### 4.1 Фронтенд

**Новый модуль `app/src/api.ts`** — единственное место, где живёт базовый URL:

- `API_BASE` — значение `process.env.API_BASE_URL`, подставляется на сборке через
  `DefinePlugin` в `app/webpack.config.js`. В dev пусто, чтобы работал
  dev-прокси на `http://127.0.0.1:4000`.
- `apiUrl(path)` — склеивает базу и путь без двойных слэшей.

**Перевод вызовов на `apiUrl(...)`** (все используют `credentials: "include"`):

| Файл | Строки |
|---|---|
| `app/src/appBootstrap.ts` | 55, 70, 89 |
| `app/src/authClient.ts` | 48, 82, 94, 101, 130 |
| `app/src/authUI.ts` | 41 |
| `app/src/progressSync.ts` | 66, 92 |
| `app/src/ui/feedback.ts` | 33 |
| `app/src/ui/notifications.ts` | 81, 96 |
| `app/src/ui/studentTasks.ts` | 39 |
| `app/src/ui/billing.ts` | обёртка `fetchJson` (89-111) и вызовы 114, 120, 124, 133 |
| `app/src/ui/classes.ts` | обёртка `api` (69-91) и вызовы 265, 328, 336, 353, 354, 428, 447, 548, 569, 615, 628 |
| `app/src/index.html` | якоря `/api/auth/*` — 2979, 2993, 2999 |

**Путь к эталонным решениям:** `app/src/ui/solutions.ts:28,44` — заменить
`/solutions/${taskId}.xml` на относительный `./solutions/${taskId}.xml`.

**Защита от отсутствия изоляции:** перед созданием `SharedArrayBuffer` в
`app/src/sandboxWorker.ts` и `app/src/ui/debugger.ts` проверять
`crossOriginIsolated`. Если изоляции нет — не падать, а показать сообщение
«Ввод и отладчик недоступны в этом окружении» и оставить остальное рабочим.

### 4.2 Service worker (COOP/COEP)

- Новый файл `app/src/coi-sw.js`, копируется в `dist` как `coi-sw.js`.
- Регистрация в `app/src/index.ts` только при `!crossOriginIsolated` — на Render
  заголовки уже приходят от сервера, и лишний service worker там не нужен.
  Регистрируем по относительному URL (`coi-sw.js`), чтобы путь не зависел от
  того, в корне домена живёт приложение или в подпути `/ByCode/`.
- Поведение по образцу `coi-serviceworker`: перехват ответов, добавление
  `Cross-Origin-Opener-Policy: same-origin` и
  `Cross-Origin-Embedder-Policy: require-corp`, одна перезагрузка страницы.
- Scope должен покрывать `/ByCode/`.

### 4.3 Сервер

**CORS** — новая миддлвара только для `/api`:

- Разрешённый origin из env `CORS_ORIGIN` (по умолчанию
  `https://webcraftdigital6-debug.github.io`).
- `Access-Control-Allow-Credentials: true`, `Vary: Origin`, методы
  `GET, POST, OPTIONS`, заголовок `Content-Type`.
- Origin не совпал — заголовки не ставим. `*` не используем.

**Cookie** (`server/index.js:73-81`): `sameSite: "none"`, `secure: true`
(в проде уже `true` через `IS_PROD`; при `SameSite=None` браузер отбросит cookie
без `Secure`, поэтому значение нужно гарантировать явно).

**CORP:** `Cross-Origin-Resource-Policy: cross-origin` на ответах `/api` —
страховка под `COEP: require-corp`.

**CSRF:** `SameSite=None` убирает встроенную защиту браузера, поэтому добавляем
проверку `Origin` для всех изменяющих запросов (`POST`, `PUT`, `DELETE`).
Разрешены только origin самого сервера и `CORS_ORIGIN`. Отказ — `403` с JSON.
Это обязательная часть, а не опция.

Если заголовка `Origin` нет, запрос считаем не браузерным (curl, `server/smoke.js`,
внутренние проверки) и пропускаем: браузер всегда присылает `Origin` для
изменяющих запросов, поэтому межсайтовая атака без него не проходит. `OPTIONS`
(предварительный запрос CORS) проверке не подлежит.

**APP_BASE_URL:** переключаем на `https://webcraftdigital6-debug.github.io/ByCode`,
чтобы будущие редиректы после оплаты возвращали на Pages
(`server/index.js:947-953`).

### 4.4 Деплой

Новый `.github/workflows/pages.yml`:

- Триггеры: push в `main` и `workflow_dispatch`.
- Права: `pages: write`, `id-token: write`.
- Шаги: `checkout` → `setup-node` 22 → `npm ci` и `npm ci --prefix app` →
  `npm run build` с `API_BASE_URL=https://bycode.onrender.com` →
  `actions/configure-pages@v5` → `actions/upload-pages-artifact@v3`
  (путь `app/dist`) → `actions/deploy-pages@v4`.
- В `dist` добавляем пустой `.nojekyll`.

**Ручной шаг владельца:** Settings → Pages → Source: GitHub Actions. Без него
`deploy-pages` упадёт. Сделать это из этой среды нельзя — валидного токена нет
(два PAT, попавших в чат, подлежат отзыву).

## 5. Обработка ошибок

| Ситуация | Поведение |
|---|---|
| Изоляции нет (service worker не применился) | Сообщение о недоступности ввода и отладчика; остальное приложение работает |
| Render спит / API недоступен | Понятное сообщение «сервер не отвечает», без падения интерфейса |
| Origin не разрешён | Заголовки CORS не ставятся, запрос блокируется браузером |
| CSRF-проверка не прошла | `403` с JSON-ошибкой |

## 6. Тестирование

- **Юнит-тесты фронтенда:** `apiUrl` с пустой и заданной базой (без двойных
  слэшей, с путём от корня и без него).
- **Тесты сервера** (`npm run test:server`): CORS-заголовки для разрешённого и
  чужого origin, preflight, CSRF для разрешённого/чужого origin, для безопасных
  методов и для запроса без `Origin`, cookie `SameSite=None; Secure`.
- **Регрессия:** `npm test`, `npm run typecheck`, `npm run lint`.
- **Ручная проверка на Pages:** вход по паролю, синхронизация прогресса, показ
  эталонного решения, задача с `input()`, отладчик, загрузка `media/`, `ace/`,
  `libs/`, Pyodide с CDN.

## 7. Риски

- **COEP и Pyodide.** Pyodide грузится с `cdn.jsdelivr.net`
  (`app/src/sandboxWorker.ts:203,207,626,629`). На проде те же заголовки уже
  работают, но после переезда на Pages это нужно проверить явно.
- **CSRF.** Снятие `SameSite=Lax` без проверки `Origin` открывает API для
  межсайтовых атак — поэтому проверка входит в объём работ.
- **Service worker.** Первый заход на страницу будет не изолирован: страница
  перезагрузится один раз. Это ожидаемое поведение, но его нужно проверить.
- **Кэш Pages.** Откат — повторный запуск workflow на нужном коммите.

## 8. Вне объёма

- Перенос репозитория на аккаунт `partymaker19` (аккаунт не существует).
- OAuth-вход (сейчас 501) и оплата (выключена).
- Переход Render на платный инстанс с Persistent Disk: данные по-прежнему
  стираются при редеплое, инстанс засыпает через ~15 минут.

## 9. Порядок работ

1. `app/src/api.ts` + перевод вызовов и пути к решениям + `DefinePlugin`.
2. Service worker и защита от отсутствия изоляции.
3. Сервер: CORS, cookie, CORP, CSRF, `APP_BASE_URL`.
4. Workflow деплоя и `.nojekyll`.
5. Включение Pages владельцем и проверка по разделу 6.

Каждый шаг — через TDD: сначала падающий тест, потом реализация.
