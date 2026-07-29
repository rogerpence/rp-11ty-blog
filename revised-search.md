# Revised Search Function

This document describes the current `search(payload)` implementation in [src/scripts/search-worker.js](src/scripts/search-worker.js).

## Purpose

The revised function supports three behaviors at once:

1. Search across indexed content with FlexSearch `Document`.
2. Optionally constrain matches to one indexed field (`title`, `content`, or `tags`).
3. Optionally constrain results to a folder (`post` or `link`).

It also deduplicates results by document id and adds metadata (`sourceFields`) indicating which indexed field(s) matched.

## Inputs

`search(payload)` expects:

- `payload.query`: search text.
- `payload.property_constraint`: one of `all`, `title`, `content`, `tags`.
- `payload.folder_constraint`: one of `all`, `post`, `posts`, `link`, `links`.

## Helper Functions

### `normalizeFolderConstraint(folder)`

Normalizes folder values from UI controls:

- `all` (or empty) -> `null` (no folder constraint)
- `posts` -> `post`
- `links` -> `link`
- otherwise lowercased value

### `groupByDocId(results)`

Takes FlexSearch enriched field-grouped results and returns a map of:

- key: `doc.id`
- value: array of field names that matched (`title`, `content`, `tags`, etc.)

This is later written to each result as `sourceFields`.

## Search Flow

### 1. Normalize constraints

The function extracts and normalizes constraints:

- folder -> `normalizedFolderConstraint`
- property -> `normalizedPropertyConstraint`

### 2. Run one FlexSearch query

It runs:

```js
index.search(searchTerm, { enrich: true, limit: 20 })
```

This returns grouped results by indexed field.

### 3. Apply property constraint (field scope)

If `property_constraint` is one of allowed fields (`title`, `content`, `tags`), it keeps only the matching field group from the FlexSearch response.

If property is `all` (or invalid), it keeps all field groups.

### 4. Build source-field map

`groupByDocId(scopedSearchResult)` builds a lookup of matching fields per doc id.

### 5. Flatten + dedupe

The function flattens all matches into one list and deduplicates by `id`.

For each unique doc:

- adds `sourceFields` (from the lookup)
- pushes the enriched `doc` into final results

### 6. Apply folder constraint

Finally, it filters deduped docs by folder when requested:

- no folder constraint -> all docs pass
- folder constraint (`post` or `link`) -> only docs with matching `doc.folder`

## Why Folder Filtering Is Post-Search

The current implementation intentionally applies folder filtering in JavaScript after enrichment/dedupe.

Reason: in this runtime, FlexSearch `tag` filtering did not return expected matches for this dataset/configuration. The post-filter path is deterministic and currently correct.

## Output Shape

Returns an array of enriched doc objects from `store`:

- `id`
- `title`
- `url`
- `tags`
- `folder`
- `sourceFields` (added by this function)

## Example Behavior (`query = "json"`)

With current data:

- folder `all` + property `all` -> 6 hits
- folder `post` + property `all` -> 5 hits
- folder `link` + property `all` -> 1 hit

And property constraints narrow within those folder results (for example, `tags` only).
