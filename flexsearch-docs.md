# FlexSearch in this project

This site uses [FlexSearch](https://github.com/nextapp-de/flexsearch)'s **Document** index to provide
client-side, full-text search across all blog posts, with no server and no build-time bundler required.
All indexing and searching happens in a **Web Worker** to keep the main thread responsive.

There are four moving parts:

1. **`.eleventy.js`** — ships the FlexSearch browser bundle and the worker script as static assets.
2. **`src/search-index.njk`** — generates a JSON search index from `collections.posts` at build time.
3. **`src/assets/search-worker.js`** — runs in a Web Worker, builds the FlexSearch index off the main
   thread, and handles all search queries.
4. **`src/_includes/header.njk`** — renders a search modal (a native `<dialog>`) that communicates with
   the worker via message passing.

Because `header.njk` is included by `base.njk`, this modal and its worker are present on every page.

## 1. Shipping FlexSearch and the worker script

```js
// .eleventy.js
eleventyConfig.addPassthroughCopy("./src/css");
eleventyConfig.addPassthroughCopy("./src/assets");
eleventyConfig.addPassthroughCopy({
    "node_modules/flexsearch/dist/flexsearch.bundle.module.min.mjs": "assets/flexsearch.bundle.module.min.js",
});
```

Eleventy copies:
- The FlexSearch ESM bundle to `_site/assets/flexsearch.bundle.module.min.js` (renamed from `.mjs` to ensure
  JS MIME type on all static servers).
- The entire `src/assets/` directory to `_site/assets/`, which includes `search-worker.js`.

The worker script itself imports FlexSearch:

```js
// src/assets/search-worker.js
import { Document } from "/assets/flexsearch.bundle.module.min.js";
```

## 2. Building the search index (`src/search-index.njk`)

```njk
---
permalink: /search-index.json
eleventyExcludeFromCollections: true
---
[
{%- for post in collections.posts -%}
    {%- if not loop.first -%},{%- endif -%}
    {
        "id": {{ loop.index0 | dump | safe }},
        "title": {{ post.data.title | dump | safe }},
        "url": {{ post.url | dump | safe }},
        "tags": {{ post.data.tags | dump | safe }},
        "content": {{ post.templateContent | striptags | trim | dump | safe }}
    }
{%- endfor -%}
]
```

This is a Nunjucks template whose *output* is JSON, not HTML — Eleventy writes it to `/search-index.json`
in the built site. A few things worth calling out:

- **`eleventyExcludeFromCollections: true`** keeps this generated file out of `collections.all` /
  `collections.posts`, so it doesn't accidentally show up as a "post" anywhere.
- **`post.templateContent`** is the post's fully rendered HTML (Eleventy computes this for every
  collection item — it's the same mechanism RSS feed templates use).
- **`striptags`** (a built-in Nunjucks filter) strips the HTML tags from that rendered content, leaving
  plain text suitable for indexing.
- **`| dump | safe`** is doing the JSON-escaping. Nunjucks' `dump` filter is `JSON.stringify` under the
  hood, so `{{ post.data.title | dump | safe }}` renders a correctly quoted-and-escaped JSON string (or
  array, for `tags`) directly into the output — this is what makes it safe to hand-roll JSON with string
  concatenation in a template instead of needing a real JSON serializer.

The result looks like:

```json
[
  {
    "id": 0,
    "title": "Using Svelte with Eleventy",
    "url": "/posts/using-svelte-with-11ty/",
    "tags": ["posts", "svelte", "11ty"],
    "content": "Combine Eleventy's speed with Svelte 5's modern reactivity by precompiling..."
  }
]
```

This file is rebuilt on every Eleventy build, so it's always in sync with `src/posts/*.md`.

## 3. The worker thread (`src/assets/search-worker.js`)

The worker is a separate script that runs on its own thread, independent of the main UI thread. This
keeps search and indexing operations from ever blocking user interactions (typing, scrolling, etc.).

```js
// src/assets/search-worker.js
import { Document } from "/assets/flexsearch.bundle.module.min.js";

let index = null;

self.addEventListener("message", async (event) => {
    const { type, data } = event.data;

    if (type === "init") {
        // Build the index from raw posts data
        index = new Document({...});
        for (const post of data.posts) {
            index.add({...});
        }
        self.postMessage({ type: "ready" });
    } else if (type === "search") {
        // Handle a search query
        const results = search(data.query);
        self.postMessage({ type: "results", data: results });
    }
});

function searchAllFields(query) { /* ... */ }

function search(query) { /* ... */ }
```

**Message protocol**:

1. **Main thread → Worker (`"init"`)**:
   ```js
   worker.postMessage({ type: "init", data: { posts } });
   ```
   Sends the full posts array for indexing. The worker builds a FlexSearch Document and responds with:

2. **Worker → Main thread (`"ready"`)**:
   ```js
   self.postMessage({ type: "ready" });
   ```
   Signals that the index is built and ready to search.

3. **Main thread → Worker (`"search"`)**:
   ```js
   worker.postMessage({ type: "search", data: { query } });
   ```
   Sends a search query (supporting both all-fields `"postgres"` and field-scoped `"tags:postgres"`).

4. **Worker → Main thread (`"results"`)**:
   ```js
   self.postMessage({ type: "results", data: results });
   ```
   Returns an array of matched document objects with `{ title, url }` ready to render.

The worker's search logic mirrors what was previously inline in the main thread (support for field-scoped
queries, deduplication, etc.), just exposed through the message protocol.

## 4. Building the index in the browser (`src/_includes/header.njk`)

### 4.1 Worker initialization and main-thread orchestration

```js
const worker = new Worker("/assets/search-worker.js");
let indexReady = false;

worker.addEventListener("message", (event) => {
    const { type, data } = event.data;

    if (type === "ready") {
        indexReady = true;
    } else if (type === "results") {
        renderResults(data);
    }
});

// Fetch posts and initialize worker
(async () => {
    const posts = await fetch("/search-index.json").then((res) => res.json());
    worker.postMessage({ type: "init", data: { posts } });
})();
```

On page load:
1. Create a worker thread from `search-worker.js`.
2. Fetch `/search-index.json`.
3. Send it to the worker for indexing (asynchronously).
4. The worker responds with `"ready"` and sets `indexReady = true`.
5. The main thread can now handle search queries.

### 4.2 Searching on user input

```js
input.addEventListener("input", () => {
    const query = input.value.trim();
    results.innerHTML = "";
    if (!query || !indexReady) return;

    worker.postMessage({ type: "search", data: { query } });
});

function renderResults(docs) {
    results.innerHTML = "";
    for (const doc of docs) {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = doc.url;
        a.textContent = doc.title;
        li.appendChild(a);
        results.appendChild(li);
    }
}
```

On every keystroke:
1. Check that the index is ready and the query is non-empty.
2. Post the query to the worker.
3. The worker computes results and posts them back.
4. The main thread renders the results list.

Because indexing happens in the worker on its own thread, the main thread stays responsive even during
heavy search operations or while large numbers of results are being rendered.

## 5. Query syntax

The search UI supports two query modes:

**All-field search (default)**:
```
svelte           → matches "svelte" in title, content, or tags
```

**Field-scoped search**:
```
tags:svelte      → matches "svelte" in tags only
content:eleventy → matches "eleventy" in content only
title:postgres   → matches "postgres" in title only
```

Invalid field names fall back to all-field search with a console warning.

The worker's `search()` function parses the `field:value` pattern via regex and either searches a single
field or searches all fields and merges results by deduplicating on document id.

## 6. The search modal

The search UI is a native `<dialog>` element (styled by Pico CSS's built-in modal pattern), not a
separate page:

```html
<button type="button" id="search-open">Search</button>

<dialog id="search-dialog">
    <article>
        <header>
            <button aria-label="Close" rel="prev" id="search-close"></button>
            <p>Search</p>
        </header>
        <input type="search" id="search-input" placeholder="Search posts...">
        <ul id="search-results"></ul>
    </article>
</dialog>
```

```js
openButton.addEventListener("click", () => {
    dialog.showModal();
    input.focus();
});

closeButton.addEventListener("click", () => dialog.close());

dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
});

dialog.addEventListener("close", clearSearch);
```

- **`dialog.showModal()`** opens it as a true modal (focus-trapped, with a backdrop, and — for free —
  closes on <kbd>Escape</kbd> without any code of ours).
- **Backdrop click to close** works by checking `event.target === dialog`: clicks inside the `<article>`
  don't bubble up with the dialog itself as the target, only clicks in the dialog's own padding/backdrop
  area do.
- **Every dismissal path — the X button, backdrop click, or Escape — ends by firing the dialog's native
  `close` event**, which is the single place `clearSearch()` resets the input and results. This means
  there's one code path for "the modal just closed," not three.

## Maintenance notes

- **Adding/editing posts**: nothing to do — `search-index.njk` regenerates from `collections.posts` on
  every build.
- **Indexing another field** (e.g. `description`): add it to the worker's Document index config, add it
  to the worker's `index.add()` call, and add it to the JSON emitted by `search-index.njk`.
- **Customizing worker behavior**: edit `src/assets/search-worker.js` directly. The main thread and
  worker communicate solely through the message protocol, so changes to search logic, tokenization, etc.
  are isolated to the worker.
- **Scaling beyond a small blog**: If post count or content size grows significantly:
  - The per-post index initialization in the worker is already off the main thread, so no UI blocking.
  - Consider adding a debounce to the input listener if search results are being rendered very frequently.
  - Consider pre-building and serializing the index at build time (`index.export()`) and shipping it to
    the worker instead of building from raw JSON on every page load, if initialization time becomes
    noticeable.
