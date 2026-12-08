import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The Progress page must never shame a fall, hide behind warnings or compare members.
const root = path.resolve(__dirname, "../../..");
const files = [
  "src/components/streak/journey-card.tsx",
  "src/components/streak/current-streak-card.tsx",
  "src/components/streak/best-streak-card.tsx",
  "src/components/streak/streak-history.tsx",
  "src/components/streak/badge-grid.tsx",
  "src/components/streak/milestone-list.tsx",
  "src/app/(app)/streak/page.tsx",
  "src/lib/streak/journey.ts",
];

const forbidden: [string, RegExp][] = [
  ["red or destructive colour", /\b(?:bg|text|border|ring|fill|stroke)-(?:red|rose|destructive)\b|destructive/i],
  ["shaming wording", /\b(?:lost|lose|failed|failure|fail|reset|broke|broken|relapsed?)\b|streak ended/i],
  ["leaderboards or comparison", /leaderboard|\brank(?:ing|ed)?\b|other members|vs\.? others/i],
  ["warning icons", /AlertTriangle|TriangleAlert|OctagonAlert|AlertCircle|CircleAlert/],
  ["reset animation", /animate-|@keyframes/],
];

describe("Progress page design rules", () => {
  for (const file of files) {
    it.each(forbidden)(`${file} has no %s`, (_name, pattern) => {
      const source = readFileSync(path.join(root, file), "utf8");
      expect(source).not.toMatch(pattern);
    });
  }
});
