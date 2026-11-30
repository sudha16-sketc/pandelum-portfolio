/**
 * Impact Transition Engine
 *
 * State machine: IDLE → FALLING → IMPACT → SETTLED
 *
 * Receives:
 *   - root:    the about-section DOM element (contains canvas[data-impact-canvas])
 *   - capture: { screenX: number, radiusPx: number }  — from hero engine at roof collision
 *
 * The ball falls vertically from the top of the about-section canvas,
 * horizontally positioned at the same screenX where it left the viewport top.
 */

import * as THREE from "three";

// ─── constants ────────────────────────────────────────────────────────────────
const GRAVITY_WORLD   = 28;      // world units / s²  — heavy iron weight feel
const BALL_RADIUS     = 0.88;    // world units  (must match engine.js)
const RESTITUTION     = 0.18;    // coefficient — tiny restrained bounce
const SETTLE_VY_THRESHOLD = 0.04;
const PARTICLE_COUNT  = 72;
const DEBRIS_COUNT    = 18;
const SHAKE_DURATION  = 0.42;    // seconds
const SHAKE_AMPLITUDE = 6;       // CSS pixels

// State machine
const STATE = { IDLE: 0, FALLING: 1, IMPACT: 2, SETTLED: 3 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ─── main factory ─────────────────────────────────────────────────────────────
export function createImpact(root) {
  const canvas = root.querySelector("canvas[data-impact-canvas]");
  if (!canvas) throw new Error("Impact canvas not found.");

  // ── renderer / scene / camera ──────────────────────────────────────────────
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();

  // Orthographic camera whose "world" units map 1:1 to CSS pixels.
  // We rebuild it on resize.
  let w = 1, h = 1;
  const camera = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.1, 100);
  camera.position.z = 10;

  // Lighting — match hero
  scene.add(new THREE.HemisphereLight(0xffffff, 0x222211, 2.2));
  const keyLight = new THREE.DirectionalLight(0xffffff, 3.0);
  keyLight.position.set(-2, 4, 6);
  scene.add(keyLight);
  const rimLight = new THREE.PointLight(0xffffff, 60, 50);
  rimLight.position.set(3, 2, 4);
  scene.add(rimLight);

  // ── ball ───────────────────────────────────────────────────────────────────
  // Ball world-unit radius derived from screen-space radius given at capture time.
  // We defer this calculation to startFall(); use a placeholder for now.
  let ballWR = 36; // world units == CSS pixels (ortho camera)
  const ballGeom = new THREE.SphereGeometry(1, 64, 64); // radius 1; scaled by ballWR
  const ballMat  = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#e8e2d6"),
    metalness: 0.65,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const ball = new THREE.Mesh(ballGeom, ballMat);
  ball.visible = false;
  scene.add(ball);

  // Cap (collar at top of ball — world-space, same as hero)
  const capGeom = new THREE.CylinderGeometry(0.12, 0.18, 0.22, 24);
  const capMat  = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.9, roughness: 0.08, clearcoat: 1 });
  const capMesh = new THREE.Mesh(capGeom, capMat);
  capMesh.visible = false;
  scene.add(capMesh);

  // ── shadow ─────────────────────────────────────────────────────────────────
  const shadowGeom = new THREE.CircleGeometry(1, 32);
  const shadowMat  = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0 });
  const shadowMesh = new THREE.Mesh(shadowGeom, shadowMat);
  shadowMesh.position.z = -0.1;
  scene.add(shadowMesh);

  // ── particles ──────────────────────────────────────────────────────────────
  // Reuse a single InstancedMesh for all dust/debris particles.
  const pGeom = new THREE.SphereGeometry(1, 6, 6); // scaled per instance
  const pMat  = new THREE.MeshBasicMaterial({ color: 0xb0a898, transparent: true });
  const particles = new THREE.InstancedMesh(pGeom, pMat, PARTICLE_COUNT + DEBRIS_COUNT);
  particles.visible = false;
  scene.add(particles);

  // Per-particle state arrays (pre-allocated, no GC pressure)
  const pX   = new Float32Array(PARTICLE_COUNT + DEBRIS_COUNT);
  const pY   = new Float32Array(PARTICLE_COUNT + DEBRIS_COUNT);
  const pVX  = new Float32Array(PARTICLE_COUNT + DEBRIS_COUNT);
  const pVY  = new Float32Array(PARTICLE_COUNT + DEBRIS_COUNT);
  const pR   = new Float32Array(PARTICLE_COUNT + DEBRIS_COUNT);  // radius
  const pAge = new Float32Array(PARTICLE_COUNT + DEBRIS_COUNT);
  const pLife= new Float32Array(PARTICLE_COUNT + DEBRIS_COUNT);  // total lifetime s
  const dummy = new THREE.Object3D();
  const pColor = new THREE.Color();

  // ── cracks ─────────────────────────────────────────────────────────────────
  // Rendered as a single LineSegments geometry (all crack segments in one draw call).
  const MAX_CRACK_VERTS = 1200; // generous upper bound
  const crackPositions = new Float32Array(MAX_CRACK_VERTS * 3);
  const crackGeom = new THREE.BufferGeometry();
  crackGeom.setAttribute("position", new THREE.BufferAttribute(crackPositions, 3));
  const crackMat = new THREE.LineBasicMaterial({ color: 0x3a3530, transparent: true, opacity: 0 });
  const crackLines = new THREE.LineSegments(crackGeom, crackMat);
  crackGeom.setDrawRange(0, 0);
  scene.add(crackLines);

  // ── state ──────────────────────────────────────────────────────────────────
  let state       = STATE.IDLE;
  let raf         = 0;
  let lastTime    = 0;
  let disposed    = false;
  let reducedMotion = typeof window !== "undefined"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;

  // Falling physics
  let ballX = 0, ballY = 0, ballVY = 0;
  let floorY = 0; // y where bottom of ball rests (world units, +y = up)
  // Impact
  let shakeTime  = 0;
  let impactDone = false;
  let bounces    = 0;

  // ── resize ─────────────────────────────────────────────────────────────────
  const resize = () => {
    const rect = root.getBoundingClientRect();
    w = Math.max(1, rect.width);
    h = Math.max(1, rect.height);
    renderer.setSize(w, h, false);
    camera.left   = -w / 2;
    camera.right  =  w / 2;
    camera.top    =  h / 2;
    camera.bottom = -h / 2;
    camera.updateProjectionMatrix();

    // Floor is at the bottom of the canvas (world y = -h/2 + ballWR)
    floorY = -h / 2 + ballWR;
  };

  // ── seed particles ─────────────────────────────────────────────────────────
  const rng = (a, b) => a + Math.random() * (b - a);

  const seedParticles = (impactX, impactY) => {
    // Dust: spread outward and slightly upward
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const angle = rng(-Math.PI, Math.PI);
      const speed = rng(30, 220);
      pX[i]   = impactX + rng(-ballWR * 0.3, ballWR * 0.3);
      pY[i]   = impactY;
      pVX[i]  = Math.cos(angle) * speed;
      pVY[i]  = Math.abs(Math.sin(angle)) * speed * rng(0.4, 1.1) + rng(10, 60);
      pR[i]   = rng(1.5, 8);
      pAge[i] = 0;
      pLife[i]= rng(0.55, 1.4);
    }
    // Debris: heavier, faster, shorter life
    for (let i = PARTICLE_COUNT; i < PARTICLE_COUNT + DEBRIS_COUNT; i++) {
      const angle = rng(-Math.PI * 0.9, Math.PI * 0.9);
      const speed = rng(80, 320);
      pX[i]   = impactX + rng(-ballWR * 0.2, ballWR * 0.2);
      pY[i]   = impactY + rng(0, ballWR * 0.1);
      pVX[i]  = Math.cos(angle) * speed;
      pVY[i]  = Math.abs(Math.sin(angle)) * speed * rng(0.3, 0.8);
      pR[i]   = rng(2, 5.5);
      pAge[i] = 0;
      pLife[i]= rng(0.3, 0.75);
    }
    particles.visible = true;
  };

  // ── seed cracks ────────────────────────────────────────────────────────────
  const seedCracks = (cx, cy) => {
    let vIdx = 0;
    const NUM_PRIMARY = 7 + Math.floor(Math.random() * 4);

    const addSegment = (x1, y1, x2, y2) => {
      if (vIdx + 6 > MAX_CRACK_VERTS * 3) return;
      crackPositions[vIdx++] = x1;
      crackPositions[vIdx++] = y1;
      crackPositions[vIdx++] = 0.5;
      crackPositions[vIdx++] = x2;
      crackPositions[vIdx++] = y2;
      crackPositions[vIdx++] = 0.5;
    };

    const growCrack = (startX, startY, dir, length, depth) => {
      if (depth <= 0 || length < 4) return;
      const wobble = (Math.random() - 0.5) * 0.55;
      const actualDir = dir + wobble;
      const ex = startX + Math.cos(actualDir) * length;
      const ey = startY + Math.sin(actualDir) * length;
      addSegment(startX, startY, ex, ey);
      // Branches
      const branches = depth > 1 ? (Math.random() < 0.6 ? 2 : 1) : (Math.random() < 0.3 ? 1 : 0);
      for (let b = 0; b < branches; b++) {
        const branchAngle = actualDir + (Math.random() - 0.5) * 1.4;
        const branchLen   = length * rng(0.35, 0.65);
        growCrack(ex, ey, branchAngle, branchLen, depth - 1);
      }
    };

    for (let i = 0; i < NUM_PRIMARY; i++) {
      const baseAngle = (i / NUM_PRIMARY) * Math.PI * 2 + rng(-0.3, 0.3);
      // Cracks spread mostly outward and downward from impact floor
      const skewedAngle = baseAngle; // any direction
      const primaryLen  = rng(ballWR * 1.4, ballWR * 3.5);
      growCrack(cx, cy, skewedAngle, primaryLen, 3);
    }

    crackGeom.attributes.position.needsUpdate = true;
    crackGeom.setDrawRange(0, vIdx / 3);
  };

  // ── screen shake ───────────────────────────────────────────────────────────
  const applyShake = (t) => {
    if (reducedMotion || t <= 0) {
      root.style.transform = "";
      return;
    }
    const decay = Math.exp(-t / SHAKE_DURATION * 5.5);
    const freq  = 28;
    const dx    = Math.sin(t * freq * 1.3) * SHAKE_AMPLITUDE * decay;
    const dy    = Math.cos(t * freq)       * SHAKE_AMPLITUDE * decay * 0.6;
    root.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`;
  };

  // ── tick ───────────────────────────────────────────────────────────────────
  const tick = (now) => {
    if (disposed) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max(0.001, (now - (lastTime || now)) / 1000));
    lastTime = now;

    if (state === STATE.IDLE) {
      renderer.render(scene, camera);
      return;
    }

    if (state === STATE.FALLING) {
      ballVY -= GRAVITY_WORLD * dt;
      ballY  += ballVY * dt;

      // Cast shadow grows as ball approaches floor
      const distToFloor = ballY - floorY;
      const t = clamp(1 - distToFloor / (h * 0.6), 0, 1);
      shadowMat.opacity = t * 0.18;
      shadowMesh.position.set(ballX, floorY + 2, -0.1);
      shadowMesh.scale.set(ballWR * (1 + t * 0.5), ballWR * 0.22 * (1 + t), 1);

      // Ball position
      ball.position.set(ballX, ballY, 0);
      capMesh.position.set(ballX, ballY + ballWR, 0);
      ball.rotation.z += dt * (ballVY * 0.012); // slight spin during fall

      // Floor collision
      if (ballY <= floorY && state === STATE.FALLING) {
        ballY  = floorY;
        ball.position.y = floorY;

        // Primary impact effects fire once
        if (bounces === 0) {
          state     = STATE.IMPACT;
          shakeTime = reducedMotion ? 0 : SHAKE_DURATION;
          seedParticles(ballX, floorY);
          seedCracks   (ballX, floorY);
          crackMat.opacity = 1;
        }

        // One restrained micro-bounce; keep state as IMPACT so shake plays
        const vy = Math.abs(ballVY);
        if (vy * RESTITUTION > SETTLE_VY_THRESHOLD && bounces < 1) {
          ballVY = vy * RESTITUTION;
          bounces++;
          // Don't revert to FALLING — let IMPACT handler continue ticking
          // but re-enable gravity integration for the bounce arc
        } else {
          ballVY = 0;
        }
      }

      // Allow the micro-bounce arc to continue even during IMPACT state
      if (bounces > 0 && ballVY > 0 && state === STATE.IMPACT) {
        ballVY -= GRAVITY_WORLD * dt;
        ballY  = Math.max(floorY, ballY + ballVY * dt);
        ball.position.set(ballX, ballY, 0);
        capMesh.position.set(ballX, ballY + ballWR, 0);
      }
    }

    if (state === STATE.IMPACT) {
      ball.position.set(ballX, ballY, 0);

      // Screen shake
      if (shakeTime > 0) {
        shakeTime -= dt;
        applyShake(SHAKE_DURATION - shakeTime);
        if (shakeTime <= 0) {
          root.style.transform = "";
        }
      }

      // Once shake ends, settle
      if (shakeTime <= 0 && !impactDone) {
        impactDone = true;
        state = STATE.SETTLED;
      }
    }

    if (state === STATE.SETTLED) {
      ball.position.set(ballX, floorY, 0);
      capMesh.position.set(ballX, floorY + ballWR, 0);
      shadowMat.opacity = 0.18;
    }

    // ── update particles ───────────────────────────────────────────────────
    const pGrav = 180; // px/s² downward drag
    for (let i = 0; i < PARTICLE_COUNT + DEBRIS_COUNT; i++) {
      if (pAge[i] >= pLife[i]) {
        // Hide expired particle
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        particles.setMatrixAt(i, dummy.matrix);
        continue;
      }
      if (pAge[i] > 0 || state === STATE.IMPACT || state === STATE.SETTLED) {
        pAge[i] += dt;
      }
      pVY[i] -= pGrav * dt;
      pX[i]  += pVX[i] * dt;
      pY[i]  += pVY[i] * dt;

      const frac = clamp(pAge[i] / pLife[i], 0, 1);
      const alpha = 1 - frac * frac;
      // World coords are CSS pixels (ortho camera)
      dummy.position.set(pX[i], pY[i], 1);
      const r = pR[i] * (1 + frac * 0.5);
      dummy.scale.setScalar(r);
      dummy.updateMatrix();
      particles.setMatrixAt(i, dummy.matrix);
      // Colour: shift from warm light grey to transparent
      pColor.setRGB(0.72 + frac * 0.08, 0.68 + frac * 0.06, 0.6 + frac * 0.05);
      particles.setColorAt(i, pColor);
    }
    particles.instanceMatrix.needsUpdate = true;
    if (particles.instanceColor) particles.instanceColor.needsUpdate = true;

    renderer.render(scene, camera);
  };

  // ── resize observer ────────────────────────────────────────────────────────
  const observer = new ResizeObserver(resize);
  observer.observe(root);
  resize();
  raf = requestAnimationFrame(tick);

  // ── public API ─────────────────────────────────────────────────────────────
  return {
    /**
     * Called by the Hero/Site scroll handler when the ball breaches the viewport top.
     *
     * @param screenX     - CSS pixel X of ball centre at the moment of breach
     * @param radiusPx    - CSS pixel radius of the ball at breach
     */
    startFall(screenX, radiusPx) {
      if (state !== STATE.IDLE) return;

      // Convert CSS screenX → world X (ortho camera: 0,0 = canvas centre)
      const rect = canvas.getBoundingClientRect();
      ballWR = Math.max(10, radiusPx);  // world units = CSS px for ortho
      ballX  = screenX - rect.left - w / 2;
      ballY          = h / 2;         // top of canvas (world top = +h/2)
      ballVY         = 0;
      bounces        = 0;
      impactDone     = false;
      shakeTime      = 0;
      crackMat.opacity = 0;
      crackGeom.setDrawRange(0, 0);
      particles.visible = false;

      // Size ball sphere by radius in world units
      ball.scale.setScalar(ballWR);
      capMesh.scale.setScalar(ballWR);
      capMesh.position.set(ballX, ballY + ballWR, 0);

      // Floor: bottom of canvas + one ball radius so ball rests on floor edge
      floorY = -h / 2 + ballWR;

      ball.visible   = true;
      capMesh.visible = true;
      state          = STATE.FALLING;
    },

    /** Reset for replay (e.g. user scrolls back up) */
    reset() {
      state        = STATE.IDLE;
      ball.visible = false;
      capMesh.visible = false;
      particles.visible = false;
      crackGeom.setDrawRange(0, 0);
      crackMat.opacity = 0;
      shadowMat.opacity = 0;
      root.style.transform = "";
      impactDone = false;
      bounces    = 0;
      shakeTime  = 0;
    },

    get settled() { return state === STATE.SETTLED; },

    destroy() {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      root.style.transform = "";

      ballGeom.dispose();   ballMat.dispose();
      capGeom.dispose();    capMat.dispose();
      shadowGeom.dispose(); shadowMat.dispose();
      pGeom.dispose();      pMat.dispose();
      crackGeom.dispose();  crackMat.dispose();
      renderer.dispose();
      scene.clear();
    },
  };
}
