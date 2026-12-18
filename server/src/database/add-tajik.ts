/**
 * Добавляет таджикские товары и отделы. Ничего не удаляет; товар, который уже есть, не трогает.
 *   npm run goods       — из исходников
 *   npm run goods:prod  — из собранной версии
 */
import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import * as dotenv from 'dotenv';
import { DataSource } from 'typeorm';
import { ProductUnit, PromoType, SectionType } from '../common/enums';
import { databaseOptions } from '../config/database.config';
import { Category } from '../modules/categories/category.entity';
import { Product } from '../modules/products/product.entity';
import { Section } from '../modules/sections/section.entity';
import { GOODS, MOVE, SECTIONS, SHELVES } from './tajik-goods';

dotenv.config();

async function main() {
  const ds = new DataSource({ ...databaseOptions(new ConfigService(process.env)), synchronize: false, dropSchema: false });
  await ds.initialize();
  await ds.transaction(async (db) => {
    const sections = db.getRepository(Section);
    const products = db.getRepository(Product);
    if (!(await sections.existsBy({ slug: 'milliy' }))) {
      for (const [slug, place] of Object.entries(MOVE)) await sections.update({ slug }, place);
      for (const [slug, shelf] of Object.entries(SHELVES)) await products.update({ slug }, { shelf });
    }
    for (const [i, { slug, uz, ru, en, ...place }] of SECTIONS.entries()) {
      if (!(await sections.existsBy({ slug }))) await sections.save(sections.create({ slug, name: { uz, ru, en }, type: SectionType.ZONE, sortOrder: 30 + i, ...place }));
    }
    const section = new Map((await sections.find()).map((s) => [s.slug, s.id]));
    const category = new Map((await db.getRepository(Category).find()).map((c) => [c.slug, c.id]));
    let added = 0;
    for (const g of GOODS) {
      if (!section.has(g.section) || !category.has(g.category)) { console.warn(`Пропущен ${g.slug}: нет отдела или категории`); continue; }
      if (await products.existsBy({ slug: g.slug })) continue;
      const unit = g.unit === 'kg' ? ProductUnit.KG : ProductUnit.PIECE;
      await products.save(products.create({
        slug: g.slug, name: { uz: g.uz, ru: g.ru, en: g.en }, price: g.price, unit, size: g.size, stock: g.stock, shelf: g.shelf,
        promoType: PromoType.NONE, weightStep: unit === ProductUnit.KG ? 0.5 : 1, sectionId: section.get(g.section), categoryId: category.get(g.category),
      }));
      added++;
    }
    console.log(`Добавлено товаров: ${added}`);
  });
  await ds.destroy();
}

main().catch((e) => { console.error(e); process.exit(1); });
