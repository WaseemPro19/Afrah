// DashboardModule — إحصائيات لوحة التحكم (GET /dashboard): أعداد الحجوزات والمبالغ والمتبقي والحجوزات العاجلة، تُحسب من قاعدة البيانات.
// الـ Controller داخل نفس الملف.
import { Controller, Get, Module, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard, RolesGuard } from '../common/guards.js';
import { Roles } from '../common/roles.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { dashboardBucket } from '../bookings/bookings.service.js';
import { daysUntil, num, todayStr } from '../common/util.js';

@ApiTags('dashboard') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN', 'HALL_MANAGER') @Controller('dashboard')
export class DashboardController {
  constructor(private readonly prisma: PrismaService) {}

  @Get() async stats() {
    const [byStatus, live, payments] = await Promise.all([
      this.prisma.booking.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.booking.findMany({ where: { status: { in: ['CONFIRMED', 'COMPLETED'] } }, include: { payments: true, customer: true } }),
      this.prisma.payment.aggregate({ _sum: { amount: true } }),
    ]);
    const count = (s: string) => byStatus.find((x) => x.status === s)?._count._all ?? 0;
    const year = new Date().getUTCFullYear();
    const monthly = Array.from({ length: 12 }, (_, m) => ({ month: m, bookings: 0, revenue: 0, collected: 0 }));
    let revenue = 0, collected = 0;
    const active = { count: 0, revenue: 0, collected: 0, remaining: 0, urgent: 0, partial: 0, paid: 0 };
    const urgent: { id: number; name: string; date: string; daysLeft: number; remaining: number }[] = [];
    for (const b of live) {
      const total = num(b.totalPrice), paid = b.payments.reduce((a, p) => a + num(p.amount), 0);
      revenue += total; collected += paid;
      if (b.status === 'CONFIRMED') {
        const remaining = Math.round((total - paid) * 100) / 100;
        active.count++; active.revenue += total; active.collected += paid; active.remaining += remaining;
        active[dashboardBucket({ remaining, daysLeft: daysUntil(b.eventDate) })]++;
      }
      if (b.eventDate.getUTCFullYear() === year) {
        const m = monthly[b.eventDate.getUTCMonth()];
        m.bookings++; m.revenue += total; m.collected += paid;
      }
      const left = daysUntil(b.eventDate);
      if (b.status === 'CONFIRMED' && left >= 0 && left <= 7 && total - paid > 0) urgent.push({ id: b.id, name: b.customer.fullName, date: b.eventDate.toISOString().slice(0, 10), daysLeft: left, remaining: total - paid });
    }
    
    return {
      asOf: todayStr(), year,
      counts: { total: byStatus.reduce((a, x) => a + x._count._all, 0), active: count('CONFIRMED'), pending: count('PENDING'), completed: count('COMPLETED'), rejected: count('REJECTED'), cancelled: count('CANCELLED') },
      active,
      money: { revenue, collected, remaining: revenue - collected, totalPayments: num(payments._sum.amount) },
      urgent: urgent.sort((a, b) => a.daysLeft - b.daysLeft),
      monthly,
    };
  }
}

@Module({ controllers: [DashboardController] })
export class DashboardModule {}
