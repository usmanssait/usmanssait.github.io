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

  const WISP_STORAGE_KEY = "veridesk_wisp_level";
  const WISP_COLOR_STORAGE_KEY = "veridesk_wisp_color";

  const WISP_THEMES = {
    ember: {
      label: "Ember",
      accent: "#f97316",
      bright: "#ffb067",
      deep: "#c2410c",
      glow: "rgba(249, 115, 22, 0.72)",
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
      trailInner: "167, 243, 208",
      trailMid: "52, 211, 153",
      trailOuter: "4, 120, 87",
      washInner: "16, 134, 96",
      washMid: "8, 74, 54",
      sparkHalo: "52, 211, 153",
      sparkCore: "220, 252, 231",
    },
  };

  let wispLevel = 30;
  try {
    const rawSaved = localStorage.getItem(WISP_STORAGE_KEY);
    if (rawSaved !== null && rawSaved !== "") {
      const saved = Number(rawSaved);
      if (!Number.isNaN(saved) && saved >= 0 && saved <= 100) {
        wispLevel = Math.round(saved);
      }
    }
  } catch {
    wispLevel = 30;
  }

  let wispColor = "ember";
  try {
    const savedColor = localStorage.getItem(WISP_COLOR_STORAGE_KEY);
    if (savedColor && Object.prototype.hasOwnProperty.call(WISP_THEMES, savedColor)) {
      wispColor = savedColor;
    }
  } catch {
    wispColor = "ember";
  }

  const getTheme = () => WISP_THEMES[wispColor] || WISP_THEMES.ember;

  const applyThemeCssVars = (key) => {
    const nextKey = Object.prototype.hasOwnProperty.call(WISP_THEMES, key) ? key : "ember";
    wispColor = nextKey;
    const theme = WISP_THEMES[nextKey];
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty("--wisp-accent", theme.accent);
    rootStyle.setProperty("--wisp-accent-bright", theme.bright);
    rootStyle.setProperty("--wisp-accent-deep", theme.deep);
    rootStyle.setProperty("--wisp-glow", theme.glow);
    return theme;
  };

  applyThemeCssVars(wispColor);

  let emitWispPulse = () => {};
  let emitSparkBurstAt = () => {};
  let revealWispDock = () => {};

  /* 1. Full-Viewport Seamless Canvas Banner */
  function initBannerCanvas() {
    const canvas = document.getElementById("banner-canvas");
    const host = document.querySelector(".hero-banner-bg");
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      const dprCap = window.innerWidth < 768 ? 1.25 : 1.5;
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
      const spread = opts.spread ?? 20;
      const speedScale = opts.speedScale ?? 1;
      const angle = opts.angle ?? -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.15;
      const speed = (0.35 + Math.random() * 0.72) * speedScale;
      return {
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * spread,
        vx: Math.cos(angle) * speed * 0.78,
        vy: Math.sin(angle) * speed - 0.22,
        born: now,
        lifeMs: opts.lifeMs ?? 850 + Math.random() * 800,
        size: 1.3 + Math.random() * 1.3,
        phase: Math.random() * Math.PI * 2,
        driftFreq: 0.003 + Math.random() * 0.003,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.007 + Math.random() * 0.007,
      };
    };

    const computeClumpDensity = (x, y, now, params) => {
      const clumpRadius = Math.max(64, params.baseRadius * 1.65);
      let energy = 0;
      for (let i = trailPoints.length - 1; i >= 0; i -= 1) {
        const pt = trailPoints[i];
        const age = now - pt.born;
        if (age >= params.maxAgeMs) continue;
        const dist = Math.hypot(x - pt.x, y - pt.y);
        if (dist >= clumpRadius) continue;
        const life = 1 - age / params.maxAgeMs;
        energy += life * life * (1 - dist / clumpRadius) * pt.strength;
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
            lifeMs: 850 + Math.random() * 750,
          })
        );
      }
      if (sparks.length > 84) sparks.splice(0, sparks.length - 84);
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
        const clumpNorm = 1 - Math.exp(-Math.max(0, clumpEnergy - 1.2) / 11);
        const levelFactor = Math.min(1.5, Math.max(0.35, wispLevel / 50));
        const minGapMs = Math.max(
          40,
          Math.round((155 - clumpNorm * 105) / Math.max(0.8, levelFactor))
        );
        const maxActive = Math.min(
          84,
          Math.round(22 + (wispLevel / 100) * 34 + clumpNorm * 24)
        );
        const spawnChance = Math.min(0.92, (0.16 + clumpNorm * 0.74) * levelFactor);

        if (
          now - lastFireflySpawnMs >= minGapMs &&
          sparks.length < maxActive &&
          Math.random() < spawnChance
        ) {
          const driftBoost = 0.7 + clumpNorm * 0.65;
          sparks.push(createFirefly(x, y, now, { speedScale: driftBoost }));
          if (clumpNorm > 0.65 && Math.random() < 0.42 && sparks.length < maxActive) {
            sparks.push(createFirefly(x, y, now, { speedScale: driftBoost * 1.15 }));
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
        spawnSparkBurst(evt.clientX, evt.clientY, Math.round(5 + params.ratio * 7));
      },
      { passive: true }
    );

    window.addEventListener(
      "pointermove",
      (evt) => {
        if (evt.pointerType === "touch") return;
        sampleInterpolated(evt.clientX, evt.clientY, 0.92);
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
        spawnSparkBurst(t.clientX, t.clientY, Math.round(5 + params.ratio * 7));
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

    const drawFrame = (now) => {
      const params = getWispParams();
      const theme = getTheme();
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#070709";
      ctx.fillRect(0, 0, width, height);

      const t = prefersReducedMotion ? 0 : now * 0.00022;
      const accentBoost = 0.10 + params.ratio * 0.16;
      const washes = [
        {
          x: width * (0.22 + 0.06 * Math.sin(t)),
          y: height * (0.26 + 0.05 * Math.cos(t * 1.1)),
          r: Math.max(width, height) * 0.38,
          inner: "rgba(33, 52, 128, 0.34)",
          mid: "rgba(22, 32, 78, 0.13)",
        },
        {
          x: width * (0.54 + 0.05 * Math.cos(t * 0.85)),
          y: height * (0.58 + 0.06 * Math.sin(t * 0.9)),
          r: Math.max(width, height) * 0.34,
          inner: "rgba(74, 34, 108, 0.28)",
          mid: "rgba(42, 22, 68, 0.10)",
        },
        {
          x: width * (0.78 + 0.05 * Math.sin(t * 1.2)),
          y: height * (0.38 + 0.05 * Math.cos(t)),
          r: Math.max(width, height) * (0.28 + params.ratio * 0.05),
          inner: `rgba(${theme.washInner}, ${accentBoost.toFixed(3)})`,
          mid: `rgba(${theme.washMid}, ${(accentBoost * 0.38).toFixed(3)})`,
        },
      ];

      ctx.globalCompositeOperation = "lighter";
      for (const w of washes) {
        const g = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, w.r);
        g.addColorStop(0, w.inner);
        g.addColorStop(0.55, w.mid);
        g.addColorStop(1, "rgba(7, 7, 9, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = trailPoints.length - 1; i >= 0; i -= 1) {
        const pt = trailPoints[i];
        const age = now - pt.born;
        if (age >= params.maxAgeMs) {
          trailPoints.splice(i, 1);
          continue;
        }
        const life = 1 - age / params.maxAgeMs;
        const ease = life * life;
        const r = pt.radius + (1 - life) * (36 + params.ratio * 30);
        const grad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r);
        const a1 = Math.min(0.65, 0.32 * ease * pt.strength * params.alphaScale);
        const a2 = Math.min(0.45, 0.22 * ease * pt.strength * params.alphaScale);
        const a3 = Math.min(0.22, 0.09 * ease * pt.strength * params.alphaScale);
        grad.addColorStop(0, `rgba(${theme.trailInner}, ${a1.toFixed(3)})`);
        grad.addColorStop(0.4, `rgba(${theme.trailMid}, ${a2.toFixed(3)})`);
        grad.addColorStop(0.75, `rgba(${theme.trailOuter}, ${a3.toFixed(3)})`);
        grad.addColorStop(1, "rgba(7, 7, 9, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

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

        const halo = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, sp.size * 3.6);
        halo.addColorStop(0, `rgba(${theme.sparkHalo}, ${(alpha * 0.52).toFixed(3)})`);
        halo.addColorStop(1, "rgba(7, 7, 9, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * 3.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(${theme.sparkCore}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReducedMotion || trailPoints.length > 0 || sparks.length > 0) {
        requestAnimationFrame(drawFrame);
      }
    };

    requestAnimationFrame(drawFrame);
  }

  /* 2. Liquid-Glass Specular Edge Tracking */
  function initLiquidGlass() {
    const panels = document.querySelectorAll(".liquid-glass");
    if (!panels.length) return;

    const updatePanels = (clientX, clientY) => {
      panels.forEach((panel) => {
        const r = panel.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const px = ((clientX - r.left) / r.width) * 100;
        const py = ((clientY - r.top) / r.height) * 100;
        panel.style.setProperty("--glass-mx", `${px.toFixed(1)}%`);
        panel.style.setProperty("--glass-my", `${py.toFixed(1)}%`);
      });
    };

    window.addEventListener(
      "pointermove",
      (evt) => {
        if (evt.pointerType === "touch") return;
        updatePanels(evt.clientX, evt.clientY);
      },
      { passive: true }
    );

    window.addEventListener(
      "touchmove",
      (evt) => {
        if (!evt.touches || !evt.touches.length) return;
        updatePanels(evt.touches[0].clientX, evt.touches[0].clientY);
      },
      { passive: true }
    );
  }

  /* 3. Interactive Mascot Eye Tracking & Click Reaction */
  function initMascots() {
    let pointerX = window.innerWidth * 0.5;
    let pointerY = window.innerHeight * 0.3;

    window.addEventListener(
      "pointermove",
      (evt) => {
        pointerX = evt.clientX;
        pointerY = evt.clientY;
      },
      { passive: true }
    );

    const bindMascotClick = (orb) => {
      if (orb.dataset.mascotBound === "1") return;
      orb.dataset.mascotBound = "1";
      if (!orb.classList.contains("mascot-sm")) {
        orb.addEventListener("click", () => {
          orb.classList.remove("is-happy");
          void orb.offsetWidth;
          orb.classList.add("is-happy");
        });
      }
    };

    const tickEyes = () => {
      const orbs = document.querySelectorAll(".mascot-orb");
      orbs.forEach((orb) => {
        bindMascotClick(orb);
        const r = orb.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const maxShift = Math.max(1.8, r.width * 0.055);
        const dx = Math.max(-1, Math.min(1, (pointerX - cx) / 260)) * maxShift;
        const dy = Math.max(-1, Math.min(1, (pointerY - cy) / 260)) * maxShift;
        orb.style.setProperty("--eye-x", `${dx.toFixed(2)}px`);
        orb.style.setProperty("--eye-y", `${dy.toFixed(2)}px`);
      });
      if (!prefersReducedMotion) requestAnimationFrame(tickEyes);
    };

    if (!prefersReducedMotion) requestAnimationFrame(tickEyes);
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
        rx: 0, ry: 0, mx: 70, my: 24, fx: 0, fy: 0,
        tx: 0, ty: 0, tmx: 70, tmy: 24, tfx: 0, tfy: 0,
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
        state.tmx = 70;
        state.tmy = 24;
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

  /* 5. Ambient Glowing Butterflies (Click to discover wisp controls) */
  function initButterflies() {
    const layer = document.getElementById("butterfly-layer");
    if (!layer) return;

    const specs = [
      { ax: 0.14, ay: 0.17, rx: 0.055, ry: 0.045, fx: 0.24, fy: 0.37, phase: 0.2 },
      { ax: 0.86, ay: 0.21, rx: 0.055, ry: 0.05, fx: 0.21, fy: 0.33, phase: 2.4 },
      { ax: 0.11, ay: 0.80, rx: 0.05, ry: 0.06, fx: 0.19, fy: 0.29, phase: 4.5 },
    ];

    const butterflies = specs.map((spec, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "butterfly-btn";
      btn.setAttribute("aria-label", "Open hidden wisp controls");
      btn.title = "Customize background wisp";
      btn.innerHTML = `
        <svg class="butterfly-svg" viewBox="0 0 36 32" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id="bf-grad-${idx}" cx="45%" cy="45%" r="65%">
              <stop offset="0%" style="stop-color: var(--wisp-accent-bright);" stop-opacity="0.92" />
              <stop offset="55%" style="stop-color: var(--wisp-accent);" stop-opacity="0.58" />
              <stop offset="100%" style="stop-color: var(--wisp-accent-deep);" stop-opacity="0.24" />
            </radialGradient>
          </defs>
          <g class="wing-left">
            <path d="M17.4 15.2 C13.2 5.4, 2.4 5.2, 3.6 13.8 C4.3 18.2, 10.6 18.6, 17.4 16.2 Z" fill="url(#bf-grad-${idx})" stroke="var(--wisp-accent-bright)" stroke-opacity="0.72" stroke-width="0.9" />
            <path d="M17.4 17.2 C12.0 18.0, 5.8 22.8, 9.2 26.8 C12.4 30.2, 16.4 24.4, 17.4 18.4 Z" fill="url(#bf-grad-${idx})" stroke="var(--wisp-accent)" stroke-opacity="0.65" stroke-width="0.8" />
          </g>
          <g class="wing-right">
            <path d="M18.6 15.2 C22.8 5.4, 33.6 5.2, 32.4 13.8 C31.7 18.2, 25.4 18.6, 18.6 16.2 Z" fill="url(#bf-grad-${idx})" stroke="var(--wisp-accent-bright)" stroke-opacity="0.72" stroke-width="0.9" />
            <path d="M18.6 17.2 C24.0 18.0, 30.2 22.8, 26.8 26.8 C23.6 30.2, 19.6 24.4, 18.6 18.4 Z" fill="url(#bf-grad-${idx})" stroke="var(--wisp-accent)" stroke-opacity="0.65" stroke-width="0.8" />
          </g>
          <path d="M18 11 L18 22" stroke="var(--wisp-accent-bright)" stroke-width="1.3" stroke-linecap="round" />
          <path d="M18 11.2 C16.6 8.4, 15.2 7.2, 14.0 6.8" stroke="var(--wisp-accent-bright)" stroke-opacity="0.8" stroke-width="0.85" stroke-linecap="round" />
          <path d="M18 11.2 C19.4 8.4, 20.8 7.2, 22.0 6.8" stroke="var(--wisp-accent-bright)" stroke-opacity="0.8" stroke-width="0.85" stroke-linecap="round" />
        </svg>
      `;

      const state = {
        btn,
        spec,
        x: window.innerWidth * spec.ax,
        y: window.innerHeight * spec.ay,
        prevX: window.innerWidth * spec.ax,
        prevY: window.innerHeight * spec.ay,
        angle: 0,
        scootUntil: 0,
      };

      btn.addEventListener("click", (evt) => {
        evt.stopPropagation();
        const r = btn.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        emitSparkBurstAt(cx, cy, 14);
        state.scootUntil = performance.now() + 900;
        revealWispDock("intensity");
      });

      layer.appendChild(btn);
      return state;
    });

    const placeButterfly = (bf, x, y, deg) => {
      bf.btn.style.transform = `translate3d(${(x - 22).toFixed(1)}px, ${(y - 22).toFixed(1)}px, 0) rotate(${deg.toFixed(1)}deg)`;
    };

    if (prefersReducedMotion) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      butterflies.forEach((bf, i) => {
        const yMobile = i === 2 ? vh * 0.88 : vh * bf.spec.ay;
        placeButterfly(bf, vw * bf.spec.ax, vw < 768 ? yMobile : vh * bf.spec.ay, i === 1 ? -14 : 12);
      });
      return;
    }

    const animateButterflies = (now) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isNarrow = vw < 768;
      const t = now * 0.001;

      butterflies.forEach((bf, i) => {
        const s = bf.spec;
        const scootFactor = now < bf.scootUntil ? 2.4 : 1.0;
        const phase = t * scootFactor + s.phase;

        let baseAx = s.ax;
        let baseAy = s.ay;
        let rx = s.rx;
        let ry = s.ry;

        // Keep butterflies clear of the central chat box on narrow phone screens
        if (isNarrow) {
          if (i === 0) {
            baseAx = 0.16;
            baseAy = 0.14;
            rx = 0.08;
            ry = 0.04;
          } else if (i === 1) {
            baseAx = 0.84;
            baseAy = 0.15;
            rx = 0.08;
            ry = 0.04;
          } else {
            baseAx = 0.15;
            baseAy = 0.89;
            rx = 0.10;
            ry = 0.03;
          }
        }

        const targetX =
          vw * baseAx +
          vw * rx * Math.sin(phase * s.fx) +
          vw * (rx * 0.45) * Math.cos(phase * s.fx * 1.7 + 1.1);
        const targetY =
          vh * baseAy +
          vh * ry * Math.cos(phase * s.fy) +
          vh * (ry * 0.4) * Math.sin(phase * s.fy * 1.5);

        bf.prevX = bf.x;
        bf.prevY = bf.y;
        bf.x += (Math.max(24, Math.min(vw - 24, targetX)) - bf.x) * 0.06;
        bf.y += (Math.max(24, Math.min(vh - 24, targetY)) - bf.y) * 0.06;

        const vx = bf.x - bf.prevX;
        const vy = bf.y - bf.prevY;
        const rawHeading = (Math.atan2(vy, vx) * 180) / Math.PI + 90;
        const clampedHeading = Math.max(-28, Math.min(28, Math.sin((rawHeading * Math.PI) / 180) * 26));
        bf.angle += (clampedHeading - bf.angle) * 0.1;

        placeButterfly(bf, bf.x, bf.y, bf.angle);
      });

      requestAnimationFrame(animateButterflies);
    };

    requestAnimationFrame(animateButterflies);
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
        localStorage.setItem(WISP_COLOR_STORAGE_KEY, wispColor);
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
        localStorage.setItem(WISP_STORAGE_KEY, String(clamped));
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
        const nextColor = btn.dataset.wispColor || "ember";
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

  initBannerCanvas();
  initLiquidGlass();
  initMascots();
  initHoloCards(document);
  initButterflies();
  initWispSlider();
  window.VeriDeskEffects = { initHoloCards };
})();
