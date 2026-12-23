// خدمة إدارة توفر الأيام
// بتحسب الأيام المحجوزة والمغلقة والعطل اللي بتظهر في التقويم
// وبتتيح إغلاق أو فتح عدة أيام مع بعض وحفظ سعر خاص ليوم محدد
import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { fmtDay, num, toDay } from '../common/util.js';
import { HolidaysService } from './holidays.service.js';
import { EventsGateway } from '../mongo/events.gateway.js';

@Injectable()
export class AvailabilityService {
  constructor(private readonly prisma: PrismaService, private readonly holidays: HolidaysService, private readonly events: EventsGateway) {}

  // بيانات تقويم شهر: الأيام المحجوزة (المؤكدة) والمغلقة والعطل الرسمية
  async publicCalendar(year: number, month: number) {
    const from = new Date(Date.UTC(year, month, 1));
    const to = new Date(Date.UTC(year, month + 1, 0));
    const [booked, blocked, hol] = await Promise.all([
      this.prisma.booking.findMany({ where: { status: 'CONFIRMED', eventDate: { gte: from, lte: to } }, select: { eventDate: true } }),
      this.prisma.availabilityDate.findMany({ where: { blocked: true, date: { gte: from, lte: to } }, select: { date: true } }),
      this.holidays.forYear(year),
    ]);
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
    return {
      bookedDates: booked.map((b) => fmtDay(b.eventDate)),
      blockedDates: blocked.map((b) => fmtDay(b.date)),
      holidays: hol.holidays.filter((h) => h.date.startsWith(prefix)),
      holidaysAvailable: hol.available, holidaysSource: hol.source,
    };
  }

  // الأيام غير المتاحة من اليوم حتى 13 شهراً قادماً + العطل (للتقويم العام)
  async publicUpcoming() {
    const now = new Date();
    const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 13, 0));
    const [booked, blocked] = await Promise.all([
      this.prisma.booking.findMany({ where: { status: 'CONFIRMED', eventDate: { gte: from, lte: to } }, select: { eventDate: true } }),
      this.prisma.availabilityDate.findMany({ where: { blocked: true, date: { gte: from, lte: to } }, select: { date: true } }),
    ]);
    const years = [...new Set([from.getUTCFullYear(), to.getUTCFullYear()])];
    const hol = await Promise.all(years.map((y) => this.holidays.forYear(y)));
    return {
      bookedDates: [...new Set([...booked.map((b) => fmtDay(b.eventDate)), ...blocked.map((b) => fmtDay(b.date))])].sort(),
      holidays: hol.flatMap((h) => h.holidays),
      holidaysAvailable: hol.every((h) => h.available), holidaysSource: hol[0]?.source ?? null,
    };
  }

  list(from: string, to: string) {
    return this.prisma.availabilityDate.findMany({ where: { date: { gte: toDay(from), lte: toDay(to) } }, orderBy: { date: 'asc' } })
      .then((rows) => rows.map((r) => ({ date: fmtDay(r.date), blocked: r.blocked, price: r.price == null ? null : num(r.price), reason: r.reason })));
  }

  // إغلاق أو فتح عدة أيام دفعة واحدة، ولا نغلق يوماً عليه حجز مؤكد
  async bulkBlock(dates: string[], blocked: boolean, reason?: string) {
    const uniq = [...new Set(dates)];
    if (!uniq.length) throw new BadRequestException('لا توجد تواريخ');
    const confirmed = new Set((await this.prisma.booking.findMany({ where: { status: 'CONFIRMED', eventDate: { in: uniq.map(toDay) } }, select: { eventDate: true } })).map((b) => fmtDay(b.eventDate)));
    const results: { date: string; ok: boolean; error?: string }[] = [];
    const toApply: string[] = [];
    for (const d of uniq) {
      if (blocked && confirmed.has(d)) results.push({ date: d, ok: false, error: 'عليه حجز مؤكد' });
      else toApply.push(d);
    }
    await this.prisma.$transaction(
      toApply.map((d) => blocked
        ? this.prisma.availabilityDate.upsert({ where: { date: toDay(d) }, update: { blocked: true, reason }, create: { date: toDay(d), blocked: true, reason } })
        : this.prisma.availabilityDate.upsert({ where: { date: toDay(d) }, update: { blocked: false, reason: null }, create: { date: toDay(d), blocked: false } })),
    );
    toApply.forEach((d) => results.push({ date: d, ok: true }));
    this.events.emit('availability:changed');
    return { results, applied: toApply.length, failed: results.filter((r) => !r.ok).length };
  }

  async setPrice(date: string, price: number | null) {
    const r = await this.prisma.availabilityDate.upsert({
      where: { date: toDay(date) }, update: { price }, create: { date: toDay(date), blocked: false, price },
    });
    return { date: fmtDay(r.date), blocked: r.blocked, price: r.price == null ? null : num(r.price) };
  }
}
