import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

const CHANNELS = [
  {
    id: "01",
    title: "BOSS BATTLE",
    meta: "BLENDER • CHARACTER & CINEMATIC LIGHTING",
    tech: "24 FPS • STEREO • ARCHIVE REEL 01",
    src: "assets/videos/ch01_showcase.mp4",
  },
  {
    id: "02",
    title: "HAIL MARY",
    meta: "BLENDER • CINEMATIC & ATMOSPHERE",
    tech: "24 FPS • STEREO • ARCHIVE REEL 02",
    src: "assets/videos/ch02_hailmary.mp4",
  },
  {
    id: "03",
    title: "OBJECT TRACKING",
    meta: "BLENDER • MOTION TRACKING & COMPOSITING",
    tech: "24 FPS • STEREO • ARCHIVE REEL 03",
    src: "assets/videos/ch03_object_tracking.mp4",
  },
  {
    id: "04",
    title: "ALPINE DRIFT",
    meta: "BLENDER • AUTOMOTIVE & ATMOSPHERE",
    tech: "24 FPS • STEREO • ARCHIVE REEL 04",
    src: "assets/videos/ch04_mustang.mp4",
  },
  {
    id: "05",
    title: "REEL 0992",
    meta: "BLENDER • 3D ANIMATION & RENDER",
    tech: "24 FPS • STEREO • ARCHIVE REEL 05",
    src: "assets/videos/ch05_0992.mp4",
  },
  {
    id: "06",
    title: "SCENE V2",
    meta: "BLENDER • ENVIRONMENT & LIGHTING",
    tech: "24 FPS • STEREO • ARCHIVE REEL 06",
    src: "assets/videos/ch06_scene_v2.mp4",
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
    vec2 offset = centered.yx / 5.8;
    centered = centered + centered * offset * offset;
    return centered * 0.5 + 0.5;
  }

  void main() {
    vec2 uv = curveUV(vUv);

    // Brief horizontal sync jitter on channel switch
    float tear = (hash(vec2(floor(uv.y * 48.0), floor(uTime * 32.0))) - 0.5) * 0.065 * uStatic;
    uv.x += tear;

    // Outside curved tube border -> deep inner bezel shadow
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      gl_FragColor = vec4(0.012, 0.012, 0.014, 1.0);
      return;
    }

    // Aspect-preserving cover UV mapping with slight overscan to eliminate baked-in letterboxing
    vec2 sampleUv = uv;
    float ratio = uVideoAspect / max(0.01, uScreenAspect);
    if (ratio > 1.0) {
      sampleUv.x = (sampleUv.x - 0.5) / ratio + 0.5;
    } else {
      sampleUv.y = (sampleUv.y - 0.5) * ratio + 0.5;
    }
    sampleUv = (sampleUv - 0.5) / 1.18 + 0.5;

    // Fine chromatic convergence offset (crisp detail preserved)
    float ca = 0.0009 + uStatic * 0.008;
    vec3 col;
    if (uHasVideo > 0.5) {
      col.r = texture2D(uTexture, clamp(sampleUv + vec2(ca, 0.0), 0.001, 0.999)).r;
      col.g = texture2D(uTexture, clamp(sampleUv, 0.001, 0.999)).g;
      col.b = texture2D(uTexture, clamp(sampleUv - vec2(ca, 0.0), 0.001, 0.999)).b;
    } else {
      col = vec3(0.07, 0.075, 0.085);
    }

    // Balanced phosphor brightness & crisp midtones
    col = pow(max(col, 0.0), vec3(0.96)) * 1.12;

    // Micro-scale horizontal CRT scanlines (~2.7x finer frequency, low contrast)
    float scan = sin(uv.y * 920.0 + uTime * 2.4) * 0.5 + 0.5;
    col *= mix(0.942, 1.018, scan);

    // Fine vertical RGB phosphor aperture triad micro-texture
    vec3 phosphor = 0.972 + 0.028 * sin(uv.x * 1450.0 + vec3(0.0, 2.094, 4.188));
    col *= phosphor;

    // Curved glass studio specular sheen across upper-left & subtle lower-right contour
    float glassDiag = smoothstep(0.12, 0.96, 1.0 - length((uv - vec2(0.22, 0.18)) * vec2(1.15, 1.45)));
    float glassRim = smoothstep(0.25, 0.95, 1.0 - length((uv - vec2(0.82, 0.84)) * vec2(1.4, 1.6)));
    col += vec3(0.075, 0.08, 0.088) * pow(glassDiag, 2.1);
    col += vec3(0.022, 0.024, 0.028) * pow(glassRim, 2.6);

    // Channel-switch analog static burst
    float snow = hash(floor(uv * vec2(320.0, 220.0)) + floor(uTime * 60.0));
    float band = smoothstep(0.0, 1.0, sin(uv.y * 22.0 - uTime * 24.0) * 0.5 + 0.5);
    vec3 staticCol = vec3(mix(snow, snow * (0.65 + 0.35 * band), 0.55));
    col = mix(col, staticCol, clamp(uStatic, 0.0, 0.92));

    // Soft glass edge vignette
    vec2 vigUv = uv * (1.0 - uv.yx);
    float vig = pow(max(0.0, vigUv.x * vigUv.y * 16.0), 0.22);
    col *= mix(0.56, 1.0, vig);

    gl_FragColor = vec4(col, 1.0);
  }
`;

function createContactShadowMesh() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");

  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.05,
    size * 0.5,
    size * 0.5,
    size * 0.48
  );
  grad.addColorStop(0.0, "rgba(0, 0, 0, 0.78)");
  grad.addColorStop(0.42, "rgba(0, 0, 0, 0.48)");
  grad.addColorStop(0.75, "rgba(0, 0, 0, 0.14)");
  grad.addColorStop(1.0, "rgba(0, 0, 0, 0.0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const geo = new THREE.PlaneGeometry(3.45, 2.65);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.92,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  return { mesh, geo, mat, tex };
}

function initCRTShowcase() {
  const layer = document.getElementById("renders-gallery-layer");
  const canvasHost = document.getElementById("crt-canvas-host");
  if (!layer || !canvasHost) return;

  const prevBtn = document.getElementById("crt-prev-btn");
  const nextBtn = document.getElementById("crt-next-btn");
  const activeNumEl = document.getElementById("crt-active-num");
  const titleEl = document.getElementById("crt-channel-title");
  const metaEl = document.getElementById("crt-channel-meta");
  const techEl = document.getElementById("crt-tech-meta");
  const loadingEl = document.getElementById("crt-loading-badge");
  const dragCueEl = document.getElementById("crt-drag-cue");
  const channelBtns = Array.from(layer.querySelectorAll(".crt-ch-num"));

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Resting 3/4 editorial angle (~ -13 deg Y reveals right casing depth, +3 deg X subtle top plane)
  const REST_ROT_Y = THREE.MathUtils.degToRad(-13);
  const REST_ROT_X = THREE.MathUtils.degToRad(3);
  const MAX_DRAG_Y = THREE.MathUtils.degToRad(35);
  const MAX_DRAG_X = THREE.MathUtils.degToRad(20);

  // Scene & Camera
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0.08, 4.7);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  canvasHost.appendChild(renderer.domElement);

  // Minimal Dark-Mode Editorial Lighting: crisp rim separation + inner-bezel screen bounce
  const hemiLight = new THREE.HemisphereLight(0xd8dde6, 0x0c0c0e, 0.48);
  scene.add(hemiLight);

  const rimTopLeft = new THREE.DirectionalLight(0xeef2f7, 2.9);
  rimTopLeft.position.set(-3.8, 4.4, -2.2);
  scene.add(rimTopLeft);

  const rimRight = new THREE.DirectionalLight(0xf6ead7, 2.1);
  rimRight.position.set(4.2, 3.4, -2.0);
  scene.add(rimRight);

  const keySoft = new THREE.DirectionalLight(0xfffaf2, 0.78);
  keySoft.position.set(1.2, 2.1, 4.4);
  scene.add(keySoft);

  const screenGlowLight = new THREE.PointLight(0xffe8c8, 1.85, 5.2, 1.7);
  screenGlowLight.position.set(-0.18, 0.04, 1.48);
  scene.add(screenGlowLight);

  // Pivot group for 3D CRT monitor + grounded contact shadow
  const tvPivot = new THREE.Group();
  tvPivot.rotation.set(REST_ROT_X, REST_ROT_Y, 0);
  scene.add(tvPivot);

  const contactShadow = createContactShadowMesh();
  contactShadow.mesh.position.set(0, -1.02, -0.05);
  scene.add(contactShadow.mesh);

  // Reusable HTML5 <video> + THREE.VideoTexture
  const video = document.createElement("video");
  video.loop = true;
  video.muted = true;
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.setAttribute("muted", "");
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
      uStatic: { value: 0.42 },
      uVideoAspect: { value: 16 / 9 },
      uScreenAspect: { value: 4 / 3 },
      uHasVideo: { value: 0.0 },
    },
  });

  let currentIdx = 0;
  let staticBurst = 0.42;
  let hasLoadedFirstVideo = false;
  let loadToken = 0;

  const tryPlayVideo = (token) => {
    if (token !== loadToken || !isActive) return;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {});
    }
  };

  const updateChannelUI = (idx) => {
    const ch = CHANNELS[idx];
    if (activeNumEl) activeNumEl.textContent = ch.id;
    if (titleEl) titleEl.textContent = ch.title;
    if (metaEl) metaEl.textContent = ch.meta;
    if (techEl) techEl.textContent = ch.tech;
    channelBtns.forEach((btn, i) => {
      btn.classList.toggle("is-active-num", i === idx);
      btn.setAttribute("aria-pressed", i === idx ? "true" : "false");
    });
  };

  const loadChannel = (idx, triggerBurst = true) => {
    const nextIdx = ((idx % CHANNELS.length) + CHANNELS.length) % CHANNELS.length;
    currentIdx = nextIdx;
    const ch = CHANNELS[nextIdx];
    updateChannelUI(nextIdx);
    if (triggerBurst) {
      staticBurst = 0.88;
    }

    const token = ++loadToken;
    crtMaterial.uniforms.uHasVideo.value = 0.0;
    video.pause();
    video.src = ch.src;
    video.load();
    tryPlayVideo(token);
  };

  video.addEventListener("loadedmetadata", () => {
    if (video.videoWidth > 0 && video.videoHeight > 0) {
      crtMaterial.uniforms.uVideoAspect.value = video.videoWidth / video.videoHeight;
    }
  });

  video.addEventListener("canplay", () => {
    tryPlayVideo(loadToken);
  });

  video.addEventListener("playing", () => {
    crtMaterial.uniforms.uHasVideo.value = 1.0;
    hasLoadedFirstVideo = true;
    videoTexture.needsUpdate = true;
  });

  video.addEventListener("loadeddata", () => {
    crtMaterial.uniforms.uHasVideo.value = 1.0;
    hasLoadedFirstVideo = true;
    videoTexture.needsUpdate = true;
  });

  video.addEventListener("error", () => {
    console.warn("[CRTMonitor] Video load/decode error:", video.src, video.error);
  });

  // Load Retro CRT TV GLB with Draco support
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.7/");
  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);

  let loadedRoot = null;

  // Generous unclipped framing on desktop & mobile (even under +/-35 deg H, +/-20 deg V rotation)
  const fitCameraToViewport = () => {
    const w = Math.max(1, canvasHost.clientWidth || window.innerWidth);
    const h = Math.max(1, canvasHost.clientHeight || window.innerHeight);
    const aspect = w / h;
    camera.aspect = aspect;

    const isMobile = window.innerWidth <= 820;
    if (isMobile) {
      camera.fov = 38;
      // Guarantee full width + height margin on narrow 390px-430px viewports
      const zDist = Math.max(4.75, 4.15 / Math.max(0.68, aspect));
      camera.position.set(0, 0.08, zDist);
    } else {
      camera.fov = 34;
      const zDist = aspect < 1.35 ? 5.15 : 4.65;
      camera.position.set(0, 0.1, zDist);
    }
    camera.lookAt(0, -0.02, 0);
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
        if (obj.name === "Object_6" || matName === ".008" || /screen/i.test(obj.name)) {
          obj.material = crtMaterial;
        } else if (obj.name === "Object_8" || matName === ".010") {
          // Subtle curved glass reflection layer over the emissive tube
          if (obj.material) {
            obj.material.transparent = true;
            obj.material.opacity = 0.14;
            obj.material.roughness = 0.05;
            obj.material.metalness = 0.22;
            obj.material.depthWrite = false;
            obj.material.needsUpdate = true;
          }
        } else if (obj.material && obj.material.isMeshStandardMaterial) {
          obj.material.roughness = Math.min(0.84, (obj.material.roughness ?? 0.62) + 0.04);
          obj.material.needsUpdate = true;
        }
      });

      console.log("[CRTMonitor] Loaded retro-crt-tv.glb meshes:", meshNames);

      // Align +X screen to +Z front, then normalize size and center
      loadedRoot.rotation.y = -Math.PI / 2;
      loadedRoot.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(loadedRoot);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const targetScale = 2.15 / maxDim;
      loadedRoot.scale.setScalar(targetScale);
      loadedRoot.position.set(
        -center.x * targetScale,
        -center.y * targetScale,
        -center.z * targetScale
      );

      // Position grounded contact shadow flush beneath the CRT casing feet
      const scaledHalfH = (size.y * targetScale) * 0.5;
      contactShadow.mesh.position.set(0.04, -scaledHalfH - 0.02, -0.06);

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

  // Channel Controls: Inline Chevrons, Channel Numbers, Keyboard Arrows
  if (prevBtn) prevBtn.addEventListener("click", () => loadChannel(currentIdx - 1, true));
  if (nextBtn) nextBtn.addEventListener("click", () => loadChannel(currentIdx + 1, true));

  channelBtns.forEach((btn, idx) => {
    btn.setAttribute("aria-label", `Channel ${CHANNELS[idx]?.id || idx + 1}: ${CHANNELS[idx]?.title || ""}`);
    btn.addEventListener("click", () => loadChannel(idx, true));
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

  // Drag-to-Rotate (Desktop Mouse + Mobile Touch without blocking vertical scroll) + Subtle Mouse Sway
  let isDragging = false;
  let activePointerId = null;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragBaseRotY = 0;
  let dragBaseRotX = 0;
  let dragTargetY = 0;
  let dragTargetX = 0;
  let currentRotY = REST_ROT_Y;
  let currentRotX = REST_ROT_X;
  let swayTargetY = 0;
  let swayTargetX = 0;
  let hasDraggedOnce = false;

  // Touch-intent state so vertical page scroll is never hijacked on mobile
  let touchId = null;
  let touchIntent = "none"; // "none" | "drag" | "scroll"
  let touchStartClientX = 0;
  let touchStartClientY = 0;

  const dismissDragCue = () => {
    if (hasDraggedOnce) return;
    hasDraggedOnce = true;
    if (dragCueEl) dragCueEl.classList.add("is-dismissed");
  };

  const clampDrag = (rotY, rotX) => ({
    y: THREE.MathUtils.clamp(rotY, -MAX_DRAG_Y, MAX_DRAG_Y),
    x: THREE.MathUtils.clamp(rotX, -MAX_DRAG_X, MAX_DRAG_X),
  });

  const onMousePointerDown = (e) => {
    if (e.pointerType === "touch") return; // handled by touch listeners for non-blocking scroll
    if (e.button !== 0) return;
    isDragging = true;
    activePointerId = e.pointerId;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragBaseRotY = currentRotY - REST_ROT_Y;
    dragBaseRotX = currentRotX - REST_ROT_X;
    dragTargetY = dragBaseRotY;
    dragTargetX = dragBaseRotX;
    canvasHost.classList.add("is-dragging");
    if (canvasHost.setPointerCapture) {
      try {
        canvasHost.setPointerCapture(e.pointerId);
      } catch (_) {}
    }
  };

  const onWindowPointerMove = (e) => {
    if (layer.classList.contains("is-hidden")) return;

    if (isDragging && e.pointerId === activePointerId) {
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.hypot(dx, dy) > 4) dismissDragCue();
      const clamped = clampDrag(dragBaseRotY + dx * 0.0058, dragBaseRotX + dy * 0.0044);
      dragTargetY = clamped.y;
      dragTargetX = clamped.x;
      return;
    }

    if (e.pointerType !== "touch") {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      swayTargetY = nx * 0.11;
      swayTargetX = ny * 0.065;
    }
  };

  const endMouseDrag = (e) => {
    if (!isDragging || (e && e.pointerId !== activePointerId)) return;
    isDragging = false;
    activePointerId = null;
    dragTargetY = 0;
    dragTargetX = 0;
    canvasHost.classList.remove("is-dragging");
  };

  const onTouchStart = (e) => {
    if (!e.touches || e.touches.length !== 1) return;
    const t = e.touches[0];
    touchId = t.identifier;
    touchIntent = "none";
    touchStartClientX = t.clientX;
    touchStartClientY = t.clientY;
    dragBaseRotY = currentRotY - REST_ROT_Y;
    dragBaseRotX = currentRotX - REST_ROT_X;
  };

  const onTouchMove = (e) => {
    if (touchId === null || !e.touches) return;
    const t = Array.from(e.touches).find((pt) => pt.identifier === touchId);
    if (!t) return;

    const dx = t.clientX - touchStartClientX;
    const dy = t.clientY - touchStartClientY;

    if (touchIntent === "none") {
      if (Math.hypot(dx, dy) < 8) return;
      // Only claim gesture for 3D rotation if predominantly horizontal; let vertical scroll pass through
      if (Math.abs(dx) > Math.abs(dy) * 1.1) {
        touchIntent = "drag";
        isDragging = true;
        canvasHost.classList.add("is-dragging");
        dismissDragCue();
      } else {
        touchIntent = "scroll";
        return;
      }
    }

    if (touchIntent === "drag") {
      if (e.cancelable) e.preventDefault();
      const clamped = clampDrag(dragBaseRotY + dx * 0.0068, dragBaseRotX + dy * 0.0046);
      dragTargetY = clamped.y;
      dragTargetX = clamped.x;
    }
  };

  const onTouchEnd = () => {
    if (touchIntent === "drag") {
      isDragging = false;
      dragTargetY = 0;
      dragTargetX = 0;
      canvasHost.classList.remove("is-dragging");
    }
    touchId = null;
    touchIntent = "none";
  };

  canvasHost.addEventListener("pointerdown", onMousePointerDown);
  window.addEventListener("pointermove", onWindowPointerMove, { passive: true });
  window.addEventListener("pointerup", endMouseDrag);
  window.addEventListener("pointercancel", endMouseDrag);
  canvasHost.addEventListener("touchstart", onTouchStart, { passive: true });
  canvasHost.addEventListener("touchmove", onTouchMove, { passive: false });
  canvasHost.addEventListener("touchend", onTouchEnd, { passive: true });
  canvasHost.addEventListener("touchcancel", onTouchEnd, { passive: true });

  window.addEventListener("resize", fitCameraToViewport, { passive: true });
  fitCameraToViewport();
  updateChannelUI(0);

  // Lazy-start & pause loop when #renders-gallery-layer is hidden/off-screen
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

    if (staticBurst > 0.001) {
      staticBurst = Math.max(0, staticBurst - dt * 2.8);
    }
    crtMaterial.uniforms.uStatic.value = staticBurst;

    // Subtle warm-neutral screen glow on inner bezel
    screenGlowLight.intensity = 1.2 + Math.sin(now * 0.0038) * 0.09 + staticBurst * 0.55;

    // Target orientation: drag offset while dragging, gentle spring-back + subtle cursor sway when released
    const desiredY = isDragging ? REST_ROT_Y + dragTargetY : REST_ROT_Y + swayTargetY;
    const desiredX = isDragging ? REST_ROT_X + dragTargetX : REST_ROT_X + swayTargetX;
    const damp = isDragging ? 0.18 : 0.065;

    currentRotY += (desiredY - currentRotY) * damp;
    currentRotX += (desiredX - currentRotX) * damp;

    const idleFloat = prefersReducedMotion || isDragging ? 0 : Math.sin(now * 0.0011) * 0.016;
    tvPivot.rotation.y = currentRotY;
    tvPivot.rotation.x = currentRotX;
    tvPivot.position.y = idleFloat;

    // Keep contact shadow softly aligned with TV orientation
    contactShadow.mesh.rotation.z = -currentRotY * 0.35;

    if (video.readyState >= 2 && !video.paused && !video.ended) {
      videoTexture.needsUpdate = true;
    }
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

  const classObs = new MutationObserver(() => {
    setActive(!layer.classList.contains("is-hidden"));
  });
  classObs.observe(layer, { attributes: true, attributeFilter: ["class"] });
  setActive(!layer.classList.contains("is-hidden"));

  // Clean GPU, texture, geometry & video disposal
  const dispose = () => {
    setActive(false);
    classObs.disconnect();
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("pointermove", onWindowPointerMove);
    window.removeEventListener("pointerup", endMouseDrag);
    window.removeEventListener("pointercancel", endMouseDrag);
    window.removeEventListener("resize", fitCameraToViewport);
    canvasHost.removeEventListener("pointerdown", onMousePointerDown);
    canvasHost.removeEventListener("touchstart", onTouchStart);
    canvasHost.removeEventListener("touchmove", onTouchMove);
    canvasHost.removeEventListener("touchend", onTouchEnd);
    canvasHost.removeEventListener("touchcancel", onTouchEnd);

    video.pause();
    video.removeAttribute("src");
    video.load();
    videoTexture.dispose();
    crtMaterial.dispose();
    contactShadow.geo.dispose();
    contactShadow.mat.dispose();
    contactShadow.tex.dispose();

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
