import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BreathingTimer } from "./breathing-timer";

const TIPS = [
  "Change your surroundings: step outside or be around other people.",
  "Send a short message to your accountability partner, a friend or your STOP group.",
  "Urges rise and fall like a wave. You can ride this one out.",
];

describe("BreathingTimer", () => {
  const html = renderToStaticMarkup(<BreathingTimer />).replaceAll("&#x27;", "'");

  it("lists the three coping tips inside the card", () => {
    for (const tip of TIPS) expect(html).toContain(`<li>${tip}</li>`);
  });

  it("states the breathing pattern once", () => {
    expect(html).toContain("Breathe in for 4, hold for 4, out for 6. We'll guide you for one minute.");
    expect(html.match(/out for (6|six)/g)).toHaveLength(1);
  });

  it("keeps the tips out of the live region", () => {
    const live = html.match(/<p role="status"[^>]*>(.*?)<\/p>/);
    expect(live?.[1]).toBe("");
    expect(html.indexOf("<ul")).toBeLessThan(html.indexOf('role="status"'));
  });
});
