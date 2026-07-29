            (function () {
                var root = document.body;
                var toggle = document.getElementById("theme-toggle");
                var storageKey = "rpblog-theme";

                if (!root || !toggle) {
                    return;
                }

                function setTheme(theme) {
                    root.classList.remove("theme-light", "theme-dark");
                    root.classList.add(theme);
                    localStorage.setItem(storageKey, theme);
                    var isDark = theme === "theme-dark";
                    toggle.textContent = isDark ? "Light mode" : "Dark mode";
                    toggle.setAttribute("aria-pressed", String(isDark));
                }

                var savedTheme = localStorage.getItem(storageKey);
                if (savedTheme === "theme-light" || savedTheme === "theme-dark") {
                    setTheme(savedTheme);
                } else {
                    var prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
                    setTheme(prefersDark ? "theme-dark" : "theme-light");
                }

                toggle.addEventListener("click", function () {
                    var nextTheme = root.classList.contains("theme-dark") ? "theme-light" : "theme-dark";
                    setTheme(nextTheme);
                });
            })();
