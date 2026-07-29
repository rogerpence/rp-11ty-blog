const worker = new Worker("/scripts/search-worker.js", { type: "module" });
import { getChecked } from "./advanced-search.js";

let indexReady = false;

// console.log(flags.folders_all);
// console.log(flags.folders_posts);
// console.log(flags.folders_links);
// console.log(flags.properties_all);
// console.log(flags.properties_tags);
// console.log(flags.properties_content);
// console.log(flags.properties_title);

const dialog = document.getElementById("search-dialog");
const openButton = document.getElementById("search-open");
const closeButton = document.getElementById("search-close");
const input = document.getElementById("search-input");
const results = document.getElementById("search-results");

let searchTimeoutId = null;

function clearSearch() {
    input.value = "";
    results.innerHTML = "";
}

// Render search results.
function renderResults(docs) {
    const resultCount = docs.length;
    const resultCountTarget = document.getElementById("search-results-count");
    resultCountTarget.innerText = `  (${resultCount} hits)`;

    results.innerHTML = "";
    for (const doc of docs) {
        const excludeTags = ["posts", "links"];

        const divStart = '<div class="tags-wrapper">';
        const divEnd = "</div>";

        const tags = doc.tags.split(",");
        let tagsString = [];

        tags.forEach((tag) => {
            if (!excludeTags.includes(tag)) {
                tagsString.push(`<span class="tags-list">${tag}</span>`);
            }
        });

        const html = `<li>${divStart}<a href="${doc.url}">${doc.id} - ${doc.title}</a>${tagsString.join("")}${divEnd}</li>`;

        results.insertAdjacentHTML("beforeend", html);
    }
}

worker.addEventListener("message", (event) => {
    const { type, data } = event.data;

    if (type === "ready") {
        indexReady = true;
    } else if (type === "results") {
        renderResults(data);
    }
});

openButton.addEventListener("click", () => {
    document.body.inert = true;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    // lockDialogPosition();
    input.focus();
});

closeButton.addEventListener("click", () => {
    document.body.inert = false;
    document.body.style.overflow = "";
    dialog.close();
});

dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
        document.body.inert = false;
        document.body.style.overflow = "";
        dialog.close();
    }
});

dialog.addEventListener("close", () => {
    document.body.inert = false;
    document.body.style.overflow = "";
    clearTimeout(searchTimeoutId);
    clearSearch();
});

input.addEventListener("input", () => {
    const folder_constraint = getChecked("folder-constraint");
    const property_constraint = getChecked("property-constraint");

    const query = input.value.trim();
    results.innerHTML = "";
    if (!query || !indexReady) return;

    clearTimeout(searchTimeoutId);
    searchTimeoutId = setTimeout(() => {
        const payload = {
            query,
            folder_constraint,
            property_constraint,
        };

        worker.postMessage({ type: "search", data: { payload } });
        //        worker.postMessage({ type: "search", data: { query } });
    }, getSearchDelay(query));
});

function getSearchDelay(query) {
    if (query.length <= 2) return 250;
    if (query.length <= 5) return 180;
    if (query.length <= 10) return 120;
    return 60;
}

// Fetch posts and initialize worker
(async () => {
    const posts = await fetch("/search-index.json").then((res) => res.json());
    worker.postMessage({ type: "init", data: { posts } });
})();
