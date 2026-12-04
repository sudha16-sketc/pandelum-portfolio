import * as THREE from "three";

const MODULE_STATE = {
  INACTIVE: "inactive",
  ACTIVATING: "activating",
  ACTIVE: "active",
  COMPLETED: "completed",
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (t) => t * t * (3 - 2 * t);

/**
 * Builds and manages the 3D Calibration Chamber & Engineering Reactor groups
 * inside the single shared Three.js scene. Uses no duplicate sphere mesh or
 * separate animation loop — driven directly by engine.js's main tick().
 */
export function createReactorRig({
  scene,
  ballRadius,
  createGearGeometry,
  steelRailMat,
  steelDarkMat,
  steelTrimMat,
  gearMat,
}) {
  // ── Shared Reusable Geometries ─────────────────────────────────────────────
  const calibGroup = new THREE.Group();
  const reactorGroup = new THREE.Group();
  calibGroup.visible = false;
  reactorGroup.visible = false;
  scene.add(calibGroup);
  scene.add(reactorGroup);

  // ── 1. CALIBRATION CHAMBER ─────────────────────────────────────────────────
  // Open cylindrical steel frame with 3 concentric rotating collars, 4 alignment arms & iris mouth
  const calibRailsGeo = new THREE.BoxGeometry(1, 0.08, 0.14);
  const calibRingGeo = new THREE.TorusGeometry(ballRadius * 1.48, 0.09, 14, 40);
  calibRingGeo.rotateY(Math.PI / 2);
  const calibCollarGeo = createGearGeometry(ballRadius * 1.66, 18, 0.08);
  calibCollarGeo.rotateY(Math.PI / 2);
  const calibArmGeo = new THREE.BoxGeometry(0.12, ballRadius * 0.72, 0.12);
  const calibIrisGeo = new THREE.BoxGeometry(0.06, ballRadius * 1.25, ballRadius * 0.82);

  // Longitudinal upper/lower chamber guide rails (kept open in front so ball stays visible)
  const calibTopRail = new THREE.Mesh(calibRailsGeo, steelDarkMat);
  const calibBotRail = new THREE.Mesh(calibRailsGeo, steelRailMat);
  const calibBackWall = new THREE.Mesh(calibRailsGeo, steelDarkMat);
  calibTopRail.position.set(0, ballRadius * 1.56, -0.2);
  calibBotRail.position.set(0, -ballRadius - 0.06, 0);
  calibBackWall.position.set(0, 0, -ballRadius * 1.42);
  calibGroup.add(calibTopRail, calibBotRail, calibBackWall);

  // 3 Concentric rotating calibration rings + collars
  const calibRings = [];
  const ringFracs = [-0.36, 0, 0.36];
  for (let i = 0; i < 3; i++) {
    const rg = new THREE.Group();
    const torus = new THREE.Mesh(calibRingGeo, i === 1 ? gearMat : steelRailMat);
    const collar = new THREE.Mesh(calibCollarGeo, steelDarkMat);
    rg.add(torus, collar);
    rg.rotation.y = -0.18;
    calibGroup.add(rg);
    calibRings.push({
      group: rg,
      collar,
      frac: ringFracs[i],
      speed: i === 1 ? -2.6 : 1.7 + i * 0.65,
    });
  }

  // 4 Precision mechanical alignment arms arranged at center ring
  const calibArms = [];
  const armAngles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
  for (let a = 0; a < 4; a++) {
    const pivot = new THREE.Group();
    const arm = new THREE.Mesh(calibArmGeo, gearMat);
    arm.position.set(0, ballRadius * 1.38, 0);
    pivot.add(arm);
    pivot.rotation.x = armAngles[a];
    calibGroup.add(pivot);
    calibArms.push({ arm });
  }

  // Chamber right-end circular iris shutter
  const calibIrisGroup = new THREE.Group();
  const calibIrisFlange = new THREE.Mesh(calibRingGeo, gearMat);
  calibIrisGroup.add(calibIrisFlange);
  const calibIrisBlades = [];
  for (let b = 0; b < 6; b++) {
    const p = new THREE.Group();
    const bl = new THREE.Mesh(calibIrisGeo, steelDarkMat);
    bl.position.set(0, ballRadius * 0.54, 0);
    p.add(bl);
    p.rotation.x = (b / 6) * Math.PI * 2;
    calibIrisGroup.add(p);
    calibIrisBlades.push({ blade: bl });
  }
  calibIrisGroup.rotation.y = -0.22;
  calibGroup.add(calibIrisGroup);

  // ── 2. ENGINEERING REACTOR CORE & HOUSING ──────────────────────────────────
  const reactorCoreGroup = new THREE.Group();
  reactorGroup.add(reactorCoreGroup);

  const coreLight = new THREE.PointLight(0xa394ff, 52, 7.5, 1.45);
  coreLight.position.set(0, 0, 1.15);
  reactorCoreGroup.add(coreLight);

  // Heavy circular backplate ring behind core
  const coreStatorGeo = new THREE.TorusGeometry(ballRadius * 1.72, 0.12, 16, 48);
  const coreStator = new THREE.Mesh(coreStatorGeo, steelDarkMat);
  coreStator.position.set(0, 0, -0.35);
  reactorCoreGroup.add(coreStator);

  // Counter-rotating concentric turbine rings
  const turbineOuterGeo = createGearGeometry(ballRadius * 1.56, 24, 0.08);
  const turbineInnerGeo = new THREE.TorusGeometry(ballRadius * 1.24, 0.065, 14, 42);
  const turbineOuter = new THREE.Mesh(turbineOuterGeo, steelDarkMat);
  const turbineInner = new THREE.Mesh(turbineInnerGeo, gearMat);
  turbineOuter.position.set(0, 0, -0.18);
  turbineInner.position.set(0, 0, -0.06);
  reactorCoreGroup.add(turbineOuter, turbineInner);

  // Central cradle platform underneath the ball (lowers subtly under sphere weight)
  const cradleGroup = new THREE.Group();
  const cradleBaseGeo = new THREE.CylinderGeometry(
    ballRadius * 0.92,
    ballRadius * 1.15,
    0.22,
    36
  );
  const cradleRingGeo = new THREE.TorusGeometry(ballRadius * 0.98, 0.05, 12, 32);
  cradleRingGeo.rotateX(Math.PI / 2);
  const cradleBase = new THREE.Mesh(cradleBaseGeo, steelRailMat);
  cradleBase.position.set(0, -ballRadius - 0.11, 0);
  const cradleRing = new THREE.Mesh(cradleRingGeo, gearMat);
  cradleRing.position.set(0, -ballRadius + 0.01, 0);
  cradleGroup.add(cradleBase, cradleRing);
  reactorCoreGroup.add(cradleGroup);

  // 3 Mechanical locking clamps gripping lower equator when ball locks into cradle
  const clampGeo = new THREE.BoxGeometry(0.16, 0.34, 0.16);
  const coreClamps = [];
  const clampAngles = [-Math.PI * 0.75, -Math.PI * 0.25, Math.PI * 0.5];
  for (let c = 0; c < 3; c++) {
    const cg = new THREE.Group();
    const cm = new THREE.Mesh(clampGeo, gearMat);
    const a = clampAngles[c];
    cg.position.set(
      Math.cos(a) * ballRadius * 1.18,
      Math.sin(a) * ballRadius * 0.65 - ballRadius * 0.45,
      0.16
    );
    cg.rotation.z = a + Math.PI * 0.5;
    cg.add(cm);
    cradleGroup.add(cg);
    coreClamps.push({ pivot: cg, mesh: cm, angle: a });
  }

  // ── 3. DYNAMIC REACTOR TECHNICAL MODULES ───────────────────────────────────
  const modulesGroup = new THREE.Group();
  reactorGroup.add(modulesGroup);

  const armConnectorGeo = new THREE.BoxGeometry(1, 0.075, 0.09);
  armConnectorGeo.translate(0.5, 0, 0); // anchored at inner hub (0,0,0)
  const modPodGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.22, 6);
  modPodGeo.rotateX(Math.PI / 2);
  const modTrimGeo = new THREE.TorusGeometry(0.31, 0.032, 10, 24);
  const modSwitchGeo = new THREE.BoxGeometry(0.16, 0.08, 0.09);
  const modGearGeo = createGearGeometry(0.22, 12, 0.06);

  const modules = [];

  const clearModules = () => {
    for (const m of modules) {
      modulesGroup.remove(m.root);
      m.podMat.dispose();
      m.indMat.dispose();
    }
    modules.length = 0;
  };

  const rebuildModules = (count) => {
    clearModules();
    const safeCount = Math.max(1, count | 0);
    // Support dual-ring strategy automatically if user adds > 10 categories in skills.ts
    const twoRings = safeCount > 10;

    for (let i = 0; i < safeCount; i++) {
      const modRoot = new THREE.Group();

      // Radial arm connecting core hub to module station
      const connector = new THREE.Mesh(armConnectorGeo, steelDarkMat);
      connector.position.set(0, 0, -0.2);

      // Module station head
      const stationGroup = new THREE.Group();
      const podMat = new THREE.MeshStandardMaterial({
        color: 0x35322e,
        roughness: 0.36,
        metalness: 0.84,
      });
      const pod = new THREE.Mesh(modPodGeo, podMat);
      const trim = new THREE.Mesh(modTrimGeo, steelRailMat);
      trim.position.set(0, 0, 0.11);

      const gear = new THREE.Mesh(modGearGeo, gearMat);
      gear.position.set(-0.22, -0.22, -0.05);

      const indMat = new THREE.MeshStandardMaterial({
        color: 0x262421,
        roughness: 0.34,
        metalness: 0.72,
      });
      const indicator = new THREE.Mesh(modSwitchGeo, indMat);
      indicator.position.set(0, -0.26, 0.13);

      stationGroup.add(pod, trim, gear, indicator);
      modRoot.add(connector, stationGroup);
      modulesGroup.add(modRoot);

      // Clockwise radial angle starting from 12 o'clock
      const theta = Math.PI * 0.5 - (i / safeCount) * Math.PI * 2;
      const ringFactor = twoRings ? (i % 2 === 0 ? 1.12 : 0.78) : 1.0;

      modules.push({
        index: i,
        root: modRoot,
        connector,
        stationGroup,
        podMat,
        gear,
        indicator,
        indMat,
        theta,
        ringFactor,
        radiusWorld: 2.1,
        state: MODULE_STATE.INACTIVE,
        extendAmt: 0,
        activeLift: 0,
        gearRot: 0,
      });
    }
  };

  // ── 4. RIGHT-SIDE REACTOR EXIT RAIL & CIRCULAR APERTURE ────────────────────
  const reactorExitGroup = new THREE.Group();
  reactorGroup.add(reactorExitGroup);

  const exitRailGeo = new THREE.BoxGeometry(1, 0.11, 0.58);
  exitRailGeo.translate(0.5, -ballRadius - 0.055, 0);
  const exitRail = new THREE.Mesh(exitRailGeo, steelRailMat);
  const exitHairGeo = new THREE.BufferGeometry();
  exitHairGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(
      new Float32Array([0, -ballRadius + 0.004, 0.292, 1, -ballRadius + 0.004, 0.292]),
      3
    )
  );
  const exitHair = new THREE.Line(exitHairGeo, steelTrimMat);
  reactorExitGroup.add(exitRail, exitHair);

  const apertureGroup = new THREE.Group();
  const apFlangeGeo = new THREE.TorusGeometry(ballRadius * 1.44, 0.14, 16, 44);
  apFlangeGeo.rotateY(Math.PI / 2);
  const apFlange = new THREE.Mesh(apFlangeGeo, gearMat);

  const apSleeveGeo = new THREE.CylinderGeometry(
    ballRadius * 1.56,
    ballRadius * 1.56,
    2.9,
    36,
    1,
    true
  );
  apSleeveGeo.rotateZ(Math.PI / 2);
  apSleeveGeo.translate(1.45, 0, 0);
  const apSleeve = new THREE.Mesh(apSleeveGeo, steelDarkMat);

  const apVoidGeo = new THREE.CylinderGeometry(
    ballRadius * 1.38,
    ballRadius * 1.38,
    2.85,
    36,
    1,
    true
  );
  apVoidGeo.rotateZ(Math.PI / 2);
  apVoidGeo.translate(1.425, 0, 0);
  const apVoidMat = new THREE.MeshBasicMaterial({
    color: 0x050504,
    side: THREE.BackSide,
  });
  const apVoid = new THREE.Mesh(apVoidGeo, apVoidMat);

  const apBackGeo = new THREE.CircleGeometry(ballRadius * 1.38, 32);
  apBackGeo.rotateY(-Math.PI / 2);
  const apBackMat = new THREE.MeshBasicMaterial({ color: 0x040403 });
  const apBack = new THREE.Mesh(apBackGeo, apBackMat);
  apBack.position.set(2.8, 0, 0);

  apertureGroup.add(apFlange, apSleeve, apVoid, apBack);
  const apertureBlades = [];
  for (let b = 0; b < 6; b++) {
    const p = new THREE.Group();
    const bl = new THREE.Mesh(calibIrisGeo, steelDarkMat);
    bl.position.set(0.02, ballRadius * 0.56, 0);
    p.add(bl);
    p.rotation.x = (b / 6) * Math.PI * 2;
    apertureGroup.add(p);
    apertureBlades.push({ blade: bl });
  }
  apertureGroup.rotation.y = -0.44;
  reactorExitGroup.add(apertureGroup);

  // ── Rig Layout & Animation Methods ─────────────────────────────────────────
  let layout = {
    reactorCenterX: -2.0,
    reactorCenterY: -28,
    outerR: 2.1,
    calibStartX: -5.4,
    calibEndX: -3.2,
    exitMouthX: 4.5,
    exitDeepX: 6.8,
  };

  const updateLayout = ({ m, width, reactorWorldY }) => {
    const isMobile = width <= 700;
    const isTablet = width > 700 && width <= 1024;
    const scale = 1;

    // Desktop & Tablet: full circular reactor on left side leaving right side unobstructed for Info Panel
    // Mobile: centered compact reactor below scrollable card
    const reactorCenterX = isMobile
      ? 0
      : isTablet
        ? -m.halfWorldW * 0.42
        : -m.halfWorldW * 0.44;

    const maxR = isMobile
      ? Math.min(1.16, m.halfWorldW * 0.52, m.visibleH * 0.14)
      : isTablet
        ? Math.min(1.88, m.halfWorldW * 0.36, m.visibleH * 0.27)
        : Math.min(2.22, m.halfWorldW * 0.36, m.visibleH * 0.3);

    const reactorScale = isMobile ? 0.72 : 1;
    reactorGroup.scale.setScalar(reactorScale);
    const localCenterY = reactorWorldY;

    const calibStartX = isMobile
      ? -m.halfWorldW * 0.85
      : -m.halfWorldW * 0.92;
    const calibEndX = reactorCenterX - ballRadius * 1.15;
    const calibMidX = (calibStartX + calibEndX) * 0.5;
    const calibLen = Math.max(1.4, calibEndX - calibStartX);

    calibGroup.position.set(calibMidX, localCenterY, 0);
    calibTopRail.scale.set(calibLen, 1, 1);
    calibBotRail.scale.set(calibLen, 1, 1);
    calibBackWall.scale.set(calibLen, 1, 1);
    for (const rg of calibRings) {
      rg.group.position.set(rg.frac * calibLen, 0, 0);
    }
    calibIrisGroup.position.set(calibLen * 0.48, 0, 0);

    reactorGroup.position.set(reactorCenterX, localCenterY, 0);

    // Responsive pod sizing so 6..12+ categories never collide or clip
    const count = modules.length;
    const podScale = isMobile
      ? clamp(4.6 / Math.max(5, count), 0.52, 0.78)
      : clamp(6.0 / Math.max(6, count), 0.55, 1.0);

    for (let i = 0; i < count; i++) {
      const mod = modules[i];
      const rad = (maxR / reactorScale) * mod.ringFactor;
      mod.radiusWorld = rad;
      mod.connector.rotation.z = mod.theta;
      mod.stationGroup.position.set(
        Math.cos(mod.theta) * rad,
        Math.sin(mod.theta) * rad,
        0
      );
      mod.stationGroup.scale.setScalar(podScale);
    }

    const exitStartOffset = ballRadius * 0.95;
    const exitMouthWorld = m.halfWorldW * (isMobile ? 0.96 : 0.88);
    const exitMouthLocal = Math.max(
      (maxR / reactorScale) * 0.95,
      (exitMouthWorld - reactorCenterX) / reactorScale
    );

    exitRail.position.set(exitStartOffset, 0, 0);
    exitHair.position.set(exitStartOffset, 0, 0);
    apertureGroup.position.set(exitMouthLocal, 0, 0);

    layout = {
      reactorCenterX,
      reactorCenterY: localCenterY,
      outerR: maxR,
      calibStartX,
      calibEndX,
      exitMouthX: reactorCenterX + exitMouthLocal * reactorScale,
      exitDeepX: reactorCenterX + exitMouthLocal * reactorScale + ballRadius * 2.35,
      exitStartOffset,
      exitRailSpan: Math.max(0.5, exitMouthLocal - exitStartOffset),
      scale,
    };

    return layout;
  };

  const applyCalibrationVisuals = (dt, calibProgress, irisOpen) => {
    const t = clamp(calibProgress, 0, 1);
    for (const rg of calibRings) {
      rg.collar.rotation.z += dt * rg.speed;
      rg.group.rotation.y = -0.18 + Math.sin(t * Math.PI) * 0.1;
    }
    // Alignment arms sweep inward gently near middle (t ~ 0.3..0.75) then clear
    const armSweep = Math.sin(clamp((t - 0.22) / 0.52, 0, 1) * Math.PI);
    for (const a of calibArms) {
      a.arm.position.y = ballRadius * (1.42 - armSweep * 0.28);
    }
    const iris = smoothstep(clamp(irisOpen, 0, 1));
    for (const b of calibIrisBlades) {
      b.blade.position.y = ballRadius * (0.54 + iris * 0.86);
      b.blade.rotation.z = iris * 0.62;
    }
  };

  const applyReactorVisuals = ({
    dt,
    platformDrop,
    clampEngage,
    coreSpinSpeed,
    connectorExtend,
    selectedIndex,
    activatingTimer,
    completedSet,
    exitRailExtend,
    exitApertureOpen,
  }) => {
    // Platform lowers under ball weight
    cradleGroup.position.y = -clamp(platformDrop, 0, 0.25);

    // 3 locking clamps slide in cleanly to cradle ball equator
    const clampIn = smoothstep(clamp(clampEngage, 0, 1));
    for (const c of coreClamps) {
      c.mesh.position.y = (1 - clampIn) * -0.22;
      c.pivot.position.set(
        Math.cos(c.angle) * ballRadius * (1.26 - clampIn * 0.16),
        Math.sin(c.angle) * ballRadius * 0.62 - ballRadius * 0.45,
        0.16
      );
    }

    // Core turbine rotation
    turbineOuter.rotation.z += dt * coreSpinSpeed * 0.65;
    turbineInner.rotation.z -= dt * coreSpinSpeed * 1.15;

    // Gentle gimbal inclination pointing toward selected module
    let targetTiltX = 0;
    let targetTiltY = 0;
    if (selectedIndex >= 0 && selectedIndex < modules.length) {
      const mSel = modules[selectedIndex];
      targetTiltY = Math.cos(mSel.theta) * 0.16;
      targetTiltX = -Math.sin(mSel.theta) * 0.16;
    }
    reactorCoreGroup.rotation.x = THREE.MathUtils.lerp(
      reactorCoreGroup.rotation.x,
      targetTiltX,
      clamp(dt * 7, 0, 1)
    );
    reactorCoreGroup.rotation.y = THREE.MathUtils.lerp(
      reactorCoreGroup.rotation.y,
      targetTiltY,
      clamp(dt * 7, 0, 1)
    );

    // Module arms & state visuals
    const ext = smoothstep(clamp(connectorExtend, 0, 1));
    for (let i = 0; i < modules.length; i++) {
      const mod = modules[i];
      let nextState = MODULE_STATE.INACTIVE;
      if (i === selectedIndex) {
        nextState = activatingTimer > 0 ? MODULE_STATE.ACTIVATING : MODULE_STATE.ACTIVE;
      } else if (completedSet.has(i)) {
        nextState = MODULE_STATE.COMPLETED;
      }
      mod.state = nextState;

      const targetLift =
        nextState === MODULE_STATE.ACTIVE
          ? 1
          : nextState === MODULE_STATE.ACTIVATING
            ? 0.55
            : 0;
      mod.activeLift = THREE.MathUtils.lerp(mod.activeLift, targetLift, clamp(dt * 12, 0, 1));
      mod.extendAmt = ext;

      const len = Math.max(0.01, mod.radiusWorld * ext + mod.activeLift * 0.12);
      mod.connector.scale.set(len, 1, 1);

      const radialPush = mod.radiusWorld * (0.85 + 0.15 * ext) + mod.activeLift * 0.14;
      mod.stationGroup.position.set(
        Math.cos(mod.theta) * radialPush,
        Math.sin(mod.theta) * radialPush,
        mod.activeLift * 0.38
      );

      if (nextState === MODULE_STATE.ACTIVE) {
        mod.podMat.color.setHex(0x4b463f);
        mod.indMat.color.setHex(0xf5f2ea);
        mod.gearRot -= dt * 1.4;
        mod.gear.rotation.z = mod.gearRot;
      } else if (nextState === MODULE_STATE.ACTIVATING) {
        mod.podMat.color.setHex(0x443f39);
        mod.indMat.color.setHex(0xb3a898);
        mod.gearRot -= dt * 6.5;
        mod.gear.rotation.z = mod.gearRot;
      } else if (nextState === MODULE_STATE.COMPLETED) {
        mod.podMat.color.setHex(0x312e2a);
        mod.indMat.color.setHex(0x6e685f);
      } else {
        mod.podMat.color.setHex(0x282623);
        mod.indMat.color.setHex(0x262421);
      }
    }

    // Discharge rail & right-side exit aperture
    const er = clamp(exitRailExtend, 0, 1);
    exitRail.scale.set(Math.max(0.001, layout.exitRailSpan * er), 1, 1);
    exitHair.scale.set(Math.max(0.001, layout.exitRailSpan * er), 1, 1);
    exitRail.visible = er > 0.01;
    exitHair.visible = er > 0.01;

    const apOpen = smoothstep(clamp(exitApertureOpen, 0, 1));
    for (const b of apertureBlades) {
      b.blade.position.y = ballRadius * (0.56 + apOpen * 0.88);
      b.blade.rotation.z = apOpen * 0.62;
    }
  };

  const getModuleStates = () => modules.map((m) => m.state);

  const dispose = () => {
    clearModules();
    calibRailsGeo.dispose();
    calibRingGeo.dispose();
    calibCollarGeo.dispose();
    calibArmGeo.dispose();
    calibIrisGeo.dispose();
    coreStatorGeo.dispose();
    turbineOuterGeo.dispose();
    turbineInnerGeo.dispose();
    cradleBaseGeo.dispose();
    cradleRingGeo.dispose();
    clampGeo.dispose();
    armConnectorGeo.dispose();
    modPodGeo.dispose();
    modTrimGeo.dispose();
    modSwitchGeo.dispose();
    modGearGeo.dispose();
    exitRailGeo.dispose();
    exitHairGeo.dispose();
    apFlangeGeo.dispose();
    apSleeveGeo.dispose();
    apVoidGeo.dispose();
    apVoidMat.dispose();
    apBackGeo.dispose();
    apBackMat.dispose();
  };

  return {
    calibGroup,
    reactorGroup,
    modules,
    rebuildModules,
    updateLayout,
    applyCalibrationVisuals,
    applyReactorVisuals,
    getModuleStates,
    dispose,
  };
}
