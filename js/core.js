/* Ядро: токенізатори коду та рушій пояснень. */
(function () {
    "use strict";

    const G = window.GUIDE;

    const JS_KW = new Set([
        "const", "let", "var", "function", "return", "if", "else", "for", "while", "do", "switch", "case", "break",
        "continue", "new", "this", "class", "typeof", "instanceof", "in", "of", "try", "catch", "finally", "throw",
        "async", "await", "delete", "void", "null", "undefined", "true", "false"
    ]);

    const OPS = ["===", "!==", "...", "=>", "==", "!=", "<=", ">=", "&&", "||", "??", "?.", "++", "--", "+=", "-=", "*=", "/=", "%=",
        "+", "-", "*", "/", "%", "=", "<", ">", "!", "?", ":", "&", "|", "^", "~"];

    /* ---------- мова за розширенням ---------- */

    function langOf(file) {
        const name = file.split("/").pop();
        if (/\.(js)$/.test(name)) return "js";
        if (/\.json$/.test(name)) return "js";
        if (/\.html$/.test(name)) return "html";
        if (/\.svg$/.test(name)) return "html";
        if (/\.css$/.test(name)) return "css";
        if (/\.md$/.test(name)) return "md";
        return "conf";
    }

    /* ---------- HTML-фрагмент (використовується і в .html, і всередині шаблонних рядків JS) ---------- */

    function htmlFragment(text, st, push) {
        const reTag = /(<!--[\s\S]*?(?:-->|$))|(<\/?)([A-Za-z][\w-]*)|(\/?>)|("[^"]*"?|'[^']*'?)|(=)|(\s+)|([^\s<>"'=]+)|([\s\S])/y;
        const reText = /(<!--[\s\S]*?(?:-->|$))|(<\/?)([A-Za-z][\w-]*)|(\s+)|([^<\s]+)|([\s\S])/y;
        let i = 0;
        while (i < text.length) {
            if (st.q) {
                const end = text.indexOf(st.q, i);
                if (end === -1) { push("attrstr", text.slice(i)); i = text.length; continue; }
                push("attrstr", text.slice(i, end + 1));
                i = end + 1;
                st.q = null;
                continue;
            }
            if (st.inTag) {
                reTag.lastIndex = i;
                const m = reTag.exec(text);
                i = reTag.lastIndex;
                if (m[1]) push("com", m[1]);
                else if (m[2]) { push("lt", m[2]); push("tag", m[3]); st.inTag = true; }
                else if (m[4]) { push("gt", m[4]); st.inTag = false; }
                else if (m[5]) {
                    push("attrstr", m[5]);
                    const q = m[5][0];
                    if (m[5].length < 2 || m[5][m[5].length - 1] !== q) st.q = q;
                } else if (m[6]) push("eq", m[6]);
                else if (m[7]) push("ws", m[7]);
                else if (m[8]) push("attr", m[8]);
                else push("text", m[9]);
            } else {
                reText.lastIndex = i;
                const m = reText.exec(text);
                i = reText.lastIndex;
                if (m[1]) push("com", m[1]);
                else if (m[2]) { push("lt", m[2]); push("tag", m[3]); st.inTag = true; }
                else if (m[4]) push("ws", m[4]);
                else if (m[5]) push("text", m[5]);
                else push("text", m[6]);
            }
        }
    }

    /* ---------- JavaScript ---------- */

    /* Що лежить усередині шаблонного рядка: розмітка, стилі чи просто текст. */
    function templateKind(src, start) {
        const end = src.indexOf("`", start);
        const chunk = src.slice(start, end === -1 ? start + 600 : Math.min(end, start + 600));
        if (/<[A-Za-z\/!]/.test(chunk)) return "html";
        if (/[{}]/.test(chunk) && /[-\w]+\s*:\s*[^;{}]+;/.test(chunk)) return "css";
        return "text";
    }

    function tokenizeJs(src) {
        const toks = [];
        const n = src.length;
        const stack = [{ k: "code", depth: 0 }];
        let prev = null;
        let i = 0;

        const push = (t, v) => {
            toks.push({ t, v });
            if (t !== "ws" && t !== "com") prev = { t, v };
        };

        const regexAllowed = () => {
            if (!prev) return true;
            if (prev.t === "op") return true;
            if (prev.t === "punct") return "([{,;:".includes(prev.v);
            if (prev.t === "kw") return ["return", "typeof", "case", "in", "of"].includes(prev.v);
            return false;
        };

        while (i < n) {
            const ctx = stack[stack.length - 1];

            if (ctx.k === "tpl") {
                let j = i;
                let buf = "";
                while (j < n) {
                    const c = src[j];
                    if (c === "\\") { buf += src.slice(j, j + 2); j += 2; continue; }
                    if (c === "`") break;
                    if (c === "$" && src[j + 1] === "{") break;
                    buf += c;
                    j++;
                }
                if (buf) {
                    ctx.st = ctx.st || {};
                    if (ctx.kind === "html") htmlFragment(buf, ctx.st, push);
                    else if (ctx.kind === "css") tokenizeCss(buf, ctx.st, push);
                    else push("str", buf);
                }
                i = j;
                if (i >= n) break;
                if (src[i] === "`") { push("str", "`"); stack.pop(); i++; }
                else { push("tplx", "${"); stack.push({ k: "expr", depth: 0 }); i += 2; }
                continue;
            }

            const c = src[i];

            if (/\s/.test(c)) {
                let j = i + 1;
                while (j < n && /\s/.test(src[j])) j++;
                push("ws", src.slice(i, j));
                i = j;
                continue;
            }

            if (c === "/" && src[i + 1] === "/") {
                let j = src.indexOf("\n", i);
                if (j === -1) j = n;
                push("com", src.slice(i, j));
                i = j;
                continue;
            }

            if (c === "/" && src[i + 1] === "*") {
                let j = src.indexOf("*/", i + 2);
                j = j === -1 ? n : j + 2;
                push("com", src.slice(i, j));
                i = j;
                continue;
            }

            if (c === "`") {
                push("str", "`");
                stack.push({ k: "tpl", kind: templateKind(src, i + 1) });
                i++;
                continue;
            }

            if (c === '"' || c === "'") {
                let j = i + 1;
                while (j < n && src[j] !== c && src[j] !== "\n") {
                    if (src[j] === "\\") j++;
                    j++;
                }
                j = Math.min(n, j + 1);
                push("str", src.slice(i, j));
                i = j;
                continue;
            }

            if (c === "/" && regexAllowed()) {
                let j = i + 1;
                let inClass = false;
                while (j < n && src[j] !== "\n") {
                    if (src[j] === "\\") { j += 2; continue; }
                    if (src[j] === "[") inClass = true;
                    else if (src[j] === "]") inClass = false;
                    else if (src[j] === "/" && !inClass) break;
                    j++;
                }
                j++;
                while (j < n && /[a-z]/.test(src[j])) j++;
                push("re", src.slice(i, j));
                i = j;
                continue;
            }

            if (/[0-9]/.test(c)) {
                const m = /^\d[\d_]*(\.\d+)?([eE][+-]?\d+)?/.exec(src.slice(i, i + 40));
                push("num", m[0]);
                i += m[0].length;
                continue;
            }

            if (/[A-Za-z_$]/.test(c)) {
                const m = /^[A-Za-z_$][\w$]*/.exec(src.slice(i, i + 80));
                const w = m[0];
                const after = /^\s*(.)/.exec(src.slice(i + w.length, i + w.length + 6));
                let t;
                if (JS_KW.has(w)) t = "kw";
                else if (prev && prev.t === "punct" && prev.v === ".") t = "member";
                else if (after && after[1] === ":" && prev && prev.t === "punct" && (prev.v === "{" || prev.v === ",")) t = "key";
                else if (after && after[1] === "(") t = "fn";
                else t = "id";
                push(t, w);
                i += w.length;
                continue;
            }

            if (ctx.k === "expr") {
                if (c === "{") { ctx.depth++; push("punct", c); i++; continue; }
                if (c === "}") {
                    if (ctx.depth === 0) { push("tplx", "}"); stack.pop(); i++; continue; }
                    ctx.depth--; push("punct", c); i++; continue;
                }
            }

            const op = OPS.find((o) => src.startsWith(o, i));
            if (op) { push("op", op); i += op.length; continue; }

            if ("{}()[];,.".includes(c)) { push("punct", c); i++; continue; }

            push("op", c);
            i++;
        }
        return toks;
    }

    /* ---------- HTML ---------- */

    function tokenizeHtml(src) {
        const toks = [];
        const push = (t, v) => toks.push({ t, v });
        const st = { inTag: false };
        let rest = src;

        while (rest.length) {
            const m = /<(style|script)\b[^>]*>/i.exec(rest);
            if (!m) { htmlFragment(rest, st, push); break; }

            const upto = m.index + m[0].length;
            htmlFragment(rest.slice(0, upto), st, push);
            const kind = m[1].toLowerCase();
            const closeAt = rest.toLowerCase().indexOf("</" + kind, upto);
            const inner = closeAt === -1 ? rest.slice(upto) : rest.slice(upto, closeAt);
            const innerTokens = kind === "style" ? tokenizeCss(inner) : tokenizeJs(inner);
            innerTokens.forEach((t) => toks.push(t));
            rest = closeAt === -1 ? "" : rest.slice(closeAt);
            st.inTag = false;
        }
        return toks;
    }

    /* ---------- CSS ---------- */

    function tokenizeCss(src, st, pushExt) {
        const toks = [];
        const n = src.length;
        st = st || {};
        const stack = st.stack || (st.stack = []);
        let atPrelude = !!st.atPrelude;
        let inValue = !!st.inValue;
        let i = 0;
        const push = pushExt || ((t, v) => toks.push({ t, v }));
        const rest = () => src.slice(i, i + 200);

        while (i < n) {
            const c = src[i];

            if (/\s/.test(c)) {
                let j = i + 1;
                while (j < n && /\s/.test(src[j])) j++;
                push("ws", src.slice(i, j));
                i = j;
                continue;
            }

            if (c === "/" && src[i + 1] === "*") {
                let j = src.indexOf("*/", i + 2);
                j = j === -1 ? n : j + 2;
                push("com", src.slice(i, j));
                i = j;
                continue;
            }

            if (c === "{") {
                stack.push(atPrelude ? "at" : "rule");
                atPrelude = false;
                inValue = false;
                push("csspunct", c);
                i++;
                continue;
            }

            if (c === "}") {
                stack.pop();
                inValue = false;
                push("csspunct", c);
                i++;
                continue;
            }

            const inRule = stack.length && stack[stack.length - 1] === "rule";

            if (inRule) {
                if (c === ";") { inValue = false; push("csspunct", c); i++; continue; }

                if (!inValue) {
                    const m = /^(--[\w-]+|[-\w]+)(?=\s*:)/.exec(rest());
                    if (m) {
                        push(m[1].startsWith("--") ? "cssvar" : "cssprop", m[1]);
                        i += m[1].length;
                        continue;
                    }
                    if (c === ":") { inValue = true; push("csspunct", c); i++; continue; }
                }

                if (c === '"' || c === "'") {
                    let j = i + 1;
                    while (j < n && src[j] !== c) { if (src[j] === "\\") j++; j++; }
                    push("cssvalstr", src.slice(i, j + 1));
                    i = j + 1;
                    continue;
                }
                let m;
                if ((m = /^#[0-9a-fA-F]{3,8}\b/.exec(rest()))) { push("csscolor", m[0]); i += m[0].length; continue; }
                if ((m = /^-?(\d+\.?\d*|\.\d+)(%|[a-zA-Z]+)?/.exec(rest()))) { push("cssnum", m[0]); i += m[0].length; continue; }
                if ((m = /^--[\w-]+/.exec(rest()))) { push("cssvar", m[0]); i += m[0].length; continue; }
                if ((m = /^[-\w]+(?=\()/.exec(rest()))) { push("cssfn", m[0]); i += m[0].length; continue; }
                if ((m = /^[-\w]+/.exec(rest()))) { push("cssval", m[0]); i += m[0].length; continue; }
                push("csspunct", c);
                i++;
                continue;
            }

            let m;
            if ((m = /^@[\w-]+/.exec(rest()))) { atPrelude = true; push("cssat", m[0]); i += m[0].length; continue; }
            if ((m = /^\.[-\w]+/.exec(rest()))) { push("csscls", m[0]); i += m[0].length; continue; }
            if ((m = /^#[-\w]+/.exec(rest()))) { push("cssid", m[0]); i += m[0].length; continue; }
            if ((m = /^::?[-\w]+(\([^)]*\))?/.exec(rest()))) { push("csspseudo", m[0]); i += m[0].length; continue; }
            if ((m = /^\[[^\]]*\]/.exec(rest()))) { push("cssattr", m[0]); i += m[0].length; continue; }
            if ((m = /^[-\w]+/.exec(rest()))) { push(atPrelude ? "cssmedia" : "csstag", m[0]); i += m[0].length; continue; }
            if (c === ";") { atPrelude = false; }
            push("csspunct", c);
            i++;
        }
        st.atPrelude = atPrelude;
        st.inValue = inValue;
        return toks;
    }

    /* ---------- Markdown та конфігураційні файли ---------- */

    function tokenizeMd(src) {
        const toks = [];
        src.split("\n").forEach((line, idx, all) => {
            if (/^#{1,6}\s/.test(line)) toks.push({ t: "mdh", v: line });
            else {
                const parts = line.split(/(`[^`]*`|\s+)/);
                parts.forEach((p) => {
                    if (!p) return;
                    if (/^\s+$/.test(p)) toks.push({ t: "ws", v: p });
                    else if (p.startsWith("`")) toks.push({ t: "mdcode", v: p });
                    else toks.push({ t: "text", v: p });
                });
            }
            if (idx < all.length - 1) toks.push({ t: "ws", v: "\n" });
        });
        return toks;
    }

    function tokenizeConf(src) {
        const toks = [];
        src.split("\n").forEach((line, idx, all) => {
            if (/^\s*[#;]/.test(line)) toks.push({ t: "com", v: line });
            else if (/^\s*\[.*\]\s*$/.test(line)) toks.push({ t: "confsec", v: line });
            else if (/^\s*[\w.-]+\s*=/.test(line)) {
                const m = /^(\s*)([\w.-]+)(\s*=\s*)(.*)$/.exec(line);
                toks.push({ t: "ws", v: m[1] }, { t: "confkey", v: m[2] }, { t: "op", v: m[3] }, { t: "confval", v: m[4] });
            } else if (line.trim()) toks.push({ t: "confpat", v: line });
            else toks.push({ t: "ws", v: line });
            if (idx < all.length - 1) toks.push({ t: "ws", v: "\n" });
        });
        return toks;
    }

    /* ---------- розбиття потоку токенів на рядки ---------- */

    function toLines(tokens) {
        const lines = [[]];
        tokens.forEach((tok) => {
            if (tok.v.indexOf("\n") === -1) {
                lines[lines.length - 1].push(tok);
                return;
            }
            const parts = tok.v.split("\n");
            parts.forEach((part, i) => {
                if (i > 0) lines.push([]);
                if (part) lines[lines.length - 1].push({ t: tok.t, v: part });
            });
        });
        return lines;
    }

    const fileCache = {};

    function fileModel(file) {
        if (fileCache[file]) return fileCache[file];

        const text = G.files[file];
        const lang = langOf(file);
        const tokens = lang === "js" ? tokenizeJs(text)
            : lang === "html" ? tokenizeHtml(text)
            : lang === "css" ? tokenizeCss(text)
            : lang === "md" ? tokenizeMd(text)
            : tokenizeConf(text);

        const lines = toLines(tokens);
        const textLines = text.split("\n");

        // блоки з анотацій: початок знаходимо за фрагментом тексту
        const ann = G.ann[file] || {};
        const blocks = [];
        let cursor = 0;
        (ann.blocks || []).forEach((b) => {
            let at = -1;
            for (let li = cursor; li < textLines.length; li++) {
                if (textLines[li].includes(b.at)) { at = li; break; }
            }
            if (at === -1) {
                (G.warnings = G.warnings || []).push(`[${file}] блок не знайдено: ${b.at}`);
                return;
            }
            blocks.push(Object.assign({}, b, { start: at }));
            cursor = at + 1;
        });
        blocks.forEach((b, idx) => { b.end = idx + 1 < blocks.length ? blocks[idx + 1].start - 1 : textLines.length - 1; });

        // глибокі пояснення блоків (content/deep-*.js)
        ((G.deep && G.deep[file]) || []).forEach((d) => {
            const hit = blocks.find((x) => (x.at && x.at.includes(d.at)) || (x.title && x.title.includes(d.at)));
            if (hit) hit.deep = d;
            else (G.warnings = G.warnings || []).push(`[${file}] глибокий опис без блока: ${d.at}`);
        });

        // примітки до окремих рядків
        const notes = {};
        let nc = 0;
        (ann.lines || []).forEach((ln) => {
            let at = -1;
            for (let li = nc; li < textLines.length; li++) {
                if (textLines[li].includes(ln.at)) { at = li; break; }
            }
            if (at === -1) {
                (G.warnings = G.warnings || []).push(`[${file}] рядок не знайдено: ${ln.at}`);
                return;
            }
            notes[at] = ln;
            nc = at;
        });

        const model = { file, lang, text, textLines, lines, blocks, notes };
        fileCache[file] = model;
        return model;
    }

    function blockAt(model, lineIdx) {
        let found = null;
        model.blocks.forEach((b) => {
            if (lineIdx >= b.start && lineIdx <= b.end) found = b;
        });
        return found;
    }

    /* ---------- пошук оголошення ідентифікатора ---------- */

    function findDecl(model, name) {
        const esc = name.replace(/[$]/g, "\\$");
        const patterns = [
            new RegExp("(?:const|let|var|function)\\s+" + esc + "\\b"),
            new RegExp("(?:const|let|var)\\s*\\{[^}]*\\b" + esc + "\\b[^}]*\\}\\s*="),
            new RegExp("\\(\\s*[^)]*\\b" + esc + "\\b[^)]*\\)\\s*=>"),
            new RegExp("\\b" + esc + "\\s*=>"),
            new RegExp("function\\s*\\w*\\s*\\([^)]*\\b" + esc + "\\b")
        ];
        for (let li = 0; li < model.textLines.length; li++) {
            for (const p of patterns) {
                if (p.test(model.textLines[li])) return li;
            }
        }
        return -1;
    }

    function countUses(model, name) {
        const esc = name.replace(/[$]/g, "\\$");
        const re = new RegExp("(^|[^\\w$])" + esc + "(?![\\w$])", "g");
        return (model.text.match(re) || []).length;
    }

    /* ---------- пояснення для токена ---------- */

    function strHint(v) {
        const s = v.replace(/^[`"']|[`"']$/g, "");
        if (G.dict.strings && G.dict.strings[s]) return G.dict.strings[s];
        if (/^UA-\d\d$/.test(s)) return { t: "Код області", w: "Код регіону за міжнародним стандартом ISO 3166-2:UA (UA-05 — Вінницька область тощо). Так області підписані в SVG-карті, і за цим кодом дані прізвищ прив'язуються до фігур на карті.", y: "Єдиний код зв'язує три місця: id фігури в SVG, ключі в data/surnames-data.js та назви в data/region-names.js." };
        if (/^#[-\w]+$/.test(s)) return { t: "Селектор за id", w: "Рядок виду #назва — це CSS-селектор елемента з id=\"назва\"; його передають у querySelector або $().", y: "id унікальний на сторінці, тому пошук елемента точний і швидкий." };
        if (/^\.[-\w]+$/.test(s)) return { t: "Селектор за класом", w: "Рядок виду .назва — це CSS-селектор елементів із class=\"назва\".", y: "Класи дозволяють вибрати одразу багато однотипних елементів." };
        if (/\.(js|css|html|svg|webp)$/.test(s)) return { t: "Шлях до файлу", w: "Відносний шлях до файлу проєкту: браузер шукає його відносно поточної сторінки.", y: "Відносні шляхи працюють однаково локально, у Live Server і на GitHub Pages." };
        if (/^(0|[1-9]\d*)$/.test(s)) return { t: "Рядок із числом", w: "Число, записане як текст. Для обчислень його перетворюють функцією toNumber/parseInt.", y: "У даних count зберігається рядком з пробілами для читабельності («107 878»)." };
        return null;
    }

    /* Пошук у глосарії за значенням рядка: «#id», «.клас» або кілька класів через пробіл. */
    function nameLookup(s, projectIdent, strict) {
        if (!s) return null;
        if (strict) return /^[#.][-\w]+$/.test(s) ? projectIdent(s) : null;
        const words = s.split(/\s+/).filter(Boolean);
        for (const w of words) {
            const hit = projectIdent("#" + w) || projectIdent("." + w);
            if (hit) return hit;
        }
        return null;
    }

    function mdHint(v) {
        if (v === "|" || /^\|?-{3,}\|/.test(v) || /^\|[-|]+$/.test(v)) return { t: "Таблиця Markdown", w: "Символ | розділяє стовпці таблиці; рядок із тире (---|---) відокремлює заголовок від даних.", y: "На GitHub такий запис відображається як охайна таблиця." };
        if (/^\*\*/.test(v) || /\*\*$/.test(v)) return { t: "Жирний текст", w: "Слова між подвійними зірочками **…** виділяються жирним шрифтом.", y: "Простий спосіб виділити головне у README." };
        if (/^\d+\.$/.test(v)) return { t: "Нумерований список", w: "Число з крапкою на початку рядка створює пункт нумерованого списку.", y: "Кроки запуску записані по порядку." };
        if (v === "-" || v === "*") return { t: "Маркер списку", w: "Тире на початку рядка створює пункт маркованого списку.", y: "" };
        if (v === ">") return { t: "Цитата або примітка", w: "Рядок, що починається з >, виділяється як цитата чи важлива примітка.", y: "Тут — попередження про відкриття файлу з диска." };
        if (/^\[.*\]\(.*\)/.test(v)) return { t: "Посилання", w: "Запис [текст](адреса) створює клікабельне посилання.", y: "Джерела даних у README — посиланнями." };
        return { t: "Текст", w: "Звичайний текст опису проєкту: його читають люди, на роботу сайту він не впливає.", y: "README — «візитівка» проєкту на GitHub." };
    }

    function fieldDecl(model, name) {
        const re = new RegExp("(^|[^\\w$.])" + name.replace(/[$]/g, "\\$") + "\\s*:");
        return model.textLines.findIndex((l) => re.test(l));
    }

    function numHint(model, v, lineIdx) {
        const line = model.textLines[lineIdx] || "";
        if (/"UA-\d\d"\s*:/.test(line)) return { t: "Число " + v, w: "Кількість носіїв прізвища в області з цим кодом (UA-xx). Це оцінка моделі; сума по всіх 27 областях дорівнює загальній кількості носіїв.", y: "Цілі числа без пробілів зручні для обчислень; перевіряє їх tools/validate-data.js." };
        if (/(color|from|to)\s*:\s*\[/.test(line)) return { t: "Канал кольору " + v, w: "Одне з трьох чисел [R, G, B] (червоний, зелений, синій) від 0 до 255. Разом вони задають колір контрольної точки палітри.", y: "Числа підібрано візуально, щоб перехід від світлого до темного кольору виглядав плавно." };
        if (/stop\s*:/.test(line)) return { t: "Положення " + v, w: "Положення контрольної точки на шкалі від 0 (мінімум) до 1 (максимум).", y: "Три точки (0, 0.5, 1) дають плавний градієнт із трьох кольорів." };
        return { t: "Число " + v, w: "Числове значення: розмір, кількість, затримка, поріг або коефіцієнт. Що саме воно означає тут, пояснено в примітках до рядка й блока.", y: "Конкретне значення підібрано експериментально так, щоб результат виглядав і працював добре." };
    }

    function explainToken(model, tok, lineIdx) {
        const D = G.dict;
        const out = { token: tok.v, kind: "", sym: null, ident: null, extra: [] };
        const v = tok.v;
        const t = tok.t;

        const get = (obj, key) => (obj && Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : null);
        const fileAnn = G.ann[model.file] || {};

        const projectIdent = (name) => get(fileAnn.idents, name) || get(G.idents, name);

        if (t === "kw") {
            out.kind = "ключове слово JavaScript";
            out.sym = get(D.js.kw, v);
        } else if (t === "member") {
            out.kind = "метод або властивість (після крапки)";
            out.sym = get(D.js.member, v) || (projectIdent(v) ? null : { t: v, w: "Властивість або метод об'єкта: звертання через крапку.", y: "Так в JavaScript отримують вкладені дані та викликають дії об'єкта. Якщо поле створене в цьому файлі — кнопка «Оголошення» покаже, де воно задане." });
            out.ident = projectIdent(v);
            if (!get(D.js.member, v) && model.lang === "js") {
                const field = fieldDecl(model, v);
                if (field >= 0 && field !== lineIdx) out.extra.push({ type: "decl", line: field, uses: countUses(model, v) });
            }
        } else if (t === "fn" || t === "id") {
            out.kind = t === "fn" ? "виклик функції" : "ім'я (змінна, функція, об'єкт)";
            out.ident = projectIdent(v);
            out.sym = get(D.js.global, v) || get(D.js.member, v);
            if (!out.ident && !out.sym && model.lang === "js") {
                const decl = findDecl(model, v);
                if (decl >= 0) out.extra.push({ type: "decl", line: decl, uses: countUses(model, v) });
            } else if (out.ident && model.lang === "js") {
                const decl = findDecl(model, v);
                if (decl >= 0 && decl !== lineIdx) out.extra.push({ type: "decl", line: decl, uses: countUses(model, v) });
            }
        } else if (t === "key") {
            out.kind = "ключ об'єкта";
            out.ident = projectIdent(v);
            out.sym = out.ident ? null : { t: v, w: "Назва поля в об'єкті {ключ: значення}.", y: "Об'єкт групує пов'язані дані під зрозумілими назвами." };
        } else if (t === "str") {
            out.kind = "рядок (текст)";
            const hint = strHint(v);
            out.sym = hint || { t: "Рядок", w: "Текст у лапках. У коді рядки використовують для підписів, селекторів, назв файлів і HTML-шаблонів.", y: "Лапки показують комп'ютеру, що це текст, а не команда." };
            out.ident = nameLookup(v.replace(/^[`"']|[`"']$/g, ""), projectIdent, true);
        } else if (t === "num") {
            out.kind = "число";
            out.sym = get(D.js.num, v) || numHint(model, v, lineIdx);
        } else if (t === "re") {
            out.kind = "регулярний вираз";
            out.sym = get(D.js.regex, v) || { t: "Регулярний вираз", w: "Шаблон для пошуку й заміни тексту між слешами /…/ з прапорцями після (g — усі збіги, i — без урахування регістру).", y: "Один рядок шаблону замінює кілька умов і циклів." };
        } else if (t === "op" || t === "punct") {
            out.kind = "символ";
            out.sym = get(D.sym, v) || get(D.sym, v.trim()) || { t: v.trim(), w: "Службовий символ мови.", y: "" };
        } else if (t === "tplx") {
            out.kind = "вставка в шаблонний рядок";
            out.sym = get(D.sym, v === "}" ? "}_tpl" : v);
        } else if (t === "com") {
            out.kind = "коментар";
            out.sym = D.sym.comment;
        } else if (t === "tag") {
            out.kind = "HTML-тег";
            out.sym = get(D.html.tag, v) || { t: "<" + v + ">", w: "Елемент HTML.", y: "" };
        } else if (t === "attr") {
            out.kind = "HTML-атрибут";
            out.sym = get(D.html.attr, v) || (/^xmlns/.test(v) ? D.html.attr.xmlns : /^data-/.test(v) ? D.html.attr["data-*"] : /^aria-/.test(v) ? D.html.attr["aria-*"] : { t: v, w: "Атрибут елемента: додаткове налаштування або значення.", y: "" });
        } else if (t === "attrstr") {
            out.kind = "значення атрибута";
            out.sym = { t: "Значення атрибута", w: "Текст у лапках, що задає значення атрибута (наприклад, назву класу, адресу файлу чи підпис).", y: "Значення читають CSS (для оформлення) і JavaScript (для пошуку елементів)." };
            out.ident = nameLookup(v.replace(/^["']|["']$/g, ""), projectIdent, false);
        } else if (t === "lt" || t === "gt" || t === "eq") {
            out.kind = "символ HTML";
            out.sym = get(D.html.sym, v) || get(D.sym, v);
        } else if (t === "cssprop") {
            out.kind = "CSS-властивість";
            out.sym = get(D.css.prop, v) || { t: v, w: "CSS-властивість.", y: "" };
        } else if (t === "cssval") {
            out.kind = "значення CSS";
            out.sym = get(D.css.val, v) || { t: v, w: "Значення властивості CSS.", y: "" };
        } else if (t === "cssfn") {
            out.kind = "функція CSS";
            out.sym = get(D.css.fn, v) || { t: v + "()", w: "Вбудована функція CSS.", y: "" };
        } else if (t === "cssnum") {
            out.kind = "число з одиницею";
            out.sym = cssNumHint(v);
        } else if (t === "csscolor") {
            out.kind = "колір";
            out.sym = { t: "Колір " + v, w: "Колір у шістнадцятковому записі #RRGGBB: пари цифр — червоний, зелений, синій канали.", y: "Це короткий і загальноприйнятий спосіб задати точний колір." };
        } else if (t === "cssvar") {
            out.kind = "змінна CSS";
            out.sym = get(D.css.vars, v) || { t: v, w: "Власна CSS-змінна (custom property): ім'я починається з двох дефісів. Задається в :root, а читається функцією var(" + v + ").", y: "Змінна дозволяє змінити колір в одному місці, а не в сотні правил, і саме так працює перемикання тем." };
        } else if (t === "csscls") {
            out.kind = "селектор класу";
            out.ident = projectIdent(v);
            out.sym = { t: "Клас " + v, w: "Селектор .назва вибирає всі елементи з class=\"назва\" і застосовує до них правила.", y: "Класи можна повторно використовувати на багатьох елементах — на відміну від id." };
        } else if (t === "cssid") {
            out.kind = "селектор id";
            out.ident = projectIdent(v);
            out.sym = { t: "Ідентифікатор " + v, w: "Селектор #назва вибирає єдиний елемент з id=\"назва\".", y: "Використовується там, де елемент на сторінці один (кнопка, заголовок, карта)." };
        } else if (t === "csspseudo") {
            out.kind = "псевдоклас / псевдоелемент";
            out.sym = get(D.css.pseudo, v.replace(/\(.*\)$/, "")) || { t: v, w: "Псевдоклас: стан елемента (наприклад, наведення курсору) або його частина.", y: "" };
        } else if (t === "cssat") {
            out.kind = "@-правило";
            out.sym = get(D.css.at, v) || { t: v, w: "Спеціальне правило CSS.", y: "" };
        } else if (t === "cssattr") {
            out.kind = "селектор атрибута";
            out.sym = { t: "Селектор атрибута " + v, w: "Вибирає елементи за значенням атрибута, наприклад [hidden] або path[id^=\"UA-\"] (id починається з UA-).", y: "Дозволяє вибрати групу схожих елементів без додаткових класів." };
        } else if (t === "csstag") {
            out.kind = "селектор тегу";
            out.sym = get(D.html.tag, v) ? { t: v, w: "Селектор за назвою тегу: правило діє на всі елементи <" + v + ">. " + D.html.tag[v].w, y: "" } : (get(D.css.media, v) || { t: v, w: "Селектор за назвою тегу.", y: "" });
        } else if (t === "cssmedia") {
            out.kind = "умова медіазапиту";
            out.sym = get(D.css.media, v) || { t: v, w: "Частина умови медіазапиту.", y: "" };
        } else if (t === "csspunct" || t === "cssvalstr") {
            out.kind = t === "cssvalstr" ? "рядок CSS" : "символ CSS";
            out.sym = get(D.css.sym, v) || { t: v, w: "Службовий символ CSS.", y: "" };
        } else if (t === "confsec" || t === "confkey" || t === "confval" || t === "confpat") {
            out.kind = "налаштування";
            out.sym = (D.conf && get(D.conf, v.trim())) || null;
        } else if (t === "mdh") {
            out.kind = "заголовок Markdown";
            out.sym = { t: "Заголовок", w: "Рядок, що починається з #, — заголовок; кількість # задає рівень.", y: "" };
        } else if (t === "mdcode") {
            out.kind = "код у тексті";
            out.sym = { t: "Фрагмент коду", w: "Текст у зворотних лапках `…` показується моноширинним шрифтом як код або назва файлу.", y: "" };
        } else if (t === "text") {
            out.kind = model.lang === "md" ? "текст" : "текст на сторінці";
            out.sym = model.lang === "md" ? mdHint(v) : { t: "Текст", w: "Звичайний текст — те, що користувач бачить на сторінці.", y: "" };
        } else {
            out.kind = "частина коду";
        }

        return out;
    }

    function cssNumHint(v) {
        const m = /^(-?[\d.]+)(%|[a-z]*)$/.exec(v);
        const unit = m ? m[2] : "";
        const num = m ? m[1] : v;
        const U = G.dict.css.units || {};
        const base = unit ? (U[unit] || { w: "Одиниця виміру «" + unit + "»." }) : { w: "Число без одиниць (для таких властивостей, як flex, opacity, z-index, line-height — це коефіцієнт або порядковий номер)." };
        return { t: "Значення " + v, w: base.w, y: base.y || "Конкретне число підібране візуально: так, щоб відступи й розміри виглядали гармонійно." , num };
    }

    function lookupIdent(model, name) {
        const fileAnn = G.ann[model.file] || {};
        const has = (o, k) => o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null;
        return has(fileAnn.idents, name) || has(G.idents, name);
    }

    window.GuideCore = { langOf, fileModel, blockAt, explainToken, findDecl, countUses, tokenizeJs, tokenizeCss, tokenizeHtml, strHint, lookupIdent, nameLookup };
})();
