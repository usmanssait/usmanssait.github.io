import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

const CHANNELS = [
  {
    id: "01",
    title: "BOSS BATTLE",
    meta: "BLENDER · CHARACTER & LIGHTING",
    src: "assets/videos/ch01_showcase.mp4",
    poster: "assets/showcase/render_2.jpg",
  },
  {
    id: "02",
    title: "CINEMATIC SEQUENCE",
    meta: "BLENDER · 3D ANIMATION",
    src: "assets/videos/ch02_render.mp4",
    poster: "assets/showcase/render_1.jpg",
  },
  {
    id: "03",
    title: "MOTION ARCHIVE",
    meta: "BLENDER · VISUAL DIRECTION",
    src: "assets/videos/ch03_reel.mp4",
    poster: "assets/showcase/render_alt_realities.jpg",
  },
  {
    id: "04",
    title: "ALPINE DRIFT",
    meta: "BLENDER · AUTOMOTIVE & ATMOSPHERE",
    src: "assets/videos/ch04_mustang.mp4",
    poster: "assets/showcase/render_5.jpg",
  },
  {
    id: "05",
    title: "VERTICAL HILL",
    meta: "BLENDER · ENVIRONMENT & MOTION",
    src: "assets/videos/ch05_hill.mp4",
    poster: "assets/showcase/render_product.jpg",
  },
];

const CRT_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CRT_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTexture;
  uniform float uTime;
  uniform float uStatic;
  uniform float uVideoAspect;
  uniform float uScreenAspect;
  uniform float uHasVideo;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  vec2 curveUV(vec2 uv) {
    vec2 centered = uv * 2.0 - 1.0;
    vec2 offset = centered.yx / 5.4;
    centered = centered + centered * offset * offset;
    return centered * 0.5 + 0.5;
  }

  void main() {
    vec2 uv = curveUV(vUv);

    // Slight horizontal sync jitter during channel switch
    float tear = (hash(vec2(floor(uv.y * 42.0), floor(uTime * 30.0))) - 0.5) * 0.08 * uStatic;
    uv.x += tear;

    // Outside curved glass border -> deep CRT bezel shadow
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      gl_FragColor = vec4(0.015, 0.015, 0.018, 1.0);
      return;
    }

    // Aspect-preserving cover UV mapping (prevents vertical/wide video stretching on 4:3 tube)
    vec2 sampleUv = uv;
    float ratio = uVideoAspect / max(0.01, uScreenAspect);
    if (ratio > 1.0) {
      sampleUv.x = (sampleUv.x - 0.5) / ratio + 0.5;
    } else {
      sampleUv.y = (sampleUv.y - 0.5) * ratio + 0.5;
    }

    // Subtle chromatic phosphor separation
    float ca = 0.0022 + uStatic * 0.01;
    vec3 col;
    if (uHasVideo > 0.5) {
      col.r = texture2D(uTexture, clamp(sampleUv + vec2(ca, 0.0), 0.001, 0.999)).r;
      col.g = texture2D(uTexture, clamp(sampleUv, 0.001, 0.999)).g;
      col.b = texture2D(uTexture, clamp(sampleUv - vec2(ca, 0.0), 0.001, 0.999)).b;
    } else {
      col = vec3(0.08, 0.09, 0.11);
    }

    // Slight brightness & phosphor punch boost
    col = pow(max(col, 0.0), vec3(0.95)) * 1.16;

    // Subtle horizontal CRT scanlines
    float scan = sin(uv.y * 340.0 + uTime * 3.0) * 0.5 + 0.5;
    col *= mix(0.86, 1.04, scan);

    // Faint vertical RGB phosphor aperture grille stripes
    vec3 phosphor = 0.94 + 0.06 * sin(uv.x * 540.0 + vec3(0.0, 2.094, 4.188));
    col *= phosphor;

    // Channel-switch analog TV static / snow burst
    float snow = hash(floor(uv * vec2(260.0, 180.0)) + floor(uTime * 60.0));
    float band = smoothstep(0.0, 1.0, sin(uv.y * 18.0 - uTime * 22.0) * 0.5 + 0.5);
    vec3 staticCol = vec3(mix(snow, snow * (0.65 + 0.35 * band), 0.6));
    col = mix(col, staticCol, clamp(uStatic, 0.0, 0.94));

    // Soft glass edge vignette
    vec2 vigUv = uv * (1.0 - uv.yx);
    float vig = pow(max(0.0, vigUv.x * vigUv.y * 16.0), 0.24);
    col *= mix(0.45, 1.0, vig);

    gl_FragColor = vec4(col, 1.0);
  }
`;

function initCRTShowcase() {
  const layer = document.getElementById("renders-gallery-layer");
  const canvasHost = document.getElementById("crt-canvas-host");
  if (!layer || !canvasHost) return;

  const prevBtn = document.getElementById("crt-prev-btn");
  const nextBtn = document.getElementById("crt-next-btn");
  const chBadgeEl = document.getElementById("crt-channel-badge");
  const titleEl = document.getElementById("crt-channel-title");
  const metaEl = document.getElementById("crt-channel-meta");
  const loadingEl = document.getElementById("crt-loading-badge");
  const gridNums = Array.from(layer.querySelectorAll(".renders-grid-lines span"));

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Scene & Camera
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0.04, 4.4);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  canvasHost.appendChild(renderer.domElement);

  // Dark-Mode Studio Lighting: rim lighting for retro casing + screen glow point light
  const hemiLight = new THREE.HemisphereLight(0xcbd5e1, 0x111215, 0.42);
  scene.add(hemiLight);

  const rimLeft = new THREE.DirectionalLight(0xe2e8f0, 2.2);
  rimLeft.position.set(-4.2, 3.6, -2.2);
  scene.add(rimLeft);

  const rimRight = new THREE.DirectionalLight(0xfef3c7, 1.35);
  rimRight.position.set(4.0, 2.4, -1.8);
  scene.add(rimRight);

  const keySoft = new THREE.DirectionalLight(0xffffff, 0.85);
  keySoft.position.set(1.6, 2.2, 4.2);
  scene.add(keySoft);

  const screenGlowLight = new THREE.PointLight(0xdbeafe, 1.45, 5.2, 1.8);
  screenGlowLight.position.set(0, 0.05, 1.42);
  scene.add(screenGlowLight);

  // Pivot group for smooth mouse/touch parallax
  const tvPivot = new THREE.Group();
  scene.add(tvPivot);

  // Reusable HTML5 <video> + VideoTexture (memory-clean channel switching)
  const video = document.createElement("video");
  video.loop = true;
  video.muted = true;
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.setAttribute("muted", "");
  video.crossOrigin = "anonymous";
  video.preload = "auto";

  const videoTexture = new THREE.VideoTexture(video);
  videoTexture.colorSpace = THREE.SRGBColorSpace;
  videoTexture.flipY = false;
  videoTexture.minFilter = THREE.LinearFilter;
  videoTexture.magFilter = THREE.LinearFilter;
  videoTexture.generateMipmaps = false;

  const crtMaterial = new THREE.ShaderMaterial({
    vertexShader: CRT_VERTEX_SHADER,
    fragmentShader: CRT_FRAGMENT_SHADER,
    uniforms: {
      uTexture: { value: videoTexture },
      uTime: { value: 0 },
      uStatic: { value: 0.45 },
      uVideoAspect: { value: 16 / 9 },
      uScreenAspect: { value: 4 / 3 },
      uHasVideo: { value: 0.0 },
    },
  });

  let currentIdx = 0;
  let staticBurst = 0.45;
  let hasLoadedFirstVideo = false;

  const updateChannelUI = (idx) => {
    const ch = CHANNELS[idx];
    if (chBadgeEl) chBadgeEl.textContent = `CH ${ch.id} / 0${CHANNELS.length}`;
    if (titleEl) titleEl.textContent = ch.title;
    if (metaEl) metaEl.textContent = ch.meta;
    gridNums.forEach((el, i) => {
      el.classList.toggle("is-active-num", i === idx);
      el.setAttribute("aria-pressed", i === idx ? "true" : "false");
    });
  };

  const loadChannel = (idx, triggerBurst = true) => {
    const nextIdx = ((idx % CHANNELS.length) + CHANNELS.length) % CHANNELS.length;
    currentIdx = nextIdx;
    const ch = CHANNELS[nextIdx];
    updateChannelUI(nextIdx);
    if (triggerBurst) {
      staticBurst = 0.94;
    }

    video.src = ch.src;
    video.load();
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {});
    }
  };

  video.addEventListener("loadedmetadata", () => {
    if (video.videoWidth > 0 && video.videoHeight > 0) {
      crtMaterial.uniforms.uVideoAspect.value = video.videoWidth / video.videoHeight;
    }
  });

  video.addEventListener("playing", () => {
    crtMaterial.uniforms.uHasVideo.value = 1.0;
    hasLoadedFirstVideo = true;
  });

  video.addEventListener("loadeddata", () => {
    crtMaterial.uniforms.uHasVideo.value = 1.0;
    hasLoadedFirstVideo = true;
  });

  // Load Retro CRT TV GLB with Draco support
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.7/");
  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);

  let loadedRoot = null;

  const fitCameraToViewport = () => {
    const w = Math.max(1, canvasHost.clientWidth || window.innerWidth);
    const h = Math.max(1, canvasHost.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    const isPortrait = w / h < 0.85;
    camera.fov = isPortrait ? 44 : 36;
    camera.position.set(0, isPortrait ? 0.08 : 0.04, isPortrait ? 5.25 : 4.15);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };

  gltfLoader.load(
    "assets/models/retro-crt-tv.glb",
    (gltf) => {
      loadedRoot = gltf.scene;
      const meshNames = [];

      loadedRoot.traverse((obj) => {
        if (!obj.isMesh) return;
        meshNames.push({
          name: obj.name,
          material: obj.material ? obj.material.name : "none",
        });

        const matName = obj.material ? obj.material.name : "";
        // Target the emissive CRT screen mesh (Object_6 / .008)
        if (obj.name === "Object_6" || matName === ".008" || /screen/i.test(obj.name)) {
          obj.material = crtMaterial;
        } else if (obj.name === "Object_8" || matName === ".010") {
          // Soften the outer glass overlay so our GLSL CRT shader shines crisply with realistic curved glass sheen
          if (obj.material) {
            obj.material.transparent = true;
            obj.material.opacity = 0.11;
            obj.material.roughness = 0.08;
            obj.material.metalness = 0.12;
            obj.material.depthWrite = false;
            obj.material.needsUpdate = true;
          }
        } else if (obj.material && obj.material.isMeshStandardMaterial) {
          // Subtle dark-mode studio polish on casing material
          obj.material.roughness = Math.min(0.85, (obj.material.roughness ?? 0.6) + 0.05);
          obj.material.needsUpdate = true;
        }
      });

      console.log("[CRTMonitor] Loaded retro-crt-tv.glb meshes:", meshNames);

      // Rotate so the +X screen faces straight toward +Z camera, then normalize scale & center via Box3
      loadedRoot.rotation.y = -Math.PI / 2;
      loadedRoot.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(loadedRoot);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const targetScale = 2.35 / maxDim;
      loadedRoot.scale.setScalar(targetScale);
      loadedRoot.position.set(
        -center.x * targetScale,
        -center.y * targetScale,
        -center.z * targetScale
      );

      tvPivot.add(loadedRoot);
      if (loadingEl) loadingEl.classList.add("is-hidden");
      fitCameraToViewport();
    },
    undefined,
    (err) => {
      console.error("[CRTMonitor] Failed to load retro-crt-tv.glb:", err);
      if (loadingEl) loadingEl.textContent = "CRT SIGNAL OFFLINE";
    }
  );

  // Controls: Arrows, Timeline Numbers, Keyboard Arrows
  if (prevBtn) prevBtn.addEventListener("click", () => loadChannel(currentIdx - 1, true));
  if (nextBtn) nextBtn.addEventListener("click", () => loadChannel(currentIdx + 1, true));

  gridNums.forEach((span, idx) => {
    span.setAttribute("role", "button");
    span.setAttribute("tabindex", "0");
    span.setAttribute("aria-label", `Channel 0${idx + 1}: ${CHANNELS[idx]?.title || ""}`);
    span.addEventListener("click", () => loadChannel(idx, true));
    span.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        loadChannel(idx, true);
      }
    });
  });

  const onKeyDown = (e) => {
    if (layer.classList.contains("is-hidden")) return;
    if (e.key === "ArrowLeft") {
      loadChannel(currentIdx - 1, true);
    } else if (e.key === "ArrowRight") {
      loadChannel(currentIdx + 1, true);
    }
  };
  window.addEventListener("keydown", onKeyDown);

  // Smooth Mouse & Touch Drag Parallax
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;

  const onPointerMove = (e) => {
    if (layer.classList.contains("is-hidden")) return;
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    targetX = nx * 0.28;
    targetY = ny * 0.18;
  };
  window.addEventListener("pointermove", onPointerMove, { passive: true });

  // Touch swipe left/right on CRT stage to switch channels on mobile!
  let touchStartX = 0;
  let touchStartY = 0;
  const onTouchStart = (e) => {
    if (!e.touches || !e.touches.length) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  };
  const onTouchEnd = (e) => {
    if (!e.changedTouches || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      loadChannel(currentIdx + (dx < 0 ? 1 : -1), true);
    }
  };
  canvasHost.addEventListener("touchstart", onTouchStart, { passive: true });
  canvasHost.addEventListener("touchend", onTouchEnd, { passive: true });

  window.addEventListener("resize", fitCameraToViewport, { passive: true });
  fitCameraToViewport();
  updateChannelUI(0);

  // Lazy-start & pause loop when #renders-gallery-layer is hidden/off-screen (0% GPU idle cost!)
  let rafId = null;
  let isActive = false;
  let lastTime = performance.now();

  const renderLoop = (now) => {
    if (!isActive) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(renderLoop);

    const dt = Math.min(0.05, (now - lastTime) * 0.001);
    lastTime = now;

    crtMaterial.uniforms.uTime.value += dt;

    // Decay channel-change static burst smoothly
    if (staticBurst > 0.001) {
      staticBurst = Math.max(0, staticBurst - dt * 2.6);
    }
    crtMaterial.uniforms.uStatic.value = staticBurst;

    // Subtle living phosphor glow pulse onto the retro bezel
    screenGlowLight.intensity = 1.38 + Math.sin(now * 0.004) * 0.12 + staticBurst * 0.65;

    // Smooth parallax lerp + subtle organic hover breath
    currentX += (targetX - currentX) * 0.075;
    currentY += (targetY - currentY) * 0.075;
    const idleY = prefersReducedMotion ? 0 : Math.sin(now * 0.0012) * 0.032;
    const idleRot = prefersReducedMotion ? 0 : Math.cos(now * 0.0009) * 0.025;

    tvPivot.rotation.y = currentX + idleRot;
    tvPivot.rotation.x = currentY;
    tvPivot.position.y = idleY;

    renderer.render(scene, camera);
  };

  const setActive = (nextActive) => {
    if (nextActive === isActive) return;
    isActive = nextActive;
    if (isActive) {
      if (!hasLoadedFirstVideo) {
        loadChannel(currentIdx, true);
      } else {
        const p = video.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
      }
      fitCameraToViewport();
      lastTime = performance.now();
      if (!rafId) rafId = requestAnimationFrame(renderLoop);
    } else {
      video.pause();
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }
  };

  // Observe class changes on #renders-gallery-layer (.is-hidden toggled by effects.js on scroll)
  const classObs = new MutationObserver(() => {
    setActive(!layer.classList.contains("is-hidden"));
  });
  classObs.observe(layer, { attributes: true, attributeFilter: ["class"] });

  // Also check initial visibility
  setActive(!layer.classList.contains("is-hidden"));

  // Clean disposal of geometries, materials, textures, video & WebGL context
  const dispose = () => {
    setActive(false);
    classObs.disconnect();
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("resize", fitCameraToViewport);
    canvasHost.removeEventListener("touchstart", onTouchStart);
    canvasHost.removeEventListener("touchend", onTouchEnd);

    video.pause();
    video.removeAttribute("src");
    video.load();
    videoTexture.dispose();
    crtMaterial.dispose();

    if (loadedRoot) {
      loadedRoot.traverse((obj) => {
        if (!obj.isMesh) return;
        if (obj.geometry) obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!m) return;
          Object.keys(m).forEach((k) => {
            if (m[k] && typeof m[k].dispose === "function") m[k].dispose();
          });
          m.dispose();
        });
      });
    }
    dracoLoader.dispose();
    renderer.dispose();
  };

  window.addEventListener("pagehide", dispose, { once: true });
  window.__crtShowcase = { loadChannel, setActive, dispose, channels: CHANNELS };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initCRTShowcase, { once: true });
} else {
  initCRTShowcase();
}
