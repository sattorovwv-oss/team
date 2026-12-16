# Korzinka Server (API)

NestJS + TypeORM + PostgreSQL + Swagger.

## Сервери онлайн (Railway)

- Swagger: **https://api-production-2161462f.up.railway.app/docs**
- API: https://api-production-2161462f.up.railway.app/api
- OpenAPI JSON: https://api-production-2161462f.up.railway.app/docs-json

Пароли admin дар Railway аз тағйирёбандаи `ADMIN_PASSWORD` гирифта мешавад (на `admin123`).

### Деплойи нав
```bash
cd server
railway up --service api
```
Танзимоти Railway (хизматрасонии `api`):
`DATABASE_URL=${{Postgres.DATABASE_URL}}`, `JWT_SECRET`, `ADMIN_PASSWORD`,
`RAILPACK_BUILD_CMD=npm run build`, `RAILPACK_START_CMD=npm run seed:prod; npm run start:prod`.
Seed ҳар бор пеш аз оғоз иҷро мешавад, аммо танҳо базаи холиро пур мекунад.

## Оғоз дар компютер

```bash
cd server
npm install
cp .env.example .env      # баъд DB_PASSWORD-ро дар .env нависед
npm run seed              # база ва маълумоти намунавӣ месозад
npm run start:dev
```

- Swagger: **http://localhost:3000/docs**
- API: http://localhost:3000/api
- OpenAPI JSON (барои Postman / frontend): http://localhost:3000/docs-json

### Корбарони тайёр (аз seed)
| Нақш | Телефон | Парол |
|---|---|---|
| Admin | `+998900000000` | `admin123` |
| Customer | `+998901234567` | `user123` |

Дар Swagger: `POST /api/auth/login` → `accessToken`-ро нусха кунед → **Authorize** → гузоред.

`npm run seed -- --fresh` ҳамаи ҷадвалҳоро тоза карда, аз нав пур мекунад.

## Модулҳо

| Модул | Чӣ кор мекунад |
|---|---|
| Auth | Сабти ном, воридшавӣ (JWT) |
| Users | Профил, иваз кардани парол; admin: рӯйхат, нақш, блок |
| Addresses | Суроғаҳои расонидани корбар |
| Categories | Дарахти категорияҳо (uz/ru/en), `?tree=true` |
| Brands | Брендҳо |
| Products | Каталог: ҷустуҷӯ, филтр (категория, бренд, нарх, тахфиф, нав, kg), тартиб |
| Reviews | Баҳо ва шарҳ; рейтинги маҳсулот худкор ҳисоб мешавад |
| Favorites | Маҳсулотҳои дӯстдошта |
| Cart | Сабад бо ҳисоби умумӣ, тахфиф ва нархи расонидан |
| Orders | Checkout аз сабад, таърих, бекор кардан; admin: статус, пардохт, статистика |
| Stores | Филиалҳо, наздиктарин филиал, pickup |
| Banners | Слайдер ва аксияҳо бо мӯҳлат |
| Uploads | Боркунии расм (admin) |

## Қоидаҳо
- Нарх — адади бутун дар **soʻm**. Барои `unit: kg` нарх барои 1 кг аст ва миқдор метавонад касрӣ бошад (`1.5`).
- Расонидан аз 200 000 soʻm ройгон, вагарна 15 000 soʻm.
- Статуси фармоиш: `new → confirmed → assembling → delivering | ready_for_pickup → completed`, ё `cancelled`.
- Рӯйхатҳо: `{ items, meta: { page, limit, total, totalPages } }`.
- Хатогиҳо: `{ statusCode, error, message, path, timestamp }`.

## Сохтор
```
src/
  common/      enums, DTO-ҳои умумӣ, guards, decorators, filter
  config/      database, swagger
  database/    seed.ts
  modules/     ҳар модул: entity, dto, service, controller, module
```
