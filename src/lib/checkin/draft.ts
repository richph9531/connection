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

/** Saves the member's answers together with the values they started from, so only their changes are restored. */
export function saveDraft(
  key: string,
  values: CheckInFormValues,
  base: CheckInFormValues,
  store = storage(),
) {
  try {
    store?.setItem(PREFIX + key, JSON.stringify({ base, values }));
  } catch {
    // Storage full or blocked: the form still works, just without a draft.
  }
}

/** Returns the fields the member changed in the draft applied over the latest values, or null when there is none. */
export function loadDraft(
  key: string,
  initial: CheckInFormValues,
  store = storage(),
): CheckInFormValues | null {
  const raw = store?.getItem(PREFIX + key);
  if (!raw) return null;
  try {
    const draft: unknown = JSON.parse(raw);
    if (!isRecord(draft) || !isRecord(draft.values) || !isRecord(draft.base))
      return null;
    const merged = {
      ...initial,
      ...changes(draft.values, draft.base, initial),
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function changes(
  values: Record<string, unknown>,
  base: Record<string, unknown>,
  initial: CheckInFormValues,
): Partial<CheckInFormValues> {
  const result: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(initial)) {
    const candidate = values[name];
    const valid = Array.isArray(value)
      ? Array.isArray(candidate) &&
        candidate.every((v) => typeof v === "string")
      : typeof candidate === typeof value;
    if (valid && JSON.stringify(candidate) !== JSON.stringify(base[name]))
      result[name] = candidate;
  }
  return result as Partial<CheckInFormValues>;
}
