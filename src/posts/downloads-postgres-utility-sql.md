---
title: Downloads Postgres Utility Sql
description: Downloads Postgres Utility Sql
date_created: 2026-07-03
date_updated: 2026-07-05
date_published:
pinned:
tags:
  - postgres
  - downloads
---

## List release sets by release date
```sql
SELECT
    family_id,
    family_name,
    release_date
FROM
    release_set_normalized
GROUP BY
    family_id,
    family_name,
    release_date
ORDER BY
    family_name,
    release_date DESC
```

```sql
SELECT
    family_id,
    family_name,
    release_date,
    family_availability
FROM
    release_set_normalized
GROUP BY
    family_availability,
    family_id,
    family_name,
    release_date
ORDER BY
    family_name,
    release_date DESC
```