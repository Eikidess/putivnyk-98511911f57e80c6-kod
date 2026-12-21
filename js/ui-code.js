/* Інтерфейс вкладки «Код»: провідник, структура, часова шкала, перегляд коду, панель пояснення. */
(function () {
    "use strict";

    const G = window.GUIDE;
    const Core = window.GuideCore;

    const $ = (s, r = document) => r.querySelector(s);
    const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

    const state = { file: null, open: [], fs: 13.5, picked: null, expanded: {}, comments: true };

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

    function descOf(key) {
        const d = (G.fileDesc || {})[key];
        return d ? `<small class="desc">${esc(d)}</small>` : "";
    }

    function renderTree() {
        const tree = buildTree();
        const rows = [];
        const walk = (node, prefix, depth) => {
            Object.keys(node.dirs).sort(sortNames).forEach((name) => {
                const key = prefix + name;
                const open = state.expanded[key] !== false;
                rows.push(`<div class="row dir" data-dir="${esc(key)}" style="--d:${depth}"><span class="ico">${open ? "▾" : "▸"}</span><span class="rn"><span>${esc(name)}</span>${descOf(key)}</span></div>`);
                if (open) walk(node.dirs[name], key + "/", depth + 1);
            });
            node.files.sort((a, b) => sortNames(a.name, b.name)).forEach((f) => {
                const dim = G.nonCode && G.nonCode[f.path] ? " dim" : "";
                rows.push(`<div class="row file${f.path === state.file ? " active" : ""}${dim}" data-file="${esc(f.path)}" style="--d:${depth}"><span class="ico mono">${iconFor(f.path)}</span><span class="rn"><span>${esc(f.name)}</span>${descOf(f.path)}</span></div>`);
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

    function commentHtml(model, li) {
        if (!state.comments) return "";
        const c = window.GuideShort.comment(model, li);
        return c ? `<span class="cm">${esc(window.GuideShort.wrap(model, c))}</span>` : "";
    }

    const LANGS = { js: "JavaScript", html: "HTML", css: "CSS", md: "Markdown", conf: "Налаштування (звичайний текст)", svg: "SVG (різновид XML)", json: "JSON", webp: "Зображення WebP" };

    function langName(file) {
        const ext = file.split(".").pop();
        if (ext === "svg") return LANGS.svg;
        if (ext === "json") return LANGS.json;
        if (ext === "webp") return LANGS.webp;
        return LANGS[Core.langOf(file)] || "Текст";
    }

    /* Плашка для службових файлів: що це, чим створено, навіщо; і що комісії це пояснювати не потрібно. */
    function serviceBanner(file) {
        const sv = (G.service || {})[file];
        if (!sv) return "";
        return `<div class="svc"><b>⚙ Службовий файл — комісії його пояснювати не потрібно.</b> Це базовий код: ${sv.how} Він потрібен, ${sv.why} На роботу самого сайту не впливає.</div>`;
    }

    function renderCode() {
        const model = Core.fileModel(state.file);
        const info = G.ann[state.file] || {};

        $("#crumb").textContent = state.file;

        const fi = $("#fileInfo");
        const svc = serviceBanner(state.file);
        if (info.what || info.why) {
            fi.style.display = "";
            fi.innerHTML = `${svc}<h3>📄 ${esc(state.file)} <span class="langchip">${esc(langName(state.file))} · ${G.res[state.file] && /\.(js|svg)$/.test(state.file) ? G.res[state.file].split("\n").length : model.textLines.length} рядків</span></h3>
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
            return `<div class="${cls}" data-li="${li}"><span class="no" data-no="${li}">${li + 1}</span><span class="tx">${tokensHtml(line, li, model)}${commentHtml(model, li)}</span>${empty ? "" : '<span class="ni" title="Пояснити весь рядок">ⓘ</span>'}</div>`;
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

    /* рядок коду для цитати в поясненні: довгий обрізається по пробілу, а не посеред слова */
    function shortCode(t) {
        if (t.length <= 100) return t;
        return t.slice(0, 100).replace(/\s+\S*$/, "") + " …";
    }

    /* [[L:фрагмент]] → «рядок N»; [[C:фрагмент]] → «рядок N: код» (шукаємо спочатку в межах блока) */
    function refs(html, model, b) {
        return String(html || "").replace(/\[\[([LC]):(.+?)\]\]/g, (m, k, frag) => {
            let i = -1;
            for (let n = b.start; n <= b.end && i < 0; n++) if (model.textLines[n].includes(frag)) i = n;
            if (i < 0) i = model.textLines.findIndex((l) => l.includes(frag));
            if (i < 0) { (G.warnings = G.warnings || []).push(`[${model.file}] немає фрагмента «${frag}» у «${b.title}»`); return k === "L" ? "<b>рядок ?</b>" : ""; }
            return k === "L" ? `<b>рядок ${i + 1}</b>` : `<b>рядок ${i + 1}</b>: <code class="refcode">${esc(shortCode(model.textLines[i].trim()))}</code>`;
        }).replace(/\[\[J:.*?\]\]/g, (m) => xref(m));
    }

    /* [[J:файл|фрагмент|підпис]] → посилання, що відкриває цей файл на рядку з фрагментом (і пояснення його блока) */
    function xref(html) {
        return String(html || "").replace(/\[\[J:([^|]+)\|(.+?)\|(.+?)\]\]/g, (m, file, frag, label) => {
            const text = G.files[file];
            const i = text ? text.split("\n").findIndex((l) => l.includes(frag)) : -1;
            if (i < 0) { (G.warnings = G.warnings || []).push(`[xref] немає «${frag}» у ${file}`); return label; }
            return `<a class="xref" href="#" data-jump="${esc(JSON.stringify({ f: file, l: i }))}" title="Перейти до коду: ${esc(file)}, рядок ${i + 1}">${label}<small> ${esc(file.split("/").pop())}:${i + 1}</small> ↗</a>`;
        });
    }

    /* Автопосилання: назви функцій і головних масивів із проєкту в тексті пояснень стають посиланнями на їхній код. */
    let fnIdx = null;
    let fnRe = null;
    function buildFnIndex() {
        fnIdx = {};
        const dup = {};
        Object.keys(G.files).filter((f) => /^js\/[\w-]+\.js$/.test(f)).forEach((f) => {
            G.files[f].split("\n").forEach((l, i) => {
                const m = /^\s*(?:async\s+)?function\s+([a-z][a-z0-9]*[A-Z]\w*)\s*\(/.exec(l) || /^\s*const\s+([A-Z][A-Z0-9_]{3,})\s*=\s*[\[{]/.exec(l);
                if (!m) return;
                if (m[1] in fnIdx) dup[m[1]] = true; else fnIdx[m[1]] = { f, l: i };
            });
        });
        Object.keys(dup).forEach((n) => { delete fnIdx[n]; });
        const names = Object.keys(fnIdx).sort((a, b) => b.length - a.length);
        fnRe = names.length ? new RegExp("(?<![\\w$.-])(" + names.join("|") + ")(?![\\w$])", "g") : null;
    }

    function autoLink(html, model, block) {
        if (!fnIdx) buildFnIndex();
        if (!fnRe) return html;
        const parts = String(html).split(/(<[^>]+>)/);
        const done = {};
        let depthA = 0;
        let skip = 0;
        const stack = [];
        for (let i = 0; i < parts.length; i++) {
            const p = parts[i];
            if (p.charAt(0) === "<") {
                const m = /^<(\/?)\s*([a-z0-9]+)/i.exec(p);
                if (!m) continue;
                const tag = m[2].toLowerCase();
                if (m[1] === "/") {
                    if (tag === "a") depthA = Math.max(0, depthA - 1);
                    const top = stack.length ? stack[stack.length - 1] : null;
                    if (top && top.tag === tag) { stack.pop(); if (top.skip) skip--; }
                } else if (!/\/>$/.test(p) && !/^(br|hr|img|input)$/.test(tag)) {
                    const sk = /refcode|linecode|class="(?:no|tx)"/.test(p);
                    stack.push({ tag, skip: sk });
                    if (sk) skip++;
                    if (tag === "a") depthA++;
                }
                continue;
            }
            if (depthA || skip || !p.trim()) continue;
            parts[i] = p.replace(fnRe, (name) => {
                const t = fnIdx[name];
                if (done[name]) return name;
                if (model && block && t.f === model.file && t.l >= block.start && t.l <= block.end) return name;
                done[name] = true;
                return `<a class="xref fn" href="#" data-jump="${esc(JSON.stringify({ f: t.f, l: t.l }))}" title="Перейти до коду: ${esc(t.f)}, рядок ${t.l + 1}">${name}</a>`;
            });
        }
        return parts.join("");
    }

    const paras = (t) => String(t || "").split(/\n\n/).map((x) => `<p>${x}</p>`).join("");

    /* Якщо опису «як працює» немає, показуємо головні рядки блока з короткими поясненнями. */
    function autoHow(model, b) {
        const pick = [];
        for (let i = b.start; i <= b.end; i++) if (window.GuideShort.comment(model, i)) pick.push(i);
        if (!pick.length) return "";
        const n = Math.min(5, pick.length);
        const chosen = [];
        for (let k = 0; k < n; k++) chosen.push(pick[Math.floor((k * pick.length) / n)]);
        return `<p>Головні рядки цього блока й що кожен із них робить:</p><ul class="kwlist">${chosen.map((i) => `<li><b>рядок ${i + 1}</b> <code>${esc(model.textLines[i].trim().slice(0, 90))}</code> — ${esc(window.GuideShort.comment(model, i))}</li>`).join("")}</ul>`;
    }

    /* ---------- запитання комісії «де в коді …?» ---------- */

    const jumpLink = (file, line, label, title) => `<a class="xref" href="#" data-jump="${esc(JSON.stringify({ f: file, l: line }))}" title="${esc(title || `${file}, рядок ${line + 1}`)}">${label} ↗</a>`;
    const momentLink = (i, label) => `<a class="xref" href="#" data-moment="${i}">${esc(label)} ↗</a>`;

    function momentLine(m) {
        if (m.line === undefined) {
            const text = G.files[m.file];
            m.line = text ? text.split("\n").findIndex((l) => l.includes(m.frag)) : -1;
            if (m.line < 0) (G.warnings = G.warnings || []).push(`[moment] немає «${m.frag}» у ${m.file}`);
        }
        return m.line;
    }

    function openMoment(i) {
        const m = (G.moments || [])[i];
        if (!m) return;
        const line = momentLine(m);
        if (line >= 0) openCode(m.file, null, { line, moment: m });
    }

    function algosOf(model, b) {
        return (G.algos || []).filter((a) => {
            if (a.file !== model.file) return false;
            const line = momentLine(G.moments[a.mi]);
            return line >= b.start && line <= b.end;
        });
    }

    function algoHtml(model, b) {
        return algosOf(model, b).map((a) => `<div class="algo"><span class="lbl">Алгоритм ${esc(a.id)}${a.doc ? ` · формула ${esc(a.doc)}` : ""}</span>
            <h4>${esc(a.title)}</h4>
            <div class="algo-formula">${esc(a.formula)}</div>
            <p><b>Навіщо:</b> ${esc(a.why)}</p>
            <p><b>Як працює:</b> ${esc(a.how)}</p>
            ${a.derive ? `<p><b>Звідки формула:</b> ${esc(a.derive)}</p>` : ""}
            ${a.note ? `<p><b>Зверніть увагу:</b> ${esc(a.note)}</p>` : ""}
            <p><small>У коді біля цього місця може бути короткий коментар; формули з документації позначені як «формула (2.x)».</small></p></div>`).join("");
    }

    function momentsOf(model, b) {
        return (G.moments || []).map((m, i) => ({ m, i })).filter((x) => x.m.file === model.file && momentLine(x.m) >= b.start && momentLine(x.m) <= b.end);
    }

    /* ---------- перехресні посилання між файлами: той самий id чи клас у HTML, CSS і JS ---------- */

    let tokIdx = null;

    function tokensOfLine(file, t) {
        const out = [];
        const add = (x) => { if (!/^#[0-9a-fA-F]{3,8}$/.test(x) && out.indexOf(x) < 0) out.push(x); };
        if (file.endsWith(".css")) {
            if (/[{,]\s*$/.test(t) && !/^\s*(@|\/\*)/.test(t)) {
                (t.replace(/\[[^\]]*\]/g, "").replace(/"[^"]*"/g, "").match(/[.#][A-Za-z_][\w-]*/g) || []).forEach(add);
            }
            return out;
        }
        let m;
        const reCls = /class=["']([^"']+)["']/g;
        while ((m = reCls.exec(t))) m[1].split(/\s+/).forEach((c) => { if (/^[A-Za-z_][\w-]*$/.test(c)) add("." + c); });
        const reList = /classList\.\w+\(\s*["']([\w-]+)["']/g;
        while ((m = reList.exec(t))) add("." + m[1]);
        const reSel = /["'`]([.#][^"'`]*)["'`]/g;
        while ((m = reSel.exec(t))) (m[1].match(/[.#][A-Za-z_][\w-]*/g) || []).forEach(add);
        const reId = /(?:getElementById\(\s*|\sid=)["']([\w-]+)["']/g;
        while ((m = reId.exec(t))) add("#" + m[1]);
        return out;
    }

    function buildTokIdx() {
        tokIdx = {};
        Object.keys(G.files).filter((f) => /\.(html|css|js)$/.test(f) && !/^data\//.test(f)).forEach((f) => {
            G.files[f].split("\n").forEach((l, i) => {
                tokensOfLine(f, l).forEach((tk) => { (tokIdx[tk] = tokIdx[tk] || []).push({ f, l: i }); });
            });
        });
    }

    function crossRefs(model, b) {
        if (!tokIdx) buildTokIdx();
        const toks = [];
        for (let i = b.start; i <= b.end; i++) tokensOfLine(model.file, model.textLines[i]).forEach((x) => { if (toks.indexOf(x) < 0) toks.push(x); });
        const outside = (p) => !(p.f === model.file && p.l >= b.start && p.l <= b.end);
        const ranked = toks
            .map((x, k) => ({ x, k, n: (tokIdx[x] || []).filter(outside).length }))
            .filter((r) => r.n > 0 && r.n <= 40)
            .sort((a, z) => a.k - z.k);
        const caps = { css: 8, html: 4, js: 5 };
        const res = { css: [], html: [], js: [] };
        const seen = {};
        const perTok = {};
        ranked.forEach((r) => {
            tokIdx[r.x].filter(outside).forEach((p) => {
                const kind = p.f.endsWith(".css") ? "css" : p.f.endsWith(".html") ? "html" : "js";
                if (res[kind].length >= caps[kind]) return;
                const tk = kind + r.x;
                if ((perTok[tk] || 0) >= 2) return;
                perTok[tk] = (perTok[tk] || 0) + 1;
                let key = p.f + ":" + p.l;
                let label;
                const text = G.files[p.f].split("\n")[p.l].trim();
                if (kind === "js") {
                    const blk = Core.blockAt(Core.fileModel(p.f), p.l);
                    key = p.f + "#" + (blk ? blk.start : p.l);
                    label = blk ? blk.title : text.slice(0, 50);
                } else label = text.length > 54 ? text.slice(0, 52) + "…" : text;
                if (seen[key]) return;
                seen[key] = true;
                res[kind].push({ f: p.f, l: p.l, label, tok: r.x });
            });
        });
        return res;
    }

    function crossRefsHtml(model, b) {
        const r = crossRefs(model, b);
        const part = (title, arr, code) => (arr.length
            ? `<p style="margin:8px 0 2px"><b>${title}</b></p><ul class="kwlist">${arr.map((x) => `<li>${jumpLink(x.f, x.l, code ? `<code>${esc(x.label)}</code>` : esc(x.label), `${x.f}, рядок ${x.l + 1} (спільне: ${x.tok})`)} <small style="color:var(--muted)">${esc(x.f.split("/").pop())}:${x.l + 1} · через ${esc(x.tok)}</small></li>`).join("")}</ul>`
            : "");
        const body = part("Оформлення (CSS) — як це виглядає", r.css, true) + part("Розмітка (HTML) — де елемент створено", r.html, true) + part("Скрипти (JavaScript) — що з цим відбувається", r.js, false);
        return body ? sec("Де це продовжується в інших файлах (натисніть, щоб перейти)", `<p style="color:var(--muted);font-size:13px">Знайдено за спільними назвами класів та id: той самий елемент зустрічається в кількох мовах.</p>${body}`) : "";
    }

    function ownFunctionName(model, b) {
        for (let i = b.start; i <= Math.min(b.end, b.start + 3); i++) {
            const m = /^\s*(?:async\s+)?function\s+(\w+)\s*\(/.exec(model.textLines[i] || "");
            if (m) return m[1];
        }
        return "";
    }

    function askMoreHtml(model, b) {
        let h = "";
        const own = momentsOf(model, b);
        const groups = {};
        own.forEach((x) => { groups[x.m.g] = true; });
        const ownIds = {};
        own.forEach((x) => { ownIds[x.i] = true; });
        const rel = (G.moments || []).map((m, i) => ({ m, i })).filter((x) => groups[x.m.g] && !ownIds[x.i]);
        const li = (x) => `<li>${momentLink(x.i, x.m.q)}</li>`;
        if (own.length) h += `<p><b>Відповідь на ці запитання — саме в цьому блоці:</b></p><ul class="kwlist">${own.map(li).join("")}</ul>`;
        if (rel.length) h += `<p><b>Запитання про цей самий елемент сайту:</b></p><ul class="kwlist">${rel.slice(0, 12).map(li).join("")}</ul>`;

        const idx = model.blocks.indexOf(b);
        const prev = model.blocks[idx - 1];
        const next = model.blocks[idx + 1];
        const nb = [];
        if (prev) nb.push(`<li>← попередній: ${jumpLink(model.file, prev.start, esc(prev.title))}</li>`);
        if (next) nb.push(`<li>→ наступний: ${jumpLink(model.file, next.start, esc(next.title))}</li>`);
        if (nb.length) h += `<p><b>Блоки поруч у цьому файлі:</b></p><ul class="kwlist">${nb.join("")}</ul>`;

        if (!fnIdx) buildFnIndex();
        const me = ownFunctionName(model, b);
        const text = model.textLines.slice(b.start, b.end + 1).join("\n");
        const calls = [];
        if (fnRe) {
            const re = new RegExp(fnRe.source, "g");
            let m;
            while ((m = re.exec(text))) {
                const t = fnIdx[m[1]];
                if (!t || m[1] === me || calls.some((c) => c.name === m[1])) continue;
                if (t.f === model.file && t.l >= b.start && t.l <= b.end) continue;
                calls.push({ name: m[1], t });
            }
        }
        if (calls.length) h += `<p><b>Цей блок звертається до:</b></p><ul class="kwlist">${calls.slice(0, 6).map((c) => `<li>${jumpLink(c.t.f, c.t.l, `<code>${esc(c.name)}</code>`)} <small style="color:var(--muted)">${esc(c.t.f.split("/").pop())}:${c.t.l + 1}</small></li>`).join("")}</ul>`;

        if (me) {
            const callers = [];
            const re = new RegExp("(?<![\\w$.])" + me + "\\s*\\(");
            Object.keys(G.files).filter((f) => /^js\/[\w-]+\.js$/.test(f)).forEach((f) => {
                G.files[f].split("\n").forEach((l, i) => {
                    if (callers.length >= 5 || !re.test(l) || /^\s*(?:async\s+)?function\s/.test(l)) return;
                    if (f === model.file && i >= b.start && i <= b.end) return;
                    const blk = Core.blockAt(Core.fileModel(f), i);
                    if (callers.some((c) => c.f === f && c.blk === (blk ? blk.start : i))) return;
                    callers.push({ f, l: i, blk: blk ? blk.start : i, title: blk ? blk.title : l.trim().slice(0, 40) });
                });
            });
            if (callers.length) h += `<p><b>Звідки викликається <code>${esc(me)}</code>:</b></p><ul class="kwlist">${callers.map((c) => `<li>${jumpLink(c.f, c.l, esc(c.title))} <small style="color:var(--muted)">${esc(c.f.split("/").pop())}:${c.l + 1}</small></li>`).join("")}</ul>`;
        }
        return h ? sec("Що ще можуть спитати і що поруч", h) : "";
    }

    function blockDeep(model, b) {
        const d = b.deep || {};
        let h = `<p><b>${esc(b.title)}</b></p>`;
        if (d.basic) h += `<div class="svc"><b>⚙ Це базовий код — докладно пояснювати його комісії не потрібно.</b> ${d.basic}</div>`;
        h += sec("Що це і що робить", paras(refs(d.does || b.what || "", model, b)));
        h += crossRefsHtml(model, b);
        h += sec("Як це працює", d.how ? paras(refs(d.how, model, b)) : autoHow(model, b));
        const use = d.use || b.why;
        h += sec("Що тут використано і чому так", use ? paras(refs(use, model, b)) : "");
        if (d.see && d.see.length) h += sec("Пов'язаний код — де це ще працює (натисніть, щоб перейти)", `<ul class="kwlist">${d.see.map((x) => `<li>${xref(`[[J:${x[1]}|${x[2]}|${x[0]}]]`)}${x[3] ? ` <span style="color:var(--muted)">— ${x[3]}</span>` : ""}</li>`).join("")}</ul>`);
        h += sec("Аналогія з життя", d.analogy ? paras(refs(d.analogy, model, b)) : "");
        if (b.alt) h += `<div class="alt" style="margin-top:8px"><span class="lbl">Чому не інакше</span><br>${refs(b.alt, model, b)}</div>`;
        const qa = d.ask || (b.ask ? [[null, b.ask]] : []);
        qa.forEach((x) => {
            h += `<div class="ask" style="margin-top:8px"><span class="lbl">Можливе запитання комісії</span><br>${x[0] ? `<b>${x[0]}</b><br>` : ""}${refs(x[1], model, b)}</div>`;
        });
        h += askMoreHtml(model, b);
        return autoLink(h, model, b);
    }

    function blockTeaser(b) {
        return `<p><b>${esc(b.title)}</b> — ${(b.deep && b.deep.does) || b.what || ""}</p>`;
    }

    function focusBlock(model, b) {
        state.picked = model.blocks.indexOf(b);
        applyBlockHighlight();
        renderOutline();
        scrollToLine(b.start, true);
        showBlockPopup(model, b, null);
    }

    function fileBody(model) {
        const info = G.ann[model.file] || {};
        if (!info.what) return "";
        return `${serviceBanner(model.file)}<p>${info.what}</p>`;
    }

    function openExplain(head, tokenText, sub, bodyHtml, buttons) {
        const ex = $("#explain");
        bodyHtml = window.GuideGloss.apply(bodyHtml);
        ex.innerHTML = `<div class="ex-head"><div class="what"><span class="tokv">${esc(tokenText)}</span><small>${esc(sub)}</small></div><button class="icon-btn" id="exClose" aria-label="Закрити">✕</button></div>
            <div class="ex-body">${bodyHtml}${buttons && buttons.length ? `<div class="ex-btns">${buttons.map((b, i) => `<button class="jump" data-ex-btn="${i}">${esc(b.label)}</button>`).join("")}</div>` : ""}</div>`;
        ex.classList.add("open");
        ex._buttons = buttons || [];
        $("#exClose").addEventListener("click", closeExplain);
        ex.querySelectorAll("[data-ex-btn]").forEach((btn) => {
            btn.addEventListener("click", () => ex._buttons[Number(btn.dataset.exBtn)].fn());
        });
    }

    /* готова відповідь комісії: що сказати, що додати, чого не казати */
    function sayFor(m) {
        if (m.say) return m.say;
        if (/^algo/.test(m.g)) return m.a;
        const fn = /function\s+(\w+)/.exec(m.frag);
        const rule = /\.css$/.test(m.file) && /^\s*([^{]+?)\s*\{/.exec(m.frag);
        const where = fn ? `, у функції ${fn[1]}` : rule ? `, у правилі ${rule[1]}` : "";
        return `Це у файлі ${m.file}${where}. ${m.a}`;
    }

    function tellList(m) {
        if (m.tell && m.tell.length) return m.tell;
        if (m.more) return m.more.split(/(?<=[.!?])\s+/).filter(Boolean);
        return [];
    }

    const fileKind = (f) => (/\.css$/.test(f) ? ["CSS", "css"] : /\.html$/.test(f) ? ["HTML", "html"] : /\.svg$/.test(f) ? ["SVG", "svg"] : /^data\//.test(f) ? ["дані", "data"] : /\.md$/.test(f) ? ["README", "md"] : ["JS", "js"]);

    /* наступні запитання про той самий елемент: спершу з інших файлів (CSS, HTML), далі з цього */
    function nextQuestions(m) {
        const all = (G.moments || []).map((x, i) => ({ x, i })).filter((r) => r.x.g === m.g && r.x !== m);
        const other = all.filter((r) => r.x.file !== m.file);
        const same = all.filter((r) => r.x.file === m.file);
        const list = other.concat(same).slice(0, 8);
        if (!list.length) return "";
        return `<div class="next"><span class="lbl">Можливі наступні запитання (натисніть: відкрию код і відповідь)</span><ul>${list.map((r) => {
            const k = fileKind(r.x.file);
            return `<li><a class="xref" href="#" data-moment="${r.i}">${esc(r.x.q)} ↗</a> <span class="ftag ${k[1]}">${k[0]}</span></li>`;
        }).join("")}</ul></div>`;
    }

    function momentHtml(m, model, lineIdx) {
        const tell = tellList(m);
        return `<div class="moment"><span class="lbl">Запитання комісії</span><br><b>${esc(m.q)}</b>
            <div class="say"><span class="lbl">Що відповісти</span><p>${esc(sayFor(m))}</p></div>
            ${nextQuestions(m)}
            ${tell.length ? `<div class="tell"><span class="lbl">Що ще розповісти</span><ul>${tell.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
            <p><b>Рядок ${lineIdx + 1}</b> у файлі ${esc(model.file)}: <code class="refcode">${esc(shortCode(model.textLines[lineIdx].trim()))}</code></p></div>`;
    }

    function showBlockPopup(model, b, lineIdx, moment, answer) {
        const note = lineIdx !== null ? model.notes[lineIdx] : null;
        let body = "";
        if (answer) {
            body += typeof answer === "function" ? answer() : answer;
        } else if (moment) {
            body += momentHtml(moment, model, lineIdx);
        }
        body += algoHtml(model, b);
        if (note) body += sec(`Рядок ${lineIdx + 1}`, `<p>${note.n}</p>${note.y ? `<div class="why"><span class="lbl">Чому так</span><br>${note.y}</div>` : ""}`);
        body += blockDeep(model, b);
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
        if (info.block) body += sec(`Частина коду, до якої належить рядок`, blockTeaser(info.block));
        body += sec("Файл", fileBody(model));

        const buttons = [];
        if (info.block) buttons.push({ label: `▶ Пояснити весь блок «${info.block.title}» (рядки ${info.block.start + 1}–${info.block.end + 1})`, fn: () => focusBlock(model, info.block) });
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
        if (block) body += sec("Частина коду, до якої належить слово", blockTeaser(block));
        body += sec("Файл", fileBody(model));
        if (!ex.sym && !ex.ident) body = sec("Що це означає", `<p>Частина коду. Дивіться пояснення рядка й блока нижче.</p>`) + body;

        const buttons = [{ label: `Пояснити весь рядок ${li + 1}`, fn: () => showLinePopup(model, li) }];
        if (block) buttons.push({ label: `▶ Пояснити весь блок «${block.title}»`, fn: () => focusBlock(model, block) });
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
            if (block) showBlockPopup(model, block, li, opts.moment, opts.answer);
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
                <div class="pane collapsed" id="paneTimeline">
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
                    <button class="small-btn on" id="cmBtn" title="Короткі коментарі в кінці рядків">// Коментарі</button>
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
            if (e.target.id === "cmBtn") { state.comments = !state.comments; e.target.classList.toggle("on", state.comments); if (state.file) { const sc = $("#edScroll").scrollTop; renderCode(); $("#edScroll").scrollTop = sc; } }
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

    /* Службова перевірка: чи всі посилання [[L:…]] / [[C:…]] у глибоких поясненнях знаходять свій рядок. */
    function checkDeep() {
        let n = 0;
        Object.keys(G.files).forEach((f) => {
            const model = Core.fileModel(f);
            model.blocks.forEach((b) => { if (b.deep) { blockDeep(model, b); n++; } });
        });
        return n;
    }

    window.GuideUI = {
        openMoment,
        momentLine,
        sayFor,
        tellList,
        fileKind,
        xref,
        autoLink,
        checkDeep,
        init,
        openCode,
        openFile,
        closeExplain,
        panel: (title, sub, body, buttons) => openExplain("", title, sub, body, buttons)
    };
})();
