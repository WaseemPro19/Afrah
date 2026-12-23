// ReportsModule — التقارير: ملخص شهري للحجوزات والمبالغ حسب السنة، والسنوات المتاحة، وحفظ لقطة من التقرير في MongoDB.
// الـ Service والـ Controller داخل نفس الملف.
import {
  BadRequestException,
  Controller,
  Get,
  Injectable,
  Module,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Model } from "mongoose";
import { JwtAuthGuard, RolesGuard } from "../common/guards.js";
import { Roles, type AuthUser } from "../common/roles.js";
import { CurrentUser } from "../common/current-user.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { SettingsService } from "../settings/settings.service.js";
import { ReportSnapshot } from "../mongo/schemas.js";
import { fmtDay, num } from "../common/util.js";

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    @InjectModel(ReportSnapshot.name)
    private readonly snaps: Model<ReportSnapshot>,
  ) {}

  async monthly(year: number, search?: string) {
    const rows = await this.prisma.booking.findMany({
      where: {
        status: { in: ["CONFIRMED", "COMPLETED"] },
        eventDate: {
          gte: new Date(Date.UTC(year, 0, 1)),
          lte: new Date(Date.UTC(year, 11, 31)),
        },
        ...(search && {
          customer: { fullName: { contains: search, mode: "insensitive" } },
        }),
      },
      include: { customer: true, payments: true, eventType: true },
      orderBy: { eventDate: "asc" },
    });
    const hall = (await this.settings.get()).hallName;
    const months = Array.from({ length: 12 }, (_, m) => ({
      month: m,
      rows: [] as {
        id: number;
        customer: string;
        phone: string;
        hall: string;
        event: string;
        date: string;
        total: number;
        paid: number;
        remaining: number;
        paymentStatus: "PAID" | "PARTIAL" | "UNPAID";
      }[],
      summary: {
        bookings: 0,
        customers: 0,
        total: 0,
        collected: 0,
        remaining: 0,
      },
    }));
    const customerSets: Set<number>[] = months.map(() => new Set());
    for (const b of rows) {
      const m = b.eventDate.getUTCMonth();
      const total = num(b.totalPrice),
        paid = b.payments.reduce((a, p) => a + num(p.amount), 0);
      months[m].rows.push({
        id: b.id,
        customer: b.customer.fullName,
        phone: b.customer.phone,
        hall,
        event: b.eventType.name,
        date: fmtDay(b.eventDate),
        total,
        paid,
        remaining: total - paid,
        paymentStatus:
          total - paid <= 0 ? "PAID" : paid > 0 ? "PARTIAL" : "UNPAID",
      });
      customerSets[m].add(b.customerId);
      const s = months[m].summary;
      s.bookings++;
      s.total += total;
      s.collected += paid;
      s.remaining += total - paid;
    }
    months.forEach((mo, i) => (mo.summary.customers = customerSets[i].size));
    const annual = months.reduce(
      (a, m) => ({
        bookings: a.bookings + m.summary.bookings,
        total: a.total + m.summary.total,
        collected: a.collected + m.summary.collected,
        remaining: a.remaining + m.summary.remaining,
      }),
      { bookings: 0, total: 0, collected: 0, remaining: 0 },
    );
    return {
      year,
      hall,
      months,
      annual,
      customers: new Set(rows.map((r) => r.customerId)).size,
    };
  }

  // السنوات التي فيها حجوزات (لقائمة اختيار السنة)
  async years() {
    const rows = await this.prisma.$queryRaw<
      { y: number }[]
    >`SELECT DISTINCT EXTRACT(YEAR FROM "eventDate")::int AS y FROM "Booking" WHERE status IN ('CONFIRMED','COMPLETED') ORDER BY y DESC`;
    const ys = rows.map((r) => r.y);
    const cur = new Date().getUTCFullYear();
    return ys.includes(cur) ? ys : [cur, ...ys];
  }

  async snapshot(year: number, userId: number) {
    const data = await this.monthly(year);
    const doc = await this.snaps.create({
      year,
      data: data as unknown as Record<string, unknown>,
      createdBy: userId,
    });
    return { id: String(doc._id), year };
  }
  snapshots(year: number) {
    return this.snaps
      .find({ year })
      .sort({ createdAt: -1 })
      .limit(20)
      .select("year createdAt createdBy")
      .lean();
  }
}

@ApiTags("reports")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN", "HALL_MANAGER")
@Controller("reports")
export class ReportsController {
  constructor(private readonly svc: ReportsService) {}
  private y(v?: string) {
    const n = Number(v ?? new Date().getUTCFullYear());
    if (!Number.isInteger(n) || n < 2000 || n > 2100)
      throw new BadRequestException("سنة غير صالحة");
    return n;
  }
  @Get("monthly") monthly(
    @Query("year") year?: string,
    @Query("search") search?: string,
  ) {
    return this.svc.monthly(this.y(year), search);
  }
  @Get("years") years() {
    return this.svc.years();
  }
  @Post("snapshot") snapshot(
    @Query("year") year: string | undefined,
    @CurrentUser() u: AuthUser,
  ) {
    return this.svc.snapshot(this.y(year), u.id);
  }
  @Get("snapshots") snapshots(@Query("year") year?: string) {
    return this.svc.snapshots(this.y(year));
  }
}

@Module({ controllers: [ReportsController], providers: [ReportsService] })
export class ReportsModule {}
