import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: { table: string; op: string; arg?: unknown; filters: unknown[] }[] = [];
let result: { error: { code?: string } | null } = { error: null };
let user: { id: string } | null = { id: "user-1" };

function builder(table: string) {
  const rec = { table, op: "", arg: undefined as unknown, filters: [] as unknown[] };
  calls.push(rec);
  const chain: Record<string, unknown> = {
    insert: (arg: unknown) => ((rec.op = "insert"), (rec.arg = arg), Promise.resolve(result)),
    delete: () => ((rec.op = "delete"), chain),
    eq: (...a: unknown[]) => (rec.filters.push(a), chain),
    match: (arg: unknown) => (rec.filters.push(arg), Promise.resolve(result)),
    then: (res: (v: unknown) => unknown) => Promise.resolve(result).then(res),
  };
  return chain;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user } }) },
    from: builder,
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

import { createComment, createPost, deleteComment, deletePost, reportContent, setReaction } from "./actions";

const id = "6f9619ff-8b86-4011-b42d-00c04fc964ff";
const generic = "Something went wrong. Please try again.";

function form(fields: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}

beforeEach(() => {
  calls.length = 0;
  result = { error: null };
  user = { id: "user-1" };
});

describe("feed actions", () => {
  it("createPost rejects empty bodies without touching the database", async () => {
    const out = await createPost({}, form({ body: "   " }));
    expect(out.message).toBeTruthy();
    expect(calls).toHaveLength(0);
  });

  it("createPost inserts as the signed-in user and redirects to the feed", async () => {
    await expect(createPost({}, form({ body: " Day 3 " }))).rejects.toThrow("REDIRECT:/feed");
    expect(calls[0]).toMatchObject({ table: "posts", op: "insert", arg: { author_id: "user-1", body: "Day 3" } });
  });

  it("createPost reports a friendly error when the insert fails", async () => {
    result = { error: { code: "XX" } };
    expect(await createPost({}, form({ body: "hi" }))).toEqual({ message: generic });
  });

  it("sends signed-out visitors to login", async () => {
    user = null;
    await expect(createPost({}, form({ body: "hi" }))).rejects.toThrow("REDIRECT:/login");
  });

  it("deletePost only deletes the caller's own post and validates the id", async () => {
    expect(await deletePost("nope")).toEqual({ message: generic });
    expect(calls).toHaveLength(0);
    expect((await deletePost(id)).ok).toBe(true);
    expect(calls[0].filters).toEqual([["id", id], ["author_id", "user-1"]]);
  });

  it("createComment explains closed replies (RLS code 42501)", async () => {
    result = { error: { code: "42501" } };
    expect(await createComment({}, form({ postId: id, body: "hi" }))).toEqual({
      message: "Replies are closed on this post.",
    });
  });

  it("createComment validates the post id and body", async () => {
    expect(await createComment({}, form({ postId: "x", body: "hi" }))).toEqual({ message: generic });
    expect((await createComment({}, form({ postId: id, body: " " }))).message).toBeTruthy();
    expect((await createComment({}, form({ postId: id, body: "hi" }))).ok).toBe(true);
  });

  it("deleteComment scopes to the author", async () => {
    expect((await deleteComment(id)).ok).toBe(true);
    expect(calls[0].filters).toContainEqual(["author_id", "user-1"]);
  });

  it("setReaction inserts or removes, and treats a duplicate as success", async () => {
    expect((await setReaction(id, "bogus", true)).message).toBe(generic);
    expect((await setReaction(id, "strength", true)).ok).toBe(true);
    expect(calls[0].op).toBe("insert");
    result = { error: { code: "23505" } };
    expect((await setReaction(id, "strength", true)).ok).toBe(true);
    result = { error: { code: "XX" } };
    expect((await setReaction(id, "strength", true)).message).toBe(generic);
  });

  it("reportContent targets a post or a comment", async () => {
    expect((await reportContent({}, form({ target: "post", targetId: id, reason: "Unkind" }))).ok).toBe(true);
    expect(calls[0].arg).toMatchObject({ reporter_id: "user-1", post_id: id });
    expect((await reportContent({}, form({ target: "comment", targetId: id, reason: "Unkind" }))).ok).toBe(true);
    expect(calls[1].arg).toMatchObject({ comment_id: id });
    expect((await reportContent({}, form({ target: "post", targetId: "x" }))).ok).toBeUndefined();
  });
});
