// WeatherService — يجلب توقعات الطقس من Open-Meteo (مجاني بدون مفتاح) حسب إحداثيات القاعة، مع كاش 30 دقيقة.
// لا يرمي أخطاء ولا يخترع بيانات: أي سبب لعدم التوفر (لا إحداثيات، تاريخ بعيد أو ماضٍ، فشل الشبكة) يرجع available=false،
// حتى لا يتأثر الحجز.
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SettingsService } from '../settings/settings.service.js';

export type WeatherReason = 'noLocation' | 'past' | 'tooFar' | 'unavailable';
export interface WeatherResult {
  available: boolean;
  reason?: WeatherReason;
  date: string;
  // أعلى/أدنى حرارة (°م)، واحتمال الأمطار (%) وقد يكون null إذا لم يوفّره المصدر، وأقصى سرعة رياح (كم/س)، ورمز الطقس WMO
  tempMax?: number; tempMin?: number; rainProbability?: number | null; windSpeed?: number; weatherCode?: number;
  source?: 'open-meteo';
}

// Open-Meteo يعطي توقعات حتى 16 يوماً (اليوم + 15)
export const FORECAST_DAYS = 16;
const DAY_MS = 86_400_000;
const CACHE_MS = 30 * 60_000;

@Injectable()
export class WeatherService {
  private readonly log = new Logger(WeatherService.name);
  private readonly cache = new Map<string, { at: number; value: WeatherResult }>();
  constructor(private readonly config: ConfigService, private readonly settings: SettingsService) {}

  async forDate(date: string, now: Date = new Date()): Promise<WeatherResult> {
    try {
      const s = await this.settings.get();
      if (s.latitude == null || s.longitude == null) return { available: false, reason: 'noLocation', date };
      const diff = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${now.toISOString().slice(0, 10)}T00:00:00Z`)) / DAY_MS);
      if (diff < -1) return { available: false, reason: 'past', date };
      if (diff > FORECAST_DAYS - 1) return { available: false, reason: 'tooFar', date };

      const key = `${s.latitude},${s.longitude},${date}`;
      const hit = this.cache.get(key);
      if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;

      const base = this.config.get<string>('OPEN_METEO_URL')?.trim() || 'https://api.open-meteo.com/v1/forecast'; // || لا ??: السطر الفارغ OPEN_METEO_URL= في .env يعني الافتراضي
      const q = new URLSearchParams({
        latitude: String(s.latitude), longitude: String(s.longitude),
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max',
        timezone: 'auto', start_date: date, end_date: date, wind_speed_unit: 'kmh',
      });
      const res = await fetch(`${base}?${q}`, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = ((await res.json()) as { daily?: Record<string, (number | null)[]> }).daily;
      const at = (k: string) => d?.[k]?.[0];
      const tempMax = at('temperature_2m_max'), tempMin = at('temperature_2m_min'), wind = at('wind_speed_10m_max'), code = at('weather_code');
      // إذا ينقص حقل أساسي لا نعرض شيئاً بدل تخمين قيمة
      if (typeof tempMax !== 'number' || typeof tempMin !== 'number' || typeof wind !== 'number' || typeof code !== 'number') throw new Error('بيانات ناقصة');
      const rain = at('precipitation_probability_max');
      const value: WeatherResult = {
        available: true, date, source: 'open-meteo',
        tempMax: Math.round(tempMax), tempMin: Math.round(tempMin), windSpeed: Math.round(wind), weatherCode: code,
        rainProbability: typeof rain === 'number' ? Math.round(rain) : null,
      };
      this.cache.set(key, { at: Date.now(), value });
      return value;
    } catch (e) {
      // لا نخزّن الفشل في الكاش لنعيد المحاولة لاحقاً، ولا نرمي الخطأ
      // fetch في Node يكتب "fetch failed" فقط، والسبب الحقيقي (ENOTFOUND وETIMEDOUT...) في e.cause
      const err = e as Error & { cause?: { code?: string; message?: string } };
      const why = err.cause ? ` — ${err.cause.code ?? ''} ${err.cause.message ?? ''}`.trimEnd() : '';
      this.log.warn(`Open-Meteo غير متاح (${err.name === 'TimeoutError' ? 'انتهت المهلة 5 ثوانٍ' : err.message}${why})`);
      return { available: false, reason: 'unavailable', date };
    }
  }
}
