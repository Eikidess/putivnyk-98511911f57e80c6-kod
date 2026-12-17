/* Складання відповіді на конкретне запитання.
   Не просто «знайти схоже запитання», а:
   1) визначити тип запитання (де / як / чому / що) і ключові слова;
   2) із пояснень, що знайшлися, вибрати саме ті речення, які стосуються цього запитання;
   3) знайти в коді рядки за змістом запитання;
   4) скласти відповідь і пояснити, чому вона саме така. */
(function () {
    "use strict";

    const G = window.GUIDE;
    const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

    const INTENTS = [
        { id: "where", label: "«де в коді?» — потрібне місце в коді", re: /(?:^|\s)(де|в якому|у якому|в якій|у якій|на якому|який рядок|які рядки|в яких|у яких|звідки)(?=\s|$)/ },
        { id: "why", label: "«навіщо / чому так?» — потрібне обґрунтування", re: /(?:^|\s)(чому|навіщо|для чого|з якою метою|заради чого)(?=\s|$)/ },
        { id: "how", label: "«як це працює?» — потрібен механізм", re: /(?:^|\s)(як|яким чином|яким способом|за яким принципом|за якою формулою|яким шляхом)(?=\s|$)/ },
        { id: "what", label: "«що це таке?» — потрібне пояснення", re: /(?:^|\s)(що таке|що це|що означає|що робить|що значить|що за|який сенс|в чому суть|в чому полягає)(?=\s|$)/ }
    ];
    const ROLE_ORDER = {
        where: ["what", "how", "why", "note"],
        what: ["what", "how", "why", "note"],
        how: ["how", "what", "derive", "why", "note"],
        why: ["why", "what", "how", "note"],
        general: ["what", "how", "why", "note"]
    };
    const KIND_ICON = { algo: "📐", moment: "❓", qa: "📖", ask: "💬", block: "🧩", line: "▸" };
    const KIND_NAME = { algo: "алгоритм", moment: "запитання «де в коді»", qa: "питання комісії", ask: "пояснення блока", block: "пояснення блока", line: "рядок коду" };

    function detectIntent(text) {
        const t = " " + String(text || "").toLowerCase().replace(/[?!.,]/g, " ").replace(/\s+/g, " ") + " ";
        let best = null;
        INTENTS.forEach((it) => {
            const m = it.re.exec(t);
            if (m && (!best || m.index < best.at)) best = { it, at: m.index };
        });
        return {
            intent: best ? best.it : { id: "general", label: "загальне запитання — потрібне коротке пояснення" },
            formula: /формул|виведен|вивели|виведено|звідки береться|звідки взялось|як обчислю|як рахує/.test(t)
        };
    }

    function roleOfQuestion(q) {
        const t = String(q || "").toLowerCase();
        if (/^(чому|навіщо|для чого)/.test(t)) return "why";
        if (/^(як|яким)/.test(t)) return "how";
        return "what";
    }

    function sentences(text) {
        return GuideVoice.plain(text)
            .split(/(?<=[.!?…])\s+(?=[А-ЯІЇЄҐA-Z«"(])/u)
            .map((x) => x.trim())
            .filter((x) => x.length >= 18);
    }

    function partsOf(doc) {
        const p = [];
        if (doc.kind === "algo") {
            const a = doc.algo;
            p.push({ role: "what", t: a.why }, { role: "how", t: a.how }, { role: "derive", t: a.derive }, { role: "note", t: a.note });
        } else if (doc.kind === "moment") {
            p.push({ role: "what", t: G.moments[doc.mi].a });
        } else if (doc.kind === "qa") {
            p.push({ role: "what", t: doc.it.short }, { role: "how", t: doc.it.body });
            if (doc.it.story) p.push({ role: "why", t: doc.it.story.cause }, { role: "how", t: doc.it.story.fix });
        } else if (doc.kind === "ask") {
            p.push({ role: roleOfQuestion(doc.q), t: doc.a });
        } else if (doc.kind === "block") {
            const d = doc.d;
            p.push({ role: "what", t: d.does }, { role: "how", t: d.how }, { role: "why", t: d.use }, { role: "analogy", t: d.analogy });
        }
        return p.filter((x) => x.t);
    }

    function locOf(doc) {
        const Core = window.GuideCore;
        const out = [];
        if (doc.kind === "moment" || doc.kind === "algo") {
            const m = G.moments[doc.mi];
            const li = window.GuideUI.momentLine(m);
            if (li >= 0) out.push({ file: m.file, li });
        } else if (doc.kind === "qa") {
            (doc.it.code || []).slice(0, 2).forEach((c) => {
                if (!G.files[c.file]) return;
                const model = Core.fileModel(c.file);
                const li = c.at ? model.textLines.findIndex((l) => l.includes(c.at)) : 0;
                if (li >= 0) out.push({ file: c.file, li });
            });
        } else if (doc.kind === "block" || doc.kind === "ask") {
            const model = Core.fileModel(doc.file);
            const b = model.blocks.find((x) => x.deep === doc.d);
            if (b) out.push({ file: doc.file, li: b.start });
        } else if (doc.kind === "line") {
            out.push({ file: doc.file, li: doc.li });
        }
        return out;
    }

    function compose(question, results, primaryIdx) {
        const t0 = performance.now();
        const V = window.GuideVoice;
        const Core = window.GuideCore;
        const Short = window.GuideShort;
        const info = detectIntent(question);
        const intent = info.intent.id;
        const toks = results.tokens || V.tokens(question);
        const uniq = [];
        toks.forEach((t) => { if (!uniq.some((u) => u.s === t.s)) uniq.push(t); });

        /* 1. Які джерела брати: вибране першим, потім близькі за впевненістю. */
        const main = results[primaryIdx] || results[0] || null;
        const sources = [];
        if (main) sources.push(main);
        results.forEach((r) => {
            if (sources.length >= 4 || r === main) return;
            if (r.conf >= Math.max(0.25, (main ? main.conf : 0) * 0.55) && !sources.some((x) => x.doc.title === r.doc.title)) sources.push(r);
        });

        /* 2. Речення, що стосуються саме цього запитання. */
        const order = ROLE_ORDER[intent];
        const total = uniq.reduce((a, t) => a + V.idfOf(t.s, t.c), 0) || 1;
        const cand = [];
        sources.forEach((src, si) => {
            partsOf(src.doc).forEach((part) => {
                sentences(part.t).forEach((sent) => {
                    const st = V.tokens(sent);
                    let hit = 0;
                    uniq.forEach((u) => { if (st.some((x) => x.s === u.s || (u.c && x.c === u.c))) hit += V.idfOf(u.s, u.c); });
                    const ri = order.indexOf(part.role);
                    const score = hit / total + (ri >= 0 ? (order.length - ri) * 0.07 : 0) + src.conf * 0.25 - si * 0.05 - (sent.length > 230 ? 0.06 : 0);
                    cand.push({ sent, role: part.role, score, hit, si, stems: new Set(st.map((x) => x.s)), src: src.doc });
                });
            });
        });
        const idents = results.idents || [];
        /* Пояснення назв, про які прямо запитали. */
        const identSrc = [];
        idents.forEach((h) => {
            const model = Core.fileModel(h.file);
            const a = Core.lookupIdent(model, h.name);
            if (a && a.what) {
                const doc = { kind: "ident", title: "оголошення " + h.name, sub: h.file + ":" + (h.li + 1) };
                identSrc.push({ doc, conf: 1 });
                sentences(a.what).forEach((sent) => cand.push({ sent, role: "what", score: 2, hit: 1, si: 0, stems: new Set(V.tokens(sent).map((x) => x.s)), src: doc }));
            }
        });
        cand.sort((a, b) => b.score - a.score);
        const chosen = [];
        cand.forEach((c) => {
            if (chosen.length >= (intent === "how" || info.formula ? 4 : 3)) return;
            if (c.role === "analogy") return;
            if (chosen.length && c.hit === 0 && c.score < 0.5) return;
            const dup = chosen.some((x) => {
                let inter = 0;
                c.stems.forEach((s) => { if (x.stems.has(s)) inter++; });
                return inter / Math.max(1, Math.min(c.stems.size, x.stems.size)) > 0.55;
            });
            if (!dup) chosen.push(c);
        });
        if (info.formula) {
            const dv = cand.find((c) => c.role === "derive" && !chosen.includes(c));
            if (dv) chosen.push(dv);
        }
        chosen.sort((a, b) => (order.indexOf(a.role) < 0 ? 9 : order.indexOf(a.role)) - (order.indexOf(b.role) < 0 ? 9 : order.indexOf(b.role)) || b.score - a.score);

        /* 3. Місця в коді: від джерел і від рядків, знайдених за змістом. */
        const locs = [];
        const seen = new Set();
        const addLoc = (file, li, conf, how) => {
            if (!G.files[file] || !/\.(html|css|js)$/.test(file)) return;
            const model = Core.fileModel(file);
            const b = Core.blockAt(model, li);
            const key = file + ":" + (b ? b.start : li);
            if (seen.has(key)) return;
            seen.add(key);
            let cm = "";
            try { cm = Short.comment(model, li) || ""; } catch (e) { cm = ""; }
            locs.push({ file, li, conf, how, code: model.textLines[li].trim().slice(0, 110), comment: cm, block: b ? b.title : "" });
        };
        idents.forEach((h) => addLoc(h.file, h.li, 3, "оголошено в коді: " + h.name));
        sources.forEach((s) => locOf(s.doc).forEach((l) => addLoc(l.file, l.li, s.conf + (s === main ? 0.1 : 0), "джерело: " + (KIND_NAME[s.doc.kind] || ""))));
        (results.lines || []).slice(0, 5).forEach((r) => addLoc(r.doc.file, r.doc.li, r.conf, "збіг за змістом рядка"));
        locs.sort((a, b) => b.conf - a.conf);
        locs.length = Math.min(locs.length, 4);


        /* 4. Власний текст відповіді. */
        const lead = [];
        if (intent === "where" && locs[0]) {
            lead.push(`Це в файлі <b>${esc(locs[0].file)}</b>, рядок ${locs[0].li + 1}: <code>${esc(locs[0].code)}</code>${locs[0].comment ? ` — ${esc(locs[0].comment)}` : ""}.`);
        }
        let body = chosen.map((c) => esc(c.sent)).join(" ");
        if (!body && locs.length) {
            body = locs.slice(0, 3).filter((l) => l.comment).map((l) => `Рядок ${l.li + 1} (${esc(l.file)}) — ${esc(l.comment)}.`).join(" ");
            if (body) body = "Готового пояснення на це немає, але за змістом запитання в коді підходять такі рядки: " + body;
        }
        if (!body && !lead.length) body = "За цим запитанням нічого певного не знайшла. Скажіть інакше: назвіть елемент сайту (карта, діаграма, пошук, тема) або номер алгоритму.";
        const analogy = (main && main.doc.kind === "block" && main.doc.d.analogy && (intent === "what" || intent === "how")) ? `<p class="ans-analogy">Простіше кажучи: ${esc(GuideVoice.plain(main.doc.d.analogy))}</p>` : "";
        const weak = !main || main.conf < 0.2 ? `<p class="ans-warn">Точного збігу немає — нижче те, що найближче за змістом.</p>` : "";

        const algo = sources.map((s) => s.doc).find((d) => d.kind === "algo");
        const formula = algo ? `<div class="algo-formula">${esc(algo.algo.id)}${algo.algo.doc ? " · " + esc(algo.algo.doc) : ""}: ${esc(algo.algo.formula)}</div>` : "";

        /* 5. Обґрунтування. */
        const keyWords = uniq.map((t) => t.w).filter((w, i, a) => a.indexOf(w) === i);
        const srcRows = identSrc.map((s) => `<li>🔤 <b>${esc(s.doc.title)}</b> <small>(назву прямо згадано в запитанні; ${esc(s.doc.sub)})</small></li>`).join("") + sources.map((s) => {
            const mw = V.matchedWords(s.doc, uniq);
            const name = s.doc.kind === "algo" ? s.doc.algo.id + " · " + s.doc.algo.title : s.doc.title;
            return `<li>${KIND_ICON[s.doc.kind] || ""} <b>${esc(name)}</b> <small>(${esc(KIND_NAME[s.doc.kind] || "")}, збіг ${Math.round(s.conf * 100)} %${mw.length ? "; ваші слова: " + esc(mw.join(", ")) : ""})</small></li>`;
        }).join("");
        const lineRows = (results.lines || []).slice(0, 3).map((r) => {
            const mw = V.matchedWords(r.doc, uniq);
            return `<li>▸ рядок ${r.doc.li + 1} у ${esc(r.doc.file)} <small>(збіг слів: ${esc(mw.join(", "))})</small></li>`;
        }).join("");
        const used = chosen.length ? Array.from(new Set(chosen.map((c) => c.src))).map((d) => d.kind === "algo" ? d.algo.id : d.title.slice(0, 40)).join("; ") : "";
        const why = `<details class="ans-why" open><summary>Обґрунтування відповіді</summary>
            <p><b>Як я зрозуміла запитання:</b> ${esc(info.intent.label)}. Ключові слова: ${keyWords.length ? keyWords.map((w) => `<code>${esc(w)}</code>`).join(" ") : "—"}.</p>
            ${srcRows ? `<p><b>На чому ґрунтується:</b></p><ul>${srcRows}</ul>` : ""}
            ${lineRows ? `<p><b>Які рядки коду підійшли за змістом:</b></p><ul>${lineRows}</ul>` : ""}
            <p><b>Як складено текст:</b> із пояснень вище вибрано ${chosen.length} ${chosen.length >= 5 ? "речень" : "речення"}, що найбільше перетинаються з вашими словами${used ? " (з: " + esc(used) + ")" : ""}; порядок — за типом запитання. Нічого не вигадано: усе взято з пояснень Путівника та реального коду.</p>
        </details>`;

        const ms = Math.max(1, Math.round(performance.now() - t0));
        const isWeak = !main || main.conf < 0.3 || chosen.length === 0;

        /* Контекст для помічника: що знайшлося за запитанням (пояснення + фрагменти коду з номерами рядків). */
        const buildContext = () => {
            const out = [];
            const notes = chosen.map((c) => "- " + c.sent);
            if (notes.length) out.push("Пояснення з довідника:\n" + notes.join("\n"));
            const snippets = locs.map((l) => {
                const model = Core.fileModel(l.file);
                const from = Math.max(0, l.li - 3);
                const to = Math.min(model.textLines.length - 1, l.li + 10);
                const lines = [];
                for (let i = from; i <= to; i++) lines.push(`${i + 1}: ${model.textLines[i].replace(/\s+$/, "").slice(0, 150)}`);
                return `### ${l.file}:${l.li + 1}${l.block ? " (блок: " + l.block + ")" : ""}\n${lines.join("\n")}`;
            });
            if (snippets.length) out.push("Знайдені місця в коді (номер рядка: код):\n" + snippets.join("\n\n"));
            else out.push("Місць у коді за запитанням не знайдено. Файли проєкту: " + Object.keys(G.files).filter((f) => /\.(html|css|js)$/.test(f) && !f.startsWith("data/")).join(", "));
            return out.join("\n\n").slice(0, 9000);
        };
        const render = (active) => `<div class="answer">
            <span class="lbl">Ваше запитання</span><br><b>${esc(question)}</b>
            <h5>Відповідь</h5>${weak}
            <p>${lead.join(" ")} ${body}</p>${analogy}${formula}
            <div class="ans-gen" data-gen>${genHtml(ans)}</div>
            ${locs.length ? `<h5>Де в коді</h5><ul class="ans-locs">${locs.map((l, i) => `<li${i === active ? ' class="on"' : ""}><button type="button" class="jump" data-ans-loc="${i}">${esc(l.file)}:${l.li + 1}</button> <code>${esc(l.code)}</code>${l.comment ? ` — ${esc(l.comment)}` : ""}${l.block ? `<br><small>блок: ${esc(l.block)} · ${esc(l.how)}</small>` : ""}</li>`).join("")}</ul>` : ""}
            ${why}
        </div>`;

        const ans = { question, render, locs, sources, chosen: chosen.length, ms, intent, weak: isWeak, context: buildContext, gen: { state: "idle" } };
        return ans;
    }

    /* ---------- помічник (локальна програма на цьому комп'ютері) ---------- */

    const helper = { ok: null, at: 0, backend: "", pending: null };
    const helperUrl = () => {
        let u = "";
        try { u = localStorage.getItem("guide-helper-url") || ""; } catch (e) { /* ігноруємо */ }
        return (u || "http://127.0.0.1:8787").replace(/\/$/, "");
    };

    function pingHelper(force) {
        if (!force && helper.ok !== null && Date.now() - helper.at < 15000) return Promise.resolve(helper.ok);
        if (helper.pending) return helper.pending;
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 1500);
        helper.pending = fetch(helperUrl() + "/ping", { signal: ctl.signal })
            .then((r) => r.json())
            .then((d) => { helper.ok = !!(d && d.ok && d.backend !== "none"); helper.backend = d && d.backend; })
            .catch(() => { helper.ok = false; })
            .then(() => { clearTimeout(timer); helper.at = Date.now(); helper.pending = null; return helper.ok; });
        return helper.pending;
    }

    function refOrCode(c) {
        const m = /^([\w./-]+\.(?:js|css|html)):(\d+)/.exec(c);
        if (m && G.files[m[1]]) return `<button type="button" class="jump" data-ans-ref="${esc(m[1])}|${m[2]}">${esc(c)}</button>`;
        return `<code>${esc(c)}</code>`;
    }

    function fmt(text) {
        return String(text || "").trim().split(/\n{2,}/).map((para) => "<p>" + para.split(/(`[^`\n]+`)/).map((seg) => {
            if (seg.length > 2 && seg.charAt(0) === "`" && seg.slice(-1) === "`") return refOrCode(seg.slice(1, -1));
            return esc(seg).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
        }).join("") + "</p>").join("");
    }

    function genHtml(ans) {
        const g = ans.gen;
        if (g.state === "loading") return `<p class="ans-loading">⏳ Складаю відповідь за вашим запитанням…</p>`;
        if (g.state === "done") return `<h5>Згенерована відповідь</h5><div class="ans-gen-text">${g.html}</div><p><small>Складено автоматично за знайденими поясненнями й фрагментами коду${g.ms ? " за " + (g.ms / 1000).toFixed(1) + " с" : ""}. Перевіряйте за самим кодом.</small></p>`;
        if (g.state === "error") return `<p class="ans-warn">${esc(g.msg)}</p><button type="button" class="jump" data-ans-gen>Спробувати ще раз</button>`;
        if (helper.ok) return `<button type="button" class="jump" data-ans-gen>✨ Згенерувати відповідь</button> <small>(помічник на цьому комп'ютері)</small>`;
        if (ans.weak) return `<p class="ans-warn">Готового пояснення на це немає. Запустіть «Помічник Путівника» на цьому комп'ютері — і відповідь складатиметься автоматично.</p>`;
        return "";
    }

    function paintGen(ans) {
        const el = document.querySelector("#explain .ans-gen");
        if (el && current === ans) el.innerHTML = genHtml(ans);
    }

    async function askHelper(ans) {
        ans.gen = { state: "loading" };
        paintGen(ans);
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 65000);
        try {
            const r = await fetch(helperUrl() + "/ask", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ question: ans.question, context: ans.context() }),
                signal: ctl.signal
            });
            const d = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(d.message || "Помилка помічника (" + r.status + ").");
            ans.gen = { state: "done", html: fmt(d.answer), ms: d.ms };
        } catch (e) {
            const msg = e.name === "AbortError" ? "Помічник не відповів вчасно." : e instanceof TypeError ? "Помічник не запущено на цьому комп'ютері." : e.message;
            ans.gen = { state: "error", msg };
            helper.ok = e instanceof TypeError ? false : helper.ok;
        }
        clearTimeout(timer);
        paintGen(ans);
    }

    function autoAsk(ans) {
        pingHelper().then((ok) => {
            if (current !== ans) return;
            if (ok && ans.weak && ans.gen.state === "idle") askHelper(ans);
            else paintGen(ans);
        });
    }

    /* Клік по місцю в коді в відповіді: переходимо туди, зберігаючи відповідь угорі підказки. */
    let current = null;
    function show(ans, idx) {
        current = ans;
        const UI = window.GuideUI;
        const loc = ans.locs[idx || 0];
        if (ans.gen.state === "idle") autoAsk(ans);
        if (!loc) {
            window.GuideApp.showTab("code");
            UI.panel("Відповідь на запитання", "Складена з пояснень Путівника", ans.render(-1), []);
            return;
        }
        UI.openCode(loc.file, null, { line: loc.li, answer: () => ans.render(idx || 0) });
    }

    document.addEventListener("click", (e) => {
        const b = e.target.closest("[data-ans-loc]");
        if (b && current) { e.preventDefault(); show(current, Number(b.dataset.ansLoc)); return; }
        const g = e.target.closest("[data-ans-gen]");
        if (g && current) { e.preventDefault(); askHelper(current); return; }
        const r = e.target.closest("[data-ans-ref]");
        if (r && current) {
            e.preventDefault();
            const [file, line] = r.dataset.ansRef.split("|");
            window.GuideUI.openCode(file, null, { line: Math.max(0, Number(line) - 1), answer: () => current.render(-1) });
        }
    });

    window.GuideAnswer = { compose, show, detectIntent, pingHelper, fmt, _helper: helper };
})();
