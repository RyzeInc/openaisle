# Releasing OpenAisle safely

Pushing to `main` updates the live site. It does **not** update the live database.

## Every release, in this order

1. `npm run check:release` runs the types, tests, build, phone walkthroughs and your own receipts and tags. It has to end with "Ready to release."
2. Push the branch, and try it on your phone at the test site (below).
3. `npm run backup`
4. `npx convex deploy` updates the live database.
5. Only for the first release with this file: `bash scripts/after-deploy.sh live`
6. Push `main`.
7. `npm run replay` reads your receipts and tags again on the live site.
8. The next day: `npm run problems`

## The test site

Vercel builds a private copy of every branch that isn't `main`. It needs its own settings once, or it would use the real data. A red "Test site using REAL data" badge means that hasn't been done.

In Vercel, open the project, then **Settings → Environment Variables**. For each name below, add a value for **Preview** only. If one now covers every environment, first limit it to Production.

| Name | Value for Preview |
|---|---|
| `NEXT_PUBLIC_CONVEX_URL` | the one in `.env.local` |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | the ones in `.env.local` (test keys) |
| `ANTHROPIC_API_KEY` | a second key, so its cost shows up separately |

The new values apply to the next build. Its address is under **Deployments**. The first time on your phone, Vercel asks you to sign in, which is what keeps it private. A blue "Test site" badge means it's using the test data.

To replay your photos there, turn on **Settings → Deployment Protection → Protection Bypass for Automation**, then:

    TEST_SITE_KEY=the-secret npm run replay -- https://the-test-site-address

The test database gets a branch's functions with `npx convex dev --once`.

## Backups

`npm run backup` saves the live database and its photos to "OpenAisle backups" in your home folder, checks that the file opens, and keeps the newest 14. It holds people's data, so keep it off GitHub.

To put one back, which **replaces everything** in the live database:

    npx convex import --prod --replace-all "path/to/the/backup.zip"

Try it on the test database first, without `--prod`.

## Limits on the photo reader

- Per person and per day: `lib/readerLimits.ts`.
- Everyone together: 3,000 photos a day. Change it with `READER_DAILY_LIMIT` in Vercel.
- `READER_LIMIT_KEY` is optional. The same long random text in both Vercel and Convex means only our own site can count uses.
- The monthly limit in the Claude Console is the last line of defence: https://platform.claude.com/settings/spend-limits
- With a `GROQ_API_KEY` in Vercel, Groq takes over when Claude can't answer.

## Your own receipts and tags

They live in `private/replays`, which is never committed because this repository is public. After a receipt or tag goes wrong, add its photo there and what it should say to `expected.json`.
