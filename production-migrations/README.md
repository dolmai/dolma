# Production D1 migration drafts

These files are preparation drafts only. They are not connected to a deployment workflow and have not been applied.

| File | Target database | Purpose |
|---|---|---|
| auth/0001_admin_extension.sql | dolma-customer-auth-dev | Add missing admin notification/user/access-control tables and extend existing admin_sessions |
| catalog/0001_catalog_schema.sql | dolma-orders | Add the shared categories/products schema without inserting catalog rows |
| catalog/0002_catalog_seed.sql | dolma-orders | Insert six categories and 29 current React products with INSERT OR IGNORE; excludes legacy duplicate 55-piece row |
| catalog/0003_orders_customer_link.sql | dolma-orders | Add nullable orders.customer_id required by Admin API; existing guest orders remain unchanged |

## Mandatory gates before execution

1. Obtain explicit owner approval for production D1 writes.
2. Re-read target database IDs, table definitions, columns, indexes, and migration history.
3. Export/backup the target D1 databases and verify a restore path.
4. Run each draft against an isolated clone first.
5. Review SQL effects and ensure no existing rows/tables are dropped or rewritten.
6. Apply auth migration to dolma-customer-auth-dev and catalog migrations to dolma-orders separately, in numeric order, only after explicit approval.
7. Review the seed's 29 product rows against the owner's final catalog; specifically confirm whether the current 20-piece grape product remains active. The old 55-piece duplicate is intentionally omitted because the owner previously changed 55 to 40.
8. Afterward, update and test the production customer-auth Worker and Orders Worker before enabling Admin Pages.

The catalog draft intentionally has no seed statements. The preview database contains test data and must not be copied wholesale.
