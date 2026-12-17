import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { databaseOptions } from './config/database.config';
import { AddressesModule } from './modules/addresses/addresses.module';
import { AuthModule } from './modules/auth/auth.module';
import { BannersModule } from './modules/banners/banners.module';
import { BonusModule } from './modules/bonus/bonus.module';
import { CheckoutModule } from './modules/checkout/checkout.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { SectionsModule } from './modules/sections/sections.module';
import { BrandsModule } from './modules/brands/brands.module';
import { CartModule } from './modules/cart/cart.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { FavoritesModule } from './modules/favorites/favorites.module';
import { OrdersModule } from './modules/orders/orders.module';
import { ProductsModule } from './modules/products/products.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { StoresModule } from './modules/stores/stores.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { UsersModule } from './modules/users/users.module';
import { PresenceModule } from './modules/presence/presence.module';
import { TalkModule } from './modules/talk/talk.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({ inject: [ConfigService], useFactory: databaseOptions }),
    AuthModule,
    UsersModule,
    AddressesModule,
    CategoriesModule,
    BrandsModule,
    ProductsModule,
    ReviewsModule,
    FavoritesModule,
    CartModule,
    OrdersModule,
    StoresModule,
    BannersModule,
    UploadsModule,
    BonusModule,
    SectionsModule,
    CheckoutModule,
    PresenceModule,
    TalkModule,
    InventoryModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
