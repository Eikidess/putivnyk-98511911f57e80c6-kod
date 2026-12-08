/* Короткі коментарі до рядків коду: «// підсвічується», «// переносить на іншу сторінку».
   Вони не лежать у проєкті, а будуються тут: з правил для кожної мови та з пояснень назв (idents). */
(function () {
    "use strict";

    const G = window.GUIDE;
    const Core = window.GuideCore;
    const has = (o, k) => (o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null);
    const plain = (h) => String(h || "").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
    const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).replace(/[\s,;:(—-]+\S*$/, "") + "…" : s);
    const lower = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

    /* перше речення пояснення назви: «Масив прізвищ… (до 8).» → «масив прізвищ…» */
    function firstClause(html, n) {
        let s = plain(html).replace(/^(Оголошення|Функція|Змінна|Стала)[^:]{0,20}:\s*/i, "");
        const cut = s.search(/[.!?](\s|$)/);
        if (cut > 0) s = s.slice(0, cut);
        return clip(lower(s), n || 58);
    }

    function identOf(model, name) {
        const a = Core.lookupIdent(model, name);
        return a && a.what ? firstClause(a.what) : "";
    }

    /* ---------------- CSS ---------------- */

    const PROP = {
        color: "колір тексту", background: "фон", "background-color": "колір фону", display: "тип відображення", "border-radius": "заокруглення кутів",
        padding: "внутрішній відступ", "padding-left": "відступ зліва всередині", "padding-right": "відступ справа всередині", margin: "зовнішній відступ",
        "margin-top": "відступ зверху", "margin-bottom": "відступ знизу", "margin-left": "відступ зліва", "font-size": "розмір шрифту", "font-weight": "товщина шрифту",
        "font-family": "шрифт", "font-style": "нахил шрифту", font: "шрифт", gap: "проміжок між елементами", border: "рамка", "border-color": "колір рамки",
        height: "висота", width: "ширина", "min-width": "мінімальна ширина", "min-height": "мінімальна висота", "max-width": "максимальна ширина", "max-height": "максимальна висота",
        "align-items": "вирівнювання по вертикалі", "justify-content": "вирівнювання по горизонталі", "line-height": "висота рядка", "text-align": "вирівнювання тексту",
        "box-shadow": "тінь", "flex-wrap": "перенесення елементів", "flex-direction": "напрям розташування", flex: "частка вільного місця", "flex-shrink": "стискання",
        "flex-basis": "базовий розмір", opacity: "прозорість", cursor: "вигляд курсору", "z-index": "шар поверх інших", top: "відступ від верху", right: "відступ від правого краю",
        left: "відступ від лівого краю", inset: "відступи від країв", overflow: "вміст за межами", "overflow-y": "вертикальне прокручування", outline: "контур",
        "outline-offset": "відступ контуру", "letter-spacing": "відстань між літерами", "text-transform": "регістр літер", "text-decoration": "підкреслення",
        "text-decoration-color": "колір підкреслення", "box-sizing": "спосіб рахувати розмір", "backdrop-filter": "розмиття фону за елементом", "-webkit-backdrop-filter": "розмиття фону (для Safari)",
        fill: "колір заливки", stroke: "колір контуру", "stroke-width": "товщина контуру", "text-anchor": "вирівнювання підпису", "white-space": "перенесення тексту",
        "scroll-margin-top": "відступ при прокрутці до елемента", "scroll-behavior": "плавна прокрутка", "pointer-events": "реакція на мишу", "list-style": "маркери списку",
        "grid-column": "колонки сітки", "grid-template-columns": "колонки сітки", content: "вміст псевдоелемента", "accent-color": "колір елемента форми",
        filter: "ефект до елемента", perspective: "глибина 3D", "transform-style": "режим 3D", "backface-visibility": "задня сторона елемента", position: "позиціювання",
        transition: "плавна зміна", animation: "анімація", transform: "перетворення", "background-image": "картинка фону", "object-fit": "підгонка зображення"
    };

    const VARN = {
        accent: "акцентний колір", "accent-soft": "м'який акцентний", line: "колір ліній", "card-bg": "фон картки", "card-shadow": "тінь картки", "text-primary": "основний текст",
        "text-secondary": "другорядний текст", "surface-2": "фон другого рівня", "input-bg": "фон поля", "input-border": "рамка поля", "heading-strong": "колір заголовка",
        "heading-soft": "м'який заголовок", bad: "колір помилки", "c-ua": "колір «українські»", "c-ua2": "колір «українські 2»", "c-prof": "колір «професії»", "c-place": "колір «місця»",
        "c-nick": "колір «прізвиська»", "c-names": "колір «імена»", "c-ly": "колір «ліцей»", "c-foreign": "колір «іншомовні»", "button-text": "текст кнопки", "insight-bg": "фон підказки",
        "insight-text": "текст підказки", "header-text": "текст шапки", "header-shadow": "тінь шапки", "nav-link-color": "колір пунктів меню", "nav-link-hover-bg": "фон пункту при наведенні"
    };

    function cssValue(prop, v) {
        v = v.replace(/\s*!important/, "").trim();
        const m = /^var\(--([\w-]+)\)$/.exec(v);
        if (m) return has(VARN, m[1]) || "змінна " + m[1];
        if (prop === "display") {
            const D = { flex: "flex: елементи в ряд", grid: "grid: сітка", none: "прихований", block: "блок", "inline-block": "рядково-блоковий", "inline-flex": "у рядку, flex", inline: "рядковий", contents: "без власного блока" };
            return has(D, v) || v;
        }
        if (prop === "cursor") return v === "pointer" ? "«рука» (можна натиснути)" : v === "not-allowed" ? "заборонено" : v;
        if (prop === "text-align") return ({ center: "по центру", left: "ліворуч", right: "праворуч" })[v] || v;
        if (prop === "align-items" || prop === "justify-content") return ({ center: "по центру", "flex-start": "до початку", "flex-end": "до кінця", "space-between": "рівно по краях", baseline: "по рядку тексту", stretch: "розтягнути" })[v] || v;
        if (prop === "font-weight") return ({ 400: "звичайна", 500: "середня", 600: "напівжирна", 700: "жирна", 800: "дуже жирна", bold: "жирна" })[v] || v;
        if (prop === "overflow" || prop === "overflow-y") return ({ hidden: "обрізається", auto: "прокрутка за потреби", scroll: "прокрутка", visible: "видно" })[v] || v;
        if (prop === "position") return ({ relative: "відносна (опора для вкладених)", absolute: "абсолютна (за опорним батьком)", fixed: "закріплена на екрані", sticky: "«липка» при прокрутці" })[v] || v;
        if (prop === "box-sizing") return v === "border-box" ? "розмір разом із рамкою" : v;
        return v;
    }

    function cssDecl(prop, value) {
        value = value.replace(/;\s*$/, "").trim();
        const v = value;
        if (prop.startsWith("--")) return "змінна теми: " + clip(v, 30);
        if (prop === "transition") return "плавно змінюється: " + clip(v.split(",").map((x) => x.trim().split(/\s+/)[0]).join(", "), 40);
        if (prop === "animation") return "запускає анімацію «" + v.split(/\s+/)[0] + "»";
        if (prop === "transform") {
            let m;
            if ((m = /^translateY\((-?[\d.]+)(\w+)\)/.exec(v))) return (Number(m[1]) < 0 ? "піднімається на " : "опускається на ") + Math.abs(m[1]) + m[2];
            if ((m = /^translateX\((-?[\d.]+)(\w+)\)/.exec(v))) return "зсувається по горизонталі на " + m[1] + m[2];
            if ((m = /^rotateY\((-?[\d.]+)deg\)/.exec(v))) return "розвертається навколо вертикалі на " + m[1] + "° (інший бік картки)";
            if ((m = /^rotate\((-?[\d.]+)deg\)/.exec(v))) return "повертається на " + m[1] + "°";
            if ((m = /^scale\(([\d.]+)\)/.exec(v))) return Number(m[1]) > 1 ? "збільшується в " + m[1] + " раза" : "зменшується до " + m[1];
            return "перетворення: " + clip(v, 36);
        }
        if (prop === "grid-template-columns") {
            const m = /repeat\((\d+|auto-fit|auto-fill),/.exec(v);
            if (m) return /^\d+$/.test(m[1]) ? "сітка з " + m[1] + " колонок" : "сітка, колонки підбираються за шириною";
            return "колонки сітки: " + clip(v, 30);
        }
        if (prop === "box-shadow") return v === "none" ? "без тіні" : "тінь під елементом";
        if (prop === "border-radius") return /^(999px|50%|9999px)$/.test(v) ? "повністю круглі краї" : "заокруглені кути " + v;
        if (prop === "background" && /gradient/.test(v)) return "фон — градієнт";
        if (prop === "background" && /url\(/.test(v)) return "фон — картинка";
        if (prop === "filter" && /brightness/.test(v)) return "трохи темнішає (при наведенні)";
        if (prop === "opacity") return v === "0" ? "повністю прозорий (невидимий)" : v === "1" ? "повністю видимий" : "прозорість " + v;
        if (prop === "z-index") return "шар " + v + " (чим більше, тим вище)";
        if (prop === "content") return v === '""' ? "порожній вміст (малюємо лише стилем)" : "текст псевдоелемента: " + clip(v, 24);
        if (prop === "outline") return v === "none" ? "без контуру" : "контур навколо елемента";
        if (prop === "backface-visibility" || prop === "-webkit-backface-visibility") return v === "hidden" ? "задня сторона не видна (картка-«дзеркало»)" : "задня сторона видна";
        if (prop === "perspective") return "глибина 3D-ефекту " + v;
        if (prop === "transform-style") return "дочірні елементи лишаються в 3D";
        if (prop === "scroll-behavior") return "плавне прокручування сторінки";
        if (prop === "pointer-events") return v === "none" ? "ігнорує клік і наведення" : "реагує на миша";
        if (prop === "white-space") return v === "nowrap" ? "текст не переноситься" : v;
        if (prop === "accent-color") return "колір повзунка й галочок";
        if (prop === "padding" || prop === "margin") return PROP[prop] + " " + v;
        const label = has(PROP, prop);
        if (label) return label + ": " + clip(cssValue(prop, v), 38);
        return "";
    }

    function cssSelectorComment(model, sel) {
        sel = sel.replace(/\s*\{\s*$/, "").trim();
        if (sel === ":root") return "змінні світлої теми (кольори сайту)";
        if (/^\[data-theme=["']dark["']\]/.test(sel)) return "змінні темної теми";
        let m;
        if ((m = /^@media\s*\((max|min)-width:\s*([\d.]+)px\)/.exec(sel))) return (m[1] === "max" ? "екрани до " : "екрани від ") + m[2] + "px" + (m[1] === "max" && Number(m[2]) < 900 ? " (телефон)" : "");
        if (/^@media\s*\(prefers-reduced-motion/.test(sel)) return "для тих, хто вимкнув анімації в системі";
        if (/^@keyframes\s+(\S+)/.test(sel)) return "кадри анімації «" + /^@keyframes\s+(\S+)/.exec(sel)[1] + "»";
        if (/^@/.test(sel)) return "";
        const first = sel.split(",")[0].trim();
        const hover = /:hover/.test(first) ? " (при наведенні)" : /:focus/.test(first) ? " (у фокусі)" : /\.active|\[aria-pressed|\.on\b/.test(first) ? " (активний стан)" : /::?before/.test(first) ? " (додаткова прикраса ::before)" : /::?after/.test(first) ? " (додаткова прикраса ::after)" : "";
        const compound = first.split(/[\s>+~]+/).filter(Boolean).pop() || first;
        const parts = compound.match(/[#.][-\w]+/g) || [];
        for (const p of parts) {
            const hit = Core.lookupIdent(model, p);
            if (hit && hit.what) return firstClause(hit.what, 44) + hover;
        }
        const tag = /^[a-z][a-z0-9]*/i.exec(compound);
        const tags = { body: "уся сторінка", h1: "заголовок h1", h2: "заголовки h2", h3: "заголовки h3", p: "абзаци", a: "посилання", button: "кнопки", input: "поля введення", ul: "списки", li: "пункти списку", svg: "SVG-малюнки", nav: "меню", header: "шапка", main: "основний вміст", section: "секції", article: "блоки-статті", html: "кореневий елемент" };
        if (tag && has(tags, tag[0].toLowerCase()) && !parts.length) return tags[tag[0].toLowerCase()] + hover;
        if (parts.length) return "стилі для " + parts.join(" ") + hover;
        return "";
    }

    function cssComment(model, li, t) {
        if (t === "}" || t === "{") return "";
        if (/\{\s*$/.test(t)) return cssSelectorComment(model, t);
        const m = /^(-{0,2}[a-z][\w-]*)\s*:\s*(.+?);?\s*$/.exec(t);
        if (m) return cssDecl(m[1], m[2]);
        return "";
    }

    /* ---------------- HTML ---------------- */

    const TAGN = {
        header: "шапка", nav: "меню", main: "основний вміст", section: "розділ сторінки", article: "блок-стаття", aside: "бічна панель", footer: "підвал", h1: "заголовок 1-го рівня",
        h2: "заголовок 2-го рівня", h3: "підзаголовок", h4: "дрібний заголовок", p: "абзац", div: "контейнер", span: "рядковий фрагмент", button: "кнопка", input: "поле введення",
        form: "форма", label: "підпис до поля", ul: "список", ol: "нумерований список", li: "пункт списку", a: "посилання", strong: "жирний текст", b: "жирний текст", small: "дрібний текст",
        object: "вбудований файл (карта)", svg: "SVG-малюнок", circle: "коло", line: "лінія", path: "контур фігури", img: "зображення", table: "таблиця", tr: "рядок таблиці", td: "клітинка",
        th: "заголовок стовпця", details: "блок, що розгортається", summary: "заголовок розгортання", code: "код", pre: "готовий текст", meta: "службова відомість", link: "підключення файлу",
        script: "підключення скрипта", title: "назва вкладки браузера", head: "службова частина сторінки", body: "видима частина сторінки", html: "корінь документа"
    };

    function htmlComment(model, li, t, inJs) {
        let m;
        if (/^<!DOCTYPE/i.test(t)) return "оголошує: це HTML5";
        if (/^<!--/.test(t)) return "";
        if (/^<\/[a-z0-9]+>$/i.test(t)) return "";
        if ((m = /^<html\b/.exec(t))) return "мова сторінки — українська";
        if (/^<meta charset/i.test(t)) return "кодування UTF-8 (щоб працювала кирилиця)";
        if (/^<meta name="viewport"/i.test(t)) return "масштаб на телефонах";
        if ((m = /^<link rel="stylesheet" href="([^"]+)"/.exec(t))) return "підключає стилі " + m[1].split("/").pop();
        if ((m = /^<script src="([^"]+)"/.exec(t))) return "підключає скрипт " + m[1].split("/").pop();
        if ((m = /^<title>/.exec(t))) return "назва вкладки браузера";
        if ((m = /^<body\b[^>]*class="([^"]+)"/.exec(t))) return "тіло сторінки (клас " + m[1] + ")";
        const tm = /^<([a-z][a-z0-9]*)\b/i.exec(t);
        if (!tm) return "";
        const tag = tm[1].toLowerCase();
        const id = /\sid="([^"]+)"/.exec(t);
        const cls = /\sclass="([^"]+)"/.exec(t);
        if (id) {
            const hit = Core.lookupIdent(model, "#" + id[1]);
            if (hit && hit.what) return firstClause(hit.what, 54);
        }
        if (cls) {
            for (const c of cls[1].split(/\s+/)) {
                const hit = Core.lookupIdent(model, "." + c);
                if (hit && hit.what) return firstClause(hit.what, 54);
            }
        }
        if (tag === "a" && /href="([^"]+)"/.test(t)) return "посилання на " + /href="([^"]+)"/.exec(t)[1].replace(/^.*\//, "");
        if (tag === "input") return (/type="(\w+)"/.exec(t) ? { range: "повзунок", text: "поле тексту", checkbox: "прапорець", radio: "перемикач" }[/type="(\w+)"/.exec(t)[1]] : "") || "поле введення";
        if (tag === "button") return "кнопка" + (/aria-label="([^"]+)"/.test(t) ? ": " + /aria-label="([^"]+)"/.exec(t)[1] : "");
        if (tag === "object") return "вбудовує SVG-карту з окремого файлу";
        const text = />([^<]{3,})</.exec(t);
        const word = has(TAGN, tag);
        if (!word) return "";
        return word + (text ? " «" + clip(text[1].trim(), 24) + "»" : "");
    }

    /* ---------------- JavaScript ---------------- */

    const EVT = { click: "клік", input: "введення тексту", focus: "поле отримало фокус", blur: "поле втратило фокус", keydown: "натискання клавіші", mouseenter: "курсор зайшов", mouseleave: "курсор пішов", mousedown: "натискання миші", submit: "відправлення форми", load: "завантаження", resize: "зміна розміру вікна", scroll: "прокручування", themechange: "зміна теми", change: "зміна значення", pointerdown: "дотик", DOMContentLoaded: "сторінка завантажилась", mouseover: "курсор над елементом", mousemove: "рух миші" };
    const KEYN = { Escape: "Esc", ArrowDown: "стрілка вниз", ArrowUp: "стрілка вгору", Enter: "Enter" };

    function condText(c) {
        c = c.trim();
        let m;
        if ((m = /^(.+?)\.length === 0$/.exec(c))) return m[1] + " порожній";
        if ((m = /^!(.+?)\.closest\(["'](.+?)["']\)$/.exec(c))) return "клік був не по елементу " + m[2];
        if ((m = /^!(.+)$/.exec(c))) return "немає " + clip(m[1], 24);
        if ((m = /^event\.key === "(\w+)"/.exec(c))) return "натиснуто " + (KEYN[m[1]] || m[1]);
        if ((m = /^activeIndex >= 0/.exec(c))) return "якась підказка вибрана";
        return clip(c, 40);
    }

    function jsComment(model, li, t) {
        if (/^[\]\}\)]+[;,]?$/.test(t) || t === "});" || t === "})();" || t === "}," || /^\)\;?$/.test(t)) return "";
        if (/^["'`].*["'`],?$/.test(t) && !/\$\{/.test(t)) return "";
        if (/^</.test(t)) return htmlComment(model, li, t, true);
        if (/^-?\s*(?:[a-z-]+):\s*[^;]+;$/.test(t) && has(PROP, t.split(":")[0].trim())) { const mm = /^([a-z-]+):\s*(.+?);$/.exec(t); const c = mm && cssDecl(mm[1], mm[2].replace(/\$\{[^}]+\}/g, "…")); if (c) return c; }
        let m;
        if (/^["']use strict["'];?$/.test(t)) return "суворий режим: менше прихованих помилок";
        if (/^\(function \(\) \{$/.test(t)) return "самовикличний блок: змінні не потрапляють у глобальний простір";
        if (/^\}\)\(\);?$/.test(t)) return "";
        if ((m = /^(?:async\s+)?function\s+(\w+)\s*\(/.exec(t))) { const d = identOf(model, m[1]); return d ? "функція: " + d : "функція " + m[1]; }
        if ((m = /^(?:const|let|var)\s+(\w+)\s*=\s*(.*)$/.exec(t))) {
            const name = m[1]; const rhs = m[2];
            const d = identOf(model, name);
            if (d) return d;
            if (/^\(\)\s*=>|^\(?[\w,\s]*\)?\s*=>/.test(rhs)) return "коротка функція " + name;
            if (/^\$\(|getElementById|querySelector/.test(rhs)) return "знаходить елемент на сторінці";
            if (/^\[/.test(rhs)) return "масив даних";
            if (/^\{/.test(rhs)) return "об'єкт із налаштуваннями";
            if (/^"|^'/.test(rhs)) return "рядок-константа";
            if (/^-?\d/.test(rhs)) return "число-константа";
            if (/^new Map/.test(rhs)) return "словник Map";
            return "";
        }
        if ((m = /^(?:const|let|var)\s+\{([^}]*)\}\s*=\s*(.*)$/.exec(t))) return "бере потрібне з готового об'єкта: " + clip(m[1].trim(), 30);
        if ((m = /^\}?\s*else if\s*\((.*)\)\s*\{$/.exec(t))) return "інакше, якщо " + condText(m[1]);
        if (/^\}?\s*else\s*\{$/.test(t)) return "в іншому випадку";
        if ((m = /^if\s*\((.*)\)\s*\{?$/.exec(t))) return "якщо " + condText(m[1]);
        if ((m = /^return\s*(.*?);?$/.exec(t))) return m[1] ? "повертає: " + clip(m[1], 34) : "виходить із функції";
        if ((m = /^for\s*\(.*\bof\b/.exec(t))) return "цикл по елементах";
        if (/^for\s*\(/.test(t)) return "цикл";
        if (/^try\s*\{$/.test(t)) return "пробуємо (сховище може бути недоступне)";
        if (/^\}\s*catch/.test(t)) return "якщо сталась помилка — нічого не робимо";
        if ((m = /([\w$.#"'()-]+?)\.addEventListener\(\s*["'](\w+)["']/.exec(t))) return "реакція на: " + (has(EVT, m[2]) || m[2]) + (m[1] === "document" ? " (на весь документ)" : "");
        if ((m = /\.classList\.(add|remove|toggle)\(\s*["']([\w-]+)["']/.exec(t))) return ({ add: "додає клас «", remove: "прибирає клас «", toggle: "перемикає клас «" })[m[1]] + m[2] + "»";
        if (/\.preventDefault\(\)/.test(t)) return "скасовує стандартну дію браузера";
        if (/localStorage\.setItem/.test(t)) return "запам'ятовує вибір у браузері";
        if (/localStorage\.getItem/.test(t)) return "читає збережений вибір";
        if (/dispatchEvent/.test(t)) return "розсилає подію «тема змінилась»";
        if (/window\.location\.href\s*=/.test(t)) return "переносить на іншу сторінку";
        if (/window\.matchMedia/.test(t)) return "питає систему, чи темна тема";
        if (/\.setAttribute\(\s*["'](\w[\w-]*)["']/.test(t)) return "виставляє атрибут " + /\.setAttribute\(\s*["'](\w[\w-]*)["']/.exec(t)[1];
        if (/\.getAttribute\(/.test(t) && /^const|^let/.test(t) === false) return "читає атрибут елемента";
        if (/\.textContent\s*=/.test(t)) return "записує текст в елемент";
        if (/\.innerHTML\s*=\s*""/.test(t)) return "очищає вміст";
        if (/\.innerHTML\s*=/.test(t)) return "підставляє готову розмітку";
        if ((m = /\.style\.(\w+)\s*=/.exec(t))) return "змінює стиль: " + m[1];
        if ((m = /\.hidden\s*=\s*(true|false)/.exec(t))) return m[1] === "true" ? "ховає елемент" : "показує елемент";
        if (/\.appendChild\(/.test(t)) return "додає елемент на сторінку";
        if (/\.prepend\(/.test(t)) return "вставляє на початок";
        if (/document\.createElement/.test(t)) return "створює новий елемент";
        if (/\.focus\(\)/.test(t)) return "ставить курсор у поле";
        if (/^\.?\s*forEach\(|\.forEach\(/.test(t)) return "виконує дію для кожного елемента";
        if (/^\.filter\(|\.filter\(/.test(t)) return "залишає лише ті, що підходять";
        if (/^\.map\(|\.map\(/.test(t)) return "перетворює кожен елемент";
        if (/^\.sort\(|\.sort\(/.test(t)) return "сортує";
        if (/^\.slice\(|\.slice\(/.test(t)) return "бере частину масиву";
        if (/^\.join\(|\.join\(/.test(t)) return "склеює в один рядок";
        if (/\.find\(/.test(t)) return "шукає перший збіг";
        if (/\.toggle\(/.test(t)) return "перемикає стан";
        if (/Math\.random/.test(t)) return "випадкове число";
        if (/Math\.(max|min)/.test(t)) return "найбільше/найменше значення";
        if (/\.set\(/.test(t) && /index/.test(t)) return "записує в словник";
        if ((m = /^(\w+)\s*(=|\+=|-=)\s*(.+);$/.exec(t)) && model.lang === "js") { const d = identOf(model, m[1]); if (d) return "змінює: " + d; return "записує нове значення в " + m[1]; }
        if ((m = /^(\w+)(?:\.\w+)*\(.*\);?$/.exec(t))) { const d = identOf(model, m[1]); return d ? "викликає: " + d : ""; }
        if ((m = /^"?(\w+)"?\s*:\s*(.*)$/.exec(t)) && /^(surname|origin|type|suffix|region|count|regions)$/.test(m[1])) {
            return ({ surname: "прізвище", origin: "походження", type: "тип прізвища", suffix: "суфікс", region: "область з найбільшою кількістю носіїв", count: "кількість носіїв", regions: "носії по областях (код → кількість)" })[m[1]];
        }
        return "";
    }

    function svgComment(model, li, t) {
        const m = /id="UA-(\d\d)"/.exec(t);
        if (m) {
            const src = G.files["data/region-names.js"] || "";
            const r = new RegExp('"UA-' + m[1] + '"\\s*:\\s*"([^"]+)"').exec(src);
            if (r) return "область: " + r[1];
        }
        return "";
    }

    function confComment(model, li, t) {
        if (/^#|^;/.test(t) || !t) return "";
        const d = G.dict && G.dict.conf;
        const key = t.split("=")[0].trim();
        const hit = has(d, key) || has(d, t);
        if (hit && hit.w) return firstClause(hit.w, 56);
        return "";
    }

    const cache = {};

    function comment(model, li) {
        const key = model.file + ":" + li;
        if (has(cache, key) !== null) return cache[key];
        const t = (model.textLines[li] || "").trim();
        let c = "";
        const over = G.shortOver && G.shortOver[model.file];
        if (over && t) {
            const hit = Object.keys(over).find((frag) => (frag.charAt(0) === "#" ? Number(frag.slice(1)) === li + 1 : t.includes(frag)));
            if (hit) { cache[key] = over[hit]; return cache[key]; }
        }
        try {
            if (t) {
                const file = model.file;
                if (file.endsWith(".css")) c = cssComment(model, li, t);
                else if (file.endsWith(".js")) c = jsComment(model, li, t);
                else if (file.endsWith(".html")) c = htmlComment(model, li, t, false);
                else if (file.endsWith(".svg")) c = svgComment(model, li, t);
                else if (model.lang === "conf" && !file.endsWith(".json")) c = confComment(model, li, t);
            }
        } catch (e) { c = ""; }
        cache[key] = c ? clip(c, 66) : "";
        return cache[key];
    }

    function wrap(model, text) {
        if (!text) return "";
        const f = model.file;
        if (f.endsWith(".css")) return "/* " + text + " */";
        if (f.endsWith(".html") || f.endsWith(".svg")) return "<!-- " + text + " -->";
        if (f.endsWith(".js")) return "// " + text;
        return "# " + text;
    }

    window.GuideShort = { comment, wrap };
})();
