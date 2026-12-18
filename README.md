# Korzinka 3D — мобильное приложение (Flutter)

Мобильная версия https://korzinka.visage.my/ на API
https://api-production-2161462f.up.railway.app/docs

## Запуск

```
flutter pub get
flutter run                     # на подключённом телефоне
flutter build apk --release     # build/app/outputs/flutter-apk/app-release.apk
```

## Что внутри

| Экран | API |
|---|---|
| Главная: баннеры, промо (Yanada arzon, Super narx, 1+1…), категории, скидки, новинки, популярное | `/banners`, `/categories`, `/products` |
| Каталог: дерево категорий, поиск, сортировка, фильтры (цена, бренды, промо, наличие), бесконечная прокрутка | `/categories`, `/brands`, `/products` |
| Товар: цена/скидка, «Savatga», весы «Tarozida tortish» для кг-товаров, «Qayerda?», отзывы, похожие | `/products/{id}`, `/cart/weigh`, `/products/{id}/location`, `/reviews`, `/similar` |
| **3D-магазин**: 3D-обзор, 2D-план, прогулка от первого лица (джойстик + мини-карта), путь до товара и к кассе, нажмите на отдел — откроются его товары | `/sections`, `/products?sectionId=` |
| Корзина: количество, 1+1, экономия, бесплатная доставка | `/cart` |
| Касса «Kassada toʻlash»: сканирование → «Qanday toʻlaysiz?» → чек | `/checkout`, `/scan`, `/scan-all`, `/pay`, `/cancel` |
| Оформление доставки / самовывоза, бонусы | `/orders`, `/addresses`, `/stores` |
| Профиль: заказы (статус, отмена, повтор), избранное, адреса, Korzinka plus, филиалы, настройки, язык uz/ru/en, пароль | `/users/me`, `/orders/my`, `/favorites`, `/bonus/me`, `/users/me/settings` |

3D-сцена — свой лёгкий рендер на `CustomPainter` (`lib/store3d/`), без WebGPU/OpenGL,
строится из плана `/api/sections`. Поиск пути — BFS по сетке 0.5 м.

Админские эндпоинты ([Admin]) в клиентское приложение не входят.
