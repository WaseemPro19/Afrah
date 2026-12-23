// BookingsService — قلب النظام.
// ينشئ الحجز (من العميل أو من الإدارة) بعد التأكد أن اليوم متاح، ويعدّله، ويغيّر حالته (قبول/رفض/إكمال/إلغاء)،
// ويحذفه، وينفّذ العمليات الجماعية، ويسجّل الدفعات. وترسل إشعارات للإدارة.
import { BadRequestException, ConflictException, HttpException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PricingService } from '../pricing/pricing.service.js';
import { NotificationsService } from '../mongo/notifications.service.js';
import { EventsGateway } from '../mongo/events.gateway.js';
import { SettingsService } from '../settings/settings.service.js';
import { daysUntil, fmtDay, num, toDay, todayStr } from '../common/util.js';
import type { AuthUser } from '../common/roles.js';
import type { AdminCreateBookingDto, ListBookingsQuery, PaymentDto, PublicBookingDto, UpdateBookingDto } from './bookings.dto.js';

const include = { customer: true, eventType: true, payments: { orderBy: { paidAt: 'asc' as const } } } satisfies Prisma.BookingInclude;
type Full = Prisma.BookingGetPayload<{ include: typeof include }>;

export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

// تقريب لمنزلتين عشريتين حتى لا تظهر فروق مثل 0.30000000000000004 عند جمع الدفعات
const money = (n: number) => Math.round(n * 100) / 100;
const STATUS_AR: Record<string, string> = { PENDING: 'قيد الانتظار', CONFIRMED: 'مؤكد', COMPLETED: 'مكتمل', REJECTED: 'مرفوض', CANCELLED: 'ملغى' };

export function serialize(b: Full) {
  const total = num(b.totalPrice);
  const paid = money(b.payments.reduce((s, p) => s + num(p.amount), 0));
  const remaining = money(total - paid);
  const paymentStatus: PaymentStatus = remaining <= 0 ? 'PAID' : paid > 0 ? 'PARTIAL' : 'UNPAID';
  return {
    id: b.id, status: b.status, date: fmtDay(b.eventDate), daysLeft: daysUntil(b.eventDate),
    customerId: b.customerId, name: b.customer.fullName, phone: b.customer.phone,
    eventTypeId: b.eventTypeId, event: b.eventType.name, payMethod: b.payMethod, notes: b.notes,
    basePrice: num(b.basePrice), extraFees: num(b.extraFees), discount: num(b.discount),
    total, depositDue: num(b.depositDue), deposit: paid, remaining, paymentStatus,
    payments: b.payments.map((p) => ({ id: p.id, amount: num(p.amount), method: p.method, paidAt: p.paidAt })),
    createdAt: b.createdAt,
  };
}

// تصنيف الحجز للوحة التحكم: مدفوع / عاجل (≤ 7 أيام ولم يكتمل الدفع) / جزئي
export function dashboardBucket(b: { remaining: number; daysLeft: number }): 'paid' | 'urgent' | 'partial' {
  if (b.remaining <= 0) return 'paid';
  return b.daysLeft <= 7 ? 'urgent' : 'partial';
}

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService, private readonly pricing: PricingService,
    private readonly notes: NotificationsService, private readonly events: EventsGateway,
    private readonly settings: SettingsService,
  ) {}

  private async assertDateOpen(date: string, ignoreId?: number) {
    // التاريخ غير الموجود (مثل 2027-02-30) كان يتحول بصمت ليوم ثانٍ، فنتأكد أنه يرجع لنفس النص
    const day = toDay(date);
    if (isNaN(day.getTime()) || fmtDay(day) !== date) throw new BadRequestException('تاريخ غير صالح');
    if (date < todayStr()) throw new BadRequestException('لا يمكن الحجز في تاريخ ماضٍ');
    const blocked = await this.prisma.availabilityDate.findUnique({ where: { date: toDay(date) } });
    if (blocked?.blocked) throw new ConflictException('هذا اليوم غير متاح للحجز');
    const taken = await this.prisma.booking.findFirst({ where: { eventDate: toDay(date), status: 'CONFIRMED', ...(ignoreId && { id: { not: ignoreId } }) } });
    if (taken) throw new ConflictException('هذا اليوم محجوز مسبقاً');
  }

  private async customerFor(name: string, phone: string) {
    const p = phone.trim();
    const existing = await this.prisma.customer.findFirst({ where: { phone: p, fullName: name.trim() } });
    return existing ?? this.prisma.customer.create({ data: { fullName: name.trim(), phone: p } });
  }

  private async eventTypeId(name: string) {
    const t = await this.prisma.eventType.findUnique({ where: { name } });
    if (!t || !t.active) throw new BadRequestException('نوع المناسبة غير صالح');
    return t.id;
  }

  // يحوّل خطأ الفهرس الفريد (حجز مؤكد ثانٍ لنفس اليوم) إلى 409 حمايةً من الطلبات المتزامنة
  private async guard<T>(fn: () => Promise<T>): Promise<T> {
    try { return await fn(); } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException('هذا اليوم محجوز مسبقاً');
      throw e;
    }
  }

  private changed(id?: number) { this.events.emit('booking:changed', { id }); }

  async createPublicRequest(dto: PublicBookingDto, user?: AuthUser) {
    await this.assertDateOpen(dto.date);
    const [eventTypeId, q] = await Promise.all([this.eventTypeId(dto.event), this.pricing.quote(dto.date)]);
    let customerId: number;
    if (user?.role === 'CUSTOMER') {
      const mine = await this.prisma.customer.findUnique({ where: { userId: user.id } });
      customerId = mine ? mine.id : (await this.customerFor(dto.name, dto.phone)).id;
    } else customerId = (await this.customerFor(dto.name, dto.phone)).id;

    const b = await this.prisma.booking.create({
      data: { customerId, eventTypeId, eventDate: toDay(dto.date), status: 'PENDING', payMethod: dto.payMethod, notes: dto.notes, ...q },
      include,
    });
    await this.notes.push('طلب حجز جديد', `${dto.name} — ${dto.date} (${dto.event})`, 'request', b.id);
    this.changed(b.id);
    return serialize(b);
  }

  async adminCreate(dto: AdminCreateBookingDto) {
    await this.assertDateOpen(dto.date);
    const [eventTypeId, q] = await Promise.all([this.eventTypeId(dto.event), this.pricing.quote(dto.date, dto.extraFees, dto.discount, dto.basePrice)]);
    if ((dto.initialPayment ?? 0) > q.totalPrice) throw new BadRequestException('الدفعة أكبر من الإجمالي');
    const customerId = (await this.customerFor(dto.name, dto.phone)).id;
    const b = await this.guard(() => this.prisma.booking.create({
      data: {
        customerId, eventTypeId, eventDate: toDay(dto.date), status: 'CONFIRMED', payMethod: dto.payMethod, notes: dto.notes, ...q,
        ...(dto.initialPayment ? { payments: { create: { amount: dto.initialPayment, method: dto.payMethod === 'UNSET' ? 'CASH' : dto.payMethod } } } : {}),
      },
      include,
    }));
    this.changed(b.id);
    return serialize(b);
  }

  async list(q: ListBookingsQuery) {
    const where: Prisma.BookingWhereInput = {
      ...(q.status && { status: q.status as never }),
      ...(q.eventTypeId && { eventTypeId: q.eventTypeId }),
      ...((q.from || q.to) && { eventDate: { ...(q.from && { gte: toDay(q.from) }), ...(q.to && { lte: toDay(q.to) }) } }),
      ...(q.search && { customer: { OR: [{ fullName: { contains: q.search, mode: 'insensitive' } }, { phone: { contains: q.search } }] } }),
    };
    const orderBy = { [q.sort ?? 'eventDate']: q.order ?? 'asc' } as Prisma.BookingOrderByWithRelationInput;
    const page = q.page ?? 1, size = q.pageSize ?? 20;
    if (q.paymentStatus || q.filter) {
      // حالة الدفع تُحسب من الدفعات، فنفلتر في الذاكرة ثم نقسّم الصفحات
      const all = (await this.prisma.booking.findMany({ where, orderBy, include })).map(serialize)
        .filter((b) => (!q.paymentStatus || b.paymentStatus === q.paymentStatus) && (!q.filter || dashboardBucket(b) === q.filter));
      return { items: all.slice((page - 1) * size, page * size), total: all.length, page, pageSize: size };
    }
    const [rows, total] = await Promise.all([
      this.prisma.booking.findMany({ where, orderBy, include, skip: (page - 1) * size, take: size }),
      this.prisma.booking.count({ where }),
    ]);
    return { items: rows.map(serialize), total, page, pageSize: size };
  }

  async get(id: number) {
    const b = await this.prisma.booking.findUnique({ where: { id }, include });
    if (!b) throw new NotFoundException('الحجز غير موجود');
    return serialize(b);
  }

  async mine(userId: number) {
    const rows = await this.prisma.booking.findMany({ where: { customer: { userId } }, include, orderBy: { eventDate: 'desc' } });
    return rows.map(serialize);
  }

  async update(id: number, dto: UpdateBookingDto) {
    const cur = await this.prisma.booking.findUnique({ where: { id }, include });
    if (!cur) throw new NotFoundException('الحجز غير موجود');
    if (cur.status === 'REJECTED' || cur.status === 'CANCELLED') throw new BadRequestException('لا يمكن تعديل حجز ملغى/مرفوض');
    const date = dto.date ?? fmtDay(cur.eventDate);
    if (dto.date && dto.date !== fmtDay(cur.eventDate)) await this.assertDateOpen(dto.date, id);

    const s = await this.settings.get();
    const q = this.pricing.compute(dto.basePrice ?? num(cur.basePrice), dto.extraFees ?? num(cur.extraFees), dto.discount ?? num(cur.discount), num(cur.depositDue) || s.depositAmount);
    const paid = cur.payments.reduce((a, p) => a + num(p.amount), 0);
    if (q.totalPrice < paid) throw new BadRequestException('الإجمالي أقل من المبلغ المدفوع فعلاً');

    const eventTypeId = dto.event ? await this.eventTypeId(dto.event) : undefined;
    const b = await this.guard(() => this.prisma.booking.update({
      where: { id },
      data: {
        eventDate: toDay(date), ...(eventTypeId && { eventType: { connect: { id: eventTypeId } } }), payMethod: dto.payMethod, notes: dto.notes, ...q,
        customer: { update: { ...(dto.name && { fullName: dto.name }), ...(dto.phone && { phone: dto.phone }) } },
      },
      include,
    }));
    this.changed(id);
    return serialize(b);
  }

  private async transition(id: number, from: string[], to: 'CONFIRMED' | 'COMPLETED' | 'REJECTED' | 'CANCELLED') {
    const cur = await this.prisma.booking.findUnique({ where: { id } });
    if (!cur) throw new NotFoundException('الحجز غير موجود');
    if (!from.includes(cur.status)) throw new BadRequestException(`لا يمكن تنفيذ هذه العملية على حجز حالته «${STATUS_AR[cur.status] ?? cur.status}»`);
    if (to === 'CONFIRMED') await this.assertDateOpen(fmtDay(cur.eventDate), id);
    const b = await this.guard(() => this.prisma.booking.update({ where: { id }, data: { status: to }, include }));
    this.changed(id);
    return serialize(b);
  }
  accept(id: number) { return this.transition(id, ['PENDING'], 'CONFIRMED'); }
  reject(id: number) { return this.transition(id, ['PENDING'], 'REJECTED'); }
  complete(id: number) { return this.transition(id, ['CONFIRMED'], 'COMPLETED'); }
  cancel(id: number) { return this.transition(id, ['PENDING', 'CONFIRMED'], 'CANCELLED'); }

  async remove(id: number) {
    // نحوّل خطأ «السجل غير موجود» فقط إلى 404، وأي خطأ آخر (مثل انقطاع القاعدة) يبقى كما هو
    await this.prisma.booking.delete({ where: { id } }).catch((e: unknown) => {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') throw new NotFoundException('الحجز غير موجود');
      throw e;
    });
    this.changed(id);
    return { ok: true };
  }

  // معالجة جماعية: كل حجز يُعالج لوحده ويرجع نتيجته
  async bulk(ids: number[], action: 'accept' | 'reject' | 'complete') {
    const fns = { accept: (i: number) => this.accept(i), reject: (i: number) => this.reject(i), complete: (i: number) => this.complete(i) };
    const fn = fns[action];
    const results: { id: number; ok: boolean; error?: string }[] = [];
    for (const id of [...new Set(ids)]) {
      try { await fn(id); results.push({ id, ok: true }); }
      // نعرض رسالة الخطأ فقط إذا كانت رسالة نظامنا بالعربي، وأي خطأ داخلي لا نكشف تفاصيله
      catch (e) { results.push({ id, ok: false, error: e instanceof HttpException ? e.message : 'تعذّر تنفيذ العملية على هذا الحجز' }); }
    }
    return { results, succeeded: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length };
  }

  async addPayment(id: number, dto: PaymentDto) {
    const b = await this.prisma.$transaction(async (tx) => {
      // نقفل صف الحجز حتى لا تتجاوز دفعتان متزامنتان المبلغ المتبقي
      await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ${id} FOR UPDATE`;
      const cur = await tx.booking.findUnique({ where: { id }, include });
      if (!cur) throw new NotFoundException('الحجز غير موجود');
      if (cur.status !== 'CONFIRMED' && cur.status !== 'COMPLETED') throw new BadRequestException('لا تُسجَّل دفعات إلا لحجز مؤكد');
      const remaining = money(num(cur.totalPrice) - cur.payments.reduce((a, p) => a + num(p.amount), 0));
      if (dto.amount > remaining) throw new BadRequestException(`المبلغ أكبر من المتبقي (${remaining})`);
      await tx.payment.create({ data: { bookingId: id, amount: dto.amount, method: dto.method } });
      return tx.booking.findUniqueOrThrow({ where: { id }, include });
    });
    this.changed(id);
    return serialize(b);
  }

  async payRemaining(id: number, method: 'TRANSFER' | 'CASH') {
    const cur = await this.get(id);
    if (cur.remaining <= 0) throw new BadRequestException('الحجز مدفوع بالكامل');
    return this.addPayment(id, { amount: cur.remaining, method });
  }

  async removePayment(id: number, paymentId: number) {
    const p = await this.prisma.payment.findFirst({ where: { id: paymentId, bookingId: id } });
    if (!p) throw new NotFoundException('الدفعة غير موجودة');
    await this.prisma.payment.delete({ where: { id: paymentId } });
    this.changed(id);
    return this.get(id);
  }
}
