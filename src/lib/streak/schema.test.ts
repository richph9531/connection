import { describe, expect, it } from "vitest";
import { todayIn } from "@/lib/dates";
import { addDays } from "./streak";
import {
  FALL_BEFORE_START_MESSAGE,
  FUTURE_DATE_MESSAGE,
  recoveryDatesSchema,
} from "./schema";

const today = todayIn("UTC");
const parse = (journeyStart: string, lastFall: string, timezone = "UTC") =>
  recoveryDatesSchema.safeParse({ journeyStart, lastFall, timezone });

describe("recoveryDatesSchema", () => {
  it("accepts a journey start today with no last fall", () => {
    const result = parse(today, "");
    expect(result.success && result.data).toMatchObject({ journeyStart: today, lastFall: null });
  });

  it("accepts a last fall between the start and today", () => {
    expect(parse(addDays(today, -10), addDays(today, -3)).success).toBe(true);
    expect(parse(addDays(today, -10), addDays(today, -10)).success).toBe(true);
    expect(parse(addDays(today, -10), today).success).toBe(true);
  });

  it("rejects a future journey start", () => {
    const result = parse(addDays(today, 2), "");
    expect(result.success).toBe(false);
    expect(!result.success && result.error.issues[0]).toMatchObject({ message: FUTURE_DATE_MESSAGE, path: ["journeyStart"] });
  });

  it("rejects a future last fall", () => {
    const result = parse(addDays(today, -5), addDays(today, 1));
    expect(!result.success && result.error.issues[0]).toMatchObject({ message: FUTURE_DATE_MESSAGE, path: ["lastFall"] });
  });

  it("rejects a last fall before the journey start", () => {
    const result = parse(addDays(today, -5), addDays(today, -6));
    expect(!result.success && result.error.issues[0]).toMatchObject({
      message: FALL_BEFORE_START_MESSAGE,
      path: ["lastFall"],
    });
  });

  it("rejects badly formatted dates", () => {
    expect(parse("not a date", "").success).toBe(false);
    expect(parse("2026-02-30", "").success).toBe(false);
    expect(parse(addDays(today, -5), "yesterday").success).toBe(false);
  });

  it("uses the member's time zone for today", () => {
    const zone = "Pacific/Kiritimati";
    expect(parse(todayIn(zone), "", zone).success).toBe(true);
    // Kiritimati (UTC+14) is always at least a day ahead of Pago Pago (UTC-11).
    expect(parse(todayIn(zone), "", "Pacific/Pago_Pago").success).toBe(false);
  });

  it("rejects an unknown time zone", () => {
    expect(parse(today, "", "Mars/Olympus").success).toBe(false);
  });
});
