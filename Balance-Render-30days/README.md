# Balance

**Твой баланс — твое здоровье.** Balance помогает планировать питание, вести дневник, отмечать воду и активность и следить за изменением веса.

## Запуск через Docker Compose

На Windows установите Docker Desktop с поддержкой Compose и запустите его. Распакуйте ZIP в рабочую папку, откройте папку в VS Code и выполните в терминале:

```powershell
docker compose up --build
```

- Интерфейс — [localhost:5173](http://localhost:5173).
- Проверка API — [localhost:5000/api/health](http://localhost:5000/api/health).
- Swagger в режиме Development — [localhost:5000/swagger](http://localhost:5000/swagger).

Приложение применяет миграции EF Core и загружает каталог при старте. Compose хранит PostgreSQL в томе `balance-data`. Команда `docker compose down` останавливает контейнеры с сохранением данных.

С главной можно ознакомиться до входа. Для сохранения дневника зарегистрируйтесь и заполните анкету в настройках.

## Публикация на бесплатном Render

Render создаёт Docker-сервис с интерфейсом и API Balance и базу Render PostgreSQL. Обе службы настроены на план Free и находятся в одном регионе. Render выдаст сайту публичный HTTPS-адрес вида `https://balance-xxxx.onrender.com`.

1. Распакуйте архив для Render. Загрузите содержимое распакованной папки в корень репозитория GitHub. Файлы `render.yaml` и `Dockerfile` должны находиться рядом с папками `frontend` и `backend`.
2. В панели Render выберите **New → Blueprint**. Подключите GitHub, выберите репозиторий Balance и укажите `render.yaml`, если Render не подставил путь сам. [Настройка Blueprint](https://render.com/docs/infrastructure-as-code)
3. Проверьте, что в списке есть веб-сервис `balance` и база `balance-db`, оба на плане **Free**. Нажмите **Deploy Blueprint**. Render автоматически передаст приложению внутреннюю строку подключения и сгенерирует ключ подписи токенов. [Внутреннее подключение Render Postgres](https://render.com/docs/postgresql-creating-connecting#internal-connections)
4. Откройте веб-сервис, дождитесь статуса **Live** и перейдите по адресу `onrender.com` из панели. Маршрут `/api/health` возвращает `{"status":"ok"}`. Ключ Gemini необязателен. Чтобы подключить Gemini позднее, добавьте `Gemini__ApiKey` в переменные окружения сервиса.

При первом запуске Balance создаст таблицы и загрузит исходный каталог. Существующие локальные аккаунты и записи требуют отдельного переноса в облачную базу.

Бесплатная база Render Postgres доступна 30 дней с момента создания. В одном рабочем пространстве Render допускает одну активную бесплатную базу. Бесплатный веб-сервис отключается после 15 минут без запросов. Первый визит после простоя может занять около минуты. [Лимиты Render Free](https://render.com/docs/free)

## Локальные демо-аккаунты и администратор

Чтобы создать демо-аккаунты, скопируйте `.env.example` в `.env`:

```powershell
Copy-Item .env.example .env
```

В `.env` задайте собственные пароли длиной от 10 символов в `DEMO_USER_PASSWORD` и `DEMO_ADMIN_PASSWORD`. Запустите или пересоздайте сервисы командой `docker compose up --build`. Войдите с адресом из `DEMO_ADMIN_EMAIL`, чтобы открыть раздел «Администрирование». Демо-аккаунты создаются только в режиме `Development`. У демо-пользователя есть история питания, воды, активности, веса и три плана.

## Запуск на Windows без Docker

Установите .NET SDK 10, Node.js 24 LTS, Git при необходимости и сервер PostgreSQL. Убедитесь, что команды `dotnet`, `node`, `npm` доступны в новом терминале. Установите pnpm и зависимости:

```powershell
npm install --global pnpm@11.25.0
pnpm --dir frontend install --frozen-lockfile
dotnet restore backend/Balance.Api.csproj
```

В pgAdmin или psql, под администратором локального PostgreSQL, создайте роль и базу. Укажите свой локальный пароль:

```sql
CREATE ROLE balance WITH LOGIN PASSWORD 'замените-на-свой-пароль';
CREATE DATABASE balance OWNER balance;
```

В первом терминале задайте параметры процесса. При необходимости здесь же задайте переменные демо-аккаунтов, например `$env:Demo__AdminEmail = 'admin@balance.local'` и `$env:Demo__AdminPassword = '<свой пароль>'`.

```powershell
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:ASPNETCORE_URLS = 'http://localhost:5000'
$env:ConnectionStrings__Balance = 'Host=localhost;Port=5432;Database=balance;Username=balance;Password=замените-на-свой-пароль'
dotnet run --project backend --no-launch-profile
```

Во втором терминале:

```powershell
pnpm --dir frontend dev
```

При обычном запуске Vite перенаправляет запросы `/api` на порт 5000. При необходимости миграции можно применить отдельно в серверном терминале:

```powershell
dotnet tool install --global dotnet-ef --version 10.0.3
dotnet ef database update --project backend
```

## Gemini и локальные рекомендации

Ключ AI необязателен. Локальный режим предлагает варианты из каталога с учётом предпочтений, аллергенов, бюджета и дневных целей. Если ключ настроен, запросы отправляются в Gemini только после согласия пользователя в анкете. При ошибке внешнего API чат переключается на локальный режим.

- Docker Compose читает `GEMINI_API_KEY` и `GEMINI_MODEL` из локального `.env`.
- Для запуска без Docker задайте `$env:Gemini__ApiKey` и при необходимости `$env:Gemini__Model` перед запуском backend.
- Модель по умолчанию — [Gemini 3.5 Flash-Lite](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite).
- Для постоянной подписи токенов настройте `BALANCE_JWT_KEY` в Compose или `Jwt__Key` при локальном запуске. Требуется от 32 байт. В Development при пустом значении генерируется временный ключ на время работы процесса.

## Данные и возможности

- Дневник рассчитывает калории, БЖУ и клетчатку на основе порции и сохраняет значения записи. Есть история по датам, редактирование и копирование приёмов пищи.
- Стартовый каталог содержит более 100 продуктов и 35 рецептов. Цены в тенге ориентировочные. Пищевая ценность куриной грудки, риса и банана взята из справочных записей USDA, остальные первоначальные значения помечены как демонстрационные. [Куриная грудка](https://fdc.nal.usda.gov/food-details/171477/nutrients) · [Рис](https://fdc.nal.usda.gov/food-details/168878/nutrients) · [Банан](https://fdc.nal.usda.gov/food-details/173944/nutrients).
- Поиск по штрихкоду использует Open Food Facts. Камера работает в браузерах с BarcodeDetector и доступом к камере. Доступен ручной ввод.
- Генератор сохраняет планы на 1, 3, 7 и 30 дней, учитывает параметры анкеты и переводит ингредиенты в список покупок. Если ограничения несовместимы с каталогом, генератор возвращает сообщение.
- Водный баланс позволяет задать личную цель. Активность рассчитывает примерный расход по MET. Прогресс строится по записям из PostgreSQL.
- Основные экраны доступны на русском, казахском и английском. Названия из каталога, инструкции рецептов и часть административных или серверных строк отображаются на русском.
- Напоминания появляются внутри открытого приложения. Анализ фото блюда и фоновые push-уведомления в этой версии отсутствуют.

## Проверки

```powershell
pnpm --dir frontend build
dotnet build backend/Balance.Api.csproj -c Release
node scripts/smoke.mjs
```

Smoke-проверка запускается при работающем API. Она создаёт два временных аккаунта и удаляет их по завершении. Переопределить адрес API можно через `BALANCE_TEST_API`. Для проверки административных операций дополнительно задайте `BALANCE_TEST_ADMIN_EMAIL` и `BALANCE_TEST_ADMIN_PASSWORD` от локального девелоперского аккаунта.

## Структура

- `frontend/src` — страницы и компоненты React, навигация, клиент API и переводы.
- `backend/Controllers` — API для аккаунтов, каталога, трекинга, планов, чата и администрирования.
- `backend/Algorithms`, `backend/Services` — расчёты, подбор и представления API.
- `backend/Data`, `backend/Models`, `backend/Migrations`, `backend/Seed` — EF Core, модель PostgreSQL, миграции и исходные данные.
- `scripts/smoke.mjs` — сквозная проверка API.
