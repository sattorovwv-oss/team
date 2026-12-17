/**
 * Fills the database with demo data: admin, a customer, categories, brands, products, branches, banners.
 *   npm run seed           — only if the database is empty
 *   npm run seed -- --fresh — wipe all tables first
 *   npm run seed:prod      — same, from the compiled build (production)
 */
import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import * as dotenv from 'dotenv';
import { Client } from 'pg';
import { DataSource } from 'typeorm';
import { BonusType, ProductUnit, PromoType, Role, SectionType } from '../common/enums';
import { databaseOptions } from '../config/database.config';
import { Banner, BannerPlacement } from '../modules/banners/banner.entity';
import { Brand } from '../modules/brands/brand.entity';
import { Category } from '../modules/categories/category.entity';
import { BonusTransaction } from '../modules/bonus/bonus-transaction.entity';
import { SIGNUP_GIFT } from '../modules/bonus/bonus.service';
import { Product } from '../modules/products/product.entity';
import { Section } from '../modules/sections/section.entity';
import { Store } from '../modules/stores/store.entity';
import { User } from '../modules/users/user.entity';

dotenv.config();
const config = new ConfigService(process.env);
const fresh = process.argv.includes('--fresh') || config.get('SEED_FRESH') === 'true';
const ADMIN_PASSWORD = config.get<string>('ADMIN_PASSWORD') || 'admin123';

type L = { uz: string; ru: string; en: string };
const t = (uz: string, ru: string, en: string): L => ({ uz, ru, en });

// The 15 categories of the 3D store search panel, with their colours
const CATEGORIES: { slug: string; name: L; icon: string; color: string; children?: { slug: string; name: L }[] }[] = [
  { slug: 'meva-sabzavot', icon: 'apple', color: '#4caf50', name: t('Meva va sabzavotlar', 'Фрукты и овощи', 'Fruit & vegetables'), children: [
    { slug: 'mevalar', name: t('Mevalar', 'Фрукты', 'Fruit') },
    { slug: 'sabzavotlar', name: t('Sabzavotlar', 'Овощи', 'Vegetables') },
  ] },
  { slug: 'non-pishiriqlar', icon: 'bread', color: '#d49a4a', name: t('Non va pishiriqlar', 'Хлеб и выпечка', 'Bread & bakery') },
  { slug: 'sut-mahsulotlari', icon: 'milk', color: '#4fa3e0', name: t('Sut mahsulotlari', 'Молочные продукты', 'Dairy'), children: [
    { slug: 'sut-kefir', name: t('Sut va kefir', 'Молоко и кефир', 'Milk & kefir') },
    { slug: 'pishloq', name: t('Pishloq', 'Сыр', 'Cheese') },
    { slug: 'tuxum', name: t('Tuxum', 'Яйца', 'Eggs') },
  ] },
  { slug: 'gosht-kolbasa', icon: 'meat', color: '#d9534f', name: t('Goʻsht va kolbasa', 'Мясо и колбасы', 'Meat & sausages') },
  { slug: 'muzlatilgan', icon: 'snow', color: '#5bc0de', name: t('Muzlatilgan mahsulotlar', 'Замороженные продукты', 'Frozen food') },
  { slug: 'bakaleya', icon: 'grain', color: '#c9a227', name: t('Oziq-ovqat', 'Бакалея', 'Pantry'), children: [
    { slug: 'guruch-makaron', name: t('Guruch va makaron', 'Рис и макароны', 'Rice & pasta') },
    { slug: 'yog', name: t('Oʻsimlik yogʻi', 'Растительное масло', 'Cooking oil') },
    { slug: 'tayyor-taomlar', name: t('Salatlar va tayyor taomlar', 'Салаты и готовая еда', 'Salads & ready meals') },
  ] },
  { slug: 'choy-qahva', icon: 'cup', color: '#8d6e63', name: t('Choy va qahva', 'Чай и кофе', 'Tea & coffee') },
  { slug: 'shirinliklar', icon: 'candy', color: '#e91e63', name: t('Shirinliklar', 'Сладости', 'Sweets') },
  { slug: 'gazaklar', icon: 'chips', color: '#ff9800', name: t('Gazaklar', 'Снеки', 'Snacks') },
  { slug: 'ichimliklar', icon: 'bottle', color: '#2196f3', name: t('Ichimliklar', 'Напитки', 'Drinks'), children: [
    { slug: 'gazlangan', name: t('Suv va gazlangan ichimliklar', 'Вода и газировка', 'Water & soft drinks') },
    { slug: 'energetiklar', name: t('Energetiklar va sovuq choy', 'Энергетики и холодный чай', 'Energy drinks & iced tea') },
    { slug: 'sharbatlar', name: t('Sharbatlar', 'Соки', 'Juices') },
  ] },
  { slug: 'gigiyena', icon: 'soap', color: '#9c27b0', name: t('Shaxsiy gigiyena', 'Личная гигиена', 'Personal care') },
  { slug: 'maishiy-kimyo', icon: 'spray', color: '#00bcd4', name: t('Maishiy kimyo', 'Бытовая химия', 'Household') },
  { slug: 'bolalar', icon: 'baby', color: '#ffc107', name: t('Bolalar uchun', 'Для детей', 'For kids') },
  { slug: 'uy-hayvonlari', icon: 'paw', color: '#795548', name: t('Uy hayvonlari uchun', 'Для животных', 'Pet supplies') },
  { slug: 'kanselyariya', icon: 'pen', color: '#607d8b', name: t('Kanselyariya', 'Канцелярия', 'Stationery') },
];

const BRANDS = ['Nestle', 'Lactel', 'Dan Cake', 'Sen Soy', 'Ahmad Tea', 'Red Bull', 'Coca-Cola', 'Colgate', 'Persil', 'Iz Korzinki'];

// [slug, category, brand|null, name, price, oldPrice|null, unit, size, stock, isNew]
const PRODUCTS: [string, string, string | null, L, number, number | null, ProductUnit, string | null, number, boolean][] = [
  ['banan-ekvador', 'mevalar', null, t('Banan, Ekvador', 'Бананы, Эквадор', 'Bananas, Ecuador'), 21900, 24900, ProductUnit.KG, null, 300, false],
  ['olma-semerenko', 'mevalar', null, t('Semerenko yashil olmasi', 'Яблоки Семеренко', 'Semerenko green apples'), 18900, null, ProductUnit.KG, null, 200, false],
  ['nok-xitoy', 'mevalar', null, t('Nok, Xitoy', 'Груша яблоковидная, Китай', 'Asian pears, China'), 32900, null, ProductUnit.KG, null, 80, true],
  ['kivi-xitoy', 'mevalar', null, t('Kivi, Xitoy', 'Киви, Китай', 'Kiwi, China'), 29900, 34900, ProductUnit.KG, null, 60, false],
  ['qora-uzum', 'mevalar', null, t('Qora uzum', 'Виноград чёрный', 'Black grapes'), 39900, null, ProductUnit.KG, null, 50, false],
  ['pushti-pomidor', 'sabzavotlar', null, t('Pushti pomidor', 'Томаты розовые', 'Pink tomatoes'), 24900, null, ProductUnit.KG, null, 150, false],
  ['yuvilgan-kartoshka', 'sabzavotlar', null, t('Yuvilgan kartoshka', 'Картофель мытый', 'Washed potatoes'), 6900, null, ProductUnit.KG, null, 500, false],
  ['sariq-piyoz', 'sabzavotlar', null, t('Sariq piyoz', 'Лук репчатый', 'Yellow onions'), 4900, 5900, ProductUnit.KG, null, 400, false],
  ['oqbosh-karam', 'sabzavotlar', null, t('Oqbosh karam', 'Капуста белокочанная', 'White cabbage'), 3900, null, ProductUnit.KG, null, 200, false],
  ['tost-noni', 'non-pishiriqlar', 'Iz Korzinki', t('Tost uchun non', 'Хлеб для тостов', 'Toast bread'), 9900, null, ProductUnit.PIECE, '500 g', 80, false],
  ['borodinskiy-non', 'non-pishiriqlar', 'Iz Korzinki', t('Borodinskiy noni', 'Хлеб Бородинский', 'Borodinsky rye bread'), 8500, null, ProductUnit.PIECE, '400 g', 60, false],
  ['gamburger-bulochka', 'non-pishiriqlar', 'Dan Cake', t('Gamburger bulochkalari', 'Булочки для гамбургеров', 'Hamburger buns'), 14900, 16900, ProductUnit.PIECE, '4 dona', 40, false],
  ['napoleon-tort', 'non-pishiriqlar', 'Iz Korzinki', t('Napoleon torti', 'Торт «Наполеон»', 'Napoleon cake'), 89000, null, ProductUnit.PIECE, '800 g', 15, true],
  ['sut-3-2', 'sut-kefir', 'Lactel', t('Sut 3,2%', 'Молоко 3,2%', 'Milk 3.2%'), 14900, 17900, ProductUnit.PIECE, '1 l', 120, false],
  ['sut-2-5', 'sut-kefir', 'Lactel', t('Pasterizatsiyalangan sut 2,5%', 'Молоко пастеризованное 2,5%', 'Pasteurised milk 2.5%'), 12900, null, ProductUnit.PIECE, '900 ml', 100, false],
  ['kefir-2-5', 'sut-kefir', 'Lactel', t('Kefir 2,5%', 'Кефир 2,5%', 'Kefir 2.5%'), 11900, null, ProductUnit.PIECE, '900 ml', 90, false],
  ['bodomli-ichimlik', 'sut-kefir', null, t('Bodomli ichimlik', 'Напиток миндальный', 'Almond drink'), 34900, null, ProductUnit.PIECE, '1 l', 25, true],
  ['smetana-15', 'sut-kefir', 'Lactel', t('Smetana 15%', 'Сметана 15%', 'Sour cream 15%'), 13900, null, ProductUnit.PIECE, '400 g', 70, false],
  ['gouda-48', 'pishloq', null, t('Gauda pishlogʻi 48%', 'Сыр Гауда 48%', 'Gouda cheese 48%'), 129000, 149000, ProductUnit.KG, null, 30, false],
  ['maasdam-45', 'pishloq', null, t('Maasdam pishlogʻi 45%', 'Сыр Маасдам 45%', 'Maasdam cheese 45%'), 139000, null, ProductUnit.KG, null, 25, false],
  ['motsarella-45', 'pishloq', null, t('Motsarella 45%', 'Моцарелла 45%', 'Mozzarella 45%'), 32900, null, ProductUnit.PIECE, '250 g', 40, false],
  ['tuxum-jigarrang-10', 'tuxum', null, t('Jigarrang tovuq tuxumlari', 'Яйца куриные коричневые', 'Brown chicken eggs'), 18900, null, ProductUnit.PIECE, '10 dona', 150, false],
  ['bedana-tuxumi', 'tuxum', null, t('Bedana tuxumi', 'Яйца перепелиные', 'Quail eggs'), 15900, null, ProductUnit.PIECE, '20 dona', 50, false],
  ['tovuq-filesi', 'gosht-kolbasa', null, t('Tovuq koʻkragi filesi', 'Филе куриной грудки', 'Chicken breast fillet'), 54900, null, ProductUnit.KG, null, 70, false],
  ['mol-goshti-qiyma', 'gosht-kolbasa', null, t('Mol goʻshti qiymasi', 'Фарш говяжий', 'Minced beef'), 98000, 105000, ProductUnit.KG, null, 40, false],
  ['doktor-kolbasa', 'gosht-kolbasa', null, t('Doktor kolbasasi', 'Колбаса Докторская', 'Doktorskaya sausage'), 42900, null, ProductUnit.PIECE, '500 g', 60, false],
  ['sutli-sosiska', 'gosht-kolbasa', null, t('Sutli sosiska', 'Сосиски молочные', 'Milk frankfurters'), 36900, null, ProductUnit.PIECE, '450 g', 55, false],
  ['olivye-salati', 'tayyor-taomlar', 'Iz Korzinki', t('Olivye salati', 'Салат Оливье', 'Olivier salad'), 19900, null, ProductUnit.PIECE, '300 g', 20, false],
  ['sezar-salati', 'tayyor-taomlar', 'Iz Korzinki', t('Sezar salati', 'Салат Цезарь', 'Caesar salad'), 29900, null, ProductUnit.PIECE, '250 g', 20, true],
  ['toy-oshi', 'tayyor-taomlar', 'Iz Korzinki', t('Toʻy oshi, 1 porsiya', 'Плов свадебный, 1 порция', 'Wedding plov, 1 portion'), 34900, null, ProductUnit.PIECE, '400 g', 25, false],
  ['gosht-manti', 'muzlatilgan', null, t('Goʻshtli manti', 'Манты с мясом', 'Manti with meat'), 39900, 45900, ProductUnit.PIECE, '800 g', 35, false],
  ['chuchvara', 'muzlatilgan', null, t('Qoʻlda tugilgan chuchvara', 'Чучвара ручной лепки', 'Hand-made dumplings'), 44900, null, ProductUnit.PIECE, '1 kg', 30, false],
  ['vanilli-plombir', 'muzlatilgan', null, t('Vanilli plombir', 'Пломбир ванильный', 'Vanilla ice cream'), 8900, null, ProductUnit.PIECE, '80 g', 100, false],
  ['lazer-guruch', 'guruch-makaron', null, t('Lazer guruchi', 'Рис Лазер', 'Lazer rice'), 23900, null, ProductUnit.KG, null, 400, false],
  ['basmati', 'guruch-makaron', null, t('Basmati guruchi', 'Рис басмати', 'Basmati rice'), 42900, null, ProductUnit.PIECE, '1 kg', 60, false],
  ['penne-rigate', 'guruch-makaron', null, t('Penne Rigate makaroni', 'Макароны Пенне Ригате', 'Penne Rigate'), 15900, 18900, ProductUnit.PIECE, '400 g', 120, false],
  ['kungaboqar-yogi', 'yog', null, t('Kungaboqar yogʻi', 'Масло подсолнечное', 'Sunflower oil'), 21900, null, ProductUnit.PIECE, '1 l', 200, false],
  ['zaytun-yogi', 'yog', null, t('Sovuq siqilgan zaytun yogʻi', 'Масло оливковое холодного отжима', 'Cold-pressed olive oil'), 119000, 135000, ProductUnit.PIECE, '500 ml', 30, false],
  ['soya-sousi', 'bakaleya', 'Sen Soy', t('Klassik soya sousi', 'Соус соевый классический', 'Classic soy sauce'), 17900, null, ProductUnit.PIECE, '250 ml', 80, false],
  ['qora-choy-ahmad', 'choy-qahva', 'Ahmad Tea', t('Qora choy, 100 paketcha', 'Чай чёрный, 100 пакетиков', 'Black tea, 100 bags'), 42900, 47900, ProductUnit.PIECE, '200 g', 90, false],
  ['kok-choy-zira', 'choy-qahva', null, t('Xitoy koʻk choyi «Zira»', 'Чай зелёный китайский «Зира»', 'Zira Chinese green tea'), 18900, null, ProductUnit.PIECE, '100 g', 100, false],
  ['qahva-3in1', 'choy-qahva', 'Nestle', t('3 in 1 qahva ichimligi', 'Кофейный напиток 3 в 1', '3-in-1 coffee drink'), 2500, null, ProductUnit.PIECE, '20 g', 500, false],
  ['sutli-shokolad', 'shirinliklar', 'Nestle', t('Sutli shokolad', 'Шоколад молочный', 'Milk chocolate'), 16900, null, ProductUnit.PIECE, '90 g', 150, false],
  ['findiqli-pasta', 'shirinliklar', null, t('Findiqli kakao pastasi', 'Паста ореховая с какао', 'Hazelnut cocoa spread'), 49900, 56900, ProductUnit.PIECE, '350 g', 40, false],
  ['yongoqli-holva', 'shirinliklar', null, t('Yongʻoqli holva', 'Халва с грецким орехом', 'Walnut halva'), 38900, null, ProductUnit.KG, null, 30, true],
  ['mineral-suv-gaz', 'gazlangan', null, t('Mineral suv, gazlangan', 'Вода минеральная газированная', 'Sparkling mineral water'), 4900, null, ProductUnit.PIECE, '1.5 l', 300, false],
  ['coca-cola-1-5', 'gazlangan', 'Coca-Cola', t('Coca-Cola', 'Coca-Cola', 'Coca-Cola'), 13900, 15900, ProductUnit.PIECE, '1.5 l', 250, false],
  ['red-bull', 'energetiklar', 'Red Bull', t('Energetik ichimlik Red Bull', 'Энергетический напиток Red Bull', 'Red Bull energy drink'), 17900, null, ProductUnit.PIECE, '250 ml', 120, false],
  ['olma-sharbati', 'sharbatlar', null, t('Olma sharbati', 'Сок яблочный', 'Apple juice'), 15900, null, ProductUnit.PIECE, '1 l', 90, false],
  ['anor-sharbati', 'sharbatlar', null, t('Anor sharbati', 'Сок гранатовый', 'Pomegranate juice'), 32900, null, ProductUnit.PIECE, '1 l', 40, true],
  ['tish-pastasi', 'gigiyena', 'Colgate', t('Tish pastasi Max White', 'Зубная паста Max White', 'Max White toothpaste'), 24900, 28900, ProductUnit.PIECE, '100 ml', 80, false],
  ['shampun', 'gigiyena', null, t('Shampun, tiklash va himoya', 'Шампунь, восстановление и защита', 'Repair & protect shampoo'), 39900, null, ProductUnit.PIECE, '400 ml', 50, false],
  ['kir-yuvish-kukuni', 'maishiy-kimyo', 'Persil', t('Kir yuvish kukuni', 'Стиральный порошок', 'Washing powder'), 64900, 74900, ProductUnit.PIECE, '3 kg', 40, false],
  ['sovuq-choy-limon', 'energetiklar', null, t('Limonli sovuq choy', 'Холодный чай с лимоном', 'Lemon iced tea'), 9900, null, ProductUnit.PIECE, '1 l', 120, false],
  ['kartoshka-chipslari', 'gazaklar', null, t('Pishloqli kartoshka chipslari', 'Чипсы картофельные с сыром', 'Cheese potato chips'), 15900, 17900, ProductUnit.PIECE, '140 g', 100, false],
  ['qovurilgan-pista', 'gazaklar', null, t('Qovurilgan pista', 'Фисташки жареные', 'Roasted pistachios'), 189000, null, ProductUnit.KG, null, 20, false],
  ['tuzli-kraker', 'gazaklar', null, t('Tuzli kraker', 'Крекер солёный', 'Salted crackers'), 9900, null, ProductUnit.PIECE, '200 g', 80, false],
  ['popkorn', 'gazaklar', null, t('Karamelli popkorn', 'Попкорн карамельный', 'Caramel popcorn'), 12900, null, ProductUnit.PIECE, '100 g', 60, true],
  ['olmali-pyure', 'bolalar', null, t('Olmali bolalar pyuresi', 'Пюре детское яблочное', 'Baby apple puree'), 8900, null, ProductUnit.PIECE, '90 g', 90, false],
  ['bolalar-taglik', 'bolalar', null, t('Bolalar tagligi, 4-oʻlcham', 'Подгузники, размер 4', 'Baby diapers, size 4'), 149000, 169000, ProductUnit.PIECE, '52 dona', 30, false],
  ['bolalar-sharbati', 'bolalar', null, t('Bolalar sharbati', 'Сок детский', 'Kids juice'), 6900, null, ProductUnit.PIECE, '200 ml', 150, false],
  ['mushuk-ozuqasi', 'uy-hayvonlari', null, t('Mushuklar uchun quruq ozuqa', 'Сухой корм для кошек', 'Dry cat food'), 54900, null, ProductUnit.PIECE, '1.5 kg', 40, false],
  ['it-ozuqasi', 'uy-hayvonlari', null, t('Itlar uchun quruq ozuqa', 'Сухой корм для собак', 'Dry dog food'), 89000, 99000, ProductUnit.PIECE, '3 kg', 25, false],
  ['daftar-48', 'kanselyariya', null, t('Daftar, 48 varaq', 'Тетрадь, 48 листов', 'Notebook, 48 sheets'), 4900, null, ProductUnit.PIECE, null, 300, false],
  ['kok-ruchka', 'kanselyariya', null, t('Koʻk sharikli ruchka', 'Ручка шариковая синяя', 'Blue ballpoint pen'), 1900, null, ProductUnit.PIECE, null, 500, false],
  ['rangli-qalamlar', 'kanselyariya', null, t('Rangli qalamlar, 12 dona', 'Цветные карандаши, 12 шт', 'Coloured pencils, 12 pcs'), 19900, null, ProductUnit.PIECE, null, 60, true],
];

// Shelf tags seen in the 3D store; products with oldPrice and no entry here get "Yanada arzon narx!"
const PROMOS: Record<string, PromoType> = {
  'banan-ekvador': PromoType.SUPER_PRICE,
  'kir-yuvish-kukuni': PromoType.SUPER_PRICE,
  'sut-3-2': PromoType.PRICE_ANSWER,
  'kungaboqar-yogi': PromoType.PRICE_ANSWER,
  'lazer-guruch': PromoType.PRICE_ANSWER,
  'coca-cola-1-5': PromoType.ONE_PLUS_ONE,
  'qahva-3in1': PromoType.ONE_PLUS_ONE,
  'vanilli-plombir': PromoType.ONE_PLUS_ONE,
  'bolalar-sharbati': PromoType.ONE_PLUS_ONE,
  'daftar-48': PromoType.ONE_PLUS_ONE,
  'red-bull': PromoType.CHEAPER_AT_CHECKOUT,
  'sutli-shokolad': PromoType.CHEAPER_AT_CHECKOUT,
  'sovuq-choy-limon': PromoType.CHEAPER_AT_CHECKOUT,
};

// Store floor, 40 × 28 m, entrance bottom-left. [slug, name, type, color, x, y, w, h, categories on its shelves]
const SECTIONS: [string, L, SectionType, string | null, number, number, number, number, string[]][] = [
  ['kirish', t('Kirish', 'Вход', 'Entrance'), SectionType.ENTRANCE, null, 0, 26, 6, 2, []],
  ['mevalar', t('Mevalar', 'Фрукты', 'Fruit'), SectionType.ZONE, '#4caf50', 2, 2, 8, 4, ['mevalar']],
  ['sabzavotlar', t('Sabzavotlar', 'Овощи', 'Vegetables'), SectionType.ZONE, '#7cb342', 2, 7, 8, 4, ['sabzavotlar']],
  ['tarozi', t('Tarozi', 'Весы', 'Scale'), SectionType.SCALE, '#ffffff', 10.5, 5, 1, 1, []],
  ['non', t('Non va pishiriqlar', 'Хлеб и выпечка', 'Bakery'), SectionType.ZONE, '#d49a4a', 12, 2, 6, 3, ['non-pishiriqlar']],
  ['sut', t('Sut mahsulotlari', 'Молочные продукты', 'Dairy'), SectionType.ZONE, '#4fa3e0', 20, 2, 8, 3, ['sut-kefir', 'pishloq', 'tuxum']],
  ['gosht', t('Goʻsht va kolbasa', 'Мясо и колбасы', 'Meat'), SectionType.ZONE, '#d9534f', 30, 2, 8, 3, ['gosht-kolbasa']],
  ['muzlatilgan', t('Muzlatilgan mahsulotlar', 'Заморозка', 'Frozen'), SectionType.ZONE, '#5bc0de', 30, 6, 8, 3, ['muzlatilgan']],
  ['oziq-ovqat', t('Oziq-ovqat', 'Бакалея', 'Pantry'), SectionType.ZONE, '#c9a227', 12, 7, 6, 6, ['bakaleya', 'guruch-makaron', 'yog', 'tayyor-taomlar']],
  ['choy-qahva', t('Choy va qahva', 'Чай и кофе', 'Tea & coffee'), SectionType.ZONE, '#8d6e63', 20, 7, 4, 6, ['choy-qahva']],
  ['shokolad', t('Shokolad va shirinliklar', 'Шоколад и сладости', 'Chocolate & sweets'), SectionType.ZONE, '#e91e63', 25, 7, 4, 6, ['shirinliklar']],
  ['gazaklar', t('Gazaklar', 'Снеки', 'Snacks'), SectionType.ZONE, '#ff9800', 12, 14, 6, 3, ['gazaklar']],
  ['energetiklar', t('Energetiklar va sovuq choy', 'Энергетики и холодный чай', 'Energy drinks & iced tea'), SectionType.ZONE, '#f44336', 20, 14, 4, 3, ['energetiklar']],
  ['sharbatlar', t('Sharbatlar', 'Соки', 'Juices'), SectionType.ZONE, '#ff5722', 25, 14, 4, 3, ['sharbatlar']],
  ['ichimliklar', t('Suv va ichimliklar', 'Вода и напитки', 'Water & drinks'), SectionType.ZONE, '#2196f3', 30, 10, 8, 4, ['gazlangan']],
  ['gigiyena', t('Shaxsiy gigiyena', 'Личная гигиена', 'Personal care'), SectionType.ZONE, '#9c27b0', 2, 13, 8, 3, ['gigiyena']],
  ['maishiy-kimyo', t('Maishiy kimyo', 'Бытовая химия', 'Household'), SectionType.ZONE, '#00bcd4', 2, 17, 8, 3, ['maishiy-kimyo']],
  ['bolalar', t('Bolalar uchun', 'Для детей', 'For kids'), SectionType.ZONE, '#ffc107', 30, 15, 8, 3, ['bolalar']],
  ['uy-hayvonlari', t('Uy hayvonlari uchun', 'Для животных', 'Pets'), SectionType.ZONE, '#795548', 30, 19, 8, 2, ['uy-hayvonlari']],
  ['kanselyariya', t('Kanselyariya', 'Канцелярия', 'Stationery'), SectionType.ZONE, '#607d8b', 12, 18, 6, 2, ['kanselyariya']],
  ['kassalar', t('Kassalar', 'Кассы', 'Checkout'), SectionType.CHECKOUT, '#e30613', 14, 23, 12, 2, []],
];

const STORES = [
  { name: 'Chilonzor', city: 'Toshkent', address: 'Bunyodkor shoh koʻchasi, 3', lat: 41.2856, lng: 69.2034, isOpen24h: true },
  { name: 'Yunusobod', city: 'Toshkent', address: 'Amir Temur shoh koʻchasi, 107', lat: 41.3643, lng: 69.2871 },
  { name: 'Mirzo Ulugʻbek', city: 'Toshkent', address: 'Mustaqillik shoh koʻchasi, 59', lat: 41.3261, lng: 69.3346 },
  { name: 'Samarqand Darvoza', city: 'Toshkent', address: 'Qoratosh koʻchasi, 5A', lat: 41.3164, lng: 69.2318 },
  { name: 'Samarqand markaz', city: 'Samarqand', address: 'Universitet xiyoboni, 12', lat: 39.6542, lng: 66.9597 },
];

async function ensureDatabase() {
  if (config.get('DATABASE_URL')) return; // hosted database already exists
  const name = config.get('DB_NAME', 'korzinka');
  const client = new Client({
    host: config.get('DB_HOST', 'localhost'),
    port: Number(config.get('DB_PORT', 5432)),
    user: config.get('DB_USERNAME', 'postgres'),
    password: config.get('DB_PASSWORD', ''),
    database: 'postgres',
  });
  await client.connect();
  const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
  if (exists.rowCount === 0) {
    await client.query(`CREATE DATABASE "${name.replace(/"/g, '')}"`);
    console.log(`Created database "${name}"`);
  }
  await client.end();
}

async function main() {
  await ensureDatabase();
  const ds = new DataSource({ ...databaseOptions(config), synchronize: true, dropSchema: fresh });
  await ds.initialize();

  if (!fresh && (await ds.getRepository(Category).count()) > 0) {
    console.log('Database already has data. Run "npm run seed -- --fresh" to wipe and reseed.');
    return ds.destroy();
  }

  const users = ds.getRepository(User);
  await users.save([
    users.create({ phone: '+998900000000', fullName: 'Admin', password: await bcrypt.hash(ADMIN_PASSWORD, 10), role: Role.ADMIN }),
    users.create({ phone: '+998901234567', fullName: 'Aziz Karimov', password: await bcrypt.hash('user123', 10), bonusBalance: SIGNUP_GIFT }),
  ]);
  const customer = await users.findOneByOrFail({ phone: '+998901234567' });
  await ds.getRepository(BonusTransaction).save({ userId: customer.id, amount: SIGNUP_GIFT, balanceAfter: SIGNUP_GIFT, type: BonusType.GIFT, description: 'Korzinka plus: 10 000 bonus sovgʻa' });

  const catRepo = ds.getRepository(Category);
  const catBySlug = new Map<string, Category>();
  let order = 0;
  for (const c of CATEGORIES) {
    const parent = await catRepo.save(catRepo.create({ slug: c.slug, name: c.name, icon: c.icon, color: c.color, sortOrder: order++ }));
    catBySlug.set(c.slug, parent);
    for (const [i, ch] of (c.children ?? []).entries()) {
      catBySlug.set(ch.slug, await catRepo.save(catRepo.create({ ...ch, parentId: parent.id, sortOrder: i })));
    }
  }

  const brandRepo = ds.getRepository(Brand);
  const brands = await brandRepo.save(BRANDS.map((name) => brandRepo.create({ name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-') })));
  const brandByName = new Map(brands.map((b) => [b.name, b]));

  const secRepo = ds.getRepository(Section);
  const sectionByCat = new Map<string, Section>();
  for (const [i, [slug, name, type, color, x, y, width, height, cats]] of SECTIONS.entries()) {
    const sec = await secRepo.save(secRepo.create({ slug, name, type, color, x, y, width, height, sortOrder: i }));
    cats.forEach((c) => sectionByCat.set(c, sec));
  }
  const shelfNo = new Map<number, number>();

  const prodRepo = ds.getRepository(Product);
  await prodRepo.save(
    PRODUCTS.map(([slug, cat, brand, name, price, oldPrice, unit, size, stock, isNew]) => {
      const section = sectionByCat.get(cat)!;
      const n = (shelfNo.get(section.id) ?? 0) + 1;
      shelfNo.set(section.id, n);
      return prodRepo.create({
        slug, name, price, oldPrice, unit, size, stock, isNew,
        promoType: PROMOS[slug] ?? (oldPrice ? PromoType.BETTER_PRICE : PromoType.NONE),
        weightStep: unit === ProductUnit.KG ? 0.5 : 1,
        minStock: unit === ProductUnit.KG ? 10 : 20,
        sectionId: section.id,
        shelf: `${String.fromCharCode(64 + Math.ceil(n / 4))}-${((n - 1) % 4) + 1}`,
        categoryId: catBySlug.get(cat)!.id,
        brandId: brand ? brandByName.get(brand)!.id : null,
        description: t(`${name.uz} — sifatli mahsulot.`, `${name.ru} — качественный продукт.`, `${name.en} — quality product.`),
      });
    }),
  );

  const storeRepo = ds.getRepository(Store);
  await storeRepo.save(STORES.map((s) => storeRepo.create({ ...s, phone: '+998712000000' })));

  const bannerRepo = ds.getRepository(Banner);
  await bannerRepo.save([
    bannerRepo.create({ title: t('Haftalik chegirmalar', 'Скидки недели', 'Deals of the week'), image: '/uploads/banner-deals.jpg', link: '/catalog?onSale=true', placement: BannerPlacement.HOME_SLIDER, sortOrder: 0 }),
    bannerRepo.create({ title: t('Yangi mahsulotlar', 'Новинки', 'New arrivals'), image: '/uploads/banner-new.jpg', link: '/catalog?isNew=true', placement: BannerPlacement.HOME_SLIDER, sortOrder: 1 }),
    bannerRepo.create({ title: t('200 000 soʻmdan bepul yetkazib berish', 'Бесплатная доставка от 200 000 сум', 'Free delivery from 200,000 soʻm'), image: '/uploads/banner-delivery.jpg', placement: BannerPlacement.HOME_MIDDLE }),
  ]);

  console.log(`Seeded: 2 users, ${catBySlug.size} categories, ${brands.length} brands, ${PRODUCTS.length} products, ${SECTIONS.length} store sections, ${STORES.length} stores, 3 banners`);
  console.log(`Admin:    +998900000000 / ${process.env.ADMIN_PASSWORD ? '(ADMIN_PASSWORD)' : 'admin123'}`);
  console.log('Customer: +998901234567 / user123');
  await ds.destroy();
}

main().catch((e) => {
  console.error('Seed failed:', e.message);
  process.exit(1);
});
