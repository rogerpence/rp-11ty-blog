import { Document } from "/scripts/flexsearch.bundle.module.min.js";

const availableSearchConstraintFields = ["title", "content", "tags"];
const MAX_SEARCH_RESULTS = 40;

let index = null;

self.addEventListener("message", async (event) => {
    const { type, data } = event.data;

    if (type === "init") {
        /**
         * The 'store' property defines the search result output properties.
         * The 'index' property defines the properties that are indexed.
         */
        index = new Document({
            document: {
                id: "id",
                store: ["id", "title", "url", "tags", "folder", "description"],
                //store: true,
                index: ["title", "url", "content", "tags", "description"],
                tag: "folder",
            },
            tokenize: "forward",
        });

        /**
         * Search result properties are fetched from the index object.
         */
        for (const post of data.posts) {
            index.add({
                id: post.id,
                title: post.title,
                description: post.description,
                content: post.content,
                tags: (post.tags || []).join(","),
                url: post.url,
                folder: post.folder,
            });
        }

        self.postMessage({ type: "ready" });
    } else if (type === "search") {
        const results = search(data.payload);
        self.postMessage({ type: "results", data: results });
    }
});

function groupByDocId(results) {
    return results.reduce((acc, { field, result }) => {
        for (const { doc } of result) {
            (acc[doc.id] ??= []).push(field);
        }
        return acc;
    }, {});
}

function normalizeFolderConstraint(folder) {
    if (!folder || folder === "all") return null;

    const normalized = folder.trim().toLowerCase();
    if (normalized === "posts") return "post";
    if (normalized === "links") return "link";

    return normalized;
}

function search(payload) {
    const searchTerm = payload.query;
    const constrainedProperty = payload.property_constraint;
    const constrainedFolder = payload.folder_constraint;
    const normalizedFolderConstraint =
        normalizeFolderConstraint(constrainedFolder);
    const normalizedPropertyConstraint = constrainedProperty
        ?.trim()
        .toLowerCase();

    const searchArgs = {
        enrich: true,
        limit: MAX_SEARCH_RESULTS,
    };

    const rawSearchResult = index.search(searchTerm, searchArgs);
    const scopedSearchResult =
        normalizedPropertyConstraint &&
        normalizedPropertyConstraint !== "all" &&
        availableSearchConstraintFields.includes(normalizedPropertyConstraint)
            ? rawSearchResult.filter(
                  ({ field }) => field === normalizedPropertyConstraint,
              )
            : rawSearchResult;

    const uniqueIdCombos = groupByDocId(scopedSearchResult);
    console.log(JSON.stringify(uniqueIdCombos, null, 4));

    const test = scopedSearchResult
        .flatMap((item) => item.result)
        .reduce((acc, current) => {
            if (!acc.find((item) => item.id === current.id)) {
                current.doc["sourceFields"] = uniqueIdCombos[current.id];
                acc.push(current.doc);
            }
            return acc;
        }, []);

    console.log("test", JSON.stringify(test, null, 4));

    const searchResult = scopedSearchResult
        .flatMap((item) => item.result)
        .reduce((acc, current) => {
            if (!acc.find((item) => item.id === current.id)) {
                current.doc["sourceFields"] = uniqueIdCombos[current.id];
                acc.push(current.doc);
            }
            return acc;
        }, [])
        .filter((doc) => {
            if (!normalizedFolderConstraint) return true;
            return doc.folder === normalizedFolderConstraint;
        });

    //console.log("searchResult", JSON.stringify(searchResult, null, 4));

    return searchResult;
}
