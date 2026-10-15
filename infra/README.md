# Infrastructure

OpenTofu modules for what a Pravaha site needs outside the
application, and the scripts its nightly backup runs:

- `modules/r2-storage`: the two R2 buckets, their CORS rule, the public
  bucket's hostname, no `r2.dev`, the zone's rule against unprocessed
  originals, the application's key and the backup's read-only key.
- `modules/vercel-storage-env`: the storage variables on the Vercel
  project, for production.
- `modules/bucket-backup`: the Backblaze B2 bucket, the backup workflow's
  key, and the repository's secrets and variables.
- `backup/`: the copy and the restore (rclone), and the workflow a
  site copies into `.github/workflows/`.
- `scripts/tofu.mjs`: runs OpenTofu with the state bucket's credentials;
  `scripts/check.sh` is `pnpm check:infra`.

A site applies them from its own root module, `apps/<org>/infra`,
copied from `apps/starter/infra`. The guide, from the credentials made by hand
to a restore, is `apps/docs/content/docs/infrastructure.mdx`.
