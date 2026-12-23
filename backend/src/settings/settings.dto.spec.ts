// اختبارات UpdateSettingsDto: تنظيف وفحص اسم القاعة، وفحص إحداثيات القاعة.
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { HALL_NAME_MAX, UpdateSettingsDto } from './settings.dto.js';

async function check(body: Record<string, unknown>) {
  const dto = plainToInstance(UpdateSettingsDto, body);
  const errors = await validate(dto, { whitelist: true });
  return { dto, errors: errors.flatMap((e) => Object.values(e.constraints ?? {})) };
}

describe('UpdateSettingsDto.hallName', () => {
  it('يقصّ المسافات من الحواف ويوحّد المسافات الداخلية', async () => {
    const { dto, errors } = await check({ hallName: '   قاعة   الياسمين \t ' });
    expect(errors).toEqual([]);
    expect(dto.hallName).toBe('قاعة الياسمين');
  });

  it('يرفض الاسم الفارغ أو المسافات فقط', async () => {
    for (const hallName of ['', '    ', '\t\n ']) {
      const { errors } = await check({ hallName });
      expect(errors).toContain('اسم القاعة مطلوب');
    }
  });

  it('يرفض ما يتجاوز الحد الأقصى ويقبل الحد نفسه', async () => {
    expect((await check({ hallName: 'أ'.repeat(HALL_NAME_MAX) })).errors).toEqual([]);
    expect((await check({ hallName: 'أ'.repeat(HALL_NAME_MAX + 1) })).errors.length).toBeGreaterThan(0);
  });

  it('يرفض القيم غير النصية', async () => {
    expect((await check({ hallName: 123 })).errors.length).toBeGreaterThan(0);
  });

  it('يرفض null (عمود غير قابل لـ null) بدل أن يصل لقاعدة البيانات', async () => {
    expect((await check({ hallName: null })).errors.length).toBeGreaterThan(0);
    expect((await check({ basePrice: null })).errors.length).toBeGreaterThan(0);
    expect((await check({ depositAmount: null })).errors.length).toBeGreaterThan(0);
  });

  it('الحقل اختياري: تحديث باقي الإعدادات بدونه ينجح', async () => {
    const { dto, errors } = await check({ basePrice: 3000 });
    expect(errors).toEqual([]);
    expect(dto.hallName).toBeUndefined();
  });

  it('يقبل الإنجليزية والعربية معاً', async () => {
    const { dto, errors } = await check({ hallName: ' Al-Andalus Hall قاعة ' });
    expect(errors).toEqual([]);
    expect(dto.hallName).toBe('Al-Andalus Hall قاعة');
  });
});

describe('UpdateSettingsDto: إحداثيات القاعة', () => {
  const check = async (o: object) => (await validate(plainToInstance(UpdateSettingsDto, o))).flatMap((e) => Object.values(e.constraints ?? {}));
  it('تقبل إحداثيات صحيحة وnull للمسح', async () => {
    expect(await check({ latitude: 31.53, longitude: 35.1 })).toEqual([]);
    expect(await check({ latitude: null, longitude: null })).toEqual([]);
  });
  it('ترفض خارج النطاق أو غير الرقمية', async () => {
    expect(await check({ latitude: 91 })).toContain('خط العرض بين -90 و90');
    expect(await check({ longitude: -181 })).toContain('خط الطول بين -180 و180');
    expect(await check({ latitude: 'abc' })).toContain('خط العرض غير صالح');
  });
});
