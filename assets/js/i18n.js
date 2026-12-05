/*
 * Page language: English (the default) and the languages listed in the
 * siteLanguages block in <head>, each a locale file in assets/i18n/ that is
 * loaded on first use and kept.
 *
 * Loaded first in <head>: ?lang=<code>, else the visitor's saved choice, else
 * English. While the file of a saved language loads, page copy stays hidden,
 * for at most 800ms; after that it shows in English until the file arrives.
 *
 * - English page copy is written in index.html with a key:
 *   <span data-i18n="key">English</span>. A locale string numbers the
 *   elements inside the English copy, <1>...</1> (or <2/> for an image or a
 *   line break), so a switch moves the same elements into the new text:
 *   links, images and their listeners stay.
 * - Attributes name a key with data-i18n-aria-label, data-i18n-title and
 *   data-i18n-alt; their English is the attribute's own value, or the table
 *   below for elements that scripts create.
 * - Labels repeated across papers (tags, filters, link and highlight labels,
 *   topics) take the keys tag.<filter> and label.<words of the English>, and
 *   paper insights insight.<paper>.<topic>.
 * - A string with {count} may have plural forms, key.<CLDR category>, picked
 *   by Intl.PluralRules; then key.other, then the key itself.
 * - A key that a locale lacks stays in English.
 *
 * Switching only changes text and attributes in place; no element is rebuilt.
 */
(() => {
  const root = document.documentElement;
  const KEY = "homepage-language";

  // [{ code, lang, name, file }]: code is what ?lang= and the saved choice
  // use, lang goes on <html>, name is written in the language itself.
  let languages = [];
  try { languages = JSON.parse(document.getElementById("siteLanguages")?.textContent || "[]"); } catch {}
  if (!languages.some(entry => entry.code === "en")) languages.unshift({ code: "en", lang: "en", name: "English" });
  const byCode = new Map(languages.map(entry => [entry.code, entry]));

  function read() {
    try { return localStorage.getItem(KEY); } catch { return null; }
  }

  function store(value) {
    try { localStorage.setItem(KEY, value); } catch {}
  }

  // Text written by scripts, in English; t(key, { name }) fills in {name}.
  const ENGLISH = {
    "language.label": "Language",
    "language.loading": "Loading...",
    "language.error": "Could not load this language. Try again.",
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

  // Strings by language code, once loaded; English is the page itself.
  const loaded = new Map([["en", {}]]);
  const requests = new Map();

  // Resolves once the language can be shown; a failed load can be retried.
  function load(code) {
    if (loaded.has(code)) return Promise.resolve();
    const file = byCode.get(code)?.file;
    if (!file) return Promise.reject(new Error(`No locale file for ${code}`));
    if (!requests.has(code)) {
      requests.set(code, fetch(file)
        .then(response => {
          if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
          return response.json();
        })
        .then(data => { loaded.set(code, data.strings || {}); })
        .finally(() => requests.delete(code)));
    }
    return requests.get(code);
  }

  let language = "en";
  const strings = () => loaded.get(language);

  const pluralRules = new Map();
  function pluralForm(code, count) {
    if (!pluralRules.has(code)) pluralRules.set(code, new Intl.PluralRules(byCode.get(code)?.lang || code));
    return pluralRules.get(code).select(count);
  }

  // English page copy by key, as written in index.html (read on first use).
  const englishCopy = new Map();

  // inLanguage: the language to write in, the current one by default.
  function t(key, values, inLanguage = language) {
    const table = loaded.get(inLanguage) || {};
    let text;
    if (values?.count !== undefined) {
      const form = pluralForm(inLanguage, Number(values.count));
      text = table[`${key}.${form}`] ?? table[`${key}.other`];
    }
    text ??= table[key] ?? ENGLISH[key] ?? englishCopy.get(key) ?? key;
    return text.replace(/\{(\w+)\}/g, (match, name) => String(values?.[name] ?? match));
  }

  // label.<the first 8 words of the English, lower case, joined by hyphens>
  const labelKey = english => `label.${(english.toLowerCase().replace(/'/g, "").match(/[a-z0-9]+/g) || []).slice(0, 8).join("-") || "text"}`;
  const label = english => strings()[labelKey(english)] ?? english;
  const insight = (paper, topic, english) => strings()[`insight.${paper}.${topic}`] ?? english;

  // The scope itself and the elements inside it that match.
  const within = (scope, selector) => [...(scope.matches?.(selector) ? [scope] : []), ...scope.querySelectorAll(selector)];

  // The elements inside an element's English copy, in document order: the
  // numbers of its locale strings' tags.
  const VOID = new Set(["img", "br", "hr", "wbr", "input", "source"]);
  const parts = new WeakMap();
  function numbered(element) {
    if (!parts.has(element)) parts.set(element, [...element.querySelectorAll("*")]);
    return parts.get(element);
  }

  // The element's content as a string with numbered tags.
  function written(element) {
    const list = numbered(element);
    const walk = node => Array.from(node.childNodes, child => {
      if (child.nodeType === Node.TEXT_NODE) return child.data;
      if (child.nodeType !== Node.ELEMENT_NODE) return "";
      const number = list.indexOf(child) + 1;
      return VOID.has(child.localName) ? `<${number}/>` : `<${number}>${walk(child)}</${number}>`;
    }).join("");
    return walk(element);
  }

  // Writes text into the element, moving its numbered elements to their tags.
  // Changes nothing, and returns false, unless the text uses each element
  // once, with tags properly nested.
  const TAG = /<(\/?)(\d+)(\/?)>/g;
  const HAS_TAG = /<\/?\d+\/?>/;
  function write(element, text) {
    const list = numbered(element);
    if (!list.length) {
      if (HAS_TAG.test(text)) return false;
      if (element.textContent !== text) element.textContent = text;
      return true;
    }
    const children = new Map([[element, []]]);
    const open = [element];
    const used = new Set();
    let last = 0;
    for (const match of text.matchAll(TAG)) {
      if (match.index > last) children.get(open.at(-1)).push(text.slice(last, match.index));
      last = match.index + match[0].length;
      const node = list[match[2] - 1];
      if (match[1]) {
        if (open.length < 2 || open.at(-1) !== node) return false;
        open.pop();
        continue;
      }
      if (!node || used.has(node)) return false;
      used.add(node);
      children.get(open.at(-1)).push(node);
      if (!match[3]) {
        open.push(node);
        children.set(node, []);
      }
    }
    if (open.length !== 1 || used.size !== list.length) return false;
    if (last < text.length) children.get(element).push(text.slice(last));
    children.forEach((nodes, parent) => parent.replaceChildren(...nodes));
    return true;
  }

  function writeCopy(scope) {
    within(scope, "[data-i18n]").forEach(element => {
      const key = element.dataset.i18n;
      if (key in ENGLISH) {
        const text = t(key);
        if (element.textContent !== text) element.textContent = text;
        return;
      }
      if (!englishCopy.has(key)) englishCopy.set(key, written(element));
      const text = strings()[key];
      if (text === undefined || !write(element, text)) write(element, englishCopy.get(key));
    });
  }

  // The first change keeps an attribute's English on the element
  // (data-en-<name>), so copies of an element switch back correctly too.
  const ATTRIBUTES = ["aria-label", "title", "alt"];
  function writeAttributes(scope) {
    for (const name of ATTRIBUTES) {
      within(scope, `[data-i18n-${name}]`).forEach(element => {
        const key = element.getAttribute(`data-i18n-${name}`);
        let english = ENGLISH[key];
        if (english === undefined) {
          if (!element.hasAttribute(`data-en-${name}`)) element.setAttribute(`data-en-${name}`, element.getAttribute(name) ?? "");
          english = element.getAttribute(`data-en-${name}`);
        }
        const text = strings()[key] ?? english;
        if (element.getAttribute(name) !== text) element.setAttribute(name, text);
      });
    }
  }

  // A label is the element's last own text node, after any icon; a filter's
  // count sits in a child element, after it. Its English is kept in
  // data-label-en.
  function labelNode(element) {
    for (let node = element.lastChild; node; node = node.previousSibling) {
      if (node.nodeType === Node.TEXT_NODE && node.data.trim()) return node;
    }
    return null;
  }

  function writeLabels(scope) {
    within(scope, ".tag, .filter-btn[data-filter], .pub-link, .paper-highlight").forEach(element => {
      const node = labelNode(element);
      if (!node) return;
      if (!element.dataset.labelEn) element.dataset.labelEn = node.data.trim();
      const english = element.dataset.labelEn;
      const tag = element.dataset.filter
        ?? Array.from(element.classList).find(name => name.startsWith("tag-"))?.slice(4);
      const text = strings()[tag ? `tag.${tag}` : labelKey(english)] ?? english;
      const [, lead, , tail] = node.data.match(/^(\s*)(.*?)(\s*)$/s);
      if (node.data !== lead + text + tail) node.data = lead + text + tail;
    });
  }

  // A paper figure's description: "Key figure from <title>", the title as written.
  const FIGURE_PREFIX = "Key figure from ";
  function writeFigureAlts(scope) {
    within(scope, ".pub-thumb img").forEach(image => {
      if (!image.hasAttribute("data-en-alt")) image.setAttribute("data-en-alt", image.alt);
      const english = image.getAttribute("data-en-alt");
      if (english.startsWith(FIGURE_PREFIX)) image.alt = t("figure.alt", { title: english.slice(FIGURE_PREFIX.length) });
    });
  }

  function apply(scope = document) {
    writeCopy(scope);
    writeAttributes(scope);
    writeLabels(scope);
    writeFigureAlts(scope);
  }

  const listeners = new Set();
  // Choices made in the page; a language still loading for the start shows
  // only if none was made meanwhile.
  let choices = 0;

  // The visitor's choice of a language: loads it like load(), and from now on
  // a language still loading for the start no longer replaces the page's.
  function choose(code) {
    choices += 1;
    return load(code);
  }

  // Shows a loaded language (see load); returns whether it could.
  function set(next, remember = false) {
    if (!loaded.has(next) || !byCode.has(next)) return false;
    choices += 1;
    // The page now shows a loaded language: nothing waits hidden any more.
    root.removeAttribute("data-i18n-pending");
    if (remember) {
      store(next);
      // A link that names a language keeps naming the current one.
      try {
        const url = new URL(location.href);
        if (url.searchParams.has("lang")) {
          url.searchParams.set("lang", next);
          history.replaceState(history.state, "", url);
        }
      } catch {}
    }
    if (next === language) return true;
    language = next;
    root.lang = byCode.get(next).lang;
    apply();
    listeners.forEach(listener => listener(language));
    return true;
  }

  window.siteLanguage = {
    get current() { return language; },
    languages,
    t,
    label,
    insight,
    load,
    choose,
    set,
    apply,
    onChange(listener) { listeners.add(listener); },
  };

  const query = new URLSearchParams(location.search).get("lang");
  const saved = read();
  const wanted = byCode.has(query) ? query : byCode.has(saved) ? saved : "en";
  if (wanted !== "en") {
    root.setAttribute("data-i18n-pending", "");
    const reveal = () => root.removeAttribute("data-i18n-pending");
    const timer = setTimeout(reveal, 800);
    const parsed = new Promise(resolve => {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", resolve, { once: true });
      else resolve();
    });
    const before = choices;
    Promise.all([load(wanted), parsed])
      .then(() => { if (choices === before) set(wanted); })
      .catch(() => {})
      .finally(() => {
        clearTimeout(timer);
        reveal();
      });
  }
})();
