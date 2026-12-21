/* Запуск застосунку: вкладки, тема, режим друку, службова перевірка. */
(function () {
    "use strict";

    const G = window.GUIDE;
    const $ = (s, r = document) => r.querySelector(s);

    const VIEWS = { qa: "#viewQA", site: "#viewSite", code: "#viewCode", ref: "#viewRef" };

    function showTab(name) {
        if (!VIEWS[name]) name = "qa";
        const leavingSite = $("#viewSite").classList.contains("active") && name !== "site";
        if (leavingSite) window.GuidePages.saveScroll();
        Object.keys(VIEWS).forEach((k) => $(VIEWS[k]).classList.toggle("active", k === name));
        document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tabName === name));
        window.GuideUI.closeExplain();
        if (name === "site") { window.GuidePages.ensureLoaded(); window.GuidePages.restoreScroll(); }
        try { history.replaceState(null, "", "#" + name); } catch (e) { /* file:// у деяких браузерах */ }
    }

    function applyTheme(theme) {
        document.documentElement.setAttribute("data-theme", theme);
        $("#themeBtn").textContent = theme === "dark" ? "☀" : "☾";
        try { localStorage.setItem("guide-theme", theme); } catch (e) { /* ігноруємо */ }
    }

    function initTheme() {
        let saved = null;
        try { saved = localStorage.getItem("guide-theme"); } catch (e) { /* ігноруємо */ }
        applyTheme(saved || "dark");
        $("#themeBtn").addEventListener("click", () => applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark"));
    }

    const FALLBACKS = [
        "Властивість або метод об'єкта: звертання через крапку.", "Шаблон для пошуку й заміни тексту",
        "Службовий символ мови.", "Елемент HTML.", "Атрибут елемента: додаткове налаштування", "CSS-властивість.",
        "Значення властивості CSS.", "Вбудована функція CSS.", "Псевдоклас: стан елемента", "Спеціальне правило CSS.",
        "Частина умови медіазапиту.", "Службовий символ CSS.", "Селектор за назвою тегу."
    ];

    /* Службова перевірка: які елементи коду ще не мають пояснення у словнику. */
    function coverage() {
        const Core = window.GuideCore;
        const missing = {};
        Object.keys(G.files).forEach((file) => {
            const model = Core.fileModel(file);
            model.lines.forEach((line, li) => {
                line.forEach((tok) => {
                    if (tok.t === "ws" || tok.t === "text" || tok.t === "com" || tok.t === "str" || tok.t === "attrstr" || tok.t === "cssvalstr") return;
                    const ex = Core.explainToken(model, tok, li);
                    const gap = (!ex.sym && !ex.ident && !["id", "fn", "key"].includes(tok.t) && !["confsec", "confkey", "confval", "confpat", "mdh", "mdcode"].includes(tok.t))
                        || (ex.sym && !ex.ident && !ex.extra.length && FALLBACKS.some((f) => (ex.sym.w || "").startsWith(f)));
                    if (gap) {
                        const k = tok.t + ":" + tok.v;
                        missing[k] = (missing[k] || 0) + 1;
                    }
                });
            });
        });
        return missing;
    }

    function init() {
        document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => showTab(t.dataset.tabName)));
        initTheme();

        if (location.hash === "#print") {
            document.body.classList.add("printing");
            document.documentElement.setAttribute("data-theme", "light"); // для друку — світла тема
        }

        const boot = document.getElementById("boot");
        window.GuidePages.renderQA();
        window.GuidePages.renderRef();
        window.GuideUI.init();
        window.GuidePages.init();

        if (boot) boot.remove();


        if (document.body.classList.contains("printing")) {
            $("#viewQA").classList.add("active");
            $("#viewRef").classList.add("active");
            return;
        }

        const start = (location.hash || "").replace("#", "");
        showTab(VIEWS[start] ? start : "site");
    }

    window.GuideApp = { showTab, coverage, init };

    init();

    if (G.warnings && G.warnings.length) console.warn("GUIDE WARN:\n" + G.warnings.join("\n"));
})();
