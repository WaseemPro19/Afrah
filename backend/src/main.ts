// main.ts — نقطة تشغيل الـ Backend (NestJS).
// يشغّل السيرفر ويضبط البادئة /api والتحقق من المدخلات وCORS وصفحة Swagger على /api/docs.
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/all-exceptions.filter.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // خلف بروكسي الاستضافة (Render) نثق بأول بروكسي، حتى يرى حد الطلبات عنوان كل زائر وليس عنوان البروكسي
  app.set('trust proxy', 1);
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableCors({ origin: process.env.CORS_ORIGIN?.split(',') ?? true });

  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('Afrah API').setVersion('0.1').addBearerAuth().build(),
  );
  SwaggerModule.setup('api/docs', app, doc);

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();