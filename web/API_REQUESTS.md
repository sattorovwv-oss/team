# Запросы к API (для Yusuf)

Проверено на продакшн-API 16.12.2026. Сайт работает и без этого; пункты 1–13 отсортированы по важности. Пункт 14 добавлен 17.12.2026 и сейчас нужнее всего: [код для него готов](#пункт-14-другие-покупатели-в-зале).

| # | Что нужно | Зачем / что сейчас |
|---|---|---|
| 1 | Картинки товаров (`images`) | У всех 66 товаров `images: []`. Сайт рисует заглушку-упаковку. Как только появится URL, фото покажется само |
| 2 | Файлы баннеров | `/uploads/banner-deals.jpg`, `banner-new.jpg`, `banner-delivery.jpg` отвечают 404. Показываем баннер только текстом |
| 3 | `/cart/weigh` должен проверять `weightStep` | Сейчас можно положить 0.3 кг с `addToCart: true`, а `/checkout/:id/pay` проверяет кратность 0.5 и откажет. Нашли по коду сервера, на сайте вес выбирается только шагом `weightStep` |
| 4 | Код ошибки (`code`) в ответе, например `OUT_OF_STOCK` + `available` | `message` только на английском («Only 3 left in stock»). Чтобы перевести на uz/ru, приходится разбирать текст |
| 5 | Сумма корзины без доставки | `summary.total` всегда включает `deliveryFee`, а в магазине доставки нет. Берём `subtotal` |
| 6 | В `ReceiptDto.items`: `freeUnits`, `savings` | В чеке нельзя показать, что по 1+1 одна штука бесплатно (в `/orders/:id` `freeUnits` есть) |
| 7 | В `ReceiptDto`: сумма НДС | В образце есть строка «Shundan QQS 12 %». Сами не считаем, строки нет |
| 8 | Описание бонусов `{uz, ru, en}` | `description` только на узбекском. Переводим по полю `type` |
| 9 | Корзина гостя (или перенос после входа) | `/cart` требует токен, поэтому гость ходит по залу, но при взятии товара просим войти |
| 10 | Размеры зала по стеллажам | `/sections` даёт прямоугольник зоны без стеллажей и проходов. Расставляем их сами по кодам `shelf` |
| 11 | Чек по уже оплаченной кассе, например `GET /checkout/:id/receipt` | Если связь пропала в момент оплаты, ответ с чеком теряется, а повторный `/pay` отказывает. Сайт проверяет `status: paid` и ведёт в «Мои заказы», но сам чек показать не может |
| 12 | Сумма «к оплате» с учётом бонусов до оплаты (для кассы и `/orders`) | `total` за вычетом бонусов приходит только после оплаты. Сами не считаем, поэтому показываем две строки: «Итого» и «Бонусами −N» |
| 13 | Поиск по разговорным словам | «картошка» ничего не находит, потому что товар называется «Картофель мытый». Помогло бы поле синонимов у товара |
| 14 | Кто сейчас в зале: `POST /presence` | Сайт показывает других покупателей фигурами в зале. Людей с других компьютеров может знать только сервер, поэтому пока видны лишь окна одного браузера |

## Пункт 14: другие покупатели в зале

Каждое открытое окно сообщает серверу, где стоит его покупатель, и в ответ получает остальных. База не нужна, хватит памяти сервера. Вход не нужен: гости тоже ходят по залу.

`POST /api/presence`, без токена:

```json
{ "id": "3141592653-2718281828", "x": 12.4, "y": 20.1, "angle": 1.57 }
```

Ответ 200: все, кто писал за последние 8 секунд, кроме того, кто спросил.

```json
[{ "id": "1618033988-1414213562", "x": 9.7, "y": 20.7, "angle": -0.8 }]
```

- `id`: случайная строка окна, 8–40 символов. Имя и телефон не передаются.
- `x`, `y`: метры на плане, как в `/sections`.
- `angle`: куда человек смотрит, в радианах.
- Сайт спрашивает раз в 3 секунды, а когда в зале есть кто-то ещё, раз в полсекунды.

Готовый модуль: четыре файла в `server/src/modules/presence/` и `PresenceModule` в `imports` файла `app.module.ts`. Проверен в отдельном приложении на NestJS 11 с тем же `ValidationPipe`: два разных браузера видят друг друга. Память у каждого экземпляра сервера своя, поэтому API должен работать в одном экземпляре.

После выкладки на сайте нужно включить `VITE_PRESENCE=1`.

<details>
<summary>Код модуля</summary>

`presence.module.ts`:

```ts
import { Module } from '@nestjs/common';
import { PresenceController } from './presence.controller';
import { PresenceService } from './presence.service';

@Module({ controllers: [PresenceController], providers: [PresenceService] })
export class PresenceModule {}
```

`presence.controller.ts`:

```ts
import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PresenceDto } from './presence.dto';
import { PresenceService } from './presence.service';

@ApiTags('Presence')
@Controller('presence')
export class PresenceController {
  constructor(private readonly presence: PresenceService) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: 'Tell where I am in the 3D store and get the other visitors', description: 'No login needed. Kept in memory for 8 seconds.' })
  @ApiOkResponse({ type: [PresenceDto] })
  touch(@Body() me: PresenceDto) {
    return this.presence.touch(me);
  }
}
```

`presence.service.ts`:

```ts
import { Injectable } from '@nestjs/common';
import { PresenceDto } from './presence.dto';

const TTL = 8000; // ms without news: the person has left
const MAX = 200;

@Injectable()
export class PresenceService {
  private readonly people = new Map<string, { spot: PresenceDto; at: number }>();

  /** Saves my place and returns everyone else. Memory only, no database. */
  touch(me: PresenceDto): PresenceDto[] {
    const now = Date.now();
    for (const [id, p] of this.people) if (now - p.at > TTL) this.people.delete(id);
    if (this.people.has(me.id) || this.people.size < MAX) this.people.set(me.id, { spot: me, at: now });
    return [...this.people.values()].map((p) => p.spot).filter((s) => s.id !== me.id);
  }
}
```

`presence.dto.ts`:

```ts
import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsString, Length } from 'class-validator';

export class PresenceDto {
  @ApiProperty({ example: '3141592653-2718281828', description: 'Random id of the browser tab' })
  @IsString()
  @Length(8, 40)
  id: string;

  @ApiProperty({ example: 12.4, description: 'Meters on the floor plan, same as in /sections' })
  @IsNumber()
  x: number;

  @ApiProperty({ example: 20.1 })
  @IsNumber()
  y: number;

  @ApiProperty({ example: 1.57, description: 'Where the person looks, radians' })
  @IsNumber()
  angle: number;
}
```

</details>
