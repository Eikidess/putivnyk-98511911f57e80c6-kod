/* Інтерфейс вкладки «Код»: провідник, структура, часова шкала, перегляд коду, панель пояснення. */
(function () {
    "use strict";

    const G = window.GUIDE;
    const Core = window.GuideCore;

    const $ = (s, r = document) => r.querySelector(s);
    const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

    const state = { file: null, open: [], fs: 13.5, picked: null, expanded: {} };

    /* ---------- дерево файлів ---------- */

    function buildTree() {
        const root = { dirs: {}, files: [] };
        G.fileList.forEach((path) => {
            const parts = path.split("/");
            let node = root;
            parts.slice(0, -1).forEach((p) => {
                node.dirs[p] = node.dirs[p] || { dirs: {}, files: [] };
                node = node.dirs[p];
            });
            node.files.push({ name: parts[parts.length - 1], path });
        });
        return root;
    }

    const FILE_ICON = { js: "JS", html: "‹›", css: "#", md: "M↓", json: "{}", svg: "◇", webp: "🖼", conf: "⚙" };

    function iconFor(path) {
        const ext = path.split(".").pop();
        if (ext === "json") return FILE_ICON.json;
        if (FILE_ICON[ext]) return FILE_ICON[ext];
        return FILE_ICON.conf;
    }

    function sortNames(a, b) {
        return a.localeCompare(b, "en");
    }

    function renderTree() {
        const tree = buildTree();
        const rows = [];
        const walk = (node, prefix, depth) => {
            Object.keys(node.dirs).sort(sortNames).forEach((name) => {
                const key = prefix + name;
                const open = state.expanded[key] !== false;
                rows.push(`<div class="row dir" data-dir="${esc(key)}" style="--d:${depth}"><span class="ico">${open ? "▾" : "▸"}</span><span>${esc(name)}</span></div>`);
                if (open) walk(node.dirs[name], key + "/", depth + 1);
            });
            node.files.sort((a, b) => sortNames(a.name, b.name)).forEach((f) => {
                const dim = G.nonCode && G.nonCode[f.path] ? " dim" : "";
                rows.push(`<div class="row file${f.path === state.file ? " active" : ""}${dim}" data-file="${esc(f.path)}" style="--d:${depth}"><span class="ico mono">${iconFor(f.path)}</span><span>${esc(f.name)}</span></div>`);
            });
        };
        walk(tree, "", 0);
        $("#treeBody").innerHTML = `<div class="row root" style="--d:0;font-weight:700"><span class="ico">⌂</span><span>Впск</span></div>` + rows.join("");
    }

    function renderOutline() {
        const box = $("#outlineBody");
        if (!state.file) { box.innerHTML = ""; return; }
        const model = Core.fileModel(state.file);
        if (!model.blocks.length) {
            box.innerHTML = `<div class="row" style="color:var(--muted)">Для цього файлу структура не описана.</div>`;
            return;
        }
        box.innerHTML = model.blocks.map((b, i) => `<div class="row${state.picked === i ? " active" : ""}" data-b="${i}"><span class="k">${esc(b.kind || "§")}</span>${esc(b.title)}</div>`).join("");
    }

    function renderTimeline() {
        const box = $("#timelineBody");
        if (!state.file) { box.innerHTML = ""; return; }
        const list = G.timeline[state.file] || [];
        if (!list.length) {
            box.innerHTML = `<div class="row" style="color:var(--muted)">Для цього файлу змін не збережено.</div>`;
            return;
        }
        box.innerHTML = list.map((c, i) => `<div class="row" data-c="${i}"><b class="mono">${esc(c.h)}</b>${esc(c.d)}<small>${esc(c.s)}</small></div>`).join("");
    }

    /* ---------- редактор ---------- */

    function renderTabs() {
        $("#edTabs").innerHTML = state.open.map((f) => `
            <button class="ed-tab${f === state.file ? " active" : ""}" data-tab="${esc(f)}">
                <span class="mono">${iconFor(f)}</span><span>${esc(f.split("/").pop())}</span><span class="x" data-close="${esc(f)}">×</span>
            </button>`).join("");
    }

    function tokensHtml(line, li, model) {
        let html = "";
        line.forEach((tok, ki) => {
            if (tok.t === "ws") { html += esc(tok.v); return; }
            html += `<span class="tk t-${tok.t}" data-l="${li}" data-k="${ki}">${esc(tok.v)}</span>`;
        });
        return html || " ";
    }

    const LANGS = { js: "JavaScript", html: "HTML", css: "CSS", md: "Markdown", conf: "Налаштування (звичайний текст)", svg: "SVG (різновид XML)", json: "JSON", webp: "Зображення WebP" };

    function langName(file) {
        const ext = file.split(".").pop();
        if (ext === "svg") return LANGS.svg;
        if (ext === "json") return LANGS.json;
        if (ext === "webp") return LANGS.webp;
        return LANGS[Core.langOf(file)] || "Текст";
    }

    function renderCode() {
        const model = Core.fileModel(state.file);
        const info = G.ann[state.file] || {};

        $("#crumb").textContent = state.file;

        const fi = $("#fileInfo");
        if (info.what || info.why) {
            fi.style.display = "";
            fi.innerHTML = `<h3>📄 ${esc(state.file)} <span class="langchip">${esc(langName(state.file))} · ${G.res[state.file] && /\.(js|svg)$/.test(state.file) ? G.res[state.file].split("\n").length : model.textLines.length} рядків</span></h3>
                ${info.what ? `<p><b>Що це:</b> ${info.what}</p>` : ""}
                ${info.why ? `<p><b>Навіщо окремий файл:</b> ${info.why}</p>` : ""}
                ${info.diff ? `<p><b>Чим відрізняється від сусідніх:</b> ${info.diff}</p>` : ""}
                ${info.note ? `<p><b>Примітка:</b> ${info.note}</p>` : ""}`;
        } else {
            fi.style.display = "none";
        }

        const starts = {};
        model.blocks.forEach((b) => { starts[b.start] = true; });

        const html = model.lines.map((line, li) => {
            const cls = `ln${starts[li] ? " blk-start" : ""}`;
            const empty = !model.textLines[li].trim();
            return `<div class="${cls}" data-li="${li}"><span class="no" data-no="${li}">${li + 1}</span><span class="tx">${tokensHtml(line, li, model)}</span>${empty ? "" : '<span class="ni" title="Пояснити весь рядок">ⓘ</span>'}</div>`;
        }).join("");

        let tail = "";
        if (info.truncated) tail = `<div class="fileinfo" style="margin-top:12px">${info.truncated}</div>`;

        $("#code").innerHTML = html;
        $("#codeTail").innerHTML = tail;
        $("#code").style.setProperty("--fs", state.fs + "px");
        applyBlockHighlight();
    }

    function applyBlockHighlight() {
        const model = Core.fileModel(state.file);
        const b = state.picked !== null ? model.blocks[state.picked] : null;
        document.querySelectorAll("#code .ln").forEach((el, li) => {
            el.classList.toggle("inblk", !!b && li >= b.start && li <= b.end);
        });
    }

    function scrollToLine(li, flash) {
        const el = $(`#code .ln[data-li="${li}"]`);
        if (!el) return;
        const sc = $("#edScroll");
        sc.scrollTop = Math.max(0, el.offsetTop - 80);
        if (flash) {
            el.classList.add("hl");
            setTimeout(() => el.classList.remove("hl"), 2600);
        }
    }

    function openFile(file, opts) {
        opts = opts || {};
        if (!G.files[file]) return;
        if (!state.open.includes(file)) state.open.push(file);
        state.file = file;
        state.picked = null;
        renderTree();
        renderTabs();
        renderCode();
        renderOutline();
        renderTimeline();
        $("#edScroll").scrollTop = 0;
        $(".side").classList.remove("open");
        $("#scrim").classList.remove("open");
        if (!opts.keepPopup) closeExplain();
    }

    function pickBlock(index, flashStart) {
        const model = Core.fileModel(state.file);
        const b = model.blocks[index];
        if (!b) return;
        state.picked = index;
        applyBlockHighlight();
        renderOutline();
        if (flashStart) scrollToLine(b.start, true);
        showBlockPopup(model, b, null);
    }

    /* ---------- панель пояснення ---------- */

    function closeExplain() {
        $("#explain").classList.remove("open");
        document.querySelectorAll(".tk.picked").forEach((el) => el.classList.remove("picked"));
    }

    function sec(h, body) {
        return body ? `<div class="ex-sec"><h4>${h}</h4>${body}</div>` : "";
    }

    function symSection(sym) {
        if (!sym) return "";
        return `<p><b>${esc(sym.t || "")}</b></p><p>${sym.w}</p>${sym.y ? `<div class="why"><span class="lbl">Чому так</span><br>${sym.y}</div>` : ""}`;
    }

    function identSection(id) {
        if (!id) return "";
        return `<p>${id.what}</p>${id.why ? `<div class="why"><span class="lbl">Чому так</span><br>${id.why}</div>` : ""}${id.where ? `<p style="color:var(--muted);font-size:13px">Де: ${id.where}</p>` : ""}`;
    }

    function blockBody(b) {
        return `<p><b>${esc(b.title)}</b></p>
            ${b.what ? `<p>${b.what}</p>` : ""}
            ${b.why ? `<div class="why"><span class="lbl">Чому так</span><br>${b.why}</div>` : ""}
            ${b.alt ? `<div class="alt" style="margin-top:6px"><span class="lbl">Чому не інакше</span><br>${b.alt}</div>` : ""}
            ${b.ask ? `<div class="ask" style="margin-top:6px"><span class="lbl">Можливе запитання комісії</span><br>${b.ask}</div>` : ""}`;
    }

    function fileBody(model) {
        const info = G.ann[model.file] || {};
        if (!info.what) return "";
        return `<p>${info.what}</p>`;
    }

    function openExplain(head, tokenText, sub, bodyHtml, buttons) {
        const ex = $("#explain");
        ex.innerHTML = `<div class="ex-head"><div class="what"><span class="tokv">${esc(tokenText)}</span><small>${esc(sub)}</small></div><button class="icon-btn" id="exClose" aria-label="Закрити">✕</button></div>
            <div class="ex-body">${bodyHtml}${buttons && buttons.length ? `<div class="ex-btns">${buttons.map((b, i) => `<button class="jump" data-ex-btn="${i}">${esc(b.label)}</button>`).join("")}</div>` : ""}</div>`;
        ex.classList.add("open");
        ex._buttons = buttons || [];
        $("#exClose").addEventListener("click", closeExplain);
        ex.querySelectorAll("[data-ex-btn]").forEach((btn) => {
            btn.addEventListener("click", () => ex._buttons[Number(btn.dataset.exBtn)].fn());
        });
    }

    function showBlockPopup(model, b, lineIdx) {
        const note = lineIdx !== null ? model.notes[lineIdx] : null;
        let body = "";
        if (note) body += sec(`Рядок ${lineIdx + 1}`, `<p>${note.n}</p>${note.y ? `<div class="why"><span class="lbl">Чому так</span><br>${note.y}</div>` : ""}`);
        body += sec("Блок коду", blockBody(b));
        body += sec("Файл", fileBody(model));
        openExplain("", b.title, `Блок · рядки ${b.start + 1}–${b.end + 1} · ${model.file}`, body, []);
    }

    function showLinePopup(model, li) {
        const info = window.GuideLines.explainLine(model, li);
        if (!info) return;
        document.querySelectorAll("#code .ln.sel").forEach((x) => x.classList.remove("sel"));
        const lineEl = $(`#code .ln[data-li="${li}"]`);
        if (lineEl) lineEl.classList.add("sel");
        document.querySelectorAll(".tk.picked").forEach((x) => x.classList.remove("picked"));

        let body = `<div class="linecode mono">${esc(model.textLines[li].trim().slice(0, 240))}</div>`;
        if (info.note) body += sec("Коментар до цього рядка", `<p>${info.note.n}</p>${info.note.y ? `<div class="why"><span class="lbl">Чому так</span><br>${info.note.y}</div>` : ""}`);
        body += sec("Що робить цей рядок", info.what.map((w) => `<p>${w}</p>`).join(""));
        if (info.tokens.length) body += sec("Слова й символи рядка (клікніть на слово в коді — буде докладніше)", `<ul class="kwlist">${info.tokens.map((x) => `<li><code>${esc(x.w)}</code> — ${x.t}</li>`).join("")}</ul>`);
        body += sec("До якої частини сайту належить", `<p>${esc(info.part || "—")}</p>`);
        if (info.block) body += sec(`Розділ коду: ${esc(info.block.title)}`, blockBody(info.block));
        body += sec("Файл", fileBody(model));

        const buttons = [];
        if (info.block) buttons.push({ label: `Увесь розділ (рядки ${info.block.start + 1}–${info.block.end + 1})`, fn: () => { state.picked = model.blocks.indexOf(info.block); applyBlockHighlight(); renderOutline(); scrollToLine(info.block.start, true); } });
        openExplain("", `Рядок ${li + 1}`, `${model.file} · ${info.part || ""}`, body, buttons);
    }

    function showFolderInfo(key) {
        const f = (G.folders || {})[key];
        const title = key || "Впск";
        if (!f) return;
        const body = `<p>${f.what}</p>${f.why ? `<div class="why"><span class="lbl">Навіщо окрема папка</span><br>${f.why}</div>` : ""}${f.diff ? `<div class="alt" style="margin-top:6px"><span class="lbl">Чим відрізняється від інших</span><br>${f.diff}</div>` : ""}${f.lang ? `<p><b>Мова:</b> ${f.lang}</p>` : ""}${f.files ? `<p><b>Що всередині:</b></p><ul class="kwlist">${f.files.map((x) => `<li>${x}</li>`).join("")}</ul>` : ""}`;
        openExplain("", title + "/", "Папка проєкту", body, []);
    }

    function showTokenPopup(model, tok, li, el) {
        const ex = Core.explainToken(model, tok, li);
        const block = Core.blockAt(model, li);
        const note = model.notes[li];

        let body = "";
        if (ex.sym) body += sec("Що це означає", symSection(ex.sym));
        if (ex.ident) body += sec("У цьому проєкті", identSection(ex.ident));
        if (note) body += sec(`Рядок ${li + 1}`, `<p>${note.n}</p>${note.y ? `<div class="why"><span class="lbl">Чому так</span><br>${note.y}</div>` : ""}`);
        if (block) body += sec("Блок коду", blockBody(block));
        body += sec("Файл", fileBody(model));
        if (!ex.sym && !ex.ident) body = sec("Що це означає", `<p>Частина коду. Дивіться пояснення рядка й блока нижче.</p>`) + body;

        const buttons = [{ label: `Пояснити весь рядок ${li + 1}`, fn: () => showLinePopup(model, li) }];
        ex.extra.forEach((e) => {
            if (e.type === "decl") {
                buttons.push({ label: `Оголошення (рядок ${e.line + 1})`, fn: () => { scrollToLine(e.line, true); } });
                body += `<p style="color:var(--muted);font-size:13px;margin-top:8px">Використовується в цьому файлі: ${e.uses} раз(ів).</p>`;
            }
        });

        document.querySelectorAll(".tk.picked").forEach((x) => x.classList.remove("picked"));
        if (el) el.classList.add("picked");
        openExplain("", tok.v, ex.kind || "", body, buttons);
    }

    /* ---------- відкриття коду з інших вкладок ---------- */

    function openCode(file, at, opts) {
        opts = opts || {};
        window.GuideApp.showTab("code");
        openFile(file, { keepPopup: true });
        const model = Core.fileModel(file);
        let li = 0;
        if (opts.line !== undefined) {
            li = opts.line;
        } else if (at) {
            const idx = model.textLines.findIndex((l) => l.includes(at));
            if (idx >= 0) li = idx;
        }
        const block = Core.blockAt(model, li);
        if (block) {
            state.picked = model.blocks.indexOf(block);
            applyBlockHighlight();
            renderOutline();
        }
        setTimeout(() => {
            scrollToLine(li, true);
            if (block) showBlockPopup(model, block, li);
        }, 30);
    }

    /* ---------- пошук по проєкту ---------- */

    function globalSearch(q) {
        const box = $("#searchResults");
        q = q.trim().toLowerCase();
        if (q.length < 2) { box.innerHTML = ""; return; }
        const hits = [];
        Object.keys(G.files).forEach((f) => {
            G.files[f].split("\n").forEach((line, i) => {
                if (hits.length < 60 && line.toLowerCase().includes(q)) hits.push({ f, i, line: line.trim().slice(0, 90) });
            });
        });
        box.innerHTML = hits.length
            ? hits.map((h, k) => `<div class="row" data-hit="${k}"><b class="mono" style="color:var(--accent)">${esc(h.f.split("/").pop())}:${h.i + 1}</b><small>${esc(h.line)}</small></div>`).join("")
            : `<div class="row" style="color:var(--muted)">Нічого не знайдено.</div>`;
        box._hits = hits;
    }

    function findInFile(q) {
        const info = $("#findInfo");
        const lines = document.querySelectorAll("#code .ln");
        lines.forEach((l) => l.classList.remove("found"));
        q = q.trim().toLowerCase();
        if (!q) { info.textContent = ""; return; }
        const model = Core.fileModel(state.file);
        const hits = [];
        model.textLines.forEach((t, i) => { if (t.toLowerCase().includes(q)) hits.push(i); });
        hits.forEach((i) => lines[i] && lines[i].classList.add("found"));
        info.textContent = hits.length ? `${hits.length}` : "0";
        if (hits.length) scrollToLine(hits[0], false);
    }

    /* ---------- ініціалізація ---------- */

    function init() {
        const view = $("#viewCode");
        view.innerHTML = `
            <aside class="side">
                <div class="pane collapsed" id="paneSearch">
                    <div class="pane-head">Пошук по коду</div>
                    <div class="pane-body">
                        <div style="padding:8px 10px"><input id="globalSearch" class="search" style="margin:0" placeholder="Слово чи фраза у всіх файлах…"></div>
                        <div id="searchResults" class="outline"></div>
                    </div>
                </div>
                <div class="pane" id="paneTree">
                    <div class="pane-head">Провідник</div>
                    <div class="pane-body tree" id="treeBody"></div>
                </div>
                <div class="pane" id="paneOutline">
                    <div class="pane-head">Структура</div>
                    <div class="pane-body outline" id="outlineBody"></div>
                </div>
                <div class="pane" id="paneTimeline">
                    <div class="pane-head">Часова шкала</div>
                    <div class="pane-body timeline" id="timelineBody"></div>
                </div>
            </aside>
            <section class="editor">
                <div class="ed-tabs" id="edTabs"></div>
                <div class="ed-tools">
                    <button class="small-btn" id="drawerBtn">☰ Файли</button>
                    <button class="small-btn" id="toSiteBtn">🌐 До сайту</button>
                    <span class="crumb mono" id="crumb"></span>
                    <span class="sp"></span>
                    <input id="findInFile" placeholder="Знайти у файлі">
                    <span id="findInfo" style="color:var(--muted);min-width:14px"></span>
                    <button class="small-btn" id="fsMinus" aria-label="Менший шрифт">A−</button>
                    <button class="small-btn" id="fsPlus" aria-label="Більший шрифт">A+</button>
                </div>
                <div class="ed-scroll" id="edScroll">
                    <div class="fileinfo" id="fileInfo"></div>
                    <div class="code mono" id="code"></div>
                    <div id="codeTail"></div>
                </div>
            </section>`;

        document.addEventListener("click", (e) => {
            const head = e.target.closest(".pane-head");
            if (head) head.parentElement.classList.toggle("collapsed");

            const dir = e.target.closest("[data-dir]");
            if (dir) {
                const key = dir.dataset.dir;
                state.expanded[key] = state.expanded[key] === false;
                renderTree();
                showFolderInfo(key);
            }
            if (e.target.closest("#treeBody .row.root")) showFolderInfo("");

            const file = e.target.closest("[data-file]");
            if (file) openFile(file.dataset.file);

            const tab = e.target.closest("[data-tab]");
            const close = e.target.closest("[data-close]");
            if (close) {
                e.stopPropagation();
                const f = close.dataset.close;
                state.open = state.open.filter((x) => x !== f);
                if (state.file === f) {
                    if (state.open.length) openFile(state.open[state.open.length - 1]);
                    else { state.file = null; $("#edTabs").innerHTML = ""; $("#code").innerHTML = ""; $("#fileInfo").style.display = "none"; renderTree(); renderOutline(); renderTimeline(); }
                } else renderTabs();
            } else if (tab && tab.classList.contains("ed-tab")) openFile(tab.dataset.tab);

            const ob = e.target.closest("#outlineBody [data-b]");
            if (ob) pickBlock(Number(ob.dataset.b), true);

            const cm = e.target.closest("#timelineBody [data-c]");
            if (cm) {
                const c = G.timeline[state.file][Number(cm.dataset.c)];
                openExplain("", c.h, `Версія файлу · ${c.d}`, sec("Що змінилося у проєкті", `<p>${esc(c.s)}</p>`) + sec("Як це читати", `<p>Так само ці записи показує панель «Часова шкала» у VS Code: кожен запис — це збережена версія файлу в історії git (коміт). Видно, коли і з яким описом файл змінювали.</p>`), []);
            }

            const hit = e.target.closest("[data-hit]");
            if (hit) {
                const h = $("#searchResults")._hits[Number(hit.dataset.hit)];
                openFile(h.f);
                setTimeout(() => scrollToLine(h.i, true), 30);
            }

            const no = e.target.closest("[data-no]");
            if (no) {
                const li = Number(no.dataset.no);
                const model = Core.fileModel(state.file);
                const block = Core.blockAt(model, li);
                if (block) {
                    state.picked = model.blocks.indexOf(block);
                    applyBlockHighlight();
                    renderOutline();
                }
                showLinePopup(model, li);
                return;
            }

            const tk = e.target.closest(".tk");
            if (tk && $("#code").contains(tk)) {
                const model = Core.fileModel(state.file);
                const li = Number(tk.dataset.l);
                showTokenPopup(model, model.lines[li][Number(tk.dataset.k)], li, tk);
                const block = Core.blockAt(model, li);
                if (block) { state.picked = model.blocks.indexOf(block); applyBlockHighlight(); renderOutline(); }
                return;
            }

            const lnEl = e.target.closest("#code .ln");
            if (lnEl && !e.target.closest(".tk") && !e.target.closest(".no")) {
                const model = Core.fileModel(state.file);
                const li = Number(lnEl.dataset.li);
                const block = Core.blockAt(model, li);
                if (block) { state.picked = model.blocks.indexOf(block); applyBlockHighlight(); renderOutline(); }
                showLinePopup(model, li);
                return;
            }

            if (e.target.id === "toSiteBtn") window.GuideApp.showTab("site");
            if (e.target.id === "drawerBtn") { $(".side").classList.add("open"); $("#scrim").classList.add("open"); }
            if (e.target.id === "fsPlus") { state.fs = Math.min(24, state.fs + 1); $("#code").style.setProperty("--fs", state.fs + "px"); }
            if (e.target.id === "fsMinus") { state.fs = Math.max(10, state.fs - 1); $("#code").style.setProperty("--fs", state.fs + "px"); }
        });

        $("#scrim").addEventListener("click", () => { $(".side").classList.remove("open"); $("#scrim").classList.remove("open"); });
        $("#globalSearch").addEventListener("input", (e) => globalSearch(e.target.value));
        $("#findInFile").addEventListener("input", (e) => findInFile(e.target.value));
        document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeExplain(); });

        renderTree();
        renderOutline();
        renderTimeline();
        if (G.startFile) openFile(G.startFile);
    }

    window.GuideUI = {
        init,
        openCode,
        openFile,
        closeExplain,
        panel: (title, sub, body, buttons) => openExplain("", title, sub, body, buttons)
    };
})();
