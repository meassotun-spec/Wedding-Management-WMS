import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { DatabaseModule } from './database/database.module';
import { CommonModule } from './common/common.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { PermissionsModule } from './permissions/permissions.module';
import { TelegramModule } from './telegram/telegram.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { WeddingsModule } from './weddings/weddings.module';
import { GuestsModule } from './guests/guests.module';
import { ServicesModule } from './services/services.module';
import { TablesModule } from './tables/tables.module';
import { InventoryModule } from './inventory/inventory.module';
import { MediaModule } from './media/media.module';
import { BudgetModule } from './budget/budget.module';
import { GiftsModule } from './gifts/gifts.module';
import { RemindersModule } from './reminders/reminders.module';
import { CmsModule } from './cms/cms.module';
import { ReportsModule } from './reports/reports.module';
import { MobileModule } from './mobile/mobile.module';
import { SearchModule } from './search/search.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET', 'dev-only-change-me-in-env-32-chars'),
        signOptions: {
          expiresIn: (config.get<string>('JWT_EXPIRES_IN', '12h') as any),
        },
      }),
    }),
    DatabaseModule,
    CommonModule,
    TelegramModule,
    AuthModule,
    UsersModule,
    PermissionsModule,
    WeddingsModule,
    GuestsModule,
    ServicesModule,
    TablesModule,
    InventoryModule,
    MediaModule,
    BudgetModule,
    GiftsModule,
    RemindersModule,
    CmsModule,
    ReportsModule,
    MobileModule,
    SearchModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
