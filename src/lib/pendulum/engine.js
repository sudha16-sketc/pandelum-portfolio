import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createReactorRig } from "./reactor";
import { createHallRig } from "./hall";

export const DEFAULTS = {
  questions: [{ text: "Building Web3?", link: "#projects" }],
  answer: "I'm ready",
  answerLink: "#about",
  colors: {
    bg: "#101010",
    ink: "#59595D",
    paper: "#F3F0E8",
    tile: "#29292D",
    bg2: "#181818",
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
  // Tunable Experience mechanical track parameters (Projects -> Experience -> Exit)
  experiencesCount: 3,
  skillsCount: 6,
  certificationsCount: 0,
  achievementsCount: 0,
  trackMaxSpeed: 10.5,
  trackAcceleration: 26,
  trackDeceleration: 34,
  trackFriction: 7.5,
  checkpointStopDist: 0.075,
  onStateChange: undefined,
  onProjectsReveal: undefined,
  onProjectsRetract: undefined,
  onExperienceUpdate: undefined,
  onExperienceExit: undefined,
  onReactorUpdate: undefined,
  onReactorExit: undefined,
  onHallUpdate: undefined,
  onHallExit: undefined,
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
  PROJECTS_TO_EXPERIENCE: "PROJECTS_TO_EXPERIENCE",
  EXPERIENCE_TIMELINE: "EXPERIENCE_TIMELINE",
  EXPERIENCE_EXIT: "EXPERIENCE_EXIT",
  EXPERIENCE_COMPLETE: "EXPERIENCE_COMPLETE",
  CALIBRATION_CHAMBER: "CALIBRATION_CHAMBER",
  REACTOR_ACTIVATE: "REACTOR_ACTIVATE",
  REACTOR_ACTIVE: "REACTOR_ACTIVE",
  REACTOR_EXIT: "REACTOR_EXIT",
  REACTOR_COMPLETE: "REACTOR_COMPLETE",
  HALL_ENTRY: "HALL_ENTRY",
  HALL_ACTIVE: "HALL_ACTIVE",
  HALL_EXIT: "HALL_EXIT",
  HALL_COMPLETE: "HALL_COMPLETE",
  CONTACT_ACTIVE: "CONTACT_ACTIVE",
};

const CP_STATE = {
  INACTIVE: "inactive",
  APPROACHING: "approaching",
  ACTIVE: "active",
  COMPLETED: "completed",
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

/** Procedural extruded industrial cogged gear geometry with axle bore. */
function createGearGeometry(outerRadius, teeth, thickness) {
  const shape = new THREE.Shape();
  const rootR = outerRadius * 0.78;
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.66;
    const a4 = a0 + step * 0.78;

    const p0x = Math.cos(a0) * rootR;
    const p0y = Math.sin(a0) * rootR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
    shape.lineTo(Math.cos(a3) * outerRadius, Math.sin(a3) * outerRadius);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, outerRadius * 0.28, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.16,
    bevelSize: outerRadius * 0.04,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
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
  const expSectionNode = root.querySelector("[data-experience-section]");
  const expStickyNode = root.querySelector("[data-experience-sticky]");
  const expTrackNode = root.querySelector("[data-experience-track]");
  const techSectionNode = root.querySelector("[data-tech-section]");
  const techReactorNode = root.querySelector("[data-tech-reactor]");
  const hallSectionNode = root.querySelector("[data-hall-section]");
  const hallStageNode = root.querySelector("[data-hall-stage]");
  const contactSectionNode = root.querySelector("[data-contact-section]");
  const contactStageNode = root.querySelector("[data-contact-stage]");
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
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnvironment = new RoomEnvironment();
  const environmentTarget = pmremGenerator.fromScene(roomEnvironment, 0.04);
  scene.environment = environmentTarget.texture;
  roomEnvironment.dispose();
  pmremGenerator.dispose();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, -0.15, 13.8);
  const vFovRad = THREE.MathUtils.degToRad(camera.fov);

  // Studio light rig — Y-tracked to camera so metallic ball & brushed steel stay consistent
  const hemiLight = new THREE.HemisphereLight(0xf3f0e8, 0x18181b, 1.55);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xf3f0e8, 3.1);
  keyLight.position.set(-4.5, 7, 8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.1;
  keyLight.shadow.camera.far = 24;
  keyLight.shadow.camera.left = -8;
  keyLight.shadow.camera.right = 8;
  keyLight.shadow.camera.top = 8;
  keyLight.shadow.camera.bottom = -8;
  keyLight.shadow.bias = -0.0003;
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0xf3f0e8, 54, 20);
  rimLight.position.set(4.5, 1.5, 5);
  scene.add(rimLight);

  const violetLight = new THREE.PointLight(0xa394ff, 42, 16, 1.7);
  violetLight.position.set(3.8, -2.8, 2.5);
  scene.add(violetLight);

  // Scene-level groups for seamless reparenting (ZERO duplication of ball mesh)
  const pendulumGroup = new THREE.Group();
  const freeGroup = new THREE.Group();
  const floorGroup = new THREE.Group();
  const projFloorGroup = new THREE.Group();
  const expTrackGroup = new THREE.Group();
  scene.add(pendulumGroup);
  scene.add(freeGroup);
  scene.add(floorGroup);
  scene.add(projFloorGroup);
  scene.add(expTrackGroup);
  floorGroup.visible = false;
  projFloorGroup.visible = false;
  expTrackGroup.visible = false;

  // Pendulum geometry & constraint
  const anchor = new THREE.Vector3(0, 3.8, 0);
  const length = 5.8;
  const movementPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const planeIntersect = new THREE.Vector3();

  // Single persistent 3D metallic ball (reused Hero -> About -> Projects -> Experience -> Tunnel)
  const ballRadius = 0.88;
  const ballGeometry = new THREE.SphereGeometry(ballRadius, 64, 64);
  const ballMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x77777d,
    metalness: 0.93,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.035,
    envMapIntensity: 1.25,
  });
  const ball = new THREE.Mesh(ballGeometry, ballMaterial);
  ball.castShadow = true;
  ball.scale.setScalar(opts.tileScale || 1);
  pendulumGroup.add(ball);

  // Metallic collar cap (moves physically with the same ball throughout all stages)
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
  floorSlabGeo.translate(0.5, 0, 0);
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

  const floorBeamGeo = new THREE.BoxGeometry(1, 0.18, 0.56);
  floorBeamGeo.translate(0.5, -0.09, 0);
  const floorBeamMat = new THREE.MeshStandardMaterial({
    color: 0x1e1c19,
    roughness: 0.85,
    metalness: 0.22,
  });
  const floorBeam = new THREE.Mesh(floorBeamGeo, floorBeamMat);
  floorBeam.renderOrder = 1;
  floorGroup.add(floorBeam);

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

  // Volumetric-looking dust particles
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

  // ── Projects Floor Group ───────────────────────────────────────────────────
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

  // ── Experience Industrial Mechanical Track, Gears, Checkpoints & Tunnel ────
  const TRACK_SEGMENTS = 6;

  // Shared industrial materials
  const steelRailMat = new THREE.MeshStandardMaterial({
    color: 0x3b3834,
    roughness: 0.34,
    metalness: 0.82,
  });
  const steelDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1c1a17,
    roughness: 0.56,
    metalness: 0.65,
  });
  const steelTrimMat = new THREE.LineBasicMaterial({
    color: 0xf5f2ea,
    transparent: true,
    opacity: 0.22,
  });
  const gearMat = new THREE.MeshStandardMaterial({
    color: 0x625c54,
    roughness: 0.28,
    metalness: 0.86,
  });

  // Shared segment geometries (top rail surface locked cleanly at v = 0)
  const segRailGeo = new THREE.BoxGeometry(1, 0.11, 0.68);
  segRailGeo.translate(0.5, -0.055, 0);
  const segBeamGeo = new THREE.BoxGeometry(1, 0.24, 0.34);
  segBeamGeo.translate(0.5, -0.23, 0);
  const segHairGeo = new THREE.BufferGeometry();
  segHairGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(
      new Float32Array([0, 0.003, 0.342, 1, 0.003, 0.342]),
      3
    )
  );
  const jointBracketGeo = new THREE.BoxGeometry(0.11, 0.42, 0.78);
  const jointRollerGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.78, 16);
  jointRollerGeo.rotateX(Math.PI / 2);
  const sharedGearGeo = createGearGeometry(0.24, 12, 0.08);
  const largeGearGeo = createGearGeometry(0.36, 16, 0.09);

  // Contact shadow following ball across horizontal Experience track
  const trackShadowGeo = new THREE.CircleGeometry(1.15, 32);
  trackShadowGeo.rotateX(-Math.PI / 2);
  const trackShadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const trackShadow = new THREE.Mesh(trackShadowGeo, trackShadowMat);
  trackShadow.position.set(0, 0.005, 0);
  trackShadow.renderOrder = 2;
  expTrackGroup.add(trackShadow);

  // Modular rail segments array
  const segUnits = [];
  for (let i = 0; i < TRACK_SEGMENTS; i++) {
    const unit = new THREE.Group();
    const beamContainer = new THREE.Group();

    const topRail = new THREE.Mesh(segRailGeo, steelRailMat);
    const webBeam = new THREE.Mesh(segBeamGeo, steelDarkMat);
    const hairline = new THREE.Line(segHairGeo, steelTrimMat);
    beamContainer.add(topRail, webBeam, hairline);

    const jointGroup = new THREE.Group();
    const bracket = new THREE.Mesh(jointBracketGeo, steelDarkMat);
    bracket.position.set(0, -0.17, 0);
    const roller = new THREE.Mesh(jointRollerGeo, steelRailMat);
    roller.position.set(0, -0.14, 0);
    const gear = new THREE.Mesh(sharedGearGeo, gearMat);
    gear.position.set(0, -0.22, 0.42);

    // Underside vertical support strut anchored downward
    const strut = new THREE.Mesh(jointBracketGeo, steelDarkMat);
    strut.scale.set(0.85, 2.2, 0.6);
    strut.position.set(0, -0.78, -0.1);

    jointGroup.add(bracket, roller, gear, strut);
    unit.add(beamContainer, jointGroup);
    expTrackGroup.add(unit);
    segUnits.push({ unit, beamContainer, gear, roller, scaleX: 0 });
  }

  // Track entrance flange gear on far-left edge
  const intakeDriveGear = new THREE.Mesh(largeGearGeo, gearMat);
  intakeDriveGear.position.set(-6, -0.26, 0.42);
  expTrackGroup.add(intakeDriveGear);

  // Dynamic Checkpoint Bays Container + Reusable Geometries
  const expCheckpointsGroup = new THREE.Group();
  expTrackGroup.add(expCheckpointsGroup);

  const cpHousingGeo = new THREE.BoxGeometry(1, 0.16, 0.82);
  const cpPlungerGeo = new THREE.BoxGeometry(1, 0.08, 0.56);
  const cpRiserGeo = new THREE.BoxGeometry(0.11, 0.42, 0.11);
  const cpIndGeo = new THREE.BoxGeometry(0.24, 0.07, 0.08);
  const checkpointBays = [];

  const clearDynamicCheckpoints = () => {
    for (const bay of checkpointBays) {
      expCheckpointsGroup.remove(bay.group);
      bay.plungerMat.dispose();
      bay.indMat.dispose();
    }
    checkpointBays.length = 0;
  };

  const rebuildCheckpoints = (count) => {
    clearDynamicCheckpoints();
    const safeCount = Math.max(1, count | 0);
    for (let i = 0; i < safeCount; i++) {
      const g = new THREE.Group();

      const housing = new THREE.Mesh(cpHousingGeo, steelDarkMat);
      housing.position.set(0, -0.09, 0);

      const plungerMat = new THREE.MeshStandardMaterial({
        color: 0x767067,
        roughness: 0.3,
        metalness: 0.85,
      });
      const plunger = new THREE.Mesh(cpPlungerGeo, plungerMat);
      plunger.position.set(0, 0.035, 0);

      const gear = new THREE.Mesh(sharedGearGeo, gearMat);
      gear.position.set(0, -0.18, 0.44);

      const riser = new THREE.Mesh(cpRiserGeo, steelRailMat);
      riser.position.set(0, 0.05, -0.34);
      riser.scale.set(1, 0.01, 1);

      const indMat = new THREE.MeshStandardMaterial({
        color: 0x2c2925,
        roughness: 0.35,
        metalness: 0.72,
      });
      const indicator = new THREE.Mesh(cpIndGeo, indMat);
      indicator.position.set(0, 0.02, 0.43);

      g.add(housing, plunger, gear, riser, indicator);
      expCheckpointsGroup.add(g);

      checkpointBays.push({
        index: i,
        group: g,
        housing,
        plunger,
        plungerMat,
        gear,
        riser,
        indicator,
        indMat,
        normFrac: safeCount <= 1 ? 0.46 : 0.14 + (i / (safeCount - 1)) * 0.62,
        worldX: 0,
        depress: 0,
        riserExt: 0,
        gearRot: 0,
        state: CP_STATE.INACTIVE,
      });
    }
  };

  rebuildCheckpoints(opts.experiencesCount);

  // Right-side Circular Industrial Exit Tunnel + Iris Shutter Blades
  const expTunnelGroup = new THREE.Group();
  expTrackGroup.add(expTunnelGroup);

  const tunnelFlangeGeo = new THREE.TorusGeometry(ballRadius * 1.42, 0.13, 16, 44);
  tunnelFlangeGeo.rotateY(Math.PI / 2);
  const tunnelFlange = new THREE.Mesh(tunnelFlangeGeo, gearMat);

  // Outer cylindrical housing sleeve (provides true 3D occlusion when ball moves inside throat)
  const tunnelSleeveGeo = new THREE.CylinderGeometry(
    ballRadius * 1.54,
    ballRadius * 1.54,
    2.9,
    36,
    1,
    true
  );
  tunnelSleeveGeo.rotateZ(Math.PI / 2);
  tunnelSleeveGeo.translate(1.45, 0, 0);
  const tunnelSleeve = new THREE.Mesh(tunnelSleeveGeo, steelDarkMat);

  // Deep matte black recessed tunnel bore
  const tunnelVoidGeo = new THREE.CylinderGeometry(
    ballRadius * 1.38,
    ballRadius * 1.38,
    2.85,
    36,
    1,
    true
  );
  tunnelVoidGeo.rotateZ(Math.PI / 2);
  tunnelVoidGeo.translate(1.425, 0, 0);
  const tunnelVoidMat = new THREE.MeshBasicMaterial({
    color: 0x050504,
    side: THREE.BackSide,
  });
  const tunnelVoid = new THREE.Mesh(tunnelVoidGeo, tunnelVoidMat);

  const tunnelBackGeo = new THREE.CircleGeometry(ballRadius * 1.38, 32);
  tunnelBackGeo.rotateY(-Math.PI / 2);
  const tunnelBackMat = new THREE.MeshBasicMaterial({ color: 0x040403 });
  const tunnelBack = new THREE.Mesh(tunnelBackGeo, tunnelBackMat);
  tunnelBack.position.set(2.8, 0, 0);

  const tunnelCollarGear = new THREE.Mesh(largeGearGeo, steelRailMat);
  tunnelCollarGear.rotation.y = Math.PI / 2;
  tunnelCollarGear.scale.setScalar(1.45);
  tunnelCollarGear.position.set(-0.08, -ballRadius - 0.18, 0.3);

  expTunnelGroup.add(
    tunnelFlange,
    tunnelSleeve,
    tunnelVoid,
    tunnelBack,
    tunnelCollarGear
  );

  // 6 Steel Iris Shutter Blades guarding tunnel mouth (part cleanly as ball accelerates into tunnel)
  const IRIS_BLADES = 6;
  const irisBladeGeo = new THREE.BoxGeometry(0.06, ballRadius * 1.35, ballRadius * 0.92);
  const irisBlades = [];
  for (let b = 0; b < IRIS_BLADES; b++) {
    const pivot = new THREE.Group();
    const ang = (b / IRIS_BLADES) * Math.PI * 2;
    const blade = new THREE.Mesh(irisBladeGeo, steelDarkMat);
    blade.position.set(0.02, ballRadius * 0.56, 0);
    pivot.add(blade);
    pivot.rotation.x = ang;
    expTunnelGroup.add(pivot);
    irisBlades.push({ pivot, blade, baseAng: ang });
  }
  // Angle tunnel mouth slightly toward viewer so circular portal interior is distinctly visible
  expTunnelGroup.rotation.y = -0.46;

  // ── Calibration Chamber & Engineering Reactor 3D Rig ───────────────────────
  const reactorRig = createReactorRig({
    scene,
    ballRadius,
    createGearGeometry,
    steelRailMat,
    steelDarkMat,
    steelTrimMat,
    gearMat,
  });
  reactorRig.rebuildModules(opts.skillsCount);

  // ── Hall of Recognition 3D Rig ─────────────────────────────────────────────
  const hallRig = createHallRig({
    scene,
    ballRadius,
  });
  hallRig.rebuildExhibits({
    certificationsCount: opts.certificationsCount,
    achievementsCount: opts.achievementsCount,
  });

  // ── Contact Communication Receiver Cradle ──────────────────────────────────
  const contactGroup = new THREE.Group();
  contactGroup.visible = false;
  scene.add(contactGroup);

  const contactBaseMat = new THREE.MeshStandardMaterial({
    color: 0x1d1d20,
    metalness: 0.82,
    roughness: 0.3,
  });
  const contactTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0x9b9589,
    metalness: 0.85,
    roughness: 0.22,
    clearcoat: 0.35,
  });
  const contactSpotMat = new THREE.MeshBasicMaterial({
    color: 0xe8e2d6,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const contactPedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.15, 0.28, 24),
    contactBaseMat
  );
  contactPedestal.position.y = -ballRadius - 0.14;
  contactGroup.add(contactPedestal);

  const contactCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.84, 0.055, 10, 32),
    contactTrimMat
  );
  contactCollar.rotation.x = Math.PI * 0.5;
  contactCollar.position.y = -ballRadius + 0.02;
  contactGroup.add(contactCollar);

  const contactOrbitalOuter = new THREE.Mesh(
    new THREE.TorusGeometry(1.42, 0.032, 8, 36),
    contactTrimMat
  );
  contactGroup.add(contactOrbitalOuter);

  const contactOrbitalInner = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.024, 8, 32),
    contactBaseMat
  );
  contactGroup.add(contactOrbitalInner);

  const contactSpotCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.15, 3.2, 24, 1, true),
    contactSpotMat
  );
  contactSpotCone.position.y = 1.45;
  contactGroup.add(contactSpotCone);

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

  // About -> Projects rolling & drop state
  let tiltAngle = 0;
  let rampS = 0;
  let rampSVel = 0;
  let rollAngleZ = 0;
  let projectsRevealSent = false;
  let projectsRetractSent = false;

  let dropX = 0;
  let dropY = 0;
  let dropVX = 0;
  let dropVY = 0;
  let dropSpinVel = 0;
  let projRestX = 4.5;
  let projFloorContactY = -18;
  let projRestCenterY = -17.12;
  let projBounced = false;

  // Experience mechanical timeline state
  let trackLeftX = -5.6;
  let trackRightX = 5.6;
  let trackLen = 11.2;
  let expTrackWorldY = -22;
  let trackAssembly = 0;
  let trackRetract = 0;
  let tunnelOpen = 0;
  let handoffStartX = 4.5;
  let handoffStartY = -17.12;
  let handoffElapsed = 0;
  let expBallX = -5.0;
  let expBallZ = 0;
  let expBallVel = 0;
  let expExitFired = false;
  let lastSnapshotKey = "";

  // Calibration Chamber & Engineering Reactor state
  let reactorWorldY = -28;
  let reactorLayout = {
    reactorCenterX: -2,
    reactorCenterY: -28,
    outerR: 2.1,
    calibStartX: -5.4,
    calibEndX: -3.2,
    exitMouthX: 4.5,
    exitDeepX: 6.8,
  };
  let calibElapsed = 0;
  let calibIrisOpen = 0;
  let reactorActElapsed = 0;
  let platformDrop = 0;
  let clampEngage = 0;
  let coreSpinSpeed = 0;
  let connectorExtend = 0;
  let selectedSkillIdx = 0;
  let skillActTimer = 0;
  const completedSkills = new Set();
  let exitRailExtend = 0;
  let exitApertureOpen = 0;
  let reactorBallX = 0;
  let reactorBallZ = 0;
  let reactorBallVel = 0;
  let reactorExitFired = false;
  let lastReactorKey = "";

  // Hall of Recognition state
  let hallWorldY = -42;
  let hallLayout = {
    hallWorldY: -42,
    hallFloorY: -43,
    corridorStartX: -7,
    entryDoorX: -3.2,
    hallCenterX: 0,
    exitDoorX: 3.4,
    exitDeepX: 6.2,
    hallScale: 1,
    isMobile: false,
  };
  let hallZone = "certifications";
  let hallExhibitIdx = 0;
  let hallEntryProgress = 0;
  let hallExitProgress = 0;
  let hallBallX = -7;
  let hallBallZ = 0;
  let hallExitFired = false;
  let lastHallKey = "";
  let camOffsetX = 0;
  let camOffsetZ = 0;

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
    canvas.style.pointerEvents = next === STATE.SWINGING ? "auto" : "none";
    opts.onStateChange?.(next);
  };

  const setProjectsReveal = (val) => {
    if (projectsRevealSent === val) return;
    projectsRevealSent = val;
    opts.onProjectsReveal?.(val);
  };

  const setProjectsRetract = (val) => {
    if (projectsRetractSent === val) return;
    projectsRetractSent = val;
    opts.onProjectsRetract?.(val);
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

  /** Exact sticky-aware world Y of Experience track surface at current frame. */
  const computeExpTrackWorldY = (m) => {
    if (expTrackNode) {
      const rect = expTrackNode.getBoundingClientRect();
      return m.camY + m.visibleH * 0.5 - rect.top * m.worldPerPx;
    }
    return m.camY - m.visibleH * 0.28;
  };

  const getAboutDocTop = () => {
    if (aboutSectionNode) return getDocY(aboutSectionNode);
    return heroRoot.offsetHeight || height;
  };

  const getProjectsDocTop = () => {
    if (projectsSectionNode) return getDocY(projectsSectionNode);
    return getAboutDocTop() + height;
  };

  const getExpDocTop = () => {
    if (expSectionNode) return getDocY(expSectionNode);
    return getProjectsDocTop() + height;
  };

  const getExpScrollSpan = () => {
    const h = expSectionNode?.offsetHeight || height * 2.4;
    return Math.max(height * 0.8, h - height);
  };

  const getTechDocTop = () => {
    if (techSectionNode) return getDocY(techSectionNode);
    return getExpDocTop() + (expSectionNode?.offsetHeight || height * 2.4);
  };

  const getTechScrollSpan = () => {
    const h = techSectionNode?.offsetHeight || height * 2.2;
    return Math.max(height * 0.7, h - height);
  };

  const computeReactorWorldY = (m) => {
    if (techReactorNode) {
      const rect = techReactorNode.getBoundingClientRect();
      const centerPx = rect.top + rect.height * 0.5;
      return m.camY + m.visibleH * 0.5 - centerPx * m.worldPerPx;
    }
    return m.camY;
  };

  const getExpToTechProgress = (m) => {
    const expEnd = getExpDocTop() + getExpScrollSpan();
    const techTop = getTechDocTop();
    const startScroll = expEnd - height * 0.1;
    return clamp(
      (m.scrollY - startScroll) / Math.max(180, techTop - startScroll),
      0,
      1
    );
  };

  const getTechScrollProgress = (m) => {
    const techTop = getTechDocTop();
    const span = getTechScrollSpan();
    return clamp((m.scrollY - techTop) / span, 0, 1);
  };

  const emitReactorSnapshot = (phase, panelVisible) => {
    const modStates = reactorRig.getModuleStates();
    const key = `${phase}|${selectedSkillIdx}|${panelVisible ? 1 : 0}|${modStates.join(",")}`;
    if (key === lastReactorKey) return;
    lastReactorKey = key;

    opts.onReactorUpdate?.({
      phase,
      activeCategoryIndex: selectedSkillIdx,
      moduleStates: modStates,
      panelVisible,
    });
  };

  const getHallDocTop = () => {
    if (hallSectionNode) return getDocY(hallSectionNode);
    return getTechDocTop() + (techSectionNode?.offsetHeight || height * 2.2);
  };

  const getHallScrollSpan = () => {
    const h = hallSectionNode?.offsetHeight || height * 2.3;
    return Math.max(height * 0.75, h - height);
  };

  const computeHallWorldY = (m) => {
    if (hallStageNode) {
      const rect = hallStageNode.getBoundingClientRect();
      const centerPx = rect.top + rect.height * 0.56;
      return m.camY + m.visibleH * 0.5 - centerPx * m.worldPerPx;
    }
    return m.camY;
  };

  const getTechToHallProgress = (m) => {
    const techEnd = getTechDocTop() + getTechScrollSpan();
    const hallTop = getHallDocTop();
    const startScroll = techEnd - height * 0.12;
    return clamp(
      (m.scrollY - startScroll) / Math.max(180, hallTop - startScroll),
      0,
      1
    );
  };

  const getHallScrollProgress = (m) => {
    const hallTop = getHallDocTop();
    const span = getHallScrollSpan();
    return clamp((m.scrollY - hallTop) / span, 0, 1);
  };

  const emitHallSnapshot = (phase, panelVisible) => {
    const key = `${phase}|${hallZone}|${hallExhibitIdx}|${panelVisible ? 1 : 0}`;
    if (key === lastHallKey) return;
    lastHallKey = key;

    opts.onHallUpdate?.({
      phase,
      zone: hallZone,
      activeIndex: hallExhibitIdx,
      panelVisible,
    });
  };

  let contactWorldX = -2;
  let contactWorldY = -56;
  let contactBallX = -6;

  const getContactDocTop = () => {
    if (contactSectionNode) return getDocY(contactSectionNode);
    return getHallDocTop() + (hallSectionNode?.offsetHeight || height * 2.3);
  };

  const getHallToContactProgress = (m) => {
    const hallEnd = getHallDocTop() + getHallScrollSpan();
    const contactTop = getContactDocTop();
    const startScroll = hallEnd - height * 0.14;
    return clamp(
      (m.scrollY - startScroll) / Math.max(160, contactTop - startScroll),
      0,
      1
    );
  };

  const updateContactLayout = (m) => {
    if (contactStageNode) {
      const rect = contactStageNode.getBoundingClientRect();
      const centerX = rect.left + rect.width * 0.5;
      const centerY = rect.top + rect.height * 0.54;
      contactWorldX = (centerX - width * 0.5) * m.worldPerPx;
      contactWorldY = m.camY + m.visibleH * 0.5 - centerY * m.worldPerPx;
    } else {
      contactWorldX = width < 700 ? 0 : -m.halfWorldW * 0.42;
      contactWorldY = m.camY;
    }
    contactGroup.position.set(contactWorldX, contactWorldY, 0);
    contactGroup.scale.setScalar(width < 700 ? 0.72 : 0.96);
  };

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

  const getProjectsToExpProgress = (m) => {
    const projDocTop = getProjectsDocTop();
    const expDocTop = getExpDocTop();
    const span = Math.max(220, expDocTop - projDocTop);
    const startScroll = projDocTop + span * 0.16;
    return clamp(
      (m.scrollY - startScroll) / Math.max(180, expDocTop - startScroll),
      0,
      1
    );
  };

  const getExpScrollProgress = (m) => {
    const expDocTop = getExpDocTop();
    const span = getExpScrollSpan();
    return clamp((m.scrollY - expDocTop) / span, 0, 1);
  };

  const updateFloorGeometryBounds = (m) => {
    const r = getBallWorldRadius();
    floorPivotX = -m.halfWorldW - 0.15;
    floorBeamLen = m.halfWorldW * 2 + 0.05;
    floorSlab.scale.set(floorBeamLen, 1, 1);
    floorBeam.scale.set(floorBeamLen, 1, 1);
    floorHairline.scale.set(floorBeamLen, 1, 1);
    projRestX = m.halfWorldW - r * (width < 700 ? 1.08 : 1.18);

    // Experience track horizontal coordinates scaled cleanly to active viewport aspect
    const marginX = width < 700 ? 0.86 : 0.9;
    trackLeftX = -m.halfWorldW * marginX;
    trackRightX = m.halfWorldW * marginX;
    trackLen = Math.max(2, trackRightX - trackLeftX);

    const segW = trackLen / TRACK_SEGMENTS;
    for (let i = 0; i < TRACK_SEGMENTS; i++) {
      segUnits[i].unit.position.set(trackLeftX + i * segW, 0, 0);
    }
    intakeDriveGear.position.set(trackLeftX + 0.05, -0.22, 0.42);
    expTunnelGroup.position.set(trackRightX + r * 0.18, r, 0);

    // Dynamically adjust checkpoint X positions & hardware widths for any N
    const count = checkpointBays.length;
    const housingW = clamp(trackLen / Math.max(2.5, count * 1.75), 0.34, 0.72);
    const plungerW = housingW * 0.76;
    for (let i = 0; i < count; i++) {
      const bay = checkpointBays[i];
      bay.worldX = trackLeftX + bay.normFrac * trackLen;
      bay.group.position.set(bay.worldX, 0, 0);
      bay.housing.scale.set(housingW, 1, 1);
      bay.plunger.scale.set(plungerW, 1, 1);
    }
  };

  const applyTrackVisuals = () => {
    const segW = trackLen / TRACK_SEGMENTS;
    for (let i = 0; i < TRACK_SEGMENTS; i++) {
      const seg = segUnits[i];
      const assembleStart = i / TRACK_SEGMENTS;
      const assembleLocal = clamp(
        (trackAssembly - assembleStart) / (1.15 / TRACK_SEGMENTS),
        0,
        1
      );
      // Retract cleanly from left to right behind exiting ball
      const retractStart = i / TRACK_SEGMENTS;
      const retractLocal = clamp(
        (trackRetract - retractStart) / (1.1 / TRACK_SEGMENTS),
        0,
        1
      );
      const sx = smoothstep(assembleLocal) * (1 - smoothstep(retractLocal));
      seg.beamContainer.scale.set(Math.max(0.0001, segW * sx), 1, 1);
      seg.unit.visible = sx > 0.01;
      seg.scaleX = sx;
    }

    // Tunnel iris shutter opening
    const open = smoothstep(clamp(tunnelOpen, 0, 1));
    for (const bladeObj of irisBlades) {
      const radial = ballRadius * (0.56 + open * 0.88);
      bladeObj.blade.position.y = radial;
      bladeObj.blade.rotation.z = open * 0.62;
    }
    tunnelCollarGear.rotation.z = -open * Math.PI * 1.4;
  };

  const emitExperienceSnapshot = (activeIndex, exiting) => {
    const cpStates = checkpointBays.map((b) => b.state);
    let screenX = width * 0.5;
    if (activeIndex >= 0 && activeIndex < checkpointBays.length) {
      tmpVec.set(checkpointBays[activeIndex].worldX, expTrackWorldY, 0).project(camera);
      screenX = (tmpVec.x * 0.5 + 0.5) * width;
    } else {
      tmpVec.set(expBallX, expTrackWorldY, 0).project(camera);
      screenX = (tmpVec.x * 0.5 + 0.5) * width;
    }

    if (expStickyNode) {
      expStickyNode.style.setProperty("--cp-x", `${clamp(screenX, 24, width - 24).toFixed(1)}px`);
    }

    const ballProgress = clamp((expBallX - trackLeftX) / Math.max(0.1, trackLen), 0, 1);
    const key = `${activeIndex}|${exiting ? 1 : 0}|${trackAssembly >= 0.98 ? 1 : 0}|${cpStates.join(",")}`;
    if (key === lastSnapshotKey) return;
    lastSnapshotKey = key;

    opts.onExperienceUpdate?.({
      activeIndex,
      checkpointStates: cpStates,
      activeTriggerScreenX: screenX,
      trackAssembly,
      exiting,
      ballProgress,
    });
  };

  const syncCameraToScroll = (m, shakeDx = 0, shakeDy = 0) => {
    camera.position.set(
      camOffsetX - shakeDx * m.worldPerPx,
      m.camY + shakeDy * m.worldPerPx,
      m.camZ + camOffsetZ
    );
    camera.updateMatrixWorld();
    keyLight.position.set(-3 + camOffsetX, m.camY + 6.15, 7);
    rimLight.position.set(4 + camOffsetX, m.camY + 1.15, 4);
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

  const placeBallAndCapAt = (wx, wy, rotZ, wz = 0) => {
    const r = getBallWorldRadius();
    ball.position.set(wx, wy, wz);
    ball.rotation.set(0, 0, rotZ);
    cap.position.set(wx - Math.sin(rotZ) * r, wy + Math.cos(rotZ) * r, wz);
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

  // ── Procedural Concrete Cracks ─────────────────────────────────────────────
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

  // ── Dust & Concrete Debris Burst ───────────────────────────────────────────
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
    expTrackGroup.visible = false;

    impactTriggered = false;
    bouncedOnce = false;
    squashTimer = 0;
    shakeTimer = 0;
    setProjectsReveal(false);
    setProjectsRetract(false);

    setState(STATE.FALLING);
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
    expTrackGroup.visible = false;
    reactorRig.calibGroup.visible = false;
    reactorRig.reactorGroup.visible = false;
    hallRig.corridorGroup.visible = false;
    hallRig.hallGroup.visible = false;
    contactGroup.visible = false;
    camOffsetX = 0;
    camOffsetZ = 0;
    emitHallSnapshot("idle", false);

    fallX = floorPivotX + impactLocalU;
    fallY = floorRestCenterY;
    impactShadow.position.set(impactLocalU, 0.004, 0);
    impactShadowMat.opacity = 0.42;
    ball.scale.setScalar(opts.tileScale || 1);
    placeBallAndCapAt(fallX, fallY, 0);

    setProjectsReveal(false);
    setProjectsRetract(false);
    emitExperienceSnapshot(-1, false);
    emitReactorSnapshot("idle", false);
    emitHallSnapshot("idle", false);
    setState(STATE.SETTLED);
    renderer.render(scene, camera);
    stopLoop();
  };

  const resetToProjectsSettled = (m) => {
    ensureLoopRunning();
    const r = getBallWorldRadius();
    updateFloorGeometryBounds(m);
    projFloorContactY = computeProjectsFloorWorldY(m);
    projRestCenterY = projFloorContactY + r;

    expTrackGroup.visible = false;
    reactorRig.calibGroup.visible = false;
    reactorRig.reactorGroup.visible = false;
    hallRig.corridorGroup.visible = false;
    hallRig.hallGroup.visible = false;
    contactGroup.visible = false;
    camOffsetX = 0;
    camOffsetZ = 0;
    emitHallSnapshot("idle", false);
    trackAssembly = 0;
    trackRetract = 0;
    tunnelOpen = 0;
    expExitFired = false;
    expBallZ = 0;

    projFloorGroup.position.set(projRestX, projFloorContactY, 0);
    projFloorGroup.visible = true;
    projShadow.position.set(0, 0.005, 0);
    projShadow.scale.set(1.04, 1.04, 1);
    projShadowMat.opacity = 0.44;
    dropX = projRestX;
    dropY = projRestCenterY;
    placeBallAndCapAt(dropX, dropY, rollAngleZ, 0);

    setProjectsRetract(false);
    setProjectsReveal(true);
    emitExperienceSnapshot(-1, false);
    emitReactorSnapshot("idle", false);
    setState(STATE.PROJECTS_SETTLED);
    renderer.render(scene, camera);
    stopLoop();
  };

  const enterProjectsToExperience = (m) => {
    ensureLoopRunning();
    updateFloorGeometryBounds(m);
    expTrackWorldY = computeExpTrackWorldY(m);
    expTrackGroup.position.set(0, expTrackWorldY, 0);
    expTrackGroup.visible = true;
    reactorRig.calibGroup.visible = false;
    reactorRig.reactorGroup.visible = false;
    hallRig.corridorGroup.visible = false;
    hallRig.hallGroup.visible = false;
    contactGroup.visible = false;
    camOffsetX = 0;
    camOffsetZ = 0;
    handoffStartX = ball.position.x;
    handoffStartY = ball.position.y;
    handoffElapsed = 0;
    trackRetract = 0;
    tunnelOpen = 0;
    expExitFired = false;
    expBallZ = 0;
    expBallX = handoffStartX;

    for (const bay of checkpointBays) {
      bay.state = CP_STATE.INACTIVE;
      bay.depress = 0;
      bay.riserExt = 0;
    }
    setProjectsRetract(true);
    emitReactorSnapshot("idle", false);
    setState(STATE.PROJECTS_TO_EXPERIENCE);
  };

  const enterCalibrationChamber = (m) => {
    ensureLoopRunning();
    updateFloorGeometryBounds(m);
    reactorWorldY = computeReactorWorldY(m);
    reactorLayout = reactorRig.updateLayout({ m, width, reactorWorldY });
    hallWorldY = computeHallWorldY(m);
    hallLayout = hallRig.updateLayout({
      m,
      width,
      hallWorldY,
      activeZone: hallZone,
      activeIndex: hallExhibitIdx,
    });

    expTrackGroup.visible = false;
    reactorRig.calibGroup.visible = true;
    reactorRig.reactorGroup.visible = true;

    calibElapsed = 0;
    calibIrisOpen = 0;
    reactorActElapsed = 0;
    platformDrop = 0;
    clampEngage = 0;
    coreSpinSpeed = 0;
    connectorExtend = 0;
    exitRailExtend = 0;
    exitApertureOpen = 0;
    reactorExitFired = false;
    completedSkills.clear();
    selectedSkillIdx = clamp(selectedSkillIdx, 0, Math.max(0, reactorRig.modules.length - 1));
    skillActTimer = 0;

    reactorBallX = reactorLayout.calibStartX;
    reactorBallZ = 0;
    reactorBallVel = 5.4;
    placeBallAndCapAt(reactorBallX, reactorWorldY, rollAngleZ, 0);
    emitReactorSnapshot("calibrating", false);
    setState(STATE.CALIBRATION_CHAMBER);
  };

  const resetToExperienceFromTech = (m) => {
    ensureLoopRunning();
    const r = getBallWorldRadius();
    updateFloorGeometryBounds(m);
    reactorRig.calibGroup.visible = false;
    reactorRig.reactorGroup.visible = false;
    hallRig.corridorGroup.visible = false;
    hallRig.hallGroup.visible = false;
    contactGroup.visible = false;
    camOffsetX = 0;
    camOffsetZ = 0;
    emitReactorSnapshot("idle", false);

    expTrackWorldY = computeExpTrackWorldY(m);
    expTrackGroup.position.set(0, expTrackWorldY, 0);
    expTrackGroup.visible = true;
    trackAssembly = 1;
    trackRetract = 0;
    tunnelOpen = 0;
    expBallZ = 0;
    expExitFired = false;
    applyTrackVisuals();

    const count = checkpointBays.length;
    const u = getExpScrollProgress(m);
    const targetIdx = count > 0 ? Math.min(count - 1, Math.floor((u / 0.86) * count)) : 0;
    expBallX =
      count > 0
        ? checkpointBays[targetIdx].worldX
        : trackRightX - r * 1.2;
    expBallVel = -2.5;
    placeBallAndCapAt(expBallX, expTrackWorldY + r, rollAngleZ, 0);
    setState(STATE.EXPERIENCE_TIMELINE);
  };

  const resetToReactorFromExit = (m) => {
    ensureLoopRunning();
    updateFloorGeometryBounds(m);
    reactorWorldY = computeReactorWorldY(m);
    reactorLayout = reactorRig.updateLayout({ m, width, reactorWorldY });
    hallWorldY = computeHallWorldY(m);
    hallLayout = hallRig.updateLayout({
      m,
      width,
      hallWorldY,
      activeZone: hallZone,
      activeIndex: hallExhibitIdx,
    });
    reactorRig.calibGroup.visible = false;
    reactorRig.reactorGroup.visible = true;
    hallRig.corridorGroup.visible = false;
    hallRig.hallGroup.visible = false;
    contactGroup.visible = false;
    camOffsetX = 0;
    camOffsetZ = 0;
    emitHallSnapshot("idle", false);

    exitRailExtend = 0;
    exitApertureOpen = 0;
    reactorExitFired = false;
    reactorBallZ = 0;
    reactorBallX = reactorLayout.reactorCenterX;
    reactorBallVel = 0;
    platformDrop = 0.16;
    clampEngage = 1;
    connectorExtend = 1;
    coreSpinSpeed = 0.72;
    skillActTimer = 0.12;

    placeBallAndCapAt(
      reactorLayout.reactorCenterX,
      reactorWorldY - platformDrop,
      rollAngleZ,
      0
    );
    emitReactorSnapshot("operational", true);
    setState(STATE.REACTOR_ACTIVE);
  };

  const enterHallFromReactor = (m) => {
    ensureLoopRunning();
    updateFloorGeometryBounds(m);
    hallWorldY = computeHallWorldY(m);
    hallLayout = hallRig.updateLayout({
      m,
      width,
      hallWorldY,
      activeZone: hallZone,
      activeIndex: hallExhibitIdx,
    });

    reactorRig.calibGroup.visible = false;
    reactorRig.reactorGroup.visible = false;
    hallRig.corridorGroup.visible = true;
    hallRig.hallGroup.visible = true;

    hallEntryProgress = 0;
    hallExitProgress = 0;
    hallExitFired = false;
    hallBallX = hallLayout.corridorStartX;
    hallBallZ = 0;
    placeBallAndCapAt(hallBallX, hallWorldY, rollAngleZ, 0);
    emitHallSnapshot("entering", false);
    setState(STATE.HALL_ENTRY);
  };

  const resetToHallFromExit = (m) => {
    ensureLoopRunning();
    updateFloorGeometryBounds(m);
    hallWorldY = computeHallWorldY(m);
    hallLayout = hallRig.updateLayout({
      m,
      width,
      hallWorldY,
      activeZone: hallZone,
      activeIndex: hallExhibitIdx,
    });

    hallRig.corridorGroup.visible = false;
    hallRig.hallGroup.visible = true;
    hallExitProgress = 0;
    hallExitFired = false;
    hallBallZ = 0;
    hallBallX = hallRig.getTargetExhibitX(hallZone, hallExhibitIdx);
    placeBallAndCapAt(hallBallX, hallWorldY, rollAngleZ, 0);
    emitHallSnapshot("active", true);
    setState(STATE.HALL_ACTIVE);
  };

  const enterContactFromHall = (m) => {
    ensureLoopRunning();
    updateFloorGeometryBounds(m);
    updateContactLayout(m);
    hallRig.corridorGroup.visible = false;
    hallRig.hallGroup.visible = false;
    contactGroup.visible = true;
    camOffsetX = 0;
    camOffsetZ = 0;
    contactBallX = -m.halfWorldW - getBallWorldRadius() * 1.4;
    placeBallAndCapAt(contactBallX, contactWorldY, rollAngleZ, 0);
    setState(STATE.CONTACT_ACTIVE);
  };

  const resetToHero = () => {
    setState(STATE.SWINGING);
    setProjectsReveal(false);
    setProjectsRetract(false);
    ensureLoopRunning();

    ball.scale.setScalar(opts.tileScale || 1);
    pendulumGroup.attach(ball);
    pendulumGroup.attach(cap);

    heroShadow.visible = true;
    setFloorVisualOpacity(1);
    floorGroup.visible = false;
    floorGroup.rotation.set(0, 0, 0);
    projFloorGroup.visible = false;
    expTrackGroup.visible = false;
    reactorRig.calibGroup.visible = false;
    reactorRig.reactorGroup.visible = false;
    hallRig.corridorGroup.visible = false;
    hallRig.hallGroup.visible = false;
    contactGroup.visible = false;
    camOffsetX = 0;
    camOffsetZ = 0;
    emitHallSnapshot("idle", false);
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
    trackAssembly = 0;
    trackRetract = 0;
    tunnelOpen = 0;
    expBallZ = 0;
    expExitFired = false;
    reactorExitFired = false;
    completedSkills.clear();
    selectedSkillIdx = 0;
    lastSnapshotKey = "";
    lastReactorKey = "";
    hallExitFired = false;
    lastHallKey = "";
    hallExhibitIdx = 0;
    hallZone = "certifications";
    camOffsetX = 0;
    camOffsetZ = 0;
    emitReactorSnapshot("idle", false);
    emitHallSnapshot("idle", false);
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
    expTrackWorldY = computeExpTrackWorldY(m);
    reactorWorldY = computeReactorWorldY(m);
    reactorLayout = reactorRig.updateLayout({ m, width, reactorWorldY });
    hallWorldY = computeHallWorldY(m);
    hallLayout = hallRig.updateLayout({
      m,
      width,
      hallWorldY,
      activeZone: hallZone,
      activeIndex: hallExhibitIdx,
    });

    if (state !== STATE.SWINGING) {
      syncCameraToScroll(m);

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
      expTrackGroup.position.set(0, expTrackWorldY, 0);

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
      } else if (
        state === STATE.EXPERIENCE_TIMELINE ||
        state === STATE.EXPERIENCE_EXIT ||
        state === STATE.EXPERIENCE_COMPLETE
      ) {
        applyTrackVisuals();
        if (state === STATE.EXPERIENCE_TIMELINE && checkpointBays.length > 0) {
          const u = getExpScrollProgress(m);
          const count = checkpointBays.length;
          const idx = Math.min(count - 1, Math.floor((u / 0.86) * count));
          expBallX = checkpointBays[idx].worldX;
          placeBallAndCapAt(expBallX, expTrackWorldY + r, rollAngleZ, 0);
          emitExperienceSnapshot(idx, false);
        }
        renderer.render(scene, camera);
      } else if (
        state === STATE.REACTOR_ACTIVATE ||
        state === STATE.REACTOR_ACTIVE ||
        state === STATE.REACTOR_COMPLETE
      ) {
        if (state === STATE.REACTOR_ACTIVE || state === STATE.REACTOR_ACTIVATE) {
          placeBallAndCapAt(
            reactorLayout.reactorCenterX,
            reactorWorldY - platformDrop,
            rollAngleZ,
            0
          );
        }
        renderer.render(scene, camera);
      } else if (
        state === STATE.HALL_ENTRY ||
        state === STATE.HALL_ACTIVE ||
        state === STATE.HALL_EXIT ||
        state === STATE.HALL_COMPLETE
      ) {
        if (state === STATE.HALL_ACTIVE) {
          hallBallX = hallRig.getTargetExhibitX(hallZone, hallExhibitIdx);
          placeBallAndCapAt(hallBallX, hallWorldY, rollAngleZ, 0);
        }
        renderer.render(scene, camera);
      }
    }
  };

  const onScroll = () => {
    const m = getWorldMetrics();
    const heroH = heroRoot.offsetHeight || height;
    const aboutDocTop = getAboutDocTop();
    const projDocTop = getProjectsDocTop();
    const projH = projectsSectionNode?.offsetHeight || height;

    // 1. User returned to top of Hero -> reset complete portfolio simulation
    if (state !== STATE.SWINGING && m.scrollY < heroH * 0.2) {
      resetToHero();
      return;
    }

    // 2. About settled -> start floor tilt & ball rolling into Projects
    const aboutProjProg = getAboutToProjectsProgress(m);
    if (state === STATE.SETTLED && aboutProjProg > 0.015) {
      rampS = impactLocalU;
      rampSVel = 0;
      rollAngleZ = ball.rotation.z;
      setFloorVisualOpacity(1);
      setState(STATE.TILTING_ROLL);
      ensureLoopRunning();
    }

    // 3. Return from Projects, Experience, or Reactor back to flat About
    if (
      (state === STATE.DROPPING_TO_PROJECTS ||
        state === STATE.PROJECTS_SETTLED ||
        state === STATE.PROJECTS_TO_EXPERIENCE ||
        state === STATE.EXPERIENCE_TIMELINE ||
        state === STATE.EXPERIENCE_EXIT ||
        state === STATE.EXPERIENCE_COMPLETE ||
        state === STATE.CALIBRATION_CHAMBER ||
        state === STATE.REACTOR_ACTIVATE ||
        state === STATE.REACTOR_ACTIVE ||
        state === STATE.REACTOR_EXIT ||
        state === STATE.REACTOR_COMPLETE ||
        state === STATE.HALL_ENTRY ||
        state === STATE.HALL_ACTIVE ||
        state === STATE.HALL_EXIT ||
        state === STATE.HALL_COMPLETE ||
        state === STATE.CONTACT_ACTIVE) &&
      m.scrollY <= aboutDocTop + 40
    ) {
      resetToAboutSettled(m);
      return;
    }

    // 4. Projects -> Experience forward entry
    const projExpProg = getProjectsToExpProgress(m);
    if (
      (state === STATE.PROJECTS_SETTLED || state === STATE.DROPPING_TO_PROJECTS) &&
      projExpProg > 0.03
    ) {
      enterProjectsToExperience(m);
      return;
    }

    // 5. Return upward from Experience or Reactor back into Projects showcase
    if (
      (state === STATE.PROJECTS_TO_EXPERIENCE ||
        state === STATE.EXPERIENCE_TIMELINE ||
        state === STATE.EXPERIENCE_EXIT ||
        state === STATE.EXPERIENCE_COMPLETE ||
        state === STATE.CALIBRATION_CHAMBER ||
        state === STATE.REACTOR_ACTIVATE ||
        state === STATE.REACTOR_ACTIVE ||
        state === STATE.REACTOR_EXIT ||
        state === STATE.REACTOR_COMPLETE ||
        state === STATE.HALL_ENTRY ||
        state === STATE.HALL_ACTIVE ||
        state === STATE.HALL_EXIT ||
        state === STATE.HALL_COMPLETE ||
        state === STATE.CONTACT_ACTIVE) &&
      m.scrollY <= projDocTop + projH * 0.12
    ) {
      resetToProjectsSettled(m);
      return;
    }

    // 6. Scroll progression inside Experience timeline OR forward into Calibration Chamber
    const expU = getExpScrollProgress(m);
    const expToTechProg = getExpToTechProgress(m);
    const techU = getTechScrollProgress(m);
    const expScrollEnd = getExpDocTop() + getExpScrollSpan();

    if (
      (state === STATE.CALIBRATION_CHAMBER ||
        state === STATE.REACTOR_ACTIVATE ||
        state === STATE.REACTOR_ACTIVE ||
        state === STATE.REACTOR_EXIT ||
        state === STATE.REACTOR_COMPLETE ||
        state === STATE.HALL_ENTRY ||
        state === STATE.HALL_ACTIVE ||
        state === STATE.HALL_EXIT ||
        state === STATE.HALL_COMPLETE ||
        state === STATE.CONTACT_ACTIVE) &&
      m.scrollY <= expScrollEnd - height * 0.25
    ) {
      resetToExperienceFromTech(m);
      return;
    }

    if (state === STATE.EXPERIENCE_COMPLETE && expToTechProg > 0.03) {
      enterCalibrationChamber(m);
      return;
    }

    if (state === STATE.EXPERIENCE_TIMELINE) {
      expTrackWorldY = computeExpTrackWorldY(m);
      expTrackGroup.position.set(0, expTrackWorldY, 0);
      if (expU >= 0.86) {
        setState(STATE.EXPERIENCE_EXIT);
      }
      ensureLoopRunning();
    } else if (
      (state === STATE.EXPERIENCE_EXIT || state === STATE.EXPERIENCE_COMPLETE) &&
      expU < 0.84
    ) {
      expExitFired = false;
      expBallZ = 0;
      trackRetract = 0;
      trackAssembly = 1;
      tunnelOpen = 0;
      const r = getBallWorldRadius();
      expTrackWorldY = computeExpTrackWorldY(m);
      expTrackGroup.position.set(0, expTrackWorldY, 0);
      expTrackGroup.visible = true;
      expBallX = Math.min(expBallX, trackRightX - r * 1.1);
      expBallVel = -4;
      setState(STATE.EXPERIENCE_TIMELINE);
      ensureLoopRunning();
    }

    // 7. Inside Technical Expertise (Engineering Reactor) scroll control & exit trigger
    if (
      state === STATE.CALIBRATION_CHAMBER ||
      state === STATE.REACTOR_ACTIVATE ||
      state === STATE.REACTOR_ACTIVE ||
      state === STATE.REACTOR_EXIT
    ) {
      reactorWorldY = computeReactorWorldY(m);
      reactorLayout = reactorRig.updateLayout({ m, width, reactorWorldY });
      if (state === STATE.REACTOR_ACTIVE && techU >= 0.84) {
        setState(STATE.REACTOR_EXIT);
      }
      ensureLoopRunning();
    } else if (
      (state === STATE.REACTOR_EXIT || state === STATE.REACTOR_COMPLETE) &&
      techU < 0.82
    ) {
      resetToReactorFromExit(m);
      return;
    }

    // 8. Engineering Reactor -> Hall of Recognition entry, navigation & exit
    const techToHallProg = getTechToHallProgress(m);
    const hallU = getHallScrollProgress(m);
    const techScrollEnd = getTechDocTop() + getTechScrollSpan();

    if (
      (state === STATE.HALL_ENTRY ||
        state === STATE.HALL_ACTIVE ||
        state === STATE.HALL_EXIT ||
        state === STATE.HALL_COMPLETE ||
        state === STATE.CONTACT_ACTIVE) &&
      m.scrollY <= techScrollEnd - height * 0.22
    ) {
      resetToReactorFromExit(m);
      return;
    }

    if (state === STATE.REACTOR_COMPLETE && techToHallProg > 0.03) {
      enterHallFromReactor(m);
      return;
    }

    if (
      state === STATE.HALL_ENTRY ||
      state === STATE.HALL_ACTIVE ||
      state === STATE.HALL_EXIT
    ) {
      hallWorldY = computeHallWorldY(m);
      hallLayout = hallRig.updateLayout({
        m,
        width,
        hallWorldY,
        activeZone: hallZone,
        activeIndex: hallExhibitIdx,
      });
      if (state === STATE.HALL_ACTIVE && hallU >= 0.85) {
        setState(STATE.HALL_EXIT);
      }
      ensureLoopRunning();
    } else if (
      (state === STATE.HALL_EXIT ||
        state === STATE.HALL_COMPLETE ||
        state === STATE.CONTACT_ACTIVE) &&
      hallU < 0.82
    ) {
      contactGroup.visible = false;
      resetToHallFromExit(m);
      return;
    }

    // 9. Hall of Recognition -> Mechanical Contact Receiver Terminal
    if (state === STATE.HALL_COMPLETE && getHallToContactProgress(m) > 0.04) {
      enterContactFromHall(m);
      return;
    }

    if (state === STATE.CONTACT_ACTIVE) {
      updateContactLayout(m);
      ensureLoopRunning();
    }

    if (
      (state === STATE.TILTING_ROLL ||
        state === STATE.DROPPING_TO_PROJECTS ||
        state === STATE.PROJECTS_SETTLED) &&
      aboutProjProg >= 0.85
    ) {
      setProjectsReveal(true);
    }

    // Render static resting views cleanly on scroll without spinning idle rAF
    if (state === STATE.SETTLED || state === STATE.PROJECTS_SETTLED) {
      syncCameraToScroll(m);
      if (state === STATE.SETTLED) {
        setFloorVisualOpacity(1);
        floorContactWorldY = computeFloorWorldY(m);
        floorGroup.position.y = floorContactWorldY;
        fallY = floorContactWorldY + getBallWorldRadius();
        placeBallAndCapAt(fallX, fallY, rollAngleZ);
      } else {
        setFloorVisualOpacity(1 - clamp((aboutProjProg - 0.86) / 0.14, 0, 1));
        projFloorContactY = computeProjectsFloorWorldY(m);
        projFloorGroup.position.y = projFloorContactY;
        dropY = projFloorContactY + getBallWorldRadius();
        placeBallAndCapAt(projRestX, dropY, rollAngleZ);
      }
      renderer.render(scene, camera);
    } else if (state === STATE.EXPERIENCE_COMPLETE) {
      syncCameraToScroll(m);
      expTrackWorldY = computeExpTrackWorldY(m);
      expTrackGroup.position.set(0, expTrackWorldY, 0);
      renderer.render(scene, camera);
    } else if (state === STATE.REACTOR_COMPLETE) {
      syncCameraToScroll(m);
      reactorWorldY = computeReactorWorldY(m);
      reactorLayout = reactorRig.updateLayout({ m, width, reactorWorldY });
      renderer.render(scene, camera);
    } else if (state === STATE.HALL_COMPLETE) {
      syncCameraToScroll(m);
      hallWorldY = computeHallWorldY(m);
      hallLayout = hallRig.updateLayout({
        m,
        width,
        hallWorldY,
        activeZone: hallZone,
        activeIndex: hallExhibitIdx,
      });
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

    if (state === STATE.TILTING_ROLL) {
      syncCameraToScroll(m);

      const p = getAboutToProjectsProgress(m);
      const maxSlope =
        width < 700 ? Math.min(opts.floorMaxTilt, 0.25) : opts.floorMaxTilt;
      const targetTilt = maxSlope * smoothstep(p);
      tiltAngle = reducedMotion
        ? targetTilt
        : THREE.MathUtils.lerp(tiltAngle, targetTilt, clamp(dt * 9.5, 0, 1));

      floorGroup.rotation.set(0, 0, -tiltAngle);

      if (tiltAngle > 0.008) {
        const aRoll = (5 / 7) * opts.rollGravity * Math.sin(tiltAngle);
        rampSVel = clamp(rampSVel + aRoll * dt, 0, 18);
      } else {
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

      const cosT = Math.cos(tiltAngle);
      const sinT = Math.sin(tiltAngle);
      const wx = floorPivotX + rampS * cosT + r * sinT;
      const wy = floorContactWorldY - rampS * sinT + r * cosT;

      rollAngleZ -= ds / r;
      placeBallAndCapAt(wx, wy, rollAngleZ);

      impactShadow.position.set(rampS, 0.004, 0);
      impactShadowMat.opacity = 0.42;

      if (!projectsRevealSent && (rampS >= floorBeamLen * 0.68 || p >= 0.85)) {
        setProjectsReveal(true);
      }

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

    if (state === STATE.DROPPING_TO_PROJECTS) {
      syncCameraToScroll(m);
      updateFloorGeometryBounds(m);
      projFloorContactY = computeProjectsFloorWorldY(m);
      projRestCenterY = projFloorContactY + r;
      projFloorGroup.position.set(projRestX, projFloorContactY, 0);

      const p = getAboutToProjectsProgress(m);
      const maxSlope =
        width < 700 ? Math.min(opts.floorMaxTilt, 0.25) : opts.floorMaxTilt;
      const targetTilt = maxSlope * smoothstep(p);
      tiltAngle = THREE.MathUtils.lerp(tiltAngle, targetTilt, clamp(dt * 8, 0, 1));
      floorContactWorldY = computeFloorWorldY(m);
      floorGroup.position.set(floorPivotX, floorContactWorldY, 0);
      floorGroup.rotation.set(0, 0, -tiltAngle);
      impactShadowMat.opacity = Math.max(0, impactShadowMat.opacity - dt * 2.5);
      setFloorVisualOpacity(1 - clamp((p - 0.86) / 0.14, 0, 1));

      dropVX += (projRestX - dropX) * 18 * dt;
      dropVX *= Math.exp(-dt * 5.2);
      dropX = clamp(dropX + dropVX * dt, -m.halfWorldW + r, m.halfWorldW - r * 0.9);

      dropVY -= opts.fallGravity * 0.85 * dt;
      dropY += dropVY * dt;
      rollAngleZ += dropSpinVel * dt;
      dropSpinVel *= Math.exp(-dt * 2.2);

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

      placeBallAndCapAt(dropX, dropY, rollAngleZ);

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

        // If user already scrolled straight toward Experience, enter smoothly without stalling
        if (getProjectsToExpProgress(m) > 0.03) {
          enterProjectsToExperience(m);
        } else {
          setState(STATE.PROJECTS_SETTLED);
          renderer.render(scene, camera);
          stopLoop();
          return;
        }
      }
    }

    // ── Projects -> Experience Transfer: Retract Showcase + Assemble Rail + Roll On ─
    if (state === STATE.PROJECTS_TO_EXPERIENCE) {
      syncCameraToScroll(m);
      updateFloorGeometryBounds(m);
      expTrackWorldY = computeExpTrackWorldY(m);
      expTrackGroup.position.set(0, expTrackWorldY, 0);
      expTrackGroup.visible = true;
      floorGroup.visible = false;

      handoffElapsed += dt;
      const eEnter = getProjectsToExpProgress(m);
      // Merge scroll-coupled handoff with smooth time completion if user jumped rapidly
      const timedAlpha = clamp(handoffElapsed / 0.42, 0, 1);
      const rawTransfer =
        eEnter >= 0.88 ? Math.max(eEnter, timedAlpha) : eEnter;
      const transferT = smoothstep(clamp((rawTransfer - 0.08) / 0.78, 0, 1));

      trackAssembly = clamp((Math.max(eEnter, timedAlpha * 0.95) - 0.08) / 0.72, 0, 1);
      trackRetract = 0;
      tunnelOpen = 0;
      applyTrackVisuals();

      // Spin assembly drive gears smoothly as track sections extend left -> right
      intakeDriveGear.rotation.z = -trackAssembly * Math.PI * 3.0;
      for (let i = 0; i < TRACK_SEGMENTS; i++) {
        segUnits[i].gear.rotation.z = -segUnits[i].scaleX * Math.PI * 2.2;
      }

      // Guide exact same sphere cleanly from behind retracting showcase down onto left rail entrance
      const intakeX = trackLeftX + r * 0.45;
      const intakeY = expTrackWorldY + r;
      const prevBx = expBallX;
      const bx = THREE.MathUtils.lerp(handoffStartX, intakeX, transferT);
      const by =
        THREE.MathUtils.lerp(handoffStartY, intakeY, transferT) -
        Math.sin(transferT * Math.PI) * 0.35;
      const dbx = bx - prevBx;
      expBallX = bx;
      rollAngleZ -= dbx / r;
      placeBallAndCapAt(bx, by, rollAngleZ, 0);

      projShadowMat.opacity = Math.max(0, 0.44 * (1 - transferT * 2.5));
      if (projShadowMat.opacity <= 0.01) projFloorGroup.visible = false;

      trackShadow.position.set(clamp(bx, trackLeftX, trackRightX), 0.005, 0);
      trackShadowMat.opacity = clamp(transferT * 0.42, 0, 0.42);

      emitExperienceSnapshot(-1, false);

      if (transferT >= 0.995 && trackAssembly >= 0.98) {
        trackAssembly = 1;
        applyTrackVisuals();
        expBallX = intakeX;
        expBallZ = 0;
        expBallVel = 3.2; // crisp entry roll rightwards onto checkpoint 0
        setState(STATE.EXPERIENCE_TIMELINE);
      }
    }

    // ── Experience Timeline: Scroll-Driven Heavy Rolling Across Checkpoints ──────
    if (state === STATE.EXPERIENCE_TIMELINE) {
      syncCameraToScroll(m);
      updateFloorGeometryBounds(m);
      expTrackWorldY = computeExpTrackWorldY(m);
      expTrackGroup.position.set(0, expTrackWorldY, 0);
      expTrackGroup.visible = true;
      projFloorGroup.visible = false;
      floorGroup.visible = false;

      trackAssembly = 1;
      trackRetract = 0;
      tunnelOpen = Math.max(0, tunnelOpen - dt * 4);
      expBallZ = THREE.MathUtils.lerp(expBallZ, 0, clamp(dt * 12, 0, 1));
      applyTrackVisuals();

      const u = getExpScrollProgress(m);
      const count = checkpointBays.length;

      if (u >= 0.86) {
        setState(STATE.EXPERIENCE_EXIT);
      } else if (count > 0) {
        const targetIdx = Math.min(count - 1, Math.floor((u / 0.86) * count));
        const targetBay = checkpointBays[targetIdx];
        const targetX = targetBay.worldX;

        const diff = targetX - expBallX;
        const dist = Math.abs(diff);

        let isMoving = false;
        if (dist > opts.checkpointStopDist || Math.abs(expBallVel) > 0.16) {
          isMoving = true;
          const dir = Math.sign(diff);
          const brakeSpeed = Math.sqrt(2 * opts.trackDeceleration * dist);
          const desiredSpeed = Math.min(opts.trackMaxSpeed, brakeSpeed);
          const targetVel = dir * desiredSpeed;
          const accel =
            Math.abs(targetVel) > Math.abs(expBallVel)
              ? opts.trackAcceleration
              : opts.trackDeceleration;
          const dv = targetVel - expBallVel;
          expBallVel += clamp(dv, -accel * dt, accel * dt);
          if (dist < opts.checkpointStopDist * 2.5) {
            expBallVel *= Math.exp(-opts.trackFriction * dt * 0.5);
          }
          const nextX = expBallX + expBallVel * dt;
          const dx = nextX - expBallX;
          expBallX = nextX;
          rollAngleZ -= dx / r;

          // Coupling track rollers & splice gears directly to rolling ball displacement
          for (const seg of segUnits) {
            seg.gear.rotation.z -= (dx / r) * 0.65;
            seg.roller.rotation.z -= (dx / r) * 1.1;
          }
          intakeDriveGear.rotation.z -= (dx / r) * 0.45;
        } else {
          expBallX = targetX;
          expBallVel = 0;
        }

        placeBallAndCapAt(expBallX, expTrackWorldY + r, rollAngleZ, expBallZ);
        trackShadow.position.set(expBallX, 0.005, 0);
        trackShadowMat.opacity = 0.42;

        // Update each checkpoint's physical plunger, drive gear, riser collar & indicator state
        let activeCpIndex = -1;
        let bayAnimActive = false;
        const approachRange = Math.max(0.55, (trackLen / Math.max(2, count)) * 0.52);

        for (let i = 0; i < count; i++) {
          const bay = checkpointBays[i];
          const cpDist = Math.abs(expBallX - bay.worldX);
          let nextCpState = CP_STATE.INACTIVE;

          if (i === targetIdx) {
            if (cpDist <= opts.checkpointStopDist * 1.35 && Math.abs(expBallVel) <= 0.25) {
              nextCpState = CP_STATE.ACTIVE;
              activeCpIndex = i;
            } else if (cpDist <= approachRange || expBallX < bay.worldX) {
              nextCpState = CP_STATE.APPROACHING;
            }
          } else if (i < targetIdx || expBallX > bay.worldX + opts.checkpointStopDist * 2) {
            nextCpState = CP_STATE.COMPLETED;
          }

          bay.state = nextCpState;

          // Physical plunger & indicator animation targets per state
          let targetDepress = 0;
          let targetRiser = 0;
          if (nextCpState === CP_STATE.ACTIVE) {
            targetDepress = 1;
            targetRiser = 1;
            bay.indMat.color.setHex(0xe8e2d6);
          } else if (nextCpState === CP_STATE.APPROACHING) {
            targetDepress = 0.35;
            targetRiser = 0.25;
            bay.indMat.color.setHex(0x8d8476);
          } else if (nextCpState === CP_STATE.COMPLETED) {
            targetDepress = 0.28;
            targetRiser = 0;
            bay.indMat.color.setHex(0x635d55);
          } else {
            bay.indMat.color.setHex(0x2c2925);
          }

          const dDiff = Math.abs(bay.depress - targetDepress);
          const rDiff = Math.abs(bay.riserExt - targetRiser);
          if (dDiff > 0.003 || rDiff > 0.003) bayAnimActive = true;

          bay.depress = THREE.MathUtils.lerp(bay.depress, targetDepress, clamp(dt * 14, 0, 1));
          bay.riserExt = THREE.MathUtils.lerp(bay.riserExt, targetRiser, clamp(dt * 12, 0, 1));
          bay.plunger.position.y = 0.035 - bay.depress * 0.04;
          bay.riser.scale.y = Math.max(0.01, bay.riserExt);
          bay.riser.position.y = 0.02 + bay.riserExt * 0.21;

          if (nextCpState === CP_STATE.APPROACHING || dDiff > 0.02) {
            bay.gearRot -= dt * 4.5;
            bay.gear.rotation.z = bay.gearRot;
            bayAnimActive = true;
          }
        }

        emitExperienceSnapshot(activeCpIndex, false);

        // Idle optimization: stop continuous rAF loop cleanly while visitor reads active checkpoint
        if (!isMoving && !bayAnimActive && tunnelOpen < 0.01 && Math.abs(expBallZ) < 0.005) {
          renderer.render(scene, camera);
          stopLoop();
          return;
        }
      }
    }

    // ── Experience Section Exit: Panel Retracts, Tunnel Opens, Ball Enters, Track Retracts ─
    if (state === STATE.EXPERIENCE_EXIT) {
      syncCameraToScroll(m);
      updateFloorGeometryBounds(m);
      expTrackWorldY = computeExpTrackWorldY(m);
      expTrackGroup.position.set(0, expTrackWorldY, 0);
      expTrackGroup.visible = true;

      // Release all checkpoint triggers smoothly as panel retracts
      for (const bay of checkpointBays) {
        bay.state = CP_STATE.COMPLETED;
        bay.depress = THREE.MathUtils.lerp(bay.depress, 0, clamp(dt * 14, 0, 1));
        bay.riserExt = THREE.MathUtils.lerp(bay.riserExt, 0, clamp(dt * 14, 0, 1));
        bay.plunger.position.y = 0.035 - bay.depress * 0.04;
        bay.riser.scale.y = Math.max(0.01, bay.riserExt);
        bay.indMat.color.setHex(0x635d55);
      }
      emitExperienceSnapshot(-1, true);

      // Step 1: Circular industrial iris shutter rotates open
      tunnelOpen = clamp(tunnelOpen + dt * 3.8, 0, 1);

      // Step 2: Ball accelerates strongly rightwards into the circular tunnel bore
      const tunnelEntranceX = trackRightX - r * 0.25;
      const tunnelDeepX = trackRightX + r * 2.15;

      expBallVel = clamp(expBallVel + opts.trackAcceleration * 1.15 * dt, 2.5, 13.5);
      const prevX = expBallX;
      expBallX = Math.min(tunnelDeepX, expBallX + expBallVel * dt);
      const dx = expBallX - prevX;
      rollAngleZ -= dx / r;

      // Once ball passes tunnel mouth, guide Z along angled tunnel axis (-0.46 rad) so 3D cylinder sleeve naturally occludes it
      if (expBallX > tunnelEntranceX) {
        const insideDist = expBallX - tunnelEntranceX;
        expBallZ = -insideDist * Math.tan(0.46) * 1.15;
      } else {
        expBallZ = 0;
      }

      for (const seg of segUnits) {
        seg.gear.rotation.z -= (dx / r) * 0.8;
        seg.roller.rotation.z -= (dx / r) * 1.2;
      }

      // Step 3: Track begins retracting segment-by-segment right behind the ball!
      if (expBallX >= tunnelEntranceX + r * 0.5) {
        trackRetract = clamp(trackRetract + dt * 2.1, 0, 1);
      }

      applyTrackVisuals();
      placeBallAndCapAt(expBallX, expTrackWorldY + r, rollAngleZ, expBallZ);
      trackShadow.position.set(clamp(expBallX, trackLeftX, trackRightX), 0.005, expBallZ);
      trackShadowMat.opacity = Math.max(0, 0.42 * (1 - clamp((expBallX - tunnelEntranceX) / 1.5, 0, 1)));

      if (expBallX >= tunnelDeepX - 0.05 && trackRetract >= 0.99) {
        trackRetract = 1;
        applyTrackVisuals();
        if (!expExitFired) {
          expExitFired = true;
          opts.onExperienceExit?.();
        }
        // Automatically flow into Calibration Chamber if user already scrolled toward Technical Expertise
        if (getExpToTechProgress(m) > 0.03) {
          enterCalibrationChamber(m);
        } else {
          setState(STATE.EXPERIENCE_COMPLETE);
          renderer.render(scene, camera);
          stopLoop();
          return;
        }
      }
    }

    // ── Calibration Chamber -> Reactor Central Core Entry ──────────────────────
    if (state === STATE.CALIBRATION_CHAMBER) {
      syncCameraToScroll(m);
      updateFloorGeometryBounds(m);
      reactorWorldY = computeReactorWorldY(m);
      reactorLayout = reactorRig.updateLayout({ m, width, reactorWorldY });
      reactorRig.calibGroup.visible = true;
      reactorRig.reactorGroup.visible = true;

      const dur = reducedMotion ? 0.06 : 0.62;
      calibElapsed += dt;
      const t = clamp(calibElapsed / dur, 0, 1);
      const easedT = smoothstep(t);

      // Iris opens cleanly in final 40% of passage
      calibIrisOpen = clamp((t - 0.58) / 0.35, 0, 1);
      reactorRig.applyCalibrationVisuals(dt, t, calibIrisOpen);

      // Reactor remains idle until ball clears iris into central cradle
      reactorRig.applyReactorVisuals({
        dt,
        platformDrop: 0,
        clampEngage: 0,
        coreSpinSpeed: 0.15,
        connectorExtend: 0,
        selectedIndex: -1,
        activatingTimer: 0,
        completedSet: completedSkills,
        exitRailExtend: 0,
        exitApertureOpen: 0,
      });

      const prevX = reactorBallX;
      reactorBallX = THREE.MathUtils.lerp(
        reactorLayout.calibStartX,
        reactorLayout.reactorCenterX,
        easedT
      );
      rollAngleZ -= (reactorBallX - prevX) / r;
      placeBallAndCapAt(reactorBallX, reactorWorldY, rollAngleZ, 0);
      emitReactorSnapshot("calibrating", false);

      if (t >= 1) {
        reactorBallX = reactorLayout.reactorCenterX;
        reactorActElapsed = 0;
        setState(STATE.REACTOR_ACTIVATE);
      }
    }

    // ── Engineering Reactor Activation Sequence (Weight -> Clamps -> Connectors) ─
    if (state === STATE.REACTOR_ACTIVATE) {
      syncCameraToScroll(m);
      updateFloorGeometryBounds(m);
      reactorWorldY = computeReactorWorldY(m);
      reactorLayout = reactorRig.updateLayout({ m, width, reactorWorldY });
      reactorRig.calibGroup.visible = true;
      reactorRig.reactorGroup.visible = true;

      reactorActElapsed += dt;
      const dur = reducedMotion ? 0.06 : 0.52;
      const actT = clamp(reactorActElapsed / dur, 0, 1);

      // Central cradle lowers subtly under sphere's steel weight, locking clamps close in, core spins up
      platformDrop = smoothstep(clamp(actT / 0.45, 0, 1)) * 0.16;
      clampEngage = smoothstep(clamp((actT - 0.18) / 0.45, 0, 1));
      coreSpinSpeed = smoothstep(clamp((actT - 0.25) / 0.6, 0, 1)) * 0.72;
      connectorExtend = smoothstep(clamp((actT - 0.35) / 0.65, 0, 1));
      calibIrisOpen = Math.max(0, calibIrisOpen - dt * 3.5);

      reactorRig.applyCalibrationVisuals(dt, 1, calibIrisOpen);
      reactorRig.applyReactorVisuals({
        dt,
        platformDrop,
        clampEngage,
        coreSpinSpeed,
        connectorExtend,
        selectedIndex: actT > 0.75 ? selectedSkillIdx : -1,
        activatingTimer: actT > 0.75 ? 0.15 : 0,
        completedSet: completedSkills,
        exitRailExtend: 0,
        exitApertureOpen: 0,
      });

      placeBallAndCapAt(
        reactorLayout.reactorCenterX,
        reactorWorldY - platformDrop,
        rollAngleZ,
        0
      );
      emitReactorSnapshot("activating", false);

      if (actT >= 1) {
        platformDrop = 0.16;
        clampEngage = 1;
        coreSpinSpeed = 0.72;
        connectorExtend = 1;
        reactorRig.calibGroup.visible = false;
        skillActTimer = 0.14;
        emitReactorSnapshot("operational", true);
        setState(STATE.REACTOR_ACTIVE);
      }
    }

    // ── Engineering Reactor Operational Exploration (Interactive User Control) ─
    if (state === STATE.REACTOR_ACTIVE) {
      syncCameraToScroll(m);
      updateFloorGeometryBounds(m);
      reactorWorldY = computeReactorWorldY(m);
      reactorLayout = reactorRig.updateLayout({ m, width, reactorWorldY });
      reactorRig.calibGroup.visible = false;
      reactorRig.reactorGroup.visible = true;

      if (getTechScrollProgress(m) >= 0.84) {
        setState(STATE.REACTOR_EXIT);
      } else {
        if (skillActTimer > 0) skillActTimer = Math.max(0, skillActTimer - dt);

        reactorRig.applyReactorVisuals({
          dt,
          platformDrop,
          clampEngage,
          coreSpinSpeed: reducedMotion ? 0 : coreSpinSpeed,
          connectorExtend,
          selectedIndex: selectedSkillIdx,
          activatingTimer: skillActTimer,
          completedSet: completedSkills,
          exitRailExtend: 0,
          exitApertureOpen: 0,
        });

        // Subtle mechanical ball orientation toward currently active reactor module inside core cradle
        const mod = reactorRig.modules[selectedSkillIdx];
        const targetZRot = mod ? Math.cos(mod.theta) * -0.22 : 0;
        rollAngleZ = THREE.MathUtils.lerp(rollAngleZ, targetZRot, clamp(dt * 6, 0, 1));
        placeBallAndCapAt(
          reactorLayout.reactorCenterX,
          reactorWorldY - platformDrop,
          rollAngleZ,
          0
        );
        emitReactorSnapshot("operational", true);
      }
    }

    // ── Reactor Shutdown & Right-Side Exit Aperture ─────────────────────────────
    if (state === STATE.REACTOR_EXIT) {
      syncCameraToScroll(m);
      updateFloorGeometryBounds(m);
      reactorWorldY = computeReactorWorldY(m);
      reactorLayout = reactorRig.updateLayout({ m, width, reactorWorldY });
      reactorRig.reactorGroup.visible = true;

      emitReactorSnapshot("exiting", false);

      // 1. Retract radial arms, slow core turbine, release clamps, lift platform to rail height
      connectorExtend = Math.max(0, connectorExtend - dt * 2.8);
      clampEngage = Math.max(0, clampEngage - dt * 3.8);
      coreSpinSpeed = Math.max(0, coreSpinSpeed - dt * 1.4);
      platformDrop = Math.max(0, platformDrop - dt * 0.65);

      // 2. Extend discharge rail & open circular exit aperture on right side
      exitRailExtend = clamp(exitRailExtend + dt * 3.4, 0, 1);
      exitApertureOpen = clamp(exitApertureOpen + dt * 3.2, 0, 1);

      reactorRig.applyReactorVisuals({
        dt,
        platformDrop,
        clampEngage,
        coreSpinSpeed,
        connectorExtend,
        selectedIndex: -1,
        activatingTimer: 0,
        completedSet: completedSkills,
        exitRailExtend,
        exitApertureOpen,
      });

      // 3. Once clamps clear and aperture opens, accelerate original ball right into tunnel bore
      if (clampEngage < 0.3 && exitRailExtend > 0.55) {
        reactorBallVel = clamp(
          reactorBallVel + opts.trackAcceleration * 1.1 * dt,
          2.4,
          13.0
        );
        const prevX = reactorBallX;
        reactorBallX = Math.min(reactorLayout.exitDeepX, reactorBallX + reactorBallVel * dt);
        rollAngleZ -= (reactorBallX - prevX) / r;

        if (reactorBallX > reactorLayout.exitMouthX - r * 0.2) {
          const inside = reactorBallX - (reactorLayout.exitMouthX - r * 0.2);
          reactorBallZ = -inside * Math.tan(0.44) * 1.15;
        }
      }

      placeBallAndCapAt(
        reactorBallX,
        reactorWorldY - platformDrop,
        rollAngleZ,
        reactorBallZ
      );

      // Close aperture & finish reactor shutdown once ball enters tunnel
      if (reactorBallX >= reactorLayout.exitDeepX - 0.08 && connectorExtend <= 0.01) {
        exitApertureOpen = Math.max(0, exitApertureOpen - dt * 4.5);
        reactorRig.applyReactorVisuals({
          dt,
          platformDrop: 0,
          clampEngage: 0,
          coreSpinSpeed: 0,
          connectorExtend: 0,
          selectedIndex: -1,
          activatingTimer: 0,
          completedSet: completedSkills,
          exitRailExtend: 0,
          exitApertureOpen,
        });

        if (exitApertureOpen <= 0.05) {
          if (!reactorExitFired) {
            reactorExitFired = true;
            opts.onReactorExit?.();
          }
          emitReactorSnapshot("complete", false);
          setState(STATE.REACTOR_COMPLETE);
          renderer.render(scene, camera);
          stopLoop();
          return;
        }
      }
    }

    // ── Hall of Recognition: Entry Corridor & Vault Door ──────────────────────
    if (state === STATE.HALL_ENTRY) {
      hallWorldY = computeHallWorldY(m);
      hallLayout = hallRig.updateLayout({
        m,
        width,
        hallWorldY,
        activeZone: hallZone,
        activeIndex: hallExhibitIdx,
      });
      hallRig.corridorGroup.visible = true;
      hallRig.hallGroup.visible = true;

      const entrySpeed = reducedMotion ? 1.8 : 0.48;
      hallEntryProgress = clamp(hallEntryProgress + dt * entrySpeed, 0, 1);

      const boltRetract = clamp((hallEntryProgress - 0.16) / 0.32, 0, 1);
      const doorOpen = clamp((hallEntryProgress - 0.34) / 0.34, 0, 1);
      const targetExhibitX = hallRig.getTargetExhibitX(hallZone, hallExhibitIdx);

      // Move ball smoothly through corridor -> vault threshold -> active exhibit
      let desiredX = hallLayout.corridorStartX;
      if (hallEntryProgress < 0.42) {
        const u = hallEntryProgress / 0.42;
        desiredX =
          hallLayout.corridorStartX +
          (hallLayout.entryDoorX - r * 1.15 - hallLayout.corridorStartX) * u;
      } else {
        const u = clamp((hallEntryProgress - 0.42) / 0.58, 0, 1);
        const ease = 1 - Math.pow(1 - u, 3);
        const startX = hallLayout.entryDoorX - r * 1.15;
        desiredX = startX + (targetExhibitX - startX) * ease;
      }

      const prevX = hallBallX;
      hallBallX = desiredX;
      rollAngleZ -= (hallBallX - prevX) / r;

      // Subtle cinematic camera reveal
      if (!reducedMotion) {
        const targetCamX = clamp((hallBallX - hallLayout.hallCenterX) * 0.14, -0.7, 0.7);
        const targetCamZ = hallEntryProgress < 0.65 ? -0.55 : -0.25;
        camOffsetX += (targetCamX - camOffsetX) * Math.min(1, dt * 4);
        camOffsetZ += (targetCamZ - camOffsetZ) * Math.min(1, dt * 4);
      } else {
        camOffsetX = 0;
        camOffsetZ = 0;
      }
      syncCameraToScroll(m);

      hallRig.applyVisuals({
        dt,
        reducedMotion,
        entryRingSpin: hallEntryProgress * 4.5,
        entryBoltRetract: boltRetract,
        entryDoorOpen: doorOpen,
        exitBoltRetract: 0,
        exitDoorOpen: 0,
        activeZone: hallZone,
        activeIndex: hallExhibitIdx,
        exhibitsActive: hallEntryProgress > 0.78,
        dimFactor: 1,
      });

      placeBallAndCapAt(hallBallX, hallWorldY, rollAngleZ, 0);
      emitHallSnapshot("entering", false);

      if (hallEntryProgress >= 1) {
        emitHallSnapshot("active", true);
        setState(STATE.HALL_ACTIVE);
      }
    }

    // ── Hall of Recognition: Interactive Exhibition Chamber ──────────────────
    if (state === STATE.HALL_ACTIVE) {
      hallWorldY = computeHallWorldY(m);
      hallLayout = hallRig.updateLayout({
        m,
        width,
        hallWorldY,
        activeZone: hallZone,
        activeIndex: hallExhibitIdx,
      });
      hallRig.corridorGroup.visible = hallEntryProgress < 1;
      hallRig.hallGroup.visible = true;

      const targetX = hallRig.getTargetExhibitX(hallZone, hallExhibitIdx);
      const dx = targetX - hallBallX;
      const moveAlpha = reducedMotion ? 1 : Math.min(1, dt * 5.8);
      const prevX = hallBallX;
      hallBallX += dx * moveAlpha;
      if (Math.abs(dx) < 0.008) hallBallX = targetX;
      rollAngleZ -= (hallBallX - prevX) / r;

      if (!reducedMotion) {
        const targetCamX = clamp((hallBallX - hallLayout.hallCenterX) * 0.18, -0.75, 0.75);
        const targetCamZ = -0.3;
        camOffsetX += (targetCamX - camOffsetX) * Math.min(1, dt * 4.2);
        camOffsetZ += (targetCamZ - camOffsetZ) * Math.min(1, dt * 4.2);
      } else {
        camOffsetX = 0;
        camOffsetZ = 0;
      }
      syncCameraToScroll(m);

      hallRig.applyVisuals({
        dt,
        reducedMotion,
        entryRingSpin: 4.5,
        entryBoltRetract: 1,
        entryDoorOpen: 1,
        exitBoltRetract: 0,
        exitDoorOpen: 0,
        activeZone: hallZone,
        activeIndex: hallExhibitIdx,
        exhibitsActive: true,
        dimFactor: 1,
      });

      placeBallAndCapAt(hallBallX, hallWorldY, rollAngleZ, 0);
      emitHallSnapshot("active", true);
    }

    // ── Hall of Recognition: Exit Vault & Corridor Transition ─────────────────
    if (state === STATE.HALL_EXIT) {
      hallWorldY = computeHallWorldY(m);
      hallLayout = hallRig.updateLayout({
        m,
        width,
        hallWorldY,
        activeZone: hallZone,
        activeIndex: hallExhibitIdx,
      });
      hallRig.corridorGroup.visible = false;
      hallRig.hallGroup.visible = true;

      emitHallSnapshot("exiting", false);

      const exitSpeed = reducedMotion ? 1.8 : 0.45;
      hallExitProgress = clamp(hallExitProgress + dt * exitSpeed, 0, 1);

      const dimFactor = clamp(1 - hallExitProgress * 1.4, 0, 1);
      const exitBoltRetract = clamp((hallExitProgress - 0.12) / 0.25, 0, 1);
      let exitDoorOpen = clamp((hallExitProgress - 0.28) / 0.28, 0, 1);
      if (hallExitProgress > 0.82) {
        exitDoorOpen = clamp(1 - (hallExitProgress - 0.82) / 0.18, 0, 1);
      }

      if (hallExitProgress > 0.32) {
        const travelU = clamp((hallExitProgress - 0.32) / 0.56, 0, 1);
        const startX = hallRig.getTargetExhibitX(hallZone, hallExhibitIdx);
        const targetX = startX + (hallLayout.exitDeepX - startX) * travelU;
        const prevX = hallBallX;
        hallBallX = targetX;
        rollAngleZ -= (hallBallX - prevX) / r;
        if (hallBallX > hallLayout.exitDoorX) {
          hallBallZ = -((hallBallX - hallLayout.exitDoorX) * 0.22);
        }
      }

      if (!reducedMotion) {
        camOffsetX += (0 - camOffsetX) * Math.min(1, dt * 4);
        camOffsetZ += (0 - camOffsetZ) * Math.min(1, dt * 4);
      } else {
        camOffsetX = 0;
        camOffsetZ = 0;
      }
      syncCameraToScroll(m);

      hallRig.applyVisuals({
        dt,
        reducedMotion,
        entryRingSpin: 4.5,
        entryBoltRetract: 1,
        entryDoorOpen: 0,
        exitBoltRetract,
        exitDoorOpen,
        activeZone: hallZone,
        activeIndex: hallExhibitIdx,
        exhibitsActive: false,
        dimFactor,
      });

      placeBallAndCapAt(hallBallX, hallWorldY, rollAngleZ, hallBallZ);

      if (hallExitProgress >= 1) {
        if (!hallExitFired) {
          hallExitFired = true;
          opts.onHallExit?.();
        }
        emitHallSnapshot("complete", false);
        setState(STATE.HALL_COMPLETE);
        renderer.render(scene, camera);
        stopLoop();
        return;
      }
    }

    // ── Mechanical Contact Communication Terminal ────────────────────────────
    if (state === STATE.CONTACT_ACTIVE) {
      syncCameraToScroll(m);
      updateContactLayout(m);
      contactGroup.visible = true;

      const dx = contactWorldX - contactBallX;
      const moveAlpha = reducedMotion ? 1 : Math.min(1, dt * 4.8);
      const prevX = contactBallX;
      contactBallX += dx * moveAlpha;
      if (Math.abs(dx) < 0.008) contactBallX = contactWorldX;
      rollAngleZ -= (contactBallX - prevX) / r;

      if (!reducedMotion) {
        contactOrbitalOuter.rotation.z += dt * 0.42;
        contactOrbitalOuter.rotation.x = Math.sin(now * 0.0011) * 0.28;
        contactOrbitalInner.rotation.z -= dt * 0.58;
        contactOrbitalInner.rotation.y = Math.cos(now * 0.0014) * 0.32;
      }

      placeBallAndCapAt(contactBallX, contactWorldY, rollAngleZ, 0);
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
    goToExperience(index) {
      const count = checkpointBays.length;
      if (count <= 0) return;
      const targetIdx = clamp(index | 0, 0, count - 1);
      const expDocTop = getExpDocTop();
      const span = getExpScrollSpan();
      const bandFrac = ((targetIdx + 0.45) * 0.86) / count;
      const targetScrollY = expDocTop + bandFrac * span;
      window.scrollTo({
        top: targetScrollY,
        behavior: reducedMotion ? "auto" : "smooth",
      });
      ensureLoopRunning();
    },
    selectSkillCategory(index) {
      const count = reactorRig.modules.length;
      if (count <= 0) return;
      const targetIdx = clamp(index | 0, 0, count - 1);
      if (targetIdx === selectedSkillIdx) return;

      if (selectedSkillIdx >= 0 && selectedSkillIdx < count) {
        completedSkills.add(selectedSkillIdx);
      }
      selectedSkillIdx = targetIdx;
      skillActTimer = reducedMotion ? 0 : 0.16;
      emitReactorSnapshot(
        state === STATE.REACTOR_ACTIVE ? "operational" : "activating",
        state === STATE.REACTOR_ACTIVE
      );
      ensureLoopRunning();
    },
    selectHallZone(zone) {
      const nextZone = zone === "achievements" ? "achievements" : "certifications";
      if (hallZone === nextZone) return;
      hallZone = nextZone;
      hallExhibitIdx = 0;
      hallLayout = hallRig.updateLayout({
        m: getWorldMetrics(),
        width,
        hallWorldY,
        activeZone: hallZone,
        activeIndex: hallExhibitIdx,
      });
      emitHallSnapshot(
        state === STATE.HALL_ACTIVE ? "active" : "entering",
        state === STATE.HALL_ACTIVE
      );
      ensureLoopRunning();
    },
    selectHallExhibit(index) {
      const maxCount =
        hallZone === "achievements"
          ? Math.max(0, opts.achievementsCount | 0)
          : Math.max(0, opts.certificationsCount | 0);
      if (maxCount <= 0) {
        hallExhibitIdx = 0;
      } else {
        hallExhibitIdx = clamp(index | 0, 0, maxCount - 1);
      }
      hallLayout = hallRig.updateLayout({
        m: getWorldMetrics(),
        width,
        hallWorldY,
        activeZone: hallZone,
        activeIndex: hallExhibitIdx,
      });
      emitHallSnapshot(
        state === STATE.HALL_ACTIVE ? "active" : "entering",
        state === STATE.HALL_ACTIVE
      );
      ensureLoopRunning();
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
      if (
        next.experiencesCount !== undefined &&
        Math.max(1, next.experiencesCount | 0) !== checkpointBays.length
      ) {
        rebuildCheckpoints(next.experiencesCount);
        updateFloorGeometryBounds(getWorldMetrics());
      }
      if (
        next.skillsCount !== undefined &&
        Math.max(1, next.skillsCount | 0) !== reactorRig.modules.length
      ) {
        reactorRig.rebuildModules(next.skillsCount);
        selectedSkillIdx = clamp(selectedSkillIdx, 0, Math.max(0, reactorRig.modules.length - 1));
        completedSkills.clear();
        reactorLayout = reactorRig.updateLayout({
          m: getWorldMetrics(),
          width,
          reactorWorldY,
        });
      }
      if (
        next.certificationsCount !== undefined ||
        next.achievementsCount !== undefined
      ) {
        hallRig.rebuildExhibits({
          certificationsCount: opts.certificationsCount,
          achievementsCount: opts.achievementsCount,
        });
        const maxCount =
          hallZone === "achievements"
            ? Math.max(0, opts.achievementsCount | 0)
            : Math.max(0, opts.certificationsCount | 0);
        hallExhibitIdx = maxCount > 0 ? clamp(hallExhibitIdx, 0, maxCount - 1) : 0;
        hallLayout = hallRig.updateLayout({
          m: getWorldMetrics(),
          width,
          hallWorldY,
          activeZone: hallZone,
          activeIndex: hallExhibitIdx,
        });
      }
      if (
        state === STATE.SETTLED ||
        state === STATE.PROJECTS_SETTLED ||
        state === STATE.EXPERIENCE_COMPLETE ||
        state === STATE.REACTOR_COMPLETE ||
        state === STATE.HALL_COMPLETE
      ) {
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

      clearDynamicCheckpoints();
      reactorRig.dispose();
      hallRig.dispose();
      environmentTarget.dispose();
      scene.remove(contactGroup);
      contactPedestal.geometry.dispose();
      contactCollar.geometry.dispose();
      contactOrbitalOuter.geometry.dispose();
      contactOrbitalInner.geometry.dispose();
      contactSpotCone.geometry.dispose();
      contactBaseMat.dispose();
      contactTrimMat.dispose();
      contactSpotMat.dispose();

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

      // Dispose Experience mechanical track & tunnel geometries/materials
      steelRailMat.dispose();
      steelDarkMat.dispose();
      steelTrimMat.dispose();
      gearMat.dispose();
      segRailGeo.dispose();
      segBeamGeo.dispose();
      segHairGeo.dispose();
      jointBracketGeo.dispose();
      jointRollerGeo.dispose();
      sharedGearGeo.dispose();
      largeGearGeo.dispose();
      trackShadowGeo.dispose();
      trackShadowMat.dispose();
      cpHousingGeo.dispose();
      cpPlungerGeo.dispose();
      cpRiserGeo.dispose();
      cpIndGeo.dispose();
      tunnelFlangeGeo.dispose();
      tunnelSleeveGeo.dispose();
      tunnelVoidGeo.dispose();
      tunnelVoidMat.dispose();
      tunnelBackGeo.dispose();
      tunnelBackMat.dispose();
      irisBladeGeo.dispose();

      renderer.dispose();
      scene.clear();
    },
  };
}
