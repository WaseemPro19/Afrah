// اختبارات WeatherService بخادم محلي يحاكي Open-Meteo: الاستجابة والكاش وحدود التواريخ وحالات الفشل.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { WeatherService } from './weather.service.js';

// تكامل حقيقي عبر HTTP: خادم محلي يحاكي استجابة Open-Meteo (الشبكة الخارجية غير متاحة في بيئة الاختبار)
let server: Server; let url = ''; const seen: URLSearchParams[] = [];
let mode: 'ok' | 'norain' | 'http500' | 'badjson' | 'missing' = 'ok';
beforeAll(async () => {
  server = createServer((req, res) => {
    seen.push(new URL(req.url ?? '', 'http://x').searchParams);
    if (mode === 'http500') { res.writeHead(500).end('boom'); return; }
    if (mode === 'badjson') { res.writeHead(200, { 'content-type': 'application/json' }).end('<html>'); return; }
    const daily = mode === 'missing'
      ? { weather_code: [3], temperature_2m_max: [], temperature_2m_min: [10], wind_speed_10m_max: [5] }
      : { weather_code: [61], temperature_2m_max: [24.6], temperature_2m_min: [13.2], precipitation_probability_max: [mode === 'norain' ? null : 70.4], wind_speed_10m_max: [18.5] };
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ daily }));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/forecast`;
});
afterAll(() => { server.close(); });
beforeEach(() => { seen.length = 0; mode = 'ok'; });

const NOW = new Date('2027-03-10T09:00:00Z');
const cfg = (u = url) => ({ get: (k: string) => (k === 'OPEN_METEO_URL' ? u : undefined) }) as never;
const settings = (lat: number | null = 31.53, lng: number | null = 35.1) => ({ get: () => Promise.resolve({ latitude: lat, longitude: lng }) }) as never;

describe('WeatherService (Open-Meteo)', () => {
  it('يرسل إحداثيات القاعة والتاريخ ويحوّل الاستجابة', async () => {
    const r = await new WeatherService(cfg(), settings()).forDate('2027-03-15', NOW);
    expect(r).toEqual({ available: true, date: '2027-03-15', source: 'open-meteo', tempMax: 25, tempMin: 13, windSpeed: 19, weatherCode: 61, rainProbability: 70 });
    const q = seen[0];
    expect(q.get('latitude')).toBe('31.53'); expect(q.get('longitude')).toBe('35.1');
    expect(q.get('start_date')).toBe('2027-03-15'); expect(q.get('end_date')).toBe('2027-03-15');
    expect(q.get('daily')).toContain('precipitation_probability_max'); expect(q.get('daily')).toContain('wind_speed_10m_max');
    expect(q.get('timezone')).toBe('auto'); expect(q.get('wind_speed_unit')).toBe('kmh');
  });
  it.each(['', '   ', undefined])('OPEN_METEO_URL فارغ (%j) يعني الرابط الرسمي لا رابطاً مكسوراً (انحدار: .env.example فيه OPEN_METEO_URL=)', async (v) => {
    const calls: string[] = [];
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(((u: string) => { calls.push(String(u)); return Promise.resolve(new Response(JSON.stringify({ daily: { weather_code: [3], temperature_2m_max: [12.6], temperature_2m_min: [5.8], wind_speed_10m_max: [13.9], precipitation_probability_max: [0] } }))); }) as never);
    try {
      const r = await new WeatherService({ get: () => v } as never, settings()).forDate('2027-03-18', NOW);
      expect(calls[0].startsWith('https://api.open-meteo.com/v1/forecast?')).toBe(true);
      expect(r.available).toBe(true); expect(r.tempMax).toBe(13);
    } finally { spy.mockRestore(); }
  });
  it('يخزّن النجاح في الكاش', async () => {
    const svc = new WeatherService(cfg(), settings());
    await svc.forDate('2027-03-16', NOW); await svc.forDate('2027-03-16', NOW);
    expect(seen).toHaveLength(1);
  });
  it('احتمال الأمطار غير المتوفر يبقى null دون اختلاق قيمة', async () => {
    mode = 'norain';
    const r = await new WeatherService(cfg(), settings()).forDate('2027-03-17', NOW);
    expect(r.available).toBe(true); expect(r.rainProbability).toBeNull();
  });
  it('بلا إحداثيات: noLocation ولا اتصال خارجي', async () => {
    const r = await new WeatherService(cfg(), settings(null, null)).forDate('2027-03-15', NOW);
    expect(r).toEqual({ available: false, reason: 'noLocation', date: '2027-03-15' }); expect(seen).toHaveLength(0);
  });
  it('حدود نافذة التوقعات: اليوم+15 مسموح، اليوم+16 tooFar، قبل أمس past (بلا اتصال)', async () => {
    const svc = new WeatherService(cfg(), settings());
    expect((await svc.forDate('2027-03-25', NOW)).available).toBe(true);
    expect((await svc.forDate('2027-03-26', NOW)).reason).toBe('tooFar');
    expect((await svc.forDate('2027-03-08', NOW)).reason).toBe('past');
    expect(seen).toHaveLength(1);
  });
  it.each(['http500', 'badjson', 'missing'] as const)('فشل المصدر (%s) ⇒ unavailable دون رمي ودون بيانات وهمية', async (m) => {
    mode = m;
    const r = await new WeatherService(cfg(), settings()).forDate('2027-03-18', NOW);
    expect(r).toEqual({ available: false, reason: 'unavailable', date: '2027-03-18' });
  });
  it('الخادم غير قابل للوصول ⇒ unavailable، والفشل لا يُخزَّن في الكاش', async () => {
    const svc = new WeatherService(cfg('http://127.0.0.1:1/v1/forecast'), settings());
    expect((await svc.forDate('2027-03-19', NOW)).reason).toBe('unavailable');
    expect(((svc as unknown as { cache: Map<string, unknown> }).cache).size).toBe(0);
  });
  it('تعذّر قراءة الإعدادات لا يرمي', async () => {
    const bad = { get: () => Promise.reject(new Error('db down')) } as never;
    expect((await new WeatherService(cfg(), bad).forDate('2027-03-15', NOW)).reason).toBe('unavailable');
  });
});
