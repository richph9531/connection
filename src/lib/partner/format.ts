import { MOODS } from "@/lib/checkin/options";

export function moodFor(mood: number) {
  return MOODS.find((m) => m.value === mood) ?? MOODS[3];
}

/** "late_night_phone" or "late-night phone" -> "Late-night phone". */
export function formatTrigger(trigger: string): string {
  const text = trigger.trim().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Formats a YYYY-MM-DD date as e.g. "Mon 23 Nov" without shifting it by time zone. */
export function formatCheckInDate(date: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" })
      .formatToParts(new Date(`${date}T00:00:00Z`))
      .map((part) => [part.type, part.value]),
  );
  return `${parts.weekday} ${parts.day} ${parts.month}`;
}

export function cleanLabel(clean: boolean): string {
  return clean ? "Clean day" : "Tough day";
}
