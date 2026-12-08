import { z } from "zod";
import { isValidTimeZone, todayIn } from "@/lib/dates";
import { isDate } from "./streak";

export const FUTURE_DATE_MESSAGE = "The date can't be in the future.";
export const FALL_BEFORE_START_MESSAGE = "Your last fall can't be before your journey start.";
export const START_AFTER_FALL_MESSAGE = "Your journey start is after your last fall. Please update both dates.";
const BAD_DATE_MESSAGE = "Please choose a date.";

const timezoneSchema = z.string().trim().min(1).max(64).refine(isValidTimeZone, "Please choose a time zone.");

/** The journey start (required) and last fall (optional, blank means none), checked in the member's time zone. */
export const recoveryDatesSchema = z
  .object({
    journeyStart: z.string().refine(isDate, BAD_DATE_MESSAGE),
    lastFall: z
      .string()
      .trim()
      .transform((value) => (value === "" ? null : value))
      .pipe(z.string().refine(isDate, BAD_DATE_MESSAGE).nullable()),
    timezone: timezoneSchema,
  })
  .superRefine((data, ctx) => {
    if (!isValidTimeZone(data.timezone)) return;
    const today = todayIn(data.timezone);
    if (data.journeyStart > today) {
      ctx.addIssue({ code: "custom", message: FUTURE_DATE_MESSAGE, path: ["journeyStart"] });
    }
    if (data.lastFall && data.lastFall > today) {
      ctx.addIssue({ code: "custom", message: FUTURE_DATE_MESSAGE, path: ["lastFall"] });
    } else if (data.lastFall && data.lastFall < data.journeyStart) {
      ctx.addIssue({ code: "custom", message: FALL_BEFORE_START_MESSAGE, path: ["lastFall"] });
    }
  });

export type RecoveryDates = z.infer<typeof recoveryDatesSchema>;
