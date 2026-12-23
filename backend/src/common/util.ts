// دوال مساعدة للأرقام والتواريخ: تحويل Decimal لرقم، وتنسيق اليوم YYYY-MM-DD، وحساب الأيام المتبقية.
import type { Prisma } from '../generated/prisma/client.js';

export const num = (v: Prisma.Decimal | number | null | undefined): number => (v == null ? 0 : Number(v));
export const toDay = (s: string): Date => new Date(`${s}T00:00:00.000Z`);
export const fmtDay = (d: Date): string => d.toISOString().slice(0, 10);
export const todayStr = (): string => new Date().toISOString().slice(0, 10);
export const daysUntil = (d: Date): number => Math.ceil((d.getTime() - toDay(todayStr()).getTime()) / 86400000);
