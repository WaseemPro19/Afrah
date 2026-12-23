// BookingsModule — يربط controllers الحجوزات بـ BookingsService.
import { Module } from '@nestjs/common';
import { BookingsController, MyBookingsController, PublicBookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';
import { PricingService } from '../pricing/pricing.service.js';

@Module({
  controllers: [PublicBookingsController, MyBookingsController, BookingsController],
  providers: [BookingsService, PricingService],
  exports: [BookingsService],
})
export class BookingsModule {}
