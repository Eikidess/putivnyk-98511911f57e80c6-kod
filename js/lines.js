/* Пояснення для КОЖНОГО рядка коду: що робить, до якої частини сайту належить, у якому розділі коду. */
(function () {
    "use strict";

    const G = window.GUIDE;
    const Core = window.GuideCore;
    const D = G.dict;

    const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const code = (s) => "<code>" + esc(s) + "</code>";
    const has = (o, k) => (o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null);
    const plain = (html) => String(html || "").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
    const first = (html, max) => {
        const t = plain(html);
        const m = /^(.{12,300}?[.!?…])(\s|$)/.exec(t);
        const s = m ? m[1] : t;
        return esc(s.length > (max || 230) ? s.slice(0, (max || 230) - 1) + "…" : s);
    };
    const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
    const indentOf = (l) => /^\s*/.exec(l)[0].length;

    /* ---------- частина сайту ---------- */

    const PART = {
        "index.html": "Сторінка «Пошук» (стартова)", "js/search.js": "Сторінка «Пошук» (стартова)", "css/search.css": "Сторінка «Пошук» (стартова)",
        "map.html": "Сторінка «Карта»", "js/map.js": "Сторінка «Карта»", "css/map.css": "Сторінка «Карта»",
        "history.html": "Сторінка «Історія»", "js/history.js": "Сторінка «Історія»",
        "compare.html": "Сторінка «Порівняння»", "js/compare.js": "Сторінка «Порівняння»",
        "css/story.css": "Сторінки «Історія» та «Порівняння»",
        "css/base.css": "Усі сторінки (спільний вигляд: теми, шапка, меню, поле пошуку)",
        "js/utils.js": "Усі сторінки (спільні функції, карта)", "js/layout.js": "Усі сторінки (шапка й меню)",
        "js/theme.js": "Усі сторінки (перемикач теми)", "js/theme-init.js": "Усі сторінки (початкова тема)",
        "data/surnames-data.js": "Дані: використовують «Пошук», «Карта», «Історія» та «Порівняння»",
        "data/lyceum-data.js": "Дані для сторінки «Порівняння»", "data/region-names.js": "Дані для сторінок «Карта» та «Історія»",
        "images/ukraine.svg": "Карта на сторінках «Карта» та «Історія»",
        "tools/validate-data.html": "Інструмент перевірки даних (не частина сайту)", "tools/validate-data.js": "Інструмент перевірки даних (не частина сайту)",

        "README.md": "Службовий файл: опис проєкту (на роботу сайту не впливає)",
        ".editorconfig": "Службовий файл: налаштування редактора (на роботу сайту не впливає)",
        ".gitattributes": "Службовий файл: налаштування git (на роботу сайту не впливає)",
        ".gitignore": "Службовий файл: налаштування git (на роботу сайту не впливає)",
        ".vscode/extensions.json": "Службовий файл: рекомендації для редактора (на роботу сайту не впливає)"
    };

    /* ---------- допоміжні обчислення над файлом ---------- */

    const cache = {};

    function matches(model) {
        if (cache[model.file]) return cache[model.file];
        const open = {};
        const close = {};
        const stack = [];
        model.lines.forEach((line, li) => {
            line.forEach((tok, ki) => {
                if (model.lang === "css") {
                    if (tok.t === "csspunct" && tok.v === "{") stack.push({ li, ki, c: "{" });
                    else if (tok.t === "csspunct" && tok.v === "}") { const o = stack.pop(); if (o) close[li + ":" + ki] = o; }
                } else if (model.lang === "js") {
                    if ((tok.t === "punct" && "{[(".includes(tok.v)) || (tok.t === "tplx" && tok.v === "${")) stack.push({ li, ki, c: tok.v });
                    else if ((tok.t === "punct" && "}])".includes(tok.v)) || (tok.t === "tplx" && tok.v === "}")) { const o = stack.pop(); if (o) close[li + ":" + ki] = o; }
                }
            });
        });
        // HTML: відкриті й закриті теги
        const tags = {};
        const VOID = ["meta", "link", "input", "br", "img", "hr"];
        if (model.lang === "html") {
            const st = [];
            model.lines.forEach((line, li) => {
                line.forEach((tok, ki) => {
                    if (tok.t === "lt") {
                        const nx = line[ki + 1] && line[ki + 1].t === "tag" ? line[ki + 1] : line.slice(ki + 1).find((x) => x.t === "tag");
                        if (!nx) return;
                        if (tok.v === "<") { if (!VOID.includes(nx.v)) st.push({ tag: nx.v, li }); }
                        else {
                            while (st.length && st[st.length - 1].tag !== nx.v) st.pop();
                            const o = st.pop();
                            if (o) tags[li + ":" + nx.v] = o;
                        }
                    }
                    if (tok.t === "gt" && tok.v === "/>") st.pop();
                });
            });
        }
        cache[model.file] = { close, tags };
        return cache[model.file];
    }

    function firstSig(line) { return line.find((t) => t.t !== "ws"); }

    function whereDefined(model, name) {
        const li = Core.findDecl(model, name);
        return li;
    }

    /* вказівки на ключові слова/методи в рядку */
    function tokenNotes(model, li, limit) {
        const out = [];
        const seen = {};
        (model.lines[li] || []).forEach((tok) => {
            if (["kw", "member", "fn", "id", "key", "re", "cssprop", "cssfn", "cssvar", "cssval", "cssat", "csspseudo", "csscls", "cssid", "tag", "attr"].indexOf(tok.t) === -1) return;
            const k = tok.t + tok.v;
            if (seen[k]) return;
            seen[k] = 1;
            const ex = Core.explainToken(model, tok, li);
            let text = null;
            if (ex.ident) text = first(ex.ident.what, 170);
            else if (ex.sym && ex.sym.w && !/^(Властивість або метод об'єкта|Службовий|Елемент HTML|Атрибут елемента|CSS-властивість\.|Значення властивості CSS|Вбудована функція CSS)/.test(ex.sym.w)) text = first(ex.sym.w, 170);
            if (!text) return;
            if (tok.t === "kw" && ["const", "let", "function", "return", "if", "else", "new", "true", "false", "null", "this"].indexOf(tok.v) !== -1 && out.length > 1) return;
            out.push({ w: tok.v, t: text });
        });
        return out.slice(0, limit || 6);
    }

    /* ---------- JavaScript ---------- */

    function enclosingData(model, li) {
        const L = model.textLines;
        const ind = indentOf(L[li]);
        for (let i = li - 1; i >= 0; i--) {
            if (L[i].trim() === "") continue;
            const m = /^\s*(?:const|let|var)\s+(\w+)\s*=\s*[\[{(]?/.exec(L[i]);
            if (m && indentOf(L[i]) < ind) return { name: m[1], line: i };
            if (indentOf(L[i]) < ind && /^\s*function\b/.test(L[i])) return null;
        }
        return null;
    }

    function openerPhrase(model, openLine) {
        const t = (model.textLines[openLine] || "").trim();
        let m;
        if ((m = /^function\s+(\w+)/.exec(t))) return `функції ${code(m[1] + "()")}`;
        if (/^\(function\s*\(\)/.test(t)) return "обгортки файлу (самовикликаної функції)";
        if (/^[{\[]$/.test(t)) return "елемента списку (об'єкта з даними)";
        if ((m = /^"?(\w+)"?\s*:\s*[{\[]$/.exec(t))) return `поля ${code(m[1])}`;
        if (/^window\.(\w+)\s*=\s*[{\[]/.test(t)) return "глобального набору даних";
        if ((m = /addEventListener\(\s*"([^"]+)"/.exec(t))) return `обробника події «${m[1]}»`;
        if (/^(\}\s*)?else\b/.test(t)) return "гілки «інакше»";
        if (/^if\b/.test(t)) return "умови if";
        if (/^for\b/.test(t)) return "циклу for";
        if ((m = /\.(forEach|map|filter|reduce|sort|find|some)\(/.exec(t))) return `виклику ${code("." + m[1] + "(…)")}`;
        if ((m = /^(?:const|let|var)\s+(\w+)\s*=\s*\[/.exec(t))) return `списку даних ${code(m[1])}`;
        if ((m = /^(?:const|let|var)\s+(\w+)\s*=\s*\{/.exec(t))) return `об'єкта ${code(m[1])}`;
        if ((m = /^(?:const|let|var)\s+(\w+)/.exec(t))) return `оголошення ${code(m[1])}`;
        if (/^window\.\w+\s*=\s*\{/.test(t)) return "об'єкта, що публікується в window";
        if (/^try\b/.test(t)) return "блока try";
        if (/^catch\b|^\}\s*catch/.test(t)) return "блока catch";
        if (/\{$/.test(t)) return "блока коду";
        return "виразу";
    }

    function jsLine(model, li, t, toks) {
        const L = model.textLines;
        const what = [];
        let m;
        const sig = firstSig(toks);
        const closes = matches(model).close;

        if (t === '"use strict";') {
            what.push(`Вмикає <b>суворий режим</b> JavaScript: помилки, які інакше проходили б непомітно (наприклад, використання неоголошеної змінної), перетворюються на явні.`);
        } else if (/^\(function\s*\(\)\s*\{$/.test(t)) {
            what.push(`Початок <b>самовикликаної функції</b> (IIFE): весь код файлу обгорнуто в функцію, яка виконується одразу. Змінні всередині не потрапляють у глобальний простір і не конфліктують зі змінними інших скриптів.`);
        } else if (sig && (sig.t === "punct" || sig.t === "tplx") && "})]".includes(sig.v)) {
            const kiFirst = toks.indexOf(sig);
            const o = closes[li + ":" + kiFirst];
            if (/^\}\)\(\);?$/.test(t)) what.push("Кінець обгортки файлу: функція закрита й одразу викликається <code>()</code>.");
            else if (o) {
                what.push(`Закриває конструкцію, що почалася в рядку ${o.li + 1}: ${code(clip(L[o.li].trim(), 90))} — це кінець ${openerPhrase(model, o.li)}.`);
                if (/\)\.join\(|\)\s*;?$|\);$/.test(t) && /\.(map|filter|forEach)/.test(L[o.li])) what.push("Після закриття виклик може продовжуватись ланцюжком методів (наприклад, <code>.join(\"\")</code>).");
            } else what.push("Закриваюча дужка: завершує попередню конструкцію.");
            if (/^\}\s*else/.test(t)) what.push("Далі — гілка «інакше».");
        } else if ((m = /^\}\s*else if\s*\((.*)\)\s*\{$/.exec(t))) {
            what.push(`Гілка <b>«інакше, якщо»</b>: перевіряється наступна умова ${code(m[1])}, коли попередні не справдились.`);
        } else if (/^\}\s*else\s*\{$/.test(t)) {
            what.push("Гілка <b>«інакше»</b>: виконується, коли умова if вище не справдилась.");
        } else if ((m = /^(?:async\s+)?function\s+(\w+)\s*\(([^)]*)\)/.exec(t))) {
            const uses = Core.countUses(model, m[1]) - 1;
            what.push(`<b>Оголошення функції</b> ${code(m[1] + "(" + m[2] + ")")}${m[2] ? ": у дужках — параметри, значення яких передає той, хто викликає." : ": параметрів немає."}`);
            what.push(uses > 0 ? `У цьому файлі функція викликається ${uses} раз(ів).` : "Функцію викликають з інших місць або вона є обробником.");
        } else if ((m = /^(const|let|var)\s+\{([^}]*)\}\s*=\s*(.+);?$/.exec(t))) {
            what.push(`<b>Деструктуризація</b>: з об'єкта ${code(m[3].replace(/;$/, ""))} беруться окремі члени (${code(m[2].trim())}) у однойменні змінні.`);
        } else if ((m = /^(const|let|var)\s+\[([^\]]*)\]\s*=\s*(.+);?$/.exec(t))) {
            what.push(`<b>Деструктуризація масиву</b>: елементи розкладаються по змінних ${code(m[2])}.`);
        } else if ((m = /^(const|let|var)\s+(\w+)\s*=\s*(\$\$?)\(\s*(["'`])([^"'`]*)\4/.exec(t))) {
            const idn = Core.lookupIdent(model, (m[5][0] === "#" || m[5][0] === ".") ? m[5] : "#" + m[5]);
            what.push(`Знаходить на сторінці ${m[3] === "$$" ? "<b>всі елементи</b>" : "<b>елемент</b>"} за селектором ${code(m[5])} (функція ${code(m[3])} — скорочення <code>querySelector${m[3] === "$$" ? "All" : ""}</code>) і записує в сталу ${code(m[2])}.`);
            if (idn) what.push(`Що це на сторінці: ${first(idn.what, 200)}`);
        } else if ((m = /^(const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(\[|\{)\s*$/.exec(t))) {
            what.push(`Початок <b>${m[3] === "[" ? "списку (масиву)" : "об'єкта"}</b> ${code(m[2])}: нижче йдуть його елементи${m[1] === "const" ? "; сталa не перепризначається, але вміст можна читати й перебирати" : ""}.`);
        } else if ((m = /^(const|let|var)\s+(\w+)\s*=\s*(.+);?$/.exec(t))) {
            let how = "";
            if (/^\(?[\w\s,{}=]*\)?\s*=>/.test(m[3])) how = "Сталa містить <b>функцію-стрілку</b>.";
            else if (/^new\s+(\w+)/.test(m[3])) how = `Створюється об'єкт типу ${code(RegExp.$1)} оператором ${code("new")}.`;
            else if (/^(true|false|null|-?\d)/.test(m[3])) how = "Початкове значення задано літералом.";
            else if (/^`|^["']/.test(m[3])) how = "Значення — рядок тексту.";
            else if (/^window\./.test(m[3])) how = "Значення береться з глобального об'єкта window.";
            what.push(`${m[1] === "let" ? "Оголошує <b>змінну</b>, значення якої змінюватиметься" : "Оголошує <b>сталу</b>"} ${code(m[2])}${m[1] === "const" && !/[\[{(]$/.test(m[3]) ? "" : ""}. ${how}`.trim());
            const idn = Core.lookupIdent(model, m[2]);
            if (idn) what.push(`Призначення: ${first(idn.what, 220)}`);
        } else if ((m = /^(const|let|var)\s+(\w+)\s*;?$/.exec(t))) {
            what.push(`Оголошує змінну ${code(m[2])} без початкового значення (поки undefined).`);
        } else if ((m = /^(if|while)\s*\((.*)\)\s*\{$/.exec(t))) {
            what.push(`<b>${m[1] === "if" ? "Умова" : "Цикл while"}</b>: ${m[1] === "if" ? "блок нижче виконується, лише якщо виконується" : "блок нижче повторюється, поки виконується"} вираз ${code(m[2])}.`);
            what.push(condHint(m[2]));
        } else if ((m = /^if\s*\((.*)\)\s*(return|continue|break)[^;]*;$/.exec(t))) {
            what.push(`Умова в один рядок: якщо ${code(m[1])}, то виконується ${code(m[2])}.`);
        } else if ((m = /^for\s*\((.*)\)\s*\{$/.exec(t))) {
            what.push(`<b>Цикл for</b>: ${code(m[1])} — початок; умова продовження; крок. Блок нижче повторюється, поки умова істинна.`);
        } else if (/^try\s*\{$/.test(t)) {
            what.push("Блок <b>try</b>: код усередині виконується «з обережністю»; якщо виникне помилка, керування перейде до catch.");
        } else if (/^\}\s*catch\s*\(.*\)\s*\{$/.test(t)) {
            what.push("Блок <b>catch</b>: виконується, лише якщо в try сталась помилка (наприклад, браузер заблокував localStorage). Далі сайт працює без збереження.");
        } else if ((m = /^return\b\s*(.*);?$/.exec(t))) {
            what.push(m[1].replace(/;$/, "") === "" ? "<b>Завершує функцію</b> достроково, нічого не повертаючи." : `<b>Повертає результат</b> функції: ${code(clip(m[1].replace(/;$/, ""), 110))}.`);
        } else if ((m = /^(\w[\w.$]*)\.addEventListener\(\s*(["'])([^"']+)\2/.exec(t))) {
            const ev = has(D.strings, m[3]);
            what.push(`<b>Підписує обробник події</b> «${esc(m[3])}» на ${code(m[1])}: коли подія станеться, виконається функція, передана другим аргументом.`);
            if (ev) what.push(`Подія «${esc(m[3])}»: ${first(ev.w, 200)}`);
        } else if ((m = /^(\w[\w.$]*)\.(innerHTML|textContent|value|hidden|href|src|className)\s*(\+?=)\s*(.*)$/.exec(t))) {
            const prop = m[2];
            const exp = { innerHTML: "Підставляє в елемент готовий <b>HTML</b>: старий вміст замінюється.", textContent: "Підставляє в елемент <b>простий текст</b> (без розбору HTML — це безпечно для тексту від користувача).", value: "Читає або встановлює значення поля введення.", hidden: "Показує або ховає елемент (атрибут hidden).", href: "Змінює адресу посилання або сторінки.", src: "Змінює адресу ресурсу.", className: "Задає назву класу елемента." }[prop];
            what.push(`Записує у властивість ${code(m[1] + "." + prop)} нове значення. ${exp}`);
        } else if ((m = /^(\w[\w.$]*)\.style\.(\w+)\s*=\s*(.*)$/.exec(t))) {
            what.push(`Змінює <b>вбудований стиль</b> елемента ${code(m[1])}: властивість ${code(m[2])}. Вбудований стиль сильніший за правила з CSS-файлів.`);
        } else if ((m = /^(\w[\w.$]*)\s*(=|\+=|-=)\s*(.+);$/.exec(t)) && !/^(const|let|var)\b/.test(t)) {
            const idn = Core.lookupIdent(model, m[1].split(".")[0]);
            what.push(`<b>Присвоює значення</b>: у ${code(m[1])} записується ${code(clip(m[3], 100))}.`);
            if (idn) what.push(`${code(m[1].split(".")[0])} — ${first(idn.what, 200)}`);
        } else if ((m = /^(\w[\w$]*)\(([^]*)\);?$/.exec(t))) {
            const idn = Core.lookupIdent(model, m[1]);
            const bi = has(D.js.global, m[1]);
            what.push(`<b>Викликає функцію</b> ${code(m[1] + "(" + clip(m[2], 70) + ")")}.`);
            if (idn) what.push(`Що вона робить: ${first(idn.what, 230)}`);
            else if (bi) what.push(first(bi.w, 230));
        } else if ((m = /^window\.(\w+)\s*=\s*([\[{])/.exec(t))) {
            const idn = Core.lookupIdent(model, m[1]);
            what.push(`Створює <b>глобальну змінну</b> ${code("window." + m[1])} — ${m[2] === "[" ? "список (масив)" : "об'єкт"} з даними. Скрипти сторінок читають її напряму, тому дані підключаються звичайним тегом &lt;script&gt;.`);
            if (idn) what.push(`Що там: ${first(idn.what, 220)}`);
        } else if ((m = /^"(UA-\d\d)"\s*:\s*(.*?),?$/.exec(t))) {
            const names = regionNameMap();
            const nm = names[m[1]];
            if (/^"/.test(m[2])) what.push(`Код області <b>${m[1]}</b> відповідає назві ${m[2]}. Код за стандартом ISO 3166-2:UA збігається з id фігури в SVG-карті.`);
            else what.push(`Область <b>${nm ? esc(nm) : m[1]}</b> (код ${m[1]}): ${code(m[2])} носіїв прізвища. Це оцінка моделі; сума по всіх 27 областях дорівнює загальній кількості.`);
        } else if ((m = /^"?([\w-]+)"?\s*:\s*(.*?),?$/.exec(t)) && !/^(case|default)$/.test(m[1]) && /^["\w]/.test(t) && enclosingData(model, li) === null && /^data\//.test(model.file)) {
            const idn = Core.lookupIdent(model, m[1]);
            what.push(`Поле запису ${code(m[1])} зі значенням ${code(clip(m[2], 90))}.`);
            if (idn) what.push(first(idn.what, 230));
        } else if (/^[\[{]/.test(t) || /^["'`]/.test(t) || /^\w+\s*:/.test(t) || /^\.\.\./.test(t)) {
            const en = enclosingData(model, li);
            if (en) {
                const idn = Core.lookupIdent(model, en.name);
                what.push(`<b>Елемент даних</b> у ${code(en.name)} (оголошено в рядку ${en.line + 1}): ${code(clip(t.replace(/,$/, ""), 100))}.`);
                if (idn) what.push(`Що це за дані: ${first(idn.what, 220)}`);
            } else what.push(`Частина виразу: ${code(clip(t, 110))} — продовження попереднього рядка.`);
        } else if (/^[.?:&|+\-]/.test(t)) {
            const cm = /^\.(\w+)/.exec(t);
            const me = cm && has(D.js.member, cm[1]);
            what.push(`<b>Продовження ланцюжка</b> з попереднього рядка${cm ? `: метод ${code("." + cm[1] + "()")}` : ""}.`);
            if (me) what.push(first(me.w, 230));
        } else if (/<[A-Za-z\/]/.test(t) || toks.some((x) => x.t === "tag" || x.t === "attr")) {
            return htmlLikeLine(model, li, t, toks, true);
        } else if (t) {
            what.push(`Продовження виразу з попередніх рядків: ${code(clip(t, 110))}.`);
        }
        return { what, tokens: tokenNotes(model, li, 6) };
    }

    let regionCache = null;
    function regionNameMap() {
        if (regionCache) return regionCache;
        regionCache = {};
        const re = /"(UA-\d\d)":\s*"([^"]+)"/g;
        let m;
        const src = (G.files["data/region-names.js"] || "");
        while ((m = re.exec(src))) regionCache[m[1]] = m[2];
        return regionCache;
    }

    function condHint(cond) {
        const parts = [];
        if (/^!\w/.test(cond.trim())) parts.push("Знак <code>!</code> перед виразом означає «не»: умова істинна, коли значення порожнє, відсутнє чи хибне.");
        if (/===/.test(cond)) parts.push("<code>===</code> — сувора рівність: порівнюється і значення, і тип.");
        if (/&&/.test(cond)) parts.push("<code>&&</code> — «і»: потрібно, щоб справдились обидві умови.");
        if (/\|\|/.test(cond)) parts.push("<code>||</code> — «або»: достатньо однієї з умов.");
        if (/\.length/.test(cond)) parts.push("<code>.length</code> — довжина масиву чи рядка (кількість елементів).");
        return parts.join(" ");
    }

    /* ---------- HTML-подібні рядки (теги й атрибути) ---------- */

    const TYPE_VAL = {
        submit: "Кнопка відправлення форми: клік і Enter у полі запускають один і той самий обробник submit.",
        button: "Звичайна кнопка: сама по собі форму не відправляє.",
        text: "Однорядкове текстове поле.",
        range: "Повзунок вибору числа в заданих межах.",
        "image/svg+xml": "Вміст — векторна картинка SVG: &lt;object&gt; завантажує її як окремий документ."
    };

    function htmlLikeLine(model, li, t, toks, inJs) {
        const what = [];
        const tags = toks.filter((x) => x.t === "tag").map((x) => x.v);
        const openTags = [];
        toks.forEach((x, i) => { if (x.t === "lt" && x.v === "<") { const n = toks.slice(i + 1).find((y) => y.t === "tag"); if (n) openTags.push(n.v); } });
        const closeOnly = !openTags.length && tags.length;

        if (closeOnly) {
            const o = !inJs && matches(model).tags[li + ":" + tags[0]];
            const info = has(D.html.tag, tags[0]);
            what.push(`Закриває тег ${code("<" + tags[0] + ">")}${o ? `, відкритий у рядку ${o.li + 1}` : ""}. Усе між відкриваючим і закриваючим тегом — вміст цього елемента.`);
            if (info && info.t) what.push(first(info.w, 200));
        } else if (openTags.length) {
            openTags.slice(0, 3).forEach((tg) => {
                const info = has(D.html.tag, tg);
                what.push(`Тег ${code("<" + tg + ">")}: ${info ? first(info.w, 210) : "елемент сторінки."}`);
            });
        }

        // атрибути
        const seen = {};
        for (let i = 0; i < toks.length; i++) {
            const x = toks[i];
            if (x.t !== "attr" || seen[x.v]) continue;
            seen[x.v] = 1;
            const val = (toks.slice(i + 1).find((y) => y.t === "attrstr" || y.t === "eq" || y.t === "attr") || {});
            const valStr = val.t === "attrstr" ? val.v.replace(/^["']|["']$/g, "") : "";
            const ai = has(D.html.attr, x.v) || (/^xmlns/.test(x.v) ? D.html.attr.xmlns : /^data-/.test(x.v) ? D.html.attr["data-*"] : /^aria-/.test(x.v) ? D.html.attr["aria-*"] : null);
            let line = ai ? first(ai.w, 160) : "";
            if (x.v === "type" && TYPE_VAL[valStr]) line = TYPE_VAL[valStr];
            if (x.v === "id" && valStr) { const idn = Core.lookupIdent(model, "#" + valStr); line += idn ? ` Тут: ${first(idn.what, 170)}` : ""; }
            if (x.v === "class" && valStr) { valStr.split(/\s+/).forEach((c) => { const idn = Core.lookupIdent(model, "." + c); if (idn) line += ` ${code("." + c)} — ${first(idn.what, 120)}`; }); }
            if ((x.v === "src" || x.v === "href" || x.v === "data") && /\.(js|css|svg|webp|html)$/.test(valStr)) {
                const fa = G.ann[valStr.replace(/^\.\.\//, "")];
                if (fa) line += ` Файл ${code(valStr)}: ${first(fa.what, 170)}`;
            }
            if (line) what.push(`${code(x.v + (valStr ? "=\"" + clip(valStr, 40) + "\"" : ""))}: ${line.trim()}`);
            if (what.length > 7) break;
        }

        if (!what.length) {
            const an = toks.find((x) => x.t === "attr");
            if (an) what.push(`Атрибут ${code(an.v)}: додаткове налаштування елемента.`);
        }
        if (!tags.length && !toks.some((x) => x.t === "attr")) {
            const txt = toks.map((x) => x.v).join("").trim();
            if (txt) what.push(`<b>Текст на сторінці</b>, який бачить відвідувач: «${esc(clip(txt, 150))}».`);
        }
        if (inJs) what.unshift("Рядок <b>HTML-шаблону</b> усередині JavaScript: скрипт збирає розмітку з даних і вставляє її на сторінку.");
        return { what, tokens: [] };
    }

    function htmlLine(model, li, t, toks) {
        const what = [];
        let m;
        if (/^<!DOCTYPE/i.test(t)) { what.push("Оголошує, що це документ <b>HTML5</b>: браузер працює в сучасному режимі, без «режиму сумісності» зі старими стандартами."); return { what, tokens: [] }; }
        if ((m = /^<script\s+src="([^"]+)"/.exec(t))) {
            const f = m[1].replace(/^\.\.\//, "");
            const fa = G.ann[f];
            what.push(`<b>Підключає скрипт</b> ${code(m[1])}. Скрипти виконуються у порядку підключення зверху вниз.`);
            if (fa) what.push(`Файл ${code(f)}: ${first(fa.what, 260)}`);
            if (G.ann[f] && G.ann[f].diff) what.push(`Порядок важливий: ${first(G.ann[f].diff, 200)}`);
            return { what, tokens: [] };
        }
        if ((m = /^<link\s+rel="stylesheet"\s+href="([^"]+)"/.exec(t))) {
            const f = m[1].replace(/^\.\.\//, "");
            const fa = G.ann[f];
            what.push(`<b>Підключає файл стилів</b> ${code(m[1])}.`);
            if (fa) what.push(`Файл ${code(f)}: ${first(fa.what, 260)}`);
            return { what, tokens: [] };
        }
        return htmlLikeLine(model, li, t, toks, false);
    }

    /* ---------- CSS ---------- */

    function cssSelectorOf(model, li) {
        const L = model.textLines;
        const ind = indentOf(L[li]);
        for (let i = li - 1; i >= 0; i--) {
            if (L[i].trim() === "") continue;
            if (/\{\s*$/.test(L[i]) && indentOf(L[i]) < ind) {
                let s = L[i].replace(/\{\s*$/, "").trim();
                let j = i - 1;
                while (j >= 0 && /,\s*$/.test(L[j])) { s = L[j].trim() + " " + s; j--; }
                return { sel: s, line: j + 1 };
            }
        }
        return null;
    }

    function selectorMeaning(model, sel) {
        const out = [];
        const re = /([.#][-\w]+)/g;
        let m;
        const seen = {};
        while ((m = re.exec(sel))) {
            if (seen[m[1]]) continue;
            seen[m[1]] = 1;
            const idn = Core.lookupIdent(model, m[1]);
            if (idn) out.push(`${code(m[1])} — ${first(idn.what, 150)}${idn.where ? ` (де: ${esc(idn.where)})` : ""}`);
        }
        return out.slice(0, 3);
    }

    function cssLine(model, li, t, toks) {
        const what = [];
        let m;
        const sel = cssSelectorOf(model, li);
        if (/^@media\b/.test(t)) {
            what.push(`<b>Медіазапит</b> ${code(t.replace(/\{$/, "").trim())}: правила всередині діють лише за цієї умови${/max-width/.test(t) ? " — коли вікно браузера вужче за вказану ширину (планшети, телефони)" : ""}${/prefers-reduced-motion/.test(t) ? " — коли користувач у системі просить зменшити рух" : ""}.`);
        } else if (/^@keyframes\b/.test(t)) {
            what.push(`<b>Опис анімації</b> ${code(t.replace(/\{$/, "").trim())}: кроки зміни від початку до кінця. Запускається властивістю <code>animation</code>.`);
        } else if (/^(from|to)\s*\{$/.test(t)) {
            what.push(`${t[0] === "f" ? "Початковий" : "Кінцевий"} стан анімації.`);
        } else if (/^\}$/.test(t)) {
            const o = matches(model).close;
            let li0 = -1;
            const kf = toks.findIndex((x) => x.t === "csspunct" && x.v === "}");
            const op = o[li + ":" + kf];
            if (op) li0 = op.li;
            const head = li0 >= 0 ? model.textLines[li0].trim() : "";
            what.push(li0 >= 0 ? `Закриває ${/^@media/.test(head) ? "медіазапит" : /^@keyframes/.test(head) ? "опис анімації" : "блок правил"} ${code(clip(head.replace(/\{$/, "").trim(), 70))}, що почався в рядку ${li0 + 1}.` : "Закриває блок правил.");
        } else if ((m = /^(--[\w-]+)\s*:\s*(.+);$/.exec(t))) {
            const v = has(D.css.vars, m[1]);
            const dark = sel && /dark/.test(sel.sel);
            what.push(`<b>Оголошує CSS-змінну</b> ${code(m[1])} зі значенням ${code(m[2])}${sel ? ` для ${dark ? "<b>темної теми</b>" : "<b>світлої теми</b> (за замовчуванням)"}` : ""}.`);
            if (v) what.push(`Призначення: ${first(v.w, 200)}`);
            what.push("Решта CSS не знає самого кольору — вона пише <code>var(" + esc(m[1]) + ")</code>, тому тема перемикається зміною одного атрибута.");
        } else if ((m = /^([-\w]+)\s*:\s*(.+?);?$/.exec(t)) && sel && !/\{$/.test(t)) {
            const p = has(D.css.prop, m[1]);
            what.push(`<b>Властивість</b> ${code(m[1])}: ${p ? first(p.w, 210) : "налаштування вигляду елемента."}`);
            if (p && p.y) what.push(`Чому так: ${first(p.y, 210)}`);
            what.push(`<b>Значення</b> ${code(clip(m[2].replace(/;$/, ""), 100))}.`);
            const vals = [];
            toks.forEach((x) => {
                if (["cssfn", "cssval", "cssvar", "cssnum", "csscolor"].indexOf(x.t) === -1) return;
                const ex = Core.explainToken(model, x, li);
                if (ex.sym && ex.sym.w && !/^(Значення властивості CSS|Вбудована функція CSS)/.test(ex.sym.w) && vals.length < 4 && !vals.some((v) => v.w === x.v)) vals.push({ w: x.v, t: first(ex.sym.w, 150) });
            });
            vals.forEach((v) => what.push(`${code(v.w)} — ${v.t}`));
        } else if (/\{$|,$/.test(t) || t.startsWith(".") || t.startsWith(":") || t.startsWith("#") || /^[a-z]/i.test(t)) {
            const s = t.replace(/\{\s*$/, "").trim();
            what.push(`<b>Селектор</b> ${code(s)}: правила, що йдуть нижче в фігурних дужках, застосовуються до всіх елементів, які йому відповідають.${/,$/.test(t) ? " Кома означає «або»: наступний рядок — ще один селектор, правила діють для обох." : ""}`);
            selectorMeaning(model, s).forEach((x) => what.push(x));
            if (/:hover/.test(s)) what.push("<code>:hover</code> — стан, коли курсор над елементом.");
            if (/:focus/.test(s)) what.push("<code>:focus</code> — стан, коли елемент у фокусі (курсор у полі чи вибраний клавішею).");
            if (/::before|::after/.test(s)) what.push("Псевдоелемент: додатковий елемент, створений через CSS без зміни HTML.");
            if (/\[data-theme="dark"\]/.test(s)) what.push("Правило діє лише в <b>темній темі</b>: атрибут data-theme=\"dark\" ставить скрипт.");
        } else if (t) {
            what.push(`Продовження правила: ${code(clip(t, 110))}.`);
        }
        if (sel && !/^\}$/.test(t) && !/^[-\w]+\s*\{|\{$/.test(t) && !/^@/.test(t)) {
            what.push(`Це правило належить селектору ${code(clip(sel.sel, 80))} (рядок ${sel.line + 1}).`);
            selectorMeaning(model, sel.sel).forEach((x) => what.push(x));
        }
        return { what, tokens: [] };
    }

    /* ---------- інші файли ---------- */

    function otherLine(model, li, t, toks) {
        const what = [];
        let m;
        if (model.lang === "md") {
            if ((m = /^(#{1,6})\s+(.*)$/.exec(t))) what.push(`<b>Заголовок ${m[1].length}-го рівня</b>: «${esc(m[2])}». Кількість # задає рівень вкладеності.`);
            else if (/^\|/.test(t)) what.push("Рядок <b>таблиці</b> Markdown: стовпці розділені символом |.");
            else if (/^```/.test(t)) what.push("Межа <b>блока коду</b> у Markdown: усе між двома рядками з ``` показується як код.");
            else if (/^\d+\./.test(t)) what.push("Пункт <b>нумерованого списку</b>.");
            else if (/^[-*]\s/.test(t)) what.push("Пункт <b>маркованого списку</b>.");
            else if (/^>/.test(t)) what.push("<b>Цитата чи важлива примітка</b>.");
            else what.push(`Текст опису проєкту: «${esc(clip(t, 140))}».`);
            return { what, tokens: [] };
        }
        if (model.file === ".editorconfig" || model.lang === "conf") {
            if ((m = /^([\w.-]+)\s*=\s*(.*)$/.exec(t))) {
                const d = has(D.conf, m[1]);
                what.push(`<b>Налаштування</b> ${code(m[1])} = ${code(m[2])}.${d ? " " + first(d.w, 200) : ""}`);
            } else if (/^\[.*\]$/.test(t)) what.push(`<b>Секція</b> ${code(t)}: правила нижче діють для файлів, що відповідають шаблону.`);
            else if (/^!/.test(t)) what.push(`Знак <code>!</code> — виняток: ${code(t.slice(1))} усе ж відстежується git.`);
            else if (/^\*\s/.test(t) || /^\*\./.test(t)) what.push(`Шаблон файлів ${code(t)}: правило для всіх відповідних файлів.`);
            else what.push(`Запис ${code(t)}: файли чи папки з такою назвою ігноруються git.`);
            return { what, tokens: [] };
        }
        if (model.file.endsWith(".json")) {
            if ((m = /^"([^"]+)"\s*:\s*(.*)$/.exec(t))) what.push(`Ключ ${code(m[1])} зі значенням ${code(clip(m[2], 60))}.`);
            else what.push(`Елемент даних JSON: ${code(clip(t, 80))}.`);
            return { what, tokens: [] };
        }
        return { what: [`Рядок ${code(clip(t, 110))}.`], tokens: [] };
    }

    /* ---------- головна функція ---------- */

    function explainLine(model, li) {
        const text = model.textLines[li] || "";
        const t = text.trim();
        const toks = model.lines[li] || [];
        let res;
        if (!t) return null;
        if (model.file.endsWith(".svg")) {
            res = htmlLikeLine(model, li, t, toks, false);
            if (/^d="|^d=/.test(t)) res = { what: ["Атрибут <code>d</code>: послідовність команд малювання контуру (m — перемістити, числа — координати). Саме цей рядок і є «форма області» на карті."], tokens: [] };
            if (/^<\?xml/.test(t)) res = { what: ["Службовий заголовок XML: версія й кодування. SVG — різновид XML."], tokens: [] };
            if (/^<!--/.test(t)) res = { what: ["Коментар із файлу карти (залишений програмою, у якій її створено)."], tokens: [] };
        } else if (model.lang === "js") res = jsLine(model, li, t, toks);
        else if (model.lang === "html") res = htmlLine(model, li, t, toks);
        else if (model.lang === "css") res = cssLine(model, li, t, toks);
        else res = otherLine(model, li, t, toks);

        const block = Core.blockAt(model, li);
        const note = model.notes[li] || null;
        return {
            line: li + 1,
            text: t,
            what: res.what,
            tokens: res.tokens || [],
            note,
            part: PART[model.file] || "",
            block,
            where: partOfLine(model, li, block)
        };
    }

    function partOfLine(model, li, block) {
        const bits = [];
        if (PART[model.file]) bits.push(PART[model.file]);
        return bits;
    }

    window.GuideLines = { explainLine, PART };
})();
