// PricingService — يحسب سعر الحجز (السعر العام أو الخاص باليوم + الرسوم − الخصم) والعربون المطلوب.
import { BadRequestException, Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import { SettingsService } from "../settings/settings.service.js";
import { num, toDay } from "../common/util.js";

export interface Quote {
  basePrice: number;
  extraFees: number;
  discount: number;
  totalPrice: number;
  depositDue: number;
}

@Injectable()
export class PricingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  // السعر = سعر اليوم الخاص أو السعر العام + الرسوم − الخصم. العربون من الإعدادات ولا يزيد عن الإجمالي
  async quote(
    date: string,
    extraFees = 0,
    discount = 0,
    basePriceOverride?: number,
  ): Promise<Quote> {
    const s = await this.settings.get();
    const special = await this.prisma.availabilityDate.findUnique({
      where: { date: toDay(date) },
    });
    const basePrice =
      basePriceOverride ??
      (special?.price != null ? num(special.price) : s.basePrice);
    return this.compute(basePrice, extraFees, discount, s.depositAmount);
  }

  compute(
    basePrice: number,
    extraFees: number,
    discount: number,
    depositAmount: number,
  ): Quote {
    const totalPrice =
      Math.round((basePrice + extraFees - discount) * 100) / 100;
    if (totalPrice < 0) throw new BadRequestException("الخصم أكبر من الإجمالي");
    return {
      basePrice,
      extraFees,
      discount,
      totalPrice,
      depositDue: Math.min(depositAmount, totalPrice),
    };
  }
}
