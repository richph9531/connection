import { describe, expect, it } from "vitest";
import { addDays, daysBetween, toPartnerRecovery } from "./streak";

describe("daysBetween", () => {
  it("counts whole calendar days, including across month and DST boundaries", () => {
    expect(daysBetween("2026-03-01", "2026-03-01")).toBe(0);
    expect(daysBetween("2026-02-28", "2026-03-01")).toBe(1);
    expect(daysBetween("2026-03-25", "2026-04-05")).toBe(11);
  });

  it("never goes negative", () => {
    expect(daysBetween("2026-03-05", "2026-03-01")).toBe(0);
  });
});

describe("addDays", () => {
  it("shifts dates forwards and backwards", () => {
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-11-24", -29)).toBe("2026-10-26");
  });
});

describe("toPartnerRecovery", () => {
  it("maps the numbers from partner_recovery()", () => {
    expect(toPartnerRecovery([{ journey_days: 30, current_streak: 10, best_streak: 19 }])).toEqual({
      journey: 30,
      current: 10,
      best: 19,
    });
  });

  it("returns null when there is no row", () => {
    expect(toPartnerRecovery([])).toBeNull();
    expect(toPartnerRecovery(null)).toBeNull();
  });
});
