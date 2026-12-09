import { describe, expect, it } from "vitest";
import { DEFAULT_TRIGGER_LIST, moodFor, sameTrigger, triggerLabel, triggerOptionsFor, uniqueTriggers } from "./options";
import { pageFromParam, rowToFormValues } from "./rows";

describe("rowToFormValues", () => {
  it("maps a saved check-in back to form values", () => {
    expect(
      rowToFormValues(
        { clean: false, mood: 2, urge_level: 7, triggers: ["conflict"], heart_idols: ["fear"], note: null, share_with_partner: false },
        ["conflict", "Social media"],
      ),
    ).toEqual({
      clean: "no",
      mood: "2",
      urgeLevel: "7",
      triggers: ["conflict"],
      triggerOptions: ["conflict", "Social media"],
      triggerListEdited: false,
      heartIdols: ["fear"],
      note: "",
      shareWithPartner: false,
    });
  });
});

describe("pageFromParam", () => {
  it("falls back to the first page for anything invalid", () => {
    expect(pageFromParam("3")).toBe(3);
    expect(pageFromParam(["2", "5"])).toBe(2);
    expect(pageFromParam(undefined)).toBe(1);
    expect(pageFromParam("0")).toBe(1);
    expect(pageFromParam("abc")).toBe(1);
    expect(pageFromParam("1.5")).toBe(1);
  });
});

describe("options", () => {
  it("labels moods and triggers", () => {
    expect(moodFor(6)?.label).toBe("Great");
    expect(moodFor(9)).toBeUndefined();
    expect(triggerLabel("late_night_phone")).toBe("Late-night phone");
  });
});

describe("member trigger lists", () => {
  it("starts from the default list until the member saves their own", () => {
    expect(triggerOptionsFor(null)).toEqual(DEFAULT_TRIGGER_LIST);
    expect(triggerOptionsFor(["stress", "Social media"])).toEqual(["stress", "Social media"]);
  });

  it("keeps triggers already chosen today on the list", () => {
    expect(triggerOptionsFor(["stress"], ["stress", "conflict"])).toEqual(["stress", "conflict"]);
  });

  it("treats triggers with the same label as the same, ignoring capitals", () => {
    expect(sameTrigger("late_night_phone", "late-night PHONE")).toBe(true);
    expect(sameTrigger("Stress", "stress")).toBe(true);
    expect(uniqueTriggers(["stress", "Stress", "Gym"])).toEqual(["stress", "Gym"]);
  });
});
