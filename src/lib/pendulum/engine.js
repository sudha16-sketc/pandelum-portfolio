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
const hex = (value, fallback) => {
  try {
    return new THREE.Color(value || fallback);
  } catch {
    return new THREE.Color(fallback);
  }
};

export function createPendulum(root, options = {}) {
  const opts = {
    ...DEFAULTS,
    ...options,
    colors: { ...DEFAULTS.colors, ...(options.colors || {}) },
  };
  opts.questions = norm(opts.questions);
  if (!opts.questions.length) opts.questions = norm(DEFAULTS.questions);

  const canvas = root.querySelector("canvas[data-pendulum-canvas]");
  const cordNode = root.querySelector("[data-pendulum-cord]");
  const questionNode = root.querySelector("[data-pendulum-question]");
  const answerNode = root.querySelector("[data-pendulum-answer]");
  const hitNode = root.querySelector("[data-pendulum-hit]");
  if (!canvas || !cordNode)
    throw new Error("Pendulum markup is incomplete.");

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
  scene.add(new THREE.HemisphereLight(0xffffff, 0x332211, 2.4));

  const keyLight = new THREE.DirectionalLight(0xffffff, 3.4);
  keyLight.position.set(-3, 6, 7);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0xffffff, 80, 20);
  rimLight.position.set(4, 1, 4);
  scene.add(rimLight);

  // Issue 3: Increased length to 5.8 world units and elevated anchor
  const anchor = new THREE.Vector3(0, 3.8, 0);
  let length = 5.8;

  // Movement plane at z = 0 for accurate ray-plane intersection
  const movementPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const planeIntersect = new THREE.Vector3();

  // Issue 1 & 2: Glossy 3D Ball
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
  scene.add(ball);

  // Metallic collar cap – placed in world space (not child of ball) so it tracks
  // the exact rope endpoint along the pendulum axis, independent of ball rotation.
  const capGeometry = new THREE.CylinderGeometry(0.12, 0.18, 0.22, 32);
  const capMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.9,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  const cap = new THREE.Mesh(capGeometry, capMaterial);
  scene.add(cap); // world-space child – updated every tick

  // Invisible hit mesh for generous touch/mouse grab target (separate from ball mesh)
  const hitGeometry = new THREE.SphereGeometry(1.8, 16, 16);
  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });
  const hitTarget = new THREE.Mesh(hitGeometry, hitMaterial);
  hitTarget.position.copy(ball.position);
  scene.add(hitTarget);

  // Hanging cord connecting anchor to top of ball
  const ropeGeometry = new THREE.BufferGeometry();
  const ropePositions = new Float32Array(6);
  ropeGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(ropePositions, 3)
  );
  const rope = new THREE.Line(
    ropeGeometry,
    new THREE.LineBasicMaterial({
      color: 0xe8e1d8,
      transparent: true,
      opacity: 0.88,
    })
  );
  scene.add(rope);

  // Ground shadow tracking under swinging ball
  const shadowGeometry = new THREE.CircleGeometry(1.25, 40);
  const shadowMaterial = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.15,
  });
  const shadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
  shadow.scale.set(1.4, 0.25, 1);
  shadow.position.set(0, -3.4, -0.2);
  scene.add(shadow);

  let width = 1;
  let height = 1;
  let raf = 0;
  let lastTime = 0;
  let angle = -0.58;
  let velocity = 0;
  let dragging = false;
  let pointerId = null;
  let dragHistory = [];

  let questionIndex = 0;
  let canAdvanceQuestion = false;
  let disposed = false;
  const gravity = 8.6;
  const pointer = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();

  // Issue 5: Synchronized question rotation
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

  const resize = () => {
    const rect = root.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z = width < 700 ? 15.8 : 13.8;
    camera.position.y = width < 700 ? -0.3 : -0.15;
    camera.updateProjectionMatrix();
  };

  // Precise cord intersection with headline in screen coordinates
  const updateRope = (x, y) => {
    // Rope must end at the surface of the ball along the pendulum axis (toward anchor),
    // not straight up. At angle θ: top of ball = center - sin(θ)*r, center + cos(θ)*r
    const scale = opts.tileScale || 1;
    const r = ballRadius * scale;
    const cordEndX = x - Math.sin(angle) * r;
    const cordEndY = y + Math.cos(angle) * r;

    ropePositions[0] = anchor.x;
    ropePositions[1] = anchor.y;
    ropePositions[2] = anchor.z;
    ropePositions[3] = cordEndX;
    ropePositions[4] = cordEndY;
    ropePositions[5] = 0;
    ropeGeometry.attributes.position.needsUpdate = true;
    ropeGeometry.computeBoundingSphere();

    // 2D screen projections of the cord top and bottom
    const pTop = new THREE.Vector3(anchor.x, anchor.y, anchor.z).project(camera);
    const x1 = (pTop.x * 0.5 + 0.5) * width;
    const y1 = (1 - (pTop.y * 0.5 + 0.5)) * height;

    const pBot = new THREE.Vector3(cordEndX, cordEndY, 0).project(camera);
    const x2 = (pBot.x * 0.5 + 0.5) * width;
    const y2 = (1 - (pBot.y * 0.5 + 0.5)) * height;

    const headline = root.querySelector(".pendulum-headline");
    let wipeTop = 100;
    let wipeBottom = 100;

    if (headline) {
      const hRect = headline.getBoundingClientRect();
      const dy = y2 - y1;
      if (hRect.width > 0 && Math.abs(dy) > 0.1) {
        // Find exact screen X coordinate where the cord crosses the top and bottom of the headline
        const xAtTop = x1 + ((hRect.top - y1) / dy) * (x2 - x1);
        const xAtBottom = x1 + ((hRect.bottom - y1) / dy) * (x2 - x1);

        // Convert coordinates into clipping percentages with edge completion padding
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
    } else {
      const fallback = clamp((x2 / width) * 100, 0, 100);
      wipeTop = fallback;
      wipeBottom = fallback;
    }

    // When settled in center without dragging, show complete question
    if (!dragging && Math.abs(angle) < 0.025 && Math.abs(velocity) < 0.025) {
      wipeTop = 100;
      wipeBottom = 100;
    }

    const wipeCenter = (wipeTop + wipeBottom) / 2;
    root.style.setProperty("--wipe-top", `${wipeTop.toFixed(2)}%`);
    root.style.setProperty("--wipe-bottom", `${wipeBottom.toFixed(2)}%`);
    root.style.setProperty("--wipe-x", `${wipeCenter.toFixed(2)}%`);

    if (opts.wipe) root.classList.add("wipe-on");
    else root.classList.remove("wipe-on");

    // Advance question cleanly at the left turnaround when Question is 100% hidden
    if (angle < -0.22 && wipeBottom <= 0) {
      canAdvanceQuestion = true;
    } else if (canAdvanceQuestion && velocity > 0.04 && angle < -0.08) {
      canAdvanceQuestion = false;
      setQuestion(questionIndex + 1);
    }
  };

  // Issue 1: Ray-plane intersection dragging
  const updatePointerFromEvent = (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  };

  const down = (event) => {
    updatePointerFromEvent(event);
    raycaster.setFromCamera(pointer, camera);
    // Raycast only against hitTarget to avoid duplicate intersections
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
    if (hitNode) hitNode.style.cursor = "grabbing";
    event.preventDefault();
  };

  const move = (event) => {
    if (!dragging || event.pointerId !== pointerId) return;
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

    // Calculate release velocity preserving momentum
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
    if (hitNode) hitNode.style.cursor = "grab";
  };

  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("lostpointercapture", endDrag);

  // Animation Loop
  const tick = (now) => {
    if (disposed) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.035, Math.max(0.001, (now - (lastTime || now)) / 1000));
    lastTime = now;

    if (!dragging) {
      const damping = Math.pow(0.9985, dt * 60);
      velocity +=
        (-gravity / length * Math.sin(angle) - velocity * 0.03) * dt;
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

    // Ball rotation: visually rolls left during left-to-right swing
    ball.rotation.set(0.06 * Math.sin(angle * 2), 0, angle * 0.85);

    // Cap follows the exact rope endpoint along the pendulum axis (independent of ball rotation)
    const scale = opts.tileScale || 1;
    const r = ballRadius * scale;
    const capX = x - Math.sin(angle) * r;
    const capY = y + Math.cos(angle) * r;
    cap.position.set(capX, capY, 0);
    // Tilt cap to align with the pendulum rod direction
    cap.rotation.set(0, 0, angle);

    shadow.position.set(x, -3.4, -0.2);
    updateRope(x, y);

    renderer.render(scene, camera);
  };

  const observer = new ResizeObserver(resize);
  observer.observe(root);
  resize();
  raf = requestAnimationFrame(tick);

  return {
    /**
     * Returns the ball's current bounding info in screen (CSS pixel) coordinates.
     * Used by the Hero→About scroll transition to detect roof collision.
     * Returns null when disposed.
     */
    getBallScreenInfo() {
      if (disposed) return null;
      const canvasRect = canvas.getBoundingClientRect();
      // Project ball world-space centre into NDC then into canvas pixels
      const ndc = ball.position.clone().project(camera);
      const cx = (ndc.x * 0.5 + 0.5) * canvasRect.width + canvasRect.left;
      const cy = (1 - (ndc.y * 0.5 + 0.5)) * canvasRect.height + canvasRect.top;
      // Project a point one ballRadius above the ball to get pixel radius
      const top = new THREE.Vector3(ball.position.x, ball.position.y + ballRadius * (opts.tileScale || 1), 0)
        .project(camera);
      const ty = (1 - (top.y * 0.5 + 0.5)) * canvasRect.height + canvasRect.top;
      const radiusPx = Math.abs(cy - ty);
      return { screenX: cx, screenY: cy, radiusPx };
    },

    // Issue 6: update without recreating Three.js instance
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
      if (next.answerLink !== undefined && answerNode)
        answerNode.href = next.answerLink;
      if (next.colors?.tile) {
        const color = hex(next.colors.tile, DEFAULTS.colors.tile);
        ballMaterial.color.copy(color);
      }
      if (next.tileScale !== undefined) {
        ball.scale.setScalar(next.tileScale);
      }
      if (next.wipe !== undefined) root.classList.toggle("wipe-on", !!next.wipe);
    },
    // Issue 6: Comprehensive resource disposal
    destroy() {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();

      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", endDrag);
      canvas.removeEventListener("pointercancel", endDrag);
      canvas.removeEventListener("lostpointercapture", endDrag);

      ballGeometry.dispose();
      ballMaterial.dispose();
      capGeometry.dispose();
      capMaterial.dispose();
      hitGeometry.dispose();
      hitMaterial.dispose();
      ropeGeometry.dispose();
      rope.material.dispose();
      shadowGeometry.dispose();
      shadowMaterial.dispose();
      renderer.dispose();
      scene.clear();
    },
  };
}
