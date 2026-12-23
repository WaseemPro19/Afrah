// Controllers الحجوزات:
// PublicBookingsController — العميل يرسل طلب حجز بدون تسجيل دخول.
// MyBookingsController — حجوزات العميل المسجّل (حجوزاتي).
// BookingsController — إدارة الحجوزات والدفعات (أدمن ومدير القاعة)، والحذف للأدمن فقط.
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard, RolesGuard } from '../common/guards.js';
import { Roles, type AuthUser } from '../common/roles.js';
import { CurrentUser } from '../common/current-user.js';
import { BookingsService } from './bookings.service.js';
import { AdminCreateBookingDto, BulkActionDto, ListBookingsQuery, PayRestDto, PaymentDto, PublicBookingDto, UpdateBookingDto } from './bookings.dto.js';

// طلب الحجز العام بدون تسجيل دخول، وإذا وُجد توكن صالح يُربط الطلب بحساب العميل
class OptionalJwtGuard extends AuthGuard('jwt') {
  override handleRequest<T>(_e: unknown, user: T): T { return user; }
}

@ApiTags('public')
@Controller('public/bookings')
export class PublicBookingsController {
  constructor(private readonly svc: BookingsService) {}
  @Throttle({ default: { ttl: 60_000, limit: 10 } }) @UseGuards(OptionalJwtGuard) @Post()
  create(@Body() dto: PublicBookingDto, @Req() req: { user?: AuthUser }) { return this.svc.createPublicRequest(dto, req.user || undefined); }
}

@ApiTags('my') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles('CUSTOMER')
@Controller('my/bookings')
export class MyBookingsController {
  constructor(private readonly svc: BookingsService) {}
  @Get() mine(@CurrentUser() u: AuthUser) { return this.svc.mine(u.id); }
}

@ApiTags('bookings') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN', 'HALL_MANAGER')
@Controller('bookings')
export class BookingsController {
  constructor(private readonly svc: BookingsService) {}
  @Get() list(@Query() q: ListBookingsQuery) { return this.svc.list(q); }
  @Post() create(@Body() dto: AdminCreateBookingDto) { return this.svc.adminCreate(dto); }
  @Post('bulk') bulk(@Body() dto: BulkActionDto) { return this.svc.bulk(dto.ids, dto.action); }
  @Get(':id') get(@Param('id', ParseIntPipe) id: number) { return this.svc.get(id); }
  @Patch(':id') update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateBookingDto) { return this.svc.update(id, dto); }
  @Post(':id/accept') accept(@Param('id', ParseIntPipe) id: number) { return this.svc.accept(id); }
  @Post(':id/reject') reject(@Param('id', ParseIntPipe) id: number) { return this.svc.reject(id); }
  @Post(':id/complete') complete(@Param('id', ParseIntPipe) id: number) { return this.svc.complete(id); }
  @Post(':id/cancel') cancel(@Param('id', ParseIntPipe) id: number) { return this.svc.cancel(id); }
  @Roles('ADMIN') @Delete(':id') remove(@Param('id', ParseIntPipe) id: number) { return this.svc.remove(id); }

  @Post(':id/payments') pay(@Param('id', ParseIntPipe) id: number, @Body() dto: PaymentDto) { return this.svc.addPayment(id, dto); }
  @Post(':id/payments/complete') payRest(@Param('id', ParseIntPipe) id: number, @Body() dto: PayRestDto) { return this.svc.payRemaining(id, dto.method); }
  @Roles('ADMIN') @Delete(':id/payments/:pid') delPay(@Param('id', ParseIntPipe) id: number, @Param('pid', ParseIntPipe) pid: number) { return this.svc.removePayment(id, pid); }
}
