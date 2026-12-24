// Tab and Shift+Tab move only between a dialog's controls.
function keepFocusIn(event, controls) {
  const index = controls.indexOf(document.activeElement);
  const last = controls.length - 1;
  if (event.shiftKey ? index > 0 : index > -1 && index < last) return;
  event.preventDefault();
  controls[event.shiftKey ? last : 0].focus();
}

function initNavigation() {
  const sections = Array.from(document.querySelectorAll("main section[id]"));
  const navLinks = Array.from(document.querySelectorAll(".nav-links a"));
  const backToTop = document.getElementById("backToTop");

  function setActiveNav() {
    // Same offset as the anchor jumps below the sticky navigation (collage.js).
    const navOffset = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--p-scroll-pad")) || 118;
    const scrollPosition = window.scrollY + navOffset + 2;
    let activeId = sections[0].id;
    sections.forEach(section => {
      if (section.offsetTop <= scrollPosition) activeId = section.id;
    });
    // In a tall window the last section cannot reach that line, so the end of the page selects it.
    if (Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 1) activeId = sections[sections.length - 1].id;
    navLinks.forEach(link => {
      link.classList.toggle("active", link.getAttribute("href") === "#" + activeId);
    });
    backToTop.classList.toggle("visible", window.scrollY > 500);
  }

  window.addEventListener("scroll", setActiveNav, { passive: true });
  // Sections also move without scrolling, e.g. when the page's compactness changes.
  new ResizeObserver(() => setActiveNav()).observe(document.querySelector("main"));
  setActiveNav();

  backToTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  document.getElementById("year").textContent = new Date().getFullYear();
}

function initZhihuFollowersBadge() {
  const zhihuFollowersBadge = document.getElementById("zhihuFollowersBadge");

  if (zhihuFollowersBadge) {
    fetch(zhihuFollowersBadge.dataset.countSrc)
      .then(response => {
        if (!response.ok) throw new Error(`Zhihu badge request failed: ${response.status}`);
        return response.text();
      })
      .then(svg => {
        const badgeLabel = new DOMParser()
          .parseFromString(svg, "image/svg+xml")
          .documentElement
          .getAttribute("aria-label");
        const followerCount = Number(badgeLabel?.match(/^Zhihu:\s*([\d,]+)\s+Followers$/i)?.[1].replaceAll(",", ""));
        if (!Number.isFinite(followerCount)) throw new Error("Zhihu badge response did not include a follower count");

        const compactCount = new Intl.NumberFormat("en-US", {
          notation: "compact",
          maximumFractionDigits: 1,
        }).format(followerCount);
        const compactBadgeUrl = new URL("https://img.shields.io/static/v1");
        compactBadgeUrl.search = new URLSearchParams({
          label: "Zhihu",
          message: `${compactCount} Followers`,
          labelColor: "d8ecff",
          color: "f4f7fa",
          logo: "zhihu",
          logoColor: "0084ff",
          style: "flat",
        });
        zhihuFollowersBadge.src = compactBadgeUrl;
      })
      .catch(() => {});
  }
}

function initHorizontalScrollHints() {
  const dragThreshold = 4;

  document.querySelectorAll(".hero-profile-scroll").forEach(container => {
    const nav = container.closest(".hero-profile-nav");
    const previousArrow = nav?.querySelector(".arrow-prev");
    const nextArrow = nav?.querySelector(".arrow-next");
    let drag = null;

    function updateScrollHints() {
      const maxScrollLeft = container.scrollWidth - container.clientWidth;
      const atStart = container.scrollLeft <= 2;
      const atEnd = container.scrollLeft >= maxScrollLeft - 2;
      container.classList.toggle("scroll-fade-left", !atStart);
      container.classList.toggle("scroll-fade-right", !atEnd);
      if (previousArrow) previousArrow.hidden = maxScrollLeft <= 2 || atStart;
      if (nextArrow) nextArrow.hidden = maxScrollLeft <= 2 || atEnd;
    }

    function scrollByPage(direction) {
      container.scrollBy({ left: direction * container.clientWidth * 0.7, behavior: "smooth" });
    }

    previousArrow?.addEventListener("click", () => scrollByPage(-1));
    nextArrow?.addEventListener("click", () => scrollByPage(1));

    // Mouse users have no horizontal wheel or swipe, so let them drag the strip.
    container.addEventListener("pointerdown", event => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      drag = { startX: event.clientX, startScrollLeft: container.scrollLeft, moved: false };
    });

    container.addEventListener("pointermove", event => {
      if (!drag) return;
      const deltaX = event.clientX - drag.startX;
      if (!drag.moved && Math.abs(deltaX) < dragThreshold) return;
      if (!drag.moved) {
        drag.moved = true;
        container.classList.add("is-dragging");
        container.setPointerCapture(event.pointerId);
      }
      container.scrollLeft = drag.startScrollLeft - deltaX;
    });

    function endDrag() {
      if (!drag) return;
      const wasDragged = drag.moved;
      drag = null;
      container.classList.remove("is-dragging");
      // Swallow the click that ends a drag so badges do not open their links.
      if (wasDragged) {
        container.addEventListener("click", event => {
          event.preventDefault();
          event.stopPropagation();
        }, { capture: true, once: true });
      }
    }

    container.addEventListener("pointerup", endDrag);
    container.addEventListener("pointercancel", endDrag);
    container.addEventListener("dragstart", event => event.preventDefault());

    // Keyboard focus shows the whole item and its ring, clear of a faded end;
    // the browser leaves an item that is partly in view where it is.
    container.addEventListener("focusin", event => {
      const item = event.target;
      requestAnimationFrame(() => {
        if (!item.matches(":focus-visible")) return;
        const fade = (parseFloat(getComputedStyle(container).getPropertyValue("--scroll-fade-size")) || 0) + 4;
        const box = container.getBoundingClientRect();
        const rect = item.getBoundingClientRect();
        let delta = 0;
        if (rect.left - fade < box.left) delta = rect.left - fade - box.left;
        else if (rect.right + fade > box.right) delta = rect.right + fade - box.right;
        if (delta) container.scrollBy({ left: delta, behavior: "auto" });
      });
    });

    container.addEventListener("scroll", updateScrollHints, { passive: true });
    container.querySelectorAll("img").forEach(image => {
      image.addEventListener("load", updateScrollHints);
    });
    new ResizeObserver(updateScrollHints).observe(container);
    document.fonts?.ready.then(updateScrollHints);
    window.siteLanguage.onChange(updateScrollHints);
    updateScrollHints();
  });
}

function initProfileTooltips() {
  const container = document.querySelector(".hero-profile-scroll");
  if (!container) return;

  const pills = Array.from(container.querySelectorAll(".pill-link"));
  const siteNav = document.querySelector("nav");
  // A tooltip sits this far from its link (.profile-tooltip in site.css).
  const tooltipGap = 9;
  let activePill = null;

  // All layout is read before the two style changes, so a call while the page
  // scrolls forces no extra layout.
  function positionProfileTooltip(pill) {
    const tooltip = pill.querySelector(".profile-tooltip");
    if (!tooltip) return;
    const pillRect = pill.getBoundingClientRect();
    if (pillRect.bottom < 0 || pillRect.top > window.innerHeight) return;

    const containerRect = container.getBoundingClientRect();
    const tooltipRect = tooltip.getBoundingClientRect();
    const currentShift = parseFloat(tooltip.style.getPropertyValue("--tooltip-shift-x")) || 0;
    const navBottom = siteNav ? siteNav.getBoundingClientRect().bottom : 0;
    // A faded end of the strip would fade the tooltip too, so keep clear of it.
    const fade = parseFloat(getComputedStyle(container).getPropertyValue("--scroll-fade-size")) || 0;
    const leftInset = container.classList.contains("scroll-fade-left") ? fade : 4;
    const rightInset = container.classList.contains("scroll-fade-right") ? fade : 4;
    const leftEdge = Math.max(containerRect.left + leftInset, 4);
    const rightEdge = Math.min(containerRect.right - rightInset, window.innerWidth - 4);
    const minShift = leftEdge - (tooltipRect.left - currentShift);
    const maxShift = rightEdge - (tooltipRect.right - currentShift);
    const shift = Math.max(minShift, Math.min(0, maxShift));

    tooltip.style.setProperty("--tooltip-shift-x", `${shift}px`);
    // The sticky navigation would cover the tooltip above the link: show it below.
    tooltip.classList.toggle("is-below", pillRect.top - tooltipRect.height - tooltipGap < navBottom + 4);
  }

  pills.forEach(pill => {
    pill.addEventListener("pointerenter", () => {
      activePill = pill;
      positionProfileTooltip(pill);
    });
    pill.addEventListener("pointerleave", () => {
      if (activePill === pill && !pill.matches(":focus-visible")) activePill = null;
    });
    pill.addEventListener("focus", () => {
      activePill = pill;
      positionProfileTooltip(pill);
    });
    pill.addEventListener("blur", () => {
      if (activePill === pill && !pill.matches(":hover")) activePill = null;
    });
  });

  container.addEventListener("scroll", () => {
    if (activePill) positionProfileTooltip(activePill);
  }, { passive: true });
  window.addEventListener("scroll", () => {
    if (activePill) positionProfileTooltip(activePill);
  }, { passive: true });
  window.addEventListener("resize", () => {
    if (activePill) positionProfileTooltip(activePill);
  });
  window.siteLanguage.onChange(() => {
    if (activePill) positionProfileTooltip(activePill);
  });
}

function initResearchPaperPopover() {
  const researchPaperTriggers = Array.from(document.querySelectorAll(".research-paper-trigger"));
  const researchPaperData = window.researchPaperData || {};
  const resourceIcons = {
    Dataset: "fas fa-database",
    Docs: "fas fa-book",
    GitHub: "fab fa-github",
    PDF: "fas fa-file-pdf",
    Project: "fas fa-globe",
    PyPI: "fab fa-python",
  };
  const publicationHighlightTemplates = new Map(
    Array.from(document.querySelectorAll(".pub-item[data-paper-id]"))
      .map(item => [
        item.dataset.paperId,
        Array.from(item.querySelectorAll(".paper-highlight")),
      ])
      .filter(([, highlights]) => highlights.length),
  );

  if (researchPaperTriggers.length) {
    const popover = document.createElement("aside");
    popover.className = "research-paper-popover";
    popover.id = "researchPaperPopover";
    popover.hidden = true;
    popover.tabIndex = 0;
    popover.setAttribute("role", "dialog");
    popover.setAttribute("aria-labelledby", "researchPaperTitle");
    popover.innerHTML = `
      <button class="research-paper-close" type="button" data-i18n-aria-label="paper.close">
        <i class="fas fa-times" aria-hidden="true"></i>
      </button>
      <div class="research-paper-content">
        <div class="research-paper-venue"></div>
        <h3 id="researchPaperTitle"></h3>
        <div class="paper-highlights research-paper-highlights" data-i18n-aria-label="paper.highlights" hidden></div>
        <p class="research-paper-insight"><strong data-i18n="paper.insight"></strong><span></span></p>
        <div class="research-paper-topics" data-i18n-aria-label="paper.topics"></div>
        <div class="research-paper-resources">
          <strong data-i18n="paper.resources"></strong>
          <div class="research-paper-links"></div>
        </div>
      </div>
    `;
    window.siteLanguage.apply(popover);
    document.body.appendChild(popover);

    const closeButton = popover.querySelector(".research-paper-close");
    const content = popover.querySelector(".research-paper-content");
    const venue = popover.querySelector(".research-paper-venue");
    const title = popover.querySelector("h3");
    const highlights = popover.querySelector(".research-paper-highlights");
    const topics = popover.querySelector(".research-paper-topics");
    const insight = popover.querySelector(".research-paper-insight span");
    const resourceLinks = popover.querySelector(".research-paper-links");
    let activeTrigger = null;
    let closeTimer = null;

    function positionResearchPaperPopover() {
      if (!activeTrigger || popover.hidden) return;

      const triggerRect = activeTrigger.getBoundingClientRect();
      const width = Math.min(360, window.innerWidth - 20);
      popover.style.width = `${width}px`;
      content.style.maxHeight = "";
      // A window too short for the whole popover lets its details scroll inside it.
      const overflow = popover.offsetHeight - (window.innerHeight - 20);
      if (overflow > 0) content.style.maxHeight = `${Math.max(48, content.offsetHeight - overflow)}px`;

      const popoverHeight = popover.offsetHeight;
      const preferredLeft = triggerRect.left + triggerRect.width / 2 - width / 2;
      const left = Math.max(10, Math.min(preferredLeft, window.innerWidth - width - 10));
      const below = triggerRect.bottom + 10;
      const above = triggerRect.top - popoverHeight - 10;
      const showBelow = below + popoverHeight <= window.innerHeight - 10;
      const top = showBelow ? below : Math.max(10, above);
      const arrowLeft = Math.max(14, Math.min(
        triggerRect.left + triggerRect.width / 2 - left,
        width - 14,
      ));

      popover.style.left = `${left}px`;
      popover.style.top = `${top}px`;
      popover.style.setProperty("--research-paper-arrow-left", `${arrowLeft}px`);
      popover.classList.toggle("is-below", showBelow);
      popover.classList.toggle("is-above", !showBelow);
    }

    function renderResourceLinks(links) {
      resourceLinks.replaceChildren();
      links.forEach(link => {
        const anchor = document.createElement("a");
        const icon = document.createElement("i");
        icon.className = resourceIcons[link.label] || "fas fa-file-alt";
        icon.setAttribute("aria-hidden", "true");
        anchor.href = link.url;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
        anchor.append(icon, window.siteLanguage.label(link.label));
        resourceLinks.appendChild(anchor);
      });
    }

    function renderPaperHighlights(paperId) {
      const templates = publicationHighlightTemplates.get(paperId) || [];
      const clones = templates.map(template => {
        const clone = template.cloneNode(true);
        clone.target = "_blank";
        clone.rel = "noopener noreferrer";
        return clone;
      });
      highlights.replaceChildren(...clones);
      highlights.hidden = !clones.length;
    }

    function showResearchPaper(trigger) {
      const paper = researchPaperData[trigger.dataset.paperId];
      const topicInsight = paper?.insights[trigger.dataset.topicId];
      if (!paper || !topicInsight) return;

      clearTimeout(closeTimer);
      activeTrigger?.setAttribute("aria-expanded", "false");
      activeTrigger = trigger;

      venue.textContent = paper.venue;
      title.textContent = paper.title;
      renderPaperHighlights(trigger.dataset.paperId);
      insight.textContent = window.siteLanguage.insight(trigger.dataset.paperId, trigger.dataset.topicId, topicInsight);
      topics.replaceChildren(...paper.topics.map(topic => {
        const tag = document.createElement("span");
        tag.textContent = window.siteLanguage.label(topic);
        return tag;
      }));
      renderResourceLinks(paper.links);

      popover.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      positionResearchPaperPopover();
    }

    function closeResearchPaper() {
      clearTimeout(closeTimer);
      activeTrigger?.setAttribute("aria-expanded", "false");
      activeTrigger = null;
      popover.hidden = true;
    }

    function scheduleResearchPaperClose() {
      clearTimeout(closeTimer);
      closeTimer = setTimeout(closeResearchPaper, 240);
    }

    // A touch pointer leaves when the finger lifts or starts to scroll the details;
    // only a hovering pointer closes the popover by leaving.
    function closeOnLeave(event) {
      if (event.pointerType !== "touch") scheduleResearchPaperClose();
    }

    researchPaperTriggers.forEach(trigger => {
      trigger.setAttribute("aria-controls", popover.id);
      trigger.setAttribute("aria-expanded", "false");
      trigger.setAttribute("aria-haspopup", "dialog");

      trigger.addEventListener("pointerenter", event => {
        if (event.pointerType !== "touch") showResearchPaper(trigger);
      });
      trigger.addEventListener("pointerleave", closeOnLeave);
      // Keyboard focus opens it; a tap opens it on its click. Opened on a tap's focus,
      // the popover could cover the link before the click, which would then land
      // outside the link and close it again.
      trigger.addEventListener("focus", () => {
        if (trigger.matches(":focus-visible")) showResearchPaper(trigger);
      });
      trigger.addEventListener("blur", event => {
        if (!popover.contains(event.relatedTarget)) scheduleResearchPaperClose();
      });
      trigger.addEventListener("click", event => {
        event.stopPropagation();
        showResearchPaper(trigger);
      });
    });

    popover.addEventListener("pointerenter", () => clearTimeout(closeTimer));
    popover.addEventListener("pointerleave", closeOnLeave);
    closeButton.addEventListener("click", closeResearchPaper);
    document.addEventListener("click", event => {
      if (!popover.contains(event.target) && !event.target.closest(".research-paper-trigger")) {
        closeResearchPaper();
      }
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !popover.hidden) {
        const trigger = activeTrigger;
        closeResearchPaper();
        trigger?.focus();
      }
    });
    window.addEventListener("resize", closeResearchPaper);
    window.addEventListener("scroll", closeResearchPaper, { passive: true });
    // An open popover is written again in the new language.
    window.siteLanguage.onChange(() => {
      if (activeTrigger && !popover.hidden) showResearchPaper(activeTrigger);
    });
  }
}

function initPublicationFilter() {
  const pubFilter = document.getElementById("pubFilter");
  const filterButtons = Array.from(document.querySelectorAll(".filter-btn"));
  const pubItems = Array.from(document.querySelectorAll(".pub-item"));
  const pubShowAll = document.getElementById("pubShowAll");
  const maxCollapsedPapers = 10;
  const minDefaultFilterCount = 3;
  const { t } = window.siteLanguage;
  let activePublicationFilter = "all";
  let publicationsExpanded = false;
  let publicationFiltersExpanded = false;
  let filteredCount = 0;
  let filterToggle = null;

  const updatePaperButton = () => { pubShowAll.textContent = t("papers.all", { count: filteredCount }); };

  function getFilteredPublications(filter) {
    if (filter === "all") return pubItems;
    return pubItems.filter(item => item.querySelector(`.tag-${filter}`));
  }

  function applyPublicationFilter() {
    const filteredItems = getFilteredPublications(activePublicationFilter);
    const visibleLimit = publicationsExpanded ? filteredItems.length : maxCollapsedPapers;

    pubItems.forEach(item => item.classList.add("hidden"));
    filteredItems.forEach((item, index) => {
      item.classList.toggle("hidden", index >= visibleLimit);
      if (index < visibleLimit) {
        const figure = item.querySelector(".pub-thumb img");
        if (figure) {
          figure.fetchPriority = "low";
          figure.loading = "eager";
        }
      }
    });

    const shouldCollapse = filteredItems.length > maxCollapsedPapers && !publicationsExpanded;
    pubShowAll.classList.toggle("visible", shouldCollapse);
    filteredCount = filteredItems.length;
    updatePaperButton();
  }

  filterButtons.forEach(button => {
    const filter = button.dataset.filter;
    const count = getFilteredPublications(filter).length;
    button.dataset.count = String(count);
    button.insertAdjacentHTML("beforeend", ` <span class="filter-count">(${count})</span>`);
    button.addEventListener("click", () => {
      filterButtons.forEach(item => item.classList.remove("active"));
      button.classList.add("active");
      activePublicationFilter = filter;
      publicationsExpanded = false;
      applyPublicationFilter();
    });
  });

  const lowFrequencyFilterButtons = filterButtons.filter(button => {
    return button.dataset.filter !== "all" && Number(button.dataset.count) < minDefaultFilterCount;
  });

  function setPublicationFiltersExpanded(isExpanded) {
    publicationFiltersExpanded = isExpanded;
    if (!publicationFiltersExpanded) {
      const activeFilterButton = filterButtons.find(button => button.classList.contains("active"));
      if (activeFilterButton && lowFrequencyFilterButtons.includes(activeFilterButton)) {
        filterButtons.forEach(button => button.classList.remove("active"));
        filterButtons[0].classList.add("active");
        activePublicationFilter = "all";
        publicationsExpanded = false;
        applyPublicationFilter();
      }
    }
    lowFrequencyFilterButtons.forEach(button => {
      button.classList.toggle("filter-hidden", !publicationFiltersExpanded);
    });
  }

  const filterToggleText = () => (publicationFiltersExpanded
    ? t("tags.fewer")
    : t("tags.more", { count: lowFrequencyFilterButtons.length }));

  if (lowFrequencyFilterButtons.length > 0) {
    filterToggle = document.createElement("button");
    filterToggle.className = "filter-btn";
    filterToggle.type = "button";
    filterToggle.setAttribute("aria-expanded", "false");
    filterToggle.textContent = filterToggleText();
    filterToggle.addEventListener("click", () => {
      setPublicationFiltersExpanded(!publicationFiltersExpanded);
      filterToggle.setAttribute("aria-expanded", String(publicationFiltersExpanded));
      filterToggle.textContent = filterToggleText();
    });
    pubFilter.appendChild(filterToggle);
    setPublicationFiltersExpanded(false);
  }

  window.siteLanguage.onChange(() => {
    updatePaperButton();
    if (filterToggle) filterToggle.textContent = filterToggleText();
  });

  pubShowAll.addEventListener("click", () => {
    publicationsExpanded = true;
    applyPublicationFilter();
  });
  applyPublicationFilter();
  document.documentElement.classList.add("js-ready");
}


function initGallery() {
  const galleryGrid = document.getElementById("galleryGrid");
  const galleryActions = document.getElementById("galleryActions");
  const galleryShowMore = document.getElementById("galleryShowMore");
  const galleryShowAll = document.getElementById("galleryShowAll");
  const galleryShowAllLocations = document.getElementById("galleryShowAllLocations");
  const galleryViewButtons = Array.from(document.querySelectorAll("[data-gallery-view]"));
  const lightbox = document.getElementById("lightbox");
  const lightboxPhoto = document.getElementById("lightboxPhoto");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxTitle = lightbox.querySelector(".lightbox-title");
  const lightboxCount = lightbox.querySelector(".lightbox-count");
  const lightboxClose = document.getElementById("lightboxClose");
  const lightboxPrev = document.getElementById("lightboxPrev");
  const lightboxNext = document.getElementById("lightboxNext");
  const { t } = window.siteLanguage;
  const galleryBatchSize = 10;
  const mobileGalleryQuery = window.matchMedia("(max-width: 640px)");
  function initialGalleryItemCount() {
    return mobileGalleryQuery.matches ? 10 : 20;
  }
  let visibleGalleryCount = Math.min(initialGalleryItemCount(), galleryPhotos.length);
  let visibleLocationCount = initialGalleryItemCount();
  let renderedGalleryCount = 0;
  let activeLightboxIndexes = [];
  let currentPhotoPosition = 0;
  let lightboxTouchStart = null;
  // A browser may still send a click for a short swipe: a click soon after a
  // swipe, before any new touch, is ignored.
  let lightboxSwipedAt = -Infinity;
  let lightboxFeedbackTimer = null;
  let lightboxRequest = 0;
  let lightboxDimensions = null;
  // What opened the viewer gets the focus back when it closes.
  let lightboxOpener = null;
  let galleryView = "location";
  let locationTotal = 0;
  const displayPhotos = typeof galleryDisplay === "object" ? galleryDisplay : {};
  const photoCache = new Map();
  // Viewer motion: the overlay fades and the photo settles in when it opens; a
  // switch slides the old photo out and the new one in from the side it comes
  // from. Only opacity and transform animate, and the larger copy of the same
  // photo replaces the preview without animating again. Reduced motion keeps
  // the fades only.
  const reducedViewerMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const viewerTiming = { open: 180, close: 140, swap: 170 };
  const viewerEase = "cubic-bezier(0.2, 0.8, 0.2, 1)";
  let viewerFade = null;
  let photoMotion = null;
  let outgoing = null;
  let lightboxClosing = false;

  function preparePhoto(photo, priority = "low") {
    let cached = photoCache.get(photo.src);
    if (cached) {
      photoCache.delete(photo.src);
      photoCache.set(photo.src, cached);
      cached.image.fetchPriority = priority;
      return cached;
    }
    const image = new Image();
    image.decoding = "async";
    image.fetchPriority = priority;
    image.src = displayPhotos[photo.src]?.large || photo.src;
    cached = { image, ready: false };
    const small = displayPhotos[photo.src]?.small;
    if (small) {
      cached.preview = new Image();
      cached.preview.decoding = "async";
      cached.preview.fetchPriority = "low";
      cached.preview.src = small;
      cached.previewPromise = cached.preview.decode().then(() => cached.preview).catch(() => null);
    }
    cached.promise = image.decode()
      .catch(() => {
        // Keep the viewer usable if generated assets have not been uploaded yet.
        if (photoCache.get(photo.src) !== cached) return null;
        image.src = photo.src;
        return image.decode();
      })
      .then(() => {
        cached.ready = image.complete && image.naturalWidth > 0;
        return cached.ready ? image : null;
      })
      .catch(() => null);
    photoCache.set(photo.src, cached);
    // Keep at most the current image and its two neighbours decoded.
    while (photoCache.size > 3) {
      const oldest = photoCache.keys().next().value;
      const discarded = photoCache.get(oldest);
      photoCache.delete(oldest);
      if (!discarded.ready) discarded.image.removeAttribute("src");
      if (discarded.preview && !discarded.preview.complete) discarded.preview.removeAttribute("src");
    }
    return cached;
  }

  // Focus coming back from the viewer loads nothing.
  function warmPhotoOnFocus(item, photo) {
    item.addEventListener("focus", () => {
      if (item.matches(":focus-visible") && !lightbox.classList.contains("active")) preparePhoto(photo);
    });
  }

  function clearLightboxNavHint() {
    lightbox.classList.remove("hint-prev", "hint-next", "hint-close");
  }

  function updateLightboxNavHint(event) {
    // Over a control, its own hover shows what a click does.
    if (event.target.closest(".viewer-button, .lightbox-bar")) {
      clearLightboxNavHint();
      return;
    }
    const imageBounds = lightboxImg.getBoundingClientRect();
    if (event.clientY < imageBounds.top || event.clientY > imageBounds.bottom) {
      lightbox.classList.remove("hint-prev", "hint-next");
      lightbox.classList.add("hint-close");
      return;
    }
    const showPrevious = event.clientX < window.innerWidth / 2;
    lightbox.classList.remove("hint-close");
    lightbox.classList.toggle("hint-prev", showPrevious);
    lightbox.classList.toggle("hint-next", !showPrevious);
  }

  function showLightboxNavFeedback(direction) {
    clearTimeout(lightboxFeedbackTimer);
    lightbox.classList.remove("flash-prev", "flash-next");
    lightbox.classList.add(direction < 0 ? "flash-prev" : "flash-next");
    lightboxFeedbackTimer = setTimeout(() => {
      lightbox.classList.remove("flash-prev", "flash-next");
    }, 180);
  }

  function moveLightboxByArrow(direction, button) {
    button.classList.remove("arrow-flash");
    button.offsetWidth;
    button.classList.add("arrow-flash");
    window.setTimeout(() => button.classList.remove("arrow-flash"), 180);
    moveLightbox(direction);
  }

  function fadeViewer(visible) {
    // Start from the current opacity, so a reopen while closing turns around.
    const from = viewerFade ? Number(getComputedStyle(lightbox).opacity) : visible ? 0 : 1;
    if (viewerFade) viewerFade.cancel();
    viewerFade = lightbox.animate({ opacity: [from, visible ? 1 : 0] }, {
      duration: visible ? viewerTiming.open : viewerTiming.close,
      easing: visible ? viewerEase : "ease-in",
      fill: visible ? "none" : "forwards",
    });
    return viewerFade;
  }

  function stopPhotoMotion() {
    if (photoMotion) photoMotion.cancel();
    photoMotion = null;
    if (outgoing) {
      outgoing.motion.cancel();
      outgoing.copy.remove();
      outgoing = null;
    }
  }

  // The photo on screen leaves as a copy of itself with its signature (same
  // decoded image, no new request), from wherever an earlier switch left it.
  function slideOutCurrentPhoto(direction) {
    const style = getComputedStyle(lightboxPhoto);
    const from = { opacity: Number(style.opacity), transform: style.transform === "none" ? "none" : style.transform };
    const copy = lightboxPhoto.cloneNode(true);
    const image = copy.querySelector("img");
    copy.removeAttribute("id");
    image.removeAttribute("id");
    image.alt = "";
    image.decoding = "sync";
    copy.setAttribute("aria-hidden", "true");
    copy.style.left = `${lightboxPhoto.offsetLeft}px`;
    copy.style.top = `${lightboxPhoto.offsetTop}px`;
    copy.classList.add("lightbox-outgoing");
    stopPhotoMotion();
    lightbox.append(copy);
    const keyframes = { opacity: [from.opacity, 0] };
    if (!reducedViewerMotion.matches) keyframes.transform = [from.transform, `translate3d(${-direction * 28}px, 0, 0)`];
    const motion = copy.animate(keyframes, { duration: viewerTiming.swap, easing: "ease-out", fill: "forwards" });
    outgoing = { copy, motion };
    motion.finished.then(() => {
      if (outgoing?.copy !== copy) return;
      copy.remove();
      outgoing = null;
    }, () => {});
  }

  function bringInPhoto(direction) {
    if (photoMotion) photoMotion.cancel();
    const keyframes = { opacity: [0, 1] };
    if (!reducedViewerMotion.matches) keyframes.transform = [direction ? `translate3d(${direction * 28}px, 0, 0)` : "scale(0.965)", "none"];
    photoMotion = lightboxPhoto.animate(keyframes, { duration: direction ? viewerTiming.swap : viewerTiming.open, easing: viewerEase });
  }

  // The ZL signature (photo-signature.js) of the photo in the viewer, centred 2%
  // above the bottom of the picture, inside a white border: at most 7.5% of its
  // width, and 3.5% of its short side tall.
  function signPhoto(photo) {
    lightboxPhoto.querySelector(".photo-signature")?.remove();
    if (typeof photoSignature !== "object") return;
    const { width, height, path, caps, capsWidth, dark, content } = photoSignature;
    const name = photo.src.slice(photo.src.lastIndexOf("/") + 1);
    const [left, top, right, bottom] = content[name] || [0, 0, 1, 1];
    const pictureWidth = (right - left) * lightboxDimensions.width;
    const pictureHeight = (bottom - top) * lightboxDimensions.height;
    const size = Math.min(0.075 * pictureWidth, 0.035 * Math.min(pictureWidth, pictureHeight) * width / height);
    const mark = document.createElement("div");
    mark.className = "photo-signature";
    mark.classList.toggle("is-dark", dark.includes(name));
    mark.setAttribute("aria-hidden", "true");
    mark.style.left = `${(left + right) / 2 * 100}%`;
    mark.style.bottom = `${(1 - bottom + 0.02 * (bottom - top)) * 100}%`;
    mark.style.width = `${size / lightboxDimensions.width * 100}%`;
    mark.innerHTML = `<svg viewBox="0 0 ${width} ${height}"><path d="${path}"/><path d="${caps}" fill="none" stroke="currentColor" stroke-width="${capsWidth}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    lightboxPhoto.append(mark);
  }

  function openLightbox(position, indexes, direction = 0) {
    const opening = !lightbox.classList.contains("active") || lightboxClosing;
    activeLightboxIndexes = indexes;
    currentPhotoPosition = position;
    const request = ++lightboxRequest;
    const photo = galleryPhotos[activeLightboxIndexes[currentPhotoPosition]];
    const display = displayPhotos[photo.src];
    const full = preparePhoto(photo, "high");
    let fullShown = false;
    let entered = false;
    if (opening) {
      if (lightboxClosing) {
        // Reopened while closing: the photo shown there is not the one asked for.
        lightboxClosing = false;
        lightbox.classList.remove("is-closing");
        stopPhotoMotion();
        lightboxImg.removeAttribute("src");
      }
      lightbox.classList.add("active");
      document.body.style.overflow = "hidden";
      fadeViewer(true);
      if (!lightbox.contains(document.activeElement)) lightboxOpener = document.activeElement;
      // A keyboard opening shows the ring on close, as on the card it came from.
      lightboxClose.focus({ preventScroll: true, focusVisible: Boolean(lightboxOpener?.matches(":focus-visible")) });
    }

    function show(image, isFull) {
      if (!image || request !== lightboxRequest || (fullShown && !isFull)) return;
      fullShown = isFull;
      // The first image of this photo animates; the larger copy just replaces it.
      const first = !entered;
      entered = true;
      if (first && !opening && direction && lightboxImg.getAttribute("src")) slideOutCurrentPhoto(direction);
      lightboxDimensions = display || { width: image.naturalWidth, height: image.naturalHeight };
      lightboxImg.src = image.src;
      lightboxImg.alt = photo.caption;
      lightboxTitle.textContent = photo.caption;
      lightboxCount.textContent = `${position + 1} / ${indexes.length}`;
      if (first) signPhoto(photo);
      fitLightboxPhoto();
      if (first) bringInPhoto(opening ? 0 : direction);
    }

    if (full.ready) {
      show(full.image, true);
    } else if (full.previewPromise) {
      // The clicked cover already holds this small, full-frame image in cache.
      full.previewPromise.then(image => show(image, false));
    }
    full.promise.then(image => {
      show(image, true);
      if (request !== lightboxRequest || !image) return;
      for (const offset of [1, -1]) {
        const neighbour = (position + offset + indexes.length) % indexes.length;
        preparePhoto(galleryPhotos[indexes[neighbour]]);
      }
    });
  }

  function closeLightbox() {
    if (!lightbox.classList.contains("active") || lightboxClosing) return;
    lightboxRequest++;
    lightboxClosing = true;
    lightbox.classList.add("is-closing");
    // The focus goes back where the viewer was opened, without scrolling.
    const opener = lightboxOpener;
    lightboxOpener = null;
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    else if (lightbox.contains(document.activeElement)) document.activeElement.blur();
    clearLightboxNavHint();
    lightbox.classList.remove("flash-prev", "flash-next");
    stopPhotoMotion();
    if (!reducedViewerMotion.matches && lightboxImg.getAttribute("src")) {
      photoMotion = lightboxPhoto.animate({ transform: ["none", "scale(0.97)"] }, { duration: viewerTiming.close, easing: "ease-in", fill: "forwards" });
    }
    fadeViewer(false).finished.then(() => {
      if (lightboxClosing) finishClosingLightbox();
    }, () => {});
  }

  function finishClosingLightbox() {
    lightboxClosing = false;
    lightbox.classList.remove("active", "is-closing");
    if (viewerFade) viewerFade.cancel();
    viewerFade = null;
    stopPhotoMotion();
    lightboxImg.removeAttribute("src");
    lightboxDimensions = null;
    for (const cached of photoCache.values()) {
      if (!cached.ready) cached.image.removeAttribute("src");
      if (cached.preview && !cached.preview.complete) cached.preview.removeAttribute("src");
    }
    photoCache.clear();
    document.body.style.overflow = "";
  }

  function moveLightbox(direction) {
    if (lightboxClosing) return;
    currentPhotoPosition = (currentPhotoPosition + direction + activeLightboxIndexes.length) % activeLightboxIndexes.length;
    openLightbox(currentPhotoPosition, activeLightboxIndexes, direction);
  }

  function handleLightboxClick(event) {
    if (event.target.closest(".viewer-button, .lightbox-bar")) return;
    if (event.timeStamp - lightboxSwipedAt < 350) return;
    const imageBounds = lightboxImg.getBoundingClientRect();
    if (event.clientY < imageBounds.top || event.clientY > imageBounds.bottom) {
      closeLightbox();
      return;
    }
    const direction = event.clientX < window.innerWidth / 2 ? -1 : 1;
    showLightboxNavFeedback(direction);
    moveLightbox(direction);
  }

  // A swipe can start anywhere on the viewer but its controls. A new touch is a
  // new gesture: a click after it is the visitor's, not one left by the swipe.
  function startLightboxSwipe(event) {
    lightboxTouchStart = null;
    lightboxSwipedAt = -Infinity;
    if (event.touches.length !== 1 || event.target.closest(".viewer-button, .lightbox-bar")) return;
    const touch = event.touches[0];
    lightboxTouchStart = { x: touch.clientX, y: touch.clientY };
  }

  function finishLightboxSwipe(event) {
    if (!lightboxTouchStart || event.changedTouches.length !== 1) return;
    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - lightboxTouchStart.x;
    const deltaY = touch.clientY - lightboxTouchStart.y;
    lightboxTouchStart = null;
    if (Math.abs(deltaX) < 45 || Math.abs(deltaX) < Math.abs(deltaY) * 1.4) return;
    event.preventDefault();
    lightboxSwipedAt = event.timeStamp;
    const direction = deltaX < 0 ? 1 : -1;
    showLightboxNavFeedback(direction);
    moveLightbox(direction);
  }

  // The photo fills the box inside the viewer's padding (site.css), at most at
  // its own size; the cached preview and the larger copy get the same size.
  function fitLightboxPhoto() {
    if (!lightboxDimensions) return;
    const style = getComputedStyle(lightbox);
    const maxWidth = lightbox.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const maxHeight = lightbox.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const { width, height } = lightboxDimensions;
    const scale = Math.min(1, maxWidth / width, maxHeight / height);
    lightboxPhoto.style.width = `${Math.round(width * scale)}px`;
    lightboxPhoto.style.height = `${Math.round(height * scale)}px`;
  }

  window.addEventListener("resize", () => {
    if (lightbox.classList.contains("active")) fitLightboxPhoto();
  });

  function thumbnailSrc(src) {
    return displayPhotos[src]?.small
      || src.replace("images/gallery/processed/", "images/gallery/thumbs/").replace(/\.[^.]+$/, ".jpg");
  }

  function setGalleryActions(locationView, hasMore) {
    galleryActions.classList.toggle("visible", hasMore);
    galleryShowMore.hidden = locationView;
    galleryShowAll.hidden = locationView;
    galleryShowAllLocations.hidden = !locationView;
  }

  function updateGalleryButton() {
    const remainingImages = galleryPhotos.length - visibleGalleryCount;
    setGalleryActions(false, remainingImages > 0);
    galleryShowMore.textContent = t("gallery.more", { count: galleryBatchSize, remaining: remainingImages });
    galleryShowAll.textContent = t("gallery.all", { count: galleryPhotos.length });
  }

  function updateLocationButton(totalLocations) {
    locationTotal = totalLocations;
    const hasHiddenLocations = visibleLocationCount < totalLocations;
    setGalleryActions(true, hasHiddenLocations);
    galleryShowAllLocations.textContent = t("gallery.locations", { count: totalLocations });
  }

  const imagesText = count => (count === 1 ? t("gallery.image") : t("gallery.images", { count }));
  // A location card's photo count and years, from what the card keeps.
  const cityMeta = span => `${imagesText(Number(span.dataset.count))} \u00b7 ${span.dataset.years}`;

  function visibleTimeIndexes() {
    return galleryPhotos.slice(0, visibleGalleryCount).map((_, index) => index);
  }

  function appendGalleryItems() {
    galleryPhotos.slice(renderedGalleryCount, visibleGalleryCount).forEach((photo, offset) => {
      const index = renderedGalleryCount + offset;
      const item = document.createElement("button");
      item.className = "gallery-item";
      item.type = "button";
      const loading = index < initialGalleryItemCount() ? "eager" : "lazy";
      item.innerHTML = `<img src="${thumbnailSrc(photo.src)}" alt="${photo.caption}" width="260" height="260" loading="${loading}" decoding="async" fetchpriority="low"><span class="gallery-caption">${photo.caption}</span>`;
      item.addEventListener("click", () => openLightbox(index, visibleTimeIndexes()));
      warmPhotoOnFocus(item, photo);
      galleryGrid.appendChild(item);
    });
    renderedGalleryCount = visibleGalleryCount;
    updateGalleryButton();
  }

  function locationNameFromCaption(caption) {
    const location = caption.replace(/,\s*\d{4}$/, "");
    const place = location.split(",")[0].trim();
    const aliases = {
      "Badlands National Park": "Badlands NP",
      Champaign: "Champaign",
      "Grand Teton National Park": "Grand Teton NP",
      "Half Moon Bay": "Bay Area",
      "Mission Peak": "Bay Area",
      Roppongi: "Tokyo",
      "Russian Ridge": "Bay Area",
      "San Jose": "Bay Area",
      "Santa Clara": "Bay Area",
      Shibuya: "Tokyo",
      Shinjuku: "Tokyo",
      "Yellowstone National Park": "Yellowstone NP"
    };
    return aliases[place] || place;
  }

  function yearFromCaption(caption) {
    const match = caption.match(/(\d{4})$/);
    return match ? Number(match[1]) : null;
  }

  function regionFromCaption(caption) {
    const parts = caption.replace(/,\s*\d{4}$/, "").split(",").map(part => part.trim());
    if (parts.length < 2) return "";
    const regionNames = {
      CA: "California",
      IL: "Illinois",
      SD: "South Dakota",
      WA: "Washington",
      WY: "Wyoming"
    };
    return regionNames[parts[1]] || parts[1];
  }

  const preferredLocationCovers = {
    Aomori: "images/gallery/processed/202601 Aomori.JPG",
    "Badlands NP": "images/gallery/processed/202605 Badlands NP (2).JPG",
    "Bay Area": "images/gallery/processed/202506 Mission Peak.jpg",
    Budapest: "images/gallery/processed/202508 Budapest (3).JPG",
    Changchun: "images/gallery/processed/202011 Changchun (3).JPG",
    Chengdu: "images/gallery/processed/202106 Chengdu (2).JPG",
    Chongqing: "images/gallery/processed/202106 Chongqing.JPG",
    "Grand Teton NP": "images/gallery/processed/202605 Grand Teton (2).JPG",
    Istanbul: "images/gallery/processed/202312 Istanbul.jpg",
    Kyoto: "images/gallery/processed/202412 Kyoto.JPG",
    "Lake Tahoe": "images/gallery/processed/202407 Lake Tahoe.jpg",
    "Los Angeles": "images/gallery/processed/202308 Los Angeles (2).jpg",
    Monterey: "images/gallery/processed/202406 Monterey.jpg",
    Prague: "images/gallery/processed/202407 Prague (2).JPG",
    "Rio de Janeiro": "images/gallery/processed/202604 Rio de Janeiro.jpg",
    "San Diego": "images/gallery/processed/202512 San Diego (2).JPG",
    "San Francisco": "images/gallery/processed/202507 San Francisco (3).JPG",
    Seattle: "images/gallery/processed/202306 Seattle.jpg",
    Shenzhen: "images/gallery/processed/202205 Shenzhen (2).jpg",
    Yokohama: "images/gallery/processed/202601 Yokohama (2).jpg",
    "Yellowstone NP": "images/gallery/processed/202605 Yellowstone (2).JPG"
  };

  function photoDateKey(photo) {
    const match = photo.src.match(/\/(\d{6})\s/);
    return match ? Number(match[1]) : 0;
  }

  function galleryLocationGroups() {
    const groups = new Map();
    galleryPhotos.forEach((photo, index) => {
      const location = locationNameFromCaption(photo.caption);
      if (!groups.has(location)) groups.set(location, { location, indexes: [], years: [], regions: [], dateKeys: [], order: groups.size });
      const group = groups.get(location);
      group.indexes.push(index);
      const year = yearFromCaption(photo.caption);
      if (year && !group.years.includes(year)) group.years.push(year);
      const region = regionFromCaption(photo.caption);
      if (region && !group.regions.includes(region)) group.regions.push(region);
      const dateKey = photoDateKey(photo);
      if (dateKey) group.dateKeys.push(dateKey);
    });
    return Array.from(groups.values()).sort((a, b) => {
      const latestA = a.dateKeys.length ? Math.max(...a.dateKeys) : 0;
      const latestB = b.dateKeys.length ? Math.max(...b.dateKeys) : 0;
      return latestB - latestA || a.order - b.order;
    }).map(group => {
      const preferredSrc = preferredLocationCovers[group.location];
      if (!preferredSrc) return group;
      const preferredIndex = group.indexes.findIndex(index => galleryPhotos[index].src === preferredSrc);
      if (preferredIndex <= 0) return group;
      group.indexes.unshift(group.indexes.splice(preferredIndex, 1)[0]);
      return group;
    });
  }

  function locationLightboxIndexes(locationGroups) {
    return locationGroups.flatMap(group => group.indexes);
  }

  function formatYearRange(years) {
    const sortedYears = years.slice().sort((a, b) => a - b);
    if (sortedYears.length === 1) return String(sortedYears[0]);
    return `${sortedYears[0]} - ${sortedYears[sortedYears.length - 1]}`;
  }

  // Overlay strength under each cover's label, precomputed from the photo's
  // brightness with the background texture (scripts/build-background.py).
  const coverOverlays = (typeof collageBackground === "object" && collageBackground.overlays) || {};

  function tuneLocationOverlay(item, src) {
    const opacity = coverOverlays[src];
    item.style.setProperty("--city-overlay-opacity", String(typeof opacity === "number" ? opacity : 0.34));
  }

  function renderLocationGallery() {
    galleryGrid.innerHTML = "";
    const locationGroups = galleryLocationGroups();
    const visibleLocationGroups = locationGroups.slice(0, visibleLocationCount);
    const lightboxIndexes = locationLightboxIndexes(visibleLocationGroups);
    visibleLocationGroups.forEach(group => {
      const item = document.createElement("button");
      item.className = "gallery-item gallery-city-card";
      item.type = "button";
      const coverPhoto = galleryPhotos[group.indexes[0]];
      const regionText = group.regions.length > 0 ? `<span class="gallery-city-region">${group.regions.join(" / ")}</span>` : "";
      item.innerHTML = `<img src="${thumbnailSrc(coverPhoto.src)}" alt="${group.location}" width="260" height="260" loading="eager" decoding="async" fetchpriority="low"><span class="gallery-city-label"><span class="gallery-city-title">${group.location}</span>${regionText}</span><span class="gallery-city-meta"><span data-count="${group.indexes.length}" data-years="${formatYearRange(group.years)}"></span></span>`;
      const meta = item.querySelector("[data-count]");
      meta.textContent = cityMeta(meta);
      item.addEventListener("click", () => openLightbox(lightboxIndexes.indexOf(group.indexes[0]), lightboxIndexes));
      warmPhotoOnFocus(item, coverPhoto);
      galleryGrid.appendChild(item);
      tuneLocationOverlay(item, coverPhoto.src);
    });
    updateLocationButton(locationGroups.length);
  }

  function renderTimeGallery() {
    galleryGrid.innerHTML = "";
    renderedGalleryCount = 0;
    appendGalleryItems();
  }

  function setGalleryView(view) {
    galleryView = view;
    galleryViewButtons.forEach(button => {
      button.classList.toggle("active", button.dataset.galleryView === view);
    });
    if (view === "location") {
      visibleLocationCount = initialGalleryItemCount();
      renderLocationGallery();
    } else {
      renderTimeGallery();
    }
  }

  galleryShowMore.addEventListener("click", () => {
    visibleGalleryCount = Math.min(visibleGalleryCount + galleryBatchSize, galleryPhotos.length);
    appendGalleryItems();
  });
  galleryShowAll.addEventListener("click", () => {
    visibleGalleryCount = galleryPhotos.length;
    appendGalleryItems();
  });
  galleryShowAllLocations.addEventListener("click", () => {
    visibleLocationCount = galleryLocationGroups().length;
    renderLocationGallery();
  });
  galleryViewButtons.forEach(button => {
    button.addEventListener("click", () => setGalleryView(button.dataset.galleryView));
  });
  setGalleryView("location");

  // Labels change in place; no card or photo is rebuilt.
  window.siteLanguage.onChange(() => {
    if (galleryView === "location") updateLocationButton(locationTotal);
    else updateGalleryButton();
    galleryGrid.querySelectorAll(".gallery-city-meta [data-count]").forEach(span => { span.textContent = cityMeta(span); });
  });

  lightboxClose.addEventListener("click", closeLightbox);
  lightboxPrev.addEventListener("click", () => moveLightboxByArrow(-1, lightboxPrev));
  lightboxNext.addEventListener("click", () => moveLightboxByArrow(1, lightboxNext));
  lightbox.addEventListener("click", handleLightboxClick);
  lightbox.addEventListener("mousemove", updateLightboxNavHint);
  lightbox.addEventListener("mouseleave", clearLightboxNavHint);
  lightbox.addEventListener("touchstart", startLightboxSwipe, { passive: true });
  lightbox.addEventListener("touchend", finishLightboxSwipe, { passive: false });
  document.addEventListener("keydown", event => {
    if (!lightbox.classList.contains("active") || lightboxClosing) return;
    if (event.key === "Escape") closeLightbox();
    if (event.key === "ArrowLeft") moveLightbox(-1);
    if (event.key === "ArrowRight") moveLightbox(1);
    if (event.key === "Tab") keepFocusIn(event, [lightboxClose, lightboxPrev, lightboxNext]);
  });
}

function initPublicationFigures() {
  const thumbs = Array.from(document.querySelectorAll(".pub-thumb"));
  if (!thumbs.length) return;

  const viewer = document.createElement("div");
  viewer.className = "fig-viewer";
  viewer.id = "figViewer";
  viewer.hidden = true;
  viewer.setAttribute("role", "dialog");
  viewer.setAttribute("aria-modal", "true");
  viewer.dataset.i18nAriaLabel = "figure.label";
  viewer.innerHTML = `
    <button class="viewer-button viewer-glass fig-viewer-close" type="button" data-i18n-aria-label="figure.close">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>
    </button>
    <figure class="fig-viewer-frame">
      <img alt="">
      <figcaption><a class="fig-viewer-link" href=""></a></figcaption>
    </figure>
  `;
  window.siteLanguage.apply(viewer);
  document.body.appendChild(viewer);

  const viewerClose = viewer.querySelector(".fig-viewer-close");
  const viewerImage = viewer.querySelector("img");
  const viewerLink = viewer.querySelector(".fig-viewer-link");
  let lastTrigger = null;

  function openViewer(thumb) {
    const image = thumb.querySelector("img");
    const title = thumb.parentElement.querySelector(".pub-title");
    lastTrigger = thumb;
    viewerImage.src = image.src;
    viewerImage.alt = image.alt;
    viewerLink.href = thumb.href;
    viewerLink.textContent = title ? title.textContent : window.siteLanguage.t("figure.paper");
    viewer.hidden = false;
    document.body.style.overflow = "hidden";
    viewerClose.focus({ preventScroll: true });
  }

  function closeViewer() {
    if (viewer.hidden) return;
    viewer.hidden = true;
    viewerImage.src = "";
    document.body.style.overflow = "";
    if (lastTrigger) lastTrigger.focus({ preventScroll: true });
  }

  thumbs.forEach(thumb => {
    thumb.addEventListener("click", event => {
      // Let modified clicks fall through so the paper can still open in a new tab.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      openViewer(thumb);
    });
  });

  viewer.addEventListener("click", event => {
    if (event.target.closest(".fig-viewer-link")) return;
    closeViewer();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeViewer();
    if (event.key === "Tab" && !viewer.hidden) keepFocusIn(event, [viewerClose, viewerLink]);
  });
  // An open figure takes its thumbnail's description in the new language.
  window.siteLanguage.onChange(() => {
    if (!viewer.hidden && lastTrigger) viewerImage.alt = lastTrigger.querySelector("img").alt;
  });
}

function loadVisitorMap() {
  const mount = document.getElementById("visitorMapMount");
  if (!mount) return;

  const fallback = mount.querySelector(".visitor-map-fallback");
  const script = document.createElement("script");
  script.type = "text/javascript";
  script.id = "mapmyvisitors";
  script.async = true;
  script.src = "https://mapmyvisitors.com/map.js?cl=4c778e&w=a&t=tt&d=JaY55H1cvUyEKvmJh_8DQoXBW_Owoc6JErSgoPA1uhg&co=fcfeff&ct=808080&cmo=3acc3a&cmn=ff5353";

  let unavailable = false;
  function showFallback() {
    if (!fallback) return;
    unavailable = true;
    fallback.textContent = window.siteLanguage.t("map.unavailable");
    fallback.style.display = "";
  }
  window.siteLanguage.onChange(() => {
    if (unavailable) fallback.textContent = window.siteLanguage.t("map.unavailable");
  });

  const observer = new MutationObserver(() => {
    if (!mount.querySelector("#mapmyvisitors-widget")) return;
    if (fallback) fallback.style.display = "none";
    observer.disconnect();
  });
  observer.observe(mount, { childList: true, subtree: true });

  script.addEventListener("error", () => {
    observer.disconnect();
    showFallback();
  });
  mount.appendChild(script);

  window.setTimeout(() => {
    observer.disconnect();
    if (!mount.querySelector("#mapmyvisitors-widget")) showFallback();
  }, 8000);
}

initNavigation();
initZhihuFollowersBadge();
initHorizontalScrollHints();
initProfileTooltips();
initResearchPaperPopover();
initPublicationFilter();
initPublicationFigures();
initGallery();
loadVisitorMap();
