// HolidaysService — يجلب العطل الرسمية من Nager.Date (بدون مفتاح) ويخزّنها في كاش.
// إذا فشل الاتصال أو الدولة غير مدعومة يحسبها محلياً: عطل ميلادية ثابتة + عطل هجرية.
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface Holiday { date: string; name: string; nameEn?: string }
export type HolidaySource = 'nager' | 'computed';
export interface HolidayResult { available: boolean; holidays: Holiday[]; source: HolidaySource | null }

const pad = (n: number) => String(n).padStart(2, '0');

// عطل ثابتة بالتقويم الميلادي (الرسمية في فلسطين)
const FIXED: { m: number; d: number; ar: string; en: string }[] = [
  { m: 1, d: 1, ar: 'رأس السنة الميلادية', en: "New Year's Day" },
  { m: 5, d: 1, ar: 'عيد العمال', en: 'Labour Day' },
  { m: 11, d: 15, ar: 'يوم الاستقلال', en: 'Independence Day' },
  { m: 12, d: 25, ar: 'عيد الميلاد المجيد', en: 'Christmas Day' },
];
// عطل هجرية: m = الشهر، d = يوم البداية، days = عدد الأيام
const ISLAMIC: { m: number; d: number; days: number; ar: string; en: string }[] = [
  { m: 1, d: 1, days: 1, ar: 'رأس السنة الهجرية', en: 'Islamic New Year' },
  { m: 3, d: 12, days: 1, ar: 'المولد النبوي الشريف', en: "Prophet's Birthday" },
  { m: 7, d: 27, days: 1, ar: 'الإسراء والمعراج', en: "Isra' and Mi'raj" },
  { m: 10, d: 1, days: 3, ar: 'عيد الفطر', en: 'Eid al-Fitr' },
  { m: 12, d: 9, days: 1, ar: 'يوم عرفة', en: 'Day of Arafah' },
  { m: 12, d: 10, days: 4, ar: 'عيد الأضحى', en: 'Eid al-Adha' },
];

// عطل محسوبة محلياً بالتقويم الهجري (أم القرى عبر Intl)، وهي تقريبية وقد تختلف يوماً حسب رؤية الهلال
export function computedHolidays(year: number): Holiday[] {
  const out: Holiday[] = FIXED.map((f) => ({ date: `${year}-${pad(f.m)}-${pad(f.d)}`, name: f.ar, nameEn: f.en }));
  const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
  for (let t = Date.UTC(year, 0, 1); t <= Date.UTC(year, 11, 31); t += 86_400_000) {
    const parts = Object.fromEntries(fmt.formatToParts(new Date(t)).map((p) => [p.type, p.value]));
    const hm = Number(parts.month), hd = Number(parts.day);
    for (const h of ISLAMIC) {
      if (hm === h.m && hd >= h.d && hd < h.d + h.days) {
        out.push({ date: new Date(t).toISOString().slice(0, 10), name: h.days > 1 ? `${h.ar} (${hd - h.d + 1})` : h.ar, nameEn: h.days > 1 ? `${h.en} (${hd - h.d + 1})` : h.en });
      }
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

// إذا فشل الاتصال أو الدولة غير مدعومة (404) نرجع للتقويم المحسوب محلياً
// وHOLIDAYS_PROVIDER=computed يفرض الحساب المحلي بدون اتصال خارجي
@Injectable()
export class HolidaysService {
  private readonly log = new Logger(HolidaysService.name);
  private readonly cache = new Map<string, HolidayResult>();
  constructor(private readonly config: ConfigService) {}

  async forYear(year: number): Promise<HolidayResult> {
    const country = (this.config.get<string>('HOLIDAYS_COUNTRY') ?? 'PS').toUpperCase();
    const key = `${country}-${year}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    let result: HolidayResult;
    if (this.config.get<string>('HOLIDAYS_PROVIDER') === 'computed') {
      result = { available: true, holidays: computedHolidays(year), source: 'computed' };
    } else {
      try {
        const res = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/${country}`, { signal: AbortSignal.timeout(5000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { date: string; localName: string; name: string }[];
        result = { available: true, source: 'nager', holidays: data.map((h) => ({ date: h.date, name: h.localName || h.name, nameEn: h.name })) };
      } catch (e) {
        this.log.warn(`Nager ${key} غير متاح (${(e as Error).message}) — استخدام التقويم المحسوب محلياً`);
        // لا نخزّن الفشل المؤقت في الكاش لنعيد المحاولة لاحقاً
        return { available: true, holidays: computedHolidays(year), source: 'computed' };
      }
    }
    this.cache.set(key, result);
    return result;
  }
}
