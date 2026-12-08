/**
 * Shared visual effects for VeriDesk & Portfolio:
 *   1. Full-viewport interactive triangular tessellation grid + cursor #glow
 *   2. Spring-lerped 3D holographic tilt-and-glare cards (.htg-wrap / .htg-card)
 */
(() => {
  /* 1. Prominent Triangular Tessellation Grid + Cursor Glow */
  const triangleBase = 48;
  const container = document.querySelector(".triangle-container");
  const glow = document.getElementById("glow");

  const createTriangleSet = (_index, _column, row) => {
    if (!container) return;
    const el = document.createElement("div");
    el.classList.add("triangle-set");
    if (row % 2 === 0) el.classList.add("triangle-set--offset");
    container.appendChild(el);
  };

  const instantiateGrid = () => {
    if (!container) return;
    container.innerHTML = "";
    const width = window.innerWidth || document.documentElement.clientWidth;
    const height = window.innerHeight || document.documentElement.clientHeight;
    const columns = Math.ceil(width / (triangleBase * 2)) + 2;
    const rows = Math.ceil((height / triangleBase) * 1.35) + 1;
    container.style.setProperty("--columns", String(columns));

    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < columns; x += 1) {
        createTriangleSet(x + y * columns, x, y);
      }
    }
  };

  window.addEventListener("resize", instantiateGrid);
  instantiateGrid();

  if (glow) {
    let glowX = window.innerWidth * 0.5;
    let glowY = window.innerHeight * 0.35;
    let targetX = glowX;
    let targetY = glowY;
    let glowRaf = null;

    const animateGlow = () => {
      glowX += (targetX - glowX) * 0.16;
      glowY += (targetY - glowY) * 0.16;
      glow.style.left = `${glowX}px`;
      glow.style.top = `${glowY}px`;
      if (Math.abs(targetX - glowX) > 0.4 || Math.abs(targetY - glowY) > 0.4) {
        glowRaf = requestAnimationFrame(animateGlow);
      } else {
        glowRaf = null;
      }
    };

    window.addEventListener(
      "pointermove",
      (event) => {
        targetX = event.clientX;
        targetY = event.clientY;
        if (!glowRaf) {
          glowRaf = requestAnimationFrame(animateGlow);
        }
      },
      { passive: true }
    );
  }

  /* 2. Advanced Spring-Lerped 3D Holographic Tilt & Glare (.htg-wrap / .htg-card) */
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function initHoloCards(root = document) {
    const wraps = root.querySelectorAll(".htg-wrap");
    wraps.forEach((wrap) => {
      if (wrap.dataset.htgBound === "1") return;
      wrap.dataset.htgBound = "1";
      const card = wrap.querySelector(".htg-card");
      if (!card) return;

      const maxTilt = Number(wrap.dataset.htgTilt || 13);
      const state = {
        rx: 0,
        ry: 0,
        mx: 70,
        my: 24,
        fx: 0,
        fy: 0,
        tx: 0,
        ty: 0,
        tmx: 70,
        tmy: 24,
        tfx: 0,
        tfy: 0,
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
        state.tfx = (px - 0.5) * -22;
        state.tfy = (py - 0.5) * -22;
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
        state.tx = -4;
        state.ty = 4;
        state.tmx = 35;
        state.tmy = 28;
        schedule();
      });

      applyVars();
    });
  }

  window.VeriDeskEffects = { initHoloCards };
  initHoloCards(document);
})();
