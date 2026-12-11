/**
 * Interactive visual effects:
 *   1. Full-viewport dot-matrix banner canvas (atmospheric washes + customizable color wisp trails + touch support)
 *   2. Liquid-glass edge refraction tracking (--glass-mx, --glass-my)
 *   3. Interactive dark-ember shader mascot (smooth eye tracking + click bounce)
 *   4. Subtle liquid-glass 3D tilt cards (.htg-wrap / .htg-card)
 *   5. Ambient interactive butterflies + hidden-until-discovered wisp dock (intensity + color)
 */
(() => {
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const WISP_STORAGE_KEY = "veridesk_wisp_level_v3";
  const WISP_COLOR_STORAGE_KEY = "veridesk_wisp_color_v2";

  const WISP_THEMES = {
    sky: {
      label: "Pastel Sky",
      accent: "#38bdf8",
      bright: "#bae6fd",
      deep: "#0284c7",
      glow: "rgba(56, 189, 248, 0.45)",
      btnStart: "#38bdf8",
      btnEnd: "#0284c7",
      trailInner: "186, 230, 253",
      trailMid: "56, 189, 248",
      trailOuter: "14, 165, 233",
      washInner: "125, 211, 252",
      washMid: "56, 189, 248",
      sparkHalo: "125, 211, 252",
      sparkCore: "2, 132, 199",
    },
    cream: {
      label: "Champagne Cream",
      accent: "#e6d5b8",
      bright: "#f7efe1",
      deep: "#8c6d46",
      glow: "rgba(230, 213, 184, 0.65)",
      btnStart: "#c9ad82",
      btnEnd: "#7a5c37",
      trailInner: "247, 239, 225",
      trailMid: "218, 194, 158",
      trailOuter: "140, 109, 70",
      washInner: "172, 142, 102",
      washMid: "96, 76, 52",
      sparkHalo: "230, 213, 184",
      sparkCore: "255, 250, 240",
    },
    ember: {
      label: "Ember",
      accent: "#f97316",
      bright: "#ffb067",
      deep: "#c2410c",
      glow: "rgba(249, 115, 22, 0.72)",
      btnStart: "#fb923c",
      btnEnd: "#c2410c",
      trailInner: "255, 174, 96",
      trailMid: "249, 115, 22",
      trailOuter: "154, 52, 18",
      washInner: "168, 62, 18",
      washMid: "92, 34, 12",
      sparkHalo: "249, 115, 22",
      sparkCore: "255, 226, 184",
    },
    gold: {
      label: "Solar Gold",
      accent: "#f59e0b",
      bright: "#fde68a",
      deep: "#b45309",
      glow: "rgba(245, 158, 11, 0.72)",
      btnStart: "#d97706",
      btnEnd: "#92400e",
      trailInner: "254, 240, 138",
      trailMid: "245, 158, 11",
      trailOuter: "146, 64, 14",
      washInner: "180, 96, 16",
      washMid: "96, 50, 10",
      sparkHalo: "245, 158, 11",
      sparkCore: "254, 249, 195",
    },
    cyan: {
      label: "Ice Cyan",
      accent: "#22d3ee",
      bright: "#a5f3fc",
      deep: "#0e7490",
      glow: "rgba(34, 211, 238, 0.72)",
      btnStart: "#0891b2",
      btnEnd: "#155e75",
      trailInner: "165, 243, 252",
      trailMid: "34, 211, 238",
      trailOuter: "14, 116, 144",
      washInner: "20, 118, 152",
      washMid: "12, 68, 92",
      sparkHalo: "34, 211, 238",
      sparkCore: "224, 247, 255",
    },
    violet: {
      label: "Neon Violet",
      accent: "#a78bfa",
      bright: "#ddd6fe",
      deep: "#6d28d9",
      glow: "rgba(167, 139, 250, 0.72)",
      btnStart: "#8b5cf6",
      btnEnd: "#5b21b6",
      trailInner: "221, 214, 254",
      trailMid: "167, 139, 250",
      trailOuter: "109, 40, 217",
      washInner: "118, 56, 196",
      washMid: "64, 28, 114",
      sparkHalo: "167, 139, 250",
      sparkCore: "243, 232, 255",
    },
    rose: {
      label: "Crimson Rose",
      accent: "#fb7185",
      bright: "#fbcfe8",
      deep: "#be185d",
      glow: "rgba(244, 63, 94, 0.72)",
      btnStart: "#f43f5e",
      btnEnd: "#9f1239",
      trailInner: "251, 207, 232",
      trailMid: "244, 63, 94",
      trailOuter: "159, 18, 57",
      washInner: "172, 34, 74",
      washMid: "96, 18, 44",
      sparkHalo: "244, 63, 94",
      sparkCore: "255, 228, 236",
    },
    emerald: {
      label: "Aurora Mint",
      accent: "#34d399",
      bright: "#a7f3d0",
      deep: "#047857",
      glow: "rgba(52, 211, 153, 0.72)",
      btnStart: "#10b981",
      btnEnd: "#047857",
      trailInner: "167, 243, 208",
      trailMid: "52, 211, 153",
      trailOuter: "4, 120, 87",
      washInner: "16, 134, 96",
      washMid: "8, 74, 54",
      sparkHalo: "52, 211, 153",
      sparkCore: "220, 252, 231",
    },
  };

  const isAndroid = /Android/i.test(navigator.userAgent || "");
  const DEFAULT_WISP_LEVEL = isAndroid ? 60 : 20;
  const DEFAULT_WISP_COLOR = "violet";

  // Clean up any legacy localStorage keys; use sessionStorage so reload/nav keeps choices
  // while closing the tab or restarting the browser resets back to defaults.
  try {
    localStorage.removeItem(WISP_STORAGE_KEY);
    localStorage.removeItem(WISP_COLOR_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions
  }

  let wispLevel = DEFAULT_WISP_LEVEL;
  try {
    const rawSaved = sessionStorage.getItem(WISP_STORAGE_KEY);
    if (rawSaved !== null && rawSaved !== "") {
      const saved = Number(rawSaved);
      if (!Number.isNaN(saved) && saved >= 0 && saved <= 100) {
        wispLevel = Math.round(saved);
      }
    }
  } catch {
    wispLevel = DEFAULT_WISP_LEVEL;
  }

  let wispColor = DEFAULT_WISP_COLOR;
  try {
    const savedColor = sessionStorage.getItem(WISP_COLOR_STORAGE_KEY);
    if (savedColor && Object.prototype.hasOwnProperty.call(WISP_THEMES, savedColor)) {
      wispColor = savedColor;
    }
  } catch {
    wispColor = DEFAULT_WISP_COLOR;
  }

  const getTheme = () => WISP_THEMES[wispColor] || WISP_THEMES.violet;

  let onThemeChanged = () => {};

  const applyThemeCssVars = (key) => {
    const nextKey = Object.prototype.hasOwnProperty.call(WISP_THEMES, key) ? key : "violet";
    wispColor = nextKey;
    const theme = WISP_THEMES[nextKey];
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty("--wisp-accent", theme.accent);
    rootStyle.setProperty("--wisp-accent-bright", theme.bright);
    rootStyle.setProperty("--wisp-accent-deep", theme.deep);
    rootStyle.setProperty("--wisp-glow", theme.glow);
    rootStyle.setProperty("--wisp-btn-start", theme.btnStart);
    rootStyle.setProperty("--wisp-btn-end", theme.btnEnd);
    onThemeChanged(theme);
    return theme;
  };

  applyThemeCssVars(wispColor);

  let emitWispPulse = () => {};
  let emitSparkBurstAt = () => {};
  let revealWispDock = () => {};
    let activeStageMode = "light"; // "dark-projects" | "dark-purple" | "about-nebula"
    let sharedPointerX = 0;

  /* 1. Full-Viewport Seamless Canvas Banner */
  function initBannerCanvas() {
    const canvas = document.getElementById("banner-canvas");
    const host = document.querySelector(".hero-banner-bg");
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true }) || canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let isMobileViewport = window.innerWidth < 768;

    // Pre-rendered offscreen GPU sprite stamps (eliminates per-frame createRadialGradient churn)
    const createOffscreen = (size) => {
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      return c;
    };

    const trailSprite = createOffscreen(128);
    const sparkSprite = createOffscreen(64);
    const auraSprite = createOffscreen(128);

    const rebuildSprites = (theme) => {
      // 1. Trail glow stamp
      const tCtx = trailSprite.getContext("2d");
      if (tCtx) {
        tCtx.clearRect(0, 0, 128, 128);
        const g = tCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, `rgba(${theme.trailInner}, 1)`);
        g.addColorStop(0.4, `rgba(${theme.trailMid}, 0.68)`);
        g.addColorStop(0.75, `rgba(${theme.trailOuter}, 0.28)`);
        g.addColorStop(1, "rgba(0, 0, 0, 0)");
        tCtx.fillStyle = g;
        tCtx.fillRect(0, 0, 128, 128);
      }

      // 2. Firefly halo + bright core stamp
      const sCtx = sparkSprite.getContext("2d");
      if (sCtx) {
        sCtx.clearRect(0, 0, 64, 64);
        const hg = sCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
        hg.addColorStop(0, `rgba(${theme.sparkHalo}, 0.64)`);
        hg.addColorStop(0.45, `rgba(${theme.sparkHalo}, 0.22)`);
        hg.addColorStop(1, "rgba(0, 0, 0, 0)");
        sCtx.fillStyle = hg;
        sCtx.fillRect(0, 0, 64, 64);

        sCtx.fillStyle = `rgba(${theme.sparkCore}, 1)`;
        sCtx.beginPath();
        sCtx.arc(32, 32, 8, 0, Math.PI * 2);
        sCtx.fill();
      }

      // 3. Soft element-reactive aura stamp
      const aCtx = auraSprite.getContext("2d");
      if (aCtx) {
        aCtx.clearRect(0, 0, 128, 128);
        const ag = aCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
        ag.addColorStop(0, `rgba(${theme.trailMid}, 1)`);
        ag.addColorStop(0.5, `rgba(${theme.washInner}, 0.5)`);
        ag.addColorStop(1, "rgba(0, 0, 0, 0)");
        aCtx.fillStyle = ag;
        aCtx.fillRect(0, 0, 128, 128);
      }
    };

    rebuildSprites(getTheme());
    onThemeChanged = rebuildSprites;

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      isMobileViewport = window.innerWidth < 768;
      const dprCap = isMobileViewport ? 1.0 : 1.5;
      const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const trailPoints = [];
    const sparks = [];
    let lastSample = null;
    let lastFireflySpawnMs = 0;

    // Subtle flowing aurora interaction state (pointer breeze, scroll parallax, hovered/focused element aura)
    let auroraPointerX = 0;
    let auroraPointerY = 0;
    let auroraTargetX = 0;
    let auroraTargetY = 0;
    let bgMouseX = width * 0.5;
    let bgMouseY = height * 0.45;
    let bgMouseTargetX = width * 0.5;
    let bgMouseTargetY = height * 0.45;
    let bgMouseSpeed = 0;
    let scrollDrift = 0;
    let activeInteractiveEl = null;
    const elementAura = {
      x: width * 0.5,
      y: height * 0.45,
      r: 220,
      tx: width * 0.5,
      ty: height * 0.45,
      tr: 220,
      alpha: 0,
      targetAlpha: 0,
    };

    const INTERACTIVE_SELECTOR =
      ".starter-card, .htg-card, .resume-card, #hero-mascot, .btn-ask, .btn-primary-sm, .about-panel, .build-panel, .assistant-window";

    const syncAuraRect = () => {
      if (!activeInteractiveEl || !document.body.contains(activeInteractiveEl)) return;
      const rect = activeInteractiveEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        elementAura.tx = rect.left + rect.width * 0.5;
        elementAura.ty = rect.top + rect.height * 0.5;
        elementAura.tr = Math.max(145, Math.min(390, Math.max(rect.width, rect.height) * 0.72));
      }
    };

    const setActiveElement = (el) => {
      activeInteractiveEl = el;
      elementAura.targetAlpha = el ? 1 : 0;
      if (el) syncAuraRect();
    };

    window.addEventListener("scroll", syncAuraRect, { passive: true });
    window.addEventListener("resize", syncAuraRect, { passive: true });

    document.addEventListener(
      "pointerover",
      (evt) => {
        if (evt.pointerType === "touch") return;
        const match = evt.target && evt.target.closest ? evt.target.closest(INTERACTIVE_SELECTOR) : null;
        if (match) setActiveElement(match);
      },
      { passive: true }
    );

    document.addEventListener(
      "pointerout",
      (evt) => {
        if (!activeInteractiveEl) return;
        const related = evt.relatedTarget && evt.relatedTarget.closest
          ? evt.relatedTarget.closest(INTERACTIVE_SELECTOR)
          : null;
        if (!related) {
          setActiveElement(null);
        } else {
          setActiveElement(related);
        }
      },
      { passive: true }
    );

    document.addEventListener(
      "focusin",
      (evt) => {
        const match = evt.target && evt.target.closest ? evt.target.closest(INTERACTIVE_SELECTOR) : null;
        if (match) setActiveElement(match);
      },
      { passive: true }
    );

    document.addEventListener(
      "focusout",
      () => {
        setTimeout(() => {
          const active = document.activeElement;
          const match = active && active.closest ? active.closest(INTERACTIVE_SELECTOR) : null;
          if (!match) setActiveElement(null);
        }, 0);
      },
      { passive: true }
    );

    const getWispParams = () => {
      const ratio = wispLevel / 50; // 0..2 (0.6 at default 30%)
      return {
        ratio,
        baseRadius: 34 + ratio * 30,
        maxAgeMs: 420 + ratio * 920,
        alphaScale: Math.max(0.05, ratio * 0.95),
      };
    };

    const createFirefly = (x, y, now, opts = {}) => {
      const spread = opts.spread ?? 24;
      const speedScale = opts.speedScale ?? 1;
      const angle = opts.angle ?? -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.15;
      const speed = (0.35 + Math.random() * 0.72) * speedScale;
      return {
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * spread,
        vx: Math.cos(angle) * speed * 0.78,
        vy: Math.sin(angle) * speed - 0.22,
        born: now,
        lifeMs: opts.lifeMs ?? 1050 + Math.random() * 950,
        size: 1.5 + Math.random() * 1.6,
        phase: Math.random() * Math.PI * 2,
        driftFreq: 0.003 + Math.random() * 0.003,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.007 + Math.random() * 0.007,
      };
    };

    const computeClumpDensity = (x, y, now, params) => {
      const clumpRadius = Math.max(64, params.baseRadius * 1.65);
      const clumpRadiusSq = clumpRadius * clumpRadius;
      let energy = 0;
      for (let i = trailPoints.length - 1; i >= 0; i -= 1) {
        const pt = trailPoints[i];
        const age = now - pt.born;
        if (age >= params.maxAgeMs) continue;
        const dx = x - pt.x;
        const dy = y - pt.y;
        const distSq = dx * dx + dy * dy;
        if (distSq >= clumpRadiusSq) continue;
        const life = 1 - age / params.maxAgeMs;
        energy += life * life * (1 - Math.sqrt(distSq) / clumpRadius) * pt.strength;
      }
      return energy;
    };

    const spawnSparkBurst = (x, y, count) => {
      const now = performance.now();
      for (let i = 0; i < count; i += 1) {
        const angle = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7 + (Math.random() - 0.5) * 1.1;
        sparks.push(
          createFirefly(x, y, now, {
            angle,
            spread: 16,
            speedScale: 1.15 + Math.random() * 0.55,
            lifeMs: 1050 + Math.random() * 900,
          })
        );
      }
      if (sparks.length > 140) sparks.splice(0, sparks.length - 140);
    };

    const pushSample = (x, y, strength = 1.0) => {
      const now = performance.now();
      const params = getWispParams();
      trailPoints.push({
        x,
        y,
        born: now,
        radius: params.baseRadius,
        strength,
      });
      if (trailPoints.length > 180) {
        trailPoints.splice(0, trailPoints.length - 180);
      }

      if (!prefersReducedMotion && wispLevel >= 5) {
        const clumpEnergy = computeClumpDensity(x, y, now, params);
        const clumpNorm = 1 - Math.exp(-Math.max(0, clumpEnergy - 0.8) / 8.5);
        const levelFactor = Math.min(1.65, Math.max(0.45, wispLevel / 50));
        const minGapMs = Math.max(
          20,
          Math.round((78 - clumpNorm * 56) / Math.max(0.8, levelFactor))
        );
        const maxActive = Math.min(
          140,
          Math.round(40 + (wispLevel / 100) * 56 + clumpNorm * 44)
        );
        const spawnChance = Math.min(0.96, (0.38 + clumpNorm * 0.62) * levelFactor);

        if (
          now - lastFireflySpawnMs >= minGapMs &&
          sparks.length < maxActive &&
          Math.random() < spawnChance
        ) {
          const driftBoost = 0.75 + clumpNorm * 0.7;
          sparks.push(createFirefly(x, y, now, { speedScale: driftBoost }));
          if (clumpNorm > 0.35 && Math.random() < 0.60 && sparks.length < maxActive) {
            sparks.push(createFirefly(x, y, now, { speedScale: driftBoost * 1.12 }));
          }
          if (clumpNorm > 0.72 && Math.random() < 0.45 && sparks.length < maxActive) {
            sparks.push(createFirefly(x, y, now, { speedScale: driftBoost * 1.25 }));
          }
          lastFireflySpawnMs = now;
        }
      }
    };

    const sampleInterpolated = (x, y, strength = 0.92) => {
      if (lastSample) {
        const dx = x - lastSample.x;
        const dy = y - lastSample.y;
        const dist = Math.hypot(dx, dy);
        const steps = Math.min(14, Math.max(1, Math.floor(dist / 12)));
        for (let i = 1; i <= steps; i += 1) {
          const t = i / steps;
          pushSample(lastSample.x + dx * t, lastSample.y + dy * t, strength);
        }
      } else {
        pushSample(x, y, 1.0);
      }
      lastSample = { x, y };
    };

    emitWispPulse = (x, y) => {
      pushSample(x, y, 1.25);
    };

    emitSparkBurstAt = (x, y, count = 12) => {
      if (prefersReducedMotion) return;
      pushSample(x, y, 1.3);
      spawnSparkBurst(x, y, count);
    };

    // Desktop / pen pointer input (touch is handled natively via passive touch events for smooth Android tracking)
    window.addEventListener(
      "pointerdown",
      (evt) => {
        if (evt.pointerType === "touch") return;
        if (prefersReducedMotion || wispLevel < 10) return;
        const params = getWispParams();
        pushSample(evt.clientX, evt.clientY, 1.35);
        lastSample = { x: evt.clientX, y: evt.clientY };
        spawnSparkBurst(evt.clientX, evt.clientY, Math.round(8 + params.ratio * 8));
      },
      { passive: true }
    );

    window.addEventListener(
      "pointermove",
      (evt) => {
        if (evt.pointerType === "touch") return;
        const dx = evt.clientX - bgMouseTargetX;
        const dy = evt.clientY - bgMouseTargetY;
        bgMouseSpeed = Math.min(1, bgMouseSpeed + Math.hypot(dx, dy) / 260);
        bgMouseTargetX = evt.clientX;
        bgMouseTargetY = evt.clientY;
        auroraTargetX = (evt.clientX / Math.max(1, width) - 0.5) * 2;
        auroraTargetY = (evt.clientY / Math.max(1, height) - 0.5) * 2;
        sharedPointerX = auroraTargetX;
        if (activeStageMode !== "about-nebula") {
          sampleInterpolated(evt.clientX, evt.clientY, 0.92);
        }
      },
      { passive: true }
    );

    const clearLastSample = () => {
      lastSample = null;
    };
    window.addEventListener("pointerup", clearLastSample, { passive: true });
    window.addEventListener("pointercancel", clearLastSample, { passive: true });

    // High-frequency passive Android/iOS touch tracking
    window.addEventListener(
      "touchstart",
      (evt) => {
        if (!evt.touches || !evt.touches.length) return;
        const t = evt.touches[0];
        lastSample = { x: t.clientX, y: t.clientY };
        if (prefersReducedMotion || wispLevel < 10) return;
        const params = getWispParams();
        pushSample(t.clientX, t.clientY, 1.35);
        spawnSparkBurst(t.clientX, t.clientY, Math.round(8 + params.ratio * 8));
      },
      { passive: true }
    );

    window.addEventListener(
      "touchmove",
      (evt) => {
        if (!evt.touches || !evt.touches.length) return;
        const t = evt.touches[0];
        sampleInterpolated(t.clientX, t.clientY, 0.98);
      },
      { passive: true }
    );

    window.addEventListener("touchend", clearLastSample, { passive: true });
    window.addEventListener("touchcancel", clearLastSample, { passive: true });

    // Reusable scratch buffers for aurora ribbon geometry (zero per-frame array allocations)
    const MAX_AURORA_SEGS = 22;
    const topX = new Float32Array(MAX_AURORA_SEGS + 1);
    const topY = new Float32Array(MAX_AURORA_SEGS + 1);
    const botX = new Float32Array(MAX_AURORA_SEGS + 1);
    const botY = new Float32Array(MAX_AURORA_SEGS + 1);

    const drawAuroraCurtain = (opts) => {
      const {
        yCenter,
        bandHalf,
        tilt,
        amp1,
        amp2,
        freq1,
        freq2,
        phase1,
        phase2,
        rgb,
        peakAlpha,
      } = opts;
      const segments = isMobileViewport ? 14 : 22;
      let minY = height;
      let maxY = 0;

      for (let i = 0; i <= segments; i += 1) {
        const u = i / segments;
        const x = -60 + u * (width + 120);
        const wave =
          Math.sin(u * freq1 + phase1) * amp1 +
          Math.cos(u * freq2 + phase2) * amp2;
        const cy = yCenter + (u - 0.5) * tilt + wave;
        const thickness = bandHalf * (0.78 + 0.24 * Math.sin(u * Math.PI * 1.3 + phase1 * 0.7));
        const ty = cy - thickness;
        const by = cy + thickness;
        if (ty < minY) minY = ty;
        if (by > maxY) maxY = by;
        topX[i] = x;
        topY[i] = ty;
        botX[i] = x;
        botY[i] = by;
      }

      const grad = ctx.createLinearGradient(0, minY, 0, maxY);
      grad.addColorStop(0, `rgba(${rgb}, 0)`);
      grad.addColorStop(0.32, `rgba(${rgb}, ${(peakAlpha * 0.58).toFixed(3)})`);
      grad.addColorStop(0.52, `rgba(${rgb}, ${peakAlpha.toFixed(3)})`);
      grad.addColorStop(0.74, `rgba(${rgb}, ${(peakAlpha * 0.44).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);

      ctx.beginPath();
      ctx.moveTo(topX[0], topY[0]);
      for (let i = 1; i <= segments; i += 1) {
        ctx.quadraticCurveTo(
          topX[i - 1],
          topY[i - 1],
          (topX[i - 1] + topX[i]) * 0.5,
          (topY[i - 1] + topY[i]) * 0.5
        );
      }
      ctx.lineTo(topX[segments], topY[segments]);
      for (let i = segments; i >= 1; i -= 1) {
        ctx.quadraticCurveTo(
          botX[i],
          botY[i],
          (botX[i] + botX[i - 1]) * 0.5,
          (botY[i] + botY[i - 1]) * 0.5
        );
      }
      ctx.lineTo(botX[0], botY[0]);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    };

    const drawFrame = (now) => {
      const params = getWispParams();
      const theme = getTheme();
      const isAboutStage = activeStageMode === "about-nebula";
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = activeStageMode === "dark-purple" ? "#020105" : "#05030a";
      ctx.fillRect(0, 0, width, height);

      const t = prefersReducedMotion ? 0 : now * 0.00034;
      auroraPointerX += (auroraTargetX - auroraPointerX) * 0.028;
      auroraPointerY += (auroraTargetY - auroraPointerY) * 0.028;
      const targetScroll = Math.min(260, (window.scrollY || 0) * 0.14);
      scrollDrift += (targetScroll - scrollDrift) * 0.06;

      ctx.globalCompositeOperation = "lighter";

      if (isAboutStage) {
        // Page 4 Reactive Shader: No mouse trail — the entire dark-purple background dynamically bends & illuminates with mouse
        bgMouseX += (bgMouseTargetX - bgMouseX) * 0.065;
        bgMouseY += (bgMouseTargetY - bgMouseY) * 0.065;
        bgMouseSpeed *= 0.92;

        const reactBoost = 0.72 + Math.min(0.65, params.ratio * 0.38) + bgMouseSpeed * 0.25;
        const drawPool = (cx, cy, rad, rgb, alpha) => {
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
          g.addColorStop(0, `rgba(${rgb}, ${Math.min(0.55, alpha).toFixed(3)})`);
          g.addColorStop(0.45, `rgba(${rgb}, ${(alpha * 0.42).toFixed(3)})`);
          g.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = g;
          ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
        };

        const r1 = Math.max(width, height) * 0.52;
        const r2 = Math.max(width, height) * 0.44;
        const rCursor = Math.max(width, height) * (0.34 + bgMouseSpeed * 0.06);

        // Ambient counter-parallax nebula clouds (shift opposite cursor for 3D depth)
        drawPool(
          width * (0.22 + Math.sin(t * 0.7) * 0.06) - auroraPointerX * 70,
          height * (0.28 + Math.cos(t * 0.6) * 0.05) - auroraPointerY * 45,
          r1,
          "88, 28, 135",
          0.26 * reactBoost
        );
        drawPool(
          width * (0.80 + Math.cos(t * 0.55) * 0.07) - auroraPointerX * 55,
          height * (0.68 + Math.sin(t * 0.65) * 0.06) - auroraPointerY * 40,
          r2,
          "109, 40, 217",
          0.22 * reactBoost
        );

        // Soft wide ambient illumination field centered smoothly on cursor (no trail!)
        drawPool(bgMouseX, bgMouseY, rCursor, theme.trailMid, 0.20 * reactBoost);
        drawPool(
          width - bgMouseX * 0.65,
          height - bgMouseY * 0.55,
          rCursor * 0.85,
          "76, 29, 149",
          0.16 * reactBoost
        );

        // Volumetric prism beam that pivots dynamically toward the cursor
        const beamAngle = Math.atan2(bgMouseY - height * 0.5, bgMouseX - width * 0.5) * 0.22 - 0.36;
        ctx.save();
        ctx.translate(width * 0.5 + auroraPointerX * 65, height * 0.48 + auroraPointerY * 35);
        ctx.rotate(beamAngle);
        const beamH = height * (0.20 + bgMouseSpeed * 0.06);
        const beamG = ctx.createLinearGradient(0, -beamH, 0, beamH);
        beamG.addColorStop(0, "rgba(139, 92, 246, 0)");
        beamG.addColorStop(0.5, `rgba(${theme.trailMid}, ${(0.085 * reactBoost).toFixed(3)})`);
        beamG.addColorStop(1, "rgba(139, 92, 246, 0)");
        ctx.fillStyle = beamG;
        ctx.fillRect(-width, -beamH, width * 2, beamH * 2);
        ctx.restore();
      } else {
        const isPurple = activeStageMode === "dark-purple";
        const themeBoost = 0.11 + Math.min(0.10, params.ratio * 0.06);
        drawAuroraCurtain({
          yCenter: height * 0.24 - scrollDrift * 0.35 + auroraPointerY * 18,
          bandHalf: Math.max(135, height * 0.25),
          tilt: -height * 0.12,
          amp1: height * 0.065,
          amp2: height * 0.032,
          freq1: Math.PI * 1.9,
          freq2: Math.PI * 3.1,
          phase1: t * 0.9 + auroraPointerX * 0.55,
          phase2: -t * 0.65,
          rgb: isPurple ? "76, 29, 149" : "152, 128, 94",
          peakAlpha: isPurple ? 0.16 : 0.13,
        });

        drawAuroraCurtain({
          yCenter: height * 0.50 - scrollDrift * 0.22 - auroraPointerY * 14,
          bandHalf: Math.max(145, height * 0.27),
          tilt: height * 0.14,
          amp1: height * 0.075,
          amp2: height * 0.038,
          freq1: Math.PI * 1.65,
          freq2: Math.PI * 2.8,
          phase1: -t * 0.75 + 1.4 - auroraPointerX * 0.45,
          phase2: t * 0.55 + 0.8,
          rgb: isPurple ? "109, 40, 217" : "212, 192, 158",
          peakAlpha: isPurple ? 0.12 : 0.10,
        });

        drawAuroraCurtain({
          yCenter: height * 0.70 - scrollDrift * 0.16 + auroraPointerY * 12,
          bandHalf: Math.max(135, height * 0.25),
          tilt: -height * 0.1,
          amp1: height * 0.06,
          amp2: height * 0.034,
          freq1: Math.PI * 2.1,
          freq2: Math.PI * 3.4,
          phase1: t * 0.82 + 2.9 + auroraPointerX * 0.65,
          phase2: -t * 0.48 + 1.9,
          rgb: isPurple ? "88, 28, 135" : "186, 164, 128",
          peakAlpha: themeBoost * 0.85,
        });
      }

      // 2. Soft element-reactive aurora pool (uses cached target rect + pre-rendered GPU sprite)
      if (activeInteractiveEl) {
        elementAura.x += (elementAura.tx - elementAura.x) * 0.075;
        elementAura.y += (elementAura.ty - elementAura.y) * 0.075;
        elementAura.r += (elementAura.tr - elementAura.r) * 0.075;
      }
      elementAura.alpha += (elementAura.targetAlpha - elementAura.alpha) * 0.055;

      if (elementAura.alpha > 0.01) {
        ctx.globalAlpha = 0.185 * elementAura.alpha;
        const r = elementAura.r;
        ctx.drawImage(auraSprite, elementAura.x - r, elementAura.y - r, r * 2, r * 2);
      }

      // 3. GPU-stamped wisp trail points (suppressed on Page 4 where background itself reacts dynamically)
      for (let i = trailPoints.length - 1; i >= 0; i -= 1) {
        const pt = trailPoints[i];
        const age = now - pt.born;
        if (age >= params.maxAgeMs || isAboutStage) {
          trailPoints.splice(i, 1);
          continue;
        }
        const life = 1 - age / params.maxAgeMs;
        const ease = life * life;
        const r = pt.radius + (1 - life) * (36 + params.ratio * 30);
        const a1 = Math.min(0.65, 0.32 * ease * pt.strength * params.alphaScale);
        if (a1 > 0.005) {
          ctx.globalAlpha = a1;
          ctx.drawImage(trailSprite, pt.x - r, pt.y - r, r * 2, r * 2);
        }
      }

      // 4. GPU-stamped twinkling fireflies
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const sp = sparks[i];
        const age = now - sp.born;
        if (age >= sp.lifeMs) {
          sparks.splice(i, 1);
          continue;
        }
        sp.x += sp.vx + Math.sin(age * sp.driftFreq + sp.phase) * 0.28;
        sp.y += sp.vy;
        sp.vx *= 0.985;
        sp.vy = Math.max(-1.45, sp.vy - 0.006);
        const life = 1 - age / sp.lifeMs;
        const twinkle = 0.68 + 0.32 * Math.sin(age * sp.twinkleSpeed + sp.twinklePhase);
        const alpha = life * life * 0.92 * twinkle;

        if (alpha > 0.01) {
          const drawR = sp.size * 4.0;
          ctx.globalAlpha = alpha;
          ctx.drawImage(sparkSprite, sp.x - drawR, sp.y - drawR, drawR * 2, drawR * 2);
        }
      }

      ctx.globalAlpha = 1;

      if (!document.hidden && (!prefersReducedMotion || trailPoints.length > 0 || sparks.length > 0)) {
        canvasRaf = requestAnimationFrame(drawFrame);
      } else {
        canvasRaf = null;
      }
    };

    let canvasRaf = requestAnimationFrame(drawFrame);

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && !canvasRaf) {
        canvasRaf = requestAnimationFrame(drawFrame);
      }
    });
  }

  /* 2. Liquid-Glass Specular Edge Tracking (rAF-coalesced + viewport/proximity culled) */
  function initLiquidGlass() {
    const panels = Array.from(document.querySelectorAll(".liquid-glass"));
    if (!panels.length) return;

    let cachedRects = [];
    let rectRaf = null;
    const refreshRects = () => {
      rectRaf = null;
      cachedRects = panels.map((panel) => ({
        panel,
        rect: panel.getBoundingClientRect(),
      }));
    };
    const scheduleRefreshRects = () => {
      if (!rectRaf) rectRaf = requestAnimationFrame(refreshRects);
    };
    refreshRects();
    window.addEventListener("resize", scheduleRefreshRects, { passive: true });
    window.addEventListener("scroll", scheduleRefreshRects, { passive: true });

    let pendingX = 0;
    let pendingY = 0;
    let glassRaf = null;
    const PROXIMITY_PAD = 360;

    const flushPanels = () => {
      glassRaf = null;
      const vh = window.innerHeight || 900;
      for (let i = 0; i < cachedRects.length; i += 1) {
        const { panel, rect } = cachedRects[i];
        if (!rect.width || !rect.height) continue;
        if (rect.bottom < -60 || rect.top > vh + 60) continue;
        if (
          pendingX < rect.left - PROXIMITY_PAD ||
          pendingX > rect.right + PROXIMITY_PAD ||
          pendingY < rect.top - PROXIMITY_PAD ||
          pendingY > rect.bottom + PROXIMITY_PAD
        ) {
          continue;
        }
        const px = Math.max(-25, Math.min(125, ((pendingX - rect.left) / rect.width) * 100));
        const py = Math.max(-25, Math.min(125, ((pendingY - rect.top) / rect.height) * 100));
        panel.style.setProperty("--glass-mx", `${px.toFixed(1)}%`);
        panel.style.setProperty("--glass-my", `${py.toFixed(1)}%`);
      }
    };

    const schedulePanels = (clientX, clientY) => {
      pendingX = clientX;
      pendingY = clientY;
      if (!glassRaf) glassRaf = requestAnimationFrame(flushPanels);
    };

    window.addEventListener(
      "pointermove",
      (evt) => {
        if (evt.pointerType === "touch") return;
        schedulePanels(evt.clientX, evt.clientY);
      },
      { passive: true }
    );

    window.addEventListener(
      "touchmove",
      (evt) => {
        if (!evt.touches || !evt.touches.length) return;
        schedulePanels(evt.touches[0].clientX, evt.touches[0].clientY);
      },
      { passive: true }
    );
  }

  /* 3. Interactive Mascot Eye Tracking, Blinking & Squish-Bounce Reaction */
  function initMascots() {
    let pointerX = window.innerWidth * 0.5;
    let pointerY = window.innerHeight * 0.25;
    let eyeRaf = null;
    let scheduleEyes = () => {};

    const updatePointer = (x, y) => {
      pointerX = x;
      pointerY = y;
      scheduleEyes();
    };

    window.addEventListener(
      "pointermove",
      (evt) => {
        if (evt.pointerType === "touch") return;
        updatePointer(evt.clientX, evt.clientY);
      },
      { passive: true }
    );

    window.addEventListener(
      "touchmove",
      (evt) => {
        if (!evt.touches || !evt.touches.length) return;
        updatePointer(evt.touches[0].clientX, evt.touches[0].clientY);
      },
      { passive: true }
    );

    const heroStage = document.getElementById("hero-mascot");
    const speechEl = document.getElementById("mascot-speech");
    if (heroStage && heroStage.dataset.mascotBound !== "1") {
      heroStage.dataset.mascotBound = "1";
      let squished = false;
      let bounceTimer = null;
      let speechTimer = null;
      let lastPointerRelease = 0;
      let clickCount = 0;
      let lastBanterIdx = -1;

      const isChatPage = Boolean(document.getElementById("chat-form"));
      const introPhrases = ["Hi!", "My name is Blob!"];
      const banterPhrases = [
        "Hehe, that tickles!",
        "Boop!",
        isChatPage ? "Ask me anything about KJSIT AI-DS!" : "Check out Usman's projects!",
        "Catch a butterfly for a secret...",
        "Swirl the glow for fireflies!",
        "Bouncy, right?",
        isChatPage ? "Ready to help!" : "Welcome to Usman's portfolio!",
        "Psst... double-click me too!",
      ];

      const showCuteSpeech = () => {
        if (!speechEl) return;
        let phrase;
        if (clickCount < introPhrases.length) {
          phrase = introPhrases[clickCount];
        } else {
          let nextIdx = Math.floor(Math.random() * banterPhrases.length);
          if (nextIdx === lastBanterIdx && banterPhrases.length > 1) {
            nextIdx = (nextIdx + 1) % banterPhrases.length;
          }
          lastBanterIdx = nextIdx;
          phrase = banterPhrases[nextIdx];
        }
        clickCount += 1;

        speechEl.textContent = phrase;
        speechEl.setAttribute("aria-hidden", "false");
        speechEl.classList.remove("is-visible");
        void speechEl.offsetWidth;
        speechEl.classList.add("is-visible");

        clearTimeout(speechTimer);
        speechTimer = setTimeout(() => {
          speechEl.classList.remove("is-visible");
          speechEl.setAttribute("aria-hidden", "true");
        }, 2800);
      };

      const triggerBounce = (emitBurst) => {
        squished = false;
        heroStage.classList.remove("is-squish");
        heroStage.classList.remove("is-bounce");
        void heroStage.offsetWidth;
        heroStage.classList.add("is-bounce");
        clearTimeout(bounceTimer);
        bounceTimer = setTimeout(() => {
          heroStage.classList.remove("is-bounce");
        }, 650);

        if (emitBurst) {
          showCuteSpeech();
          const r = heroStage.getBoundingClientRect();
          if (r.width) {
            emitSparkBurstAt(r.left + r.width / 2, r.top + r.height / 2, 7);
          }
        }
      };

      heroStage.addEventListener("pointerdown", () => {
        squished = true;
        heroStage.classList.remove("is-bounce");
        heroStage.classList.add("is-squish");
      });

      heroStage.addEventListener("pointerup", () => {
        if (!squished) return;
        lastPointerRelease = performance.now();
        triggerBounce(true);
      });

      const releaseSquish = () => {
        if (!squished) return;
        lastPointerRelease = performance.now();
        triggerBounce(false);
      };

      heroStage.addEventListener("pointercancel", releaseSquish);
      heroStage.addEventListener("pointerleave", releaseSquish);

      heroStage.addEventListener("click", () => {
        if (performance.now() - lastPointerRelease > 220) {
          triggerBounce(true);
        }
      });

      if (!prefersReducedMotion) {
        const scheduleBlink = () => {
          const delay = 2400 + Math.random() * 2800;
          setTimeout(() => {
            const roll = Math.random();
            if (roll < 0.2) {
              heroStage.classList.add("is-wink");
              setTimeout(() => heroStage.classList.remove("is-wink"), 220);
            } else if (roll < 0.5) {
              heroStage.classList.add("is-blinking");
              setTimeout(() => {
                heroStage.classList.remove("is-blinking");
                setTimeout(() => {
                  heroStage.classList.add("is-blinking");
                  setTimeout(() => heroStage.classList.remove("is-blinking"), 130);
                }, 110);
              }, 130);
            } else {
              heroStage.classList.add("is-blinking");
              setTimeout(() => heroStage.classList.remove("is-blinking"), 145);
            }
            scheduleBlink();
          }, delay);
        };
        scheduleBlink();
      }
    }

    const flushEyes = () => {
      eyeRaf = null;
      const orbs = document.querySelectorAll(".mascot-orb");
      for (let i = 0; i < orbs.length; i += 1) {
        const orb = orbs[i];
        const r = orb.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const maxShift = Math.max(1.8, r.width * 0.062);
        const normX = Math.max(-1, Math.min(1, (pointerX - cx) / 260));
        const normY = Math.max(-1, Math.min(1, (pointerY - cy) / 260));
        orb.style.setProperty("--eye-x", `${(normX * maxShift).toFixed(2)}px`);
        orb.style.setProperty("--eye-y", `${(normY * maxShift).toFixed(2)}px`);

        if (heroStage && heroStage.contains(orb)) {
          heroStage.style.setProperty("--ring-x", `${(normX * -3.5).toFixed(2)}px`);
          heroStage.style.setProperty("--ring-y", `${(normY * -2.6).toFixed(2)}px`);
        }
      }
    };

    scheduleEyes = () => {
      if (prefersReducedMotion || eyeRaf) return;
      eyeRaf = requestAnimationFrame(flushEyes);
    };

    scheduleEyes();
  }

  /* 4. Cohesive Liquid-Glass 3D Tilt Cards (.htg-wrap / .htg-card) */
  function initHoloCards(root = document) {
    const wraps = root.querySelectorAll(".htg-wrap");
    wraps.forEach((wrap) => {
      if (wrap.dataset.htgBound === "1") return;
      wrap.dataset.htgBound = "1";
      const card = wrap.querySelector(".htg-card");
      if (!card) return;

      const maxTilt = Number(wrap.dataset.htgTilt || 6);
      const state = {
        rx: 0, ry: 0, mx: 10, my: 90, fx: 0, fy: 0,
        tx: 0, ty: 0, tmx: 10, tmy: 90, tfx: 0, tfy: 0,
        raf: null,
      };

      const applyVars = () => {
        card.style.setProperty("--htg-rx", `${state.rx.toFixed(2)}deg`);
        card.style.setProperty("--htg-ry", `${state.ry.toFixed(2)}deg`);
        card.style.setProperty("--htg-mx", `${state.mx.toFixed(1)}%`);
        card.style.setProperty("--htg-my", `${state.my.toFixed(1)}%`);
        card.style.setProperty("--htg-fx", `${state.fx.toFixed(1)}px`);
        card.style.setProperty("--htg-fy", `${state.fy.toFixed(1)}px`);
      };

      const step = () => {
        const ease = 0.16;
        state.rx += (state.tx - state.rx) * ease;
        state.ry += (state.ty - state.ry) * ease;
        state.mx += (state.tmx - state.mx) * ease;
        state.my += (state.tmy - state.my) * ease;
        state.fx += (state.tfx - state.fx) * ease;
        state.fy += (state.tfy - state.fy) * ease;
        applyVars();

        const settled =
          Math.abs(state.tx - state.rx) < 0.04 &&
          Math.abs(state.ty - state.ry) < 0.04 &&
          Math.abs(state.tmx - state.mx) < 0.1 &&
          Math.abs(state.tmy - state.my) < 0.1;

        if (!settled) {
          state.raf = requestAnimationFrame(step);
        } else {
          state.raf = null;
        }
      };

      const schedule = () => {
        if (prefersReducedMotion) {
          state.rx = 0;
          state.ry = 0;
          state.mx = state.tmx;
          state.my = state.tmy;
          applyVars();
          return;
        }
        if (!state.raf) state.raf = requestAnimationFrame(step);
      };

      wrap.addEventListener("pointermove", (evt) => {
        const rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = Math.min(1, Math.max(0, (evt.clientX - rect.left) / rect.width));
        const py = Math.min(1, Math.max(0, (evt.clientY - rect.top) / rect.height));
        state.tx = (px - 0.5) * 2 * maxTilt;
        state.ty = (0.5 - py) * 2 * maxTilt;
        state.tmx = px * 100;
        state.tmy = py * 100;
        state.tfx = (px - 0.5) * -10;
        state.tfy = (py - 0.5) * -10;
        card.classList.add("is-active");
        schedule();
      });

      const reset = () => {
        state.tx = 0;
        state.ty = 0;
        state.tmx = 10;
        state.tmy = 90;
        state.tfx = 0;
        state.tfy = 0;
        card.classList.remove("is-active");
        schedule();
      };

      wrap.addEventListener("pointerleave", reset);
      wrap.addEventListener("blur", reset);
      wrap.addEventListener("focus", () => {
        state.tx = -3;
        state.ty = 3;
        state.tmx = 35;
        state.tmy = 28;
        schedule();
      });

      applyVars();
    });
  }

  /* 5. Remastered Faceted Pixel-Glass Butterflies (Free-Direction Flight) */
  function initButterflies() {
    const layer = document.getElementById("butterfly-layer");
    if (!layer) return;

    const createButterflyMarkup = (idx) => {
      const gradId = `bf-wing-grad-${idx}`;
      const darkId = `bf-dark-grad-${idx}`;
      const defs = `
        <defs>
          <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color: var(--wisp-accent-bright);" stop-opacity="0.96" />
            <stop offset="52%" style="stop-color: var(--wisp-accent);" stop-opacity="0.72" />
            <stop offset="100%" style="stop-color: var(--wisp-accent-deep);" stop-opacity="0.34" />
          </linearGradient>
          <linearGradient id="${darkId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.92" />
            <stop offset="100%" stop-color="#7dd3fc" stop-opacity="0.86" />
          </linearGradient>
        </defs>
      `;

      const coreBody = `
        <polygon points="18,9.2 19.3,16 18,24.6 16.7,16" fill="#0369a1" stroke="var(--wisp-accent-bright)" stroke-width="0.9" stroke-linejoin="miter" />
        <rect x="17.1" y="13.2" width="1.8" height="2.4" fill="#e0f2fe" opacity="0.95" />
        <polyline points="17.2,10.2 14.8,6.8 13.6,6.8" stroke="#0284c7" stroke-width="0.85" stroke-linejoin="miter" />
        <polyline points="18.8,10.2 21.2,6.8 22.4,6.8" stroke="#0284c7" stroke-width="0.85" stroke-linejoin="miter" />
      `;

      const variant = idx % 4;
      if (variant === 0) {
        // Prism Swallowtail
        return `
          <svg class="butterfly-svg" viewBox="0 0 36 34" fill="none" aria-hidden="true">
            ${defs}
            <g class="wing-left">
              <polygon points="17,15.5 3.2,7.2 5.4,15.8 11.8,17.8" fill="url(#${darkId})" stroke="var(--wisp-accent-bright)" stroke-width="0.9" stroke-linejoin="miter" />
              <polygon points="17,15.5 3.2,7.2 10.6,12.2 16.4,15.5" fill="url(#${gradId})" opacity="0.86" />
              <polygon points="17,17.6 7.4,18.6 8.2,27.8 12.2,24.2 15.8,21.5" fill="url(#${darkId})" stroke="var(--wisp-accent)" stroke-width="0.85" stroke-linejoin="miter" />
              <polygon points="16.2,18.2 9.4,19.4 10.2,24.4 14.8,21.2" fill="url(#${gradId})" opacity="0.56" />
              <rect x="4.8" y="8.6" width="1.7" height="1.7" fill="var(--wisp-accent-bright)" />
              <rect x="8.2" y="26.4" width="1.5" height="1.5" fill="var(--wisp-accent)" />
            </g>
            <g class="wing-right">
              <polygon points="19,15.5 32.8,7.2 30.6,15.8 24.2,17.8" fill="url(#${darkId})" stroke="var(--wisp-accent-bright)" stroke-width="0.9" stroke-linejoin="miter" />
              <polygon points="19,15.5 32.8,7.2 25.4,12.2 19.6,15.5" fill="url(#${gradId})" opacity="0.86" />
              <polygon points="19,17.6 28.6,18.6 27.8,27.8 23.8,24.2 20.2,21.5" fill="url(#${darkId})" stroke="var(--wisp-accent)" stroke-width="0.85" stroke-linejoin="miter" />
              <polygon points="19.8,18.2 26.6,19.4 25.8,24.4 21.2,21.2" fill="url(#${gradId})" opacity="0.56" />
              <rect x="29.5" y="8.6" width="1.7" height="1.7" fill="var(--wisp-accent-bright)" />
              <rect x="26.3" y="26.4" width="1.5" height="1.5" fill="var(--wisp-accent)" />
            </g>
            ${coreBody}
          </svg>
        `;
      }

      if (variant === 1) {
        // Glass Morpho
        return `
          <svg class="butterfly-svg" viewBox="0 0 36 34" fill="none" aria-hidden="true">
            ${defs}
            <g class="wing-left">
              <polygon points="17.2,14.8 4.4,6.4 3.2,14.4 7.8,17.8 17.2,17.2" fill="url(#${gradId})" stroke="var(--wisp-accent-bright)" stroke-width="0.95" stroke-linejoin="miter" />
              <polygon points="15.8,15.2 6.8,9.2 6.4,14.2 11.4,16.4" fill="url(#${darkId})" stroke="var(--wisp-accent)" stroke-width="0.6" stroke-linejoin="miter" />
              <polygon points="17.2,17.6 7.8,18.8 10.6,26.6 15.6,24.4" fill="url(#${darkId})" stroke="var(--wisp-accent)" stroke-width="0.85" stroke-linejoin="miter" />
              <polygon points="16,18.4 10.2,19.6 12,24.2" fill="url(#${gradId})" opacity="0.72" />
              <rect x="4.6" y="7.6" width="1.6" height="1.6" fill="#ffffff" opacity="0.88" />
            </g>
            <g class="wing-right">
              <polygon points="18.8,14.8 31.6,6.4 32.8,14.4 28.2,17.8 18.8,17.2" fill="url(#${gradId})" stroke="var(--wisp-accent-bright)" stroke-width="0.95" stroke-linejoin="miter" />
              <polygon points="20.2,15.2 29.2,9.2 29.6,14.2 24.6,16.4" fill="url(#${darkId})" stroke="var(--wisp-accent)" stroke-width="0.6" stroke-linejoin="miter" />
              <polygon points="18.8,17.6 28.2,18.8 25.4,26.6 20.4,24.4" fill="url(#${darkId})" stroke="var(--wisp-accent)" stroke-width="0.85" stroke-linejoin="miter" />
              <polygon points="20,18.4 25.8,19.6 24,24.2" fill="url(#${gradId})" opacity="0.72" />
              <rect x="29.8" y="7.6" width="1.6" height="1.6" fill="#ffffff" opacity="0.88" />
            </g>
            ${coreBody}
          </svg>
        `;
      }

      if (variant === 2) {
        // Pixel Dart
        return `
          <svg class="butterfly-svg" viewBox="0 0 36 34" fill="none" aria-hidden="true">
            ${defs}
            <g class="wing-left">
              <polygon points="17.2,14.5 3.8,9.8 6.8,17.2 17.2,16.8" fill="url(#${darkId})" stroke="var(--wisp-accent-bright)" stroke-width="0.95" stroke-linejoin="miter" />
              <polygon points="16.4,15.2 6.8,11.6 8.8,16.2" fill="url(#${gradId})" opacity="0.88" />
              <polygon points="17.2,17.4 9.2,18.2 11.4,25.2 16.4,21.6" fill="url(#${darkId})" stroke="var(--wisp-accent)" stroke-width="0.85" stroke-linejoin="miter" />
              <rect x="2.6" y="8.2" width="1.8" height="1.8" fill="var(--wisp-accent-bright)" />
              <rect x="4.8" y="6.6" width="1.5" height="1.5" fill="var(--wisp-accent)" opacity="0.85" />
              <rect x="9.6" y="23.4" width="1.5" height="1.5" fill="var(--wisp-accent-bright)" />
            </g>
            <g class="wing-right">
              <polygon points="18.8,14.5 32.2,9.8 29.2,17.2 18.8,16.8" fill="url(#${darkId})" stroke="var(--wisp-accent-bright)" stroke-width="0.95" stroke-linejoin="miter" />
              <polygon points="19.6,15.2 29.2,11.6 27.2,16.2" fill="url(#${gradId})" opacity="0.88" />
              <polygon points="18.8,17.4 26.8,18.2 24.6,25.2 19.6,21.6" fill="url(#${darkId})" stroke="var(--wisp-accent)" stroke-width="0.85" stroke-linejoin="miter" />
              <rect x="31.6" y="8.2" width="1.8" height="1.8" fill="var(--wisp-accent-bright)" />
              <rect x="29.7" y="6.6" width="1.5" height="1.5" fill="var(--wisp-accent)" opacity="0.85" />
              <rect x="24.9" y="23.4" width="1.5" height="1.5" fill="var(--wisp-accent-bright)" />
            </g>
            ${coreBody}
          </svg>
        `;
      }

      // Variant 3: Faceted Monarch
      return `
        <svg class="butterfly-svg" viewBox="0 0 36 34" fill="none" aria-hidden="true">
          ${defs}
          <g class="wing-left">
            <polygon points="17.2,15.4 4.8,6.8 3.8,12.2 6.8,17.6 17.2,17" fill="url(#${darkId})" stroke="var(--wisp-accent-bright)" stroke-width="0.9" stroke-linejoin="miter" />
            <polygon points="16.4,15.8 7.2,9.6 8.4,15.6" fill="url(#${gradId})" opacity="0.78" />
            <polygon points="17.2,17.6 8.6,18.6 10.4,24.8 14.8,26.2 16.8,20.8" fill="url(#${gradId})" opacity="0.65" stroke="var(--wisp-accent-bright)" stroke-width="0.8" stroke-linejoin="miter" />
            <rect x="5.4" y="12.2" width="1.5" height="1.5" fill="#ffffff" opacity="0.85" />
          </g>
          <g class="wing-right">
            <polygon points="18.8,15.4 31.2,6.8 32.2,12.2 29.2,17.6 18.8,17" fill="url(#${darkId})" stroke="var(--wisp-accent-bright)" stroke-width="0.9" stroke-linejoin="miter" />
            <polygon points="19.6,15.8 28.8,9.6 27.6,15.6" fill="url(#${gradId})" opacity="0.78" />
            <polygon points="18.8,17.6 27.4,18.6 25.6,24.8 21.2,26.2 19.2,20.8" fill="url(#${gradId})" opacity="0.65" stroke="var(--wisp-accent-bright)" stroke-width="0.8" stroke-linejoin="miter" />
            <rect x="29.1" y="12.2" width="1.5" height="1.5" fill="#ffffff" opacity="0.85" />
          </g>
          ${coreBody}
        </svg>
      `;
    };

    const specs = [
      { ax: 0.14, ay: 0.18, angle: 34, scale: 1.08, flapSpeed: 0.015 },
      { ax: 0.86, ay: 0.21, angle: -42, scale: 0.96, flapSpeed: 0.017 },
      { ax: 0.10, ay: 0.79, angle: 56, scale: 0.88, flapSpeed: 0.019 },
      { ax: 0.90, ay: 0.74, angle: -64, scale: 1.00, flapSpeed: 0.014 },
    ];

    const pickOpenWaypoint = (idx, vw, vh, excludeRect) => {
      const isNarrow = vw < 768;
      for (let attempt = 0; attempt < 10; attempt += 1) {
        let tx;
        let ty;
        if (isNarrow) {
          if (idx < 2) {
            tx = vw * (0.08 + Math.random() * 0.84);
            ty = vh * (0.10 + Math.random() * 0.14);
          } else {
            tx = vw * (0.08 + Math.random() * 0.84);
            ty = vh * (0.83 + Math.random() * 0.10);
          }
        } else {
          const lane = Math.floor(Math.random() * 4);
          if (lane === 0) {
            // Hero upper sky
            tx = vw * (0.07 + Math.random() * 0.86);
            ty = vh * (0.11 + Math.random() * 0.18);
          } else if (lane === 1) {
            // Left ambient gutter
            tx = vw * (0.04 + Math.random() * 0.12);
            ty = vh * (0.18 + Math.random() * 0.68);
          } else if (lane === 2) {
            // Right ambient gutter
            tx = vw * (0.84 + Math.random() * 0.12);
            ty = vh * (0.18 + Math.random() * 0.68);
          } else {
            // Lower ambient sky
            tx = vw * (0.08 + Math.random() * 0.84);
            ty = vh * (0.76 + Math.random() * 0.14);
          }
        }

        if (
          excludeRect &&
          tx > excludeRect.left - 18 &&
          tx < excludeRect.right + 18 &&
          ty > excludeRect.top - 18 &&
          ty < excludeRect.bottom + 18
        ) {
          continue;
        }
        return { x: tx, y: ty };
      }

      return {
        x: vw * (idx % 2 === 0 ? 0.10 : 0.90),
        y: vh * (idx < 2 ? 0.16 : 0.85),
      };
    };

    const butterflies = specs.map((spec, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "butterfly-btn";
      btn.setAttribute("aria-label", "Open hidden wisp controls");
      btn.title = "Customize background wisp";
      btn.innerHTML = createButterflyMarkup(idx);

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const wp = pickOpenWaypoint(idx, vw, vh, null);
      const state = {
        btn,
        idx,
        x: vw * spec.ax,
        y: vh * spec.ay,
        vx: Math.cos(((spec.angle - 90) * Math.PI) / 180) * 0.5,
        vy: Math.sin(((spec.angle - 90) * Math.PI) / 180) * 0.5,
        angle: spec.angle,
        scale: spec.scale,
        flapSpeed: spec.flapSpeed,
        wingPhase: Math.random() * Math.PI * 2,
        wingMode: "flap",
        modeUntil: performance.now() + 2600 + Math.random() * 2400,
        targetX: wp.x,
        targetY: wp.y,
        nextTargetAt: performance.now() + 4500 + Math.random() * 3500,
        swayPhase: Math.random() * Math.PI * 2,
        scootUntil: 0,
      };

      btn.addEventListener("click", (evt) => {
        evt.stopPropagation();
        const r = btn.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        emitSparkBurstAt(cx, cy, 14);
        const curVw = window.innerWidth;
        const curVh = window.innerHeight;
        const panelEl = document.querySelector(".assistant-window") || document.querySelector(".about-panel");
        const panelRect = panelEl ? panelEl.getBoundingClientRect() : null;
        const nextWp = pickOpenWaypoint(idx, curVw, curVh, panelRect);
        state.targetX = nextWp.x;
        state.targetY = nextWp.y;
        state.scootUntil = performance.now() + 1100;
        state.wingMode = "flap";
        revealWispDock("intensity");
      });

      layer.appendChild(btn);
      return state;
    });

    const placeButterfly = (bf, x, y, deg, wingDeg) => {
      bf.btn.style.transform = `translate3d(${(x - 21).toFixed(1)}px, ${(y - 21).toFixed(1)}px, 0) rotate(${deg.toFixed(1)}deg) scale(${bf.scale})`;
      bf.btn.style.setProperty("--wing-deg", `${wingDeg.toFixed(1)}deg`);
    };

    if (prefersReducedMotion) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      butterflies.forEach((bf, i) => {
        const yMobile = i >= 2 ? vh * 0.87 : vh * specs[i].ay;
        placeButterfly(bf, vw * specs[i].ax, vw < 768 ? yMobile : vh * specs[i].ay, specs[i].angle, 20);
      });
      return;
    }

    let mouseX = -9999;
    let mouseY = -9999;
    let mouseActive = false;

    window.addEventListener(
      "pointermove",
      (evt) => {
        if (evt.pointerType === "touch") return;
        mouseX = evt.clientX;
        mouseY = evt.clientY;
        mouseActive = true;
      },
      { passive: true }
    );
    window.addEventListener("pointerleave", () => {
      mouseActive = false;
    });
    window.addEventListener("blur", () => {
      mouseActive = false;
    });

    let cachedPanelRect = null;
    const refreshPanelRect = () => {
      const panelEl = document.querySelector(".assistant-window") || document.querySelector(".about-panel");
      cachedPanelRect = panelEl ? panelEl.getBoundingClientRect() : null;
    };
    refreshPanelRect();
    window.addEventListener("resize", refreshPanelRect, { passive: true });
    window.addEventListener("scroll", refreshPanelRect, { passive: true });

    let prevTime = performance.now();
    let butterflyRaf = null;
    const animateButterflies = (now) => {
      if (document.hidden) {
        butterflyRaf = null;
        return;
      }
      const dt = Math.min(48, Math.max(8, now - prevTime));
      prevTime = now;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const panelRect = cachedPanelRect;
      const t = now * 0.001;

      butterflies.forEach((bf) => {
        const dx = bf.targetX - bf.x;
        const dy = bf.targetY - bf.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 36 || now >= bf.nextTargetAt) {
          const wp = pickOpenWaypoint(bf.idx, vw, vh, panelRect);
          bf.targetX = wp.x;
          bf.targetY = wp.y;
          bf.nextTargetAt = now + 4800 + Math.random() * 3400;
        }

        const isScooting = now < bf.scootUntil;
        const maxSpeed = isScooting ? 2.4 : bf.wingMode === "glide" ? 0.62 : 0.82;

        if (dist > 1) {
          const ux = dx / dist;
          const uy = dy / dist;
          const perpX = -uy;
          const perpY = ux;
          const sway = Math.sin(t * 2.1 + bf.swayPhase) * 0.022;
          const steerForce = isScooting ? 0.095 : 0.024;
          bf.vx += ux * steerForce + perpX * sway;
          bf.vy += uy * steerForce + perpY * sway;
        }

        if (mouseActive) {
          const mdx = bf.x - mouseX;
          const mdy = bf.y - mouseY;
          const mDist = Math.hypot(mdx, mdy);
          const avoidOuter = 125;
          const avoidInner = 26;
          if (mDist > avoidInner && mDist < avoidOuter) {
            const falloff = 1 - (mDist - avoidInner) / (avoidOuter - avoidInner);
            const innerEase = Math.min(1, (mDist - avoidInner) / 28);
            const nudge = 0.042 * falloff * innerEase;
            bf.vx += (mdx / mDist) * nudge;
            bf.vy += (mdy / mDist) * nudge;
            if (bf.wingMode === "glide" && falloff > 0.35 && !isScooting) {
              bf.wingMode = "flap";
              bf.modeUntil = now + 1600;
            }
          }
        }

        bf.vx *= 0.965;
        bf.vy *= 0.965;
        const speed = Math.hypot(bf.vx, bf.vy);
        if (speed > maxSpeed) {
          bf.vx = (bf.vx / speed) * maxSpeed;
          bf.vy = (bf.vy / speed) * maxSpeed;
        }

        const frameScale = dt / 16.67;
        bf.x = Math.max(28, Math.min(vw - 28, bf.x + bf.vx * frameScale));
        bf.y = Math.max(28, Math.min(vh - 28, bf.y + bf.vy * frameScale));

        if (speed > 0.08) {
          const desiredAngle = (Math.atan2(bf.vy, bf.vx) * 180) / Math.PI + 90;
          const diff = ((desiredAngle - bf.angle + 540) % 360) - 180;
          bf.angle += diff * 0.11;
        }

        if (!isScooting && now >= bf.modeUntil) {
          bf.wingMode = bf.wingMode === "flap" ? "glide" : "flap";
          bf.modeUntil = now + (bf.wingMode === "flap" ? 2200 + Math.random() * 2600 : 850 + Math.random() * 950);
        }

        let wingDeg;
        if (bf.wingMode === "glide" && !isScooting) {
          bf.wingPhase += dt * 0.004;
          wingDeg = 19 + Math.sin(bf.wingPhase) * 5;
        } else {
          const rate = isScooting ? bf.flapSpeed * 1.9 : bf.flapSpeed;
          bf.wingPhase += dt * rate;
          wingDeg = 37 + Math.sin(bf.wingPhase) * 31;
        }

        placeButterfly(bf, bf.x, bf.y, bf.angle, wingDeg);
      });

      butterflyRaf = requestAnimationFrame(animateButterflies);
    };

    butterflyRaf = requestAnimationFrame(animateButterflies);

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && !butterflyRaf) {
        prevTime = performance.now();
        butterflyRaf = requestAnimationFrame(animateButterflies);
      }
    });
  }

  /* 6. Hidden-Until-Discovered Wisp Easter Egg Dock (Intensity + Color) */
  function initWispSlider() {
    const dock = document.getElementById("wisp-egg-dock");
    const toggleBtn = document.getElementById("wisp-toggle-btn");
    const colorBtn = document.getElementById("wisp-color-btn");
    const closeBtn = document.getElementById("wisp-close-btn");
    const popover = document.getElementById("wisp-popover");
    const colorPopover = document.getElementById("wisp-color-popover");
    const colorLabel = document.getElementById("wisp-color-label");
    const swatchButtons = Array.from(document.querySelectorAll(".wisp-swatch"));
    const sliderRoot = document.getElementById("wisp-slider-root");
    const rangeInput = document.getElementById("wisp-range");
    const valueLabel = document.getElementById("wisp-value-label");
    const heroMascot = document.getElementById("hero-mascot");

    if (!dock || !toggleBtn || !popover || !sliderRoot || !rangeInput || !valueLabel) return;

    let lastVal = wispLevel;
    let bounceTimer = null;

    const applyColorSelection = (key, emitSpark = false, triggerEl = null) => {
      const theme = applyThemeCssVars(key);
      if (colorLabel) colorLabel.textContent = theme.label;

      swatchButtons.forEach((btn) => {
        const selected = btn.dataset.wispColor === wispColor;
        btn.classList.toggle("is-selected", selected);
        btn.setAttribute("aria-pressed", selected ? "true" : "false");
      });

      try {
        sessionStorage.setItem(WISP_COLOR_STORAGE_KEY, wispColor);
      } catch {
        // Ignore storage restrictions
      }

      if (emitSpark && triggerEl) {
        const r = triggerEl.getBoundingClientRect();
        if (r.width) {
          emitSparkBurstAt(r.left + r.width / 2, r.top + r.height / 2, 12);
        }
      }
    };

    const applySliderVisuals = (val, emitPulse = false) => {
      const clamped = Math.max(0, Math.min(100, Math.round(Number(val) || 0)));
      wispLevel = clamped;
      rangeInput.value = String(clamped);
      valueLabel.textContent = `${clamped}%`;

      // Map 0..100 into liquid fill curve (matches CSS slider-complete / slider-liquid)
      const liquid = clamped <= 10 ? clamped * 6 : clamped >= 90 ? 60 + (clamped - 90) * 4 : 60;
      const delta = Math.min(4, Math.abs(clamped - lastVal) * 0.28);
      sliderRoot.style.setProperty("--slider-complete", String(clamped));
      sliderRoot.style.setProperty("--slider-liquid", String(liquid));
      sliderRoot.style.setProperty("--delta", delta.toFixed(2));
      lastVal = clamped;

      try {
        sessionStorage.setItem(WISP_STORAGE_KEY, String(clamped));
      } catch {
        // Ignore storage restrictions
      }

      if (clamped === 100 || clamped === 0) {
        sliderRoot.dataset.bounce = clamped === 100 ? "top" : "bottom";
        clearTimeout(bounceTimer);
        bounceTimer = setTimeout(() => {
          delete sliderRoot.dataset.bounce;
        }, 360);
      }

      if (emitPulse) {
        const r = popover.getBoundingClientRect();
        if (r.width) {
          emitWispPulse(r.left + (r.width * clamped) / 100, r.top + r.height * 0.5);
        }
      }
    };

    const setActivePane = (pane) => {
      const showIntensity = pane === "intensity";
      const showColor = pane === "color";
      popover.classList.toggle("hidden", !showIntensity);
      toggleBtn.setAttribute("aria-expanded", showIntensity ? "true" : "false");
      if (colorPopover && colorBtn) {
        colorPopover.classList.toggle("hidden", !showColor);
        colorBtn.setAttribute("aria-expanded", showColor ? "true" : "false");
      }
    };

    revealWispDock = (pane = "intensity") => {
      dock.classList.remove("hidden");
      setActivePane(pane);
    };

    toggleBtn.addEventListener("click", () => {
      const isHidden = popover.classList.contains("hidden");
      setActivePane(isHidden ? "intensity" : "none");
    });

    if (colorBtn && colorPopover) {
      colorBtn.addEventListener("click", () => {
        const isHidden = colorPopover.classList.contains("hidden");
        setActivePane(isHidden ? "color" : "none");
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        setActivePane("none");
        dock.classList.add("hidden");
      });
    }

    swatchButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextColor = btn.dataset.wispColor || "violet";
        applyColorSelection(nextColor, true, btn);
      });
    });

    if (heroMascot) {
      heroMascot.addEventListener("dblclick", () => {
        if (dock.classList.contains("hidden")) {
          revealWispDock("intensity");
        } else {
          setActivePane("none");
          dock.classList.add("hidden");
        }
      });
    }

    document.addEventListener("keydown", (evt) => {
      if (evt.key !== "Escape") return;
      const intensityOpen = !popover.classList.contains("hidden");
      const colorOpen = colorPopover && !colorPopover.classList.contains("hidden");
      if (intensityOpen || colorOpen) {
        setActivePane("none");
      } else if (!dock.classList.contains("hidden")) {
        dock.classList.add("hidden");
      }
    });

    rangeInput.addEventListener("pointerdown", () => {
      sliderRoot.dataset.active = "true";
    });
    const endDrag = () => {
      delete sliderRoot.dataset.active;
      sliderRoot.style.setProperty("--delta", "0");
    };
    rangeInput.addEventListener("pointerup", endDrag);
    rangeInput.addEventListener("pointercancel", endDrag);
    rangeInput.addEventListener("blur", endDrag);

    rangeInput.addEventListener("input", () => {
      applySliderVisuals(rangeInput.value, true);
    });
    rangeInput.addEventListener("change", () => {
      applySliderVisuals(rangeInput.value, true);
    });

    applyColorSelection(wispColor, false, null);
    applySliderVisuals(wispLevel, false);
  }

  /* 7. Editorial Leather Hero Scroll Wipe, Mouse Parallax & One-Page Jump Nav */
  function initEditorialHero() {
    const heroRunway = document.getElementById("hero-runway");
    const curtain = document.getElementById("editorial-hero");
    const aboutWorld = document.getElementById("about-world");
    const showcaseRunway = document.getElementById("showcase-arc");
    if (!curtain) return;

    if (heroRunway) {
      let heroRaf = null;
      const updateHeroWipe = () => {
        heroRaf = null;
        const rect = heroRunway.getBoundingClientRect();
        const vh = window.innerHeight || 900;
        // Full-bleed at scrollY=0 (ZERO cut at rest!); soft halftone dot-dissolve rises ONLY after scrolling
        const raw = Math.max(0, Math.min(1, -rect.top / (vh * 1.0)));
        curtain.style.setProperty("--hero-wipe", (raw * 0.24).toFixed(4));
        // Ease heroEdge down fast enough on initial scroll so micro-dots always reach 0% alpha before bottom border
        const heroEdge = 104 - raw * 38;
        curtain.style.setProperty("--hero-edge", `${heroEdge.toFixed(2)}%`);
        curtain.classList.toggle("is-mask-active", raw > 0.015 && raw < 0.99);
        curtain.classList.toggle("is-cleared", rect.bottom <= 0);
      };
      const schedHero = () => {
        if (!heroRaf) heroRaf = requestAnimationFrame(updateHeroWipe);
      };
      updateHeroWipe();
      window.addEventListener("scroll", schedHero, { passive: true });
      window.addEventListener("resize", schedHero, { passive: true });
    }

    const cueBtn = document.getElementById("editorial-scroll-cue");
    if (cueBtn && aboutWorld) {
      cueBtn.addEventListener("click", () => {
        const y = aboutWorld.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: Math.max(0, y - 8), behavior: "smooth" });
      });
    }

    // One-page smooth jump links (hero / projects / renders) — unified sticky runway on desktop & mobile
    document.querySelectorAll("[data-jump]").forEach((link) => {
      link.addEventListener("click", (evt) => {
        evt.preventDefault();
        const target = link.getAttribute("data-jump");
        if (target === "hero") {
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
        if (!showcaseRunway) return;
        const runwayTop = showcaseRunway.getBoundingClientRect().top + window.scrollY;
        const totalScrollable = Math.max(1, showcaseRunway.offsetHeight - window.innerHeight);
        if (target === "projects") {
          window.scrollTo({ top: runwayTop + totalScrollable * 0.05, behavior: "smooth" });
        } else if (target === "renders") {
          window.scrollTo({ top: runwayTop + totalScrollable * 0.72, behavior: "smooth" });
        }
      });
    });

    if (prefersReducedMotion) return;

    let px = 0;
    let py = 0;
    let tx = 0;
    let ty = 0;
    let pRaf = null;

    const stepParallax = () => {
      px += (tx - px) * 0.09;
      py += (ty - py) * 0.09;
      curtain.style.setProperty("--hero-px", `${px.toFixed(2)}px`);
      curtain.style.setProperty("--hero-py", `${py.toFixed(2)}px`);
      if (Math.abs(tx - px) > 0.06 || Math.abs(ty - py) > 0.06) {
        pRaf = requestAnimationFrame(stepParallax);
      } else {
        pRaf = null;
      }
    };

    window.addEventListener(
      "pointermove",
      (evt) => {
        if (evt.pointerType === "touch") return;
        if (curtain.classList.contains("is-cleared")) return;
        const nx = evt.clientX / Math.max(1, window.innerWidth) - 0.5;
        const ny = evt.clientY / Math.max(1, window.innerHeight) - 0.5;
        tx = nx * -16;
        ty = ny * -8;
        if (!pRaf) pRaf = requestAnimationFrame(stepParallax);
      },
      { passive: true }
    );
  }

  /* 8. Dark Pebbled-Leather Orbital Scroll Showcase (Projects & Digital Art) */
  function initOrbitalShowcase() {
    const runway = document.getElementById("showcase-arc");
    const leftArc = document.getElementById("showcase-left-arc");
    const rightArc = document.getElementById("showcase-right-arc");
    const dotsWrap = document.getElementById("showcase-dots");
    if (!runway || !leftArc || !rightArc || !dotsWrap) return;

    const sticky = runway.querySelector(".showcase-sticky");
    const counterEl = document.getElementById("showcase-counter");
    const titleEl = document.getElementById("showcase-title");
    const subtitleEl = document.getElementById("showcase-subtitle");
    const ctaEl = document.getElementById("showcase-cta");
    const blTitleEl = document.getElementById("showcase-bl-title");
    const blDescEl = document.getElementById("showcase-bl-desc");

    const TOOL_ICONS = {
      PyTorch: `<svg viewBox="0 0 24 24" fill="none"><path d="M16.95 7.05a7 7 0 1 1-9.9 0l4.95-4.95v3.2L8.75 8.55a4.6 4.6 0 1 0 6.5 0l1.7-1.5Z" fill="#EE4C2C"/><circle cx="15.3" cy="5.4" r="1.4" fill="#FF8A65"/></svg>`,
      React: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="2.1" fill="#61DAFB"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" stroke="#61DAFB" stroke-width="1.4"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" stroke="#61DAFB" stroke-width="1.4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" stroke="#61DAFB" stroke-width="1.4" transform="rotate(120 12 12)"/></svg>`,
      TypeScript: `<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#3178C6"/><path d="M7 11.2h5.2v1.6h-1.8v5.7H8.8v-5.7H7v-1.6Zm9.2 1.4c-.9 0-1.4.35-1.4.95 0 .6.45.85 1.55 1.15 1.55.4 2.45 1.05 2.45 2.45 0 1.6-1.25 2.6-3.15 2.6-1.2 0-2.3-.35-3-.95l.85-1.35c.6.48 1.35.8 2.15.8.95 0 1.5-.38 1.5-.98 0-.62-.42-.9-1.55-1.2-1.5-.38-2.4-1.05-2.4-2.38 0-1.5 1.2-2.54 3-2.54 1.05 0 1.95.28 2.6.75l-.75 1.35c-.55-.38-1.18-.6-1.9-.6Z" fill="#FFFFFF"/></svg>`,
      Vite: `<svg viewBox="0 0 24 24" fill="none"><path d="M21 5.2L12.5 20.6a.6.6 0 0 1-1 0L3 5.2a.6.6 0 0 1 .64-.88l8.36 1.5 8.36-1.5A.6.6 0 0 1 21 5.2Z" fill="#7C3AED"/><path d="M21 5.2L12 6.8V21a.6.6 0 0 0 .5-.4L21 5.2Z" fill="#38BDF8" fill-opacity="0.72"/><path d="M16.2 2.4L9.7 3.7l-.5 6.8 3-.7-.8 4.4 2.5-.6-1.1 5 5.4-9.8-3.1.8 1.1-7.2Z" fill="#FACC15"/></svg>`,
      Python: `<svg viewBox="0 0 24 24" fill="none"><path d="M11.9 2.5c-4.4 0-4.1 1.9-4.1 1.9v2h4.2v.6H6.1S3 6.6 3 11.1s2.7 4.3 2.7 4.3h1.6v-2.1s-.1-2.7 2.6-2.7h4.5s2.5 0 2.5-2.4V4.9s.4-2.4-5-2.4Zm-2.3 1.4a.85.85 0 1 1 0 1.7.85.85 0 0 1 0-1.7Z" fill="#38BDF8"/><path d="M12.1 21.5c4.4 0 4.1-1.9 4.1-1.9v-2H12v-.6h5.9s3.1.4 3.1-4.1-2.7-4.3-2.7-4.3h-1.6v2.1s.1 2.7-2.6 2.7H9.6s-2.5 0-2.5 2.4v3.3s-.4 2.4 5 2.4Zm2.3-1.4a.85.85 0 1 1 0-1.7.85.85 0 0 1 0 1.7Z" fill="#FACC15"/></svg>`,
      OpenCV: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 3.2a4.1 4.1 0 1 0 3.55 6.15l-1.8-1.04a2.05 2.05 0 1 1-3.5 0l-1.8 1.04A4.1 4.1 0 0 0 12 3.2Z" fill="#EF4444"/><path d="M6.8 12.2a4.1 4.1 0 1 0 3.55 6.15l-1.8-1.04a2.05 2.05 0 1 1 0-2.05l1.8-1.04A4.1 4.1 0 0 0 6.8 12.2Z" fill="#22C55E"/><path d="M17.2 12.2a4.1 4.1 0 1 1-3.55 6.15l1.8-1.04a2.05 2.05 0 1 0 0-2.05l-1.8-1.04a4.1 4.1 0 0 1 3.55-2.02Z" fill="#3B82F6"/></svg>`,
      PyQt5: `<svg viewBox="0 0 24 24" fill="none"><path d="M4.5 5.5L8 3h11.5v13.5L16 19.5H4.5V5.5Z" fill="#22C55E" fill-opacity="0.2" stroke="#4ADE80" stroke-width="1.6"/><text x="12" y="13.8" text-anchor="middle" font-size="7.5" font-weight="800" fill="#86EFAC" font-family="sans-serif">Qt5</text></svg>`,
      "C++": `<svg viewBox="0 0 24 24" fill="none"><polygon points="12 2.2 20.5 7.1 20.5 16.9 12 21.8 3.5 16.9 3.5 7.1" fill="#2563EB" fill-opacity="0.26" stroke="#60A5FA" stroke-width="1.5"/><text x="12" y="14.7" text-anchor="middle" font-size="7.6" font-weight="800" fill="#DBEAFE" font-family="sans-serif">C++</text></svg>`,
      ESP32: `<svg viewBox="0 0 24 24" fill="none"><rect x="6" y="6" width="12" height="12" rx="2.5" fill="#0EA5E9" fill-opacity="0.22" stroke="#38BDF8" stroke-width="1.6"/><rect x="9.5" y="9.5" width="5" height="5" rx="1" fill="#7DD3FC"/><path d="M9 2.5V6M12 2.5V6M15 2.5V6M9 18v3.5M12 18v3.5M15 18v3.5M2.5 9H6M2.5 12H6M2.5 15H6M18 9h3.5M18 12h3.5M18 15h3.5" stroke="#7DD3FC" stroke-width="1.4" stroke-linecap="round"/></svg>`,
      "Wi-Fi": `<svg viewBox="0 0 24 24" fill="none" stroke="#34D399" stroke-width="2" stroke-linecap="round"><path d="M3.5 10.5a13 13 0 0 1 17 0"/><path d="M7.2 14.2a8 8 0 0 1 9.6 0"/><circle cx="12" cy="18.2" r="1.4" fill="#34D399" stroke="none"/></svg>`,
      JavaScript: `<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#FACC15"/><text x="14.2" y="17.8" text-anchor="middle" font-size="9.5" font-weight="900" fill="#181614" font-family="sans-serif">JS</text></svg>`,
      BM25: `<svg viewBox="0 0 24 24" fill="none"><circle cx="10.5" cy="10.5" r="6.5" fill="#38BDF8" fill-opacity="0.18" stroke="#7DD3FC" stroke-width="1.8"/><path d="M15.6 15.6L20.5 20.5" stroke="#BAE6FD" stroke-width="2.2" stroke-linecap="round"/><path d="M8.2 10.5h4.6M10.5 8.2v4.6" stroke="#E0F2FE" stroke-width="1.6" stroke-linecap="round"/></svg>`,
      OCR: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" stroke="#FBBF24" stroke-width="1.8" stroke-linecap="round"/><path d="M7 10h10M7 14h6.5" stroke="#FEF08A" stroke-width="1.7" stroke-linecap="round"/></svg>`,
      CAD: `<svg viewBox="0 0 24 24" fill="none"><polygon points="12 2.5 20.5 7.4 20.5 16.6 12 21.5 3.5 16.6 3.5 7.4" fill="#38BDF8" fill-opacity="0.16" stroke="#38BDF8" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 12l8.5-4.6M12 12v9.5M12 12L3.5 7.4" stroke="#BAE6FD" stroke-width="1.4"/></svg>`,
      Blender: `<svg viewBox="0 0 24 24" fill="none"><path d="M11.6 4.8l5.6 4.2a5.8 5.8 0 1 1-9.3 6.2l-3.8 2.6" stroke="#FB923C" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.2 11.4h6.2" stroke="#FB923C" stroke-width="2.2" stroke-linecap="round"/><circle cx="14.1" cy="13.8" r="2.6" fill="#38BDF8" stroke="#FFFFFF" stroke-width="1.3"/></svg>`,
      Unreal: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.2" fill="#FFFFFF" fill-opacity="0.08" stroke="#E2E8F0" stroke-width="1.6"/><path d="M8.5 7.8v6.2c0 1.4.8 2.2 2 2.2 1 0 1.8-.5 2.4-1.3V9.6c0-.8.3-1.3.9-1.8v7.6c0 .5.3.7.8.5l.9-.4v.8l-2.3 1.4-1-.9c-.8.7-1.6 1.1-2.6 1.1-1.8 0-2.9-1.2-2.9-3.1V9.3c0-.5-.3-.7-.8-.7v-.6l2.6-.2Z" fill="#F8FAFC"/></svg>`,
      Unity: `<svg viewBox="0 0 24 24" fill="none" stroke="#E2E8F0" stroke-width="1.7" stroke-linejoin="round"><path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4l8-4.6Z" fill="#E2E8F0" fill-opacity="0.1"/><path d="M12 12l8-4.6M12 12L4 7.4M12 12v9.2"/></svg>`,
    };

    const SHOWCASE_ITEMS = [
      {
        title: "El Niño Crop Failure",
        subtitle: "Geospatial Deep Learning · 2026",
        desc: "Spatiotemporal CNN-LSTM predicting Kharif crop failure across 36 Maharashtra districts with Sentinel-2 imagery and a live React GIS dashboard.",
        ctaLabel: "Live Dashboard ↗",
        href: "https://usmanssait.github.io/ElninoPBLProject/",
        external: true,
        previewImg: "assets/showcase/elnino.jpg",
        ph: {
          bg: "linear-gradient(135deg, #102a22 0%, #091311 100%)",
          glow: "rgba(52, 211, 153, 0.36)",
          glow2: "rgba(56, 189, 248, 0.22)",
          tag: "GIS · SENTINEL-2",
          mono: "CNN-LSTM",
          foot: "36 Districts · LOSO Validated",
        },
        tools: ["PyTorch", "React", "TypeScript", "Vite"],
      },
      {
        title: "Blood Sample Analysis",
        subtitle: "Computer Vision · Desktop App",
        desc: "Offline 7-stage OpenCV pipeline separating overlapping RBCs with Marker-Controlled Watershed, classifying cells, and flagging morphology anomalies.",
        ctaLabel: "View Live Site ↗",
        href: "https://usmanssait.github.io/BloodSampleAnalysis/",
        external: true,
        previewImg: "assets/showcase/bloodcounter.jpg",
        ph: {
          bg: "linear-gradient(135deg, #2b141a 0%, #110b0e 100%)",
          glow: "rgba(248, 113, 113, 0.34)",
          glow2: "rgba(230, 213, 184, 0.20)",
          tag: "CV · 7-STAGE PIPELINE",
          mono: "CELL CV",
          foot: "PyQt5 GUI + Headless CLI",
        },
        tools: ["Python", "OpenCV", "PyQt5"],
      },
      {
        title: "SMARTSTREET TY",
        subtitle: "Embedded ESP32 · IoT Prototype",
        desc: "Adaptive street-lighting and traffic monitor on a single ESP32 with 5 IR zones, INA219 fault self-test, dual LCD/OLED displays & captive-portal dashboard.",
        ctaLabel: "View Repository ↗",
        href: "https://github.com/usmanssait/smartstreet_ty",
        external: true,
        previewImg: "assets/showcase/smartstreet.jpg",
        ph: {
          bg: "linear-gradient(135deg, #102332 0%, #090f17 100%)",
          glow: "rgba(56, 189, 248, 0.38)",
          glow2: "rgba(52, 211, 153, 0.20)",
          tag: "ESP32 · HARDWARE",
          mono: "SMART IoT",
          foot: "5 IR Zones · Captive Portal",
        },
        tools: ["C++", "ESP32", "Wi-Fi"],
      },
      {
        title: "VeriDesk",
        subtitle: "Grounded IR · Campus Assistant",
        desc: "Zero-dependency offline Campus FAQ assistant over 10 AI-DS handbooks with PII redaction, refusal gating, and 70/70 (100%) eval accuracy.",
        ctaLabel: "Launch Assistant →",
        href: "veridesk/",
        external: false,
        previewImg: "assets/showcase/veridesk.jpg",
        ph: {
          bg: "linear-gradient(135deg, #172136 0%, #0b0f18 100%)",
          glow: "rgba(125, 211, 252, 0.34)",
          glow2: "rgba(250, 204, 21, 0.16)",
          tag: "BM25 · 100% EVAL",
          mono: "VERIDESK",
          foot: "Offline Grounded Retrieval",
        },
        tools: ["Python", "JavaScript", "BM25"],
      },
      {
        title: "TML Extractor",
        subtitle: "Industrial OCR · CAD Verification",
        desc: "Industrial inspection digitisation workflow converting handwritten refinery & piping TML readings into structured records verified against CAD drawings.",
        ctaLabel: "Experience Details →",
        href: "#about-world",
        external: false,
        previewImg: null,
        customBlueprint: true,
        ph: {
          bg: "linear-gradient(135deg, #272118 0%, #100e0b 100%)",
          glow: "rgba(251, 191, 36, 0.30)",
          glow2: "rgba(56, 189, 248, 0.18)",
          tag: "PETROCHEMICAL · CAD",
          mono: "TML OCR",
          foot: "Automated Asset Verification",
        },
        tools: ["Python", "OCR", "CAD"],
      },
      {
        title: "3D Art & Blender",
        subtitle: "Digital Art · Animation & Renders",
        desc: "Original 3D modelling, lighting, environment design, and short animation renders crafted in Blender alongside real-time 3D experiments.",
        ctaLabel: "Watch Showcase ↗",
        href: "https://drive.google.com/drive/folders/1V8hxVfbzR6caUi6Pt154PMbujxA3l230?usp=sharing",
        external: true,
        previewImg: "assets/showcase/render_2.jpg",
        ph: {
          bg: "linear-gradient(135deg, #2a1d14 0%, #110d0a 100%)",
          glow: "rgba(251, 146, 60, 0.36)",
          glow2: "rgba(186, 230, 253, 0.22)",
          tag: "3D · DIGITAL ART",
          mono: "3D ART",
          foot: "Blender Renders & Motion",
        },
        tools: ["Blender", "Unreal", "Unity"],
      },
    ];

    const N = SHOWCASE_ITEMS.length;
    const previewNodes = [];
    const tileNodes = [];
    const dotNodes = [];

    const scrollToItem = (idx) => {
      const runwayTop = runway.getBoundingClientRect().top + window.scrollY;
      const totalScrollable = Math.max(1, runway.offsetHeight - window.innerHeight);
      const itemFrac = 0.05 + (idx / Math.max(1, N - 1)) * 0.50;
      const targetY = runwayTop + itemFrac * totalScrollable;
      window.scrollTo({ top: targetY, behavior: "smooth" });
    };

    SHOWCASE_ITEMS.forEach((item, idx) => {
      // Left Preview Card
      const card = document.createElement("div");
      card.className = "sc-preview-card";
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute("aria-label", `Focus ${item.title}`);
      if (item.previewImg) {
        card.innerHTML = `<img src="${item.previewImg}" alt="${item.title}" loading="lazy" decoding="async" />`;
      } else if (item.customBlueprint) {
        card.innerHTML = `
          <div class="tml-studio-cover">
            <svg class="tml-sc-watermark" viewBox="0 0 200 200" fill="none" stroke="#f5efe4" stroke-width="3" aria-hidden="true">
              <circle cx="100" cy="100" r="78" />
              <ellipse cx="100" cy="100" rx="78" ry="30" transform="rotate(-24 100 100)" />
              <line x1="22" y1="100" x2="178" y2="100" stroke-dasharray="6 6" />
              <line x1="100" y1="22" x2="100" y2="178" stroke-dasharray="6 6" />
            </svg>
            <div class="tml-sc-top">
              <span class="tml-sc-stamp"><span class="tml-sc-dot"></span>INDUSTRIAL · PETROCHEMICAL</span>
              <span class="tml-sc-tag">CLIENT PROJECT</span>
            </div>
            <div class="tml-sc-center">
              <div class="tml-sc-title">TML<br /><span>EXTRACTOR</span></div>
              <div class="tml-sc-bars" aria-hidden="true">
                <span class="tml-sc-bar is-accent" style="width: 38px;"></span>
                <span class="tml-sc-bar" style="width: 84px;"></span>
                <span class="tml-sc-bar" style="width: 50px;"></span>
              </div>
            </div>
            <div class="tml-sc-foot">
              <span>Handwritten Inspection Logs · CAD Verification</span>
              <span>OCR / PYTHON</span>
            </div>
          </div>
        `;
      } else {
        card.innerHTML = `
          <div class="sc-placeholder" style="--ph-bg:${item.ph.bg};--ph-glow:${item.ph.glow};--ph-glow-2:${item.ph.glow2};">
            <div class="sc-ph-top">
              <span class="sc-ph-pill">${item.ph.tag}</span>
              <span>0${idx + 1} / 0${N}</span>
            </div>
            <div class="sc-ph-visual">${item.ph.mono}</div>
            <div class="sc-ph-foot">
              <span>${item.ph.foot}</span>
              <span>Preview slot</span>
            </div>
          </div>
        `;
      }
      card.addEventListener("click", () => scrollToItem(idx));
      leftArc.appendChild(card);
      previewNodes.push(card);

      // Right Playful Die-Cut Sticker Cluster (no outer box!)
      const tile = document.createElement("div");
      tile.className = "sc-icon-tile sc-sticker-cluster-wrap";
      tile.setAttribute("role", "button");
      tile.setAttribute("tabindex", "0");
      tile.setAttribute("aria-label", `Tools for ${item.title}`);
      const countClass = `count-${Math.min(4, item.tools.length)}`;
      tile.innerHTML = `
        <div class="sc-icon-cluster ${countClass}">
          ${item.tools
            .map((tool, tIdx) => {
              const slug = tool.toLowerCase().replace(/[^a-z0-9]/g, "");
              return `
            <div class="sc-icon-chip sc-sticker sticker-slot-${tIdx}" data-tool="${slug}" title="${tool}">
              ${TOOL_ICONS[tool] || ""}
              <span>${tool}</span>
            </div>
          `;
            })
            .join("")}
        </div>
      `;
      tile.addEventListener("click", () => scrollToItem(idx));
      rightArc.appendChild(tile);
      tileNodes.push(tile);

      // Bottom-left Dot
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "showcase-dot" + (idx === 0 ? " is-active" : "");
      dot.setAttribute("aria-label", `Jump to ${item.title}`);
      dot.addEventListener("click", () => scrollToItem(idx));
      dotsWrap.appendChild(dot);
      dotNodes.push(dot);
    });

    const descInlineEl = document.getElementById("showcase-desc-inline");
    const initRenderNums = document.querySelectorAll("#renders-gallery-layer .renders-grid-lines span");
    const renderCount = Math.max(1, initRenderNums.length);

    const scrollToRender = (rIdx) => {
      const runwayTop = runway.getBoundingClientRect().top + window.scrollY;
      const totalScrollable = Math.max(1, runway.offsetHeight - window.innerHeight);
      const frac = 0.73 + (rIdx / Math.max(1, renderCount - 1)) * 0.22;
      window.scrollTo({ top: runwayTop + frac * totalScrollable, behavior: "smooth" });
    };

    initRenderNums.forEach((span, rIdx) => {
      span.addEventListener("click", () => scrollToRender(rIdx));
    });

    const prevRenderBtn = document.querySelector("#renders-gallery-layer .renders-nav-btn.prev");
    const nextRenderBtn = document.querySelector("#renders-gallery-layer .renders-nav-btn.next");
    const renderScrollHint = document.querySelector("#renders-gallery-layer .renders-scroll-hint");
    const starsTiny = document.querySelector("#renders-gallery-layer .stars-tiny");
    const starsMid = document.querySelector("#renders-gallery-layer .stars-mid");
    const starsBright = document.querySelector("#renders-gallery-layer .stars-bright");
    let currentRenderIdx = 0;

    if (prevRenderBtn) {
      prevRenderBtn.addEventListener("click", () => {
        scrollToRender(Math.max(0, currentRenderIdx - 1));
      });
    }
    if (nextRenderBtn) {
      nextRenderBtn.addEventListener("click", () => {
        scrollToRender(Math.min(renderCount - 1, currentRenderIdx + 1));
      });
    }

    const allRenderCards = Array.from(document.querySelectorAll("#renders-track .render-card"));
    const pauseAllRenderVideos = (exceptVideo = null) => {
      allRenderCards.forEach((card) => {
        const vid = card.querySelector("video");
        if (vid && vid !== exceptVideo && !vid.paused) {
          vid.pause();
          card.querySelector(".render-frame")?.classList.remove("is-playing");
        }
      });
    };

    allRenderCards.forEach((card, rIdx) => {
      const frame = card.querySelector(".render-frame");
      const video = card.querySelector("video");
      if (!frame) return;

      frame.addEventListener("click", () => {
        if (!card.classList.contains("is-centered")) {
          scrollToRender(rIdx);
          return;
        }
        if (!video) return;
        if (video.paused) {
          pauseAllRenderVideos(video);
          video.play().catch(() => {});
          frame.classList.add("is-playing");
        } else {
          video.pause();
          frame.classList.remove("is-playing");
        }
      });
    });

    let activeIdx = -1;
    const setActiveContent = (idx) => {
      if (idx === activeIdx) return;
      activeIdx = idx;
      const item = SHOWCASE_ITEMS[idx];
      if (counterEl) counterEl.textContent = `N° 0${idx + 1} / 0${N}`;
      if (titleEl) titleEl.textContent = item.title;
      if (subtitleEl) subtitleEl.textContent = item.subtitle;
      if (descInlineEl) descInlineEl.textContent = item.desc;
      if (ctaEl) {
        ctaEl.textContent = item.ctaLabel;
        ctaEl.setAttribute("href", item.href);
        if (item.external) {
          ctaEl.setAttribute("target", "_blank");
          ctaEl.setAttribute("rel", "noopener");
        } else {
          ctaEl.removeAttribute("target");
          ctaEl.removeAttribute("rel");
        }
      }
      if (blTitleEl) blTitleEl.textContent = item.title;
      if (blDescEl) blDescEl.textContent = item.desc;
      dotNodes.forEach((d, i) => d.classList.toggle("is-active", i === idx));
    };

    let scRaf = null;
    const renderShowcase = () => {
      scRaf = null;
      const rect = runway.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const vw = window.innerWidth || 1280;
      const isMobile = vw <= 820;

      const showcaseLayer = runway.querySelector(".showcase-layer");
      const showcaseStageEl = runway.querySelector(".showcase-stage");
      const showcaseWordmark = showcaseLayer ? showcaseLayer.querySelector(".showcase-bg-wordmark") : null;
      const showcaseBL = runway.querySelector(".showcase-bottom-left");
      const showcaseViewAll = showcaseLayer ? showcaseLayer.querySelector(".showcase-view-all") : null;
      const showcaseMarquee = runway.querySelector(".showcase-tech-marquee");
      const rendersLayer = document.getElementById("renders-gallery-layer");
      const rendersTrack = document.getElementById("renders-track");

      const totalScrollable = Math.max(1, runway.offsetHeight - vh);
      const rawProgress = Math.max(0, Math.min(1, -rect.top / totalScrollable));

      const normItems = Math.max(0, Math.min(1, (rawProgress - 0.05) / 0.50));
      const itemProgress = normItems * (N - 1);

      const rendersWipe = Math.max(0, Math.min(1, (rawProgress - 0.60) / 0.11));
      const galleryProgress = Math.max(0, Math.min(1, (rawProgress - 0.73) / 0.22));

      const projEnter = Math.max(0, Math.min(1, (vh - rect.top) / (vh * 0.96)));
      if (showcaseLayer) {
        const projEdge = projEnter < 0.82 ? 18 - (projEnter / 0.82) * 5 : 13 - ((projEnter - 0.82) / 0.18) * 39;
        showcaseLayer.style.setProperty("--proj-edge", `${projEdge.toFixed(2)}%`);
        showcaseLayer.classList.toggle("is-mask-active", projEnter > 0.01 && projEnter < 0.99);
      }

      const nextStage = rendersWipe >= 0.85 ? "dark-purple" : "about-nebula";
      if (nextStage !== activeStageMode) {
        activeStageMode = nextStage;
        document.body.dataset.stage = nextStage;
      }

      const projFade = Math.max(0, Math.min(1, 1 - (rendersWipe - 0.15) / 0.40));

      if (showcaseStageEl) {
        showcaseStageEl.style.opacity = projFade.toFixed(3);
        showcaseStageEl.style.transform = `scale(${(1 - rendersWipe * 0.05).toFixed(3)})`;
        showcaseStageEl.style.pointerEvents = rendersWipe < 0.35 ? "auto" : "none";
      }
      if (showcaseWordmark) showcaseWordmark.style.opacity = projFade.toFixed(3);
      if (showcaseBL) {
        showcaseBL.style.opacity = projFade.toFixed(3);
        showcaseBL.style.pointerEvents = rendersWipe < 0.35 ? "auto" : "none";
      }
      if (showcaseViewAll) {
        showcaseViewAll.style.opacity = projFade.toFixed(3);
        showcaseViewAll.style.pointerEvents = rendersWipe < 0.35 ? "auto" : "none";
      }
      if (showcaseMarquee) showcaseMarquee.style.opacity = (projFade * 0.52).toFixed(3);

      if (rendersLayer && rendersTrack) {
        if (rendersWipe <= 0.005) {
          rendersLayer.classList.add("is-hidden");
          rendersLayer.classList.remove("is-mask-active");
          pauseAllRenderVideos();
        } else {
          rendersLayer.classList.remove("is-hidden");
          const rdEdge = 126 - rendersWipe * 154;
          rendersLayer.style.setProperty("--rd-edge", `${rdEdge.toFixed(2)}%`);
          rendersLayer.style.setProperty("--rd-wipe", rendersWipe.toFixed(4));
          rendersLayer.classList.toggle("is-mask-active", rendersWipe > 0.005 && rendersWipe < 0.995);
          rendersLayer.style.opacity = "1";
          rendersLayer.style.pointerEvents = rendersWipe > 0.55 ? "auto" : "none";

          const startX = 0;
          const trackViewportW = rendersTrack.parentElement ? rendersTrack.parentElement.clientWidth : vw;
          const endX = -Math.max(0, rendersTrack.scrollWidth - trackViewportW);
          const shiftX = startX + galleryProgress * (endX - startX);
          rendersTrack.style.transform = `translate3d(${shiftX.toFixed(1)}px, 0, 0)`;
          const shiftX = startX + galleryProgress * (endX - startX);
          rendersTrack.style.transform = `translate3d(${shiftX.toFixed(1)}px, 0, 0)`;
          if (starsTiny) starsTiny.style.transform = `translate3d(${(shiftX * 0.04).toFixed(1)}px, 0, 0)`;
          if (starsMid) starsMid.style.transform = `translate3d(${(shiftX * 0.09).toFixed(1)}px, 0, 0)`;
          if (starsBright) starsBright.style.transform = `translate3d(${(shiftX * 0.16).toFixed(1)}px, 0, 0)`;

          const gridLines = rendersLayer.querySelector(".renders-grid-lines");

          const gridLines = rendersLayer.querySelector(".renders-grid-lines");
          if (gridLines) {
            if (isMobile) {
              gridLines.style.transform = "none";
            } else {
              const gridShift = -(galleryProgress * vw * 0.22) + sharedPointerX * -34;
              gridLines.style.transform = `translate3d(${gridShift.toFixed(1)}px, 0, 0)`;
            }
            const nums = gridLines.children;
            const maxIdx = Math.max(0, nums.length - 1);
            const activeRenderIdx = Math.max(0, Math.min(maxIdx, Math.round(galleryProgress * maxIdx)));
            for (let n = 0; n < nums.length; n += 1) {
              nums[n].classList.toggle("is-active-num", n === activeRenderIdx);
            }
          }

          const cards = rendersTrack.children;
          const centerX = vw * 0.5;
          let closestIdx = 0;
          let minDist = Infinity;

          for (let c = 0; c < cards.length; c += 1) {
            const rCard = cards[c];
            const cRect = rCard.getBoundingClientRect();
            const cMid = cRect.left + cRect.width * 0.5;
            const dist = Math.abs(cMid - centerX);
            if (dist < minDist) {
              minDist = dist;
              closestIdx = c;
            }
            const normOffset = Math.max(-1.4, Math.min(1.4, (cMid - centerX) / (vw * (isMobile ? 0.62 : 0.55))));
            const baseY = rCard.classList.contains("render-card-high")
              ? isMobile ? -2.2 : -7
              : isMobile ? 2.2 : 8;
            const ry = -normOffset * (isMobile ? 11 : 10);
            const rz = normOffset * (isMobile ? 1.2 : 1.5);
            rCard.style.transform = `translateY(${baseY}vh) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
          }

          currentRenderIdx = closestIdx;
          if (prevRenderBtn) prevRenderBtn.classList.toggle("is-disabled", closestIdx <= 0);
          if (nextRenderBtn) nextRenderBtn.classList.toggle("is-disabled", closestIdx >= renderCount - 1);
          if (renderScrollHint) {
            renderScrollHint.classList.toggle("is-hidden-hint", galleryProgress > 0.08 || rendersWipe < 0.85);
          }

          for (let c = 0; c < cards.length; c += 1) {
            const rCard = cards[c];
            const isCenter = c === closestIdx;
            rCard.classList.toggle("is-centered", isCenter);
            if (!isCenter) {
              const vid = rCard.querySelector("video");
              if (vid && !vid.paused) {
                vid.pause();
                rCard.querySelector(".render-frame")?.classList.remove("is-playing");
              }
            }
          }
        }
      }

      const nearest = Math.max(0, Math.min(N - 1, Math.round(itemProgress)));
      setActiveContent(nearest);

      const ySpanL = 340;
      const xCurveL = 90;
      const ySpanR = 330;
      const xCurveR = 90;

      const CARD_QUIRK_ROT = [-1.8, 1.4, -1.2, 1.7, -1.5, 1.3];
      const CARD_QUIRK_Y = [-8, 10, -6, 12, -10, 8];

      for (let i = 0; i < N; i += 1) {
        const d = i - itemProgress;
        const absD = Math.abs(d);
        const visible = isMobile ? absD < 1.55 : absD < 1.85;
        const focusWeight = Math.max(0, 1 - absD);

        const pCard = previewNodes[i];
        if (!visible) {
          pCard.style.opacity = "0";
          pCard.style.pointerEvents = "none";
        } else if (isMobile) {
          const txM = d * Math.min(vw * 0.88, 350);
          const tyM = absD * absD * 20;
          const rotM = d * -6.5 + CARD_QUIRK_ROT[i % N] * 0.45 * focusWeight;
          const scM = Math.max(0.82, 1 - absD * 0.15);
          const opM = Math.max(0, 1 - absD * 0.68);
          pCard.style.transform = `translate3d(${txM.toFixed(1)}px, ${tyM.toFixed(1)}px, 0) rotate(${rotM.toFixed(2)}deg) scale(${scM.toFixed(3)})`;
          pCard.style.opacity = opM.toFixed(3);
          pCard.style.zIndex = String(10 - Math.round(absD * 4));
          pCard.style.pointerEvents = absD < 1.15 ? "auto" : "none";
        } else {
          const txL = -absD * xCurveL;
          const tyL = d * ySpanL + CARD_QUIRK_Y[i % N] * focusWeight;
          const rotL = d * -20 + CARD_QUIRK_ROT[i % N] * focusWeight;
          const scL = Math.max(0.62, 1 - absD * 0.26);
          const opL = Math.max(0, 1 - absD * 0.56);
          pCard.style.transform = `translate3d(${txL.toFixed(1)}px, ${tyL.toFixed(1)}px, 0) rotate(${rotL.toFixed(2)}deg) scale(${scL.toFixed(3)})`;
          pCard.style.opacity = opL.toFixed(3);
          pCard.style.zIndex = String(10 - Math.round(absD * 4));
          pCard.style.pointerEvents = absD < 1.3 ? "auto" : "none";
        }

        const rTile = tileNodes[i];
        if (!visible) {
          rTile.style.opacity = "0";
          rTile.style.pointerEvents = "none";
        } else if (isMobile) {
          const txRM = d * Math.min(vw * 0.92, 365);
          const tyRM = absD * absD * 8;
          const rotRM = d * 3.5;
          const scRM = Math.max(0.86, 1 - absD * 0.14);
          const opRM = Math.max(0, 1 - absD * 1.35);
          rTile.style.transform = `translate3d(${txRM.toFixed(1)}px, ${tyRM.toFixed(1)}px, 0) rotate(${rotRM.toFixed(2)}deg) scale(${scRM.toFixed(3)})`;
          rTile.style.opacity = opRM.toFixed(3);
          rTile.style.zIndex = String(10 - Math.round(absD * 4));
          rTile.style.pointerEvents = absD < 0.5 ? "auto" : "none";
        } else {
          const txR = absD * xCurveR;
          const tyR = d * ySpanR - CARD_QUIRK_Y[i % N] * 0.7 * focusWeight;
          const rotR = d * 42 - CARD_QUIRK_ROT[i % N] * 1.4 * focusWeight;
          const scR = Math.max(0.62, 1 - absD * 0.28);
          const opR = Math.max(0, 1 - absD * 0.56);
          rTile.style.transform = `translate3d(${txR.toFixed(1)}px, ${tyR.toFixed(1)}px, 0) rotate(${rotR.toFixed(2)}deg) scale(${scR.toFixed(3)})`;
          rTile.style.opacity = opR.toFixed(3);
          rTile.style.zIndex = String(10 - Math.round(absD * 4));
          rTile.style.pointerEvents = absD < 1.3 ? "auto" : "none";
        }
      }
    };

    const scheduleShowcase = () => {
      if (!scRaf) scRaf = requestAnimationFrame(renderShowcase);
    };

    renderShowcase();
    window.addEventListener("scroll", scheduleShowcase, { passive: true });
    window.addEventListener("resize", scheduleShowcase, { passive: true });
    window.addEventListener(
      "pointermove",
      (evt) => {
        if (evt.pointerType === "touch" || activeStageMode !== "dark-purple") return;
        scheduleShowcase();
      },
      { passive: true }
    );
  }

  /* 9. Foundation-Style Editorial Scroll Reveals & Tabular Stat Count-Up */
  function initEditorialReveals() {
    const revealEls = document.querySelectorAll("[data-reveal]");
    const statEls = document.querySelectorAll("[data-stat-target]");

    if (!("IntersectionObserver" in window) || prefersReducedMotion) {
      revealEls.forEach((el) => el.classList.add("is-revealed"));
      return;
    }

    const revObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            revObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.04 }
    );
    revealEls.forEach((el) => revObs.observe(el));

    const statObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          statObs.unobserve(el);
          const target = Number(el.dataset.statTarget || 0);
          const suffix = el.dataset.statSuffix || "";
          const start = performance.now();
          const dur = 900;
          const tick = (now) => {
            const t = Math.min(1, (now - start) / dur);
            const ease = 1 - Math.pow(1 - t, 3);
            el.textContent = `${Math.round(target * ease)}${suffix}`;
            if (t < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });
      },
      { threshold: 0.4 }
    );
    statEls.forEach((el) => statObs.observe(el));
  }

  initBannerCanvas();
  initLiquidGlass();
  initMascots();
  initHoloCards(document);
  initButterflies();
  initWispSlider();
  initEditorialHero();
  initOrbitalShowcase();
  initEditorialReveals();
  window.VeriDeskEffects = { initHoloCards };
})();
