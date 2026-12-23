// اختبار حساب مبالغ الحجز (المدفوع والمتبقي وحالة الدفع) بما فيها الكسور العشرية.
import { describe, it, expect } from 'vitest';
import { serialize } from './bookings.service.js';

const base = (total: number, payments: number[]) => ({
  id: 1, status: 'CONFIRMED', eventDate: new Date('2099-01-01T00:00:00Z'), customerId: 1, eventTypeId: 1, payMethod: 'CASH', notes: null,
  basePrice: total, extraFees: 0, discount: 0, totalPrice: total, depositDue: 500, createdAt: new Date(),
  customer: { fullName: 'x', phone: '1' }, eventType: { name: 'زفاف' },
  payments: payments.map((a, i) => ({ id: i, amount: a, method: 'CASH', paidAt: new Date() })),
}) as never;

describe('financial calculation (serialize)', () => {
  it('unpaid', () => { const b = serialize(base(2500, [])); expect([b.deposit, b.remaining, b.paymentStatus]).toEqual([0, 2500, 'UNPAID']); });
  it('partial = deposit only', () => { const b = serialize(base(2500, [500])); expect([b.deposit, b.remaining, b.paymentStatus]).toEqual([500, 2000, 'PARTIAL']); });
  it('paid after completing remaining', () => { const b = serialize(base(2500, [500, 2000])); expect([b.deposit, b.remaining, b.paymentStatus]).toEqual([2500, 0, 'PAID']); });
  it('handles cents without float drift', () => { expect(serialize(base(100.3, [0.1, 0.2])).remaining).toBe(100); });
  it('paid amount is rounded to cents (0.1 + 0.2 = 0.3)', () => { expect(serialize(base(100.3, [0.1, 0.2])).deposit).toBe(0.3); });
});
