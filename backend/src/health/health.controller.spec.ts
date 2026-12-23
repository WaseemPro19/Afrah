// اختبار HealthController: حالة MongoDB (شغّال أو متوقف).
import { describe, it, expect } from "vitest";
import { HealthController } from "./health.controller.js";

describe("HealthController", () => {
  it("reports mongo up when connected", () => {
    expect(new HealthController({ readyState: 1 } as never).check()).toEqual({
      status: "ok",
      mongo: "up",
    });
  });
  it("reports mongo down when disconnected", () => {
    expect(new HealthController({ readyState: 0 } as never).check().mongo).toBe(
      "down",
    );
  });
});
