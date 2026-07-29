import { Document } from "/assets/flexsearch.bundle.module.min.js";

let index = null;

self.addEventListener("message", async (event) => {
    const { type, data } = event.data;

    if (type === "init") {
        index = new Document({
            document: {
                id: "id",
                store: ["title", "url", "tags"],
                index: ["title", "content", "tags"],
            },
            tokenize: "forward",
        });

        for (const post of data.posts) {
            index.add({
                id: post.id,
                title: post.title,
                content: post.content,
                tags: (post.tags || []).join(" "),
                url: post.url,
            });
        }

        self.postMessage({ type: "ready" });
    } else if (type === "search") {
        const results = search(data.query);
        self.postMessage({ type: "results", data: results });
    }
});

function searchAllFields(query) {
    const matchesById = new Map();
    for (const fieldResult of index.search(query, {
        enrich: true,
        limit: 10,
    })) {
        for (const match of fieldResult.result) {
            matchesById.set(match.id, match.doc);
        }
    }
    return [...matchesById.values()];
}

function search(query) {
    const fieldMatch = query.match(/^(\w+):(.+)$/);
    const [field, searchTerm] = fieldMatch
        ? [fieldMatch[1], fieldMatch[2].trim()]
        : [null, query.trim()];

    if (!searchTerm) return [];

    if (field && !["title", "content", "tags"].includes(field)) {
        console.warn(`Unknown field: ${field}. Searching all fields.`);
        return searchAllFields(searchTerm);
    }

    if (field) {
        const fieldResult = index
            .search(searchTerm, { enrich: true, limit: 20 })
            .find((result) => result.field === field);
        return fieldResult?.result.map((match) => match.doc) ?? [];
    } else {
        return searchAllFields(searchTerm);
    }
}
