/* Голосовий (і текстовий) ввід запитання.
   Розпізнавання мови — вбудований у Chrome/Edge SpeechRecognition (uk-UA).
   Підбір відповіді — локальний, без мережі: пошук по запитаннях комісії, алгоритмах, формулах і поясненнях блоків коду. */
(function () {
    "use strict";

    const G = window.GUIDE;
    const $ = (s, r = document) => r.querySelector(s);
    const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

    /* ---------- підготовка тексту ---------- */

    const plain = (html) => String(html || "")
        .replace(/\[\[[A-Z]:([^\]|]*)(?:\|[^\]]*)?\]\]/g, "$1")
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&")
        .replace(/\s+/g, " ").trim();

    const STOP = new Set(("що як де це і в у на до з та чи а для про є цей ця ці коли чому яка який які яке мені мене нам можна треба буде був була було були " +
        "бути або але то так ось тут там його її їх він вона вони ми ви я ж би б ще вже тільки дуже також будь ласка скажіть розкажіть поясніть покажіть покажи розкажи " +
        "поясни скажи відкрийте відкрий знайдіть знайди код коді коду рядок рядку файл файлі програма програмі комісія питання запитання відповідь " +
        "працює працюють робить роблять означає означають написано записано саме такий така таке такі якщо від по при за із зі над під між через без " +
        "хочу хотіла хотів дізнатись дізнатися цікаво питає питаю запитую відбувається навіщо потрібен потрібна потрібне потрібні потрібно використовується використано").split(" "));

    function stem(w) {
        if (/^\d+$/.test(w)) return w;
        if (/^[a-z0-9_]+$/.test(w)) return w.length > 4 ? w.replace(/(es|s|ed|ing)$/, "") : w;
        const L = w.length;
        if (L <= 3) return w;
        if (L <= 5) return w.slice(0, L - 1);
        return w.slice(0, 5);
    }

    function words(text) {
        return String(text || "")
            .replace(/([a-z])([A-Z])/g, "$1 $2")
            .toLowerCase()
            .replace(/[ʼ’'`]/g, "")
            .split(/[^\p{L}\p{N}_]+/u)
            .filter(Boolean);
    }

    /* Групи близьких за змістом слів: дозволяють знайти «розфарбування», коли сказали «кольори». */
    const CONCEPTS = [
        ["колір", "кольор", "розфарб", "фарб", "палітр", "заливк", "градієнт", "відтінок", "темніш", "світліш", "heat", "rgb", "fill", "кольорі"],
        ["карта", "мапа", "регіон", "област", "областей", "областях"],
        ["пошук", "шукати", "шукає", "шукаю", "підказк", "автодоповнення", "знайти", "search", "find"],
        ["тема", "темна", "світла", "темну", "світлу", "темн", "світл", "перемикач", "перемикається", "перемикання", "переключення", "переключити", "переключає", "theme", "dark", "light"],
        ["телефон", "мобільн", "версія", "версії", "адаптив", "адаптація", "смартфон", "планшет", "вузьк", "підлаштов", "media", "viewport", "mobile", "phone"],
        ["діаграма", "графік", "кільце", "кільцев", "кругова", "смуга", "stack", "donut", "chart"],
        ["формула", "алгоритм", "обчислення", "обчислюється", "розрахунок", "рахується", "рахуємо", "рахує", "вираз"],
        ["клавіатура", "стрілка", "стрілки", "клавіша", "клавіші", "enter", "esc", "keyboard", "key"],
        ["анімація", "плавно", "плавне", "плавний", "transition", "easing", "з'являється", "появляється", "поява"],
        ["картка", "картки", "перевертається", "перевертаються", "flip", "card"],
        ["повзунок", "повзунка", "етап", "етапи", "slider", "range"],
        ["конструктор", "поєднання", "складається", "утворюється", "builder", "combo"],
        ["дані", "база", "бази", "базу", "базі", "даних", "surnames", "data", "json"],
        ["перевірка", "перевіряє", "перевірити", "валідація", "validate", "validation"],
        ["відсоток", "відсотки", "відсотків", "частка", "частки", "частку", "процент", "percent", "share"],
        ["прізвище", "прізвища", "прізвищ", "surname"],
        ["суфікс", "суфікси", "суфіксу", "закінчення", "suffix"],
        ["показник", "показники", "лічильник", "kpi", "число", "числа"],
        ["випадковий", "випадкова", "випадкове", "random", "рандом"],
        ["навігація", "меню", "шапка", "nav", "header"],
        ["максимум", "максимальне", "максимальна", "максимального", "найбільше", "найбільша", "найбільшу", "найбільшої", "найбільшим", "макс", "max"],
        ["мінімум", "мінімальне", "мінімальна", "найменше", "найменша", "найменшу", "найменшої", "мін", "min"],
        ["носій", "носії", "носіїв", "носіями", "носіям", "carriers", "count"]
    ];
    const conceptPrefixes = [];
    CONCEPTS.forEach((group, gi) => group.forEach((w) => {
        const lw = words(w)[0] || w;
        conceptPrefixes.push([lw.length <= 5 ? lw : lw.slice(0, 6), "§" + gi]);
    }));
    const conceptMemo = new Map();
    function conceptOf(w) {
        if (conceptMemo.has(w)) return conceptMemo.get(w);
        let key = null;
        for (let i = 0; i < conceptPrefixes.length; i++) {
            if (w.startsWith(conceptPrefixes[i][0])) { key = conceptPrefixes[i][1]; break; }
        }
        conceptMemo.set(w, key);
        return key;
    }

    /* Слова запиту: основа слова + група за змістом (якщо є). */
    function tokens(text) {
        return words(text).filter((w) => w.length > 1 && !STOP.has(w)).map((w) => ({ s: stem(w), c: conceptOf(w), w }));
    }

    /* Числівники для «алгоритм сім», «формула два три». */
    const UNITS = { один: 1, одна: 1, два: 2, дві: 2, три: 3, чотири: 4, пять: 5, шість: 6, сім: 7, вісім: 8, девять: 9, десять: 10, одинадцять: 11, дванадцять: 12, тринадцять: 13, чотирнадцять: 14, пятнадцять: 15, шістнадцять: 16, сімнадцять: 17, вісімнадцять: 18, девятнадцять: 19 };
    const TENS = { двадцять: 20, тридцять: 30 };

    function readNumber(ws, i) {
        const w = ws[i];
        if (w === undefined) return null;
        if (/^\d+$/.test(w)) return { n: Number(w), len: 1 };
        if (TENS[w]) {
            const u = UNITS[ws[i + 1]];
            return u && u < 10 ? { n: TENS[w] + u, len: 2 } : { n: TENS[w], len: 1 };
        }
        if (UNITS[w]) return { n: UNITS[w], len: 1 };
        return null;
    }

    /* Пряме звернення за номером: «алгоритм 7», «А7», «формула 2.3». Повертає номери алгоритмів/формул. */
    function directRefs(text) {
        const out = [];
        const t = String(text || "").toLowerCase().replace(/[ʼ’'`]/g, "");
        const dotted = /(?:формул\S*|номер)?\s*\(?(\d)\s*[.,]\s*(\d)\)?/.exec(t);
        if (dotted && /формул/.test(t)) out.push({ doc: `(${dotted[1]}.${dotted[2]})` });
        const ws = words(t);
        ws.forEach((w, i) => {
            if (!/^(алгоритм\S*|формул\S*)$/.test(w)) return;
            let j = i + 1;
            while (ws[j] === "номер" || ws[j] === "під" || ws[j] === "за") j++;
            const a = readNumber(ws, j);
            if (!a) return;
            if (/^формул/.test(w)) {
                const k = j + a.len;
                const sep = ws[k] === "крапка" || ws[k] === "кома" || ws[k] === "цілих" ? k + 1 : k;
                const b = readNumber(ws, sep);
                if (b && a.n <= 2 && b.n <= 9) { out.push({ doc: `(${a.n}.${b.n})` }); return; }
            }
            out.push({ id: a.n });
        });
        const letter = /(?:^|\s)[аa]\s?(\d{1,2})(?!\d)/.exec(t);
        if (letter) out.push({ id: Number(letter[1]) });
        return out;
    }

    /* ---------- індекс джерел ---------- */

    let docs = null;
    let index = null;
    let vocab = null;

    function addDoc(doc, fields) {
        const bag = new Map();
        fields.forEach(([text, w]) => {
            tokens(text).forEach(({ s, c }) => {
                if (!s || s.length < 2) return;
                if (!bag.has(s) || bag.get(s) < w) bag.set(s, w);
                if (c && (!bag.has(c) || bag.get(c) < w * 0.9)) bag.set(c, w * 0.9);
            });
        });
        doc.bag = bag;
        doc.len = bag.size;
        doc.q3 = 0;
        bag.forEach((w, s) => { if (w >= 3 && s.charAt(0) !== "§") doc.q3++; });
        docs.push(doc);
    }

    /* Кожен рядок коду теж стає джерелом: його пояснення (як у вкладці «Код») + сам код. Це дозволяє знаходити місце для нових запитань. */
    const identIndex = new Map();

    function addLineDocs() {
        const Core = window.GuideCore;
        const Short = window.GuideShort;
        Object.keys(G.files).forEach((file) => {
            if (!/\.(html|css|js)$/.test(file) || file.startsWith("data/")) return;
            const model = Core.fileModel(file);
            model.textLines.forEach((raw, li) => {
                const code = raw.trim();
                if (code.length < 6 || !/[\p{L}]{3}/u.test(code)) return;
                const decl = /^(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z_$][\w$]{2,})/.exec(code);
                if (decl && file.endsWith(".js")) {
                    const key = decl[1].toLowerCase();
                    if (!identIndex.has(key)) identIndex.set(key, []);
                    identIndex.get(key).push({ file, li, name: decl[1] });
                }
                const own = /(?:\/\/|\/\*|<!--)\s*(.*?)\s*(?:\*\/|-->)?$/.exec(code);
                let cm = "";
                try { cm = Short.comment(model, li) || ""; } catch (e) { cm = ""; }
                const note = model.notes && model.notes[li] ? plain(model.notes[li].n) : "";
                addDoc({ kind: "line", bonus: 0.8, file, li, title: code.slice(0, 110), sub: file + ":" + (li + 1), comment: cm || (own ? own[1] : "") },
                    [[cm, 3], [own ? own[1] : "", 3], [note, 2], [code, 1.5]]);
            });
        });
    }

    function build() {
        if (docs) return;
        docs = [];
        const algoByMi = new Map((G.algos || []).map((a) => [a.mi, a]));
        const fileTokens = (f) => f.replace(/[./_-]/g, " ");

        (G.moments || []).forEach((m, i) => {
            const a = algoByMi.get(i);
            const fields = [[m.q, 3], [m.short, 3], [m.a, 1], [fileTokens(m.file), 1], [m.frag, 1]];
            if (a) fields.push([a.title, 3], [a.formula, 2], [a.why, 1.5], [a.how, 1], [a.derive, 1], [a.note, 1]);
            addDoc({ kind: a ? "algo" : "moment", bonus: a ? 1.06 : 1, mi: i, algo: a || null, title: m.q, sub: m.file }, fields);
        });

        (G.qa || []).forEach((cat) => cat.items.forEach((it) => {
            addDoc({ kind: "qa", bonus: 1, it, title: plain(it.q), sub: "Питання комісії · " + cat.title },
                [[it.q, 3], [it.short, 2], [it.body, 1], [cat.title, 1]]);
        }));

        Object.keys(G.deep || {}).forEach((file) => (G.deep[file] || []).forEach((d) => {
            const at = plain(d.at);
            addDoc({ kind: "block", bonus: 0.8, file, d, title: at.slice(0, 70), sub: file },
                [[at, 2], [d.does, 2], [d.how, 1], [d.use, 1], [d.analogy, 0.5], [fileTokens(file), 1]]);
            (d.ask || []).forEach((qa) => addDoc({ kind: "ask", bonus: 0.92, file, d, q: qa[0], a: qa[1], title: plain(qa[0]), sub: file + " · " + at.slice(0, 40) },
                [[qa[0], 3], [qa[1], 1], [at, 1], [fileTokens(file), 0.7]]));
        }));

        addLineDocs();

        index = new Map();
        docs.forEach((doc, id) => doc.bag.forEach((w, s) => {
            if (!index.has(s)) index.set(s, []);
            index.get(s).push([id, w]);
        }));
        const N = docs.length;
        index.forEach((list, s) => { list.idf = Math.log(1 + N / list.length); });
        vocab = Array.from(index.keys()).filter((s) => !s.startsWith("§") && s.length >= 4);
    }

    function grams(s) {
        const p = "^" + s + "$";
        const set = new Set();
        for (let i = 0; i < p.length - 2; i++) set.add(p.slice(i, i + 3));
        return set;
    }
    function dice(a, b) {
        let n = 0;
        a.forEach((g) => { if (b.has(g)) n++; });
        return (2 * n) / (a.size + b.size);
    }

    /* До кожного слова запиту — список слів індексу, на які воно схоже (рівне, із групи, схоже написанням). */
    function expansions(s, c) {
        const out = [];
        if (index.has(s)) out.push([s, 1]);
        if (c && index.has(c)) out.push([c, 0.9]);
        if (!out.length && s.length >= 4) {
            const g = grams(s);
            let best = [];
            vocab.forEach((v) => {
                if (Math.abs(v.length - s.length) > 2) return;
                const d = dice(g, grams(v));
                if (d >= 0.55) best.push([v, d * 0.75]);
            });
            best.sort((a, b) => b[1] - a[1]);
            out.push(...best.slice(0, 4));
        }
        return out;
    }

    /* ---------- пошук ---------- */

    function search(text, alts) {
        build();
        const out = [];
        const seen = new Set();
        const push = (r) => {
            const key = r.kind + ":" + (r.doc ? r.doc.title + r.doc.sub : r.title);
            if (seen.has(key)) return;
            seen.add(key);
            out.push(r);
        };

        directRefs(text).forEach((ref) => {
            docs.forEach((doc) => {
                if (doc.kind !== "algo") return;
                if ((ref.id && doc.algo.id === "А" + ref.id) || (ref.doc && doc.algo.doc === ref.doc)) push({ doc, conf: 1, direct: true });
            });
        });

        const main = [];
        const queryWords = [];
        tokens(text).forEach((t) => { if (!main.includes(t.s)) { main.push(t.s); queryWords.push([t, 1]); } });
        (alts || []).forEach((alt) => tokens(alt).forEach((t) => { if (!main.includes(t.s)) { main.push(t.s); queryWords.push([t, 0.5]); } }));

        const score = new Map();
        const hit3 = new Map();
        const cnt = new Map();
        let known = 0;
        let maxPossible = 0;
        queryWords.forEach(([t, qw]) => {
            const s = t.s;
            const ex = expansions(s, t.c);
            if (!ex.length) return;
            const best = new Map();
            let top = 0;
            ex.forEach(([v, sim]) => {
                const list = index.get(v);
                top = Math.max(top, list.idf * sim);
                list.forEach(([id, w]) => {
                    const val = list.idf * w * sim;
                    if (!best.has(id) || best.get(id) < val) best.set(id, val);
                    if (w >= 3 && sim >= 0.85 && v.charAt(0) !== "§" && qw === 1) hit3.set(id + ":" + s, 1);
                });
            });
            maxPossible += top * 3 * qw;
            if (qw === 1) known++;
            best.forEach((val, id) => {
                score.set(id, (score.get(id) || 0) + val * qw);
                if (qw === 1) cnt.set(id, (cnt.get(id) || 0) + 1);
            });
        });

        const ranked = [];
        score.forEach((val, id) => {
            const doc = docs[id];
            let matched = 0;
            queryWords.forEach(([t]) => { if (hit3.has(id + ":" + t.s)) matched++; });
            const precision = doc.q3 ? Math.min(1, matched / Math.min(doc.q3, 6)) : 0;
            const lenPenalty = 1 / (1 + 0.12 * Math.log(1 + doc.len / 25));
            const coverage = (cnt.get(id) || 0) / Math.max(1, known);
            ranked.push({ doc, id, conf: Math.min(1, (val / (maxPossible || 1)) * doc.bonus * lenPenalty * (0.8 + 0.4 * precision) * (0.55 + 0.6 * coverage)) });
        });
        ranked.sort((a, b) => b.conf - a.conf);
        const need = Math.min(2, known);
        const lineHits = [];
        ranked.forEach((r) => {
            if (r.doc.kind === "line") {
                if (lineHits.length < 8 && (cnt.get(r.id) || 0) >= need) lineHits.push(r);
            } else if (out.length < 6) push(r);
        });
        out.lines = lineHits;
        out.tokens = queryWords.map((x) => x[0]);
        out.idents = identHits(text);
        return out;
    }

    /* ---------- відкриття результату ---------- */

    function lineOfBlock(file, d) {
        const model = window.GuideCore.fileModel(file);
        const b = model.blocks.find((x) => x.deep === d);
        return b ? b.start : -1;
    }

    function openResult(r) {
        const doc = r.doc;
        const UI = window.GuideUI;
        if (doc.kind === "moment" || doc.kind === "algo") { UI.openMoment(doc.mi); return; }
        if (doc.kind === "qa") {
            const it = doc.it;
            const code = it.code && it.code[0];
            if (code) {
                UI.openCode(code.file, code.at, { moment: { q: plain(it.q), a: plain(it.short) } });
                return;
            }
            window.GuideApp.showTab("code");
            UI.panel(plain(it.q), "Питання комісії", `<div class="moment"><span class="lbl">Коротко</span><p>${it.short}</p></div>${it.body || ""}`, []);
            return;
        }
        const line = lineOfBlock(doc.file, doc.d);
        if (line < 0) { UI.openCode(doc.file, doc.d.at); return; }
        UI.openCode(doc.file, null, { line, moment: doc.kind === "ask" ? { q: doc.q, a: plain(doc.a) } : undefined });
    }

    /* ---------- інтерфейс ---------- */

    const getSR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
    const ICON = { algo: "📐", moment: "❓", qa: "📖", ask: "💬", block: "🧩" };
    let rec = null;
    let listening = false;
    let results = [];
    let lastText = "";
    let current = -1;

    function ui() {
        let bar = $("#voice");
        if (bar) return bar;
        bar = document.createElement("div");
        bar.id = "voice";
        bar.className = "voice";
        bar.hidden = true;
        bar.innerHTML = `<div class="voice-row">
                <button type="button" id="voiceMic" class="voice-mic" aria-label="Говорити" title="Говорити (Alt+M)">🎤</button>
                <input id="voiceText" type="text" placeholder="Скажіть запитання або введіть його…" autocomplete="off" aria-label="Запитання">
                <button type="button" id="voiceGo" class="voice-go">Знайти</button>
                <button type="button" id="voiceClose" class="voice-close" aria-label="Закрити">✕</button>
            </div>
            <div class="voice-meta"><div id="voiceStatus" class="voice-status" role="status"></div><span id="voiceAI" class="voice-ai"></span><button type="button" id="voiceMore" class="voice-more" hidden>Інші варіанти ▾</button></div>
            <div id="voiceList" class="voice-list"></div>`;
        document.body.appendChild(bar);
        $("#voiceMic").addEventListener("click", () => (listening ? stopListening() : startListening()));
        $("#voiceGo").addEventListener("click", () => run($("#voiceText").value, []));
        $("#voiceClose").addEventListener("click", closeBar);
        $("#voiceMore").addEventListener("click", () => setCollapsed(!bar.classList.contains("collapsed")));
        $("#voiceText").addEventListener("keydown", (e) => {
            if (e.key === "Enter") { e.preventDefault(); run(e.target.value, []); }
        });
        $("#voiceList").addEventListener("click", (e) => {
            const b = e.target.closest("[data-vr]");
            if (b) choose(Number(b.dataset.vr));
        });
        return bar;
    }

    /* Чи запущено локального помічника (для відповідей, яких немає в довіднику). */
    function refreshAI() {
        window.GuideAnswer.pingHelper(true).then((ok) => {
            const el = $("#voiceAI");
            if (!el) return;
            el.textContent = ok ? "✨ помічник підключено" : "помічник вимкнено";
            el.className = "voice-ai " + (ok ? "on" : "off");
            el.title = ok ? "Якщо готового пояснення немає, відповідь складе помічник." : "Запустіть «Помічник Путівника» на цьому комп'ютері, щоб на нові запитання відповідь складалась автоматично.";
        });
    }

    function setCollapsed(on) {
        const bar = $("#voice");
        bar.classList.toggle("collapsed", on);
        const b = $("#voiceMore");
        b.hidden = !results.length;
        b.textContent = on ? "Інші варіанти ▾" : "Сховати варіанти ▴";
    }

    function status(msg, cls) {
        const s = $("#voiceStatus");
        s.textContent = msg;
        s.className = "voice-status" + (cls ? " " + cls : "");
    }

    function renderList() {
        const box = $("#voiceList");
        box.innerHTML = results.map((r, i) => {
            const pct = Math.round(r.conf * 100);
            return `<button type="button" class="voice-item${i === current ? " on" : ""}" data-vr="${i}">
                <span class="vi-ico">${ICON[r.doc.kind] || "•"}</span>
                <span class="vi-t">${esc(r.doc.kind === "algo" ? r.doc.algo.id + (r.doc.algo.doc ? " " + r.doc.algo.doc : "") + " · " + r.doc.algo.title : r.doc.title)}</span>
                <span class="vi-s">${esc(r.doc.sub)} · ${pct}%</span></button>`;
        }).join("");
    }

    /* Складає відповідь на запитання, спираючись на вибране джерело (i), і показує її разом із кодом. */
    function answer(i) {
        const ans = window.GuideAnswer.compose(lastText, results, i);
        window.GuideAnswer.show(ans, 0);
        return ans;
    }

    function choose(i) {
        if (!results[i]) return;
        current = i;
        renderList();
        answer(i);
    }

    /* Основний шлях: рядок запитання → найкращий збіг відкривається одразу. */
    function run(text, alts) {
        text = String(text || "").trim();
        if (!text) { status("Скажіть або введіть запитання.", "warn"); return; }
        const t0 = performance.now();
        lastText = text;
        results = search(text, alts);
        current = -1;
        current = results.length ? 0 : -1;
        renderList();
        const ans = answer(0);
        const ms = Math.max(1, Math.round(performance.now() - t0));
        const weak = !results.length || results[0].conf < 0.2;
        status(`Відповідь складено за ${ms} мс: джерел — ${ans.sources.length}, місць у коді — ${ans.locs.length}.${weak ? " Збіг слабкий — перевірте обґрунтування й відповідь помічника." : ""}`, weak ? "warn" : "ok");
        setCollapsed(results.length > 0);
    }

    function preview(text) {
        if (words(text).length < 2) return;
        results = search(text, []);
        current = -1;
        renderList();
        setCollapsed(false);
    }

    function startListening() {
        ui();
        const SR = getSR();
        if (!SR) {
            status("У цьому браузері немає голосового вводу (потрібні Chrome або Edge). Введіть запитання текстом і натисніть Enter.", "warn");
            $("#voiceText").focus();
            return;
        }
        if (listening) return;
        rec = new SR();
        rec.lang = "uk-UA";
        rec.interimResults = true;
        rec.continuous = false;
        rec.maxAlternatives = 3;
        let finalText = "";
        let finalAlts = [];
        let handled = false;

        rec.onstart = () => { listening = true; $("#voiceMic").classList.add("live"); status("Слухаю… говоріть запитання.", "live"); };
        rec.onresult = (e) => {
            let interim = "";
            for (let i = e.resultIndex; i < e.results.length; i++) {
                const res = e.results[i];
                if (res.isFinal) {
                    finalText = res[0].transcript;
                    finalAlts = [];
                    for (let k = 1; k < res.length; k++) finalAlts.push(res[k].transcript);
                } else {
                    interim += res[0].transcript;
                }
            }
            const shown = finalText || interim;
            $("#voiceText").value = shown;
            if (finalText && !handled) { handled = true; run(finalText, finalAlts); }
            else if (interim) preview(interim);
        };
        rec.onerror = (e) => {
            const msg = {
                "not-allowed": "Браузер не дав доступу до мікрофона. Дозвольте його (значок замка біля адреси) або введіть запитання текстом.",
                "service-not-allowed": "Розпізнавання мови заборонене в цьому браузері. Введіть запитання текстом.",
                "no-speech": "Нічого не почула. Натисніть 🎤 і скажіть ще раз.",
                "audio-capture": "Мікрофон не знайдено.",
                "network": "Для розпізнавання голосу потрібен інтернет. Введіть запитання текстом — пошук працює й без мережі.",
                "language-not-supported": "Цей браузер не розпізнає українську."
            }[e.error] || "Не вдалося розпізнати мову (" + e.error + ").";
            status(msg, "warn");
        };
        rec.onend = () => {
            listening = false;
            $("#voiceMic").classList.remove("live");
            const typed = $("#voiceText").value.trim();
            if (!handled && typed) { handled = true; run(typed, []); }
        };
        try { rec.start(); } catch (e) { status("Не вдалося увімкнути мікрофон.", "warn"); }
    }

    function stopListening() {
        if (rec && listening) { try { rec.stop(); } catch (e) { /* уже зупинено */ } }
    }

    function openBar(listen) {
        const bar = ui();
        bar.hidden = false;
        document.body.classList.add("voice-open");
        build();
        refreshAI();
        if (!results.length) status(getSR() ? "Натисніть 🎤 і скажіть запитання, або введіть його вручну." : "Введіть запитання й натисніть Enter (голосовий ввід є лише в Chrome та Edge).");
        if (listen) startListening(); else $("#voiceText").focus();
    }

    function closeBar() {
        stopListening();
        const bar = $("#voice");
        if (bar) bar.hidden = true;
        document.body.classList.remove("voice-open");
    }

    function toggleBar() {
        const bar = $("#voice");
        if (bar && !bar.hidden) closeBar();
        else openBar(true);
    }

    function init() {
        const topbar = $(".topbar");
        const themeBtn = $("#themeBtn");
        if (topbar && themeBtn) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.id = "voiceBtn";
            btn.className = "icon-btn voice-btn";
            btn.setAttribute("aria-label", "Голосове запитання");
            btn.title = "Запитати голосом (Alt+M)";
            btn.textContent = "🎤";
            topbar.insertBefore(btn, themeBtn);
            btn.addEventListener("click", toggleBar);
        }
        document.addEventListener("keydown", (e) => {
            if (e.altKey && e.code === "KeyM") { e.preventDefault(); toggleBar(); }
            else if (e.key === "Escape") {
                const bar = $("#voice");
                if (bar && !bar.hidden && bar.contains(document.activeElement)) closeBar();
            }
        });
        const warm = () => { try { build(); } catch (e) { /* індекс збереться при першому запиті */ } };
        if (window.requestIdleCallback) window.requestIdleCallback(warm, { timeout: 5000 });
        else setTimeout(warm, 1500);
    }

    /* Назви змінних і функцій у запитанні («що таке heatColor») → їхнє оголошення в коді. */
    function identHits(text) {
        const hits = [];
        String(text || "").split(/[^\p{L}\p{N}_$]+/u).forEach((w) => {
            const list = identIndex.get(w.toLowerCase());
            if (list && w.length >= 4) list.forEach((h) => { if (hits.length < 3) hits.push(h); });
        });
        return hits;
    }

    /* Для модуля відповідей: вага слова та збіги слів запиту з джерелом. */
    function idfOf(s, c) {
        const a = index && index.get(s);
        const b = c && index && index.get(c);
        return Math.max(a ? a.idf : 0, b ? b.idf * 0.9 : 0) || 1;
    }
    function matchedWords(doc, toks) {
        return toks.filter((t) => doc.bag.has(t.s) || (t.c && doc.bag.has(t.c))).map((t) => t.w);
    }

    window.GuideVoice = { search, run, openBar, closeBar, build, directRefs, tokens, idfOf, matchedWords, plain, _docs: () => docs };

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})();
