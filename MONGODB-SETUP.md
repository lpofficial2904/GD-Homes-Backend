# GD Homes — MongoDB Atlas setup

The official MongoDB Node driver stores dynamic application data in Atlas. Existing API routes, property IDs, enquiry references and uploaded-media URLs continue to work.

## Atlas and environment

1. Create an Atlas deployment and a database user with access to the `gdhomes` database.
2. Allow the backend VPS public IP in Atlas Network Access. For a migration run from your computer, allow that computer's current public IP too.
3. Copy the Atlas driver connection URI privately into `backend/.env`. Replace its username/password placeholders. Percent-encode special characters in the database password.

```dotenv
MONGODB_URI=mongodb+srv://DATABASE_USER:ENCODED_PASSWORD@YOUR_CLUSTER/?retryWrites=true&w=majority
MONGODB_DB=gdhomes
MIGRATION_MEDIA_ORIGIN=https://api.gdhomes.in
```

Never commit the real URI. It belongs only in backend configuration, including the VPS environment; frontend/admin browser bundles do not need it. SMTP credentials remain in `.env`.

If the system DNS resolver refuses Atlas SRV/TXT queries (`ECONNREFUSED`), optionally set `MONGODB_DNS_SERVERS=1.1.1.1,8.8.8.8` in the backend environment. This changes DNS resolution for the Node process only; leave it unset when the system resolver works.

For migration from the local JSON source while the old backend is still running, explicitly keep `DATA_STORAGE=json` until import verification is complete. An absent `DATA_STORAGE` selects MongoDB automatically once `MONGODB_URI` is populated. MongoDB mode does not silently fall back to JSON after a database error.

## Existing data

Use the current VPS `data/gd-homes.json` as the authoritative source when migrating on the VPS. This contains the latest enquiries, follow-up status and deleted-property history. Keep that file and `data/property-media/` in place.

For a migration from this workspace, an explicitly authorized private snapshot of the live API was prepared at `data/mongodb-source-live.json`; its timestamped backup is in `data/backups/`. It contained 15 properties, 2 enquiries and 15 private listing contacts when exported. Later live changes require a fresh source snapshot. Local-only pending drafts are not automatically mixed into this live snapshot.

Pause listing submissions and enquiry writes on the old backend during the final source export and database cutover so no writes arrive in the old JSON file after the snapshot. Retain the JSON and media backups; the migration does not delete them.

From `backend/`:

```powershell
npm ci
npm run db:check
npm run db:migrate:preview -- --source data/mongodb-source-live.json
npm run db:migrate -- --source data/mongodb-source-live.json
npm run db:check
```

On the VPS use `--source data/gd-homes.json` instead. `--public-dir ../frontend/public` points to bundled project assets when present. Existing API uploads missing locally are fetched from `MIGRATION_MEDIA_ORIGIN`; bundled images/PDFs are read from the public folder or the configured public site. An inaccessible media file stops the migration rather than publishing broken links.

The script:

- Validates source IDs and conflicting references before importing.
- Makes private source and destination snapshots in `data/backups/` before writes.
- Copies images/PDFs into GridFS and verifies their SHA-256 hashes.
- Preserves existing `/api/property-media/<filename>` URLs. Bundled property assets receive stable content-based GridFS filenames, and imported property media references are updated.
- Imports missing records only. Re-running does not overwrite later Atlas edits or resurrect deleted properties.
- Imports the local admin password **hash** only if Atlas has no admin credential. To omit this use `--skip-admin`, then configure an Atlas admin using `npm run admin:setup` after selecting MongoDB storage.
- Imports company/site contact settings without overwriting existing settings.

Optional `--media-dir PATH` selects a different directory of existing uploaded files. MongoDB Atlas transactions are required; a standalone local MongoDB process is not sufficient for the transaction-based store.

## Collections

| Collection | Stored data |
| --- | --- |
| `properties` | All property details, prices, media references, publication state, customization and SEO |
| `enquiries` | Property/contact enquiries, customer details, snapshots, follow-up notes and email status |
| `listing_contacts` | Private advertiser contacts, separate from public property records |
| `deleted_properties` | Tombstones and references for deleted listings |
| `site_settings` | Public company/contact settings, read by `/api/site-settings` |
| `admin_credentials` | Admin username and salted password hash |
| `property_media.files`, `property_media.chunks` | GridFS images and PDFs |
| `metadata` | Shared transaction version used to prevent lost updates across workers |
| `migration_runs` | Completed source fingerprints and migration counts |

The MongoDB document `_id` and internal ordering fields are stripped from API responses. Public catalogue queries exclude enquiries and private listing contacts. Static application source, styles, fonts and brand assets remain in the deployed application; dynamic records and migrated property media live in Atlas.

## Cutover

After successful import and count/media verification, set `DATA_STORAGE=mongodb` in the VPS `.env`, deploy the updated backend, and restart **only the existing GD Homes service**. Deploy the updated frontend to enable the website-settings endpoint rewrite. Keep `BACKEND_URL=https://api.gdhomes.in` for the live frontend/admin.

Check public properties, an uploaded image/PDF, admin sign-in, a draft edit, and both enquiry lists. Admin password changes now update Atlas in MongoDB mode. Live catalogue event updates continue to use the same store adapter.

For rollback, stop writes, export any new Atlas records first, and deliberately restore the JSON configuration/source. A blind switch to an old JSON backup would miss records received since cutover.

## Verification

`npm test` includes storage selection, source validation, repeatable merge, tombstone/reference protection and existing API tests. `npm run typecheck` checks the backend adapter.

Optional integration tests use `MONGODB_TEST_URI`. They create and remove a uniquely named `gdhomes_integration_*` database using fixture records only; the database user must be allowed to create/drop that test database. Run `npm run test:mongodb`. Without this variable the test is explicitly skipped. Never point an integration test at an existing named production database.

The Atlas connection and live-backup import were verified on 18 December 2026: 15 properties, 2 enquiries, 15 private listing contacts and 30 unique GridFS files. The importer verified 35 media references, including references sharing the same file. Original source files and private backups were retained. Read-back checks passed for source IDs, exact enquiry/contact data, the public property API, the admin credential, site settings and a sample media file.

The workspace backend environment now selects MongoDB. The VPS deployment and its environment still need to be updated separately before the live API uses Atlas. Refresh the authoritative VPS source during the final cutover to include any later submissions.
