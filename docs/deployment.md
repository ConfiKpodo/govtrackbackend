# Deploying the GovTrack Ghana backend

## Settings

Set these in the server's environment, not in a file committed to Git.

| Name | Required | Purpose |
|---|---|---|
| `NODE_ENV` | Yes, `production` | Enforces a strong `JWT_SECRET` and turns off the localhost CORS allowance |
| `DATABASE_URL` | Yes | PostgreSQL connection string. Use `sslmode=verify-full` for a remote database |
| `JWT_SECRET` | Yes | At least 32 random characters. Changing it signs everyone out |
| `CORS_ORIGINS` | For a browser frontend | Comma-separated origins, such as `https://portal.example.org,https://admin.example.org`. No paths or `*` |
| `UPLOADS_DIR` | Recommended | Folder for uploaded files, outside the code so a redeploy cannot remove it |
| `TRUST_PROXY` | Behind a reverse proxy | For example `loopback`. Without it, rate limits and audit logs see the proxy's address |
| `PORT` | No | Defaults to 3000 |
| `SWAGGER_ENABLED` | No | `true` serves the API documentation at `/docs` in production. Off by default |
| `OBSERVE_APP_KEY`, `OBSERVE_APP_SECRET` | No | NestJS Observe |
| `SMTP_URL` | For password reset emails | Mail server, such as `smtps://user:password@smtp.example.org:465`. Without it no email is sent (in development, emails are written to `.mail/` as `.eml` files) |
| `MAIL_FROM` | With `SMTP_URL` | Sender, such as `GovTrack Ghana <no-reply@example.org>` |
| `PASSWORD_RESET_URL` | With `SMTP_URL` | Frontend page that the reset link opens, such as `https://admin.example.org/reset-password`. The token is added as `#token=...` |

To generate a secret:

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

## Release steps

1. `pnpm install --frozen-lockfile`
2. `pnpm dlx prisma@7.10.1 generate --schema prisma/schema.prisma`. The generated client is not in Git, and the installed Prisma 8 command-line tool cannot generate it.
3. `pnpm test`
4. `pnpm build`
5. `pnpm seed` (safe to repeat; adds any new permissions). It needs a `.env` file; without one, run `pnpm build && node dist/database/seed.js`. There is no self-registration: to create the first administrator, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` for this run, then remove `ADMIN_PASSWORD`. Other users are added by someone with the `users.create` permission.
6. `pnpm start:prod`, from the project folder.

Serve the API over HTTPS only. Point the load balancer or uptime monitor at `GET /health`, which returns 503 when the database does not answer.

## Audit log protection (once per database)

`prisma/sql/audit_logs_append_only.sql` stops audit records being changed or deleted. Two review rules depend on that log. Read the comments in the file, take a backup, then run:

```sh
psql "$DATABASE_URL" -f prisma/sql/audit_logs_append_only.sql
```

## Backups

The database and the uploads folder belong together: take both at the same time.

- **Database:** `pg_dump --format=custom --file=govtrack-YYYY-MM-DD.dump "$DATABASE_URL"`. Check whether your database host also provides automatic backups and point-in-time recovery.
- **Files:** copy the whole uploads folder, including the hidden `.storage` folder. The `public` subfolder can be left out: it holds cleaned copies that are recreated when needed.
- Keep copies on a different machine, encrypted, with restricted access. They contain personal data.
- Restore into an empty database with `pg_restore` and try this regularly. A backup that has never been restored is unproven.

## Limits to know

- Rate limits and uploaded files are held per server. Running more than one instance needs shared storage for both.
- Photos and videos shown publicly have their metadata removed. Documents are published as uploaded, so check their author and comment details first.
