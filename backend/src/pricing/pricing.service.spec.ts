// اختبار حساب السعر والعربون في PricingService.
import { describe, it, expect } from "vitest";
import { PricingService } from "./pricing.service.js";

const svc = new PricingService({} as never, {} as never);

describe("PricingService.compute", () => {
  it("base + fees - discount", () => {
    expect(svc.compute(2500, 300, 100, 500)).toEqual({
      basePrice: 2500,
      extraFees: 300,
      discount: 100,
      totalPrice: 2700,
      depositDue: 500,
    });
  });
  it("deposit never exceeds total", () => {
    expect(svc.compute(300, 0, 0, 500).depositDue).toBe(300);
  });
  it("rejects negative total", () => {
    expect(() => svc.compute(100, 0, 200, 50)).toThrow();
  });
});
