import { createHighlighter } from "shiki";

const escapeHtml = (value) =>
    value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\"/g, "&quot;")
        .replace(/'/g, "&#39;");

export default async function (eleventyConfig) {
    const shikiTheme = "github-dark";

    const shikiThemes = [
        "github-dark",
        "nord",
        "dracula-soft",
        "tokyo-night",
        "one-dark-pro",
        "night-owl",
        "plastic",
        "dracula",
    ];

    const chosenTheme = "dracula"; // or compute dynamically

    // Build the highlighter once at startup so each markdown code block can reuse it.
    const shikiHighlighter = await createHighlighter({
        //        themes: [shikiTheme],
        themes: shikiThemes,
        langs: [
            "txt",
            "bash",
            "powershell",
            "html",
            "css",
            "javascript",
            "typescript",
            "json",
            "yaml",
            "markdown",
            "sql",
            "csharp",
            "svelte",
        ],
    });

    const languageAliases = {
        js: "javascript",
        ts: "typescript",
        sh: "bash",
        shell: "bash",
        ps1: "powershell",
        yml: "yaml",
        md: "markdown",
        cs: "csharp",
        sv: "svelte",
    };

    // Plug into Eleventy's markdown-it instance so fenced code rendering uses Shiki.
    eleventyConfig.amendLibrary("md", (mdLib) => {
        const defaultLanguage = "js";
        mdLib.set({
            highlight(code, language) {
                // Default to plain text when a fence has no language tag.
                const normalized = (language || defaultLanguage).toLowerCase();
                const resolvedLanguage =
                    languageAliases[normalized] || normalized;

                try {
                    return shikiHighlighter.codeToHtml(code, {
                        lang: resolvedLanguage,
                        theme: chosenTheme,
                    });
                } catch {
                    try {
                        // Unknown language falls back to txt so rendering still succeeds.
                        return shikiHighlighter.codeToHtml(code, {
                            lang: "txt",
                            theme: chosenTheme,
                        });
                    } catch {
                        // Last-resort fallback if highlighting fails for any reason.
                        return `<pre><code>${escapeHtml(code)}</code></pre>`;
                    }
                }
            },
        });
    });

    eleventyConfig.setOutputDirectory("_site");
    eleventyConfig.addWatchTarget("./src/posts/");
    eleventyConfig.addWatchTarget("./src/links/");

    // Rebuild on CSS pipeline input/output changes so passthrough copy stays in sync.
    eleventyConfig.addWatchTarget("./src/css-dev/");
    eleventyConfig.addWatchTarget("./src/css/");
    eleventyConfig.addPassthroughCopy("./src/css");

    eleventyConfig.addPassthroughCopy({ "./src/assets/rp.svg": "/" });
    eleventyConfig.addPassthroughCopy("./src/scripts");
    eleventyConfig.addPassthroughCopy({
        "node_modules/flexsearch/dist/flexsearch.bundle.module.min.mjs":
            "scripts/flexsearch.bundle.module.min.js",
    });

    eleventyConfig.addFilter("postDateString", (dateObj) => {
        const yyyyMMDD = dateObj.toLocaleDateString("en-CA");
        return `<div class="post-date-updated">Updated on ${yyyyMMDD}</div>`;
    });

    return {
        dir: {
            input: "src",
            output: "_site",
        },
    };
}
