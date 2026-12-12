# Test pyramid

Goal: many fast unit tests, fewer database (pgTAP) tests, fewest end-to-end (e2e) tests.

## How to measure coverage

```bash
pnpm test:coverage   # Vitest + v8; prints a table, writes an HTML report to coverage/ (git-ignored)
```

Coverage covers `src/lib/**` and `src/app/**/actions.ts` (the logic). Pages and components are exercised by e2e and the axe accessibility spec, so they are not counted. The command is not part of CI; `pnpm test` is.

## Current state (measured when this doc was written)

| Layer | Files | Notes |
|---|---|---|
| Vitest unit | 31 | 231 tests |
| pgTAP (DB/RLS) | 12 | one per area plus `rls`, `security` |
| Playwright e2e | 18 (≈1,300 lines, incl. helpers) | phone viewport, includes axe on every page |

Unit coverage of the counted code: **~57% statements, ~94% branches, ~94% functions**. Almost all pure logic (`dates`, `streak`, `checkin`, `feed`, `moderation`, `partner`, `account`) is at or near 100%. The statement gap comes from files that talk to Supabase and so were only covered by e2e.

## Target ratio

Roughly **70% unit : 20% DB : 10% e2e** by test count. Today the unit layer is already the largest, so the main job is keeping it that way: new behaviour starts as a unit test (or pgTAP for RLS and SQL), and e2e is kept for the main journeys (sign up, check in, post, partner, moderate) and accessibility.

Coverage targets: 90% statements on `src/lib` pure modules (met); server actions 80%+ over time.

## Gap list

Logic reached only through e2e today, highest value first:

| # | Gap | Status |
|---|---|---|
| 1 | `feed/actions.ts` (validation, ownership filters, closed-replies message, duplicate reaction) | **Done**: `actions.test.ts` with a mocked Supabase client |
| 2 | `request-origin.ts` | **Done** |
| 3 | `streak.ts` month and date helpers | **Done** |
| 4 | `checkin/actions.ts`, `streak/actions.ts` | Open: same mocking pattern as the feed actions |
| 5 | `moderation/actions.ts`, `partner/actions.ts` | Open: role checks and error mapping |
| 6 | `account/actions.ts`, `login/actions.ts`, `onboarding/actions.ts` | Open: invite and display-name error paths |
| 7 | `*/queries.ts`, `partner/data.ts` (loaders) | Open: shaping and privacy (no names/notes) logic; needs a mock client |
| 8 | `supabase/middleware.ts` | Open: covered by the redirect checks in `foundation.spec.ts` |
| 9 | `checkin/draft.ts` browser storage branches | Open: needs a `sessionStorage` stub |

## e2e specs

No e2e specs were removed or changed. Once a gap above has a unit test, the matching e2e assertions can be reviewed for trimming, noting which unit test replaces them.
