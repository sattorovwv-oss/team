import type { L10n, Lang, Unit } from './api/types';

// Тексты образца сняты со страницы (research/NOTES.md), остальные написаны в том же тоне.
const T = {
  tagline: ['Doʻkonni aylanib chiqing', 'Пройдитесь по магазину', 'Take a walk around the store'],
  intro: ['“Tojikiston” 3D supermarketi. Oʻquv loyihasi, demo.', '3D-супермаркет «Тоҷикистон». Учебный проект, демо.', 'A 3D “Tojikiston” supermarket. Student project, demo.'],
  enter: ['Doʻkonga kirish', 'Войти в магазин', 'Enter the store'],
  takeCup: ['Stakan olish', 'Взять стакан', 'Take a cup'], putCup: ['Stakanni qoʻyish', 'Поставить стакан', 'Put the cup'], pourCoffee: ['Qahva quyish', 'Налить кофе', 'Pour coffee'],
  pouring: ['Qahva quyilmoqda…', 'Кофе наливается…', 'Pouring…'], takeCoffee: ['Qahvani olish', 'Взять кофе', 'Take the coffee'], putLid: ['Qopqoq kiyg‘izish', 'Надеть крышку', 'Put on a lid'],
  drink: ['Qahva ichish', 'Пить кофе', 'Drink coffee'], coffeeDone: ['Qahva tugadi, stakan tashlandi', 'Кофе выпит, стакан выброшен', 'Coffee finished, cup thrown away'],
  coffeeBoost: ['5 stakan qahva! Bir daqiqa tezroq yurasiz', '5 стаканов кофе! Минуту вы ходите быстрее', '5 cups of coffee! You move faster for a minute'], boostOn: ['Tezlashish', 'Ускорение', 'Speed boost'],
  drinkShort: ['Ichish', 'Пить', 'Drink'],
  coffeeCorner: ['Qahva', 'Кофе', 'Coffee'],
  takeCart: ['Aravacha olish', 'Взять тележку', 'Take a trolley'], takeBasket: ['Savat olish', 'Взять корзинку', 'Take a basket'],
  needCarrier: ['Avval kirishda aravacha yoki savat oling', 'Сначала возьмите тележку или корзинку у входа', 'First take a trolley or a basket at the entrance'],
  putDown: ['Qoʻyish', 'Поставить', 'Put down'],
  leftCart: ['Aravacha qoldirildi. Qaytib olish uchun yaqinlashing: E', 'Тележка оставлена. Подойдите и нажмите E, чтобы взять', 'Trolley left. Come back and press E to take it'],
  leftBasket: ['Savat qoldirildi. Qaytib olish uchun yaqinlashing: E', 'Корзинка оставлена. Подойдите и нажмите E, чтобы взять', 'Basket left. Come back and press E to take it'],
  takeYourCart: ['Aravachani olish', 'Взять свою тележку', 'Take your trolley'], takeYourBasket: ['Savatni olish', 'Взять свою корзинку', 'Take your basket'],
  yourCart: ['Sizning aravachangiz', 'Ваша тележка', 'Your trolley'], yourBasket: ['Sizning savatingiz', 'Ваша корзинка', 'Your basket'],
  needLeftCart: ['Avval aravachangizni oling', 'Сначала возьмите свою тележку', 'First take your trolley'],
  needLeftBasket: ['Avval savatingizni oling', 'Сначала возьмите свою корзинку', 'First take your basket'],
  carriers: ['Aravacha va savatlar', 'Тележки и корзинки', 'Trolleys and baskets'], tookCart: ['Aravacha olindi', 'Тележка у вас', 'You have a trolley'], tookBasket: ['Savat olindi', 'Корзинка у вас', 'You have a basket'],
  pickHero: ['Qahramoningizni tanlang', 'Выберите персонажа', 'Choose your character'],
  loading: ['Doʻkon ochilmoqda…', 'Магазин открывается…', 'Opening the store…'],
  walk: ['Yurish', 'Идти', 'Walk'], look: ['Qarash', 'Смотреть', 'Look around'], take: ['Olish', 'Взять товар', 'Take'],
  faster: ['Tezroq yurish', 'Идти быстрее', 'Walk faster'],
  takeN: ['{n} olish', 'Взять {n}', 'Take {n}'], putBack: ['Qaytarish', 'Вернуть', 'Put back'],
  putBackLong: ['Joyiga qaytarish', 'Вернуть на полку', 'Put back on the shelf'],
  inCart: ['Savatda: {n}', 'В корзине: {n}', 'In basket: {n}'],
  cart: ['Savat', 'Корзина', 'Basket'], search: ['Qidirish', 'Найти', 'Find'], map: ['Xarita', 'Карта', 'Map'],
  settings: ['Sozlamalar', 'Настройки', 'Settings'], helpSettings: ['Yordam va sozlamalar', 'Помощь и настройки', 'Help and settings'],
  account: ['Kabinet', 'Кабинет', 'Account'], login: ['Kirish', 'Войти', 'Log in'], register: ['Roʻyxatdan oʻtish', 'Регистрация', 'Sign up'],
  logout: ['Chiqish', 'Выйти', 'Log out'], close: ['Yopish', 'Закрыть', 'Close'],
  clickToLook: ['Sichqoncha bilan qarash uchun boʻsh joyni bosing.', 'Чтобы смотреть мышью, нажмите на свободное место.', 'Click an empty spot to look around with the mouse.'],
  cartEmpty: ['Savat boʻsh', 'Корзина пуста', 'Your basket is empty'],
  cartEmptyHint: ['Javondagi mahsulotga qarab E tugmasini bosing yoki shu yerdan boshlang.', 'Посмотрите на товар на полке и нажмите E. Или начните отсюда.', 'Look at a product on the shelf and press E, or start here.'],
  findProduct: ['Mahsulot qidirish', 'Найти товар', 'Find a product'], todayDeals: ['Bugungi aksiyalar', 'Акции сегодня', 'Today’s offers'],
  nItems: ['{n} ta mahsulot', 'Товаров: {n}', 'Items: {n}'], where: ['Qayerda?', 'Где?', 'Where?'], remove: ['Olib tashlash', 'Убрать', 'Remove'],
  saved: ['Siz tejadingiz', 'Вы сэкономили', 'You saved'], total: ['Jami', 'Итого', 'Total'], goods: ['Mahsulotlar', 'Товары', 'Goods'],
  toCheckout: ['Kassaga oʻtish', 'Перейти к кассе', 'Go to the till'], routeCheckout: ['Kassagacha yoʻlni koʻrsatish', 'Показать путь к кассе', 'Show the way to the till'],
  toDelivery: ['Yetkazib berish yoki olib ketish', 'Доставка или самовывоз', 'Delivery or pickup'],
  clearCart: ['Savatni boʻshatish', 'Очистить корзину', 'Empty the basket'],
  freePieces: ['1+1: {n} bepul', '1+1: бесплатно {n}', '1+1: {n} free'], notEnough: ['Yetarli emas: qoldiq {n}', 'Не хватает: осталось {n}', 'Not enough: {n} left'],
  whatLooking: ['Nima qidiryapsiz?', 'Что ищете?', 'What are you looking for?'], nameOrBrand: ['Nomi yoki brendi', 'Название или бренд', 'Name or brand'],
  deals: ['Aksiyadagi mahsulotlar', 'Товары по акции', 'On offer'], newItems: ['Yangi mahsulotlar', 'Новинки', 'New arrivals'], allGoods: ['Barcha mahsulotlar', 'Все товары', 'All products'],
  found: ['{n} ta mahsulot topildi', 'Найдено товаров: {n}', 'Products found: {n}'],
  nothing: ['Hech narsa topilmadi', 'Ничего не нашлось', 'Nothing found'], nothingHint: ['Boshqa soʻz bilan qidirib koʻring yoki boʻlimni tanlang.', 'Попробуйте другое слово или выберите раздел.', 'Try another word or pick a section.'],
  toCart: ['Savatga', 'В корзину', 'Add'], showWay: ['Yoʻlni koʻrsatish', 'Показать путь', 'Show the way'],
  storeMap: ['Doʻkon xaritasi', 'Карта магазина', 'Store map'], pickSection: ['Boʻlimni tanlang, yoʻlni koʻrsatamiz.', 'Выберите отдел, и мы покажем путь.', 'Pick a section and we will guide you.'],
  youHere: ['Siz shu yerdasiz', 'Вы здесь', 'You are here'], stopRoute: ['Yoʻl koʻrsatishni toʻxtatish', 'Не показывать путь', 'Stop guiding'],
  arrived: ['Yetib keldingiz: {n}', 'Вы на месте: {n}', 'You have arrived: {n}'], meters: ['{n} m', '{n} м', '{n} m'],
  shelf: ['Javon', 'Полка', 'Shelf'], stock: ['Qoldiq', 'Остаток', 'In stock'], outOfStock: ['Tugagan', 'Закончился', 'Out of stock'],
  till: ['Kassa', 'Касса', 'Till'], payAtTill: ['Kassada toʻlash', 'Оплатить на кассе', 'Pay at the till'], tillEmpty: ['Kassa. Savatingiz hali boʻsh', 'Касса. Корзина пока пуста', 'Till. Your basket is still empty'],
  scanning: ['Mahsulotlar skanerlanmoqda', 'Сканируем товары', 'Scanning your goods'], scanAll: ['Hammasini birdan', 'Сразу все', 'Scan all'],
  howPay: ['Qanday toʻlaysiz?', 'Как оплатите?', 'How will you pay?'], card: ['Karta', 'Карта', 'Card'], cash: ['Naqd pul', 'Наличные', 'Cash'], app: ['Ilova', 'Приложение', 'App'],
  demo: ['Demo: pul yechilmaydi', 'Демо: деньги не спишутся', 'Demo: no money is taken'], demoHint: ['Karta raqami ham, boshqa maʼlumot ham soʻralmaydi.', 'Ни номер карты, ни другие данные не нужны.', 'No card number or other details are asked for.'],
  useBonus: ['Bonus bilan toʻlash', 'Списать бонусы', 'Pay with bonus'], bonusAvailable: ['Hisobingizda {n}', 'На счёте {n}', 'You have {n}'],
  receipt: ['Chek', 'Чек', 'Receipt'], date: ['Sana', 'Дата', 'Date'], thanks: ['Xaridingiz uchun rahmat!', 'Спасибо за покупку!', 'Thank you for shopping!'],
  payment: ['Toʻlov', 'Оплата', 'Payment'], bonusUsed: ['Bonus bilan', 'Бонусами', 'Paid with bonus'], bonusEarned: ['Bonus qoʻshildi', 'Начислено бонусов', 'Bonus earned'], bonusBalance: ['Bonus hisobi', 'Бонусный счёт', 'Bonus balance'],
  notFiscal: ['DEMO. Fiskal chek emas.', 'ДЕМО. Не фискальный чек.', 'DEMO. Not a fiscal receipt.'], newShopping: ['Yangi xarid', 'Новая покупка', 'New shopping trip'], print: ['Chop etish yoki saqlash', 'Распечатать или сохранить', 'Print or save'], myOrders: ['Buyurtmalarim', 'Мои заказы', 'My orders'],
  scale: ['Tarozi', 'Весы', 'Scale'], weigh: ['Tarozida tortish', 'Взвесить', 'Weigh'], weighHint: ['Vazn boʻyicha sotiladigan mahsulotni tanlang.', 'Выберите товар, который продаётся на вес.', 'Pick a product sold by weight.'],
  weight: ['Vazni', 'Вес', 'Weight'], pricePerKg: ['1 kg narxi', 'Цена за 1 кг', 'Price per kg'],
  language: ['Til', 'Язык', 'Language'], sound: ['Tovush', 'Звук', 'Sound'], volume: ['Balandligi', 'Громкость', 'Volume'], music: ['Doʻkon musiqasi', 'Музыка в магазине', 'Store music'],
  lookWalk: ['Qarash va yurish', 'Обзор и ходьба', 'Looking and walking'], sens: ['Sichqoncha sezgirligi', 'Чувствительность мыши', 'Mouse sensitivity'], invert: ['Yuqori va pastni almashtirish', 'Поменять верх и низ', 'Invert up and down'], shake: ['Yurganda kamera tebranishi', 'Покачивание при ходьбе', 'Camera sway when walking'],
  quality: ['Tasvir sifati', 'Качество картинки', 'Picture quality'], low: ['Past', 'Низкое', 'Low'], medium: ['Oʻrtacha', 'Среднее', 'Medium'], high: ['Yuqori', 'Высокое', 'High'],
  controls: ['Boshqarish', 'Управление', 'Controls'], or: ['yoki', 'или', 'or'], leftClick: ['chap tugma', 'левая кнопка', 'left click'], rightClick: ['oʻng tugma', 'правая кнопка', 'right click'],
  tillScale: ['Kassa, tarozi, muzlatgich', 'Касса, весы, холодильник', 'Till, scale, fridge'],
  openFridge: ['Muzlatgichni ochish', 'Открыть холодильник', 'Open the fridge'], closeFridge: ['Muzlatgichni yopish', 'Закрыть холодильник', 'Close the fridge'], trolley: ['Aravachani olish yoki qoldirish', 'Взять или оставить тележку', 'Take or leave the trolley'], aboutItem: ['Mahsulot haqida', 'О товаре', 'Product details'],
  changeLang: ['Tilni almashtirish', 'Сменить язык', 'Change language'], freeCursor: ['Kursorni boʻshatish', 'Освободить курсор', 'Free the cursor'], keepShopping: ['Xaridni davom ettirish', 'Продолжить покупки', 'Keep shopping'],
  settingsSync: ['Sozlamalar hisobingizda saqlanadi.', 'Настройки хранятся в вашем аккаунте.', 'Settings are kept in your account.'], settingsLocal: ['Sozlamalar shu brauzerda saqlanadi.', 'Настройки хранятся в этом браузере.', 'Settings are kept in this browser.'],
  phone: ['Telefon', 'Телефон', 'Phone'], password: ['Parol', 'Пароль', 'Password'], fullName: ['Ism va familiya', 'Имя и фамилия', 'Full name'], email: ['Email (ixtiyoriy)', 'Email (необязательно)', 'Email (optional)'],
  passHint: ['Kamida 6 ta belgi', 'Минимум 6 символов', 'At least 6 characters'],
  needLoginHint: ['Savat, bonus va buyurtmalar hisobingizda saqlanadi.', 'Корзина, бонусы и заказы хранятся в вашем аккаунте.', 'Your basket, bonus and orders are kept in your account.'],
  address: ['Manzil', 'Адрес', 'Address'], atTime: ['Vaqti', 'Ко времени', 'Scheduled for'],
  profile: ['Profil', 'Профиль', 'Profile'], orders: ['Buyurtmalar', 'Заказы', 'Orders'], bonus: ['Bonuslar', 'Бонусы', 'Bonus'], favorites: ['Sevimlilar', 'Избранное', 'Favourites'], addresses: ['Manzillar', 'Адреса', 'Addresses'],
  save: ['Saqlash', 'Сохранить', 'Save'], savedOk: ['Saqlandi', 'Сохранено', 'Saved'], changePass: ['Parolni almashtirish', 'Сменить пароль', 'Change password'], curPass: ['Hozirgi parol', 'Текущий пароль', 'Current password'], newPass: ['Yangi parol', 'Новый пароль', 'New password'],
  noOrders: ['Hali buyurtma yoʻq', 'Заказов пока нет', 'No orders yet'], noFav: ['Sevimlilar roʻyxati boʻsh', 'В избранном пусто', 'No favourites yet'], noAddr: ['Manzil qoʻshilmagan', 'Адресов пока нет', 'No addresses yet'], noReviews: ['Hali sharh yoʻq. Birinchi boʻling.', 'Отзывов пока нет. Будьте первым.', 'No reviews yet. Be the first.'],
  bonusRate: ['Har bir xariddan {n} % qaytadi. 1 bonus = 1 soʻm.', 'С каждой покупки возвращается {n} %. 1 бонус = 1 сум.', 'You get {n} % back on every purchase. 1 bonus = 1 soʻm.'],
  b_gift: ['Sovgʻa', 'Подарок', 'Gift'], b_earn: ['Xarid uchun', 'За покупку', 'From a purchase'], b_spend: ['Toʻlovga ishlatildi', 'Списано за покупку', 'Spent on a purchase'], b_refund: ['Qaytarildi', 'Возврат', 'Refund'], b_adjust: ['Tuzatish', 'Корректировка', 'Adjustment'],
  s_new: ['Yangi', 'Новый', 'New'], s_confirmed: ['Tasdiqlandi', 'Подтверждён', 'Confirmed'], s_assembling: ['Yigʻilmoqda', 'Собирается', 'Assembling'], s_delivering: ['Yoʻlda', 'В пути', 'On the way'], s_ready_for_pickup: ['Olib ketishga tayyor', 'Готов к выдаче', 'Ready for pickup'], s_completed: ['Yakunlangan', 'Завершён', 'Completed'], s_cancelled: ['Bekor qilingan', 'Отменён', 'Cancelled'],
  d_delivery: ['Yetkazib berish', 'Доставка', 'Delivery'], d_pickup: ['Olib ketish', 'Самовывоз', 'Pickup'], d_in_store: ['Doʻkonda', 'В магазине', 'In store'],
  p_pending: ['toʻlanmagan', 'не оплачен', 'not paid'], p_paid: ['toʻlangan', 'оплачен', 'paid'], p_refunded: ['qaytarilgan', 'возвращён', 'refunded'],
  cancelOrder: ['Buyurtmani bekor qilish', 'Отменить заказ', 'Cancel order'], cancelSure: ['Haqiqatan bekor qilinsinmi?', 'Точно отменить?', 'Really cancel?'],
  order: ['Buyurtma', 'Заказ', 'Order'], placeOrder: ['Buyurtma berish', 'Оформить заказ', 'Place order'], orderPlaced: ['Buyurtma qabul qilindi: {n}', 'Заказ принят: {n}', 'Order placed: {n}'], free: ['bepul', 'бесплатно', 'free'], freeFrom: ['{n}dan bepul', 'Бесплатно от {n}', 'Free from {n}'],
  chooseAddr: ['Qayerga yetkazamiz?', 'Куда привезти?', 'Where should we deliver?'], chooseStore: ['Qaysi filialdan olasiz?', 'Откуда заберёте?', 'Which branch will you pick up from?'], addAddr: ['Manzil qoʻshish', 'Добавить адрес', 'Add an address'],
  addrTitle: ['Nomi (Uy, Ish)', 'Название (Дом, Работа)', 'Label (Home, Work)'], city: ['Shahar', 'Город', 'City'], street: ['Koʻcha va uy', 'Улица и дом', 'Street and building'], apartment: ['Xonadon', 'Квартира', 'Apartment'], entrance: ['Yoʻlak', 'Подъезд', 'Entrance'], floor: ['Qavat', 'Этаж', 'Floor'], isDefault: ['Asosiy', 'Основной', 'Default'], makeDefault: ['Asosiy qilish', 'Сделать основным', 'Make default'],
  contactPhone: ['Aloqa uchun telefon', 'Телефон для связи', 'Contact phone'], comment: ['Izoh', 'Комментарий', 'Comment'], when: ['Qachon (boʻsh = imkon qadar tez)', 'Когда (пусто = как можно скорее)', 'When (empty = as soon as possible)'], open24: ['24 soat ochiq', 'Круглосуточно', 'Open 24 hours'],
  reviews: ['Sharhlar', 'Отзывы', 'Reviews'], yourReview: ['Sizning sharhingiz', 'Ваш отзыв', 'Your review'], send: ['Yuborish', 'Отправить', 'Send'], similar: ['Oʻxshash mahsulotlar', 'Похожие товары', 'Similar products'], brand: ['Brend', 'Бренд', 'Brand'], category: ['Boʻlim', 'Раздел', 'Category'], addFav: ['Sevimlilarga', 'В избранное', 'Add to favourites'], inFav: ['Sevimlilarda', 'В избранном', 'In favourites'], newBadge: ['Yangi', 'Новинка', 'New'],
  retry: ['Yana urinib koʻrish', 'Повторить', 'Try again'], noNet: ['Server bilan aloqa yoʻq. Internetni tekshiring.', 'Нет связи с сервером. Проверьте интернет.', 'Can’t reach the server. Check your connection.'],
  e_auth: ['Telefon yoki parol notoʻgʻri.', 'Неверный телефон или пароль.', 'Wrong phone or password.'], e_exists: ['Bu telefon yoki email allaqachon roʻyxatdan oʻtgan.', 'Такой телефон или email уже зарегистрирован.', 'This phone or email is already registered.'], e_session: ['Qaytadan kiring: seans tugagan.', 'Войдите снова: сеанс закончился.', 'Please log in again: your session has ended.'],
  e_stock: ['Qoldiq yetarli emas: {n} qolgan.', 'Не хватает остатка: есть {n}.', 'Not enough in stock: {n} left.'], e_server: ['Serverda xato. Birozdan keyin urinib koʻring.', 'Ошибка на сервере. Попробуйте чуть позже.', 'Server error. Please try again shortly.'], e_phone: ['Telefon: 9–15 ta raqam, masalan +998901234567.', 'Телефон: 9–15 цифр, например +998901234567.', 'Phone: 9–15 digits, e.g. +998901234567.'],
  e_pass: ['Hozirgi parol notoʻgʻri.', 'Текущий пароль неверный.', 'The current password is wrong.'], e_blocked: ['Hisobingiz bloklangan.', 'Ваш аккаунт заблокирован.', 'Your account is blocked.'], e_email: ['Email notoʻgʻri yozilgan.', 'Email написан неправильно.', 'This email address is not valid.'],
  e_bonus: ['Bonus yetarli emas: hisobda {n}.', 'Не хватает бонусов: на счёте {n}.', 'Not enough bonus: you have {n}.'], e_gone: ['Savatdagi bir mahsulot endi sotilmaydi. Uni olib tashlang.', 'Один товар из корзины больше не продаётся. Уберите его.', 'An item in your basket is no longer sold. Please remove it.'],
  e_noCancel: ['Buyurtma yigʻila boshlagan, uni bekor qilib boʻlmaydi.', 'Заказ уже собирают, отменить его нельзя.', 'This order is already being prepared and cannot be cancelled.'], e_till: ['Bu kassa yopilgan. Yana urinib koʻring.', 'Эта касса уже закрыта. Попробуйте ещё раз.', 'This till is closed. Please try again.'],
  noWebgl: ['Brauzeringiz 3D ni koʻrsata olmadi. Qidiruv, savat va buyurtma ishlaydi.', 'Браузер не смог показать 3D. Поиск, корзина и заказ работают.', 'Your browser could not show 3D. Search, basket and orders still work.'],
  tillBusy: ['Kassa ochilmoqda…', 'Касса открывается…', 'Opening the till…'],
  // Разговор с покупателем рядом
  write: ['Yozish', 'Написать', 'Write'], callUp: ['Gaplashish', 'Поговорить', 'Talk'], chat: ['Suhbat', 'Чат', 'Chat'],
  writeNear: ['Yoningizdagi odamga yozish', 'Написать тому, кто рядом', 'Write to the person nearby'], callNear: ['Yoningizdagi odam bilan gaplashish', 'Поговорить с тем, кто рядом', 'Talk to the person nearby'],
  chatHint: ['Xabar yozing', 'Напишите сообщение', 'Type a message'], chatEmpty: ['Sahifani yopsangiz, xabarlar oʻchadi.', 'Закроете страницу, и сообщения исчезнут.', 'Messages disappear when you close the page.'],
  talkLeft: ['Bu odam ketib qoldi', 'Этот человек уже ушёл', 'This person has left'], notSent: ['yuborilmadi', 'не отправлено', 'not sent'],
  block: ['Bu odamni bloklash', 'Заблокировать', 'Block this person'], unblock: ['Blokdan chiqarish', 'Разблокировать', 'Unblock'],
  callIn: ['Siz bilan gaplashmoqchi', 'С вами хотят поговорить', 'Someone wants to talk'], callOut: ['Javob kutilmoqda…', 'Ждём ответа…', 'Waiting for an answer…'], callLink: ['Ulanmoqda…', 'Соединяем…', 'Connecting…'],
  callTake: ['Javob berish', 'Ответить', 'Answer'], callRefuse: ['Rad etish', 'Отклонить', 'Decline'], callStop: ['Tugatish', 'Завершить', 'End'],
  callNo: ['Gaplashishni xohlamadi', 'Человек отклонил разговор', 'The person declined'], callBusy: ['U boshqa odam bilan gaplashyapti', 'Он уже говорит с другим', 'They are talking to someone else'],
  callEnd: ['Suhbat tugadi', 'Разговор закончен', 'The talk has ended'], callSilent: ['Javob bermadi', 'Человек не ответил', 'No answer'], callFar: ['Siz uzoqlashib ketdingiz, suhbat tugadi', 'Вы разошлись, разговор закончен', 'You walked apart, the talk has ended'],
  callFail: ['Ovozli aloqa oʻrnatilmadi. Xabar yozib koʻring.', 'Голосом соединиться не вышло. Попробуйте написать.', 'Could not connect by voice. Try writing instead.'],
  micNo: ['Mikrofonga ruxsat berilmagan. Brauzer sozlamalarida yoqing.', 'Нет доступа к микрофону. Разрешите его в настройках браузера.', 'No access to the microphone. Allow it in the browser settings.'],
  micNone: ['Ovozli suhbat faqat https manzilda ishlaydi.', 'Голос работает, только если адрес сайта начинается с https.', 'Voice works only when the site address starts with https.'],
  micOn: ['Mikrofonni yoqish', 'Включить микрофон', 'Unmute the microphone'], micOff: ['Mikrofonni oʻchirish', 'Выключить микрофон', 'Mute the microphone'],
} satisfies Record<string, [string, string, string]>;

export type Key = keyof typeof T;
export const LANGS: Lang[] = ['uz', 'ru', 'en'];
/**
 * В Rubik у знаков ʻ (U+02BB) и ʼ (U+02BC) нет жирного курсива: буква просто пропадает.
 * Показываем их как ‘ и ’ — так же, как на сайте-образце. Данные API при этом не меняем.
 */
export const glyphs = (s: string) => s.replaceAll('ʻ', '‘').replaceAll('ʼ', '’').replace(/(\d) (?=\d{3}\b)/g, '$1\u00a0'); // «200 000» не рвём на две строки
/** Обратная замена для поиска: покупатель набирает o' или o‘, а в базе стоит oʻ. */
export const searchable = (s: string) => s.replace(/([og])['`‘’ʼ]/gi, '$1ʻ').replace(/['`‘’]/g, 'ʼ');

export const LANG_NAMES: Record<Lang, string> = { uz: 'O‘zbekcha', ru: 'Русский', en: 'English' };

export function translate(lang: Lang, key: Key, n?: string | number): string {
  const s = glyphs(T[key][LANGS.indexOf(lang)]);
  return n === undefined ? s : s.replace('{n}', String(n));
}
export const pick = (lang: Lang, v?: L10n | null) => glyphs(v?.[lang] || v?.uz || '');
/** Бренд перед названием, если его там ещё нет: «Lactel Sut 3,2%», но «Coca-Cola». */
export function brandOf(lang: Lang, p: { name: L10n; brand?: { name: string } | null }) {
  const b = glyphs(p.brand?.name ?? '');
  return b && !pick(lang, p.name).toLowerCase().includes(b.toLowerCase()) ? `${b} ` : '';
}

const SUM: Record<Lang, string> = { uz: 'so‘m', ru: 'сум', en: 'so‘m' };
const UNIT: Record<Unit, Record<Lang, string>> = {
  kg: { uz: 'kg', ru: 'кг', en: 'kg' }, l: { uz: 'l', ru: 'л', en: 'l' }, piece: { uz: 'dona', ru: 'шт', en: 'pcs' },
};
/** 54370 → "54 370" */
export const num = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export const money = (lang: Lang, v: number) => `${num(v)} ${SUM[lang]}`;
export const qty = (lang: Lang, v: number, unit: Unit) => `${lang === 'en' ? v : String(v).replace('.', ',')} ${UNIT[unit][lang]}`;
export const priceUnit = (lang: Lang, unit: Unit) => (unit === 'piece' ? SUM[lang] : `${SUM[lang]}/${UNIT[unit][lang]}`);
