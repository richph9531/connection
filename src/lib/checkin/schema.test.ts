import { describe, expect, it } from "vitest";
import { parseCheckInForm } from "./schema";
import { heartIdolLabel } from "./options";

function form(fields: Record<string, string | string[]>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    for (const item of Array.isArray(value) ? value : [value]) data.append(key, item);
  }
  return data;
}

const valid = {
  clean: "yes",
  mood: "4",
  urgeLevel: "3",
  triggers: ["stress", "boredom"],
  heartIdols: ["fear", "self_reward"],
  triggerList: JSON.stringify(["stress", "boredom", "conflict"]),
  note: "  a good day  ",
  shareWithPartner: "on",
};

describe("parseCheckInForm", () => {
  it("parses a complete check-in", () => {
    const { result } = parseCheckInForm(form(valid));
    expect(result.success && result.data).toEqual({
      clean: true,
      mood: 4,
      urgeLevel: 3,
      triggers: ["stress", "boredom"],
      triggerOptions: ["stress", "boredom", "conflict"],
      triggerListEdited: false,
      heartIdols: ["fear", "self_reward"],
      note: "a good day",
      shareWithPartner: true,
    });
  });

  it("treats a missing share box as not shared and an empty note as no note", () => {
    const { clean, mood, urgeLevel } = valid;
    const { result } = parseCheckInForm(form({ clean, mood, urgeLevel, note: "   ", triggers: [] }));
    expect(result.success && result.data).toMatchObject({ clean: true, note: null, triggers: [], shareWithPartner: false });
  });

  it("asks gently for missing answers", () => {
    expect(parseCheckInForm(form({ ...valid, clean: "" })).result.error?.issues[0].message).toBe(
      "Please choose whether you stayed clean today.",
    );
    expect(parseCheckInForm(form({ ...valid, mood: "" })).result.error?.issues[0].message).toBe("Please choose a mood.");
    expect(parseCheckInForm(form({ ...valid, urgeLevel: "" })).result.success).toBe(false);
  });

  it("rejects out-of-range values and unknown triggers", () => {
    expect(parseCheckInForm(form({ ...valid, mood: "6" })).result.success).toBe(false);
    expect(parseCheckInForm(form({ ...valid, mood: "2.5" })).result.success).toBe(false);
    expect(parseCheckInForm(form({ ...valid, urgeLevel: "11" })).result.success).toBe(false);
    expect(parseCheckInForm(form({ ...valid, urgeLevel: "-1" })).result.success).toBe(false);
    expect(parseCheckInForm(form({ ...valid, note: "x".repeat(5001) })).result.success).toBe(false);
  });

  it("only accepts triggers from the member's own list", () => {
    expect(parseCheckInForm(form({ ...valid, triggers: ["gambling"] })).result.error?.issues[0].message).toBe(
      "Please choose triggers from your list.",
    );
    const custom = parseCheckInForm(form({ ...valid, triggers: ["Social media"], triggerList: '["stress", " Social media "]' }));
    expect(custom.result.success && custom.result.data).toMatchObject({
      triggers: ["Social media"],
      triggerOptions: ["stress", "Social media"],
    });
  });

  it("accepts only the fixed heart idols", () => {
    expect(parseCheckInForm(form({ ...valid, heartIdols: ["greed"] })).result.success).toBe(false);
    const { result } = parseCheckInForm(form({ ...valid, heartIdols: ["anger", "anger"] }));
    expect(result.success && result.data.heartIdols).toEqual(["anger"]);
  });

  it("keeps retired heart idols that a check-in already recorded", () => {
    const { result } = parseCheckInForm(form({ ...valid, heartIdols: ["status"] }));
    expect(result.success && result.data.heartIdols).toEqual(["status"]);
    expect(heartIdolLabel("power")).toBe("Power/Control");
    expect(heartIdolLabel("control")).toBe("Control");
  });

  it("keeps whether the trigger list was edited, so a retry still saves it", () => {
    expect(parseCheckInForm(form({ ...valid, triggerListEdited: "yes" })).values.triggerListEdited).toBe(true);
    expect(parseCheckInForm(form(valid)).values.triggerListEdited).toBe(false);
  });

  it("limits the trigger list and keeps the defaults when no list is sent", () => {
    const long = JSON.stringify(Array.from({ length: 31 }, (_, i) => `Trigger ${i}`));
    expect(parseCheckInForm(form({ ...valid, triggers: [], triggerList: long })).result.success).toBe(false);
    expect(parseCheckInForm(form({ ...valid, triggers: [], triggerList: "{not json" })).values.triggerOptions).toContain("stress");
    const withoutList = form(valid);
    withoutList.delete("triggerList");
    expect(parseCheckInForm(withoutList).values.triggerOptions).toContain("late_night_phone");
    expect(parseCheckInForm(form({ ...valid, triggers: [], triggerList: '["' + "x".repeat(41) + '"]' })).result.success).toBe(false);
  });

  it("removes duplicate triggers and keeps raw values for re-display", () => {
    const { values, result } = parseCheckInForm(form({ ...valid, triggers: ["stress", "stress"] }));
    expect(result.success && result.data.triggers).toEqual(["stress"]);
    expect(values.note).toBe("  a good day  ");
  });
});
