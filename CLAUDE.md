# CLAUDE.md

Guidance for AI coding agents working on **Connection**. Read `AGENTS.md` (house rules), `docs/SPEC.md` (product spec) and `docs/TICKETS.md` before starting.

## What this is

Connection is a private, invite-only web app for a STOP recovery community (porn addiction) of about 20–50 members. Members check in daily, track their streak, post on a community feed, pair with an optional accountability partner, and find help resources. It is English-only and South Africa-first (crisis lines on `/help`).

- Production: https://joinconnection.co.za. The old `connection-five-dun.vercel.app` URL redirects there.
- Repo: https://github.com/richph9531/connection. The product owner is Richard, who is not a developer, so explain changes in plain language.

## Non-negotiable rules

- **Privacy first.** Never show emails to other members. Show only `display_name` (each member chooses whether it is anonymous or recognisable, so do not restrict or second-guess it), and read other members' names from the `member_directory` view, never from `profiles`. Private journal notes (`check_ins.note`) are visible only to their author: never to partners, moderators or admins, and never in logs.
- **Every table has RLS.** New tables need RLS enabled, minimal grants, and pgTAP tests in `supabase/tests/`.
- No third-party analytics, trackers or ads. No service-role key in app code.
- Tone: encouraging, never shaming. A relapse is "a fresh start", not a failure.
- Stay inside the feature's folders. Keep PRs small and focused. Never commit secrets.
- Do not merge PRs or deploy to production unless Richard asks or has just merged the PR.

## Stack

Next.js 15 (App Router, React 19, TypeScript) · Tailwind CSS 4 + shadcn/ui · Supabase (Auth magic links, Postgres, RLS) · Vercel · Vitest · Playwright (phone viewport) · pgTAP · GitHub Actions CI · Resend SMTP for login email.

## Local setup

Needs Node 22, pnpm 9, Docker, Supabase CLI (CI pins 3.3.0) and `psql`.

```bash
pnpm install
supabase start -x edge-runtime,realtime,storage-api,imgproxy,logflare,vector,studio,postgres-meta,supavisor
cp .env.example .env.local   # paste ANON_KEY from `supabase status`
pnpm dev                     # http://127.0.0.1:3000
```

- Use `127.0.0.1`, not `localhost`, because cookies and redirects are configured for it.
- Login emails go to Mailpit at http://127.0.0.1:54324.
- Local invite codes are `LOCAL-INVITE-1`, `-2` and `-3` (`supabase/seed.sql`).
- To make someone a moderator or admin locally: `psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -c "update public.profiles set role='admin' where display_name='Name'"`.

## Commands

| Command | What it does |
|---|---|
| `pnpm lint` / `pnpm typecheck` | ESLint / `tsc --noEmit` |
| `pnpm test` | Vitest unit tests (`src/**/*.test.ts`) |
| `pnpm db:test` | pgTAP tests in `supabase/tests/` (run against local DB) |
| `pnpm test:e2e` | Playwright; starts the dev server itself |
| `pnpm db:types` | Regenerate `src/lib/database.types.ts`; CI fails if it is stale |
| `supabase db reset` | Re-apply all migrations and the seed to the local DB |

Before opening a PR, run `pnpm lint && pnpm typecheck && pnpm test && pnpm db:test && pnpm test:e2e`.

## Where things live

- `src/app/(app)/<feature>/` holds logged-in pages and server actions: `checkin`, `streak` (shown as "Progress"), `feed` (shown as "Community"), `partner`, `account`, `moderation`. Pages call `requireProfile()` from `src/lib/profile.ts`.
- `src/app/(app)/layout.tsx` and `src/components/layout/app-header.tsx` contain the menu, the mobile hamburger, the red "new" dots and the navigation spinner.
- `src/app/login`, `src/app/onboarding` and `src/app/auth/{callback,confirm,signout}` hold invite-only signup and magic-link login.
- `src/app/help` and `src/app/privacy` are public pages, each with a "← Back to Connection" link.
- `src/components/<feature>/` holds feature components, and `src/components/ui/` holds shadcn primitives.
- `src/lib/<feature>/` holds Zod schemas and data loaders. `src/lib/supabase/{server,client}.ts` creates the Supabase clients. `src/lib/routes.ts` holds the nav items and public paths.
- `supabase/migrations/` holds the schema, RLS and SQL functions. `supabase/templates/magic_link.html` is the login email, also used in production.
- `e2e/` holds Playwright specs and helpers (`joinAsNewMember`, `navTo`, `openMenu`, `setRole`, `insertPosts` and others).

## Database notes

- Tables: `profiles`, `invites`, `check_ins`, `member_recovery` (journey start and last fall, own-row only; streaks are derived in `src/lib/streak/journey.ts`, which must match `partner_recovery()`), `member_triggers`, `posts`, `comments`, `reactions` (encouragements), `reports`, `partnerships` and `member_seen`. The view is `member_directory`.
- Use the security-definer helpers instead of widening RLS:
  - `partner_check_ins()` returns a partner's shared check-ins, never notes. `partner_recovery()` returns a partner's journey length, current streak and best streak as numbers only.
  - `set_post_removed()`, `set_comment_removed()` and `set_member_role()` handle moderation.
  - `delete_my_account()` deletes the signed-in member's account.
  - `nav_alerts()` and `mark_seen()` drive the menu dots.
  - `is_member()`, `is_moderator()`, `is_admin()` and `is_active_partner()` are role checks.
- Members get column-level `update` grants only, for example on `profiles` (display name, time zone). Timestamps are set by triggers, so clients cannot forge them.
- Display names are unique regardless of case: "Richard" and "richard" collide.
- After a migration, run `pnpm db:types` and add pgTAP tests. A migration's backfill `UPDATE` fires existing triggers, such as `check_ins_touch_updated_at`. Disable the trigger around the backfill if it would rewrite real data.
- Test files call `pg_temp.login_as(uuid)` to act as a member. To backdate trigger-managed columns in a test, use `set local session_replication_role = replica`.

## Product decisions already made

- **Roles:** member, moderator and admin. Moderators review reports, remove and restore content, and create invites. Admins can also change roles.
- **Invites:** single-use codes that expire after 1, 7, 14 or 30 days. Moderators create them under Moderation → Invites.
- **Login:** magic links that work in any browser, through `/auth/confirm` with a token hash. Each new email cancels the earlier links, and links expire after 1 hour.
- **Check-in:** three cards, a sticky Save button, and "Checked in ✓" next to the date once saved.
  - **Today:** clean, mood 1–5, urge 0–10.
  - **Triggers:** Surface Level and Heart Idols.
  - **Journal:** private note and the share-with-partner toggle.
  - **Surface Level triggers:** each member edits their own list (`member_triggers`). Edits apply to that day and later days, and past check-ins keep what they recorded.
  - **Heart Idols:** a fixed list members can't edit. Hurting heart is Anger, Fear, Self-pity and Discontentment. Hungering heart is Self-reward, Flattery, Power/Control and Comfort. The retired values `control`, `status` and `pleasure` stay valid for history, and are still shown on a day that already has them.
  - **Partners:** they see streak, clean, mood, urge, triggers and Heart Idols on shared days, never notes.
  - **Drafts:** kept in `sessionStorage`, keyed by user and date, and restored field by field over the saved values. A successful save clears the draft.
- **Menu dots:** red dots on Partner (incoming request, or a shared check-in changed since last visit), Community (a post by someone else) and Moderation (an open report, or a member who finished onboarding since last visit). On phones the Menu button also gets a dot. Dots update on navigation, not live.
- **Navigation feedback:** `useLinkStatus` shows a spinner on the tapped item, or on the Menu button on phones. **Do not add `src/app/(app)/loading.tsx`.** Streaming makes `notFound()` pages return 200, which breaks the 404 tests.
- **Look:** a sage-green and sand theme, with a soft background gradient and the lucide `Sprout` as the logo (`BrandMark`) and favicon (`src/app/icon.svg`).

## Testing gotchas

- pgTAP tests count rows globally. After Playwright has run, `pnpm db:test` can fail until you run `supabase db reset`.
- Playwright runs a single `mobile` project at a 375px phone viewport, so open the hamburger with `openMenu` or `navTo` before clicking nav links. The accessibility spec runs axe (WCAG 2.1 AA) on every member page.
- The cross-browser login-link and onboarding tests sometimes flake under load, because Mailpit or the dev server is slow. Rerun them before you start debugging.
- There is no Prettier config. Match the surrounding style rather than reformatting whole files.

## Production and deploys

- **Supabase:** project ref `oebhdzugvqcqghyksius` (region eu-west-1). **Vercel:** project `connection`. **DNS:** Vercel DNS for `joinconnection.co.za`.
- **Email:** Supabase sends login emails through Resend SMTP from `no-reply@joinconnection.co.za`. Only that domain is allowed as a redirect URL.
- **Deploys are automatic.** `.github/workflows/deploy.yml` runs after CI passes on a push to `main`, or by hand from Actions → Deploy → Run workflow. It does three things, in order:
  1. **Migrations first:** `supabase db push --linked`.
  2. **Then the site:** `vercel deploy --prod` from a copy without git history, because Vercel rejects commits whose author isn't on the Vercel team.
  3. **Smoke test:** `/help` must return 200, and `/checkin` must return 307 when logged out.
- **Repository secrets the deploy needs:** `SUPABASE_ACCESS_TOKEN` and `VERCEL_TOKEN`. No database password is needed, because the Supabase CLI gets a temporary login through the access token.
- **To deploy by hand from a machine,** with the same tokens in the environment:
  1. Run `supabase db push --linked --password "$SUPABASE_DB_PASSWORD" --yes`.
  2. Run `git archive HEAD | tar -x -C /tmp/deploy && cp -r .vercel /tmp/deploy && cd /tmp/deploy && npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"`.
- **Tokens:** these come from the environment and are never committed: Supabase access token, Supabase DB password, Vercel token, and Resend keys.
