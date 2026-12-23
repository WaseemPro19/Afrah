// وحدة توفر الأيام بتجمع المسارات والخدمات الخاصة بالأيام المتاحة والعطل
// وهي متاحة لباقي أجزاء المشروع عشان وحدة الحجوزات تقدر تستخدم خدمة توفر الأيام
import { Global, Module } from '@nestjs/common';
import { AvailabilityController } from './availability.controller.js';
import { AvailabilityService } from './availability.service.js';
import { HolidaysService } from './holidays.service.js';

@Global()
@Module({ controllers: [AvailabilityController], providers: [AvailabilityService, HolidaysService], exports: [AvailabilityService] })
export class AvailabilityModule {}
