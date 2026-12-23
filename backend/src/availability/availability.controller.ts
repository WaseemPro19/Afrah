// مسارات التحكم بالأيام المتاحة للحجز
// بعرض الأيام المحجوزة والعطل للعميل في التقويم
// وبتيح للإدارة إغلاق الأيام أو فتحها بشكل جماعي وتحديد سعر خاص لليوم للأدمن فقط
// وفيه أنواع البيانات المطلوبة لهاي المسارات
import { BadRequestException, Body, Controller, Get, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsNumber, IsOptional, IsString, Matches, Min } from 'class-validator';
import { JwtAuthGuard, RolesGuard } from '../common/guards.js';
import { Roles } from '../common/roles.js';
import { AvailabilityService } from './availability.service.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
export class BulkBlockDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(366) @Matches(DAY, { each: true, message: 'صيغة التاريخ YYYY-MM-DD' }) dates!: string[];
  @IsBoolean() blocked!: boolean;
  @IsOptional() @IsString() reason?: string;
}
export class SetPriceDto {
  @Matches(DAY) date!: string;
  @IsOptional() @IsNumber() @Min(0) price!: number | null;
}

@ApiTags('availability') @Controller()
export class AvailabilityController {
  constructor(private readonly svc: AvailabilityService) {}

  @Get('public/booked-dates') upcoming() { return this.svc.publicUpcoming(); }

  @Get('public/availability')
  pub(@Query('year') year: string, @Query('month') month: string) {
    const y = Number(year), m = Number(month);
    if (!Number.isInteger(y) || !Number.isInteger(m) || m < 0 || m > 11 || y < 2000 || y > 2100) throw new BadRequestException('year/month غير صالحة (month من 0 إلى 11)');
    return this.svc.publicCalendar(y, m);
  }

  @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN', 'HALL_MANAGER') @Get('availability')
  list(@Query('from') from: string, @Query('to') to: string) {
    if (!DAY.test(from ?? '') || !DAY.test(to ?? '')) throw new BadRequestException('from/to مطلوبة بصيغة YYYY-MM-DD');
    return this.svc.list(from, to);
  }

  @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN', 'HALL_MANAGER') @Put('availability/block-bulk')
  async bulk(@Body() dto: BulkBlockDto) {
    return this.svc.bulkBlock(dto.dates, dto.blocked, dto.reason);
  }

  @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN') @Put('availability/price')
  async price(@Body() dto: SetPriceDto) {
    return this.svc.setPrice(dto.date, dto.price ?? null);
  }
}
