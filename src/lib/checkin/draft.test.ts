import { describe, expect, it } from "vitest";
import { clearDrafts, loadDraft, saveDraft } from "./draft";
import type { CheckInFormValues } from "./schema";

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
    key: (index: number) => [...items.keys()][index] ?? null,
    get length() {
      return items.size;
    },
  };
}

const initial: CheckInFormValues = {
  clean: "",
  mood: "",
  urgeLevel: "0",
  triggers: [],
  triggerOptions: ["stress", "boredom"],
  triggerListEdited: false,
  heartIdols: [],
  note: "",
  shareWithPartner: true,
};

describe("check-in drafts", () => {
  it("restores what the member had entered", () => {
    const store = memoryStorage();
    saveDraft(
      "me:2026-12-04",
      { ...initial, clean: "yes", heartIdols: ["fear"], note: "halfway" },
      initial,
      store,
    );
    expect(loadDraft("me:2026-12-04", initial, store)).toMatchObject({
      clean: "yes",
      heartIdols: ["fear"],
      note: "halfway",
    });
    expect(loadDraft("me:2026-12-05", initial, store)).toBeNull();
  });

  it("only restores the fields the member changed, keeping newer saved answers", () => {
    const store = memoryStorage();
    const saved = { ...initial, clean: "yes", mood: "2" };
    saveDraft("a", { ...saved, note: "draft note" }, saved, store);
    const newer = { ...saved, mood: "5", triggers: ["stress"] };
    expect(loadDraft("a", newer, store)).toEqual({
      ...newer,
      note: "draft note",
    });
  });

  it("keeps the latest trigger list unless the member edited it in the draft", () => {
    const store = memoryStorage();
    const edited = {
      ...initial,
      triggerOptions: ["mine"],
      triggerListEdited: true,
    };
    saveDraft("a", { ...edited, note: "only the note" }, edited, store);
    expect(loadDraft("a", initial, store)).toEqual({
      ...initial,
      note: "only the note",
    });
    saveDraft("a", edited, initial, store);
    expect(loadDraft("a", initial, store)?.triggerOptions).toEqual(["mine"]);
  });

  it("ignores broken or mistyped drafts", () => {
    const store = memoryStorage();
    store.setItem("connection:checkin-draft:a", "{not json");
    expect(loadDraft("a", initial, store)).toBeNull();
    store.setItem(
      "connection:checkin-draft:a",
      JSON.stringify({ note: "old format" }),
    );
    expect(loadDraft("a", initial, store)).toBeNull();
    store.setItem(
      "connection:checkin-draft:a",
      JSON.stringify({
        base: initial,
        values: { note: 5, triggers: [1], clean: "no" },
      }),
    );
    expect(loadDraft("a", initial, store)).toEqual({ ...initial, clean: "no" });
  });

  it("clears other days' drafts, or all of them", () => {
    const store = memoryStorage();
    saveDraft("me:2026-12-03", initial, initial, store);
    saveDraft("me:2026-12-04", initial, initial, store);
    store.setItem("unrelated", "keep");
    clearDrafts("me:2026-12-04", store);
    expect(store.length).toBe(2);
    clearDrafts(undefined, store);
    expect(store.length).toBe(1);
    expect(store.getItem("unrelated")).toBe("keep");
  });
});
