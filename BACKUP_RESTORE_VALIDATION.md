# Backup and restore validation report

## Results

- PostgreSQL container utilities: `pg_dump` and `pg_restore` 16.16 were available inside the existing PostgreSQL 16 container. Host PowerShell could not find either executable, so the PowerShell scripts themselves were not run end-to-end on this host.
- Existing `oneinbox` database: never dropped, reset, overwritten, or restored over.
- Test database: `oneinbox_release_validation_d5c439ae71`, created for this test and dropped by the validation cleanup.
- Test data: schema-only and `_prisma_migrations` metadata copied from the development database, plus one synthetic user row. No application user/message/attachment data was copied.
- Backup: `oneinbox_release_validation_d5c439ae71.dump`, PostgreSQL custom format, 33,198 bytes. The archive table of contents was readable by `pg_restore --list`.
- Restore: completed into a newly created database with the same uniquely named disposable target after dropping only the validation database.
- Checks: 9/9 base tables, 1/1 synthetic user row, and 8/8 completed migration records matched before and after restore. Querying the synthetic row succeeded.
- Attachment recovery: a synthetic text fixture was copied into a separate restored directory and its SHA-256 matched. No real attachment files were copied or deleted.
- Cleanup: validation database, temporary container dump, and local fixture/archive directory were removed. Existing development database remained untouched.

## Commands executed

The validation used `docker exec` with PostgreSQL's `createdb`, `pg_dump`, `pg_restore`, `psql`, and `dropdb` utilities. Commands included:

```text
pg_dump --schema-only --no-owner --no-acl
pg_dump --data-only --table=_prisma_migrations
pg_dump --format=custom --no-owner --no-acl
pg_restore --list
pg_restore --exit-on-error --no-owner --no-acl
```

It exported schema-only and migration-table data to seed an isolated synthetic fixture, created a custom-format backup, validated its archive list, restored to the disposable database (separate from `oneinbox`), compared table/user/migration counts, queried the fixture, and dropped only the generated database. The test URL was set only in the command process and was not printed.

## Limitations

The checked-in PowerShell scripts require host `pg_dump`/`pg_restore`; those binaries are not installed on this host. The equivalent database backup/restore workflow was verified using the PostgreSQL container's native tools, but direct execution of `scripts/backup-postgres.ps1` and `scripts/restore-postgres.ps1` remains unverified. A Prisma `migrate deploy` attempt against a fresh disposable database returned an unexpanded Windows schema-engine error. The restored migration state was verified from the database migration table; the normal configured development database's `npx prisma migrate status` succeeds and reports all eight migrations current.

The synthetic attachment test verifies safe copy/hash recovery mechanics only. It does not prove a coordinated snapshot of live PostgreSQL and the configured attachment directory. Operators should quiesce API/worker writes and back up both together.
