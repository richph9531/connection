import type { CheckInFormValues } from "./schema";

/** Unsaved check-in answers live in sessionStorage: they survive navigation and refresh, and go when the tab closes. */
const PREFIX = "connection:checkin-draft:";

type DraftStorage = Pick<
  Storage,
  "getItem" | "setItem" | "removeItem" | "key" | "length"
>;

function storage(): DraftStorage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function saveDraft(
  key: string,
  values: CheckInFormValues,
  store = storage(),
) {
  try {
    store?.setItem(PREFIX + key, JSON.stringify(values));
  } catch {
    // Storage full or blocked: the form still works, just without a draft.
  }
}

/** Returns the saved draft merged over the server values, or null when there is none. */
export function loadDraft(
  key: string,
  initial: CheckInFormValues,
  store = storage(),
): CheckInFormValues | null {
  const raw = store?.getItem(PREFIX + key);
  if (!raw) return null;
  try {
    const draft: unknown = JSON.parse(raw);
    if (!draft || typeof draft !== "object") return null;
    const merged = {
      ...initial,
      ...pick(draft as Record<string, unknown>, initial),
    };
    return merged.triggerListEdited
      ? merged
      : { ...merged, triggerOptions: initial.triggerOptions };
  } catch {
    return null;
  }
}

/** Removes drafts other than `keep` (older days, other accounts), or all drafts when `keep` is omitted. */
export function clearDrafts(keep?: string, store = storage()) {
  if (!store) return;
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (key?.startsWith(PREFIX) && key !== PREFIX + keep) keys.push(key);
  }
  keys.forEach((key) => store.removeItem(key));
}

function pick(
  draft: Record<string, unknown>,
  initial: CheckInFormValues,
): Partial<CheckInFormValues> {
  const result: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(initial)) {
    const candidate = draft[name];
    if (
      Array.isArray(value)
        ? Array.isArray(candidate) &&
          candidate.every((v) => typeof v === "string")
        : typeof candidate === typeof value
    ) {
      result[name] = candidate;
    }
  }
  return result as Partial<CheckInFormValues>;
}
