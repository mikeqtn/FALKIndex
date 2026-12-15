# FALK Index

The website is Astro with a Node/Express host and Replit PostgreSQL.
Keep its existing structure and watch-provenance methodology intact.
The owner explicitly selected independent FALK accounts using Replit-managed
Clerk, not "Sign in with Replit." Public catalogue browsing never requires login.

## Run in Replit

- Runtime: Node.js 24.
- Install dependencies from `package-lock.json` with `npm ci`.
- The **FALK Index web** workflow runs `npm run dev -- --ignore-lock`, listening on
  `0.0.0.0:5000` for Replit's web preview.
- The Node host serves APIs and proxies an internal Astro dev process. It passes
  `--ignore-lock` to Astro so the child stays in the managed foreground workflow.
- Astro's development server allows Replit's proxied host.

## Check the site

Run `npm run validate`, `npm run typecheck`, `npm run build`, then `npm test`.
The tests render the built server anonymously and check database privacy,
permissions, immutable history, catalogue parity, and methodology invariants.
They fail, rather than skip, when a server build is missing.

## Data and accounts

- `DATABASE_URL` is managed by Replit. Private identity fields and public
  profiles are stored separately. Roles are app-owned and checked server-side.
- `npm run db:setup` applies the additive **development-only** schema.
  It must not run as a production startup/build command.
- `npm run db:import` imports the validated YAML into an empty database in one
  transaction. It is idempotent and refuses to overwrite live editorial data.
- `data/` remains the original seed/export copy, not a runtime fallback.
  `npm run db:export` rewrites `data/organizations`, `data/watches` and
  `data/sources.yaml` from the database (methodology is left as authored).
  Run it with the production `DATABASE_URL` and commit the result to keep git
  in step with live edits.
- The catalogue is reconstructed from relational data and validated in a
  consistent read transaction, then shared by requests in an instance for up to
  5 minutes (`CATALOGUE_TTL_MS`). A change published to the database appears
  within that time; if a reload fails, the last good copy keeps being served.
- Clerk setup provisions its keys. Use the workspace Auth pane for login
  settings; no external Clerk dashboard or manually shared passwords.
- Configure `FALK_BOOTSTRAP_ADMIN_EMAIL` privately with the trusted initial
  administrator's email. Only that verified identity gets a one-time grant.
  The first person to sign up is **not** automatically an administrator.
- Normal sign-in applies the grant once. `npm run bootstrap:admin` can also
  explicitly resolve an already registered, verified identity. Reruns do not
  restore revoked roles. Production and development have separate auth realms.
- Existing admin accounts invite members and manage roles/status at
  `/admin/users`; credentials are independently verified, never self-granted.
- Public correction forms save evidence-backed submissions to `falk_submission`
  in PostgreSQL. Guests may submit without accounts; optional name/email stay
  private. Corrections are not sent to GitHub or another form service.
- Editors and administrators review submissions at `/editor/review`. Each
  accept/reject/request-information decision needs a note and is appended to
  `falk_review_event` and the audit log. Editors cannot review their own
  submissions or records tied to their disclosed organizations. Accepting a
  correction does not change the public record; that still needs a new
  profile version (`docs/EDITORIAL.md` §7).
- The detailed staged scope is `docs/ACCOUNTS-EDITORIAL-IMPLEMENTATION.md`.
  Phase 1 is the account foundation plus the correction review queue; member
  edit proposals, publishing from review, public record history, and
  methodology administration are subsequent phases, not implemented UI.

## Forum

The forum's pages live under `src/pages/forum/` and are served by the same
deployment. In production, set `FORUM_HOST=forum.falkindex.com`: that host then
serves the forum at its root, `falkindex.com/forum/*` redirects there, and the
API, Clerk proxy, sign-in pages and static files are shared
(`server/middlewares/forumHost.ts`). Without `FORUM_HOST`, as in the preview, the
forum is at `/forum/`. To set it up, add `forum.falkindex.com` as a custom domain
on the deployment and its DNS record, and allow the domain in the Auth pane.
`FORUM_HOST` is also added to the server's host allowlist; any other domain added to
the deployment must be listed in `SITE_HOSTS` (see README) or it is served as falkindex.com.

Spam controls: turn on Clerk's bot sign-up protection, through the workspace Auth pane (the page policy already allows its challenge).
New-member limits are `NEW_MEMBER` in `server/forum.ts`. Report alerts go to the support inbox through Postmark.

The forum is its own site: `src/layouts/ForumLayout.astro` and `src/styles/forum.css`, with no main-site
header, footer or stylesheet. To create its categories and starter threads, run
`npm run forum:seed -- --author <administrator's username>`. It is safe to run again. It never changes a
thread's text or replies, but it moves threads out of a retired category into the one that replaced it, deletes
the retired category, and records the move in the audit log. The categories, the retired ones and the starter
text are in `server/forumCategories.ts`; edit them there first if you want different wording.
After a Publish that changes the categories, run the seed once against production: until then the old category
addresses already redirect, but their threads have not moved. The seed needs `db/017-forum-thread-category.sql`
in production, and stops with "cannot be rewritten" if it is missing, changing nothing.

## Publish

Publishing uses the Autoscale target with a Node server:

- Build command: `npm run build`.
- Run command: `npm start`.
- Astro emits `dist/client` assets and `dist/server/entry.mjs`.
- Forum images are stored in Replit Object Storage. Create one bucket in the App
  Storage tool before publishing them; without it, uploads answer 503 and the rest of
  the forum carries on. Set `FORUM_IMAGE_DIR` to use a local folder instead (tests only;
  Autoscale disks do not last).
- Replit Publish copies schema changes from the development database to production,
  so a new migration must exist in development first. After pulling one, run
  `npm run db:setup` in the Replit Shell, then publish, and check that the database
  step lists the new tables. Skipping this publishes code that expects tables
  production doesn't have. Review the step, including the append-only guard
  functions/triggers.
- Initial production data needs the validated catalogue seed; never run an
  unconditional import or schema migration at startup. Later publishing must
  preserve production contributions, not replace them with development data.
- Production identity/admin setup is separate; verify account and admin access
  after publishing with the production Clerk instance.

Preview and publishing are configured separately. Publish through Replit's
Publishing tool after making changes you want to make public.
