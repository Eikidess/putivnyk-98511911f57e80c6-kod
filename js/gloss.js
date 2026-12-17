/* Додає в дужках коротке пояснення при першій згадці терміна в тексті пояснення. */
(function () {
    "use strict";

    const G = window.GUIDE;
    const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    let compiled = null;

    function compile() {
        const list = (G.glossTerms || []).slice().sort((a, b) => b.term.length - a.term.length);
        compiled = list.map((x) => {
            const edge = /^[A-Za-z]/.test(x.term) ? "(?<![\\w$.-])" : "(?<![\\p{L}\\d_-])";
            const tail = /^[A-Za-z]/.test(x.term) ? "(?![\\p{L}\\d_$-]|\\.(?:html|js|css|svg|json|webp))" : "(?![\\p{L}\\d_$-])";
            return { term: x.term, text: x.text, re: new RegExp(edge + reEsc(x.term) + tail, "u") };
        });
    }

    const note = (text) => ` <span class="term">(${esc(text)})</span>`;

    /* html — фрагмент розмітки; skip — слова, які не треба пояснювати (сам предмет пояснення) */
    function apply(html, skip) {
        if (!compiled) compile();
        const skipSet = {};
        (skip || []).forEach((s) => { skipSet[s] = true; });
        const parts = String(html).split(/(<[^>]+>)/);
        const used = {};
        const stack = [];
        let pendingAfterCode = [];
        let skipAt = -1;
        const holds = [];
        let budget = 14; // ліміт пояснень в одному вікні, щоб текст не розпливався

        for (let i = 0; i < parts.length; i++) {
            const p = parts[i];
            if (p.charAt(0) === "<") {
                const m = /^<\/?\s*([a-z0-9]+)/i.exec(p);
                if (m) {
                    const tag = m[1].toLowerCase();
                    const closing = p.charAt(1) === "/";
                    if (!closing && skipAt < 0 && /linecode|refcode|"moment"|"algo"|"answer"/.test(p)) skipAt = stack.length;
                    if (!closing && !/\/>$/.test(p) && !/^(br|hr|img|input)$/.test(tag)) stack.push(tag);
                    if (closing) {
                        const idx = stack.lastIndexOf(tag);
                        if (idx >= 0) stack.length = idx;
                        if (skipAt >= 0 && stack.length <= skipAt) skipAt = -1;
                        if (tag === "code" && pendingAfterCode.length && !stack.includes("code")) {
                            parts[i] = p + pendingAfterCode.map((t) => note(t)).join("");
                            pendingAfterCode = [];
                        }
                    }
                }
                continue;
            }
            if (skipAt >= 0 || stack.includes("button") || stack.includes("h4") || stack.includes("a")) continue;
            const inCode = stack.includes("code");
            if (!p.trim() || budget <= 0) continue;
            let txt = p;
            for (const x of compiled) {
                if (budget <= 0) break;
                if (used[x.term] || skipSet[x.term]) continue;
                const m = x.re.exec(txt);
                if (!m) continue;
                used[x.term] = true;
                const end = m.index + m[0].length;
                const after = txt.slice(end);
                if (/^\s*\(/.test(after) || /^\s*\(/.test(parts[i + 1] === "</code>" ? (parts[i + 2] || "") : "")) continue;
                budget--;
                if (inCode) pendingAfterCode.push(x.text);
                else {
                    const wrapped = txt.charAt(m.index - 1) === "(" && after.charAt(0) === ")";
                    const cut = wrapped ? end + 1 : end;
                    holds.push(note(x.text));
                    txt = txt.slice(0, cut) + "\u0001" + (holds.length - 1) + "\u0002" + txt.slice(cut);
                }
            }
            parts[i] = txt.replace(/\u0001(\d+)\u0002/g, (m0, n) => holds[Number(n)]);
        }
        return parts.join("");
    }

    window.GuideGloss = { apply };
})();
