import * as THREE from "three";

export const DEFAULTS = {
  questions: [{ text: "Nothing to wear?", link: "#nothing" }],
  answer: "We got you.",
  answerLink: "#contact",
  colors: {
    bg: "#111111",
    ink: "#5a5a5a",
    paper: "#f5f2ea",
    tile: "#e8e2d6",
    bg2: "#e8e2d6",
  },
  wipe: false,
  speed: 1,
  tileScale: 1,
  letters: "",
  logo: "",
  uppercase: true,
  // Tunable free-fall & impact parameters (Hero -> About)
  fallGravity: 44,
  fallInitialVelocity: -4.5,
  fallBounce: 0.16,
  bounceStopVelocity: 1.1,
  // Tunable floor tilt & rolling parameters (About -> Projects)
  floorMaxTilt: 0.28,
  rollGravity: 66,
  onStateChange: undefined,
  onProjectsReveal: undefined,
};

const STATE = {
  SWINGING: "SWINGING",
  ROOF_COLLISION: "ROOF_COLLISION",
  FALLING: "FALLING",
  IMPACT: "IMPACT",
  SETTLED: "SETTLED",
  TILTING_ROLL: "TILTING_ROLL",
  DROPPING_TO_PROJECTS: "DROPPING_TO_PROJECTS",
  PROJECTS_SETTLED: "PROJECTS_SETTLED",
};

const norm = (qs) =>
  (qs || [])
    .map((q) =>
      typeof q === "string"
        ? { text: q, link: "#" }
        : { text: q.text || "", link: q.link || "#" }
    )
    .filter((q) => q.text);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rng = (a, b) => a + Math.random() * (b - a);
const smoothstep = (t) => t * t * (3 - 2 * t);
const hex = (value, fallback) => {
  try {
    return new THREE.Color(value || fallback);
  } catch {
    return new THREE.Color(fallback);
  }
};

/** Generates a soft concrete slab alpha mask extending smoothly across the tilting platform. */
function createFloorMaskTexture() {
  const w = 256;
  const h = 128;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) {
    const gradY = ctx.createLinearGradient(0, 0, 0, h);
    gradY.addColorStop(0, "rgba(255,255,255,0)");
    gradY.addColorStop(0.28, "rgba(255,255,255,0.75)");
    gradY.addColorStop(0.55, "rgba(255,255,255,0.92)");
    gradY.addColorStop(0.85, "rgba(255,255,255,0.45)");
    gradY.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradY;
    ctx.fillRect(0, 0, w, h);

    // Gently soften far-right edge while preserving clean left hinge
    ctx.globalCompositeOperation = "destination-in";
    const gradX = ctx.createLinearGradient(0, 0, w, 0);
    gradX.addColorStop(0, "rgba(255,255,255,1)");
    gradX.addColorStop(0.88, "rgba(255,255,255,0.95)");
    gradX.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradX;
    ctx.fillRect(0, 0, w, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** Generates a soft radial shadow pad texture for Projects landing zone. */
function createRadialPadTexture() {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.05,
      size * 0.5,
      size * 0.5,
      size * 0.48
    );
    grad.addColorStop(0, "rgba(255,255,255,0.85)");
    grad.addColorStop(0.6, "rgba(255,255,255,0.35)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createPendulum(root, options = {}) {
  const opts = {
    ...DEFAULTS,
    ...options,
    colors: { ...DEFAULTS.colors, ...(options.colors || {}) },
  };
  opts.questions = norm(opts.questions);
  if (!opts.questions.length) opts.questions = norm(DEFAULTS.questions);

  const canvas = root.querySelector("canvas[data-pendulum-canvas]");
  const heroRoot = root.querySelector("[data-pendulum-hero]") || root;
  const sectionsWrapper = root.querySelector("[data-page-sections]");
  const aboutSectionNode = root.querySelector("[data-about-section]");
  const aboutFloorNode = root.querySelector("[data-about-floor]");
  const projectsSectionNode = root.querySelector("[data-projects-section]");
  const projectsFloorNode = root.querySelector("[data-projects-floor]");
  const cordNode = root.querySelector("[data-pendulum-cord]");
  const questionNode = root.querySelector("[data-pendulum-question]");
  const answerNode = root.querySelector("[data-pendulum-answer]");
  const hitNode = root.querySelector("[data-pendulum-hit]");

  if (!canvas || !cordNode) {
    throw new Error("Pendulum markup is incomplete.");
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, -0.15, 13.8);
  const vFovRad = THREE.MathUtils.degToRad(camera.fov);

  // Studio light rig — Y-tracked to camera so metallic ball reflections stay identical everywhere
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x332211, 2.4);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 3.4);
  keyLight.position.set(-3, 6, 7);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0xffffff, 80, 22);
  rimLight.position.set(4, 1, 4);
  scene.add(rimLight);

  // Scene-level groups for seamless reparenting (ZERO duplication of ball mesh)
  const pendulumGroup = new THREE.Group();
  const freeGroup = new THREE.Group();
  // floorGroup pivots around its left hinge edge (u = 0) to tilt clockwise down to the right
  const floorGroup = new THREE.Group();
  const projFloorGroup = new THREE.Group();
  scene.add(pendulumGroup);
  scene.add(freeGroup);
  scene.add(floorGroup);
  scene.add(projFloorGroup);
  floorGroup.visible = false;
  projFloorGroup.visible = false;

  // Pendulum geometry & constraint
  const anchor = new THREE.Vector3(0, 3.8, 0);
  const length = 5.8;
  const movementPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const planeIntersect = new THREE.Vector3();

  // Single persistent 3D metallic ball (reused across Hero -> About -> Projects)
  const ballRadius = 0.88;
  const ballGeometry = new THREE.SphereGeometry(ballRadius, 64, 64);
  const ballMaterial = new THREE.MeshPhysicalMaterial({
    color: hex(opts.colors.tile, "#e8e2d6"),
    metalness: 0.65,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const ball = new THREE.Mesh(ballGeometry, ballMaterial);
  ball.scale.setScalar(opts.tileScale || 1);
  pendulumGroup.add(ball);

  // Metallic collar cap (moves physically with the ball through impact & rolling)
  const capGeometry = new THREE.CylinderGeometry(0.12, 0.18, 0.22, 32);
  const capMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.9,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  const cap = new THREE.Mesh(capGeometry, capMaterial);
  pendulumGroup.add(cap);

  // Invisible hit mesh for generous touch/mouse grab target
  const hitGeometry = new THREE.SphereGeometry(1.8, 16, 16);
  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });
  const hitTarget = new THREE.Mesh(hitGeometry, hitMaterial);
  pendulumGroup.add(hitTarget);

  // Hanging cord connecting anchor to top of ball
  const ropeGeometry = new THREE.BufferGeometry();
  const ropePositions = new Float32Array(6);
  ropeGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(ropePositions, 3)
  );
  const ropeMaterial = new THREE.LineBasicMaterial({
    color: 0xe8e1d8,
    transparent: true,
    opacity: 0.88,
  });
  const rope = new THREE.Line(ropeGeometry, ropeMaterial);
  pendulumGroup.add(rope);

  // Hero ground shadow tracking under swinging ball
  const shadowGeometry = new THREE.CircleGeometry(1.25, 40);
  const shadowMaterial = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.15,
  });
  const heroShadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
  heroShadow.scale.set(1.4, 0.25, 1);
  heroShadow.position.set(0, -3.4, -0.2);
  pendulumGroup.add(heroShadow);

  // ── About Mechanical Concrete Platform (hinged at u = 0) ───────────────────
  const floorMaskTex = createFloorMaskTexture();
  const floorSlabGeo = new THREE.PlaneGeometry(1, 14);
  floorSlabGeo.rotateX(-Math.PI / 2);
  floorSlabGeo.translate(0.5, 0, 0); // Left hinge edge locked at u = 0
  const floorSlabMat = new THREE.MeshStandardMaterial({
    color: 0x1a1917,
    roughness: 0.96,
    metalness: 0.04,
    alphaMap: floorMaskTex,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const floorSlab = new THREE.Mesh(floorSlabGeo, floorSlabMat);
  floorSlab.renderOrder = 1;
  floorGroup.add(floorSlab);

  // Heavy mechanical concrete/steel platform beam below top surface (rotates cleanly with floor)
  const floorBeamGeo = new THREE.BoxGeometry(1, 0.18, 0.56);
  floorBeamGeo.translate(0.5, -0.09, 0); // Top edge sits flush at v = 0
  const floorBeamMat = new THREE.MeshStandardMaterial({
    color: 0x1e1c19,
    roughness: 0.85,
    metalness: 0.22,
  });
  const floorBeam = new THREE.Mesh(floorBeamGeo, floorBeamMat);
  floorBeam.renderOrder = 1;
  floorGroup.add(floorBeam);

  // Crisp architectural platform seam hairline along v = 0 (moves with floor during tilt)
  const floorHairlineGeo = new THREE.BufferGeometry();
  floorHairlineGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(
      new Float32Array([0, 0.002, 0.285, 1, 0.002, 0.285]),
      3
    )
  );
  const floorHairlineMat = new THREE.LineBasicMaterial({
    color: 0xf5f2ea,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  const floorHairline = new THREE.Line(floorHairlineGeo, floorHairlineMat);
  floorHairline.renderOrder = 2;
  floorGroup.add(floorHairline);

  // 3D contact shadow resting on top of the floor under the falling/rolling ball
  const impactShadowGeo = new THREE.CircleGeometry(1.3, 40);
  impactShadowGeo.rotateX(-Math.PI / 2);
  const impactShadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const impactShadow = new THREE.Mesh(impactShadowGeo, impactShadowMat);
  impactShadow.position.set(0, 0.004, 0);
  impactShadow.renderOrder = 2;
  floorGroup.add(impactShadow);

  // Procedural concrete cracks in XZ floor plane (locked in floorGroup local coords -> tilt with floor)
  const MAX_CRACK_VERTS = 1600;
  const crackDarkPos = new Float32Array(MAX_CRACK_VERTS * 3);
  const crackDarkGeo = new THREE.BufferGeometry();
  crackDarkGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(crackDarkPos, 3)
  );
  crackDarkGeo.setDrawRange(0, 0);
  const crackDarkMat = new THREE.LineBasicMaterial({
    color: 0x050504,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const crackDarkLines = new THREE.LineSegments(crackDarkGeo, crackDarkMat);
  crackDarkLines.frustumCulled = false;
  crackDarkLines.renderOrder = 4;
  floorGroup.add(crackDarkLines);

  const crackEdgePos = new Float32Array(MAX_CRACK_VERTS * 3);
  const crackEdgeGeo = new THREE.BufferGeometry();
  crackEdgeGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(crackEdgePos, 3)
  );
  crackEdgeGeo.setDrawRange(0, 0);
  const crackEdgeMat = new THREE.LineBasicMaterial({
    color: 0x524d46,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const crackEdgeLines = new THREE.LineSegments(crackEdgeGeo, crackEdgeMat);
  crackEdgeLines.frustumCulled = false;
  crackEdgeLines.renderOrder = 3;
  floorGroup.add(crackEdgeLines);

  // Volumetric-looking dust particles (single THREE.Points draw call with soft radial shader)
  const DUST_COUNT = 78;
  const dustPos = new Float32Array(DUST_COUNT * 3);
  const dustCol = new Float32Array(DUST_COUNT * 3);
  const dustSize = new Float32Array(DUST_COUNT);
  const dustAlpha = new Float32Array(DUST_COUNT);
  const dustVel = new Float32Array(DUST_COUNT * 3);
  const dustAge = new Float32Array(DUST_COUNT);
  const dustLife = new Float32Array(DUST_COUNT);
  const dustBaseSize = new Float32Array(DUST_COUNT);
  const dustPeakAlpha = new Float32Array(DUST_COUNT);

  const dustGeo = new THREE.BufferGeometry();
  const dustPosAttr = new THREE.BufferAttribute(dustPos, 3);
  const dustColAttr = new THREE.BufferAttribute(dustCol, 3);
  const dustSizeAttr = new THREE.BufferAttribute(dustSize, 1);
  const dustAlphaAttr = new THREE.BufferAttribute(dustAlpha, 1);
  dustGeo.setAttribute("position", dustPosAttr);
  dustGeo.setAttribute("aColor", dustColAttr);
  dustGeo.setAttribute("aSize", dustSizeAttr);
  dustGeo.setAttribute("aAlpha", dustAlphaAttr);

  const dustMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute vec3 aColor;
      varying float vAlpha;
      varying vec3 vColor;
      uniform float uPixelRatio;
      void main() {
        vAlpha = aAlpha;
        vColor = aColor;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (150.0 / max(0.5, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float soft = pow(1.0 - d * 2.0, 2.0);
        gl_FragColor = vec4(vColor, vAlpha * soft);
      }
    `,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.visible = false;
  dustPoints.frustumCulled = false;
  dustPoints.renderOrder = 6;
  floorGroup.add(dustPoints);

  // Solid 3D concrete debris chips (single InstancedMesh)
  const DEBRIS_COUNT = 22;
  const debrisGeo = new THREE.DodecahedronGeometry(0.055, 0);
  const debrisMat = new THREE.MeshStandardMaterial({
    color: 0x6e675e,
    roughness: 0.9,
    metalness: 0.05,
  });
  const debrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, DEBRIS_COUNT);
  debrisMesh.visible = false;
  debrisMesh.frustumCulled = false;
  floorGroup.add(debrisMesh);

  const debPos = new Float32Array(DEBRIS_COUNT * 3);
  const debVel = new Float32Array(DEBRIS_COUNT * 3);
  const debRot = new Float32Array(DEBRIS_COUNT * 3);
  const debSpin = new Float32Array(DEBRIS_COUNT * 3);
  const debScale = new Float32Array(DEBRIS_COUNT);
  const debAge = new Float32Array(DEBRIS_COUNT);
  const debLife = new Float32Array(DEBRIS_COUNT);
  const debDummy = new THREE.Object3D();

  // ── Projects Floor Group (grounded contact shadow at bottom-right rest) ─────
  const radialPadTex = createRadialPadTexture();
  const projPadGeo = new THREE.PlaneGeometry(4.2, 3.2);
  projPadGeo.rotateX(-Math.PI / 2);
  const projPadMat = new THREE.MeshStandardMaterial({
    color: 0x1a1917,
    roughness: 0.96,
    metalness: 0.04,
    alphaMap: radialPadTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const projPad = new THREE.Mesh(projPadGeo, projPadMat);
  projPad.renderOrder = 1;
  projFloorGroup.add(projPad);

  const projShadowGeo = new THREE.CircleGeometry(1.25, 36);
  projShadowGeo.rotateX(-Math.PI / 2);
  const projShadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const projShadow = new THREE.Mesh(projShadowGeo, projShadowMat);
  projShadow.position.set(0, 0.005, 0);
  projShadow.renderOrder = 2;
  projFloorGroup.add(projShadow);

  // ── Runtime State ──────────────────────────────────────────────────────────
  let state = STATE.SWINGING;
  let width = 1;
  let height = 1;
  let raf = 0;
  let lastTime = 0;
  let disposed = false;

  // Pendulum swing state
  let angle = -0.58;
  let velocity = 0;
  let dragging = false;
  let pointerId = null;
  let dragHistory = [];
  let questionIndex = 0;
  let canAdvanceQuestion = false;
  const gravity = 8.6;
  const pointer = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();

  // Detached rope recoil state
  let ropeDetachedLen = length;
  let ropeDetachedVel = 0;

  // Freefall & About impact state
  let fallX = 0;
  let fallY = 0;
  let fallVY = 0;
  let capturedFracX = 0.5;
  let floorPivotX = -6.5;
  let floorBeamLen = 13.0;
  let impactLocalU = 6.5;
  let floorContactWorldY = -10;
  let floorRestCenterY = -9.12;
  let impactTriggered = false;
  let bouncedOnce = false;
  let squashTimer = 0;
  let shakeTimer = 0;
  const SHAKE_DURATION = 0.36;
  const SHAKE_AMPLITUDE = 5.5;
  let crackTotalVerts = 0;
  let crackRevealTimer = 0;
  const CRACK_REVEAL_DURATION = 0.14;

  // About -> Projects floor tilt, rolling, & drop state
  let tiltAngle = 0;
  let rampS = 0;
  let rampSVel = 0;
  let rollAngleZ = 0;
  let projectsRevealSent = false;

  // Drop off tilted ramp into Projects resting floor
  let dropX = 0;
  let dropY = 0;
  let dropVX = 0;
  let dropVY = 0;
  let dropSpinVel = 0;
  let projRestX = 4.5;
  let projFloorContactY = -18;
  let projRestCenterY = -17.12;
  let projBounced = false;

  const reducedMotion =
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false;

  // Scratch vectors
  const tmpVec = new THREE.Vector3();
  const tmpVecTop = new THREE.Vector3();
  const tmpVecAnchor = new THREE.Vector3();
  const tmpVecBot = new THREE.Vector3();

  const setState = (next) => {
    if (state === next) return;
    state = next;
    opts.onStateChange?.(next);
  };

  const setProjectsReveal = (val) => {
    if (projectsRevealSent === val) return;
    projectsRevealSent = val;
    opts.onProjectsReveal?.(val);
  };

  // ── World / Screen Coordinate Helpers ──────────────────────────────────────
  const getWorldMetrics = () => {
    const camZ = width < 700 ? 15.8 : 13.8;
    const baseCamY = width < 700 ? -0.3 : -0.15;
    const visibleH = 2 * Math.tan(vFovRad * 0.5) * camZ;
    const halfWorldW = visibleH * 0.5 * (width / Math.max(1, height));
    const worldPerPx = visibleH / Math.max(1, height);
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const camY = baseCamY - scrollY * worldPerPx;
    const roofWorldY = camY + visibleH * 0.5;
    return {
      camZ,
      baseCamY,
      visibleH,
      halfWorldW,
      worldPerPx,
      scrollY,
      camY,
      roofWorldY,
    };
  };

  const getBallWorldRadius = () => ballRadius * (opts.tileScale || 1);

  const updateFloorGeometryBounds = (m) => {
    const r = getBallWorldRadius();
    floorPivotX = -m.halfWorldW - 0.15;
    // Extend ramp close to the right viewport edge so ball rolls clearly to the right side before dropping off
    floorBeamLen = m.halfWorldW * 2 + 0.05;
    floorSlab.scale.set(floorBeamLen, 1, 1);
    floorBeam.scale.set(floorBeamLen, 1, 1);
    floorHairline.scale.set(floorBeamLen, 1, 1);
    // Resting target in Projects bottom-right margin inside screen without touching video/buttons
    projRestX = m.halfWorldW - r * (width < 700 ? 1.08 : 1.18);
  };

  const getDocY = (el) => {
    let top = 0;
    let cur = el;
    while (cur && cur !== root) {
      top += cur.offsetTop || 0;
      cur = cur.offsetParent;
    }
    return top;
  };

  const computeFloorWorldY = (m) => {
    if (aboutFloorNode) {
      const docY = getDocY(aboutFloorNode);
      return m.baseCamY + m.visibleH * 0.5 - docY * m.worldPerPx;
    }
    const heroH = heroRoot.offsetHeight || height;
    const docY = heroH + height * 0.88;
    return m.baseCamY + m.visibleH * 0.5 - docY * m.worldPerPx;
  };

  const computeProjectsFloorWorldY = (m) => {
    if (projectsFloorNode) {
      const docY = getDocY(projectsFloorNode);
      return m.baseCamY + m.visibleH * 0.5 - docY * m.worldPerPx;
    }
    const heroH = heroRoot.offsetHeight || height;
    const aboutH = aboutSectionNode?.offsetHeight || height;
    const docY = heroH + aboutH + height * 0.94;
    return m.baseCamY + m.visibleH * 0.5 - docY * m.worldPerPx;
  };

  const getAboutDocTop = () => {
    if (aboutSectionNode) return getDocY(aboutSectionNode);
    return heroRoot.offsetHeight || height;
  };

  const getProjectsDocTop = () => {
    if (projectsSectionNode) return getDocY(projectsSectionNode);
    return getAboutDocTop() + height;
  };

  /** Scroll progress [0 -> 1] driving About floor tilt toward Projects. */
  const getAboutToProjectsProgress = (m) => {
    const aboutDocTop = getAboutDocTop();
    const projDocTop = getProjectsDocTop();
    const span = Math.max(220, projDocTop - aboutDocTop);
    const startScroll = aboutDocTop + span * 0.08;
    const endScroll = aboutDocTop + span * 0.85;
    return clamp(
      (m.scrollY - startScroll) / Math.max(1, endScroll - startScroll),
      0,
      1
    );
  };

  const syncCameraToScroll = (m, shakeDx = 0, shakeDy = 0) => {
    camera.position.set(
      -shakeDx * m.worldPerPx,
      m.camY + shakeDy * m.worldPerPx,
      m.camZ
    );
    camera.updateMatrixWorld();
    keyLight.position.set(-3, m.camY + 6.15, 7);
    rimLight.position.set(4, m.camY + 1.15, 4);
  };

  const getBallScreenBounds = () => {
    const r = getBallWorldRadius();
    tmpVec.copy(ball.position).project(camera);
    const centerX = (tmpVec.x * 0.5 + 0.5) * width;
    const centerY = (1 - (tmpVec.y * 0.5 + 0.5)) * height;

    tmpVecTop
      .set(ball.position.x, ball.position.y + r, ball.position.z)
      .project(camera);
    const topY = (1 - (tmpVecTop.y * 0.5 + 0.5)) * height;
    const radiusPx = Math.abs(centerY - topY);
    return { centerX, centerY, topY, radiusPx };
  };

  const placeBallAndCapAt = (wx, wy, rotZ) => {
    const r = getBallWorldRadius();
    ball.position.set(wx, wy, 0);
    ball.rotation.set(0, 0, rotZ);
    cap.position.set(wx - Math.sin(rotZ) * r, wy + Math.cos(rotZ) * r, 0);
    cap.rotation.set(0, 0, rotZ);
  };

  // ── Questions & Wipe ───────────────────────────────────────────────────────
  const setQuestion = (index) => {
    questionIndex = (index + opts.questions.length) % opts.questions.length;
    const q = opts.questions[questionIndex];
    if (questionNode) {
      questionNode.textContent = q.text;
      questionNode.href = q.link || "#";
    }
    if (answerNode) {
      answerNode.textContent = opts.answer;
      answerNode.href = opts.answerLink || "#contact";
    }
  };
  setQuestion(0);

  const updateHeadlineWipe = (cordEndX, cordEndY, isPendulumActive) => {
    if (!isPendulumActive) {
      heroRoot.style.setProperty("--wipe-top", "100%");
      heroRoot.style.setProperty("--wipe-bottom", "100%");
      heroRoot.style.setProperty("--wipe-x", "100%");
      return;
    }

    tmpVecAnchor.set(anchor.x, anchor.y, anchor.z).project(camera);
    const x1 = (tmpVecAnchor.x * 0.5 + 0.5) * width;
    const y1 = (1 - (tmpVecAnchor.y * 0.5 + 0.5)) * height;

    tmpVecBot.set(cordEndX, cordEndY, 0).project(camera);
    const x2 = (tmpVecBot.x * 0.5 + 0.5) * width;
    const y2 = (1 - (tmpVecBot.y * 0.5 + 0.5)) * height;

    const headline = heroRoot.querySelector(".pendulum-headline");
    let wipeTop = 100;
    let wipeBottom = 100;

    if (headline) {
      const hRect = headline.getBoundingClientRect();
      const dy = y2 - y1;
      if (hRect.width > 0 && Math.abs(dy) > 0.1) {
        const xAtTop = x1 + ((hRect.top - y1) / dy) * (x2 - x1);
        const xAtBottom = x1 + ((hRect.bottom - y1) / dy) * (x2 - x1);
        const pad = Math.max(20, hRect.width * 0.04);
        const pctTop =
          ((xAtTop - (hRect.left + pad)) / (hRect.width - pad * 2)) * 100;
        const pctBottom =
          ((xAtBottom - (hRect.left + pad)) / (hRect.width - pad * 2)) * 100;
        wipeTop = clamp(pctTop, 0, 100);
        wipeBottom = clamp(pctBottom, 0, 100);
      } else {
        const fallback = clamp((x2 / width) * 100, 0, 100);
        wipeTop = fallback;
        wipeBottom = fallback;
      }
    }

    if (!dragging && Math.abs(angle) < 0.025 && Math.abs(velocity) < 0.025) {
      wipeTop = 100;
      wipeBottom = 100;
    }

    const wipeCenter = (wipeTop + wipeBottom) / 2;
    heroRoot.style.setProperty("--wipe-top", `${wipeTop.toFixed(2)}%`);
    heroRoot.style.setProperty("--wipe-bottom", `${wipeBottom.toFixed(2)}%`);
    heroRoot.style.setProperty("--wipe-x", `${wipeCenter.toFixed(2)}%`);

    if (opts.wipe) heroRoot.classList.add("wipe-on");
    else heroRoot.classList.remove("wipe-on");

    if (angle < -0.22 && wipeBottom <= 0) {
      canAdvanceQuestion = true;
    } else if (canAdvanceQuestion && velocity > 0.04 && angle < -0.08) {
      canAdvanceQuestion = false;
      setQuestion(questionIndex + 1);
    }
  };

  // ── Procedural Concrete Cracks (Stored in floorGroup local coords u = x - pivotX) ─
  const seedCracks = (localOriginU) => {
    const segments = [];
    const numPrimary = 9 + Math.floor(Math.random() * 4);

    const growBranch = (u0, z0, dir, segLen, depth, ringDist) => {
      if (depth <= 0 || segLen < 0.06) return;
      const steps = depth === 3 ? 4 : 3;
      let cu = u0;
      let cz = z0;
      let curDir = dir;
      let dist = ringDist;

      for (let s = 0; s < steps; s++) {
        curDir += rng(-0.34, 0.34);
        const stepL = (segLen / steps) * rng(0.7, 1.25);
        const nu = cu + Math.cos(curDir) * stepL;
        const nz = cz + Math.sin(curDir) * stepL;
        segments.push({ u0: cu, z0: cz, u1: nu, z1: nz, dist });
        cu = nu;
        cz = nz;
        dist += stepL;

        if (depth > 1 && s >= 1 && Math.random() < 0.58) {
          const sign = Math.random() < 0.5 ? 1 : -1;
          growBranch(
            cu,
            cz,
            curDir + sign * rng(0.35, 0.95),
            segLen * rng(0.45, 0.72),
            depth - 1,
            dist
          );
        }
      }
    };

    for (let i = 0; i < numPrimary; i++) {
      const baseDir = (i / numPrimary) * Math.PI * 2 + rng(-0.22, 0.22);
      const startR = rng(0.18, 0.42);
      const primaryLen = rng(1.8, 3.6);
      growBranch(
        Math.cos(baseDir) * startR,
        Math.sin(baseDir) * startR,
        baseDir,
        primaryLen,
        3,
        startR
      );
    }

    segments.sort((a, b) => a.dist - b.dist);

    const maxSegs = Math.min(segments.length, Math.floor(MAX_CRACK_VERTS / 2));
    for (let i = 0; i < maxSegs; i++) {
      const seg = segments[i];
      const base = i * 6;
      crackDarkPos[base] = localOriginU + seg.u0;
      crackDarkPos[base + 1] = 0.008;
      crackDarkPos[base + 2] = seg.z0;
      crackDarkPos[base + 3] = localOriginU + seg.u1;
      crackDarkPos[base + 4] = 0.008;
      crackDarkPos[base + 5] = seg.z1;

      crackEdgePos[base] = localOriginU + seg.u0 + 0.014;
      crackEdgePos[base + 1] = 0.009;
      crackEdgePos[base + 2] = seg.z0 + 0.018;
      crackEdgePos[base + 3] = localOriginU + seg.u1 + 0.014;
      crackEdgePos[base + 4] = 0.009;
      crackEdgePos[base + 5] = seg.z1 + 0.018;
    }

    crackTotalVerts = maxSegs * 2;
    crackDarkGeo.attributes.position.needsUpdate = true;
    crackEdgeGeo.attributes.position.needsUpdate = true;
    crackDarkGeo.setDrawRange(0, 0);
    crackEdgeGeo.setDrawRange(0, 0);
    crackRevealTimer = CRACK_REVEAL_DURATION;
  };

  // ── Dust & Concrete Debris Burst (in floorGroup local coords) ───────────────
  const seedImpactParticles = (localOriginU) => {
    for (let i = 0; i < DUST_COUNT; i++) {
      const theta = rng(0, Math.PI * 2);
      const rStart = rng(0.08, 0.55);
      const idx3 = i * 3;

      dustPos[idx3] = localOriginU + Math.cos(theta) * rStart;
      dustPos[idx3 + 1] = rng(0.02, 0.14);
      dustPos[idx3 + 2] = Math.sin(theta) * rStart;

      const outSpeed = rng(1.2, 5.2);
      dustVel[idx3] = Math.cos(theta) * outSpeed;
      dustVel[idx3 + 1] = rng(0.45, 2.6);
      dustVel[idx3 + 2] = Math.sin(theta) * outSpeed * 0.85;

      const shade = rng(0.42, 0.62);
      dustCol[idx3] = shade;
      dustCol[idx3 + 1] = shade * 0.96;
      dustCol[idx3 + 2] = shade * 0.88;

      dustBaseSize[i] = rng(1.8, 5.4);
      dustSize[i] = dustBaseSize[i];
      dustPeakAlpha[i] = rng(0.18, 0.36);
      dustAlpha[i] = 0;
      dustAge[i] = 0;
      dustLife[i] = rng(0.75, 1.65);
    }
    dustPoints.visible = true;

    for (let i = 0; i < DEBRIS_COUNT; i++) {
      const theta = rng(0, Math.PI * 2);
      const rStart = rng(0.12, 0.45);
      const idx3 = i * 3;

      debPos[idx3] = localOriginU + Math.cos(theta) * rStart;
      debPos[idx3 + 1] = rng(0.04, 0.15);
      debPos[idx3 + 2] = Math.sin(theta) * rStart;

      const speed = rng(1.8, 6.2);
      debVel[idx3] = Math.cos(theta) * speed;
      debVel[idx3 + 1] = rng(2.0, 5.5);
      debVel[idx3 + 2] = Math.sin(theta) * speed * 0.85;

      debRot[idx3] = rng(0, Math.PI);
      debRot[idx3 + 1] = rng(0, Math.PI);
      debRot[idx3 + 2] = rng(0, Math.PI);

      debSpin[idx3] = rng(-10, 10);
      debSpin[idx3 + 1] = rng(-10, 10);
      debSpin[idx3 + 2] = rng(-10, 10);

      debScale[i] = rng(0.45, 1.3);
      debAge[i] = 0;
      debLife[i] = rng(0.55, 1.15);
    }
    debrisMesh.visible = true;
  };

  // ── Loop Control ───────────────────────────────────────────────────────────
  const ensureLoopRunning = () => {
    if (!raf && !disposed) {
      lastTime = performance.now();
      raf = requestAnimationFrame(tick);
    }
  };

  const stopLoop = () => {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  // ── State Transitions ──────────────────────────────────────────────────────
  const triggerRoofCollision = (m) => {
    if (state !== STATE.SWINGING) return;
    setState(STATE.ROOF_COLLISION);

    ball.updateMatrixWorld(true);
    cap.updateMatrixWorld(true);

    const bounds = getBallScreenBounds();
    capturedFracX = clamp(bounds.centerX / Math.max(1, width), 0.04, 0.96);

    freeGroup.attach(ball);
    freeGroup.attach(cap);
    rollAngleZ = ball.rotation.z * 0.35;
    ball.rotation.set(0, 0, rollAngleZ);

    dragging = false;
    pointerId = null;
    dragHistory = [];
    canvas.style.cursor = "default";
    if (hitNode) hitNode.style.cursor = "default";
    heroShadow.visible = false;

    const scale = opts.tileScale || 1;
    ropeDetachedLen = length - ballRadius * scale;
    ropeDetachedVel = velocity * 0.5;

    const r = getBallWorldRadius();
    updateFloorGeometryBounds(m);
    fallX = ball.position.x;
    fallY = Math.min(ball.position.y, m.roofWorldY + r * 0.5);
    fallVY = opts.fallInitialVelocity;
    impactLocalU = fallX - floorPivotX;

    floorContactWorldY = computeFloorWorldY(m);
    floorRestCenterY = floorContactWorldY + r;
    tiltAngle = 0;
    setFloorVisualOpacity(1);
    floorGroup.position.set(floorPivotX, floorContactWorldY, 0);
    floorGroup.rotation.set(0, 0, 0);
    impactShadow.position.set(impactLocalU, 0.004, 0);
    impactShadowMat.opacity = 0;
    floorGroup.visible = true;
    projFloorGroup.visible = false;

    impactTriggered = false;
    bouncedOnce = false;
    squashTimer = 0;
    shakeTimer = 0;
    setProjectsReveal(false);

    setState(STATE.FALLING);
  };

  const setFloorVisualOpacity = (opacityFactor) => {
    const f = clamp(opacityFactor, 0, 1);
    floorSlabMat.opacity = 0.94 * f;
    floorBeamMat.transparent = f < 0.999;
    floorBeamMat.opacity = f;
    floorHairlineMat.opacity = 0.14 * f;
    crackDarkMat.opacity = 0.95 * f;
    crackEdgeMat.opacity = 0.52 * f;
  };

  const resetToAboutSettled = (m) => {
    ensureLoopRunning();
    const r = getBallWorldRadius();
    updateFloorGeometryBounds(m);
    floorContactWorldY = computeFloorWorldY(m);
    floorRestCenterY = floorContactWorldY + r;
    tiltAngle = 0;
    rampS = impactLocalU;
    rampSVel = 0;
    rollAngleZ = 0;

    setFloorVisualOpacity(1);
    floorGroup.position.set(floorPivotX, floorContactWorldY, 0);
    floorGroup.rotation.set(0, 0, 0);
    floorGroup.visible = true;
    projFloorGroup.visible = false;

    fallX = floorPivotX + impactLocalU;
    fallY = floorRestCenterY;
    impactShadow.position.set(impactLocalU, 0.004, 0);
    impactShadowMat.opacity = 0.42;
    ball.scale.setScalar(opts.tileScale || 1);
    placeBallAndCapAt(fallX, fallY, 0);

    setProjectsReveal(false);
    setState(STATE.SETTLED);
    renderer.render(scene, camera);
    stopLoop();
  };

  const resetToHero = () => {
    setState(STATE.SWINGING);
    setProjectsReveal(false);
    ensureLoopRunning();

    ball.scale.setScalar(opts.tileScale || 1);
    pendulumGroup.attach(ball);
    pendulumGroup.attach(cap);

    heroShadow.visible = true;
    setFloorVisualOpacity(1);
    floorGroup.visible = false;
    floorGroup.rotation.set(0, 0, 0);
    projFloorGroup.visible = false;
    dustPoints.visible = false;
    debrisMesh.visible = false;
    crackDarkGeo.setDrawRange(0, 0);
    crackEdgeGeo.setDrawRange(0, 0);
    impactShadowMat.opacity = 0;

    if (sectionsWrapper) sectionsWrapper.style.transform = "";
    impactTriggered = false;
    bouncedOnce = false;
    projBounced = false;
    shakeTimer = 0;
    squashTimer = 0;
    tiltAngle = 0;
    rampSVel = 0;
    velocity = -1.6;
    angle = -0.35;
  };

  // ── Pointer Dragging (Active only in SWINGING state) ───────────────────────
  const updatePointerFromEvent = (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  };

  const down = (event) => {
    if (state !== STATE.SWINGING) return;
    updatePointerFromEvent(event);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(hitTarget, false);
    if (!hits.length) return;

    dragging = true;
    pointerId = event.pointerId;
    canvas.setPointerCapture?.(pointerId);

    if (raycaster.ray.intersectPlane(movementPlane, planeIntersect)) {
      const dx = planeIntersect.x - anchor.x;
      const dy = anchor.y - planeIntersect.y;
      angle = clamp(Math.atan2(dx, Math.max(0.05, dy)), -1.48, 1.48);
    }
    velocity = 0;
    dragHistory = [{ angle, time: performance.now() }];
    canvas.style.cursor = "grabbing";
    if (hitNode) hitNode.style.cursor = "grabbing";
    event.preventDefault();
  };

  const move = (event) => {
    if (state !== STATE.SWINGING) {
      canvas.style.cursor = "default";
      return;
    }
    if (!dragging) {
      updatePointerFromEvent(event);
      raycaster.setFromCamera(pointer, camera);
      const hovering = raycaster.intersectObject(hitTarget, false).length > 0;
      canvas.style.cursor = hovering ? "grab" : "default";
      return;
    }
    if (event.pointerId !== pointerId) return;

    updatePointerFromEvent(event);
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(movementPlane, planeIntersect)) {
      const dx = planeIntersect.x - anchor.x;
      const dy = anchor.y - planeIntersect.y;
      const nextAngle = clamp(Math.atan2(dx, Math.max(0.05, dy)), -1.48, 1.48);
      const now = performance.now();
      dragHistory.push({ angle: nextAngle, time: now });
      while (dragHistory.length > 2 && now - dragHistory[0].time > 120) {
        dragHistory.shift();
      }
      angle = nextAngle;
    }
  };

  const endDrag = (event) => {
    if (!dragging || (event && event.pointerId !== pointerId)) return;
    dragging = false;

    if (dragHistory.length >= 2) {
      const oldest = dragHistory[0];
      const latest = dragHistory[dragHistory.length - 1];
      const dt = Math.max(0.015, (latest.time - oldest.time) / 1000);
      const dAngle = latest.angle - oldest.angle;
      velocity = clamp(dAngle / dt, -16, 16);
    } else {
      velocity = 0;
    }
    dragHistory = [];

    if (canvas.hasPointerCapture?.(pointerId)) {
      canvas.releasePointerCapture?.(pointerId);
    }
    pointerId = null;
    canvas.style.cursor = state === STATE.SWINGING ? "grab" : "default";
    if (hitNode) hitNode.style.cursor = "grab";
  };

  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("lostpointercapture", endDrag);

  // ── Resize & Scroll Sync ───────────────────────────────────────────────────
  const resize = () => {
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    const m = getWorldMetrics();
    const r = getBallWorldRadius();
    const oldPivotX = floorPivotX;
    const oldFallX = fallX;

    updateFloorGeometryBounds(m);
    floorContactWorldY = computeFloorWorldY(m);
    floorRestCenterY = floorContactWorldY + r;
    projFloorContactY = computeProjectsFloorWorldY(m);
    projRestCenterY = projFloorContactY + r;

    if (state !== STATE.SWINGING) {
      syncCameraToScroll(m);

      // Re-anchor captured horizontal fraction cleanly without drifting off narrower screens
      const ndcX = capturedFracX * 2 - 1;
      const newFallX = clamp(
        ndcX * m.halfWorldW,
        -m.halfWorldW + r * 1.05,
        m.halfWorldW - r * 1.05
      );
      const newImpactU = newFallX - floorPivotX;
      const deltaU = newImpactU - (oldFallX - oldPivotX);
      fallX = newFallX;
      impactLocalU = newImpactU;

      if (Math.abs(deltaU) > 1e-4) {
        for (let i = 0; i < crackTotalVerts; i++) {
          crackDarkPos[i * 3] += deltaU;
          crackEdgePos[i * 3] += deltaU;
        }
        crackDarkGeo.attributes.position.needsUpdate = true;
        crackEdgeGeo.attributes.position.needsUpdate = true;
      }

      floorGroup.position.set(floorPivotX, floorContactWorldY, 0);

      if (state === STATE.SETTLED) {
        fallY = floorRestCenterY;
        impactShadow.position.set(impactLocalU, 0.004, 0);
        placeBallAndCapAt(fallX, fallY, rollAngleZ);
        renderer.render(scene, camera);
      } else if (state === STATE.TILTING_ROLL) {
        rampS = clamp(rampS + deltaU, 0, floorBeamLen - r * 0.4);
      } else if (state === STATE.PROJECTS_SETTLED) {
        dropX = projRestX;
        dropY = projRestCenterY;
        projFloorGroup.position.set(projRestX, projFloorContactY, 0);
        placeBallAndCapAt(dropX, dropY, rollAngleZ);
        renderer.render(scene, camera);
      }
    }
  };

  const onScroll = () => {
    const m = getWorldMetrics();
    const heroH = heroRoot.offsetHeight || height;
    const aboutDocTop = getAboutDocTop();

    // 1. User returned all the way back to Hero top -> replay full pendulum sequence
    if (state !== STATE.SWINGING && m.scrollY < heroH * 0.2) {
      resetToHero();
      return;
    }

    // 2. If user is past About floor and ball is settled flat, start floor tilt + rolling
    const progress = getAboutToProjectsProgress(m);
    if (state === STATE.SETTLED && progress > 0.015) {
      rampS = impactLocalU;
      rampSVel = 0;
      rollAngleZ = ball.rotation.z;
      setFloorVisualOpacity(1);
      setState(STATE.TILTING_ROLL);
      ensureLoopRunning();
    }

    // 3. If user scrolled back up from Projects to flat About view, restore flat About landing
    if (
      (state === STATE.DROPPING_TO_PROJECTS || state === STATE.PROJECTS_SETTLED) &&
      m.scrollY <= aboutDocTop + 40
    ) {
      resetToAboutSettled(m);
      return;
    }

    // 4. Fallback: if user scrubbed scrollbar directly into Projects, reveal panel cleanly
    if (
      (state === STATE.TILTING_ROLL ||
        state === STATE.DROPPING_TO_PROJECTS ||
        state === STATE.PROJECTS_SETTLED) &&
      progress >= 0.85
    ) {
      setProjectsReveal(true);
    }

    // 5. While static (SETTLED or PROJECTS_SETTLED), render cleanly on demand with scroll
    if (state === STATE.SETTLED || state === STATE.PROJECTS_SETTLED) {
      syncCameraToScroll(m);
      if (state === STATE.SETTLED) {
        setFloorVisualOpacity(1);
        floorContactWorldY = computeFloorWorldY(m);
        floorGroup.position.y = floorContactWorldY;
        fallY = floorContactWorldY + getBallWorldRadius();
        placeBallAndCapAt(fallX, fallY, rollAngleZ);
      } else {
        setFloorVisualOpacity(1 - clamp((progress - 0.86) / 0.14, 0, 1));
        projFloorContactY = computeProjectsFloorWorldY(m);
        projFloorGroup.position.y = projFloorContactY;
        dropY = projFloorContactY + getBallWorldRadius();
        placeBallAndCapAt(projRestX, dropY, rollAngleZ);
      }
      renderer.render(scene, camera);
    }
  };

  // ── Main Frame Tick ────────────────────────────────────────────────────────
  const tick = (now) => {
    if (disposed) return;
    const dt = Math.min(0.035, Math.max(0.001, (now - (lastTime || now)) / 1000));
    lastTime = now;

    const m = getWorldMetrics();
    const scale = opts.tileScale || 1;
    const r = ballRadius * scale;

    if (state === STATE.SWINGING) {
      syncCameraToScroll(m);

      if (!dragging) {
        const damping = Math.pow(0.9985, dt * 60);
        velocity += ((-gravity / length) * Math.sin(angle) - velocity * 0.03) * dt;
        angle += velocity * dt * (opts.speed || 1);
        velocity *= damping;
        if (Math.abs(angle) < 0.015 && Math.abs(velocity) < 0.02) {
          angle = 0;
          velocity = 0;
        }
      }

      const x = anchor.x + Math.sin(angle) * length;
      const y = anchor.y - Math.cos(angle) * length;

      ball.position.set(x, y, 0);
      hitTarget.position.set(x, y, 0);
      ball.rotation.set(0.06 * Math.sin(angle * 2), 0, angle * 0.85);

      const capX = x - Math.sin(angle) * r;
      const capY = y + Math.cos(angle) * r;
      cap.position.set(capX, capY, 0);
      cap.rotation.set(0, 0, angle);

      heroShadow.position.set(x, -3.4, -0.2);

      ropePositions[0] = anchor.x;
      ropePositions[1] = anchor.y;
      ropePositions[2] = anchor.z;
      ropePositions[3] = capX;
      ropePositions[4] = capY;
      ropePositions[5] = 0;
      ropeGeometry.attributes.position.needsUpdate = true;
      ropeGeometry.computeBoundingSphere();

      updateHeadlineWipe(capX, capY, true);

      ball.updateMatrixWorld(true);
      const bounds = getBallScreenBounds();
      if (m.scrollY > 12 && bounds.topY <= 0) {
        triggerRoofCollision(m);
        updateHeadlineWipe(capX, capY, false);
      }
    }

    // Broken Hero cord recoils independently until settled into Projects
    if (
      state === STATE.FALLING ||
      state === STATE.IMPACT ||
      state === STATE.TILTING_ROLL
    ) {
      ropeDetachedVel +=
        ((-gravity / 4.2) * Math.sin(angle) - ropeDetachedVel * 0.15) * dt;
      angle += ropeDetachedVel * dt;
      ropeDetachedLen = THREE.MathUtils.lerp(
        ropeDetachedLen,
        3.9,
        clamp(dt * 8, 0, 1)
      );
      ropePositions[0] = anchor.x;
      ropePositions[1] = anchor.y;
      ropePositions[2] = anchor.z;
      ropePositions[3] = anchor.x + Math.sin(angle) * ropeDetachedLen;
      ropePositions[4] = anchor.y - Math.cos(angle) * ropeDetachedLen;
      ropePositions[5] = 0;
      ropeGeometry.attributes.position.needsUpdate = true;

      updateFloorGeometryBounds(m);
      floorContactWorldY = computeFloorWorldY(m);
      floorRestCenterY = floorContactWorldY + r;
      floorGroup.position.set(floorPivotX, floorContactWorldY, 0);
    }

    if (state === STATE.FALLING) {
      syncCameraToScroll(m);

      fallVY -= opts.fallGravity * dt;
      fallY += fallVY * dt;

      const distToFloor = Math.max(0, fallY - floorRestCenterY);
      const shadowProx = clamp(1 - distToFloor / 6.5, 0, 1);
      impactShadowMat.opacity = 0.06 + shadowProx * 0.34;
      const shScale = 0.72 + shadowProx * 0.36;
      impactShadow.position.set(impactLocalU, 0.004, 0);
      impactShadow.scale.set(shScale * 1.15, shScale * 1.15, 1);

      if (fallY <= floorRestCenterY) {
        const impactSpeed = Math.abs(fallVY);
        fallY = floorRestCenterY;

        if (!impactTriggered) {
          impactTriggered = true;
          shakeTimer = reducedMotion ? 0 : SHAKE_DURATION;
          squashTimer = 0.085;
          seedCracks(impactLocalU);
          seedImpactParticles(impactLocalU);
          setState(STATE.IMPACT);
        }

        const rebound = impactSpeed * opts.fallBounce;
        if (!bouncedOnce && rebound > opts.bounceStopVelocity) {
          fallVY = rebound;
          bouncedOnce = true;
        } else {
          fallVY = 0;
        }
      }

      placeBallAndCapAt(fallX, fallY, rollAngleZ);
    }

    if (state === STATE.IMPACT) {
      if (fallY > floorRestCenterY || fallVY > 0) {
        fallVY -= opts.fallGravity * dt;
        fallY += fallVY * dt;
        if (fallY <= floorRestCenterY) {
          fallY = floorRestCenterY;
          fallVY = 0;
        }
      }

      let scaleY = scale;
      let scaleXZ = scale;
      if (squashTimer > 0) {
        squashTimer = Math.max(0, squashTimer - dt);
        const sq = Math.sin((squashTimer / 0.085) * Math.PI);
        scaleY = scale * (1 - 0.055 * sq);
        scaleXZ = scale * (1 + 0.028 * sq);
      }
      ball.scale.set(scaleXZ, scaleY, scaleXZ);
      const squashY = fallY - (scale - scaleY) * ballRadius;
      ball.position.set(fallX, squashY, 0);
      ball.rotation.set(0, 0, rollAngleZ);
      cap.position.set(
        fallX - Math.sin(rollAngleZ) * r,
        squashY + Math.cos(rollAngleZ) * r * (scaleY / scale),
        0
      );
      cap.rotation.set(0, 0, rollAngleZ);
      impactShadowMat.opacity = 0.42;

      let dx = 0;
      let dy = 0;
      if (shakeTimer > 0) {
        shakeTimer = Math.max(0, shakeTimer - dt);
        const elapsed = SHAKE_DURATION - shakeTimer;
        const decay = Math.exp((-elapsed / SHAKE_DURATION) * 6.5);
        dx = Math.sin(elapsed * 42) * SHAKE_AMPLITUDE * decay;
        dy = Math.cos(elapsed * 31) * SHAKE_AMPLITUDE * decay * 0.75;
        if (sectionsWrapper) {
          sectionsWrapper.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
        }
      } else if (sectionsWrapper && sectionsWrapper.style.transform) {
        sectionsWrapper.style.transform = "";
      }
      syncCameraToScroll(m, dx, dy);

      if (crackRevealTimer > 0) {
        crackRevealTimer = Math.max(0, crackRevealTimer - dt);
        const p = 1 - crackRevealTimer / CRACK_REVEAL_DURATION;
        const verts = Math.floor(crackTotalVerts * p);
        crackDarkGeo.setDrawRange(0, verts);
        crackEdgeGeo.setDrawRange(0, verts);
      } else {
        crackDarkGeo.setDrawRange(0, crackTotalVerts);
        crackEdgeGeo.setDrawRange(0, crackTotalVerts);
      }

      let activeDust = 0;
      for (let i = 0; i < DUST_COUNT; i++) {
        if (dustAge[i] >= dustLife[i]) {
          dustAlpha[i] = 0;
          continue;
        }
        activeDust++;
        dustAge[i] += dt;
        const idx3 = i * 3;
        const drag = Math.exp(-dt * 2.4);
        dustVel[idx3] *= drag;
        dustVel[idx3 + 2] *= drag;
        dustVel[idx3 + 1] = dustVel[idx3 + 1] * drag - 0.55 * dt;

        dustPos[idx3] += dustVel[idx3] * dt;
        dustPos[idx3 + 1] = Math.max(
          0.02,
          dustPos[idx3 + 1] + dustVel[idx3 + 1] * dt
        );
        dustPos[idx3 + 2] += dustVel[idx3 + 2] * dt;

        const frac = dustAge[i] / dustLife[i];
        dustSize[i] = dustBaseSize[i] * (0.75 + frac * 1.9);
        const fadeIn = clamp(frac / 0.12, 0, 1);
        const fadeOut = Math.pow(1 - frac, 1.6);
        dustAlpha[i] = dustPeakAlpha[i] * fadeIn * fadeOut;
      }
      dustPosAttr.needsUpdate = true;
      dustSizeAttr.needsUpdate = true;
      dustAlphaAttr.needsUpdate = true;

      let activeDebris = 0;
      for (let i = 0; i < DEBRIS_COUNT; i++) {
        if (debAge[i] >= debLife[i]) {
          debDummy.scale.setScalar(0);
          debDummy.updateMatrix();
          debrisMesh.setMatrixAt(i, debDummy.matrix);
          continue;
        }
        activeDebris++;
        debAge[i] += dt;
        const idx3 = i * 3;

        debVel[idx3 + 1] -= 22 * dt;
        debPos[idx3] += debVel[idx3] * dt;
        debPos[idx3 + 1] += debVel[idx3 + 1] * dt;
        debPos[idx3 + 2] += debVel[idx3 + 2] * dt;

        if (debPos[idx3 + 1] < 0.03) {
          debPos[idx3 + 1] = 0.03;
          debVel[idx3 + 1] = Math.abs(debVel[idx3 + 1]) * 0.25;
          debVel[idx3] *= 0.65;
          debVel[idx3 + 2] *= 0.65;
        }

        debRot[idx3] += debSpin[idx3] * dt;
        debRot[idx3 + 1] += debSpin[idx3 + 1] * dt;
        debRot[idx3 + 2] += debSpin[idx3 + 2] * dt;

        const frac = debAge[i] / debLife[i];
        const s = debScale[i] * clamp(1 - Math.max(0, (frac - 0.7) / 0.3), 0, 1);
        debDummy.position.set(debPos[idx3], debPos[idx3 + 1], debPos[idx3 + 2]);
        debDummy.rotation.set(debRot[idx3], debRot[idx3 + 1], debRot[idx3 + 2]);
        debDummy.scale.setScalar(s);
        debDummy.updateMatrix();
        debrisMesh.setMatrixAt(i, debDummy.matrix);
      }
      debrisMesh.instanceMatrix.needsUpdate = true;

      if (
        shakeTimer <= 0 &&
        squashTimer <= 0 &&
        fallVY === 0 &&
        fallY <= floorRestCenterY &&
        crackRevealTimer <= 0 &&
        activeDust === 0 &&
        activeDebris === 0
      ) {
        ball.scale.setScalar(scale);
        placeBallAndCapAt(fallX, floorRestCenterY, rollAngleZ);
        dustPoints.visible = false;
        debrisMesh.visible = false;
        if (sectionsWrapper) sectionsWrapper.style.transform = "";
        syncCameraToScroll(m, 0, 0);

        // If user already kept scrolling down toward Projects during fall, proceed straight to roll
        if (getAboutToProjectsProgress(m) > 0.015) {
          rampS = impactLocalU;
          rampSVel = 0;
          setState(STATE.TILTING_ROLL);
        } else {
          setState(STATE.SETTLED);
          renderer.render(scene, camera);
          stopLoop();
          return;
        }
      }
    }

    // ── About -> Projects Stage 1 & 2: Clockwise Floor Tilt & Pure Rolling Physics ─
    if (state === STATE.TILTING_ROLL) {
      syncCameraToScroll(m);

      const p = getAboutToProjectsProgress(m);
      const maxSlope = width < 700 ? Math.min(opts.floorMaxTilt, 0.25) : opts.floorMaxTilt;
      const targetTilt = maxSlope * smoothstep(p);
      tiltAngle = reducedMotion
        ? targetTilt
        : THREE.MathUtils.lerp(tiltAngle, targetTilt, clamp(dt * 9.5, 0, 1));

      // Tilt entire mechanical concrete platform & attached cracks clockwise around left hinge
      floorGroup.rotation.set(0, 0, -tiltAngle);

      if (tiltAngle > 0.008) {
        // Solid sphere rolling without slipping on incline: a = (5/7) g sin(alpha)
        const aRoll = (5 / 7) * opts.rollGravity * Math.sin(tiltAngle);
        rampSVel = clamp(rampSVel + aRoll * dt, 0, 18);
      } else {
        // Floor flattened back to horizontal (user scrolled up): rolling brakes gently
        rampSVel *= Math.exp(-dt * 5);
        if (Math.abs(rampSVel) < 0.025 && p <= 0.01) {
          rampSVel = 0;
          tiltAngle = 0;
          floorGroup.rotation.set(0, 0, 0);
          fallX = floorPivotX + rampS;
          fallY = floorRestCenterY;
          placeBallAndCapAt(fallX, fallY, rollAngleZ);
          setProjectsReveal(false);
          setState(STATE.SETTLED);
          renderer.render(scene, camera);
          stopLoop();
          return;
        }
      }

      const prevS = rampS;
      rampS += rampSVel * dt;
      const ds = rampS - prevS;

      // Exact geometric sphere-on-ramp surface contact: P = pivot + s*tangent + r*normal
      const cosT = Math.cos(tiltAngle);
      const sinT = Math.sin(tiltAngle);
      const wx = floorPivotX + rampS * cosT + r * sinT;
      const wy = floorContactWorldY - rampS * sinT + r * cosT;

      // True non-slip angular rotation around +Z (rolling right rotates clockwise)
      rollAngleZ -= ds / r;
      placeBallAndCapAt(wx, wy, rollAngleZ);

      // Contact shadow rolls underneath sphere along ramp surface
      impactShadow.position.set(rampS, 0.004, 0);
      impactShadowMat.opacity = 0.42;

      // Stage 3: Slide Projects 16:9 showcase in from left -> right as ball nears right side
      if (!projectsRevealSent && (rampS >= floorBeamLen * 0.68 || p >= 0.85)) {
        setProjectsReveal(true);
      }

      // Transition cleanly off right lip of ramp toward bottom-right Projects landing
      const rampExitS = floorBeamLen - r * 0.42;
      if (rampS >= rampExitS && tiltAngle > 0.04) {
        dropX = wx;
        dropY = wy;
        dropVX = clamp(rampSVel * cosT, 0.8, 5.2);
        dropVY = -rampSVel * sinT - 2.2;
        dropSpinVel = -rampSVel / r;
        projFloorContactY = computeProjectsFloorWorldY(m);
        projRestCenterY = projFloorContactY + r;
        projFloorGroup.position.set(projRestX, projFloorContactY, 0);
        projFloorGroup.visible = true;
        projBounced = false;
        setProjectsReveal(true);
        setState(STATE.DROPPING_TO_PROJECTS);
      }
    }

    // ── Stage 3 & 4: Continuous Freefall from Ramp Lip to Bottom-Right Projects Floor ─
    if (state === STATE.DROPPING_TO_PROJECTS) {
      syncCameraToScroll(m);
      updateFloorGeometryBounds(m);
      projFloorContactY = computeProjectsFloorWorldY(m);
      projRestCenterY = projFloorContactY + r;
      projFloorGroup.position.set(projRestX, projFloorContactY, 0);

      // Keep platform steady at target tilt while About scrolls upward out of view
      const p = getAboutToProjectsProgress(m);
      const maxSlope = width < 700 ? Math.min(opts.floorMaxTilt, 0.25) : opts.floorMaxTilt;
      const targetTilt = maxSlope * smoothstep(p);
      tiltAngle = THREE.MathUtils.lerp(tiltAngle, targetTilt, clamp(dt * 8, 0, 1));
      floorContactWorldY = computeFloorWorldY(m);
      floorGroup.position.set(floorPivotX, floorContactWorldY, 0);
      floorGroup.rotation.set(0, 0, -tiltAngle);
      impactShadowMat.opacity = Math.max(0, impactShadowMat.opacity - dt * 2.5);
      // Smoothly fade overhanging tilted ramp & cracks out as scroll reaches Projects header
      setFloorVisualOpacity(1 - clamp((p - 0.86) / 0.14, 0, 1));

      // Smoothly guide dropX toward right resting lane so ball stays cleanly in bounds on all viewports
      dropVX += (projRestX - dropX) * 18 * dt;
      dropVX *= Math.exp(-dt * 5.2);
      dropX = clamp(dropX + dropVX * dt, -m.halfWorldW + r, m.halfWorldW - r * 0.9);

      dropVY -= opts.fallGravity * 0.85 * dt;
      dropY += dropVY * dt;
      rollAngleZ += dropSpinVel * dt;
      dropSpinVel *= Math.exp(-dt * 2.2);

      // Ground contact shadow on Projects pad grows smoothly as ball approaches
      const distProj = Math.max(0, dropY - projRestCenterY);
      const pProx = clamp(1 - distProj / 5.5, 0, 1);
      projShadowMat.opacity = 0.08 + pProx * 0.36;
      const ps = 0.72 + pProx * 0.32;
      projShadow.position.set(dropX - projRestX, 0.005, 0);
      projShadow.scale.set(ps * 1.15, ps * 1.15, 1);

      if (dropY <= projRestCenterY) {
        const hitSpeed = Math.abs(dropVY);
        dropY = projRestCenterY;
        const rebound = hitSpeed * 0.12;
        if (!projBounced && rebound > 0.9) {
          dropVY = rebound;
          projBounced = true;
        } else {
          dropVY = 0;
        }
      }

      // Snap gently to stationary bottom-right resting point once bounce finishes
      if (
        dropVY === 0 &&
        dropY <= projRestCenterY &&
        Math.abs(dropX - projRestX) < 0.06 &&
        Math.abs(tiltAngle - targetTilt) < 0.005
      ) {
        dropX = projRestX;
        dropY = projRestCenterY;
        projShadow.position.set(0, 0.005, 0);
        projShadow.scale.set(1.04, 1.04, 1);
        projShadowMat.opacity = 0.44;
        placeBallAndCapAt(dropX, dropY, rollAngleZ);
        setState(STATE.PROJECTS_SETTLED);
        renderer.render(scene, camera);
        stopLoop();
        return;
      }

      placeBallAndCapAt(dropX, dropY, rollAngleZ);
    }

    renderer.render(scene, camera);
    raf = requestAnimationFrame(tick);
  };

  const observer = new ResizeObserver(resize);
  observer.observe(root);
  window.addEventListener("resize", resize);
  window.addEventListener("scroll", onScroll, { passive: true });

  resize();
  ensureLoopRunning();

  return {
    getState() {
      return state;
    },
    update(next = {}) {
      Object.assign(opts, next);
      opts.colors = { ...opts.colors, ...(next.colors || {}) };
      if (next.questions) {
        opts.questions = norm(next.questions);
        if (!opts.questions.length) opts.questions = norm(DEFAULTS.questions);
        setQuestion(0);
      }
      if (next.answer !== undefined) {
        opts.answer = next.answer;
        if (answerNode) answerNode.textContent = opts.answer;
      }
      if (next.answerLink !== undefined && answerNode) {
        answerNode.href = next.answerLink;
      }
      if (next.colors?.tile) {
        ballMaterial.color.copy(hex(next.colors.tile, DEFAULTS.colors.tile));
      }
      if (next.tileScale !== undefined && state === STATE.SWINGING) {
        ball.scale.setScalar(next.tileScale);
      }
      if (next.wipe !== undefined) {
        heroRoot.classList.toggle("wipe-on", !!next.wipe);
      }
      if (state === STATE.SETTLED || state === STATE.PROJECTS_SETTLED) {
        renderer.render(scene, camera);
      }
    },
    destroy() {
      disposed = true;
      stopLoop();
      observer.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", onScroll);

      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", endDrag);
      canvas.removeEventListener("pointercancel", endDrag);
      canvas.removeEventListener("lostpointercapture", endDrag);

      if (sectionsWrapper) sectionsWrapper.style.transform = "";

      ballGeometry.dispose();
      ballMaterial.dispose();
      capGeometry.dispose();
      capMaterial.dispose();
      hitGeometry.dispose();
      hitMaterial.dispose();
      ropeGeometry.dispose();
      ropeMaterial.dispose();
      shadowGeometry.dispose();
      shadowMaterial.dispose();
      floorMaskTex.dispose();
      floorSlabGeo.dispose();
      floorSlabMat.dispose();
      floorBeamGeo.dispose();
      floorBeamMat.dispose();
      floorHairlineGeo.dispose();
      floorHairlineMat.dispose();
      impactShadowGeo.dispose();
      impactShadowMat.dispose();
      crackDarkGeo.dispose();
      crackDarkMat.dispose();
      crackEdgeGeo.dispose();
      crackEdgeMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      debrisGeo.dispose();
      debrisMat.dispose();
      radialPadTex.dispose();
      projPadGeo.dispose();
      projPadMat.dispose();
      projShadowGeo.dispose();
      projShadowMat.dispose();
      renderer.dispose();
      scene.clear();
    },
  };
}
