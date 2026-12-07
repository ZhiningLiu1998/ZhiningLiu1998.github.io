/*
 * Collage design: light/dark appearance and the language menu, the baked
 * photo background and its settings, card pointer feedback, keyboard focus
 * around the sticky navigation and visitor map scaling. Loaded in <head>, after
 * images/background/data.js and i18n.js, so the appearance applies before the
 * first paint.
 */
(() => {
  const root = document.documentElement;
  const background = typeof collageBackground === "object" ? collageBackground : null;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const THEME_KEY = "homepage-appearance";
  const BACKGROUND_KEY = "homepage-collage-tuning";
  const BLUR_LEVELS = background?.blurLevels?.length ? background.blurLevels : [6];
  // blur is the background between the cards; behind the section panels it is
  // at least CARD_BLUR (see the card regions below).
  const DEFAULTS = { compact: 60, glass: 30, blur: 6, tilt: -12, speed: 0.65 };
  const CARD_BLUR = 12;
  // Saved tuning from before version 2 kept the old default blur, 8.
  const SETTINGS_VERSION = 2;
  const RANGES = {
    compact: { min: 0, max: 100, step: 1 },
    glass: { min: 0, max: 100, step: 1 },
    tilt: { min: -25, max: 25, step: 1 },
    speed: { min: 0.25, max: 2, step: 0.05 },
  };
  // Drift in CSS px per second at 1x, the average of the earlier photo columns.
  const DRIFT_SPEED = 15;
  // Page layouts (data-layout on <html>). The photo background covers at most
  // `band` CSS px of the width, centred, and collage.css fades its edges into
  // the canvas; the tilted plane is sized to that area, not to the window.
  const LAYOUTS = {
    focus: { label: "Focus", band: 1680 },
    wide: { label: "Wide", band: 2560 },
    dusk: { label: "Dusk", band: 2400 },
  };
  const bandWidth = () => LAYOUTS[root.dataset.layout]?.band ?? Infinity;
  function applyLayout() {
    const band = bandWidth();
    if (Number.isFinite(band)) root.style.setProperty("--backdrop-band", `${band}px`);
    else root.style.removeProperty("--backdrop-band");
  }
  applyLayout();

  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function store(key, value) {
    try { localStorage.setItem(key, value); } catch {}
  }

  const isTheme = value => value === "light" || value === "dark";
  const queryTheme = new URLSearchParams(location.search).get("theme");
  const savedTheme = read(THEME_KEY);
  root.dataset.theme = isTheme(queryTheme) ? queryTheme : isTheme(savedTheme) ? savedTheme : "dark";

  // Saved settings; blur snaps to the nearest baked level.
  // The tuning panel and the play/pause button exist only in the preview
  // (data-preview on <html>); without it the page keeps these defaults.
  const previewTools = root.hasAttribute("data-preview");
  let saved;
  if (previewTools) {
    try { saved = JSON.parse(read(BACKGROUND_KEY)); } catch {}
  }
  const nearestBlur = value => BLUR_LEVELS.reduce((best, level) => (Math.abs(level - value) < Math.abs(best - value) ? level : best));
  if (saved && saved.version !== SETTINGS_VERSION && saved.blur === 8) saved.blur = DEFAULTS.blur;
  const settings = { ...DEFAULTS, blur: nearestBlur(DEFAULTS.blur) };
  if (typeof saved?.blur === "number" && Number.isFinite(saved.blur)) settings.blur = nearestBlur(saved.blur);
  Object.entries(RANGES).forEach(([key, range]) => {
    const value = saved?.[key];
    if (typeof value === "number" && Number.isFinite(value)) settings[key] = Math.min(range.max, Math.max(range.min, value));
  });
  // null follows the system setting; true or false is the visitor's choice.
  let motionChoice = typeof saved?.motion === "boolean" ? saved.motion : null;

  // Spacing follows compactness and card fills follow transparency (collage.css);
  // both apply before the first paint.
  const applyPageSettings = () => {
    root.style.setProperty("--compact", String(settings.compact / 100));
    root.style.setProperty("--glass", String(settings.glass / 100));
  };
  applyPageSettings();

  function saveSettings() {
    const values = { ...settings, version: SETTINGS_VERSION };
    if (motionChoice !== null) values.motion = motionChoice;
    store(BACKGROUND_KEY, JSON.stringify(values));
  }

  // Background textures: two baked blur levels with one geometry and one drift.
  // The fixed backdrop shows settings.blur; behind each section panel a card
  // region (created below) shows the stronger cardBlur(). Only the textures in
  // use are loaded, once each; a texture replaces the previous one only once
  // decoded, so a change of blur or layout never flashes.
  const cardBlur = () => nearestBlur(Math.max(CARD_BLUR, settings.blur));
  const regionsWanted = () => cardBlur() !== settings.blur;
  // One layer per plane: the backdrop's, then one per card region.
  // { plane, texture, drift, panel, region, near, width }
  const layers = [];
  const art = { open: { shown: null, pending: null }, card: { shown: null, pending: null } };
  let period = 0;
  let cardReady = false;

  function coverSize() {
    const width = Math.min(innerWidth, bandWidth());
    const angle = Math.abs(settings.tilt) * Math.PI / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return {
      width: Math.ceil(width * cos + innerHeight * sin) + 2,
      height: Math.ceil(innerHeight * cos + width * sin) + 2,
    };
  }

  const displayScale = layout => (layout.displayCell || 210) / (layout.cell || 128);

  function loadTexture(state, layout, level) {
    const url = layout.files?.[String(level)];
    if (!url || url === state.pending?.url || (!state.pending && url === state.shown?.url)) return;
    const request = { url, layout };
    state.pending = request;
    const image = new Image();
    image.decoding = "async";
    image.fetchPriority = "low";
    image.src = url;
    image.decode().then(() => {
      if (state.pending !== request) return;
      state.pending = null;
      state.shown = request;
      applyTexture();
    }, () => {
      if (state.pending === request) state.pending = null;
    });
  }

  function requestTexture() {
    const layouts = background?.layouts;
    if (!layouts?.desktop || !layouts.mobile) return;
    const mobile = layouts.mobile;
    const layout = coverSize().width <= mobile.width * displayScale(mobile) ? mobile : layouts.desktop;
    loadTexture(art.open, layout, settings.blur);
    if (regionsWanted()) loadTexture(art.card, layout, cardBlur());
  }

  // Every plane has the backdrop's height and centre, so the photos line up;
  // a card region's plane only needs the width that covers its panel's column,
  // kept to the same parity as the backdrop's so both centres fall on the same
  // pixel. The panel width is the cached one, read while the panel is laid out.
  function sizePlane(layer) {
    const size = coverSize();
    let width = size.width;
    if (layer.panel) {
      const angle = Math.abs(settings.tilt) * Math.PI / 180;
      const column = Math.ceil(layer.width * Math.cos(angle) + innerHeight * Math.sin(angle)) + 2;
      if (column < width) width = column + ((width - column) % 2);
    }
    layer.plane.style.width = `${width}px`;
    layer.plane.style.height = `${size.height}px`;
    layer.plane.style.transform = `translate(-50%, -50%) rotate(${settings.tilt}deg)`;
    layer.texture.style.height = `${size.height + period}px`;
  }
  const sizePlanes = () => layers.forEach(sizePlane);

  function applyTexture() {
    const open = art.open.shown;
    if (!open || !layers.length) return;
    const card = art.card.shown;
    const scale = displayScale(open.layout);
    const height = open.layout.height * scale;
    const size = `${open.layout.width * scale}px ${height}px`;
    // Both textures must share the backdrop's geometry, or the regions wait.
    cardReady = Boolean(regionsWanted() && card && card.layout === open.layout);
    layers.forEach(layer => {
      const url = layer.panel ? (cardReady ? card.url : null) : open.url;
      if (!url) return;
      layer.texture.style.backgroundImage = `url("${url}")`;
      layer.texture.style.backgroundSize = size;
    });
    if (height !== period) {
      period = height;
      layers.forEach(layer => {
        layer.drift?.cancel();
        layer.drift = layer.texture.animate(
          [{ transform: "translate3d(0, 0, 0)" }, { transform: `translate3d(0, ${-period}px, 0)` }],
          { duration: (period / DRIFT_SPEED) * 1000, iterations: Infinity },
        );
        layer.drift.playbackRate = settings.speed;
      });
    }
    sizePlanes();
    layers.forEach(layer => layer.plane.classList.add("is-ready"));
    updateMotion();
  }

  // A region's drift copies the backdrop's: same playback rate and start
  // time, so both planes stay aligned; a region away from the window pauses.
  function followDrift(layer) {
    const lead = layers[0]?.drift;
    const drift = layer.drift;
    if (!lead || !drift) return;
    const shown = layer.near && cardReady;
    layer.region.hidden = !shown;
    drift.playbackRate = lead.playbackRate;
    drift.currentTime = lead.currentTime;
    if (!shown || lead.playState !== "running") {
      drift.pause();
      return;
    }
    drift.play();
    if (lead.startTime !== null) drift.startTime = lead.startTime;
    else whenReady(lead, () => { if (drift.playState === "running" && lead.startTime !== null) drift.startTime = lead.startTime; });
  }

  // Runs once the backdrop's drift is ready, unless that drift was replaced in the
  // meantime: a cancelled drift (new texture size) rejects its ready promise.
  function whenReady(lead, callback) {
    lead.ready.then(() => {
      if (layers[0]?.drift === lead) callback();
    }, () => {});
  }

  const motionAllowed = () => motionChoice ?? !reducedMotion.matches;
  let motionToggle = null;
  let overlayOpen = () => false;

  function updateMotion() {
    const running = motionAllowed() && !document.hidden && !overlayOpen();
    root.dataset.motion = running ? "running" : "paused";
    const lead = layers[0]?.drift;
    if (lead) {
      if (running) lead.play();
      else lead.pause();
    }
    layers.slice(1).forEach(followDrift);
    if (!motionToggle) return;
    const label = motionAllowed() ? "Pause background" : "Play background";
    motionToggle.setAttribute("aria-label", label);
    motionToggle.title = label;
    motionToggle.dataset.state = motionAllowed() ? "running" : "paused";
  }

  requestTexture();

  document.addEventListener("DOMContentLoaded", () => {
    const PLANE = '<div class="backdrop-plane"><div class="backdrop-texture"></div></div>';
    const backdrop = document.createElement("div");
    backdrop.className = "backdrop";
    backdrop.setAttribute("aria-hidden", "true");
    backdrop.innerHTML = PLANE;
    document.body.prepend(backdrop);
    const backdropPlane = backdrop.firstElementChild;
    layers.push({ plane: backdropPlane, texture: backdropPlane.firstElementChild, drift: null, panel: null });

    // Card regions: behind each section panel and the footer, a copy of the
    // fixed backdrop with the stronger texture, clipped to the panel's rounded
    // box. The host sits at the document origin and each region in document
    // coordinates, so a region scrolls with its panel while its backdrop stays
    // fixed; scrolling runs no script. Panel boxes are read again only when a
    // size changes (layout, language, filters, the gallery, fonts, the window).
    // The research cards, outside the panels, blur their own backdrop (collage.css).
    const regionHost = document.createElement("div");
    regionHost.className = "card-regions";
    regionHost.setAttribute("aria-hidden", "true");
    backdrop.after(regionHost);
    const panels = Array.from(document.querySelectorAll("main > section, footer > .container"));
    const regionLayers = new Map();
    panels.forEach(panel => {
      const region = document.createElement("div");
      region.className = "card-region";
      region.hidden = true;
      region.innerHTML = `<div class="backdrop">${PLANE}</div>`;
      regionHost.append(region);
      const plane = region.querySelector(".backdrop-plane");
      const layer = { plane, texture: plane.firstElementChild, drift: null, panel, region, near: false, width: 0 };
      layers.push(layer);
      regionLayers.set(panel, layer);
    });

    function placeRegions() {
      const origin = regionHost.getBoundingClientRect();
      const boxes = panels.map(panel => ({ box: panel.getBoundingClientRect(), radius: getComputedStyle(panel).borderTopLeftRadius }));
      panels.forEach((panel, index) => {
        const { box, radius } = boxes[index];
        const layer = regionLayers.get(panel);
        const style = layer.region.style;
        style.left = `${box.left - origin.left}px`;
        style.top = `${box.top - origin.top}px`;
        style.width = `${box.width}px`;
        style.height = `${box.height}px`;
        style.setProperty("--region-radius", radius);
        if (layer.width !== box.width) {
          layer.width = box.width;
          sizePlane(layer);
        }
      });
    }
    const regionSizes = new ResizeObserver(placeRegions);
    [document.querySelector("nav"), document.querySelector("main"), ...panels].forEach(element => element && regionSizes.observe(element));
    const regionView = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const layer = regionLayers.get(entry.target);
        layer.near = entry.isIntersecting;
        followDrift(layer);
      });
    }, { rootMargin: "256px 0px" });
    panels.forEach(panel => regionView.observe(panel));

    sizePlanes();
    applyTexture();

    const lightbox = document.getElementById("lightbox");
    const figViewer = document.getElementById("figViewer");
    overlayOpen = () => Boolean(lightbox?.classList.contains("active") || (figViewer && !figViewer.hidden));

    const nav = document.querySelector("nav");
    const navInner = nav.querySelector(".nav-inner");
    const controls = document.createElement("div");
    controls.className = "site-appearance";
    controls.innerHTML = `
      <button class="site-control language-toggle" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="languageMenu" data-i18n-aria-label="language.label" data-i18n-title="language.label">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 2.5v2M2.8 5.5h9.4M10.6 5.5c-.9 3.7-3.3 6.4-7.4 7.8M4.4 7.8c1.6 2.5 4 4.3 7.4 5.4M12.4 21.2l4.6-11 4.6 11M14 17.4h6"/></svg>
      </button>
      <button class="site-control theme-toggle" type="button">
        <svg class="theme-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.6"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
        <svg class="theme-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.4 14.3A8.7 8.7 0 0 1 9.7 3.6a8.7 8.7 0 1 0 10.7 10.7Z"/></svg>
      </button>`;
    navInner.append(controls);
    const themeToggle = controls.querySelector(".theme-toggle");
    const languageToggle = controls.querySelector(".language-toggle");
    const { t } = window.siteLanguage;

    function updateThemeButton() {
      const dark = root.dataset.theme === "dark";
      const label = t(dark ? "theme.light" : "theme.dark");
      themeToggle.setAttribute("aria-label", label);
      themeToggle.setAttribute("aria-pressed", String(dark));
      themeToggle.title = label;
    }

    function applyTheme(value, remember = false) {
      root.dataset.theme = value;
      if (remember) {
        store(THEME_KEY, value);
        // A link that names an appearance keeps naming the current one.
        try {
          const url = new URL(location.href);
          if (url.searchParams.has("theme")) {
            url.searchParams.set("theme", value);
            history.replaceState(history.state, "", url);
          }
        } catch {}
      }
      updateThemeButton();
    }

    themeToggle.addEventListener("click", () => {
      applyTheme(root.dataset.theme === "dark" ? "light" : "dark", true);
    });
    updateThemeButton();

    // A ball in the colours of each language's country: its flag, drawn in a
    // 24-unit square and fitted to a soft round body, a little different from
    // ball to ball, with round eyes of its own. The name labels the item.
    const FLAGS = {
      en: '<path fill="#B22234" d="M0 0h24v24H0z"/><path fill="#fff" d="M0 3.43h24v3.43H0zm0 6.86h24v3.43H0zm0 6.86h24v3.43H0z"/><path fill="#3C3B6E" d="M0 0h10.8v13.71H0z"/><g fill="#fff"><circle cx="6.2" cy="4.7" r="0.62"/><circle cx="9" cy="4.7" r="0.62"/><circle cx="4.6" cy="7.2" r="0.62"/><circle cx="7.4" cy="7.2" r="0.62"/><circle cx="10" cy="7.2" r="0.62"/><circle cx="6.2" cy="9.7" r="0.62"/><circle cx="9" cy="9.7" r="0.62"/></g>',
      zh: '<path fill="#DE2910" d="M0 0h24v24H0z"/><path fill="#FFDE00" d="M6.6 4.5L7.21 6.37L9.17 6.37L7.58 7.52L8.19 9.38L6.6 8.23L5.01 9.38L5.62 7.52L4.03 6.37L5.99 6.37ZM9.65 5.37L10.08 4.87L9.75 4.31L10.35 4.57L10.78 4.08L10.72 4.73L11.32 4.98L10.68 5.13L10.63 5.78L10.29 5.22ZM11.06 6.56L11.65 6.27L11.56 5.63L12.01 6.1L12.6 5.81L12.3 6.39L12.75 6.86L12.11 6.74L11.8 7.32L11.71 6.67ZM11.09 8.48L11.74 8.46L11.92 7.83L12.15 8.44L12.8 8.42L12.29 8.82L12.51 9.44L11.97 9.07L11.45 9.48L11.63 8.85ZM9.72 9.7L10.33 9.93L10.74 9.42L10.71 10.07L11.32 10.3L10.69 10.47L10.66 11.13L10.3 10.58L9.67 10.75L10.08 10.24Z"/>',
      "zh-TW": '<path fill="#FE0000" d="M0 0h24v24H0z"/><path fill="#000095" d="M0 0h12v12H0z"/><path fill="#fff" d="M7.6 4.5L8.14 5.57L9.15 4.92L9.08 6.12L10.28 6.05L9.63 7.06L10.7 7.6L9.63 8.14L10.28 9.15L9.08 9.08L9.15 10.28L8.14 9.63L7.6 10.7L7.06 9.63L6.05 10.28L6.12 9.08L4.92 9.15L5.57 8.14L4.5 7.6L5.57 7.06L4.92 6.05L6.12 6.12L6.05 4.92L7.06 5.57Z"/>',
      ja: '<path fill="#fff" d="M0 0h24v24H0z"/><circle cx="12" cy="12" r="6.3" fill="#BC002D"/>',
      ko: '<path fill="#fff" d="M0 0h24v24H0z"/><g transform="translate(12 12) rotate(33.69)"><circle r="4.6" fill="#0047A0"/><path fill="#CD2E3A" d="M-4.6 0A4.6 4.6 0 0 1 4.6 0A2.3 2.3 0 0 0 0 0A2.3 2.3 0 0 1 -4.6 0Z"/></g><g fill="#000"><path transform="rotate(303.69 12 12) translate(12 12)" d="M-1.8 -6.72h3.6v0.62h-3.6zM-1.8 -7.76h3.6v0.62h-3.6zM-1.8 -8.8h3.6v0.62h-3.6z"/><path transform="rotate(56.31 12 12) translate(12 12)" d="M-1.8 -6.72h1.5v0.62h-1.5zM0.3 -6.72h1.5v0.62h-1.5zM-1.8 -7.76h3.6v0.62h-3.6zM-1.8 -8.8h1.5v0.62h-1.5zM0.3 -8.8h1.5v0.62h-1.5z"/><path transform="rotate(123.69 12 12) translate(12 12)" d="M-1.8 -6.72h1.5v0.62h-1.5zM0.3 -6.72h1.5v0.62h-1.5zM-1.8 -7.76h1.5v0.62h-1.5zM0.3 -7.76h1.5v0.62h-1.5zM-1.8 -8.8h1.5v0.62h-1.5zM0.3 -8.8h1.5v0.62h-1.5z"/><path transform="rotate(236.31 12 12) translate(12 12)" d="M-1.8 -6.72h3.6v0.62h-3.6zM-1.8 -7.76h1.5v0.62h-1.5zM0.3 -7.76h1.5v0.62h-1.5zM-1.8 -8.8h3.6v0.62h-3.6z"/></g>',
      fr: '<path fill="#0055A4" d="M0 0h8v24H0z"/><path fill="#fff" d="M8 0h8v24H8z"/><path fill="#EF4135" d="M16 0h8v24h-8z"/>',
      de: '<path fill="#000" d="M0 0h24v8H0z"/><path fill="#DD0000" d="M0 8h24v8H0z"/><path fill="#FFCE00" d="M0 16h24v8H0z"/>',
      es: '<path fill="#AA151B" d="M0 0h24v24H0z"/><path fill="#F1BF00" d="M0 6h24v12H0z"/>',
      pt: '<path fill="#009C3B" d="M0 0h24v24H0z"/><path fill="#FFDF00" d="M12 3.6 21.8 12 12 20.4 2.2 12z"/><circle cx="12" cy="12" r="4.7" fill="#002776"/><path fill="none" stroke="#fff" stroke-width="0.85" d="M7.4 12.6Q12 9.2 16.7 12.2"/>',
      ru: '<path fill="#fff" d="M0 0h24v8H0z"/><path fill="#0039A6" d="M0 8h24v8H0z"/><path fill="#D52B1E" d="M0 16h24v8H0z"/>',
    };
    const SHAPES = [
      "M23.1 13.2C23.2 15.2 22.2 18.1 21.1 19.7C20 21.2 18.6 21.7 16.4 22.2C14.1 22.7 9.7 23.1 7.4 22.7C5.2 22.3 3.7 21.4 2.7 19.8C1.6 18.3 1.3 15.3 1.4 13.2C1.4 11 2 8.7 3.1 7.2C4.3 5.6 6.3 4.3 8.4 3.8C10.4 3.3 13.4 3.5 15.5 4.1C17.6 4.6 19.6 5.7 20.9 7.2C22.1 8.7 23.1 11.1 23.1 13.2Z",
      "M22.2 16.1C21.9 18.1 21.3 19.8 19.9 20.9C18.6 22.1 16.5 22.9 14.1 23.1C11.7 23.3 7.6 22.7 5.6 21.9C3.6 21.1 2.7 20 2 18.1C1.3 16.3 0.9 12.9 1.4 10.9C1.8 8.8 3.2 7.1 4.7 5.9C6.3 4.6 8.5 3.8 10.7 3.6C12.9 3.3 15.9 3.5 17.8 4.4C19.7 5.3 21.3 6.9 22 8.9C22.7 10.8 22.6 14.1 22.2 16.1Z",
      "M22.3 18.3C21.6 20.1 20.5 21.3 18.5 22C16.5 22.8 12.4 22.9 10 22.7C7.6 22.6 5.4 22.1 4 21C2.5 19.9 1.7 18.2 1.4 16.2C1.2 14.2 1.5 11 2.3 9C3.1 7.1 4.4 5.5 6.3 4.5C8.1 3.5 11.2 2.9 13.4 3.2C15.5 3.4 17.8 4.6 19.2 5.9C20.7 7.2 21.8 8.9 22.3 11C22.8 13 22.9 16.4 22.3 18.3Z",
      "M21.1 19.7C20 21.2 18.7 22 16.5 22.5C14.2 23 9.7 23.1 7.4 22.6C5.2 22.1 4 21.2 3 19.6C1.9 18 1.3 15.2 1.3 13.1C1.3 11 1.7 8.5 2.9 7C4.1 5.5 6.3 4.3 8.4 3.9C10.5 3.4 13.4 3.6 15.5 4.2C17.6 4.7 19.7 5.7 20.9 7.2C22.2 8.7 23 11.2 23 13.2C23 15.3 22.2 18.1 21.1 19.7Z",
      "M20 21C18.6 22.1 16.4 22.7 14 22.8C11.6 22.9 7.7 22.5 5.6 21.8C3.6 21 2.4 20.1 1.7 18.3C1 16.4 0.8 12.9 1.3 10.8C1.8 8.8 3.3 7.2 4.9 6C6.4 4.8 8.6 3.8 10.7 3.6C12.9 3.3 16 3.5 17.8 4.4C19.7 5.3 21.2 7 21.9 8.9C22.7 10.9 22.7 14.2 22.4 16.2C22.1 18.2 21.4 19.9 20 21Z",
      "M18.3 21.8C16.3 22.6 12.3 23 9.9 22.9C7.5 22.8 5.2 22.3 3.8 21.2C2.4 20 1.8 18.1 1.6 16.1C1.4 14.1 1.6 11 2.4 9C3.2 7.1 4.4 5.4 6.3 4.4C8.1 3.5 11.2 3 13.4 3.3C15.5 3.5 17.8 4.6 19.3 5.9C20.8 7.2 22.1 8.9 22.5 10.9C23 13 22.8 16.4 22.1 18.2C21.4 20 20.3 21 18.3 21.8Z",
      "M16.6 22.8C14.3 23.3 9.7 23.1 7.4 22.6C5.2 22 4.2 21 3.1 19.5C2.1 17.9 1.3 15.2 1.2 13.1C1.2 11 1.7 8.5 2.9 7C4.1 5.5 6.3 4.4 8.5 3.9C10.6 3.4 13.5 3.4 15.6 4C17.7 4.5 19.7 5.6 20.9 7.2C22.1 8.7 22.6 11.2 22.6 13.3C22.7 15.4 22.1 18.1 21.1 19.7C20.1 21.3 18.9 22.3 16.6 22.8Z",
      "M13.9 22.6C11.5 22.7 7.7 22.5 5.7 21.7C3.6 21 2.4 20.1 1.6 18.3C0.9 16.5 0.8 12.9 1.4 10.8C1.9 8.8 3.2 7.1 4.8 5.9C6.3 4.6 8.6 3.6 10.7 3.4C12.9 3.2 15.8 3.7 17.7 4.6C19.5 5.6 20.9 7.1 21.8 9C22.6 11 23 14.3 22.7 16.3C22.5 18.3 21.6 20.1 20.1 21.2C18.6 22.2 16.3 22.5 13.9 22.6Z",
      "M9.9 23C7.5 22.9 5.2 22.3 3.8 21.2C2.4 20 1.8 18.1 1.6 16.1C1.3 14.1 1.4 10.9 2.2 8.9C3 7 4.5 5.4 6.4 4.5C8.2 3.6 11.2 3.4 13.4 3.6C15.5 3.8 17.9 4.5 19.4 5.8C21 7 22.4 8.8 22.8 10.9C23.2 12.9 22.7 16.3 21.9 18.1C21.2 19.9 20.2 20.8 18.2 21.6C16.2 22.5 12.3 23.1 9.9 23Z",
      "M7.5 22.5C5.2 22 4 21.1 3 19.6C1.9 18 1.1 15.1 1.2 13.1C1.2 11 2 8.7 3.2 7.2C4.4 5.6 6.4 4.5 8.5 3.9C10.6 3.3 13.7 3.1 15.7 3.7C17.8 4.2 19.8 5.6 20.9 7.2C22 8.8 22.3 11.2 22.4 13.3C22.4 15.4 22.1 18.1 21.1 19.7C20.2 21.3 18.9 22.4 16.6 22.9C14.3 23.3 9.7 23.1 7.5 22.5Z",
    ];
    // Each language's look: where its eyes sit (toward the name, half way or
    // at the reader, higher or lower), their size, tilt and spacing; the two
    // never touch. [cx, cy, rx, ry, tilt] of the near and the far eye.
    const EYES = {
      en: [[11.79, 11.3, 2.6, 2.85, 0], [18.23, 11, 2.18, 2.74, 8]],
      zh: [[11.14, 10.45, 2.6, 2.85, -8], [17.58, 9.65, 2.18, 2.74, 0]],
      "zh-TW": [[11.64, 11.3, 2.6, 2.85, 10], [18.11, 11.9, 2.18, 2.74, 18]],
      ja: [[8.07, 11.3, 2.85, 3.1, 0], [15.93, 11, 2.71, 3.04, 2]],
      ko: [[10.88, 11.3, 2.4, 2.65, 0], [17.09, 11, 2.11, 2.57, 6]],
      fr: [[8.32, 10.45, 2.6, 2.85, 0], [15.68, 10.15, 2.47, 2.79, 2]],
      de: [[9.41, 10.45, 2.6, 2.85, -8], [15.96, 9.65, 2.29, 2.76, -2]],
      es: [[9.43, 11.3, 2.85, 3.1, 0], [16.49, 11, 2.51, 3.01, 6]],
      pt: [[12.24, 12.1, 2.6, 2.85, 0], [18.73, 11.8, 2.18, 2.74, 8]],
      ru: [[8.62, 11.3, 2.6, 2.85, 0], [15.38, 11, 2.47, 2.79, 2]],
    };
    const ball = (code, index) => {
      if (!(code in FLAGS)) return "";
      const shape = SHAPES[index % SHAPES.length];
      const eyes = EYES[code].map(([cx, cy, rx, ry, tilt]) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"${tilt ? ` transform="rotate(${tilt} ${cx} ${cy})"` : ""}/>`).join("");
      return `<svg class="language-ball" viewBox="0 0 24 24" aria-hidden="true" style="--ball: ${index}; --blink: ${index * 7 % 10}"><clipPath id="language-ball-${code}"><path d="${shape}"/></clipPath><g class="language-ball-body"><g clip-path="url(#language-ball-${code})"><g transform="matrix(.896 0 0 .8125 1.25 3.4)">${FLAGS[code]}</g><path fill-opacity=".16" fill-rule="evenodd" d="M0 0H24V24H0ZM.2 11.5a10.3 9.4 0 1 0 20.6 0a10.3 9.4 0 1 0-20.6 0Z"/></g><path d="${shape}" fill="none" stroke="#17161a" stroke-width="1.3"/><g class="language-ball-eyes" fill="#fff" stroke="#17161a" stroke-width=".8">${eyes}</g></g></svg>`;
    };

    // The language menu names each language in that language, after its ball,
    // and checks the current one. A language's file loads on its first choice
    // (pointing at it or focusing it starts the load); the menu stays open
    // until the language shows, or says it could not load. Closing the menu
    // drops the choice.
    const menu = document.createElement("div");
    menu.className = "language-menu";
    menu.hidden = true;
    menu.innerHTML = `
      <div class="language-options" id="languageMenu" role="menu" data-i18n-aria-label="language.label">
        ${window.siteLanguage.languages.map((entry, index) => `
          <button type="button" role="menuitemradio" tabindex="-1" lang="${entry.lang}" data-language="${entry.code}">
            ${ball(entry.code, index)}
            <span>${entry.name}</span>
            <svg class="language-check" viewBox="0 0 24 24" aria-hidden="true"><path d="m5.5 12.5 4.2 4.2 8.8-9.4"/></svg>
          </button>`).join("")}
      </div>
      <p class="language-status" role="status"></p>`;
    document.body.append(menu);
    window.siteLanguage.apply(controls);
    window.siteLanguage.apply(menu);
    const languageItems = Array.from(menu.querySelectorAll("[data-language]"));
    const languageStatus = menu.querySelector(".language-status");

    function updateLanguageMenu() {
      languageItems.forEach(item => item.setAttribute("aria-checked", String(item.dataset.language === window.siteLanguage.current)));
    }
    updateLanguageMenu();

    // state: "loading" or "error" for the item, or none for all.
    let loadingTimer = 0;
    function showLanguageState(item, state) {
      clearTimeout(loadingTimer);
      languageItems.forEach(other => {
        const mine = other === item && state;
        if (mine) other.dataset.state = state;
        else delete other.dataset.state;
        if (mine && state === "loading") other.setAttribute("aria-busy", "true");
        else other.removeAttribute("aria-busy");
      });
      languageStatus.dataset.state = state || "";
      languageStatus.textContent = state ? t(`language.${state}`) : "";
    }

    function placeLanguageMenu() {
      if (menu.hidden) return;
      const button = languageToggle.getBoundingClientRect();
      const width = menu.offsetWidth;
      const page = root.clientWidth;
      menu.style.left = `${Math.max(12, Math.min(button.right - width, page - width - 12))}px`;
      menu.style.top = `${button.bottom + 8}px`;
      // A list taller than the window scrolls, and its view ends half way
      // through a language, so the cut shows there is more.
      const room = Math.max(120, innerHeight - button.bottom - 20);
      menu.style.maxHeight = `${room}px`;
      if (menu.scrollHeight > menu.clientHeight) {
        const first = languageItems[0], step = languageItems[1].offsetTop - first.offsetTop;
        const shown = Math.max(1, Math.floor((room - first.offsetTop - first.offsetHeight / 2) / step));
        menu.style.maxHeight = `${first.offsetTop + shown * step + first.offsetHeight / 2 + menu.offsetHeight - menu.clientHeight}px`;
      }
    }

    // Focus moves within the list, which scrolls to show it; the page stays.
    function focusLanguage(item) {
      item.focus({ preventScroll: true });
      item.scrollIntoView({ block: "nearest" });
    }

    function openLanguageMenu(moveFocus) {
      menu.hidden = false;
      languageToggle.setAttribute("aria-expanded", "true");
      placeLanguageMenu();
      if (moveFocus) focusLanguage(languageItems.find(item => item.getAttribute("aria-checked") === "true") ?? languageItems[0]);
    }

    let choice = 0;
    function closeLanguageMenu(restoreFocus = false) {
      choice += 1;
      showLanguageState(null);
      if (menu.hidden) return;
      menu.hidden = true;
      menu.querySelectorAll(".is-hopping").forEach(body => body.classList.remove("is-hopping"));
      languageToggle.setAttribute("aria-expanded", "false");
      if (restoreFocus) languageToggle.focus({ preventScroll: true });
    }

    // A switch fades the visible text out, writes the new language, keeps the
    // reading position and fades the text back in. Text out of view changes
    // without a fade. A newer switch takes over the faded text.
    const FADE_OUT_MS = 120;
    const FADE_IN_MS = 170;
    const SWITCHED_TEXT = "[data-i18n], .tag, .filter-btn, .pub-link, .paper-highlight, .pub-show-all, .gallery-actions button, .gallery-city-meta";
    const fadedText = new Set();
    let switching = null;
    let switchCount = 0;
    function switchLanguage(code) {
      const id = ++switchCount;
      switching = code;
      if (!reducedMotion.matches) {
        const bottom = innerHeight;
        document.querySelectorAll(SWITCHED_TEXT).forEach(element => {
          const box = element.getBoundingClientRect();
          if (box.bottom > 0 && box.top < bottom && box.width) fadedText.add(element);
        });
        fadedText.forEach(element => element.classList.add("is-language-out"));
      }
      setTimeout(() => {
        if (id !== switchCount) return;
        switching = null;
        keepReadingPosition(() => window.siteLanguage.set(code, true));
        const shown = Array.from(fadedText);
        fadedText.clear();
        shown.forEach(element => element.classList.replace("is-language-out", "is-language-in"));
        setTimeout(() => shown.forEach(element => element.classList.remove("is-language-in")), FADE_IN_MS);
      }, fadedText.size ? FADE_OUT_MS : 0);
    }

    function chooseLanguage(item) {
      const code = item.dataset.language;
      const id = ++choice;
      showLanguageState(null);
      // The language on show, or on its way, stays: chosen, it is remembered
      // and wins over a language still loading for the start.
      if (code === (switching ?? window.siteLanguage.current)) {
        if (!switching) window.siteLanguage.set(code, true);
        closeLanguageMenu(true);
        return;
      }
      loadingTimer = setTimeout(() => showLanguageState(item, "loading"), 120);
      window.siteLanguage.choose(code).then(() => {
        if (id !== choice) return;
        closeLanguageMenu(true);
        switchLanguage(code);
      }, () => {
        if (id === choice) showLanguageState(item, "error");
      });
    }

    // Pointing at a language or focusing it also makes its ball hop once; a
    // ball still greeting (its own animation pending or playing) only greets.
    languageItems.forEach(item => {
      const ball = item.querySelector(".language-ball");
      const point = () => {
        window.siteLanguage.load(item.dataset.language).catch(() => {});
        if (ball && !ball.getAnimations().length) ball.querySelector(".language-ball-body").classList.add("is-hopping");
      };
      item.addEventListener("pointerenter", point);
      item.addEventListener("focus", point);
      item.addEventListener("click", () => chooseLanguage(item));
    });
    menu.addEventListener("animationend", event => {
      if (event.animationName === "language-hop") event.target.classList.remove("is-hopping");
    });

    // Keys follow the menu button pattern: Enter, Space and the arrows open
    // the menu on the checked language; the arrows, Home and End move; Escape
    // closes it and returns to the button; Tab closes it and moves on.
    languageToggle.addEventListener("click", event => {
      if (!menu.hidden) closeLanguageMenu();
      else openLanguageMenu(event.detail === 0);
    });
    languageToggle.addEventListener("keydown", event => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      if (menu.hidden) openLanguageMenu(true);
      else focusLanguage(event.key === "ArrowDown" ? languageItems[0] : languageItems.at(-1));
    });
    menu.addEventListener("keydown", event => {
      const index = languageItems.indexOf(document.activeElement);
      const last = languageItems.length - 1;
      const target = {
        ArrowDown: index < 0 || index === last ? 0 : index + 1,
        ArrowUp: index <= 0 ? last : index - 1,
        Home: 0,
        End: last,
      }[event.key];
      if (target !== undefined) {
        event.preventDefault();
        focusLanguage(languageItems[target]);
      } else if (event.key === "Tab") {
        // The browser's Tab then continues from the button.
        closeLanguageMenu(true);
      }
    });
    document.addEventListener("keydown", event => {
      if (event.key !== "Escape" || menu.hidden) return;
      event.preventDefault();
      closeLanguageMenu(menu.contains(document.activeElement));
    });
    menu.addEventListener("focusout", event => {
      const next = event.relatedTarget;
      if (next && next !== languageToggle && !menu.contains(next)) closeLanguageMenu();
    });
    document.addEventListener("pointerdown", event => {
      if (!menu.hidden && !menu.contains(event.target) && !languageToggle.contains(event.target)) closeLanguageMenu();
    });

    // A change that reflows the page (language, layout) keeps the content just
    // below the navigation where it was.
    function keepReadingPosition(change) {
      const line = nav.getBoundingClientRect().bottom + 8;
      const main = document.querySelector("main");
      const footer = document.querySelector("footer");
      let anchor = document.elementFromPoint(innerWidth / 2, line);
      // A switch changes the copy's length; anchor the block that holds it.
      anchor = anchor?.closest("[data-i18n]")?.parentElement ?? anchor;
      // Between two blocks, the next block is the anchor.
      if (!anchor || anchor === main || !(main?.contains(anchor) || footer?.contains(anchor))) {
        anchor = Array.from(document.querySelectorAll("main > *, footer")).find(element => element.getBoundingClientRect().bottom > line) ?? null;
      }
      const before = anchor?.getBoundingClientRect().top;
      change();
      if (!anchor) return;
      const shift = anchor.getBoundingClientRect().top - before;
      if (Math.abs(shift) >= 1) window.scrollBy({ top: shift, behavior: "instant" });
    }

    reducedMotion.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateMotion);
    if (lightbox) new MutationObserver(updateMotion).observe(lightbox, { attributes: true, attributeFilter: ["class"] });
    if (figViewer) new MutationObserver(updateMotion).observe(figViewer, { attributes: true, attributeFilter: ["hidden"] });
    updateMotion();

    // Preview only: the play/pause button and the background panel.
    let positionPanel = () => {};
    if (previewTools) {
      controls.insertAdjacentHTML("beforeend", `
        <button class="site-control motion-toggle" type="button">
          <svg class="motion-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5v11M15 6.5v11"/></svg>
          <svg class="motion-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 6.2v11.6a.6.6 0 0 0 .9.5l9-5.8a.6.6 0 0 0 0-1l-9-5.8a.6.6 0 0 0-.9.5Z"/></svg>
        </button>
        <button class="site-control background-toggle" type="button" aria-label="Appearance settings" title="Appearance settings" aria-expanded="false" aria-controls="backgroundPanel">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h7m4 0h5M4 17h3m4 0h9"/><circle cx="13" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>
        </button>`);
      const backgroundToggle = controls.querySelector(".background-toggle");
      motionToggle = controls.querySelector(".motion-toggle");
      motionToggle.addEventListener("click", () => {
        motionChoice = !motionAllowed();
        saveSettings();
        updateMotion();
      });
      updateMotion();

      const SLIDERS = [
        { key: "compact", label: "Compactness", ...RANGES.compact },
        { key: "glass", label: "Card transparency", ...RANGES.glass },
        { key: "blur", label: "Blur", min: 0, max: BLUR_LEVELS.length - 1, step: 1 },
        { key: "tilt", label: "Tilt", ...RANGES.tilt },
        { key: "speed", label: "Speed", ...RANGES.speed },
      ];
      const panel = document.createElement("section");
      panel.id = "backgroundPanel";
      panel.className = "background-panel";
      panel.hidden = true;
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-labelledby", "backgroundTitle");
      const layoutKeys = root.dataset.layout in LAYOUTS ? Object.keys(LAYOUTS) : [];
      panel.innerHTML = `
        <div class="background-panel-heading">
          <strong id="backgroundTitle">Appearance</strong>
          <button class="site-control background-close" type="button" aria-label="Close appearance settings">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
          </button>
        </div>
        ${layoutKeys.length ? `
          <div class="background-layouts" role="group" aria-label="Layout">
            ${layoutKeys.map(key => `<button type="button" data-layout-choice="${key}">${LAYOUTS[key].label}</button>`).join("")}
          </div>` : ""}
        ${SLIDERS.map(slider => `
          <div class="background-setting">
            <label for="background-${slider.key}">${slider.label}</label>
            <output for="background-${slider.key}" id="background-${slider.key}-value"></output>
            <input id="background-${slider.key}" data-background="${slider.key}" type="range" min="${slider.min}" max="${slider.max}" step="${slider.step}">
          </div>`).join("")}
        <button class="background-reset" type="button">Reset</button>`;
      document.body.append(panel);

      function formatValue(key) {
        if (key === "compact" || key === "glass") return String(settings[key]);
        if (key === "blur") return `${settings.blur} px`;
        if (key === "tilt") return `${settings.tilt}\u00b0`;
        return `${settings.speed.toFixed(2)}\u00d7`;
      }

      function updateBackground(remember = false) {
        SLIDERS.forEach(({ key }) => {
          const input = panel.querySelector(`[data-background="${key}"]`);
          input.value = key === "blur" ? BLUR_LEVELS.indexOf(settings.blur) : settings[key];
          input.setAttribute("aria-valuetext", formatValue(key));
          panel.querySelector(`#background-${key}-value`).value = formatValue(key);
        });
        applyPageSettings();
        sizePlanes();
        requestTexture();
        applyTexture();
        const lead = layers[0]?.drift;
        if (lead && lead.playbackRate !== settings.speed) {
          lead.updatePlaybackRate(settings.speed);
          whenReady(lead, () => layers.slice(1).forEach(followDrift));
        }
        if (remember) saveSettings();
      }

      // Switches the layout of this page for comparison; each entry page keeps its own.
      const layoutButtons = panel.querySelectorAll("[data-layout-choice]");
      function updateLayoutButtons() {
        layoutButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.layoutChoice === root.dataset.layout)));
      }
      layoutButtons.forEach(button => button.addEventListener("click", () => {
        keepReadingPosition(() => {
          root.dataset.layout = button.dataset.layoutChoice;
          applyLayout();
          updateLayoutButtons();
        });
        sizePlanes();
        requestTexture();
      }));
      updateLayoutButtons();

      panel.querySelectorAll("input").forEach(input => {
        input.addEventListener("input", () => {
          const key = input.dataset.background;
          settings[key] = key === "blur" ? BLUR_LEVELS[input.valueAsNumber] : input.valueAsNumber;
          updateBackground(true);
        });
      });
      panel.querySelector(".background-reset").addEventListener("click", () => {
        Object.assign(settings, DEFAULTS, { blur: nearestBlur(DEFAULTS.blur) });
        updateBackground(true);
      });
      updateBackground();

      positionPanel = () => {
        if (panel.hidden) return;
        const button = backgroundToggle.getBoundingClientRect();
        const width = Math.min(292, innerWidth - 24);
        panel.style.width = `${width}px`;
        panel.style.left = `${Math.max(12, Math.min(button.right - width, innerWidth - width - 12))}px`;
        panel.style.top = `${button.bottom + 10}px`;
        panel.style.maxHeight = `${Math.max(100, innerHeight - button.bottom - 24)}px`;
      };

      function closePanel(restoreFocus = false) {
        if (panel.hidden) return;
        panel.hidden = true;
        backgroundToggle.setAttribute("aria-expanded", "false");
        if (restoreFocus) backgroundToggle.focus({ preventScroll: true });
      }

      backgroundToggle.addEventListener("click", () => {
        if (!panel.hidden) { closePanel(); return; }
        panel.hidden = false;
        backgroundToggle.setAttribute("aria-expanded", "true");
        positionPanel();
        panel.querySelector("input").focus({ preventScroll: true });
      });
      panel.querySelector(".background-close").addEventListener("click", () => closePanel(true));

      // The panel sits at the end of the page but follows its button in the
      // keyboard order: Tab moves from the button into the panel, and past its
      // last control on to what follows the button. Focus leaving both closes it.
      const panelControls = () => Array.from(panel.querySelectorAll("button, input"));
      backgroundToggle.addEventListener("keydown", event => {
        if (event.key !== "Tab" || event.shiftKey || panel.hidden) return;
        event.preventDefault();
        panelControls()[0].focus({ preventScroll: true });
      });
      panel.addEventListener("keydown", event => {
        if (event.key !== "Tab") return;
        const items = panelControls();
        if (event.shiftKey && event.target === items[0]) {
          event.preventDefault();
          backgroundToggle.focus({ preventScroll: true });
        } else if (!event.shiftKey && event.target === items[items.length - 1]) {
          // The browser's Tab then continues from the button.
          backgroundToggle.focus({ preventScroll: true });
        }
      });
      function closeWhenFocusLeaves(event) {
        const next = event.relatedTarget;
        if (next && next !== backgroundToggle && !panel.contains(next)) closePanel();
      }
      panel.addEventListener("focusout", closeWhenFocusLeaves);
      backgroundToggle.addEventListener("focusout", closeWhenFocusLeaves);
      document.addEventListener("pointerdown", event => {
        if (!panel.contains(event.target) && !backgroundToggle.contains(event.target)) closePanel();
      });
      document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !panel.hidden) {
          event.preventDefault();
          closePanel(true);
        }
      });
    }

    function updateNavOffset() {
      const top = parseFloat(getComputedStyle(nav).top) || 0;
      root.style.setProperty("--p-scroll-pad", `${Math.ceil(nav.getBoundingClientRect().height + top + 18)}px`);
      positionPanel();
      placeLanguageMenu();
    }
    new ResizeObserver(updateNavOffset).observe(nav);
    window.addEventListener("resize", () => {
      sizePlanes();
      requestTexture();
      positionPanel();
      placeLanguageMenu();
    }, { passive: true });

    // The visitor map sizes itself once when it loads. If the footer later
    // becomes narrower, scale the whole widget so the map and its points stay
    // aligned, and give the mount the scaled height.
    const mapMount = document.getElementById("visitorMapMount");
    let mapFrame = 0;
    function fitVisitorMap() {
      mapFrame = 0;
      const widget = mapMount?.querySelector("#mapmyvisitors-widget");
      if (!widget) return;
      widget.style.transform = "";
      mapMount.style.removeProperty("--map-scale");
      mapMount.style.height = "";
      const natural = widget.offsetWidth;
      const available = mapMount.clientWidth;
      if (!natural || natural <= available) return;
      const scale = available / natural;
      widget.style.transformOrigin = "0 0";
      widget.style.transform = `scale(${scale})`;
      mapMount.style.setProperty("--map-scale", String(scale));
      mapMount.style.height = `${Math.ceil(widget.offsetHeight * scale)}px`;
    }
    function scheduleMapFit() {
      if (!mapFrame) mapFrame = requestAnimationFrame(fitVisitorMap);
    }
    if (mapMount) {
      new MutationObserver(scheduleMapFit).observe(mapMount, { childList: true, subtree: true });
      window.addEventListener("resize", scheduleMapFit, { passive: true });
    }

    // The scrolling link row (narrow screens) shows a link whole only when it,
    // its focus ring and its lens are inside the row and clear of the faded
    // edge. Only the row scrolls, and only for keyboard focus or when a link is
    // chosen; scrolling the page never moves the row.
    const navLinks = nav.querySelector(".nav-links");
    const LENS_REACH = 10;
    function revealInRow(link, reach) {
      if (navLinks.scrollWidth <= navLinks.clientWidth + 1) return;
      const row = navLinks.getBoundingClientRect();
      const box = link.getBoundingClientRect();
      const end = row.right - (parseFloat(getComputedStyle(navLinks).getPropertyValue("--nav-fade")) || 0);
      let delta = 0;
      if (box.left - reach < row.left) delta = box.left - reach - row.left;
      else if (box.right + reach > end) delta = box.right + reach - end;
      if (delta) navLinks.scrollBy({ left: delta, behavior: "auto" });
    }
    navLinks?.addEventListener("focusin", event => {
      const link = event.target.closest("a");
      if (!link) return;
      requestAnimationFrame(() => {
        if (!link.matches(":focus-visible")) return;
        const style = getComputedStyle(link);
        const ring = (parseFloat(style.outlineWidth) || 0) + (parseFloat(style.outlineOffset) || 0);
        revealInRow(link, Math.max(ring, LENS_REACH));
      });
    });
    // Click, tap and Enter all arrive as a click.
    navLinks?.addEventListener("click", event => {
      const link = event.target.closest("a");
      if (link) revealInRow(link, LENS_REACH);
    });

    // News scrolls inside its panel. An edge fades only while more items lie
    // past it; the first and last items tell, so scrolling runs no script.
    const news = document.querySelector(".news-container");
    const newsItems = news ? news.querySelectorAll(".news-item") : [];
    if (newsItems.length > 1) {
      const first = newsItems[0];
      const edges = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          news.classList.toggle(entry.target === first ? "has-before" : "has-after", entry.intersectionRatio < 0.99);
        });
      }, { root: news, threshold: [0.99] });
      edges.observe(first);
      edges.observe(newsItems[newsItems.length - 1]);
    }

    // Current section: a glass lens behind the active link, moved with a transform.
    const lens = document.createElement("span");
    lens.className = "nav-lens";
    lens.setAttribute("aria-hidden", "true");
    navLinks.prepend(lens);
    function placeLens() {
      const link = navLinks.querySelector("a.active");
      lens.hidden = !link;
      if (!link) return;
      lens.style.width = `${link.offsetWidth + 2 * LENS_REACH}px`;
      lens.style.height = `${link.offsetHeight + 8}px`;
      lens.style.transform = `translate3d(${link.offsetLeft - LENS_REACH}px, ${link.offsetTop - 4}px, 0)`;
      if (!lens.classList.contains("is-placed")) requestAnimationFrame(() => lens.classList.add("is-placed"));
    }
    new MutationObserver(placeLens).observe(navLinks, { attributes: true, attributeFilter: ["class"], subtree: true });
    new ResizeObserver(placeLens).observe(navLinks);
    placeLens();

    // Wider than 980px the links sit between the name and the controls. When a
    // language's labels leave them too little room there, they take their own
    // row, as on narrower windows (data-nav-rows, collage.css). The links'
    // width and the room do not depend on the layout, so the choice is stable.
    const NAV_GAP = 16;
    const navName = nav.querySelector(".nav-name");
    const narrowNav = matchMedia("(max-width: 980px)");
    function fitNavigation() {
      const links = navLinks.querySelectorAll("a");
      const last = links[links.length - 1];
      const width = last.offsetLeft + last.offsetWidth - links[0].offsetLeft + LENS_REACH;
      const style = getComputedStyle(navInner);
      const room = navInner.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
        - navName.offsetWidth - controls.offsetWidth - 2 * NAV_GAP;
      if (!narrowNav.matches && width > room) root.dataset.navRows = "2";
      else delete root.dataset.navRows;
    }
    new ResizeObserver(fitNavigation).observe(navInner);
    document.fonts?.ready.then(fitNavigation);
    fitNavigation();

    // A language switch changes the labels' widths but not always the row's.
    window.siteLanguage.onChange(() => {
      updateLanguageMenu();
      updateThemeButton();
      fitNavigation();
      placeLens();
    });

    // Keyboard focus in the page: the sticky navigation can cover the focused
    // element, and the browser does not account for it. Scroll just enough to
    // show it below the navigation; focus inside the navigation never scrolls.
    document.addEventListener("focusin", event => {
      const target = event.target;
      if (!(target instanceof Element) || nav.contains(target)) return;
      if (target.closest(".background-panel, .language-menu, .research-paper-popover, .lightbox, .fig-viewer")) return;
      requestAnimationFrame(() => {
        if (!target.matches(":focus-visible")) return;
        const navBottom = nav.getBoundingClientRect().bottom;
        const top = target.getBoundingClientRect().top;
        if (top < navBottom) window.scrollBy({ top: top - navBottom - 18, behavior: "instant" });
      });
    });

    // Card feedback follows a mouse pointer. Only pointer movement schedules
    // work: it updates the light's offset and the tilt; the gradients stay static.
    // A resting pointer lets the card settle flat, so its text is crisp to read.
    const SETTLE_MS = 300;
    let activeCard = null;
    let activeLight = null;
    let cardBounds = null;
    let pointer = null;
    let frame = 0;
    let settleTimer = 0;
    const cards = document.querySelectorAll(".fun-fact, .interest-card");

    function settleCard() {
      activeCard?.classList.remove("is-tilting");
    }

    function resetPointer() {
      cancelAnimationFrame(frame);
      frame = 0;
      clearTimeout(settleTimer);
      if (activeCard) {
        activeCard.classList.remove("is-pointer-active", "is-tilting");
        activeCard.style.removeProperty("--tilt-x");
        activeCard.style.removeProperty("--tilt-y");
      }
      activeCard = null;
      activeLight = null;
    }

    function drawPointer() {
      frame = 0;
      if (!activeCard || !pointer) return;
      const x = Math.max(0, Math.min(1, (pointer.x - cardBounds.left) / cardBounds.width));
      const y = Math.max(0, Math.min(1, (pointer.y - cardBounds.top) / cardBounds.height));
      activeCard.style.setProperty("--tilt-x", `${(0.5 - y) * 7}deg`);
      activeCard.style.setProperty("--tilt-y", `${(x - 0.5) * 9}deg`);
      activeLight.style.setProperty("--light-x", `${x * cardBounds.width}px`);
      activeLight.style.setProperty("--light-y", `${y * cardBounds.height}px`);
      activeCard.classList.add("is-tilting");
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settleCard, SETTLE_MS);
    }

    cards.forEach(card => {
      const light = document.createElement("span");
      light.className = "card-light";
      light.setAttribute("aria-hidden", "true");
      card.append(light);
      card.addEventListener("pointerenter", event => {
        if (event.pointerType !== "mouse" || !finePointer.matches || reducedMotion.matches) return;
        resetPointer();
        activeCard = card;
        activeLight = light;
        cardBounds = card.getBoundingClientRect();
        card.classList.add("is-pointer-active");
        pointer = { x: event.clientX, y: event.clientY };
        frame = requestAnimationFrame(drawPointer);
      });
      card.addEventListener("pointermove", event => {
        if (activeCard !== card) return;
        pointer = { x: event.clientX, y: event.clientY };
        if (!frame) frame = requestAnimationFrame(drawPointer);
      });
      card.addEventListener("pointerleave", () => { if (activeCard === card) resetPointer(); });
    });
    reducedMotion.addEventListener("change", resetPointer);
    finePointer.addEventListener("change", resetPointer);
    window.addEventListener("blur", resetPointer);
    window.addEventListener("scroll", resetPointer, { passive: true });
  });
})();
