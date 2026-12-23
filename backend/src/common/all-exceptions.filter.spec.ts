// اختبار AllExceptionsFilter: تمرير أخطاء HTTP كما هي، وتحويل أخطاء Mongo إلى 503، وإخفاء تفاصيل الأخطاء غير المعروفة.
import { describe, expect, it, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter.js';

function run(err: unknown) {
  const json = vi.fn((_b: unknown) => undefined); const status = vi.fn((_c: number) => ({ json }));
  new AllExceptionsFilter().catch(err, { switchToHttp: () => ({ getResponse: () => ({ status }) }) } as never);
  return { code: status.mock.calls[0][0] as number, body: json.mock.calls[0][0] as { message: string } };
}
describe('AllExceptionsFilter', () => {
  it('passes HttpException through', () => expect(run(new BadRequestException('x')).code).toBe(400));
  it('maps Mongo errors to 503 (Arabic)', () => { const e = new Error('Operation buffering timed out'); e.name = 'MongooseError'; const r = run(e); expect(r.code).toBe(503); expect(r.body.message).toContain('MongoDB'); });
  it('hides internals on unknown errors', () => { const r = run(new Error('secret sql detail')); expect(r.code).toBe(500); expect(r.body.message).not.toContain('secret'); });
});
