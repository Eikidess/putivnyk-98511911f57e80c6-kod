/* Карта інтерфейсу сайту для інспектора: селектор → що це, навіщо, який JavaScript із ним працює. */
(function () {
    const T = (file, at, label) => ({ file, at, label });
    const U = window.GUIDE.uimap;
    const add = (sel, title, what, why, targets) => U.push({ sel, title, what, why: why || "", targets: targets || [] });

    /* ----- карти (потрібні першими: на них спирається клік по області) ----- */
    add("#ukraineMap", "Область карти України", "Кожна область — окремий SVG-елемент <code>&lt;path id=\"UA-xx\"&gt;</code> у файлі images/ukraine.svg. Код UA-46, наприклад, — Львівська область. Колір області задає скрипт map.js за кількістю носіїв прізвища, а затемнення при наведенні — CSS-фільтр, вставлений у карту функцією mapCss.", "Карта лежить в окремому файлі й підключається через &lt;object&gt;; JavaScript отримує до неї доступ через contentDocument.", [
        T("js/utils.js", "function loadMap", "loadMap: чекає завантаження карти"),
        T("js/utils.js", "function mapCss", "mapCss: стилі всередині карти (наведення)"),
        T("js/map.js", "function bindRegionEvents", "bindRegionEvents: наведення й клік по області"),
        T("js/map.js", "function colorRegions", "colorRegions: розфарбування за поширеністю"),
        T("js/map.js", "function heatColor", "heatColor: обчислення кольору"),
        T("images/ukraine.svg", "<path", "ukraine.svg: сама фігура області")
    ]);
    add("#suffixMap", "Область карти суфіксів", "Та сама SVG-карта, що й на сторінці «Карта», але тут її колір показує частку носіїв прізвищ із вибраним суфіксом (наприклад, -енко) в області. Чим темніше — тим більша частка.", "Одну карту підключено двічі, а не скопійовано: мінус один великий файл.", [
        T("js/history.js", "function initSuffixMap", "initSuffixMap: карта суфіксів"),
        T("js/history.js", "function computeShares", "computeShares: частка за областями"),
        T("js/history.js", "function ramp(t)", "ramp: колір на шкалі"),
        T("js/utils.js", "function mapCss", "mapCss: затемнення при наведенні")
    ]);

    /* ----- спільна шапка ----- */
    add("#themeToggle, .theme-toggle", "Кнопка перемикання теми", "Кругла кнопка з сонцем і місяцем. Клік змінює атрибут data-theme на &lt;html&gt;, зберігає вибір у localStorage і розсилає подію themechange. Яку іконку показати, вирішує лише CSS.", "Одна кнопка керує двома наборами кольорів (змінних CSS), тому сайт перемикається миттєво й без перезавантаження.", [
        T("js/layout.js", "function themeToggle", "layout.js: створення кнопки"),
        T("js/theme.js", "document.addEventListener(\"click\"", "theme.js: обробка кліку"),
        T("js/theme.js", "document.dispatchEvent", "theme.js: подія themechange"),
        T("js/theme-init.js", "var stored = null;", "theme-init.js: початкова тема")
    ]);
    add("#themeFloat", "Місце для плаваючої кнопки теми", "Порожній контейнер на стартовій сторінці: layout.js вставляє в нього кнопку теми (без шапки).", "На стартовій сторінці шапки немає, але перемикач теми потрібен.", [T("js/layout.js", "const floating", "layout.js: плаваюча кнопка")]);
    add("header h1", "Назва сайту", "Заголовок першого рівня в шапці. Текст береться з константи SITE_TITLE.", "Змінивши константу, змінюємо назву на всіх сторінках.", [T("js/layout.js", "const SITE_TITLE", "SITE_TITLE: назва сайту")]);
    add("nav a", "Пункт меню", "Посилання на одну зі сторінок. Для сторінки, на якій ми зараз, додається клас active (підсвічування). Пункти беруться з масиву NAV_ITEMS.", "Меню описано даними, а не розміткою: додати сторінку — додати рядок у масив.", [
        T("js/layout.js", "const NAV_ITEMS", "NAV_ITEMS: список пунктів"),
        T("js/layout.js", "function currentFile", "currentFile: яка сторінка поточна")
    ]);
    add("#siteHeader, header", "Шапка сайту", "Порожній тег &lt;header&gt; у HTML — наповнює його скрипт layout.js: назва, кнопка теми, меню.", "Не копіюємо розмітку шапки на кожну сторінку.", [T("js/layout.js", "const header = document.getElementById", "layout.js: побудова шапки")]);

    /* ----- стартова сторінка ----- */
    add("#finderInput, .finder-input", "Поле пошуку прізвища", "Поле введення на стартовій сторінці. Під час введення показуються підказки (до 8) за початком прізвища; стрілки ↑↓ вибирають, Enter підтверджує, Esc закриває.", "Підказки допомагають не помилитись у написанні й показують, що є в наборі даних.", [
        T("js/search.js", "function updateSuggestions", "updateSuggestions: підказки"),
        T("js/search.js", "input.addEventListener(\"keydown\"", "клавіші: Esc, ↑, ↓"),
        T("js/search.js", "form.addEventListener(\"submit\"", "відправлення форми")
    ]);
    add(".finder-btn", "Кнопка-лупа «Пошук»", "Кругла кнопка відправлення форми пошуку. Її клік і Enter у полі запускають один і той самий обробник submit.", "Кнопка типу submit у формі — стандартний і доступний спосіб.", [T("js/search.js", "form.addEventListener(\"submit\"", "submit: що відбувається при пошуку"), T("js/search.js", "function openMap", "openMap: перехід на карту")]);
    add("#suggestions, .suggestions-list", "Список підказок", "Випадаючий список: з'являється під полем, коли є збіги. Пункти &lt;li&gt; створюються скриптом; вибір миші спрацьовує на mousedown, а не click.", "mousedown приходить раніше за blur поля, інакше список зникав би до кліку.", [T("js/search.js", "function updateSuggestions", "updateSuggestions: створення пунктів"), T("js/search.js", "function hideSuggestions", "hideSuggestions: сховати список"), T("js/map.js", "function updateSuggestions", "map.js: те саме на сторінці карти")]);
    add("#finderMsg", "Рядок повідомлень", "Сюди скрипт пише «Введіть прізвище» або «Прізвища … поки немає в наборі даних».", "Повідомлення на сторінці зручніші за alert: не блокують і доступні читалкам (aria-live).", [T("js/search.js", "form.addEventListener(\"submit\"", "submit: де пишеться повідомлення")]);
    add(".finder-intro", "Вступний текст", "Абзац із поясненням призначення сайту; «скляний» напівпрозорий фон.", "Новий відвідувач одразу розуміє, що робить сайт.", []);
    add(".finder-card", "Картка переходу до розділу", "Звичайне посилання (&lt;a&gt;) на сторінку «Карта», «Історія» або «Порівняння». JavaScript не потрібен.", "Альтернативний вхід без пошуку.", []);
    add(".search-page", "Стартова сторінка й фон-картина", "На тлі всієї сторінки лежить картина images/background.webp як окремий напівпрозорий шар (псевдоелемент ::before). У темній темі шар темніший.", "Прозорість стоїть на шарі, а не на сторінці, тому текст і поля непрозорі.", []);

    /* ----- сторінка «Карта» ----- */
    add("#surnameInput", "Поле введення на сторінці карти", "Поле пошуку; Enter запускає searchSurname, під час введення з'являються підказки.", "Те саме, що й на стартовій сторінці, але результат показується на місці.", [T("js/map.js", "function searchSurname", "searchSurname: пошук"), T("js/map.js", "function updateSuggestions", "updateSuggestions: підказки")]);
    add("#searchBtn", "Кнопка-лупа на сторінці карти", "Запускає пошук прізвища, введеного в поле.", "Додатковий спосіб запуску пошуку, окрім Enter.", [T("js/map.js", "searchBtn.addEventListener(\"click\"", "підписка на клік")]);
    add("#region-name", "Заголовок над картою", "Показує назву області під курсором, або «Поширення прізвища …», або підказку за замовчуванням.", "Скидається в «спокійний» стан, коли курсор іде з області або вікно втрачає фокус.", [T("js/map.js", "function idleHeading", "idleHeading: «спокійний» заголовок"), T("js/map.js", "function resetHover", "resetHover: скидання"), T("js/map.js", "function bindRegionEvents", "bindRegionEvents: зміна заголовка")]);
    add(".map-block", "Блок карти", "Біла картка з заголовком і картою. Висота — майже на весь екран.", "Карта має бути великою, щоб було видно дрібні області.", [T("js/map.js", "function onMapReady", "onMapReady: коли карта готова")]);
    add(".region-insight", "Плашка «Носіїв у регіоні»", "З'являється під карткою, коли курсор над областю й знайдено прізвище: кількість носіїв у цій області.", "Порожня плашка прихована правилом :empty.", [T("js/map.js", "function setInsight", "setInsight: запис тексту")]);
    add(".region-surname-list", "Список прізвищ області", "П'ять найпопулярніших прізвищ області після кліку на неї.", "Показує, чим область відрізняється від інших.", [T("js/map.js", "function regionRanking", "regionRanking: рейтинг області"), T("js/map.js", "function renderRegionInfo", "renderRegionInfo: картка області")]);
    add(".info-placeholder, .info-fact", "Випадковий цікавий факт", "Поки прізвище не вибране, у правій панелі показується випадковий факт із масиву FUN_FACTS.", "Панель не порожня й ненав'язливо повідомляє щось корисне.", [T("js/map.js", "function showPlaceholder", "showPlaceholder"), T("js/map.js", "const FUN_FACTS", "FUN_FACTS: список фактів")]);
    add("#infoContent, .info-block", "Права інформаційна панель", "Тут з'являється картка прізвища (походження, тип, суфікс, регіон, кількість) або картка області (лідер і прізвища). Вміст замінюється повністю через innerHTML.", "Один контейнер — усі стани.", [T("js/map.js", "function renderInfo", "renderInfo: картка прізвища"), T("js/map.js", "function renderRegionInfo", "renderRegionInfo: картка області"), T("data/surnames-data.js", "window.surnamesData = [", "дані, звідки береться вміст")]);
    add(".search-card, .search-section", "Картка пошуку на сторінці карти", "Біла картка з підписом, полем і кнопкою.", "Відокремлює пошук від карти.", []);

    /* ----- сторінка «Історія» ----- */
    add(".step-nav", "Меню кроків 1–7", "Липка панель угорі: сім якорів. Клік прокручує до блока; пункт блока, який зараз у центрі екрана, підсвічується (IntersectionObserver).", "Користувач завжди бачить, де він, і може швидко перейти.", [T("js/history.js", "function initScrollEffects", "initScrollEffects: підсвічування кроку")]);
    add(".story-hero", "Заголовок сторінки", "Кольоровий блок угорі зі статичним текстом.", "Відкриває сторінку.", []);
    add(".flip-card", "Картка, що перевертається", "Клік (або Enter/Пробіл) перемикає клас flipped; CSS обертає картку на 180° — на звороті список імен із значеннями.", "Інтерактив утримує увагу, а текст не займає місця, поки картку не перевернули.", [T("js/history.js", "function initNameCards", "initNameCards: картки"), T("js/history.js", "const NAME_GROUPS", "NAME_GROUPS: дані імен")]);
    add("#christianTabs", "Вкладки християнських імен", "Кнопки «З грецької / З латини / З єврейської» й панель з іменами. Будується універсальною функцією makeTabs.", "Одна функція вкладок використана в чотирьох блоках.", [T("js/history.js", "function makeTabs", "makeTabs: універсальні вкладки"), T("js/history.js", "function initChristianNames", "initChristianNames")]);
    add("#reasonTabs", "Вкладки «Навіщо знадобилися прізвища»", "Чотири причини у вкладках.", "makeTabs.", [T("js/history.js", "function initReasons", "initReasons")]);
    add("#firstTabs", "Вкладки «Які були перші прізвища»", "П'ять груп прізвищ.", "makeTabs.", [T("js/history.js", "function initFirstSurnames", "initFirstSurnames")]);
    add("#epochTabs", "Вкладки епох", "Польська доба, імперія й СРСР, період після 1991 року. У третій вкладці показується реальна цифра з набору даних: скільки прізвищ Топ-100 на -енко.", "Поєднання історії з даними проєкту.", [T("js/history.js", "function initEpochs", "initEpochs"), T("js/history.js", "const EPOCHS", "EPOCHS: дані епох")]);
    add(".chip", "Кнопка-чіп (вибір)", "Кнопка-«таблетка»: вкладка, корінь, суфікс або категорія. Вибрана має клас active.", "Один вигляд і одна логіка вибору для всіх.", [T("js/history.js", "function makeTabs", "makeTabs: вкладки"), T("js/history.js", "function initBuilder", "initBuilder: чіпи конструктора")]);
    add(".tab-panel", "Панель вкладки", "Вміст вибраної вкладки. При кожному перемиканні перезапускається анімація появи (прийом із void offsetWidth).", "Плавна поява вміст.", [T("js/history.js", "panel.style.animation = \"none\";", "перезапуск анімації")]);
    add(".pill", "«Пігулка» з іменем чи прізвищем", "Маленька мітка з прикладом.", "Короткі приклади зручно показувати «пігулками».", []);
    add("#stageRange", "Повзунок етапів", "Звичайний <code>&lt;input type=range&gt;</code> з чотирма положеннями. При русі показується етап: заголовок, текст і «мітки-приклади».", "Ефект «прогортування» століть.", [T("js/history.js", "function initStages", "initStages"), T("js/history.js", "const STAGES", "STAGES: дані етапів")]);
    add(".tick", "Підпис етапу під повзунком", "Кнопка з датою: клік вибирає етап. Положення на шкалі задає змінна --pos, яку виставляє скрипт.", "JS передає число, CSS розташовує.", [T("js/history.js", "function initStages", "initStages: розстановка підписів")]);
    add(".stage, .name-tag", "Етап формування прізвищ", "Опис етапу та «мітки-приклади», що з'являються по черзі (animation-delay).", "Каскадна поява привертає увагу.", [T("js/history.js", "function initStages", "initStages: show(index)")]);
    add("#rootChips, #suffixChips, .builder", "Конструктор прізвища", "Дві групи кнопок: корінь і суфікс. Вибір змінює об'єкт state, і функція render показує формулу та пояснення. Поєднання, яких майже не буває, показуються як «?».", "Користувач сам збирає прізвище й розуміє закономірність.", [T("js/history.js", "function initBuilder", "initBuilder"), T("js/history.js", "const ROOTS", "ROOTS: корені та поєднання"), T("js/history.js", "const SUFFIX_DEFS", "SUFFIX_DEFS: суфікси")]);
    add(".formula", "Формула «корінь + суфікс = прізвище»", "Результат поєднання вибраного кореня й суфікса: основа, закінчення, значення. Корінь і суфікс забарвлені по-різному.", "Видно, з чого складається слово.", [T("js/history.js", "function initBuilder", "initBuilder: render")]);
    add(".suffix-info", "Довідка про суфікс", "Пояснення вибраного суфікса або групи суфіксів.", "Тут розповідається, коли й навіщо виник цей суфікс.", [T("js/history.js", "const SUFFIX_DEFS", "SUFFIX_DEFS")]);
    add("#mapChips", "Кнопки груп суфіксів", "Вибір групи суфіксів для карти: -енко, -ук/-чук/-юк, -ов/-ова, -ко, без суфікса.", "Груп п'ять — для наочності.", [T("js/history.js", "const SUFFIX_GROUPS", "SUFFIX_GROUPS"), T("js/history.js", "function initSuffixMap", "initSuffixMap")]);
    add(".map-readout", "Підпис під картою суфіксів", "Показує частку носіїв прізвищ із вибраним суфіксом в області під курсором; у спокійному стані — область-лідера.", "Числа з'являються при наведенні, без кліку.", [T("js/history.js", "function initSuffixMap", "initSuffixMap: describeDefault, bindRegion")]);
    add(".map-legend, .legend-bar", "Легенда карти суфіксів", "Градієнт від «менше» до «більше». Його кольори залежать від теми.", "Легенда відповідає кольорам карти.", [T("js/history.js", "function rampColors", "rampColors: кольори шкали"), T("js/history.js", "function initSuffixMap", "initSuffixMap: paint")]);
    add(".change-card", "Картка «було → стало»", "Приклад зміни прізвища під впливом епохи: старий варіант закреслено, новий виділено, під ними — причина.", "Нагляд історичних змін.", [T("js/history.js", "function initEpochs", "initEpochs")]);
    add(".tile-grid, .tile", "Плитка-прізвище", "Клік по плитці показує нижче, що це прізвище могло означати, і місце в Топ-100 (якщо воно там є). Плитки фільтруються за категоріями.", "Користувач сам досліджує, а сторінка підтягує реальну статистику з набору даних.", [T("js/history.js", "function initTiles", "initTiles"), T("js/history.js", "const TILES = [", "TILES: дані"), T("js/history.js", "function rankInTop", "rankInTop: місце в Топ-100")]);
    add(".tile-detail", "Картка пояснення плитки", "Значення вибраного прізвища, категорія та рядок статистики.", "Якщо значення немає — показується запасне пояснення категорії.", [T("js/history.js", "function initTiles", "initTiles: renderDetail")]);
    add(".modern-card", "Картка «сучасність»", "Одна з п'яти сучасних тенденцій.", "Закриває історію сьогоденням.", [T("js/history.js", "function initModern", "initModern"), T("js/history.js", "const MODERN_CARDS", "MODERN_CARDS: дані")]);

    /* ----- сторінка «Порівняння» ----- */
    add(".kpi", "Показник (KPI)", "Картка з великим числом, яке анімовано «набігає» від нуля, коли блок з'являється на екрані. Значення обчислені з даних.", "Головні цифри одразу привертають увагу.", [T("js/compare.js", "function initKpis", "initKpis"), T("js/compare.js", "function animateKpis", "animateKpis: анімація чисел")]);
    add(".bar-line, #catChart, #sufChart", "Смуга діаграми", "Горизонтальна смуга: частка (%) для однієї вибірки. Ширина й колір передаються змінними --w та --bar-color, а ріст смуги анімує CSS (transition).", "JS лише повідомляє число — анімацією займається CSS.", [T("js/compare.js", "function renderBarRows", "renderBarRows: малювання смуг"), T("js/compare.js", "function initCategoryChart", "initCategoryChart: за походженням"), T("js/compare.js", "function initSuffixChart", "initSuffixChart: суфікси")]);
    add(".legend-item", "Позначка легенди", "Кольоровий квадратик і підпис. У складеній смузі це кнопка: клік приглушує всі групи, окрім вибраної.", "Легенда водночас і підпис, і фільтр.", [T("js/compare.js", "function renderStaticLegend", "renderStaticLegend"), T("js/compare.js", "function applyDim", "applyDim: приглушення")]);
    add("#stackChart, .stack-bar, .seg", "Сегмент складеної смуги", "Ширина сегмента пропорційна кількості прізвищ групи. Клік показує прізвища цієї групи нижче (і місце в Топ-100, якщо воно є).", "Від загальної картини — до конкретних прізвищ.", [T("js/compare.js", "function initStackChart", "initStackChart"), T("js/compare.js", "const sampleNames = {};", "sampleNames: списки прізвищ")]);
    add(".names-panel", "Панель прізвищ групи", "Список прізвищ вибраного сегмента, а для іншомовних — приклади з курсової.", "Конкретика замість цифр.", [T("js/compare.js", "function initStackChart", "initStackChart: клік по сегменту")]);
    add(".donut, #donutWrap", "Кільцева діаграма", "SVG-кільце з двох дуг: українські й іншомовні прізвища ліцею. Довжина дуги задається stroke-dasharray, і CSS плавно «заповнює» кільце, коли діаграму видно.", "Радіус 15,9155 дає довжину кола рівно 100 — відсотки дорівнюють довжині дуги.", [T("js/compare.js", "function initDonut", "initDonut"), T("js/compare.js", "function animateDonut", "animateDonut")]);
    add(".match", "Картка збігу", "Прізвище з ліцею, яке входить до Топ-100 України: місце в рейтингу й кількість носіїв.", "Найцікавіший результат порівняння.", [T("js/compare.js", "function initMatches", "initMatches"), T("js/utils.js", "function buildRankIndex", "buildRankIndex: рейтинг")]);
    add("#matchCloud, .match-cloud", "«Хмара» збігів", "Усі збіги карток; з'являються каскадом (animation-delay).", "Візуально «хмарка» схожих прізвищ.", [T("js/compare.js", "const matches = [];", "matches: пошук збігів")]);
    add("#kpis, .kpi-grid", "Ряд показників", "Чотири картки показників: кількість прізвищ, відсотки українських та іншомовних, кількість збігів.", "Підсумок сторінки в чотирьох числах.", [T("js/compare.js", "function initKpis", "initKpis")]);
    add("#compareRoot", "Контейнер сторінки порівняння", "Якщо дані не завантажились, увесь вміст замінюється повідомленням про помилку.", "Зрозуміла помилка краще за порожню сторінку.", [T("js/compare.js", "if (!lyceum || ukraine.length === 0)", "перевірка даних")]);

    /* ----- спільні блоки обох story-сторінок ----- */
    add(".reveal, .story-block", "Блок-картка зі скролом-появою", "Картка-розділ сторінки. Спочатку прозора й зсунута; коли користувач доскролює, IntersectionObserver додає клас in, і CSS плавно показує блок.", "Анімація при появі робить прокручування живішим.", [T("js/history.js", "function initScrollEffects", "history.js: спостерігачі"), T("js/compare.js", "function initScrollEffects", "compare.js: спостерігачі")]);
    add(".block-head, .block-num, .block-kicker, .block-lead", "Заголовок блока", "Номер, назва, запитання-вступ і абзац-лід. Номер збігається з пунктом меню кроків.", "Однакова структура допомагає орієнтуватись.", []);
    add("body", "Сторінка", "Фон — градієнт зі змінних теми; шрифт — системний Segoe UI.", "Системні шрифти не потрібно завантажувати.", []);
})();
