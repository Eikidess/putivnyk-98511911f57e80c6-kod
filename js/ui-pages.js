/* Вкладки «Питання», «Довідник» та «Сайт» (прев'ю з інспектором). */
(function () {
    "use strict";

    const G = window.GUIDE;
    const $ = (s, r = document) => r.querySelector(s);
    const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

    /* ===================== Питання ===================== */

    const qaState = { cat: "all", text: "" };

    function jumpButtons(list) {
        if (!list || !list.length) return "";
        return `<div class="where">${list.map((c, i) => `<button class="jump" data-jump='${esc(JSON.stringify({ f: c.file, a: c.at || "" }))}'>${esc(c.label || c.file)} ↗</button>`).join("")}</div>`;
    }

    function renderQA() {
        const root = $("#viewQA .page");
        const cats = G.qa;

        const chips = [`<button class="chip${qaState.cat === "all" ? " active" : ""}" data-cat="all">Усі</button>`]
            .concat(cats.map((c) => `<button class="chip${qaState.cat === c.id ? " active" : ""}" data-cat="${c.id}">${c.icon} ${esc(c.title)}</button>`)).join("");

        const q = qaState.text.trim().toLowerCase();
        let total = 0;
        const body = cats.filter((c) => qaState.cat === "all" || qaState.cat === c.id).map((c) => {
            const items = c.items.filter((it) => !q || (it.q + " " + it.short + " " + (it.body || "")).toLowerCase().includes(q));
            total += items.length;
            if (!items.length) return "";
            return `<div class="cat-title">${c.icon} ${esc(c.title)}</div>` + items.map((it) => `
                <details class="qa"${document.body.classList.contains("printing") ? " open" : ""}>
                    <summary>${it.q}</summary>
                    <div class="qa-body">
                        <div class="short"><b>Коротко (на 20 секунд):</b> ${it.short}</div>
                        ${it.story ? `<div class="story">
                            <div class="s-problem"><b>Проблема</b>${it.story.problem}</div>
                            <div class="s-cause"><b>Причина</b>${it.story.cause}</div>
                            <div class="s-fix"><b>Рішення</b>${it.story.fix}</div></div>` : ""}
                        ${it.body || ""}
                        ${jumpButtons(it.code)}
                    </div>
                </details>`).join("");
        }).join("");

        root.innerHTML = `
            <h2 class="page-title">Питання комісії</h2>
            <p class="lead">Усе, про що можуть запитати, окрім самого коду: від теми й даних до складнощів та вибору технологій. У кожної відповіді є коротка версія й кнопки, що відкривають потрібне місце в коді.</p>
            <input id="qaSearch" class="search" placeholder="Пошук по запитаннях: наприклад, «затемнення», «дані», «чому»…" value="${esc(qaState.text)}">
            <div class="chips">${chips}</div>
            ${body || `<p class="lead">Нічого не знайдено.</p>`}
            <p class="lead" style="margin-top:20px">Показано запитань: ${total}</p>`;

        const s = $("#qaSearch");
        s.addEventListener("input", (e) => {
            qaState.text = e.target.value;
            const pos = e.target.selectionStart;
            renderQA();
            const ns = $("#qaSearch");
            ns.focus();
            ns.setSelectionRange(pos, pos);
        });
    }

    /* ===================== Довідник ===================== */

    function renderRef() {
        const root = $("#viewRef .page");
        root.innerHTML = `<h2 class="page-title">Довідник</h2>
            <p class="lead">Що де лежить, чим відрізняються файли й панелі VS Code та як усе пов'язано між собою.</p>` +
            G.ref.map((s) => `<section class="ref-section" id="ref-${s.id}"><h3>${s.icon} ${esc(s.title)}</h3>${s.html}</section>`).join("");

        // підписи стовпців для вузьких екранів (таблиця перетворюється на картки)
        root.querySelectorAll("table.ref").forEach((table) => {
            const heads = Array.from(table.querySelectorAll("th")).map((th) => th.textContent);
            table.querySelectorAll("tbody tr").forEach((tr) => {
                Array.from(tr.children).forEach((td, i) => td.setAttribute("data-label", heads[i] || ""));
            });
        });
    }

    /* ===================== Сайт + інспектор ===================== */

    const PAGES = [
        { file: "index.html", label: "Пошук" },
        { file: "map.html", label: "Карта" },
        { file: "history.html", label: "Історія" },
        { file: "compare.html", label: "Порівняння" }
    ];

    const site = { page: "index.html", search: "", inspect: false, badges: false, loaded: false };

    function escAttr(s) {
        return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    }

    function svgDoc() {
        const svg = G.res["images/ukraine.svg"].replace(/<\?xml[^>]*\?>/, "").replace(/<!--[\s\S]*?-->/g, "");
        return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}svg{display:block}</style></head><body>${svg}</body></html>`;
    }

    function cssFor(path) {
        let t = G.files[path];
        t = t.replace(/url\("\.\.\/images\/background\.webp"\)/g, () => `url("${new URL("images/background.webp", document.baseURI).href}")`);
        t = t.replace(/\.suffix-map object/g, ".suffix-map iframe");
        return t;
    }

    function jsFor(path) {
        let t = G.res[path] || G.files[path];
        if (path === "js/layout.js") t = t.replace('window.location.pathname.split("/").pop() || "index.html"', '(window.__page || "index.html")');
        if (path === "js/map.js") t = t.replace("new URLSearchParams(window.location.search)", 'new URLSearchParams(window.__search || "")');
        if (path === "js/search.js") t = t.replace('window.location.href = "map.html?q=" + encodeURIComponent(surname);', 'window.__go("map.html?q=" + encodeURIComponent(surname));');
        return t.replace(/<\/script/gi, "<\\/script");
    }

    /* Скрипт, який додається всередину прев'ю: ловить кліки та описує елемент. */
    function shimMain() {
        window.__go = function (url) { parent.postMessage({ type: "nav", url: url }, "*"); };

        function describe(el) {
            var rules = [];
            function visit(list, src) {
                for (var i = 0; i < list.length; i++) {
                    var r = list[i];
                    if (r.cssRules && !r.selectorText) { visit(r.cssRules, src); continue; }
                    if (!r.selectorText) continue;
                    var ok = false;
                    try { ok = el.matches(r.selectorText); } catch (e) { ok = false; }
                    if (!ok) {
                        var stripped = r.selectorText.replace(/:(hover|focus|focus-visible|active|disabled|empty)|::[\w-]+/g, "").trim();
                        if (stripped && stripped !== r.selectorText) { try { ok = el.matches(stripped); } catch (e2) { ok = false; } }
                    }
                    if (ok) rules.push({ src: src, sel: r.selectorText });
                }
            }
            for (var s = 0; s < document.styleSheets.length; s++) {
                var sheet = document.styleSheets[s];
                var src = sheet.ownerNode && sheet.ownerNode.getAttribute("data-src");
                if (!src) continue;
                try { visit(sheet.cssRules, src); } catch (e3) { /* ігноруємо */ }
            }

            var ui = [];
            (window.__uiSels || []).forEach(function (sel, i) {
                var hit = null;
                try { hit = el.closest(sel); } catch (e4) { hit = null; }
                if (hit) {
                    var d = 0, n = el;
                    while (n && n !== hit) { n = n.parentElement; d++; }
                    ui.push({ i: i, d: d });
                }
            });
            ui.sort(function (a, b) { return a.d - b.d; });

            var path = [], node = el, k = 0;
            while (node && node.tagName && k < 4) {
                path.unshift(node.tagName.toLowerCase() + (node.id ? "#" + node.id : "") + (node.classList && node.classList[0] ? "." + node.classList[0] : ""));
                node = node.parentElement;
                k++;
            }

            return {
                tag: el.tagName.toLowerCase(),
                id: el.id || "",
                cls: (el.getAttribute("class") || "").replace(/\s+/g, " ").trim(),
                text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60),
                outer: (el.cloneNode(false).outerHTML || "").slice(0, 220),
                path: path.join(" › "),
                rules: rules,
                ui: ui.slice(0, 5)
            };
        }

        document.addEventListener("click", function (e) {
            if (window.__inspect) {
                e.preventDefault();
                e.stopPropagation();
                parent.postMessage({ type: "inspect", info: describe(e.target) }, "*");
                return;
            }
            var a = e.target.closest && e.target.closest("a[href]");
            if (a) {
                var href = a.getAttribute("href");
                if (/^(index|map|history|compare)\.html/.test(href)) {
                    e.preventDefault();
                    parent.postMessage({ type: "nav", url: href }, "*");
                }
            }
        }, true);

        window.addEventListener("message", function (e) {
            if (e.data && e.data.type === "mode") window.__inspect = e.data.on;
            if (e.data && e.data.type === "badges") { window.__badges = e.data.on; lastSig = ""; layoutBadges(); }
        });

        /* ---- кнопки «код» біля елементів сторінки ---- */
        var layer = null, lastSig = "", rebuildTimer = null;
        var SVGNS = "http://www.w3.org/2000/svg";
        var UNIT = { H1: 1, A: 1, BUTTON: 1, INPUT: 1, SELECT: 1, TEXTAREA: 1, OBJECT: 1, IFRAME: 1, SUMMARY: 1 };
        var BOX = { FORM: 1, NAV: 1, HEADER: 1, SECTION: 1, ARTICLE: 1, ASIDE: 1 };
        /* повторювані елементи: кожен має свою кнопку, а усі однакові підсвічуються разом */
        var REPT = { chip: 1, tile: 1, pill: 1, seg: 1, tick: 1, "name-tag": 1, "change-card": 1, "modern-card": 1, match: 1, "bar-row": 1, kpi: 1, "flip-card": 1, "legend-item": 1, "finder-card": 1 };
        /* унікальні складові сторінки: діаграми, сітки, панелі */
        var UNIQT = { "story-block": 1, "step-nav": 1, timeline: 1, formula: 1, "region-insight": 1, chart: 1, legend: 1, "names-panel": 1, "kpi-grid": 1, "flip-grid": 1, "tile-grid": 1, "modern-grid": 1, "donut-wrap": 1, builder: 1, "map-block": 1, "map-wrap": 1, "tile-detail": 1, "suffix-map": 1, "search-card": 1 };
        var groupsList = [], activeGroup = null, clearTimer = null, momentBtns = [];

        function tok(el, table) {
            var c = el.getAttribute && el.getAttribute("class");
            if (!c) return "";
            var p = c.split(/\s+/);
            for (var i = 0; i < p.length; i++) if (table[p[i]] === 1) return p[i];
            return "";
        }

        function isUnit(el) {
            var tag = el.tagName;
            if (!tag) return "";
            if (el.closest("#__cb_layer")) return "";
            if (el.namespaceURI === SVGNS) {
                if (tag.toLowerCase() === "svg" && el.parentNode && el.parentNode.namespaceURI !== SVGNS && el.getBoundingClientRect().width >= 60) return "leaf";
                return "";
            }
            if (UNIT[tag]) return "leaf";
            if (BOX[tag]) return "box";
            if (tag === "DIV" && el.id && /(map-block|info-block|compareRoot)/.test(el.id + " " + el.className)) return "box";
            var w = el.getBoundingClientRect();
            if (tok(el, REPT) && w.width > 30 && w.height > 14) return "leaf";
            if (tok(el, UNIQT) && w.width > 60) return "leaf";
            if (/^(catChart|sufChart|stackChart|donutWrap|kpis|catLegend|stackLegend|namesPanel|mapChips|rootChips|suffixChips)$/.test(el.id || "") && w.width > 60) return "leaf";
            return "";
        }

        function collect() {
            var all = document.body.querySelectorAll("*");
            var res = [], accepted = [], parents = [], groups = {};
            for (var i = 0; i < all.length; i++) {
                var el = all[i];
                var kind = isUnit(el);
                if (!kind) continue;
                var r = el.getBoundingClientRect();
                if (r.width < 10 || r.height < 10) continue;
                var cs = getComputedStyle(el);
                if (cs.visibility === "hidden" || cs.display === "none") continue;
                var par = el.parentElement;
                if (par && accepted.indexOf(par) !== -1) {
                    var pr = par.getBoundingClientRect();
                    if (Math.abs(r.top - pr.top) < 5 && Math.abs(r.right - pr.right) < 5) continue;
                }
                var pi = parents.indexOf(par);
                if (pi < 0) { parents.push(par); pi = parents.length - 1; }
                var rt = tok(el, REPT);
                var gk = rt ? rt + "|" + pi : (/^(A|BUTTON|INPUT)$/.test(el.tagName) ? el.tagName + "|" + pi + "|" + (el.getAttribute("class") || "") : "");
                var item = { el: el, r: r, kind: kind, gk: gk, g: null, idx: 0 };
                if (gk) {
                    groups[gk] = groups[gk] || { members: [] };
                    item.g = groups[gk];
                    item.idx = item.g.members.length;
                    item.g.members.push(item);
                }
                accepted.push(el);
                res.push(item);
            }
            return res;
        }

        function setOutline(el, mode) {
            if (el.__o === undefined) el.__o = el.style.outline;
            el.style.outline = mode === "strong" ? "2px solid #2563eb" : "2px solid rgba(37,99,235,.34)";
        }
        function resetOutline(el) {
            if (el.__o !== undefined) { el.style.outline = el.__o; el.__o = undefined; }
        }
        function clearActive() {
            clearTimeout(clearTimer);
            if (!activeGroup) return;
            activeGroup.forEach(function (m) {
                resetOutline(m.el);
                if (m.small && m.btn) { m.btn.style.opacity = "0"; m.btn.style.pointerEvents = "none"; }
                else if (m.btn) m.btn.style.opacity = ".88";
            });
            activeGroup = null;
        }
        function activate(m) {
            clearTimeout(clearTimer);
            var list = m.g ? m.g.members : [m];
            if (activeGroup !== list) { clearActive(); activeGroup = list; }
            list.forEach(function (x) {
                setOutline(x.el, x === m ? "strong" : "dim");
                if (x.btn) { x.btn.style.opacity = x === m ? "1" : (x.small ? ".8" : ".88"); x.btn.style.pointerEvents = "auto"; }
            });
        }
        function leaveSoon() {
            clearTimeout(clearTimer);
            clearTimer = setTimeout(clearActive, 320);
        }

        document.addEventListener("mouseover", function (e) {
            if (!window.__badges || window.__inspect || !e.target || !e.target.closest) return;
            if (e.target.closest("#__cb_layer")) return;
            for (var mi = 0; mi < momentBtns.length; mi++) {
                var mbn = momentBtns[mi];
                if (mbn.always) continue;
                var on = mbn.el.contains(e.target);
                mbn.btn.style.opacity = on ? ".92" : "0";
                mbn.btn.style.pointerEvents = on ? "auto" : "none";
            }
            for (var g = 0; g < groupsList.length; g++) {
                var ms = groupsList[g].members;
                for (var k = 0; k < ms.length; k++) if (ms[k].el.contains(e.target)) { activate(ms[k]); return; }
            }
            leaveSoon();
        }, true);

        function layoutBadges() {
            if (!window.__badges) { if (layer) layer.innerHTML = ""; lastSig = ""; clearActive(); return; }
            if (!layer || !layer.isConnected) {
                layer = document.createElement("div");
                layer.id = "__cb_layer";
                layer.setAttribute("style", "position:absolute;left:0;top:0;width:0;height:0;z-index:2147483000;pointer-events:none");
                document.body.appendChild(layer);
            }
            var sx = window.pageXOffset, sy = window.pageYOffset;
            var items = collect();
            var placed = [];
            var specs = [];
            for (var i = 0; i < items.length; i++) {
                var it = items[i];
                var r = it.r;
                var isBox = it.kind === "box";
                var small = !!(it.g && it.g.members.length > 1 && it.idx > 0);
                var w = small ? 30 : (isBox ? 58 : 50), h = small ? 16 : 20;
                var x = isBox ? Math.max(2, r.left + sx + 6) : Math.max(2, r.right + sx - w - 6);
                var y = r.top + sy - (small ? 6 : 8);
                if (!small) {
                    var tries = 0;
                    while (tries < 6) {
                        var hit = false;
                        for (var k = 0; k < placed.length; k++) {
                            var q = placed[k];
                            if (x < q.x + q.w + 2 && x + w + 2 > q.x && y < q.y + q.h + 2 && y + h + 2 > q.y) { hit = true; break; }
                        }
                        if (!hit) break;
                        y += h + 3;
                        tries++;
                    }
                    placed.push({ x: x, y: y, w: w, h: h });
                }
                it.x = Math.round(x); it.y = Math.round(y); it.w = w; it.h = h; it.small = small; it.box = isBox;
                specs.push(it);
            }
            var mspecs = [];
            (window.__momentSels || []).forEach(function (ms) {
                var els;
                try { els = document.querySelectorAll(ms.sel); } catch (err) { return; }
                var cnt = 0;
                for (var q = 0; q < els.length && cnt < 6; q++) {
                    var me = els[q];
                    var mr = me.getBoundingClientRect();
                    if (mr.width < 60 || mr.height < 30 || getComputedStyle(me).visibility === "hidden") continue;
                    cnt++;
                    mspecs.push({ el: me, g: ms.g, label: ms.label, always: ms.always, x: Math.round(Math.max(2, mr.right + sx - 100)), y: Math.round(mr.bottom + sy - 26) });
                }
            });
            var sig = specs.map(function (b) { return b.x + "," + b.y + (b.small ? "s" : ""); }).join(";") + "|" + mspecs.map(function (b) { return b.g + b.x + "," + b.y; }).join(";");
            if (sig === lastSig) return;
            lastSig = sig;
            clearActive();
            layer.innerHTML = "";
            momentBtns = [];
            mspecs.forEach(function (ms) {
                var mb = document.createElement("button");
                mb.type = "button";
                mb.className = "__cb";
                mb.textContent = "❓ де в коді?";
                mb.title = "Запитання комісії про: " + (ms.label || "цей елемент");
                mb.setAttribute("style", "position:absolute;left:" + ms.x + "px;top:" + ms.y + "px;width:94px;height:20px;padding:0;margin:0;border:0;border-radius:10px;background:#ea580c;color:#fff;font:700 10.5px/20px system-ui,sans-serif;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.35);text-align:center;white-space:nowrap;transition:opacity .15s;pointer-events:" + (ms.always ? "auto" : "none") + ";opacity:" + (ms.always ? ".92" : "0"));
                mb.addEventListener("click", function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    parent.postMessage({ type: "moments", g: ms.g }, "*");
                }, true);
                layer.appendChild(mb);
                momentBtns.push({ el: ms.el, btn: mb, always: ms.always });
            });
            var seenG = [];
            specs.forEach(function (b) {
                var btn = document.createElement("button");
                btn.type = "button";
                btn.className = "__cb";
                b.btn = btn;
                var n = b.g ? b.g.members.length : 1;
                btn.textContent = b.small ? "</>" : (b.box ? "</> блок" : (n > 1 ? "</> код ×" + n : "</> код"));
                btn.title = n > 1
                    ? "Код цього елемента. Таких однакових на сторінці: " + n + " — наведіть мишку, щоб побачити їх усі (вони підсвітяться блідіше)."
                    : "Показати код цього елемента";
                btn.setAttribute("style", "position:absolute;pointer-events:" + (b.small ? "none" : "auto") + ";left:" + b.x + "px;top:" + b.y + "px;width:" + b.w + "px;height:" + b.h + "px;padding:0;margin:0;border:0;border-radius:10px;background:" + (b.box ? "#7c3aed" : "#2563eb") + ";color:#fff;font:700 " + (b.small ? "9.5px/16px" : "10.5px/20px") + " system-ui,sans-serif;letter-spacing:0;cursor:pointer;opacity:" + (b.small ? "0" : ".88") + ";box-shadow:0 1px 4px rgba(0,0,0,.35);text-align:center;white-space:nowrap;transition:opacity .15s");
                btn.addEventListener("mouseenter", function () { activate(b); });
                btn.addEventListener("mouseleave", leaveSoon);
                btn.addEventListener("click", function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    clearActive();
                    var info = describe(b.el);
                    if (n > 1) info.group = { n: n, i: b.idx + 1, cls: tok(b.el, REPT) };
                    parent.postMessage({ type: "showcode", info: info }, "*");
                }, true);
                layer.appendChild(btn);
                if (b.g && seenG.indexOf(b.g) < 0) seenG.push(b.g);
            });
            groupsList = seenG;
        }

        function scheduleLayout() {
            clearTimeout(rebuildTimer);
            rebuildTimer = setTimeout(layoutBadges, 120);
        }
        window.addEventListener("resize", scheduleLayout);
        window.addEventListener("load", scheduleLayout);
        document.addEventListener("transitionend", scheduleLayout, true);
        document.addEventListener("animationend", scheduleLayout, true);
        new MutationObserver(function (muts) {
            for (var i = 0; i < muts.length; i++) if (!muts[i].target.closest || !muts[i].target.closest("#__cb_layer")) { scheduleLayout(); return; }
        }).observe(document.documentElement, { childList: true, subtree: true });
        setInterval(layoutBadges, 900);
        setTimeout(layoutBadges, 300);


        function hook(frame) {
            try {
                var d = frame.contentDocument;
                if (!d || d.__hooked) return;
                d.__hooked = true;
                d.addEventListener("click", function (e) {
                    if (!window.__inspect) return;
                    e.preventDefault();
                    e.stopPropagation();
                    var t = e.target;
                    parent.postMessage({ type: "inspect", info: { tag: (t.tagName || "path").toLowerCase(), id: t.id || "", cls: "", text: "", outer: (t.cloneNode(false).outerHTML || "").slice(0, 220), path: "svg › path#" + (t.id || ""), rules: [], ui: [], map: frame.id } }, "*");
                }, true);
            } catch (err) { /* ігноруємо */ }
        }
        setInterval(function () { document.querySelectorAll("iframe").forEach(hook); }, 400);

        /* що зараз у середині екрана: повідомляє путівнику групи запитань для бокової панелі */
        var LOW = { reveal: 1, phone: 1, nav: 1, theme: 1, stepnav: 1 };
        var lastView = "";
        function reportView() {
            var sels = window.__momentSels || [];
            var vh = window.innerHeight, top = vh * 0.2, bot = vh * 0.8;
            var best = {};
            sels.forEach(function (s) {
                var els;
                try { els = document.querySelectorAll(s.sel); } catch (e) { return; }
                for (var i = 0; i < els.length; i++) {
                    var r = els[i].getBoundingClientRect();
                    if (r.width < 40 || r.height < 20) continue;
                    var ov = Math.min(r.bottom, bot) - Math.max(r.top, top);
                    if (ov <= 0) continue;
                    if (LOW[s.g]) continue;
                    var val = ov * (0.5 + 0.5 * ov / Math.max(r.height, 1));
                    if (!best[s.g] || val > best[s.g]) best[s.g] = val;
                }
            });
            var gs = Object.keys(best).sort(function (a, b) { return best[b] - best[a]; });
            var sig = gs.join(",");
            if (sig === lastView) return;
            lastView = sig;
            parent.postMessage({ type: "viewing", gs: gs }, "*");
        }
        window.addEventListener("scroll", reportView, true);
        window.addEventListener("resize", reportView);
        setInterval(reportView, 700);
        setTimeout(reportView, 400);
    }

    /* ---------- запитання комісії «де в коді …?» ---------- */

    const MOMENT_GROUPS = {
        map: ["Карта України (розфарбування)", "map.html"],
        mapname: ["Назва області над картою", "map.html"],
        mapinfo: ["Панель відомостей справа", "map.html"],
        mapsearch: ["Пошук прізвища на «Карті»", "map.html"],
        sufmap: ["Карта суфіксів", "history.html"],
        flip: ["Картки, що перевертаються", "history.html"],
        tabs: ["Вкладки", "history.html"],
        stage: ["Повзунок етапів", "history.html"],
        builder: ["Конструктор прізвища", "history.html"],
        tiles: ["Плитки-прізвища", "history.html"],
        stepnav: ["Меню кроків і прокрутка", "history.html"],
        reveal: ["Поява блоків", "history.html"],
        kpi: ["Показники (числа)", "compare.html"],
        bars: ["Діаграми зі смугами", "compare.html"],
        stack: ["Складена смуга", "compare.html"],
        donut: ["Кільцева діаграма", "compare.html"],
        match: ["Спільні прізвища", "compare.html"],
        ftitle: ["Тема, автор, клас, заклад", "index.html"],
        fintro: ["Опис сайту", "index.html"],
        finder: ["Поле пошуку й кнопка", "index.html"],
        fcards: ["Картки переходу", "index.html"],
        theme: ["Перемикач теми", "*"],
        nav: ["Шапка й меню", "*"],
        phone: ["Підлаштування під телефон", "*"],
        proj: ["Структура проєкту: папки й файли", "*"],
        dat: ["Набір даних і його файли", "*"],
        cssf: ["CSS: файли, теми, медіазапити", "*"],
        algoS: ["Алгоритми пошуку", "index.html"],
        algoM: ["Алгоритми карти", "map.html"],
        algoH: ["Алгоритми «Історії»", "history.html"],
        algoC: ["Алгоритми «Порівняння»", "compare.html"],
        algoX: ["Спільні алгоритми й перевірка даних", "*"]
    };

    function algosPanel() {
        const groups = Object.keys(MOMENT_GROUPS).filter((g) => /^algo/.test(g));
        const body = `<div class="ex-sec"><p>Усі алгоритми й формули сайту. Формули з документації в коді позначені коментарем «формула (2.x)», решта алгоритмів — звичайний код без окремих позначок. Натисніть назву — відкрию рядок із повним поясненням.</p></div>` + groups.map((g) => {
            const list = (G.algos || []).filter((a) => a.grp === g);
            return `<div class="ex-sec"><h4>${esc(MOMENT_GROUPS[g][0])}</h4><ul class="kwlist">${list.map((a) => `<li><a class="xref" href="#" data-moment="${a.mi}">${esc(a.id)}${a.doc ? " " + esc(a.doc) : ""} · ${esc(a.title)} ↗</a><br><small class="algo-mini">${esc(a.formula)}</small></li>`).join("")}</ul></div>`;
        }).join("");
        window.GuideUI.panel("Усі алгоритми й формули", "Де в коді, навіщо і звідки виведені", body, []);
    }

    function momentOnPage(g, page) {
        const d = MOMENT_GROUPS[g];
        return !!d && (d[1] === "*" || d[1] === page);
    }

    function momentsPanel(g) {
        const d = MOMENT_GROUPS[g];
        if (!d) return;
        const list = (G.moments || []).map((m, i) => ({ m, i })).filter((x) => x.m.g === g);
        const body = `<div class="ex-sec"><h4>Де в коді …? (натисніть запитання — відкрию точний рядок)</h4><ul class="kwlist">${list.map((x) => `<li><a class="xref" href="#" data-moment="${x.i}">${esc(x.m.q)} ↗</a><br><small style="color:var(--muted)">${esc(x.m.file)}</small></li>`).join("")}</ul></div>`;
        window.GuideUI.panel(d[0], "Запитання, які може поставити комісія", body, []);
    }

    function renderMomentBar() {
        const bar = $("#momentBar");
        if (!bar) return;
        const groups = Object.keys(MOMENT_GROUPS).filter((g) => !/^algo/.test(g) && momentOnPage(g, site.page) && (G.moments || []).some((m) => m.g === g));
        const algoGroups = Object.keys(MOMENT_GROUPS).filter((g) => /^algo/.test(g) && momentOnPage(g, site.page) && (G.moments || []).some((m) => m.g === g));
        const quick = (g) => (G.moments || []).map((m, i) => ({ m, i })).filter((x) => x.m.g === g).slice(0, 7);
        bar.innerHTML = `<span class="mb-title">Комісія може спитати «де в коді …?»</span>` + groups.map((g) => {
            const q = g === "map" || g === "sufmap" ? quick(g).map((x) => `<a class="mchip" href="#" data-moment="${x.i}" title="${esc(x.m.q)}">${esc(x.m.short)}</a>`).join("") : "";
            return `<span class="mgroup"><button class="mchip all" data-mgroup="${g}">❓ ${esc(MOMENT_GROUPS[g][0])}</button>${q}</span>`;
        }).join("") + algoGroups.map((g) => `<span class="mgroup"><button class="mchip all alg" data-mgroup="${g}">📐 ${esc(MOMENT_GROUPS[g][0])}</button></span>`).join("") + `<span class="mgroup"><button class="mchip all alg" data-algos="1">📐 Усі алгоритми й формули</button></span>`;
    }

    /* ---------- бокова панель: запитання до того, що зараз на екрані ---------- */

    const ALGO_OF_PAGE = { "index.html": "algoS", "map.html": "algoM", "history.html": "algoH", "compare.html": "algoC" };

    function sideItem(x, open) {
        const m = x.m;
        const tell = window.GuideUI.tellList(m);
        const k = window.GuideUI.fileKind(m.file);
        return `<details class="sq"${open ? " open" : ""}><summary>${esc(m.q)} <span class="ftag ${k[1]}">${k[0]}</span></summary>
            <div class="sq-body"><p class="sq-say">${esc(window.GuideUI.sayFor(m))}</p>
            ${tell.length ? `<ul class="sq-tell">${tell.map((z) => `<li>${esc(z)}</li>`).join("")}</ul>` : ""}
            <button class="jump" data-moment="${x.i}">Показати код і відповідь ↗</button></div></details>`;
    }

    function renderSideQ(gs) {
        const box = $("#sideQ");
        if (!box) return;
        const groups = (gs || []).filter((g) => MOMENT_GROUPS[g] && (G.moments || []).some((m) => m.g === g));
        const algo = ALGO_OF_PAGE[site.page];
        const algoBtn = algo ? `<button class="jump sq-algo" data-mgroup="${algo}">📐 Формули й алгоритми цієї сторінки</button>` : "";
        if (!groups.length) {
            box.innerHTML = `<div class="sq-title">Питання комісії поруч із екраном</div><p class="sq-hint">Прокручуйте сторінку: тут з'являтимуться запитання до того блока, який зараз посередині екрана.</p>${algoBtn}`;
            return;
        }
        const list = (g) => (G.moments || []).map((m, i) => ({ m, i })).filter((x) => x.m.g === g);
        const main = groups[0];
        let html = `<div class="sq-title">Зараз на екрані</div><h3 class="sq-group">${esc(MOMENT_GROUPS[main][0])}</h3>`
            + list(main).map((x, i) => sideItem(x, i === 0)).join("");
        groups.slice(1, 3).forEach((g) => {
            html += `<details class="sq-more"><summary>Також поруч: ${esc(MOMENT_GROUPS[g][0])} (${list(g).length})</summary>${list(g).map((x) => sideItem(x, false)).join("")}</details>`;
        });
        box.innerHTML = html + algoBtn;
        box.scrollTop = 0;
    }

    function buildPage() {
        let html = G.files[site.page];
        html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (m, href) => `<style data-src="${href}">${cssFor(href)}</style>`);
        html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => `<script data-src="${src}">${jsFor(src)}<\/script>`);
        html = html.replace(/<object id="(ukraineMap|suffixMap)"[^>]*><\/object>/g, (m, id) => `<iframe id="${id}" title="Карта України" frameborder="0" srcdoc="${escAttr(svgDoc())}"></iframe>`);
        const sels = G.uimap.map((u) => u.sel);
        const msels = (G.momentSels || []).filter((s) => momentOnPage(s.g, site.page)).map((s) => ({ g: s.g, sel: s.sel, always: s.always, label: (MOMENT_GROUPS[s.g] || [""])[0] }));
        const shim = `<script>window.__page=${JSON.stringify(site.page)};window.__search=${JSON.stringify(site.search)};window.__inspect=${site.inspect};window.__badges=${site.badges};window.__uiSels=${JSON.stringify(sels)};window.__momentSels=${JSON.stringify(msels)};(${shimMain.toString()})();<\/script>`;
        return html.replace("<head>", () => "<head>" + shim);
    }

    /* позиція прокрутки сайту: браузер скидає її, коли вкладку ховають, тому запам'ятовуємо самі */
    function saveScroll() {
        const f = $("#siteFrame");
        const w = f && f.contentWindow;
        if (w && w.document && w.document.readyState !== "loading") site.scrollY = w.pageYOffset || 0;
    }

    function restoreScroll() {
        const y = site.scrollY || 0;
        if (!y) return;
        const apply = () => {
            const f = $("#siteFrame");
            const w = f && f.contentWindow;
            if (w) w.scrollTo({ top: y, behavior: "instant" });
        };
        requestAnimationFrame(() => { apply(); setTimeout(apply, 120); setTimeout(apply, 400); });
    }

    function loadSite() {
        site.scrollY = 0;
        renderSideQ([]);
        $("#siteFrame").srcdoc = buildPage();
        renderMomentBar();
        document.querySelectorAll("#sitePages .chip").forEach((b) => b.classList.toggle("active", b.dataset.page === site.page));
    }

    function setInspect(on) {
        site.inspect = on;
        const btn = $("#inspectBtn");
        btn.classList.toggle("on", on);
        btn.textContent = on ? "🔍 Інспектор увімкнено" : "🔍 Увімкнути інспектор";
        $("#siteHint").textContent = on
            ? "Клацніть по будь-якому місцю сайту: покажу, який HTML, CSS і JavaScript за це відповідають."
            : "Гортайте сайт: справа одразу з'являються запитання комісії до того блока, що зараз на екрані. Позначки «</> код» на самому сайті за потреби вмикаються кнопкою зверху.";
        const w = $("#siteFrame").contentWindow;
        if (w) w.postMessage({ type: "mode", on }, "*");
    }

    /* ---------- пошук коду для елемента ---------- */

    const cssIndexCache = {};

    function cssIndex(path) {
        if (cssIndexCache[path]) return cssIndexCache[path];
        const text = G.files[path].replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
        const idx = {};
        let buf = "";
        let bufLine = -1;
        let line = 0;
        let inRule = false;
        for (const ch of text) {
            if (ch === "\n") { line++; if (!inRule && buf) buf += " "; continue; }
            if (!inRule) {
                if (ch === "{") {
                    const s = buf.trim();
                    if (!s.startsWith("@")) { idx[s.replace(/\s+/g, "")] = bufLine; inRule = true; }
                    buf = ""; bufLine = -1;
                } else if (ch === "}" || ch === ";") { buf = ""; bufLine = -1; }
                else { if (buf === "" && /\S/.test(ch)) bufLine = line; buf += ch; }
            } else if (ch === "}") inRule = false;
        }
        cssIndexCache[path] = idx;
        return idx;
    }

    function findHtml(info) {
        const scripts = [...G.files[site.page].matchAll(/<script src="(js\/[^"]+)"/g)].map((m) => m[1]);
        const files = [site.page].concat(scripts);
        const classes = info.cls ? info.cls.split(" ").sort((a, b) => b.length - a.length) : [];
        for (const f of files) {
            const lines = G.files[f].split("\n");
            if (info.id) {
                const i = lines.findIndex((l) => l.includes(`id="${info.id}"`));
                if (i >= 0) return { file: f, line: i, how: `id="${info.id}"` };
            }
            for (const c of classes) {
                const re = new RegExp(`class="[^"]*\\b${c.replace(/[-]/g, "\\-")}\\b`);
                const i = lines.findIndex((l) => re.test(l));
                if (i >= 0) return { file: f, line: i, how: `class="… ${c} …"` };
            }
        }
        if (!info.id && !classes.length) {
            const lines = G.files[site.page].split("\n");
            const i = lines.findIndex((l) => l.includes("<" + info.tag));
            if (i >= 0) return { file: site.page, line: i, how: `тег <${info.tag}>` };
        }
        return null;
    }

    function inspectPanel(info, jump) {
        const html = findHtml(info);
        const uis = (info.ui || []).map((u) => G.uimap[u.i]).filter(Boolean);
        if (info.map) uis.unshift(G.uimap.find((u) => u.sel === "#" + info.map) || G.uimap[0]);

        let body = "";

        if (info.group) {
            body += `<div class="ex-sec rep-note"><h4>Повторюваний елемент: ${info.group.n} однакових</h4><p>На цій сторінці таких елементів <b>${info.group.n}</b>; ви обрали №${info.group.i}. Усі вони збудовані <b>одним і тим самим кодом</b> (один шаблон у скрипті й одне правило в CSS), тому розбір нижче підходить кожному з них. Відрізняється лише вміст: текст, число або колір, які підставляє скрипт. На сайті всі однакові елементи підсвічуються блідо-синім, а обраний — яскраво-синім.</p></div>`;
        }

        if (uis.length) {
            const u = uis[0];
            body += `<div class="ex-sec"><h4>Що це за елемент</h4><p><b>${esc(u.title)}</b></p><p>${u.what}</p>${u.why ? `<div class="why"><span class="lbl">Чому так</span><br>${u.why}</div>` : ""}</div>`;
        } else {
            body += `<div class="ex-sec"><h4>Що це за елемент</h4><p>Звичайний елемент сторінки. Нижче — де він створений і як оформлений.</p></div>`;
        }

        const dd = uis.length && (G.uimapDeep || {})[uis[0].sel];
        if (dd) {
            body += `<div class="ex-sec"><h4>Як це працює — розбір для комісії</h4>${(dd.layers || []).map((l) => `<p><b>${l[0]}</b> ${window.GuideUI.autoLink(window.GuideUI.xref(l[1]))}</p>`).join("")}`
                + (dd.analogy ? `<div class="alt" style="margin-top:8px"><span class="lbl">Аналогія з життя</span><br>${dd.analogy}</div>` : "")
                + (dd.see && dd.see.length ? `<div class="see" style="margin-top:8px"><span class="lbl">Де цей код у проєкті (натисніть, щоб перейти)</span><ul class="kwlist">${dd.see.map((x) => `<li>${window.GuideUI.xref(`[[J:${x[1]}|${x[2]}|${x[0]}]]`)} <span style="color:var(--muted)">— ${x[3] || ""}</span></li>`).join("")}</ul></div>` : "")
                + (dd.ask || []).map((x) => `<div class="ask" style="margin-top:8px"><span class="lbl">Можливе запитання комісії</span><br><b>${x[0]}</b><br>${window.GuideUI.autoLink(window.GuideUI.xref(x[1]))}</div>`).join("")
                + `</div>`;
        }

        const mg = [];
        (G.momentSels || []).forEach((s) => {
            const ok = s.sel.charAt(0) === "#" ? s.sel.slice(1) === info.id : s.sel.charAt(0) === "." ? (" " + info.cls + " ").includes(" " + s.sel.slice(1) + " ") : s.sel === info.tag;
            if (ok || (info.map && s.g === (info.map === "suffixMap" ? "sufmap" : "map"))) { if (mg.indexOf(s.g) < 0) mg.push(s.g); }
        });
        mg.forEach((g) => {
            const list = (G.moments || []).map((m, i) => ({ m, i })).filter((x) => x.m.g === g);
            body += `<div class="ex-sec"><h4>Що ще можуть спитати: ${esc(MOMENT_GROUPS[g][0])}</h4><ul class="kwlist">${list.map((x) => `<li><a class="xref" href="#" data-moment="${x.i}">${esc(x.m.q)} ↗</a></li>`).join("")}</ul></div>`;
        });

        const btns = [];
        const addBtn = (label, fn) => { btns.push({ label, fn }); return btns.length - 1; };

        let htmlBlock = "";
        if (html) {
            const k = addBtn(`${html.file} · рядок ${html.line + 1}`, () => window.GuideUI.openCode(html.file, null, { line: html.line }));
            htmlBlock = `<div class="ex-sec"><h4>HTML: де створено</h4><p>Знайдено за <code>${esc(html.how)}</code>.</p><div class="ex-btns"><button class="jump" data-ex-btn="${k}">${esc(html.file)} · рядок ${html.line + 1} ↗</button></div></div>`;
        } else if (info.map) {
            htmlBlock = `<div class="ex-sec"><h4>HTML: де створено</h4><p>Області карти — це елементи <code>&lt;path id="UA-…"&gt;</code> усередині файлу images/ukraine.svg (SVG-малюнок).</p></div>`;
        }

        const seen = {};
        const cssItems = [];
        (info.rules || []).forEach((r) => {
            if (!G.files[r.src]) return;
            const idx = cssIndex(r.src)[r.sel.replace(/\s+/g, "")];
            const key = r.src + "|" + r.sel;
            if (idx === undefined || seen[key]) return;
            seen[key] = true;
            cssItems.push({ src: r.src, sel: r.sel, line: idx });
        });
        cssItems.sort((a, b) => (/[.#]/.test(b.sel) ? 1 : 0) - (/[.#]/.test(a.sel) ? 1 : 0));
        let cssBlock = "";
        if (cssItems.length) {
            const shown = cssItems.slice(0, 8);
            cssBlock = `<div class="ex-sec"><h4>CSS: що його оформлює (${cssItems.length})</h4><div class="ex-btns">${shown.map((c) => {
                const k = addBtn(`${c.src} · ${c.sel}`, () => window.GuideUI.openCode(c.src, null, { line: c.line }));
                return `<button class="jump" data-ex-btn="${k}">${esc(c.src.split("/").pop())} · ${esc(c.sel.length > 38 ? c.sel.slice(0, 36) + "…" : c.sel)} ↗</button>`;
            }).join("")}</div>${cssItems.length > shown.length ? `<p style="color:var(--muted);font-size:13px">…ще ${cssItems.length - shown.length} правил(а), що збігаються з елементом.</p>` : ""}</div>`;
        }

        const targets = [];
        uis.forEach((u) => (u.targets || []).forEach((t) => { if (!targets.some((x) => x.file === t.file && x.at === t.at)) targets.push(t); }));
        let jsBlock = "";
        if (targets.length) {
            jsBlock = `<div class="ex-sec"><h4>JavaScript: що з ним відбувається</h4><div class="ex-btns">${targets.map((t) => {
                const k = addBtn(`${t.file} · ${t.label}`, () => window.GuideUI.openCode(t.file, t.at));
                return `<button class="jump" data-ex-btn="${k}">${esc(t.file.split("/").pop())} · ${esc(t.label)} ↗</button>`;
            }).join("")}</div></div>`;
        }

        const backK = addBtn("← До сайту", () => window.GuideApp.showTab("site"));
        body += htmlBlock + cssBlock + jsBlock;
        body += `<div class="ex-sec"><h4>Елемент у DOM</h4><p class="mono" style="font-size:12.5px;word-break:break-all">${esc(info.path)}</p><p class="mono" style="font-size:12.5px;word-break:break-all;color:var(--muted)">${esc(info.outer)}</p></div>`;

        body += `<div class="ex-sec"><div class="ex-btns"><button class="jump" data-ex-btn="${backK}">← Повернутись до сайту</button></div></div>`;
        const title = info.tag === "path" && info.map ? "Область карти" : `<${info.tag}>`;
        if (jump && html) {
            window.GuideUI.openCode(html.file, null, { line: html.line });
            setTimeout(() => window.GuideUI.panel(title, "Показати код · " + html.file + " · рядок " + (html.line + 1), body, btns), 150);
        } else if (jump && !html && info.map) {
            window.GuideUI.openCode("images/ukraine.svg", "<path");
            setTimeout(() => window.GuideUI.panel(title, "Показати код · images/ukraine.svg", body, btns), 150);
        } else window.GuideUI.panel(title, "Інспектор сайту", body, btns);
    }

    function init() {
        $("#viewSite").innerHTML = `
            <div class="site-bar">
                <div class="chips" id="sitePages" style="margin:0">${PAGES.map((p) => `<button class="chip" data-page="${p.file}">${p.label}</button>`).join("")}</div>
                <button class="toggle" id="badgeBtn">&lt;/&gt; Позначки на сайті: вимкнено</button>
                <button class="toggle" id="inspectBtn"></button>
                <button class="toggle on" id="sideBtn">Панель «де в коді» справа: показана</button>
                <button class="toggle" id="groupsBtn">Усі групи запитань ▾</button>
                <div class="hint" id="siteHint"></div>
            </div>
            <div class="moment-bar" id="momentBar" hidden></div>
            <div class="site-main"><iframe id="siteFrame" title="Прев'ю сайту"></iframe><aside id="sideQ" class="sideq"></aside></div>`;
        renderSideQ([]);

        $("#momentBar").addEventListener("click", (e) => {
            if (e.target.closest("[data-algos]")) { algosPanel(); return; }
            const b = e.target.closest("[data-mgroup]");
            if (b) momentsPanel(b.dataset.mgroup);
        });

        $("#sitePages").addEventListener("click", (e) => {
            const b = e.target.closest("[data-page]");
            if (!b) return;
            site.page = b.dataset.page;
            site.search = "";
            loadSite();
        });
        $("#inspectBtn").addEventListener("click", () => setInspect(!site.inspect));
        $("#sideBtn").addEventListener("click", () => {
            const on = !$("#sideBtn").classList.contains("on");
            $("#sideBtn").classList.toggle("on", on);
            $("#sideBtn").textContent = on ? "Панель «де в коді» справа: показана" : "Панель «де в коді» справа: схована";
            $("#sideQ").style.display = on ? "" : "none";
        });
        $("#groupsBtn").addEventListener("click", () => {
            const bar = $("#momentBar");
            bar.hidden = !bar.hidden;
            $("#groupsBtn").classList.toggle("on", !bar.hidden);
            $("#groupsBtn").textContent = bar.hidden ? "Усі групи запитань ▾" : "Усі групи запитань ▴";
        });
        $("#badgeBtn").addEventListener("click", () => {
            site.badges = !site.badges;
            const b = $("#badgeBtn");
            b.classList.toggle("on", site.badges);
            b.textContent = site.badges ? "</> Позначки на сайті: увімкнено" : "</> Позначки на сайті: вимкнено";
            const w = $("#siteFrame").contentWindow;
            if (w) w.postMessage({ type: "badges", on: site.badges }, "*");
        });

        window.addEventListener("message", (e) => {
            const d = e.data;
            if (!d || !d.type) return;
            if (d.type === "nav") {
                const m = /^([\w.-]+)(\?[^#]*)?/.exec(d.url);
                if (m) { site.page = m[1]; site.search = m[2] || ""; loadSite(); }
            } else if (d.type === "inspect") {
                inspectPanel(d.info, false);
            } else if (d.type === "showcode") {
                inspectPanel(d.info, true);
            } else if (d.type === "moments") {
                momentsPanel(d.g);
            } else if (d.type === "viewing") {
                renderSideQ(d.gs);
            }
        });

        setInspect(false);
    }

    function ensureLoaded() {
        if (!site.loaded) { site.loaded = true; loadSite(); }
    }

    window.GuidePages = { renderQA, renderRef, init, ensureLoaded, saveScroll, restoreScroll };

    document.addEventListener("click", (e) => {
        const mm = e.target.closest("[data-moment]");
        if (mm) {
            e.preventDefault();
            window.GuideUI.openMoment(Number(mm.dataset.moment));
            return;
        }
        const j = e.target.closest("[data-jump]");
        if (!j) return;
        e.preventDefault();
        const d = JSON.parse(j.dataset.jump);
        window.GuideUI.openCode(d.f, d.a || null, d.l !== undefined ? { line: d.l } : undefined);
    });
})();
