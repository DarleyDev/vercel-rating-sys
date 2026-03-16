# Деплой RatingSys в Vercel

Проект состоит из **фронтенда** (Vite + React) и **бэкенда** (Express + MongoDB). На Vercel деплоится только фронтенд. Бэкенд нужно задеплоить отдельно (например, на [Railway](https://railway.app) или [Render](https://render.com)) и подключить к вашей MongoDB.

---

## 1. Деплой бэкенда (Railway или Render)

### Переменные окружения бэкенда

Создайте в настройках сервиса (Railway/Render) переменные:

| Переменная   | Значение |
|-------------|----------|
| `MONGO_URI` | Ваша строка подключения MongoDB Atlas. **Важно:** если в пароле есть спецсимволы (`=`, `)`, `#`, `^` и т.д.), закодируйте их в URL: `=` → `%3D`, `)` → `%29`, `#` → `%23`, `^` → `%5E`. Пример: пароль `h=u4Z3K)#vr5eE^` → `h%3Du4Z3K%29%23vr5eE%5E` в строке подключения. |
| `JWT_SECRET` | Любая длинная случайная строка для подписи JWT (например, сгенерируйте на randomkeygen.com). |
| `JWT_EXPIRE` | По желанию, например `7d`. |

Пример `MONGO_URI` (подставьте свой логин и закодированный пароль):

```
mongodb+srv://alice:ЗАКОДИРОВАННЫЙ_ПАРОЛЬ@cluster0.lj9xjs5.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0
```

После деплоя скопируйте **URL бэкенда** (например, `https://your-app.railway.app` или `https://your-app.onrender.com`). Он понадобится для Vercel.

---

## 2. Деплой фронтенда в Vercel

1. Подключите репозиторий к [Vercel](https://vercel.com).
2. В настройках проекта укажите:
   - **Root Directory:** `client` (или оставьте как есть, в репозитории уже есть `vercel.json` с `rootDirectory: "client"`).
   - **Framework Preset:** Vite.
3. Добавьте переменную окружения:
   - **Name:** `VITE_API_URL`
   - **Value:** URL вашего бэкенда **без** завершающего слеша (например, `https://your-app.railway.app`).
4. Задеплойте из ветки `prod` (или выберите нужную ветку в Vercel).

После деплоя фронтенд будет ходить за данными на ваш бэкенд по адресу из `VITE_API_URL`.

---

## 3. Локальная проверка с продакшен-API

В корне `client` можно создать `.env.local`:

```
VITE_API_URL=https://your-backend-url.railway.app
```

Запустите `npm run build` и `npm run preview` в папке `client` — запросы пойдут на ваш задеплоенный бэкенд.

---

## Кратко

- **Бэкенд:** Railway/Render, переменные `MONGO_URI`, `JWT_SECRET` (и при необходимости `JWT_EXPIRE`). Пароль в `MONGO_URI` с спецсимволами — только в URL-кодированном виде.
- **Фронтенд (Vercel):** в настройках проекта одна переменная `VITE_API_URL` = URL бэкенда.
- Деплой фронта — из ветки `prod` (или из той ветки, которую вы выбрали в Vercel).
