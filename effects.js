/**
 * Interactive visual effects:
 *   1. Full-viewport dot-matrix banner canvas (atmospheric washes + customizable orange wisp trails)
 *   2. Liquid-glass edge refraction tracking (--glass-mx, --glass-my)
 *   3. Interactive dark-ember shader mascot (smooth eye tracking + click bounce)
 *   4. Subtle liquid-glass 3D tilt cards (.htg-wrap / .htg-card)
 *   5. Liquid-glass gooey wisp slider easter egg (#wisp-toggle-btn / #wisp-popover)
 */
(() => {
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const WISP_STORAGE_KEY = "veridesk_wisp_level";
  let wispLevel = 50;
  try {
    const rawSaved = localStorage.getItem(WISP_STORAGE_KEY);
    if (rawSaved !== null && rawSaved !== "") {
      const saved = Number(rawSaved);
      if (!Number.isNaN(saved) && saved >= 0 && saved <= 100) {
        wispLevel = Math.round(saved);
      }
    }
  } catch {
    wispLevel = 50;
  }

  let emitWispPulse = () => {};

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
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const trailPoints = [];
    const sparks = [];
    let lastSample = null;

    const getWispParams = () => {
      const ratio = wispLevel / 50; // 0..2
      return {
        ratio,
        baseRadius: 34 + ratio * 30,
        maxAgeMs: 420 + ratio * 920,
        alphaScale: Math.max(0.05, ratio * 0.95),
        sparkChance: wispLevel >= 15 ? ((wispLevel - 10) / 90) * 0.62 : 0,
      };
    };

    const spawnSparkBurst = (x, y, count) => {
      const now = performance.now();
      for (let i = 0; i < count; i += 1) {
        const angle = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7 + (Math.random() - 0.5) * 1.1;
        const speed = 0.55 + Math.random() * 1.35;
        sparks.push({
          x: x + (Math.random() - 0.5) * 16,
          y: y + (Math.random() - 0.5) * 16,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.25,
          born: now,
          lifeMs: 700 + Math.random() * 650,
          size: 1.5 + Math.random() * 2.1,
        });
      }
      if (sparks.length > 140) sparks.splice(0, sparks.length - 140);
    };

    const pushSample = (x, y, strength = 1.0) => {
      const params = getWispParams();
      trailPoints.push({
        x,
        y,
        born: performance.now(),
        radius: params.baseRadius,
        strength,
      });
      if (trailPoints.length > 180) {
        trailPoints.splice(0, trailPoints.length - 180);
      }

      if (params.sparkChance > 0 && Math.random() < params.sparkChance) {
        sparks.push({
          x: x + (Math.random() - 0.5) * 18,
          y: y + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 0.75,
          vy: -0.4 - Math.random() * 0.95,
          born: performance.now(),
          lifeMs: 680 + Math.random() * 620,
          size: 1.5 + Math.random() * 2.1,
        });
        if (sparks.length > 140) sparks.splice(0, sparks.length - 140);
      }
    };

    emitWispPulse = (x, y) => {
      pushSample(x, y, 1.25);
    };

    window.addEventListener(
      "pointerdown",
      (evt) => {
        if (prefersReducedMotion || wispLevel < 10) return;
        const params = getWispParams();
        pushSample(evt.clientX, evt.clientY, 1.35);
        spawnSparkBurst(evt.clientX, evt.clientY, Math.round(5 + params.ratio * 7));
      },
      { passive: true }
    );

    window.addEventListener(
      "pointermove",
      (evt) => {
        const x = evt.clientX;
        const y = evt.clientY;
        if (lastSample) {
          const dx = x - lastSample.x;
          const dy = y - lastSample.y;
          const dist = Math.hypot(dx, dy);
          const steps = Math.min(10, Math.max(1, Math.floor(dist / 16)));
          for (let i = 1; i <= steps; i += 1) {
            const t = i / steps;
            pushSample(lastSample.x + dx * t, lastSample.y + dy * t, 0.92);
          }
        } else {
          pushSample(x, y, 1.0);
        }
        lastSample = { x, y };
      },
      { passive: true }
    );

    const drawFrame = (now) => {
      const params = getWispParams();
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#070709";
      ctx.fillRect(0, 0, width, height);

      const t = prefersReducedMotion ? 0 : now * 0.00022;
      const amberBoost = 0.10 + params.ratio * 0.16;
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
          inner: `rgba(168, 62, 18, ${amberBoost.toFixed(3)})`,
          mid: `rgba(92, 34, 12, ${(amberBoost * 0.38).toFixed(3)})`,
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
        grad.addColorStop(0, `rgba(255, 174, 96, ${a1.toFixed(3)})`);
        grad.addColorStop(0.4, `rgba(249, 115, 22, ${a2.toFixed(3)})`);
        grad.addColorStop(0.75, `rgba(154, 52, 18, ${a3.toFixed(3)})`);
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
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vx *= 0.99;
        sp.vy -= 0.008;
        const life = 1 - age / sp.lifeMs;
        const alpha = life * life * 0.9;

        const halo = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, sp.size * 3.2);
        halo.addColorStop(0, `rgba(249, 115, 22, ${(alpha * 0.48).toFixed(3)})`);
        halo.addColorStop(1, "rgba(7, 7, 9, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 226, 184, ${alpha.toFixed(3)})`;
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
    window.addEventListener(
      "pointermove",
      (evt) => {
        panels.forEach((panel) => {
          const r = panel.getBoundingClientRect();
          if (!r.width || !r.height) return;
          const px = ((evt.clientX - r.left) / r.width) * 100;
          const py = ((evt.clientY - r.top) / r.height) * 100;
          panel.style.setProperty("--glass-mx", `${px.toFixed(1)}%`);
          panel.style.setProperty("--glass-my", `${py.toFixed(1)}%`);
        });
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

  /* 5. Liquid Glass Gooey Orange Wisp Slider Easter Egg */
  function initWispSlider() {
    const toggleBtn = document.getElementById("wisp-toggle-btn");
    const popover = document.getElementById("wisp-popover");
    const sliderRoot = document.getElementById("wisp-slider-root");
    const rangeInput = document.getElementById("wisp-range");
    const valueLabel = document.getElementById("wisp-value-label");
    const heroMascot = document.getElementById("hero-mascot");

    if (!toggleBtn || !popover || !sliderRoot || !rangeInput || !valueLabel) return;

    let lastVal = wispLevel;
    let bounceTimer = null;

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

    const setOpen = (open) => {
      popover.classList.toggle("hidden", !open);
      toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
    };

    toggleBtn.addEventListener("click", () => {
      const isHidden = popover.classList.contains("hidden");
      setOpen(isHidden);
    });

    if (heroMascot) {
      heroMascot.addEventListener("dblclick", () => {
        const isHidden = popover.classList.contains("hidden");
        setOpen(isHidden);
      });
    }

    document.addEventListener("keydown", (evt) => {
      if (evt.key === "Escape" && !popover.classList.contains("hidden")) {
        setOpen(false);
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

    applySliderVisuals(wispLevel, false);
  }

  initBannerCanvas();
  initLiquidGlass();
  initMascots();
  initHoloCards(document);
  initWispSlider();
  window.VeriDeskEffects = { initHoloCards };
})();
