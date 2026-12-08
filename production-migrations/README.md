# Production D1 migration drafts

These files are preparation drafts only. They are not connected to a deployment workflow and have not been applied.

| File | Target database | Purpose |
|---|---|---|
| auth/0001_admin_extension.sql | dolma-customer-auth-dev | Add missing admin notification/user/access-control tables and extend existing admin_sessions |
| catalog/0001_catalog_schema.sql | dolma-orders | Add the shared categories/products schema without inserting catalog rows |

## Mandatory gates before execution

1. Obtain explicit owner approval for production D1 writes.
2. Re-read target database IDs, table definitions, columns, indexes, and migration history.
3. Export/backup the target D1 databases and verify a restore path.
4. Run each draft against an isolated clone first.
5. Review SQL effects and ensure no existing rows/tables are dropped or rewritten.
6. Apply auth and catalog migrations separately to their named databases only.
7. Do not seed any categories/products until the official six-category catalog and all product names, prices, details, image URLs, and sort orders are confirmed.
8. Afterward, update and test the production customer-auth Worker and Orders Worker before enabling Admin Pages.

The catalog draft intentionally has no seed statements. The preview database contains test data and must not be copied wholesale.
