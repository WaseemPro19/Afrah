// AppModule — الموديول الرئيسي للـ Backend.
// يجمع كل موديولات النظام، ويقرأ إعدادات .env، ويتصل بـ MongoDB، ويضع حداً لعدد الطلبات (Throttler).
import { Module } from '@nestjs/common';
import mongoose from 'mongoose';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { SettingsModule } from './settings/settings.module.js';
import { EventTypesModule } from './event-types/event-types.module.js';
import { CustomersModule } from './customers/customers.module.js';
import { AvailabilityModule } from './availability/availability.module.js';
import { BookingsModule } from './bookings/bookings.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { WeatherModule } from './weather/weather.module.js';
import { MongoDataModule } from './mongo/mongo-data.module.js';
import { MongoConnector } from './mongo/mongo-connector.service.js';
import { HealthController } from './health/health.controller.js';

// لا نخزّن أوامر Mongo مؤقتاً عند انقطاع الاتصال، لتفشل بسرعة ولا تبطّئ الـ API
mongoose.set('bufferCommands', false);

@Module({
  imports: [
    // ملف .env داخل backend أو في جذر المشروع
    ConfigModule.forRoot({
      isGlobal: true, envFilePath: ['.env', '../.env'],
      // نتأكد من المتغيرات المهمة عند التشغيل لتظهر رسالة واضحة بدل أخطاء غامضة
      validate: (env: Record<string, unknown>) => {
        const missing = ['DATABASE_URL', 'MONGO_URL'].filter((k) => !env[k]);
        if (missing.length) throw new Error(`متغيرات البيئة مفقودة: ${missing.join(', ')} (انظر .env.example)`);
        if (typeof env.JWT_SECRET !== 'string' || env.JWT_SECRET.length < 16) throw new Error('JWT_SECRET مطلوب وبطول 16 حرفاً على الأقل (انظر .env.example)');
        return env;
      },
    }),
    ThrottlerModule.forRoot({ throttlers: [{ ttl: 60_000, limit: 120 }], skipIf: () => process.env.THROTTLE_OFF === 'true' }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({ uri: c.getOrThrow<string>('MONGO_URL'), lazyConnection: true }),
    }),
    PrismaModule, MongoDataModule, AuthModule, UsersModule, SettingsModule, EventTypesModule,
    CustomersModule, AvailabilityModule, BookingsModule, WeatherModule, DashboardModule, ReportsModule,
  ],
  controllers: [HealthController],
  providers: [MongoConnector, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
