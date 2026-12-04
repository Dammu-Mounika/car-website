/* ==========================================================================
   NOCTIS — Scrollytelling, Canvas Sequencer, Cursor & Interactions
   Plain vanilla JS, no external libraries.
   ========================================================================== */

(function () {
  "use strict";

  const CFG = window.NOCTIS_CONFIG;
  if (!CFG) return;

  const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FINE_POINTER = window.matchMedia("(pointer: fine)").matches;
  const IS_MOBILE_QUERY = window.matchMedia(`(max-width: ${CFG.mobileBreakpoint - 1}px)`);

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const pad3 = (n) => String(Math.round(n)).padStart(3, "0");
  const pad4 = (n) => String(n).padStart(4, "0");

  function frameUrl(dir, index) {
    return `${dir}/frame_${pad4(index + 1)}.webp`;
  }

  /* ------------------------------------------------------------------------
     1. Section heights & CSS configuration sync
     ------------------------------------------------------------------------ */
  const heroSection = document.getElementById("hero");
  const dismantleSection = document.getElementById("dismantle");

  if (!REDUCED_MOTION) {
    if (heroSection) heroSection.style.height = CFG.sections.heroHeight;
    if (dismantleSection) dismantleSection.style.height = CFG.sections.dismantleHeight;
  }

  /* ------------------------------------------------------------------------
     2. Film-Grain Overlay (small offscreen noise tile shifted ~8 times/sec)
     ------------------------------------------------------------------------ */
  const grainCanvas = document.getElementById("grain-canvas");
  let grainCtx = null;
  let grainTile = null;
  let grainOffsetX = 0;
  let grainOffsetY = 0;
  let lastGrainTick = 0;

  function initGrain() {
    if (!grainCanvas || REDUCED_MOTION) return;
    grainCtx = grainCanvas.getContext("2d", { alpha: true });

    grainTile = document.createElement("canvas");
    grainTile.width = 128;
    grainTile.height = 128;
    const tCtx = grainTile.getContext("2d");
    const imgData = tCtx.createImageData(128, 128);
    const buf = imgData.data;
    for (let i = 0; i < buf.length; i += 4) {
      const val = (Math.random() * 255) | 0;
      buf[i] = val;
      buf[i + 1] = val;
      buf[i + 2] = val;
      buf[i + 3] = 255;
    }
    tCtx.putImageData(imgData, 0, 0);
    resizeGrain();
  }

  function resizeGrain() {
    if (!grainCanvas) return;
    grainCanvas.width = window.innerWidth;
    grainCanvas.height = window.innerHeight;
  }

  function tickGrain(now) {
    if (!grainCtx || !grainTile || REDUCED_MOTION) return;
    if (now - lastGrainTick < 125) return; // ~8fps
    lastGrainTick = now;
    grainOffsetX = -(Math.random() * 128) | 0;
    grainOffsetY = -(Math.random() * 128) | 0;

    const w = grainCanvas.width;
    const h = grainCanvas.height;
    grainCtx.clearRect(0, 0, w, h);
    const pattern = grainCtx.createPattern(grainTile, "repeat");
    if (!pattern) return;
    grainCtx.save();
    grainCtx.translate(grainOffsetX, grainOffsetY);
    grainCtx.fillStyle = pattern;
    grainCtx.fillRect(-grainOffsetX, -grainOffsetY, w + 128, h + 128);
    grainCtx.restore();
  }

  /* ------------------------------------------------------------------------
     3. Custom Cursor ("The Headlight")
     ------------------------------------------------------------------------ */
  const cursorEl = document.getElementById("cursor");
  const cursorLabelEl = cursorEl ? cursorEl.querySelector(".cursor-label") : null;
  const cursorState = {
    enabled: FINE_POINTER && !REDUCED_MOTION && !!cursorEl,
    targetX: -100,
    targetY: -100,
    x: -100,
    y: -100,
    visible: false,
    pressTimer: 0
  };

  function initCursor() {
    if (!cursorState.enabled) return;
    document.documentElement.classList.add("has-custom-cursor");

    window.addEventListener("mousemove", (e) => {
      cursorState.targetX = e.clientX;
      cursorState.targetY = e.clientY;
      cursorState.lastTarget = e.target;
      if (!cursorState.visible) {
        cursorState.visible = true;
        cursorState.x = e.clientX;
        cursorState.y = e.clientY;
        cursorEl.classList.add("is-active");
      }
      updateCursorTarget(e.target);
    }, { passive: true });

    window.addEventListener("mousedown", () => {
      cursorEl.classList.add("is-pressed");
      clearTimeout(cursorState.pressTimer);
      cursorState.pressTimer = setTimeout(() => {
        cursorEl.classList.remove("is-pressed");
      }, 120);
    }, { passive: true });

    document.addEventListener("mouseleave", () => {
      cursorState.visible = false;
      cursorEl.classList.remove("is-active");
    });
  }

  function updateCursorTarget(target) {
    if (!cursorState.enabled || !target) return;

    // Check lineup slide context first
    const slide = target.closest(".lineup-slide");
    const interactive = target.closest("a, button, select, input");

    let label = "";
    let isBar = false;

    if (interactive && interactive.dataset.cursorLabel) {
      isBar = true;
      label = interactive.dataset.cursorLabel;
    } else if (slide) {
      isBar = true;
      if (interactive && interactive.classList.contains("slide-configure")) {
        label = "CONFIGURE";
      } else if (slide.classList.contains("is-open")) {
        label = "CONFIGURE";
      } else {
        label = "OPEN";
      }
    } else if (interactive) {
      isBar = true;
      if (interactive.closest("#site-nav")) label = "MENU";
      else if (interactive.id === "reserve-cta" || interactive.type === "submit") label = "RESERVE";
      else label = "VIEW";
    }

    cursorEl.classList.toggle("is-bar", isBar);
    if (cursorLabelEl) cursorLabelEl.textContent = label;
  }

  function tickCursor() {
    if (!cursorState.enabled || !cursorState.visible) return;
    cursorState.x = lerp(cursorState.x, cursorState.targetX, 0.18);
    cursorState.y = lerp(cursorState.y, cursorState.targetY, 0.18);
    cursorEl.style.transform = `translate3d(${cursorState.x.toFixed(2)}px, ${cursorState.y.toFixed(2)}px, 0)`;
  }

  /* ------------------------------------------------------------------------
     4. Navigation (hide on scroll down, show on scroll up)
     ------------------------------------------------------------------------ */
  const siteNav = document.getElementById("site-nav");
  let lastScrollY = window.scrollY;

  function updateNav() {
    if (!siteNav) return;
    const y = window.scrollY;
    if (y > 80 && y > lastScrollY + 4) {
      siteNav.classList.add("is-hidden");
    } else if (y < lastScrollY - 4 || y <= 40) {
      siteNav.classList.remove("is-hidden");
    }
    lastScrollY = y;
  }

  /* ------------------------------------------------------------------------
     5. Sequence Loader & Canvas Renderer
     ------------------------------------------------------------------------ */
  function createSequencePlayer(options) {
    const { canvas, getDir, count } = options;
    const ctx = canvas ? canvas.getContext("2d", { alpha: false }) : null;
    const frames = new Array(count).fill(null);
    const decoded = new Array(count).fill(false);

    let current = 0;
    let target = 0;
    let lastDrawn = -1;
    let needsRedraw = true;
    let activeDir = getDir();
    let loadSession = 0;

    function resize() {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.floor(canvas.clientWidth * dpr);
      const h = Math.floor(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        needsRedraw = true;
      }
      const nextDir = getDir();
      if (nextDir !== activeDir) {
        activeDir = nextDir;
        reloadForDirectory();
      }
    }

    function reloadForDirectory() {
      loadSession += 1;
      frames.fill(null);
      decoded.fill(false);
      lastDrawn = -1;
      needsRedraw = true;
      loadRange(0, count - 1, loadSession);
    }

    function loadSingle(index, session, onLoaded) {
      if (index < 0 || index >= count || session !== loadSession) return Promise.resolve();
      if (frames[index]) {
        if (onLoaded) onLoaded(index);
        return Promise.resolve();
      }

      return new Promise((resolve) => {
        const img = new Image();
        img.decoding = "async";
        img.src = frameUrl(activeDir, index);
        const finish = () => {
          if (session !== loadSession) return resolve();
          frames[index] = img;
          decoded[index] = true;
          if (index === Math.round(current) || lastDrawn === -1) {
            needsRedraw = true;
          }
          if (onLoaded) onLoaded(index);
          resolve();
        };
        img.onload = () => {
          if (typeof img.decode === "function") {
            img.decode().then(finish).catch(finish);
          } else {
            finish();
          }
        };
        img.onerror = () => {
          if (onLoaded) onLoaded(index);
          resolve();
        };
      });
    }

    async function loadRange(startIdx, endIdx, session, onProgress, concurrency = 6) {
      const s = Math.max(0, startIdx);
      const e = Math.min(count - 1, endIdx);
      if (s > e) return;

      let next = s;
      let done = 0;
      const total = e - s + 1;

      async function worker() {
        while (next <= e && session === loadSession) {
          const i = next++;
          await loadSingle(i, session);
          done += 1;
          if (onProgress) onProgress(done, total);
        }
      }

      const workers = [];
      for (let w = 0; w < concurrency; w++) workers.push(worker());
      await Promise.all(workers);
    }

    function findNearestLoaded(desired) {
      if (decoded[desired] && frames[desired]) return desired;
      for (let offset = 1; offset < count; offset++) {
        const left = desired - offset;
        if (left >= 0 && decoded[left] && frames[left]) return left;
        const right = desired + offset;
        if (right < count && decoded[right] && frames[right]) return right;
      }
      return -1;
    }

    function drawFrame(frameIdx) {
      if (!ctx || !canvas || canvas.width === 0 || canvas.height === 0) return;
      const img = frames[frameIdx];
      if (!img || !img.naturalWidth) return;

      const cw = canvas.width;
      const ch = canvas.height;
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;

      ctx.fillStyle = "#07080A";
      ctx.fillRect(0, 0, cw, ch);

      const isPortrait = ch > cw;
      let drawW;
      let drawH;
      if (isPortrait) {
        // Contain-fit, vertically centred on --asphalt
        const scale = Math.min(cw / iw, ch / ih);
        drawW = iw * scale;
        drawH = ih * scale;
      } else {
        // Cover-fit on landscape screens
        const scale = Math.max(cw / iw, ch / ih);
        drawW = iw * scale;
        drawH = ih * scale;
      }

      const dx = (cw - drawW) * 0.5;
      const dy = (ch - drawH) * 0.5;
      ctx.drawImage(img, dx, dy, drawW, drawH);
    }

    function setProgress(progress) {
      target = clamp(progress, 0, 1) * (count - 1);
    }

    function tick() {
      current += (target - current) * 0.15;
      const rounded = Math.round(current);
      if (rounded !== lastDrawn || needsRedraw) {
        const usable = findNearestLoaded(rounded);
        if (usable !== -1) {
          drawFrame(usable);
          lastDrawn = rounded;
          needsRedraw = false;
        }
      }
    }

    return {
      resize,
      setProgress,
      tick,
      getSession: () => loadSession,
      loadRange: (s, e, onProgress, concurrency) =>
        loadRange(s, e, loadSession, onProgress, concurrency)
    };
  }

  /* ------------------------------------------------------------------------
     6. Hero & Dismantle Pinned Controllers
     ------------------------------------------------------------------------ */
  const getHeroDir = () => (IS_MOBILE_QUERY.matches ? CFG.paths.heroMobile : CFG.paths.heroDesktop);
  const getDismantleDir = () =>
    IS_MOBILE_QUERY.matches ? CFG.paths.dismantleMobile : CFG.paths.dismantleDesktop;

  const heroCanvas = document.getElementById("hero-canvas");
  const dismantleCanvas = document.getElementById("dismantle-canvas");

  const heroPlayer = createSequencePlayer({
    canvas: heroCanvas,
    getDir: getHeroDir,
    count: CFG.frames.heroCount
  });

  const dismantlePlayer = createSequencePlayer({
    canvas: dismantleCanvas,
    getDir: getDismantleDir,
    count: CFG.frames.dismantleCount
  });

  const heroChapters = Array.from(document.querySelectorAll(".hero-chapter"));
  const heroProgressBar = document.getElementById("hero-progress-bar");
  const hudChapterNum = document.getElementById("hud-chapter-num");
  const hudSpeed = document.getElementById("hud-speed");
  const hudDistance = document.getElementById("hud-distance");
  const dismantleProgressBar = document.getElementById("dismantle-progress-bar");

  // Build dismantle callouts from config.js
  const calloutsContainer = document.getElementById("dismantle-callouts");
  const calloutNodes = [];

  function buildDismantleCallouts() {
    if (!calloutsContainer) return;
    calloutsContainer.innerHTML = "";
    CFG.dismantleCallouts.forEach((item) => {
      const el = document.createElement("div");
      el.className = `callout callout--${item.align || "right"}`;
      el.style.left = `${item.x}%`;
      el.style.top = `${item.y}%`;
      el.innerHTML = `
        <span class="callout-dot" aria-hidden="true"></span>
        <span class="callout-stem" aria-hidden="true"></span>
        <div class="callout-body">
          <div class="callout-label hud-type">${item.label}</div>
          <p class="callout-text body-type">${item.text}</p>
        </div>
      `;
      calloutsContainer.appendChild(el);
      calloutNodes.push({ el, threshold: item.threshold });
    });
  }

  function computePinnedProgress(wrapper) {
    if (!wrapper) return 0;
    const scrollable = wrapper.offsetHeight - window.innerHeight;
    if (scrollable <= 0) return 0;
    return clamp(-wrapper.getBoundingClientRect().top / scrollable, 0, 1);
  }

  function updateHeroUI(progress) {
    if (heroProgressBar) {
      heroProgressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
    }

    // Over the last 5% of scroll, the canvas fades to solid black
    if (heroCanvas) {
      const fadeStart = CFG.heroFadeOutStart;
      if (progress >= fadeStart) {
        const t = clamp((progress - fadeStart) / (1 - fadeStart), 0, 1);
        heroCanvas.style.opacity = String(1 - t);
      } else {
        heroCanvas.style.opacity = "1";
      }
    }

    // Chapter visibility & line reveal driven by scroll progress
    let activeChapterIndex = 0;
    CFG.heroChapters.forEach((ch, idx) => {
      const el = heroChapters[idx];
      if (!el) return;
      const inRange = progress >= ch.start && progress <= ch.end;
      el.classList.toggle("is-visible", inRange);
      el.classList.toggle("is-revealed", inRange);
      if (progress >= ch.start) activeChapterIndex = idx;
    });

    if (hudChapterNum) {
      hudChapterNum.textContent = `0${activeChapterIndex + 1}/04`;
    }
    if (hudSpeed) {
      hudSpeed.textContent = pad3(progress * CFG.hud.maxSpeedKmh);
    }
    if (hudDistance) {
      hudDistance.textContent = (progress * CFG.hud.maxDistanceKm).toFixed(1);
    }
  }

  function updateDismantleUI(progress) {
    if (dismantleProgressBar) {
      dismantleProgressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
    }
    calloutNodes.forEach(({ el, threshold }) => {
      el.classList.toggle("is-visible", progress >= threshold);
    });
  }

  /* ------------------------------------------------------------------------
     7. Section 2: Statement Word-by-Word Scroll Reveal
     ------------------------------------------------------------------------ */
  const statementSection = document.getElementById("statement");
  const statementHeading = document.getElementById("statement-heading");
  let statementWords = [];

  function initStatementWords() {
    if (!statementHeading) return;
    const text = statementHeading.textContent.trim();
    const words = text.split(/\s+/);
    statementHeading.innerHTML = words
      .map((w) => `<span class="statement-word">${w}</span>`)
      .join(" ");
    statementWords = Array.from(statementHeading.querySelectorAll(".statement-word"));
  }

  function updateStatementWords() {
    if (!statementSection || !statementWords.length || REDUCED_MOTION) return;
    const rect = statementSection.getBoundingClientRect();
    const vh = window.innerHeight;
    // Map section transit through viewport [0.85vh .. 0.15vh] -> progress [0..1]
    const p = clamp((vh * 0.8 - rect.top) / (vh * 0.65), 0, 1);
    const total = statementWords.length;

    statementWords.forEach((wordEl, idx) => {
      const start = idx / total;
      const span = 1 / total;
      const local = clamp((p - start) / span, 0, 1);
      const opacity = 0.15 + local * 0.85;
      wordEl.style.opacity = opacity.toFixed(3);
    });
  }

  /* ------------------------------------------------------------------------
     8. Section 4: Lineup Hover Accordion + Keyboard + Mobile + Swatches
     ------------------------------------------------------------------------ */
  const lineupTrack = document.getElementById("lineup-track");
  const reserveModelSelect = document.getElementById("reserve-model");
  let activeModelId = CFG.lineup[0] ? CFG.lineup[0].id : "gt-e";
  let hoverDebounceTimer = 0;

  function buildLineup() {
    if (!lineupTrack) return;
    lineupTrack.innerHTML = "";
    const slideEls = [];

    CFG.lineup.forEach((car, index) => {
      const isDefaultOpen = index === 0;
      const slide = document.createElement("article");
      slide.className = `lineup-slide${isDefaultOpen ? " is-open" : ""}`;
      slide.dataset.modelId = car.id;
      slide.style.transitionDelay = `${index * 0.08}s`;

      const swatchesHtml = car.swatches
        .map(
          (sw, sIdx) =>
            `<button type="button" class="swatch-btn${sIdx === 0 ? " is-active" : ""}" style="background-color:${sw.hex};" aria-label="${car.name} finish: ${sw.name}" data-swatch-name="${sw.name}" data-cursor-label="VIEW"></button>`
        )
        .join("");

      slide.innerHTML = `
        <button type="button" class="slide-trigger" aria-expanded="${isDefaultOpen ? "true" : "false"}" aria-label="${car.name} — ${car.tagline}"></button>
        <div class="slide-floor-line" aria-hidden="true"></div>
        <div class="slide-media">
          <img
            src="${car.image}"
            alt="NOCTIS ${car.name} electric vehicle side profile"
            class="slide-img"
            loading="lazy"
            decoding="async"
          />
        </div>

        <div class="slide-closed-chrome" aria-hidden="true">
          <span class="slide-num hud-type">${car.number}</span>
          <span class="slide-vertical-name hud-type">${car.name}</span>
        </div>

        <div class="slide-open-content">
          <div class="slide-open-top">
            <h3 class="display-type slide-model-title">
              <span class="line-mask"><span class="line-inner">${car.name}</span></span>
            </h3>
            <span class="hud-type slide-num">${car.number}</span>
          </div>

          <div class="slide-open-bottom">
            <p class="body-type slide-tagline">
              <span class="line-mask stagger-1"><span class="line-inner">${car.tagline}</span></span>
            </p>
            <div class="slide-specs">
              <div class="line-mask stagger-2">
                <div class="line-inner">
                  <span class="slide-spec-label hud-type">RANGE</span>
                  <span class="slide-spec-val hud-type">${car.specs.range}</span>
                </div>
              </div>
              <div class="line-mask stagger-2">
                <div class="line-inner">
                  <span class="slide-spec-label hud-type">0&ndash;100 KM/H</span>
                  <span class="slide-spec-val hud-type">${car.specs.accel}</span>
                </div>
              </div>
              <div class="line-mask stagger-3">
                <div class="line-inner">
                  <span class="slide-spec-label hud-type">POWER</span>
                  <span class="slide-spec-val hud-type">${car.specs.power}</span>
                </div>
              </div>
            </div>
            <div class="slide-actions line-mask stagger-4">
              <div class="line-inner" style="display:flex;align-items:center;justify-content:space-between;width:100%;">
                <div class="swatch-row" role="group" aria-label="${car.name} exterior finishes">
                  ${swatchesHtml}
                </div>
                <a href="#reserve" class="slide-configure hud-type" data-configure-model="${car.id}" data-cursor-label="CONFIGURE">Configure &rarr;</a>
              </div>
            </div>
          </div>
        </div>
      `;

      lineupTrack.appendChild(slide);
      slideEls.push(slide);
    });

    function openSlide(targetSlide, moveFocus) {
      slideEls.forEach((s) => {
        const isTarget = s === targetSlide;
        s.classList.toggle("is-open", isTarget);
        const btn = s.querySelector(".slide-trigger");
        if (btn) btn.setAttribute("aria-expanded", isTarget ? "true" : "false");
        if (isTarget) activeModelId = s.dataset.modelId;
      });
      if (moveFocus) {
        const btn = targetSlide.querySelector(".slide-trigger");
        if (btn) btn.focus();
      }
      if (cursorState.lastTarget) {
        updateCursorTarget(cursorState.lastTarget);
      }
    }

    slideEls.forEach((slide, idx) => {
      const trigger = slide.querySelector(".slide-trigger");

      // Desktop hover with 80ms debounce
      slide.addEventListener("mouseenter", () => {
        if (IS_MOBILE_QUERY.matches) return;
        clearTimeout(hoverDebounceTimer);
        hoverDebounceTimer = setTimeout(() => {
          openSlide(slide, false);
        }, 80);
      });

      slide.addEventListener("mouseleave", () => {
        clearTimeout(hoverDebounceTimer);
      });

      // Click / tap / keyboard Enter or Space
      trigger.addEventListener("click", () => {
        openSlide(slide, false);
      });

      trigger.addEventListener("focus", () => {
        if (!IS_MOBILE_QUERY.matches) openSlide(slide, false);
      });

      // Arrow keys move between slides
      trigger.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          openSlide(slideEls[(idx + 1) % slideEls.length], true);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          openSlide(slideEls[(idx - 1 + slideEls.length) % slideEls.length], true);
        }
      });

      // Swatches
      slide.querySelectorAll(".swatch-btn").forEach((swatchBtn) => {
        swatchBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          slide.querySelectorAll(".swatch-btn").forEach((b) => b.classList.remove("is-active"));
          swatchBtn.classList.add("is-active");
        });
      });

      // Configure -> opens reservation drawer preselected to this model
      const configureLink = slide.querySelector(".slide-configure");
      if (configureLink) {
        configureLink.addEventListener("click", (e) => {
          e.preventDefault();
          openReservePanel(car.id);
        });
      }
    });

    // Footer model quick-jump links
    document.querySelectorAll("[data-model-jump]").forEach((link) => {
      link.addEventListener("click", () => {
        const target = slideEls.find((s) => s.dataset.modelId === link.dataset.modelJump);
        if (target) openSlide(target, false);
      });
    });

    // Populate reservation model select
    if (reserveModelSelect) {
      reserveModelSelect.innerHTML = CFG.lineup
        .map((c) => `<option value="${c.id}">NOCTIS ${c.name}</option>`)
        .join("");
    }
  }

  /* ------------------------------------------------------------------------
     9. Line-by-Line IntersectionObserver & Lineup Entry Reveal
     ------------------------------------------------------------------------ */
  function initReveals() {
    const targets = document.querySelectorAll("[data-reveal], #lineup-track");
    if (REDUCED_MOTION) {
      targets.forEach((el) => {
        el.classList.add("is-revealed", "is-inview");
      });
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (entry.target.id === "lineup-track") {
              entry.target.classList.add("is-inview");
            } else {
              entry.target.classList.add("is-revealed");
            }
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.18 }
    );

    targets.forEach((el) => io.observe(el));
  }

  /* ------------------------------------------------------------------------
     10. Reservation Panel
     ------------------------------------------------------------------------ */
  const reserveCta = document.getElementById("reserve-cta");
  const reservePanel = document.getElementById("reserve-panel");
  const reserveClose = document.getElementById("reserve-close");
  const reserveForm = document.getElementById("reserve-form");
  const reserveStatus = document.getElementById("reserve-status");

  function openReservePanel(modelId) {
    if (!reservePanel) return;
    if (reserveModelSelect && modelId) {
      reserveModelSelect.value = modelId;
    } else if (reserveModelSelect && activeModelId) {
      reserveModelSelect.value = activeModelId;
    }
    if (reserveStatus) reserveStatus.textContent = "";
    reservePanel.hidden = false;
    reservePanel.setAttribute("aria-hidden", "false");
    if (reserveClose) reserveClose.focus();
  }

  function closeReservePanel() {
    if (!reservePanel) return;
    reservePanel.hidden = true;
    reservePanel.setAttribute("aria-hidden", "true");
    if (reserveCta) reserveCta.focus();
  }

  if (reserveCta) {
    reserveCta.addEventListener("click", () => openReservePanel(activeModelId));
  }
  if (reserveClose) {
    reserveClose.addEventListener("click", closeReservePanel);
  }
  if (reservePanel) {
    reservePanel.addEventListener("click", (e) => {
      if (e.target === reservePanel) closeReservePanel();
    });
  }
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && reservePanel && !reservePanel.hidden) {
      closeReservePanel();
    }
  });
  if (reserveForm) {
    reserveForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = new FormData(reserveForm);
      const model = String(data.get("model") || activeModelId).toUpperCase();
      if (reserveStatus) {
        reserveStatus.textContent = `Request logged for NOCTIS ${model}. Studio confirmation will follow.`;
      }
      reserveForm.reset();
      if (reserveModelSelect) reserveModelSelect.value = model.toLowerCase();
    });
  }

  /* ------------------------------------------------------------------------
     11. Reduced-Motion Static Frames Fallback
     ------------------------------------------------------------------------ */
  function buildReducedMotionFrames() {
    const heroFallback = document.getElementById("hero-reduced-frames");
    const dismantleFallback = document.getElementById("dismantle-reduced-frames");
    const heroDir = getHeroDir();
    const dismDir = getDismantleDir();

    if (heroFallback) {
      const heroIndexes = [
        0,
        Math.round((CFG.frames.heroCount - 1) * 0.35),
        Math.round((CFG.frames.heroCount - 1) * 0.65),
        CFG.frames.heroCount - 1
      ];
      heroFallback.innerHTML = heroIndexes
        .map(
          (idx, i) => `
          <div class="reduced-frame-card">
            <img src="${frameUrl(heroDir, idx)}" alt="NOCTIS GT-E chapter ${i + 1}" class="reduced-frame-img" loading="lazy" />
          </div>`
        )
        .join("");
    }

    if (dismantleFallback) {
      const dismIndexes = [0, CFG.frames.dismantleCount - 1];
      dismantleFallback.innerHTML = dismIndexes
        .map(
          (idx, i) => `
          <div class="reduced-frame-card">
            <img src="${frameUrl(dismDir, idx)}" alt="NOCTIS GT-E ${i === 0 ? "assembled" : "dismantled"} architecture" class="reduced-frame-img" loading="lazy" />
          </div>`
        )
        .join("");
    }
  }

  /* ------------------------------------------------------------------------
     12. Preloader + Ordered Background Streaming
     ------------------------------------------------------------------------ */
  const preloaderEl = document.getElementById("preloader");
  const preloaderLine = document.getElementById("preloader-line");
  const preloaderCount = document.getElementById("preloader-count");

  async function startPreload() {
    if (REDUCED_MOTION) {
      if (preloaderEl) preloaderEl.classList.add("is-done");
      document.body.classList.remove("is-loading");
      return;
    }

    document.body.classList.add("is-loading");
    const gateCount = Math.min(CFG.frames.heroPreloadGate, CFG.frames.heroCount);

    await heroPlayer.loadRange(
      0,
      gateCount - 1,
      (done, total) => {
        const pct = clamp(done / total, 0, 1);
        if (preloaderLine) preloaderLine.style.transform = `scaleX(${pct.toFixed(4)})`;
        if (preloaderCount) preloaderCount.textContent = pad3(pct * 100);
      },
      6
    );

    // Flash brighter line briefly then fade preloader to hero
    if (preloaderEl) preloaderEl.classList.add("is-flash");
    setTimeout(() => {
      if (preloaderEl) preloaderEl.classList.add("is-done");
      document.body.classList.remove("is-loading");
    }, 180);

    // Continue loading rest of hero, then dismantle frames, in background in order
    await heroPlayer.loadRange(gateCount, CFG.frames.heroCount - 1, null, 4);
    await dismantlePlayer.loadRange(0, CFG.frames.dismantleCount - 1, null, 4);
  }

  /* ------------------------------------------------------------------------
     13. Single Master requestAnimationFrame Loop
     ------------------------------------------------------------------------ */
  function masterLoop(now) {
    if (!REDUCED_MOTION) {
      const heroProgress = computePinnedProgress(heroSection);
      heroPlayer.setProgress(heroProgress);
      heroPlayer.tick();
      updateHeroUI(heroProgress);

      const dismantleProgress = computePinnedProgress(dismantleSection);
      dismantlePlayer.setProgress(dismantleProgress);
      dismantlePlayer.tick();
      updateDismantleUI(dismantleProgress);

      updateStatementWords();
      tickGrain(now);
      tickCursor();
    }

    requestAnimationFrame(masterLoop);
  }

  /* ------------------------------------------------------------------------
     14. Init
     ------------------------------------------------------------------------ */
  function handleResize() {
    resizeGrain();
    if (!REDUCED_MOTION) {
      heroPlayer.resize();
      dismantlePlayer.resize();
    }
  }

  initGrain();
  initCursor();
  initStatementWords();
  buildDismantleCallouts();
  buildLineup();
  initReveals();

  if (REDUCED_MOTION) {
    buildReducedMotionFrames();
    updateHeroUI(0);
    updateDismantleUI(1);
  } else {
    heroPlayer.resize();
    dismantlePlayer.resize();
  }

  window.addEventListener("resize", handleResize, { passive: true });
  window.addEventListener("scroll", updateNav, { passive: true });

  startPreload();
  requestAnimationFrame(masterLoop);
})();
