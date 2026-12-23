// اختبارات خدمة العطل الرسمية
// بتفحص جلب العطل من الخدمة الخارجية وحفظها مؤقتاً
// وبتتأكد من استخدام الحساب المحلي إذا فشل الاتصال وحساب العطل الهجرية
import { afterEach, describe, expect, it, vi } from 'vitest';
import { computedHolidays, HolidaysService } from './holidays.service.js';

const cfg = (extra: Record<string, string> = {}) => ({ get: (k: string) => ({ HOLIDAYS_COUNTRY: 'PS', ...extra })[k] }) as never;
afterEach(() => { vi.unstubAllGlobals(); });

describe('HolidaysService (parsing/caching against a stubbed API response)', () => {
  it('maps Nager.Date payload and caches per country-year', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve([{ date: '2027-01-01', localName: 'رأس السنة', name: "New Year's Day" }]) });
    vi.stubGlobal('fetch', fetchMock);
    const svc = new HolidaysService(cfg());
    const a = await svc.forYear(2027);
    const b = await svc.forYear(2027);
    expect(a).toEqual({ available: true, source: 'nager', holidays: [{ date: '2027-01-01', name: 'رأس السنة', nameEn: "New Year's Day" }] });
    expect(b.holidays).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('https://date.nager.at/api/v3/PublicHolidays/2027/PS');
  });
  it('falls back to the computed calendar on HTTP 404 (country unsupported)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    const r = await new HolidaysService(cfg()).forYear(2031);
    expect(r.source).toBe('computed');
    expect(r.holidays.length).toBeGreaterThan(8);
  });
  it('falls back to the computed calendar on network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    expect((await new HolidaysService(cfg()).forYear(2032)).source).toBe('computed');
  });
  it('HOLIDAYS_PROVIDER=computed never calls the network', async () => {
    const f = vi.fn(); vi.stubGlobal('fetch', f);
    const r = await new HolidaysService(cfg({ HOLIDAYS_PROVIDER: 'computed' })).forYear(2027);
    expect(r.source).toBe('computed'); expect(f).not.toHaveBeenCalled();
  });
});

describe('computedHolidays', () => {
  const dates = (y: number, name: string) => computedHolidays(y).filter((h) => h.nameEn?.startsWith(name)).map((h) => h.date);
  it('Eid al-Fitr 2025 starts 30/31 March; Eid al-Adha 2025 starts 6 June (±1 day: umalqura)', () => {
    const fitr = dates(2025, 'Eid al-Fitr'); const adha = dates(2025, 'Eid al-Adha');
    expect(fitr).toHaveLength(3); expect(adha).toHaveLength(4);
    expect(['2025-03-30', '2025-03-31']).toContain(fitr[0]);
    expect(['2025-06-06', '2025-06-07']).toContain(adha[0]);
  });
  it('includes the fixed Gregorian holidays and sorted unique-per-name output', () => {
    const all = computedHolidays(2027); const ds = all.map((h) => h.date);
    expect(ds).toContain('2027-01-01'); expect(ds).toContain('2027-12-25'); expect(ds).toEqual([...ds].sort());
  });
});
