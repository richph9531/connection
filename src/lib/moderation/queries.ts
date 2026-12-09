import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { groupReports, type ReportGroup } from "./reports";
import type { InviteRow } from "./invites";
import type { MemberRole } from "./roles";

type Client = SupabaseClient<Database>;

export type ReportItem = ReportGroup & {
  body: string | null;
  authorName: string;
  removedAt: string | null;
  /** The author deleted the content after it was reported. */
  deleted: boolean;
};

export type HistoryItem = ReportItem & { outcome: "accepted" | "rejected" };

export type RemovedItem = {
  kind: "post" | "comment";
  id: string;
  body: string;
  authorName: string;
  removedAt: string;
};

export type InviteItem = InviteRow & { createdByName: string | null; usedByName: string | null };

export type MemberItem = { id: string; displayName: string; role: MemberRole };

const FORMER_MEMBER = "A former member";

/** Display names only: never real names or emails. */
async function displayNames(supabase: Client, ids: (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (!unique.length) return new Map();
  const { data } = await supabase.from("member_directory").select("id, display_name").in("id", unique);
  return new Map((data ?? []).flatMap((row) => (row.id && row.display_name ? [[row.id, row.display_name]] : [])));
}

type ReportStatus = "open" | "resolved" | "dismissed";

async function attachContent(supabase: Client, groups: ReportGroup[]): Promise<ReportItem[]> {
  const postIds = groups.filter((group) => group.kind === "post").map((group) => group.id);
  const commentIds = groups.filter((group) => group.kind === "comment").map((group) => group.id);

  const [posts, comments] = await Promise.all([
    postIds.length
      ? supabase.from("posts").select("id, body, author_id, removed_at").in("id", postIds)
      : Promise.resolve({ data: [] }),
    commentIds.length
      ? supabase.from("comments").select("id, body, author_id, removed_at").in("id", commentIds)
      : Promise.resolve({ data: [] }),
  ]);
  const content = new Map<string, { body: string; author_id: string; removed_at: string | null }>();
  for (const row of posts.data ?? []) content.set(`post:${row.id}`, row);
  for (const row of comments.data ?? []) content.set(`comment:${row.id}`, row);

  const names = await displayNames(
    supabase,
    groups.map((group) => group.authorId),
  );

  return groups.map((group) => {
    const row = content.get(`${group.kind}:${group.id}`);
    return {
      ...group,
      body: row?.body ?? null,
      authorName: (group.authorId && names.get(group.authorId)) ?? FORMER_MEMBER,
      removedAt: row?.removed_at ?? null,
      deleted: !row,
    };
  });
}

export async function loadOpenReports(supabase: Client): Promise<ReportItem[]> {
  const { data: reports, error } = await supabase
    .from("reports")
    .select("id, post_id, comment_id, reason, created_at, reported_author_id")
    .eq("status", "open")
    .order("created_at", { ascending: true })
    .limit(200);
  if (error) throw error;
  return attachContent(supabase, groupReports(reports ?? []));
}

/** Reports a moderator has already decided on, newest first. "resolved" means accepted, "dismissed" means rejected. */
export async function loadReportHistory(supabase: Client): Promise<HistoryItem[]> {
  const { data: reports, error } = await supabase
    .from("reports")
    .select("id, post_id, comment_id, reason, created_at, reported_author_id, status")
    .neq("status", "open")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;

  const rows = reports ?? [];
  const decided: { status: ReportStatus; groups: ReportGroup[] }[] = (["resolved", "dismissed"] as const).map(
    (status) => ({ status, groups: groupReports(rows.filter((row) => row.status === status)) }),
  );
  const items = await attachContent(
    supabase,
    decided.flatMap((entry) => entry.groups),
  );
  let offset = 0;
  const result: HistoryItem[] = [];
  for (const entry of decided) {
    for (const item of items.slice(offset, offset + entry.groups.length)) {
      result.push({ ...item, outcome: entry.status === "resolved" ? "accepted" : "rejected" });
    }
    offset += entry.groups.length;
  }
  return result.sort((a, b) => b.firstReportedAt.localeCompare(a.firstReportedAt));
}

/** All removed content, so anything can still be restored (a small community keeps this list short). */
export async function loadRemovedContent(supabase: Client): Promise<RemovedItem[]> {
  const [posts, comments] = await Promise.all([
    supabase
      .from("posts")
      .select("id, body, author_id, removed_at")
      .not("removed_at", "is", null)
      .order("removed_at", { ascending: false }),
    supabase
      .from("comments")
      .select("id, body, author_id, removed_at")
      .not("removed_at", "is", null)
      .order("removed_at", { ascending: false }),
  ]);
  const rows = [
    ...(posts.data ?? []).map((row) => ({ ...row, kind: "post" as const })),
    ...(comments.data ?? []).map((row) => ({ ...row, kind: "comment" as const })),
  ];
  const names = await displayNames(
    supabase,
    rows.map((row) => row.author_id),
  );
  return rows
    .map((row) => ({
      kind: row.kind,
      id: row.id,
      body: row.body,
      authorName: names.get(row.author_id) ?? FORMER_MEMBER,
      removedAt: row.removed_at!,
    }))
    .sort((a, b) => b.removedAt.localeCompare(a.removedAt));
}

export async function loadInvites(supabase: Client): Promise<InviteItem[]> {
  const { data, error } = await supabase
    .from("invites")
    .select("code, created_by, used_by, used_at, expires_at, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  const invites = data ?? [];
  const names = await displayNames(
    supabase,
    invites.flatMap((invite) => [invite.created_by, invite.used_by]),
  );
  return invites.map((invite) => ({
    ...invite,
    createdByName: invite.created_by ? (names.get(invite.created_by) ?? null) : null,
    usedByName: invite.used_by ? (names.get(invite.used_by) ?? FORMER_MEMBER) : invite.used_at ? FORMER_MEMBER : null,
  }));
}

export async function loadMembers(supabase: Client): Promise<MemberItem[]> {
  const { data, error } = await supabase
    .from("member_directory")
    .select("id, display_name, role")
    .order("display_name", { ascending: true });
  if (error) throw error;
  return (data ?? []).flatMap((row) =>
    row.id && row.display_name && row.role ? [{ id: row.id, displayName: row.display_name, role: row.role }] : [],
  );
}
