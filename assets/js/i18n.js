/*
 * Page language: English (the default) or Chinese.
 *
 * Loaded first in <head>, so <html lang> is right before the first paint:
 * ?lang=en|zh, else the visitor's saved choice, else English.
 *
 * - Page copy is written in both languages in index.html:
 *   <span data-lang="en">...</span><span data-lang="zh">...</span>.
 *   site.css shows the version that matches <html lang>; copy written once
 *   shows in both languages.
 * - Attributes take their Chinese from data-zh-aria-label, data-zh-title and
 *   data-zh-alt. Elements that scripts create name a key of the text tables
 *   instead: data-i18n (their text) and data-i18n-aria-label.
 * - Labels repeated across papers (tags, filters, link and highlight labels,
 *   topics) and text written by scripts come from tables (English below, the
 *   Chinese in index.html); a label missing from them stays in English.
 *
 * Switching only changes text and attributes in place; no element is rebuilt.
 */
(() => {
  const root = document.documentElement;
  const KEY = "homepage-language";
  const CODES = { en: "en", zh: "zh-CN" };
  const isLanguage = value => value === "en" || value === "zh";

  function read() {
    try { return localStorage.getItem(KEY); } catch { return null; }
  }

  function store(value) {
    try { localStorage.setItem(KEY, value); } catch {}
  }

  const query = new URLSearchParams(location.search).get("lang");
  const saved = read();
  let language = isLanguage(query) ? query : isLanguage(saved) ? saved : "en";
  root.lang = CODES[language];

  // Text written by scripts, in English; t(key, { name }) fills in {name}.
  const ENGLISH = {
    "language.code": "en",
    "language.mark": "EN",
    "language.switchTo": "Switch to English",
    "theme.light": "Switch to light appearance",
    "theme.dark": "Switch to dark appearance",
    "gallery.more": "Show {count} more ({remaining} remaining)",
    "gallery.all": "Show all {count} images",
    "gallery.locations": "Show all {count} locations",
    "gallery.image": "1 image",
    "gallery.images": "{count} images",
    "papers.all": "Show all {count} papers",
    "tags.more": "Show all tags (+{count})",
    "tags.fewer": "Show fewer tags",
    "figure.label": "Paper figure",
    "figure.close": "Close figure",
    "figure.paper": "View paper",
    "figure.alt": "Key figure from {title}",
    "paper.close": "Close paper details",
    "paper.highlights": "Paper highlights",
    "paper.topics": "Paper topics",
    "paper.insight": "Core insight",
    "paper.resources": "Resources",
    "map.unavailable": "Visitor map temporarily unavailable",
  };

  // The Chinese versions, the tag and label tables and the paper insights are
  // data in index.html (<script type="application/json" id="siteTextZh">),
  // read on first use:
  //   text      the keys above
  //   tags      category tags and their filters, by data-filter / tag-* key
  //   labels    paper link and highlight labels and topics, by English text
  //   insights  research-data.js insights, by paper and topic id
  let chinese = null;
  function zh() {
    if (!chinese) {
      try { chinese = JSON.parse(document.getElementById("siteTextZh")?.textContent || "{}"); } catch { chinese = {}; }
    }
    return chinese;
  }

  // inLanguage: the language to write in, the current one by default.
  function t(key, values, inLanguage = language) {
    const text = (inLanguage === "zh" && zh().text?.[key]) || ENGLISH[key] || key;
    return text.replace(/\{(\w+)\}/g, (match, name) => String(values?.[name] ?? match));
  }

  const label = english => (language === "zh" && zh().labels?.[english]) || english;
  const insight = (paper, topic, english) => (language === "zh" && zh().insights?.[paper]?.[topic]) || english;

  // The first swap keeps each English original on the element (data-en-* and
  // data-label-en), so copies of an element switch back correctly too.
  const ATTRIBUTES = ["aria-label", "title", "alt"];

  // The scope itself and the elements inside it that match.
  const within = (scope, selector) => [...(scope.matches?.(selector) ? [scope] : []), ...scope.querySelectorAll(selector)];

  function swapAttributes(scope) {
    for (const name of ATTRIBUTES) {
      within(scope, `[data-zh-${name}]`).forEach(element => {
        const english = `data-en-${name}`;
        if (!element.hasAttribute(english)) element.setAttribute(english, element.getAttribute(name) ?? "");
        element.setAttribute(name, element.getAttribute(language === "zh" ? `data-zh-${name}` : english));
      });
    }
    within(scope, "[data-i18n]").forEach(element => { element.textContent = t(element.dataset.i18n); });
    within(scope, "[data-i18n-aria-label]").forEach(element => element.setAttribute("aria-label", t(element.dataset.i18nAriaLabel)));
  }

  // A label is the element's last own text node, after any icon; a filter's
  // count sits in a child element, after it.
  function labelNode(element) {
    for (let node = element.lastChild; node; node = node.previousSibling) {
      if (node.nodeType === Node.TEXT_NODE && node.data.trim()) return node;
    }
    return null;
  }

  function swapLabels(scope) {
    within(scope, ".tag, .filter-btn[data-filter], .pub-link, .paper-highlight").forEach(element => {
      const node = labelNode(element);
      if (!node) return;
      if (!element.dataset.labelEn) element.dataset.labelEn = node.data.trim();
      const english = element.dataset.labelEn;
      const key = element.dataset.filter
        ?? Array.from(element.classList).find(name => name.startsWith("tag-"))?.slice(4);
      const translated = language === "zh" ? (key ? zh().tags?.[key] : zh().labels?.[english]) : null;
      const text = translated || english;
      const [, lead, , tail] = node.data.match(/^(\s*)(.*?)(\s*)$/s);
      if (node.data !== lead + text + tail) node.data = lead + text + tail;
    });
  }

  // A paper figure's description: "Key figure from <title>", the title as written.
  const FIGURE_PREFIX = "Key figure from ";
  function swapFigureAlts(scope) {
    within(scope, ".pub-thumb img").forEach(image => {
      if (!image.hasAttribute("data-en-alt")) image.setAttribute("data-en-alt", image.alt);
      const english = image.getAttribute("data-en-alt");
      if (english.startsWith(FIGURE_PREFIX)) image.alt = t("figure.alt", { title: english.slice(FIGURE_PREFIX.length) });
    });
  }

  function apply(scope = document) {
    swapAttributes(scope);
    swapLabels(scope);
    swapFigureAlts(scope);
  }

  const listeners = new Set();

  function set(next, remember = false) {
    if (!isLanguage(next) || next === language) return;
    language = next;
    root.lang = CODES[language];
    if (remember) {
      store(language);
      // A link that names a language keeps naming the current one.
      try {
        const url = new URL(location.href);
        if (url.searchParams.has("lang")) {
          url.searchParams.set("lang", language);
          history.replaceState(history.state, "", url);
        }
      } catch {}
    }
    apply();
    listeners.forEach(listener => listener(language));
  }

  window.siteLanguage = {
    get current() { return language; },
    t,
    label,
    insight,
    set,
    apply,
    onChange(listener) { listeners.add(listener); },
  };

  if (language !== "en") document.addEventListener("DOMContentLoaded", () => apply());
})();
