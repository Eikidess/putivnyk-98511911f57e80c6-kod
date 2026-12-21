/* Посилання «де цей код у проєкті»: [підпис, файл, фрагмент рядка, пояснення].
   Для вкладки «Сайт» — G.uimapDeep[селектор].see, для вкладки «Код» — G.See(файл, початок блока, список). */
(function () {
    const G = window.GUIDE;
    const warn = (m) => (G.warnings = G.warnings || []).push(m);

    G.See = (file, at, list) => {
        const e = (G.deep[file] || []).find((x) => x.at.includes(at));
        if (!e) { warn(`[See] немає блока «${at}» у ${file}`); return; }
        e.see = (e.see || []).concat(list);
    };
    const U = (sel, list) => {
        if (!G.uimapDeep[sel]) { warn(`[uimapDeep] немає ключа «${sel}»`); return; }
        G.uimapDeep[sel].see = list;
    };

    /* ---------- вкладка «Сайт» ---------- */

    U("#ukraineMap", [
        ["Тег карти на сторінці", "map.html", '<object id="ukraineMap"', "підключає файл-малюнок"],
        ["Розмір карти", "css/map.css", "#ukraineMap {", "100% на 100% рамки"],
        ["Завантаження карти", "js/utils.js", "function loadMap", "чекає SVG і віддає список областей"],
        ["Стилі всередині карти", "js/utils.js", "function mapCss", "колір, контур, підсвітка при наведенні"],
        ["Події областей", "js/map.js", "function bindRegionEvents", "mouseenter / mouseleave / click"],
        ["Розфарбування", "js/map.js", "function colorRegions", "колір за кількістю носіїв"],
        ["Перехід кількості в колір", "js/map.js", "function heatColor", "шкала від світлого до насиченого"],
        ["Самі області", "images/ukraine.svg", "<path", "по одному контуру на область"]
    ]);
    U("#suffixMap", [
        ["Тег карти на сторінці", "history.html", '<object id="suffixMap"', "той самий файл ukraine.svg"],
        ["Рамка карти", "css/story.css", ".suffix-map {", "висота 430px, заокруглення"],
        ["Уся логіка карти суфіксів", "js/history.js", "function initSuffixMap", "кнопки, підпис, фарбування"],
        ["Підрахунок часток", "js/history.js", "function computeShares", "частка групи в кожній області"],
        ["Колір за часткою", "js/history.js", "function ramp(t)", "від світлого до насиченого"]
    ]);
    U("#themeToggle, .theme-toggle", [
        ["Кнопка зі значками (HTML у JS)", "js/layout.js", "function themeToggle", "кружечок, сонце й місяць"],
        ["Вигляд кнопки", "css/base.css", ".theme-toggle {", "коло 44×44, фон, підйом при наведенні"],
        ["Ховає місяць у світлій темі", "css/base.css", ".theme-toggle .icon-moon {", "display: none"],
        ["Ховає сонце в темній темі", "css/base.css", ':root[data-theme="dark"] .theme-toggle .icon-sun', "display: none"],
        ["Кольори двох тем", "css/base.css", ':root[data-theme="dark"] {', "змінні темної теми"],
        ["Клік перемикає тему", "js/theme.js", 'document.addEventListener("click"', "data-theme + localStorage"],
        ["Тема до малювання сторінки", "js/theme-init.js", 'localStorage.getItem("site-theme")', "щоб сторінка не «блимала»"],
        ["Карта перефарбовується", "js/utils.js", 'document.addEventListener("themechange", applyTheme)', "реакція на зміну теми"]
    ]);
    U("nav a", [
        ["Пункти меню", "js/layout.js", "const NAV_ITEMS", "адреса + підпис"],
        ["Який пункт активний", "js/layout.js", "function currentFile", "назва поточної сторінки"],
        ["Збірка посилань", "js/layout.js", ".map((item) =>", "клас active для поточного"],
        ["Вигляд меню", "css/base.css", "nav a {", "біле посилання без підкреслення"]
    ]);
    U("#siteHeader, header", [
        ["Шапку наповнює скрипт", "js/layout.js", "header.innerHTML", "заголовок, кнопка теми, меню"],
        ["Порожня шапка на сторінці", "map.html", '<header id="siteHeader">', "лише контейнер"],
        ["Вигляд шапки", "css/base.css", "header {", "градієнт, відступи, тінь"]
    ]);
    U("#finderInput, .finder-input", [
        ["Поле в HTML", "index.html", '<input id="finderInput"', "тип text, підказка-плейсхолдер"],
        ["Вигляд поля", "css/search.css", ".finder-input {", "велике, заокруглене"],
        ["Підказки при введенні", "js/search.js", "function updateSuggestions", "фільтр за початком слова"],
        ["Стрілки й Esc", "js/search.js", 'input.addEventListener("keydown"', "↑ ↓ Esc"]
    ]);
    U(".finder-btn", [
        ["Кнопка в HTML", "index.html", '<button class="finder-btn"', "submit із лупою"],
        ["Вигляд кнопки", "css/search.css", ".finder-btn {", "круг 62×62 із градієнтом"],
        ["Піднімання при наведенні", "css/search.css", ".finder-btn:hover {", "translateY(-2px)"],
        ["Обробка відправлення", "js/search.js", 'form.addEventListener("submit"', "перевірка прізвища в наборі даних"],
        ["Перехід на карту", "js/search.js", "function openMap", "map.html?q=…"]
    ]);
    U("#suggestions, .suggestions-list", [
        ["Список у HTML", "index.html", '<ul id="suggestions"', "порожній, схований"],
        ["Вигляд списку", "css/base.css", ".suggestions-list {", "випадайка під полем"],
        ["Створення підказок", "js/search.js", "function updateSuggestions", "li для кожного збігу"],
        ["Ховання списку", "js/search.js", "function hideSuggestions", "hidden = true"]
    ]);
    U(".finder-card", [
        ["Картка в HTML", "index.html", 'class="finder-card" href="map.html"', "посилання з заголовком і описом"],
        ["Вигляд картки", "css/search.css", ".finder-card {", "матове скло"],
        ["Піднімання при наведенні", "css/search.css", ".finder-card:hover", "підйом, рамка, тінь"]
    ]);
    U("#region-name", [
        ["Заголовок у HTML", "map.html", 'id="region-name"', "початковий напис"],
        ["Вигляд заголовка", "css/map.css", "#region-name {", "жирний, колір теми"],
        ["Що писати, коли нічого не наведено", "js/map.js", "function idleHeading", "прізвище, область або стандартний напис"],
        ["Назва при наведенні", "js/map.js", "function bindRegionEvents", "mouseenter / mouseleave"],
        ["Словник назв", "data/region-names.js", "UA-", "код області → назва"]
    ]);
    U(".map-block", [
        ["Рамка в HTML", "map.html", "map-block", "біла картка з картою"],
        ["Розміри рамки", "css/map.css", ".map-block {", "flex: 2, висота екрана"],
        ["Що відбувається, коли карта готова", "js/map.js", "function onMapReady", "події областей і пошук з адреси"]
    ]);
    U(".region-insight", [
        ["Плашка в панелі", "js/map.js", '<p id="regionInsight" class="region-insight">', "порожній абзац"],
        ["Вигляд плашки", "css/map.css", ".region-insight {", "блакитний фон"],
        ["Ховання порожньої", "css/map.css", ".region-insight:empty {", "display: none"],
        ["Запис тексту", "js/map.js", "function setInsight", "кількість носіїв в області"]
    ]);
    U(".step-nav", [
        ["Меню в HTML", "history.html", 'id="stepNav"', "сім посилань-якорів"],
        ["Липке меню", "css/story.css", ".step-nav {", "position: sticky"],
        ["Активний пункт", "js/history.js", "const stepObserver", "IntersectionObserver"]
    ]);
    U(".flip-card", [
        ["Дані карток (групи імен)", "js/history.js", "const NAME_GROUPS", "назва, зразок, список імен"],
        ["Створення карток (HTML)", "js/history.js", "function initNameCards", "лицьовий і зворотний бік"],
        ["Перевертання по кліку", "js/history.js", "function flip(card)", "перемикає клас flipped"],
        ["Глибина 3D", "css/story.css", ".flip-card {", "perspective"],
        ["Обертовий шар", "css/story.css", ".flip-inner {", "preserve-3d + transition"],
        ["Дві сторони", "css/story.css", ".flip-face {", "backface-visibility: hidden"],
        ["Зворотний бік заздалегідь повернутий", "css/story.css", ".flip-back {", "rotateY(180deg)"],
        ["Поворот при перегортанні", "css/story.css", ".flip-card.flipped .flip-inner {", "rotateY(180deg)"]
    ]);
    U("#christianTabs", [
        ["Контейнер у HTML", "history.html", 'id="christianTabs"', "порожній"],
        ["Дані вкладок", "js/history.js", "const CHRISTIAN_NAMES", "імена за епохами"],
        ["Заповнення", "js/history.js", "function initChristianNames", "викликає makeTabs"],
        ["Універсальні вкладки", "js/history.js", "function makeTabs", "кнопки + панель"]
    ]);
    U(".chip", [
        ["Універсальні вкладки", "js/history.js", "function makeTabs", "ставить клас active"],
        ["Вигляд кнопки", "css/story.css", ".chip {", "овал-«пігулка»"],
        ["Вибрана кнопка", "css/story.css", ".chip.active {", "синій фон"]
    ]);
    U(".tab-panel", [
        ["Перезапуск анімації", "js/history.js", "void panel.offsetWidth", "трюк з offsetWidth"],
        ["Вигляд панелі", "css/story.css", ".tab-panel {", "анімація fadeUp"],
        ["Кадри анімації", "css/story.css", "@keyframes fadeUp", "виринання знизу"]
    ]);
    U("#stageRange", [
        ["Повзунок у HTML", "history.html", 'id="stageRange"', "range 0…3"],
        ["Дані етапів", "js/history.js", "const STAGES", "заголовок, текст, мітки"],
        ["Логіка повзунка", "js/history.js", "function initStages", "show(index)"],
        ["Підписи під повзунком", "css/story.css", ".tick {", "position: absolute; left: var(--pos)"]
    ]);
    U("#rootChips, #suffixChips, .builder", [
        ["Конструктор у HTML", "history.html", 'id="rootChips"', "порожні колонки кнопок"],
        ["Дані коренів", "js/history.js", "const ROOTS", "корінь, тип, поєднання"],
        ["Дані суфіксів", "js/history.js", "const SUFFIX_DEFS", "назва й опис"],
        ["Логіка конструктора", "js/history.js", "function initBuilder", "render() перемальовує формулу"],
        ["Дві колонки", "css/story.css", ".builder {", "grid 1fr 1fr"]
    ]);
    U(".formula", [
        ["Формула в HTML", "history.html", 'class="formula"', "aria-live"],
        ["Вигляд формули", "css/story.css", ".formula {", "градієнтна картка"],
        ["Малювання формули", "js/history.js", "formula.innerHTML", "корінь + суфікс = прізвище"]
    ]);
    U("#mapChips", [
        ["Контейнер у HTML", "history.html", 'id="mapChips"', "порожній"],
        ["Групи суфіксів", "js/history.js", "const SUFFIX_GROUPS", "-енко, -ук, -ов, -ко…"],
        ["Вибір групи й фарбування", "js/history.js", "function initSuffixMap", "paint()"]
    ]);
    U(".tile-grid, .tile", [
        ["Дані плиток", "js/history.js", "const TILES", "прізвище, категорія, значення"],
        ["Малювання плиток", "js/history.js", "function initTiles", "renderGrid / renderDetail"],
        ["Місце в топ-100", "js/history.js", "function rankInTop", "пошук в індексі"],
        ["Вигляд плитки", "css/story.css", ".tile {", "кнопка-фішка"],
        ["Піднімання при наведенні", "css/story.css", ".tile:hover {", "translateY + rotate"]
    ]);
    U(".modern-card", [
        ["Дані карток", "js/history.js", "const MODERN_CARDS", "п’ять тем"],
        ["Створення карток", "js/history.js", "function initModern", "шаблон картки"],
        ["Вигляд картки", "css/story.css", ".modern-card {", "рамка, фон"],
        ["Сітка карток", "css/story.css", ".modern-grid {", "auto-fit / minmax"]
    ]);
    U(".kpi", [
        ["Дані показників і розмітка", "js/compare.js", "function initKpis", "чотири картки"],
        ["Набігання чисел", "js/compare.js", "function animateKpis", "requestAnimationFrame"],
        ["Коли запускається", "js/compare.js", "function trigger", "при появі на екрані"],
        ["Вигляд картки", "css/story.css", ".kpi {", "велика цифра"],
        ["Сітка показників", "css/story.css", ".kpi-grid {", "auto-fit / minmax"]
    ]);
    U(".bar-line, #catChart, #sufChart", [
        ["Малювання рядків", "js/compare.js", "function renderBarRows", "підпис, доріжка, число"],
        ["Дані діаграми категорій", "js/compare.js", "function initCategoryChart", "частки з трьох вибірок"],
        ["Дані діаграми суфіксів", "js/compare.js", "function initSuffixChart", "частки за суфіксами"],
        ["Рух смуги", "css/story.css", ".chart.in .bar {", "ширина з --w"],
        ["Доріжка й смуга", "css/story.css", ".bar-track {", "фон доріжки"],
        ["Рядок діаграми", "css/story.css", ".bar-line {", "три колонки"],
        ["Додає клас in", "js/compare.js", "function initScrollEffects", "IntersectionObserver"]
    ]);
    U(".legend-item", [
        ["Статична легенда", "js/compare.js", "function renderStaticLegend", "span із квадратиком"],
        ["Легенда-кнопки", "js/compare.js", "function initStackChart", "button.legend-item"],
        ["Приглушення груп", "js/compare.js", "function applyDim", "dim-… та off"],
        ["Вигляд позначки", "css/story.css", ".legend-item {", "квадратик + назва"],
        ["Приглушена позначка", "css/story.css", ".legend-item.off {", "opacity: 0.4"],
        ["Приглушені сегменти", "css/story.css", ".stack-bar.dim-names .seg", ":not([data-cat])"]
    ]);
    U("#stackChart, .stack-bar, .seg", [
        ["Створення смуги", "js/compare.js", "function initStackChart", "сегменти, легенда, панель"],
        ["Ширина сегмента", "css/story.css", ".chart.in .seg {", "flex-basis: var(--w)"],
        ["Вигляд сегмента", "css/story.css", ".seg {", "кнопка-секція"],
        ["Смуга", "css/story.css", ".stack-bar {", "flex-ряд"],
        ["Панель прізвищ", "css/story.css", ".names-panel {", "результат кліку"]
    ]);
    U(".donut, #donutWrap", [
        ["Малювання кільця", "js/compare.js", "function initDonut", "SVG із трьох кіл"],
        ["Заповнення дуг", "js/compare.js", "function animateDonut", "stroke-dasharray"],
        ["Розмір кільця", "css/story.css", ".donut {", "180×180"],
        ["Колір і товщина дуг", "css/story.css", ".donut circle {", "stroke-width, transition"],
        ["Число в центрі", "css/story.css", ".donut-text {", "fill, text-anchor"]
    ]);
    U(".match", [
        ["Підрахунок збігів", "js/compare.js", "const matches = []", "ліцей × топ-100"],
        ["Малювання карток", "js/compare.js", "function initMatches", "шаблон картки"],
        ["Вигляд картки", "css/story.css", ".match {", "анімація pop"]
    ]);
    U(".reveal, .story-block", [
        ["Початковий і кінцевий стан", "css/story.css", ".reveal {", "opacity 0 → 1"],
        ["Видимий блок", "css/story.css", ".reveal.in {", "на місці"],
        ["Клас in додає (історія)", "js/history.js", "function initScrollEffects", "IntersectionObserver"],
        ["Клас in додає (порівняння)", "js/compare.js", "function initScrollEffects", "IntersectionObserver"]
    ]);
    U(".search-page", [
        ["Клас на body", "index.html", '<body class="search-page">', "стартова сторінка"],
        ["Фонова картина", "css/search.css", ".search-page::before", "background.webp"]
    ]);

    /* ---------- вкладка «Код»: пов’язані блоки ---------- */

    G.See("js/layout.js", "function themeToggle", [
        ["Як значки перемикаються (CSS)", "css/base.css", ".theme-toggle .icon-moon {", "місяць схований, поки тема світла"],
        ["Що відбувається при кліку", "js/theme.js", 'document.addEventListener("click"', "перемикає data-theme"],
        ["Кольори двох тем", "css/base.css", ':root[data-theme="dark"] {', "що саме змінюється в темній"]
    ]);
    G.See("js/theme.js", "document.addEventListener", [
        ["Кнопка, на яку тут клікають", "js/layout.js", "function themeToggle", "її створює layout.js"],
        ["Що робить data-theme (CSS)", "css/base.css", ':root[data-theme="dark"] {', "змінні темної теми"],
        ["Як тема читається при відкритті", "js/theme-init.js", 'localStorage.getItem("site-theme")', "до малювання сторінки"]
    ]);
    G.See("js/history.js", "function initNameCards", [
        ["Глибина 3D", "css/story.css", ".flip-card {", "perspective: 1000px"],
        ["Обертовий шар", "css/story.css", ".flip-inner {", "preserve-3d, transition"],
        ["Дві сторони", "css/story.css", ".flip-face {", "backface-visibility: hidden"],
        ["Поворот при перегортанні", "css/story.css", ".flip-card.flipped .flip-inner {", "rotateY(180deg)"]
    ]);
    G.See("js/compare.js", "function animateKpis", [
        ["Розмітка карток показників", "js/compare.js", "function initKpis", "картки з нулями"],
        ["Хто запускає набігання", "js/compare.js", "function trigger", "при появі на екрані"],
        ["Вигляд цифри (CSS)", "css/story.css", ".kpi-value {", "розмір і вага"]
    ]);
    G.See("js/compare.js", "function initDonut", [
        ["Заповнення дуг", "js/compare.js", "function animateDonut", "stroke-dasharray"],
        ["Розмір і стилі кільця", "css/story.css", ".donut {", "180×180"]
    ]);
    G.See("js/compare.js", "function renderBarRows", [
        ["Смуга росте з нуля (CSS)", "css/story.css", ".chart.in .bar {", "ширина з --w"],
        ["Хто додає клас in", "js/compare.js", "function initScrollEffects", "IntersectionObserver"]
    ]);
    G.See("js/compare.js", "function initStackChart", [
        ["Ширина сегмента (CSS)", "css/story.css", ".chart.in .seg {", "flex-basis"],
        ["Приглушення груп (CSS)", "css/story.css", ".stack-bar.dim-names .seg", "прозорість"],
        ["Панель прізвищ (CSS)", "css/story.css", ".names-panel {", "рамка й анімація"]
    ]);
    G.See("js/search.js", "function updateSuggestions", [
        ["Вигляд списку підказок (CSS)", "css/base.css", ".suggestions-list {", "випадайка"],
        ["Список у HTML", "index.html", '<ul id="suggestions"', "порожній <ul>"]
    ]);
    G.See("js/map.js", "function bindRegionEvents", [
        ["Карта в HTML", "map.html", '<object id="ukraineMap"', "тег object"],
        ["Стилі всередині карти", "js/utils.js", "function mapCss", "підсвітка при наведенні"],
        ["Завантаження карти", "js/utils.js", "function loadMap", "коли можна чіпати області"]
    ]);
    G.See("js/history.js", "function makeTabs", [
        ["Вигляд кнопок (CSS)", "css/story.css", ".chip {", "пігулка"],
        ["Вигляд панелі (CSS)", "css/story.css", ".tab-panel {", "анімація fadeUp"]
    ]);
    G.See("js/history.js", "function initScrollEffects", [
        ["Прихований стан (CSS)", "css/story.css", ".reveal {", "opacity: 0"],
        ["Видимий стан (CSS)", "css/story.css", ".reveal.in {", "opacity: 1"]
    ]);
})();
