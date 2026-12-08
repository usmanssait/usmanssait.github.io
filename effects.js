/**
 * Interactive visual effects:
 *   1. Full-viewport dot-matrix banner canvas (atmospheric washes + orange pointer trails)
 *   2. Liquid-glass edge refraction tracking (--glass-mx, --glass-my)
 *   3. Interactive dark-ember shader mascot (smooth eye tracking + click bounce)
 *   4. Subtle liquid-glass 3D tilt cards (.htg-wrap / .htg-card)
 */
(() => {
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
    let lastSample = null;
    const MAX_AGE_MS = 1200;

    const pushSample = (x, y, strength = 1.0) => {
      trailPoints.push({
        x,
        y,
        born: performance.now(),
        radius: 58,
        strength,
      });
      if (trailPoints.length > 160) {
        trailPoints.splice(0, trailPoints.length - 160);
      }
    };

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
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#070709";
      ctx.fillRect(0, 0, width, height);

      const t = prefersReducedMotion ? 0 : now * 0.00022;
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
          r: Math.max(width, height) * 0.32,
          inner: "rgba(154, 58, 18, 0.26)",
          mid: "rgba(92, 34, 12, 0.09)",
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
        if (age >= MAX_AGE_MS) {
          trailPoints.splice(i, 1);
          continue;
        }
        const life = 1 - age / MAX_AGE_MS;
        const ease = life * life;
        const r = pt.radius + (1 - life) * 58;
        const grad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r);
        grad.addColorStop(0, `rgba(255, 168, 92, ${(0.34 * ease * pt.strength).toFixed(3)})`);
        grad.addColorStop(0.4, `rgba(249, 115, 22, ${(0.24 * ease * pt.strength).toFixed(3)})`);
        grad.addColorStop(0.75, `rgba(154, 52, 18, ${(0.1 * ease * pt.strength).toFixed(3)})`);
        grad.addColorStop(1, "rgba(7, 7, 9, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReducedMotion || trailPoints.length > 0) {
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

  initBannerCanvas();
  initLiquidGlass();
  initMascots();
  initHoloCards(document);
  window.VeriDeskEffects = { initHoloCards };
})();
