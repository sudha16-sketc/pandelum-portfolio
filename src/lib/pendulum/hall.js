import * as THREE from "three";

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

const disposeGroupResources = (group) => {
  if (!group) return;
  const geometries = new Set();
  const materials = new Set();
  group.traverse((obj) => {
    if (obj.geometry) geometries.add(obj.geometry);
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => materials.add(m));
      } else {
        materials.add(obj.material);
      }
    }
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
};

/**
 * Creates the 3D mechanical environment for The Hall of Recognition:
 * - Entry industrial corridor with rotating security rings & bolted circular vault door
 * - Exhibition chamber with dynamically built Certification mechanical display cases
 *   and Achievement hydraulic recognition platforms
 * - Exit circular vault door & metallic discharge corridor for downstream sections
 */
export function createHallRig({ scene, ballRadius }) {
  const corridorGroup = new THREE.Group();
  const hallGroup = new THREE.Group();
  corridorGroup.visible = false;
  hallGroup.visible = false;
  scene.add(corridorGroup);
  scene.add(hallGroup);

  // ── Shared Industrial Materials ────────────────────────────────────────────
  const steelDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a1c,
    metalness: 0.78,
    roughness: 0.36,
  });
  const steelMidMat = new THREE.MeshStandardMaterial({
    color: 0x2c2c30,
    metalness: 0.82,
    roughness: 0.28,
  });
  const brushedMat = new THREE.MeshPhysicalMaterial({
    color: 0x8e897e,
    metalness: 0.85,
    roughness: 0.24,
    clearcoat: 0.35,
  });
  const railAccentMat = new THREE.MeshStandardMaterial({
    color: 0xe8e2d6,
    metalness: 0.75,
    roughness: 0.22,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdce4ea,
    metalness: 0.08,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const certMountMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    metalness: 0.55,
    roughness: 0.42,
  });
  const vaultSealMat = new THREE.MeshStandardMaterial({
    color: 0x3b3832,
    metalness: 0.72,
    roughness: 0.32,
  });

  // ── 1. Entry Corridor + Security Rings + Entry Vault Door ──────────────────
  const corridorFloorGeo = new THREE.BoxGeometry(1, 0.12, 1.85);
  const corridorFloor = new THREE.Mesh(corridorFloorGeo, steelDarkMat);
  corridorGroup.add(corridorFloor);

  const corridorRailGeo = new THREE.BoxGeometry(1, 0.05, 0.14);
  const corridorRailFront = new THREE.Mesh(corridorRailGeo, brushedMat);
  const corridorRailBack = new THREE.Mesh(corridorRailGeo, brushedMat);
  corridorGroup.add(corridorRailFront);
  corridorGroup.add(corridorRailBack);

  const archRingGeo = new THREE.TorusGeometry(1.42, 0.075, 10, 32);
  const corridorArches = [];
  for (let i = 0; i < 4; i += 1) {
    const arch = new THREE.Mesh(archRingGeo, steelMidMat);
    corridorGroup.add(arch);
    corridorArches.push(arch);
  }

  const securityRingGeo = new THREE.TorusGeometry(1.16, 0.045, 8, 28);
  const securityLugGeo = new THREE.BoxGeometry(0.08, 0.16, 0.08);
  const securityRings = [];
  for (let i = 0; i < 3; i += 1) {
    const ringPivot = new THREE.Group();
    const ringMesh = new THREE.Mesh(securityRingGeo, brushedMat);
    ringPivot.add(ringMesh);
    for (let k = 0; k < 4; k += 1) {
      const angle = (k / 4) * Math.PI * 2;
      const lug = new THREE.Mesh(securityLugGeo, railAccentMat);
      lug.position.set(Math.cos(angle) * 1.16, Math.sin(angle) * 1.16, 0);
      lug.rotation.z = angle;
      ringPivot.add(lug);
    }
    ringPivot.rotation.y = Math.PI * 0.5;
    corridorGroup.add(ringPivot);
    securityRings.push(ringPivot);
  }

  // Entry Vault Door Assembly
  const buildVaultDoor = (parentGroup) => {
    const vaultRoot = new THREE.Group();
    const frameRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.62, 0.16, 12, 36),
      steelMidMat
    );
    frameRing.rotation.y = Math.PI * 0.5;
    vaultRoot.add(frameRing);

    const innerSeal = new THREE.Mesh(
      new THREE.TorusGeometry(1.42, 0.05, 8, 32),
      brushedMat
    );
    innerSeal.rotation.y = Math.PI * 0.5;
    vaultRoot.add(innerSeal);

    const hingePivot = new THREE.Group();
    hingePivot.position.set(0, 0, -1.42);
    vaultRoot.add(hingePivot);

    const doorDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 0.16, 32),
      vaultSealMat
    );
    doorDisc.rotation.z = Math.PI * 0.5;
    doorDisc.position.set(0, 0, 1.42);
    hingePivot.add(doorDisc);

    const doorWheel = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.045, 8, 24),
      brushedMat
    );
    doorWheel.rotation.y = Math.PI * 0.5;
    doorWheel.position.set(-0.1, 0, 1.42);
    hingePivot.add(doorWheel);

    const bolts = [];
    const boltGeo = new THREE.BoxGeometry(0.1, 0.34, 0.12);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const bolt = new THREE.Mesh(boltGeo, railAccentMat);
      bolt.userData.angle = a;
      bolt.position.set(0, Math.sin(a) * 1.32, Math.cos(a) * 1.32);
      bolt.rotation.x = -a;
      vaultRoot.add(bolt);
      bolts.push(bolt);
    }

    parentGroup.add(vaultRoot);
    return { vaultRoot, hingePivot, doorWheel, bolts };
  };

  const entryVault = buildVaultDoor(corridorGroup);

  // ── 2. Main Hall Architecture ──────────────────────────────────────────────
  const deckGeo = new THREE.BoxGeometry(1, 0.24, 4.2);
  const deckMesh = new THREE.Mesh(deckGeo, steelDarkMat);
  hallGroup.add(deckMesh);

  const deckTrackGeo = new THREE.BoxGeometry(1, 0.05, 0.92);
  const deckTrackMesh = new THREE.Mesh(deckTrackGeo, steelMidMat);
  hallGroup.add(deckTrackMesh);

  const hallArchGeo = new THREE.TorusGeometry(3.2, 0.06, 8, 36, Math.PI);
  const hallArches = [];
  for (let i = 0; i < 3; i += 1) {
    const arch = new THREE.Mesh(hallArchGeo, steelMidMat);
    arch.position.set(0, -0.3, -1.35 + i * 0.65);
    hallGroup.add(arch);
    hallArches.push(arch);
  }

  // Dynamic exhibit containers
  const exhibitsRoot = new THREE.Group();
  hallGroup.add(exhibitsRoot);

  let certStations = [];
  let achPlatforms = [];

  const createSpotlightMesh = (colorHex) => {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.03,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.86, 2.7, 20, 1, true), mat);
    cone.position.y = 1.65;
    return { cone, mat };
  };

  const buildCertificationStation = (index, isStandby) => {
    const root = new THREE.Group();
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.78, 0.14, 24),
      steelMidMat
    );
    collar.position.y = 0.07;
    root.add(collar);

    const pedestalGroup = new THREE.Group();
    root.add(pedestalGroup);

    const baseShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.54, 0.68, 20),
      steelDarkMat
    );
    baseShaft.position.y = 0.34;
    pedestalGroup.add(baseShaft);

    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.54, 0.08, 24),
      brushedMat
    );
    plate.position.y = 0.72;
    pedestalGroup.add(plate);

    // Glass Display Enclosure
    const caseBaseY = 0.78;
    const mountPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.76, 0.06),
      certMountMat
    );
    mountPlate.position.set(0, caseBaseY + 0.44, -0.06);
    mountPlate.rotation.x = -0.14;
    pedestalGroup.add(mountPlate);

    // Subtle credential trim frame inside case (authentic placeholder frame, no fake cert text)
    const innerTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.62, 0.02),
      isStandby ? steelDarkMat : railAccentMat
    );
    innerTrim.position.set(0, caseBaseY + 0.44, -0.02);
    innerTrim.rotation.x = -0.14;
    pedestalGroup.add(innerTrim);

    // Hinged Glass Hood
    const hoodPivot = new THREE.Group();
    hoodPivot.position.set(0, caseBaseY + 0.88, -0.36);
    pedestalGroup.add(hoodPivot);

    const glassBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.92, 0.72),
      glassMat
    );
    glassBox.position.set(0, -0.44, 0.36);
    hoodPivot.add(glassBox);

    const topCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.06, 0.76),
      brushedMat
    );
    topCap.position.set(0, 0.02, 0.36);
    hoodPivot.add(topCap);

    const spot = createSpotlightMesh(0xe8e2d6);
    root.add(spot.cone);

    root.userData = { index, isStandby };
    exhibitsRoot.add(root);

    return {
      root,
      pedestalGroup,
      hoodPivot,
      spotMat: spot.mat,
      lift: 0,
      open: 0,
      light: 0,
      worldX: 0,
    };
  };

  const buildAchievementPlatform = (index, isStandby) => {
    const root = new THREE.Group();

    const baseRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 0.88, 0.14, 8),
      steelMidMat
    );
    baseRing.position.y = 0.07;
    root.add(baseRing);

    const piston = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.9, 12),
      brushedMat
    );
    piston.position.y = 0.32;
    root.add(piston);

    const platformGroup = new THREE.Group();
    root.add(platformGroup);

    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.72, 0.14, 8),
      steelDarkMat
    );
    deck.position.y = 0.54;
    platformGroup.add(deck);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.032, 8, 8),
      isStandby ? steelMidMat : railAccentMat
    );
    rim.rotation.x = Math.PI * 0.5;
    rim.position.y = 0.62;
    platformGroup.add(rim);

    // 3 radial locking clamps distinguishing Achievement platforms
    const clamps = [];
    const clampGeo = new THREE.BoxGeometry(0.1, 0.24, 0.14);
    for (let k = 0; k < 3; k += 1) {
      const a = (k / 3) * Math.PI * 2 + Math.PI * 0.16;
      const clampPivot = new THREE.Group();
      clampPivot.position.set(Math.cos(a) * 0.6, 0.58, Math.sin(a) * 0.6);
      clampPivot.rotation.y = -a;
      const clampArm = new THREE.Mesh(clampGeo, brushedMat);
      clampArm.position.y = 0.12;
      clampPivot.add(clampArm);
      platformGroup.add(clampPivot);
      clamps.push(clampPivot);
    }

    // Minimalist architectural crest monolith on pedestal
    const crest = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      isStandby ? steelMidMat : brushedMat
    );
    crest.position.y = 0.94;
    platformGroup.add(crest);

    const spot = createSpotlightMesh(0xead6b0);
    root.add(spot.cone);

    root.userData = { index, isStandby };
    exhibitsRoot.add(root);

    return {
      root,
      platformGroup,
      piston,
      clamps,
      crest,
      spotMat: spot.mat,
      lift: 0,
      open: 0,
      light: 0,
      worldX: 0,
    };
  };

  const rebuildExhibits = ({ certificationsCount = 0, achievementsCount = 0 }) => {
    while (exhibitsRoot.children.length > 0) {
      const child = exhibitsRoot.children[0];
      exhibitsRoot.remove(child);
      disposeGroupResources(child);
    }
    certStations = [];
    achPlatforms = [];

    const cCount = Math.max(0, certificationsCount | 0);
    const aCount = Math.max(0, achievementsCount | 0);

    if (cCount === 0) {
      certStations.push(buildCertificationStation(0, true));
    } else {
      for (let i = 0; i < cCount; i += 1) {
        certStations.push(buildCertificationStation(i, false));
      }
    }

    if (aCount === 0) {
      achPlatforms.push(buildAchievementPlatform(0, true));
    } else {
      for (let i = 0; i < aCount; i += 1) {
        achPlatforms.push(buildAchievementPlatform(i, false));
      }
    }
  };

  // ── 3. Exit Vault Door + Exit Corridor ─────────────────────────────────────
  const exitVault = buildVaultDoor(hallGroup);
  const exitCorridorFloor = new THREE.Mesh(
    new THREE.BoxGeometry(1, 0.12, 1.8),
    steelDarkMat
  );
  hallGroup.add(exitCorridorFloor);

  // ── Layout Metrics ─────────────────────────────────────────────────────────
  const layout = {
    hallWorldY: 0,
    hallFloorY: 0,
    corridorStartX: -7,
    entryDoorX: -3.2,
    hallCenterX: 0,
    exitDoorX: 3.4,
    exitDeepX: 6.2,
    hallScale: 1,
    isMobile: false,
  };

  const updateLayout = ({ m, width, hallWorldY, activeZone, activeIndex }) => {
    const isMobile = width < 700;
    const isTablet = width >= 700 && width < 1024;
    const hallScale = isMobile ? 0.68 : isTablet ? 0.84 : 1.0;

    layout.isMobile = isMobile;
    layout.hallScale = hallScale;
    layout.hallWorldY = hallWorldY;
    layout.hallFloorY = hallWorldY - ballRadius * 0.92;

    const halfW = m.halfWorldW;
    layout.corridorStartX = -halfW - ballRadius * 2.2;
    layout.entryDoorX = -halfW * (isMobile ? 0.78 : 0.72);
    layout.exitDoorX = halfW * (isMobile ? 0.78 : 0.74);
    layout.exitDeepX = halfW + ballRadius * 2.4;
    layout.hallCenterX = isMobile ? 0 : -halfW * 0.14;

    // Position Corridor Group
    corridorGroup.position.set(0, hallWorldY, 0);
    const corridorSpan = Math.max(1.2, layout.entryDoorX - layout.corridorStartX);
    corridorFloor.scale.set(corridorSpan, 1, 1);
    corridorFloor.position.set(layout.corridorStartX + corridorSpan * 0.5, -ballRadius - 0.06, 0);
    corridorRailFront.scale.set(corridorSpan, 1, 1);
    corridorRailFront.position.set(layout.corridorStartX + corridorSpan * 0.5, -ballRadius + 0.02, 0.72);
    corridorRailBack.scale.set(corridorSpan, 1, 1);
    corridorRailBack.position.set(layout.corridorStartX + corridorSpan * 0.5, -ballRadius + 0.02, -0.72);

    corridorArches.forEach((arch, i) => {
      const u = (i + 0.5) / corridorArches.length;
      arch.position.set(layout.corridorStartX + corridorSpan * u, 0, 0);
      arch.rotation.y = Math.PI * 0.5;
      arch.scale.setScalar(hallScale);
    });

    securityRings.forEach((ring, i) => {
      const u = 0.25 + i * 0.25;
      ring.position.set(layout.corridorStartX + corridorSpan * u, 0, 0);
      ring.scale.setScalar(hallScale);
    });

    entryVault.vaultRoot.position.set(layout.entryDoorX, 0, 0);
    entryVault.vaultRoot.scale.setScalar(hallScale);

    // Position Main Hall Group
    hallGroup.position.set(0, layout.hallFloorY, 0);
    const chamberW = Math.max(4, halfW * 2.15);
    deckMesh.scale.set(chamberW, 1, 1);
    deckMesh.position.set(0, -0.14, -0.3);
    deckTrackMesh.scale.set(chamberW, 1, 1);
    deckTrackMesh.position.set(0, 0.01, 0.45);

    hallArches.forEach((arch, i) => {
      arch.position.set(layout.hallCenterX, 0, -1.45 + i * 0.65);
      arch.scale.set(Math.max(1.0, halfW * 0.34), hallScale * 1.15, 1);
    });

    // Position Certification Stations (left-to-center zone) & Achievement Platforms (center-to-right zone)
    const safeMinX = layout.entryDoorX + 1.25 * hallScale;
    const safeMaxX = layout.exitDoorX - 1.25 * hallScale;
    const usableSpan = Math.max(2.2, safeMaxX - safeMinX);

    const layoutStations = (list, zoneStart, zoneEnd, zOffset) => {
      const n = list.length;
      if (n === 0) return;
      list.forEach((item, idx) => {
        const u = n === 1 ? 0.5 : idx / (n - 1);
        const targetX = zoneStart + (zoneEnd - zoneStart) * u;
        item.worldX = isMobile ? 0 : targetX;
        item.root.position.set(item.worldX, 0, zOffset);
        item.root.scale.setScalar(hallScale * (isMobile ? 0.92 : 0.85));
        // On mobile, show only the active zone's active exhibit cleanly to avoid clutter
        if (isMobile) {
          const isCert = list === certStations;
          const matchesZone =
            (isCert && activeZone === "certifications") ||
            (!isCert && activeZone === "achievements");
          item.root.visible = matchesZone && idx === clamp(activeIndex, 0, n - 1);
        } else {
          item.root.visible = true;
        }
      });
    };

    if (isMobile) {
      layoutStations(certStations, 0, 0, -0.52);
      layoutStations(achPlatforms, 0, 0, -0.52);
    } else {
      const midX = safeMinX + usableSpan * 0.48;
      layoutStations(certStations, safeMinX + 0.35, midX - 0.35, -0.68);
      layoutStations(achPlatforms, midX + 0.35, safeMaxX - 0.35, -0.68);
    }

    // Exit Vault Door + Exit Corridor
    exitVault.vaultRoot.position.set(layout.exitDoorX, ballRadius * 0.92, 0);
    exitVault.vaultRoot.scale.setScalar(hallScale);

    const exitSpan = Math.max(1.2, layout.exitDeepX - layout.exitDoorX);
    exitCorridorFloor.scale.set(exitSpan, 1, 1);
    exitCorridorFloor.position.set(layout.exitDoorX + exitSpan * 0.5, -0.06, 0);

    return layout;
  };

  const getTargetExhibitX = (zone, index) => {
    const list = zone === "achievements" ? achPlatforms : certStations;
    if (list.length === 0) return layout.hallCenterX;
    const clamped = clamp(index | 0, 0, list.length - 1);
    return list[clamped].worldX;
  };

  const applyVaultState = (vault, boltRetract, doorOpen, wheelSpin = 0) => {
    vault.bolts.forEach((bolt, i) => {
      const threshold = i / vault.bolts.length;
      const localRetract = clamp((boltRetract - threshold * 0.45) / 0.55, 0, 1);
      const a = bolt.userData.angle;
      const dist = 1.32 + localRetract * 0.36;
      bolt.position.set(0, Math.sin(a) * dist, Math.cos(a) * dist);
    });
    vault.hingePivot.rotation.y = doorOpen * Math.PI * 0.48;
    vault.doorWheel.rotation.x = wheelSpin;
  };

  const applyVisuals = ({
    dt,
    reducedMotion = false,
    entryRingSpin = 0,
    entryBoltRetract = 0,
    entryDoorOpen = 0,
    exitBoltRetract = 0,
    exitDoorOpen = 0,
    activeZone = "certifications",
    activeIndex = 0,
    exhibitsActive = false,
    dimFactor = 1,
  }) => {
    const speed = reducedMotion ? 16 : 6.5;
    const step = clamp(dt * speed, 0, 1);

    // Entry security rings counter-rotate
    securityRings.forEach((ring, i) => {
      const dir = i % 2 === 0 ? 1 : -1;
      ring.rotation.x = entryRingSpin * dir * (1 + i * 0.25);
    });

    applyVaultState(entryVault, entryBoltRetract, entryDoorOpen, entryBoltRetract * 2.4);
    applyVaultState(exitVault, exitBoltRetract, exitDoorOpen, exitBoltRetract * 2.4);

    // Animate Certification Mechanical Display Cases
    certStations.forEach((st, idx) => {
      const isFocused =
        exhibitsActive &&
        activeZone === "certifications" &&
        idx === activeIndex &&
        !st.root.userData.isStandby;

      const targetLift = isFocused ? 0.34 : 0;
      const targetOpen = isFocused ? 1 : 0;
      const targetLight = isFocused ? 0.24 * dimFactor : 0.03 * dimFactor;

      st.lift += (targetLift - st.lift) * step;
      st.open += (targetOpen - st.open) * step;
      st.light += (targetLight - st.light) * step;

      st.pedestalGroup.position.y = st.lift;
      st.hoodPivot.rotation.x = -st.open * 0.85;
      st.spotMat.opacity = st.light;
    });

    // Animate Achievement Hydraulic Recognition Platforms
    achPlatforms.forEach((pl, idx) => {
      const isFocused =
        exhibitsActive &&
        activeZone === "achievements" &&
        idx === activeIndex &&
        !pl.root.userData.isStandby;

      const targetLift = isFocused ? 0.38 : 0;
      const targetOpen = isFocused ? 1 : 0;
      const targetLight = isFocused ? 0.26 * dimFactor : 0.03 * dimFactor;

      pl.lift += (targetLift - pl.lift) * step;
      pl.open += (targetOpen - pl.open) * step;
      pl.light += (targetLight - pl.light) * step;

      pl.platformGroup.position.y = pl.lift;
      pl.piston.scale.y = 0.8 + pl.lift * 1.4;
      pl.piston.position.y = 0.25 + pl.lift * 0.45;
      pl.clamps.forEach((c) => {
        c.rotation.z = -pl.open * 0.65;
      });
      if (!reducedMotion && isFocused) {
        pl.crest.rotation.y += dt * 0.65;
      }
      pl.spotMat.opacity = pl.light;
    });
  };

  const dispose = () => {
    scene.remove(corridorGroup);
    scene.remove(hallGroup);
    disposeGroupResources(corridorGroup);
    disposeGroupResources(hallGroup);
    steelDarkMat.dispose();
    steelMidMat.dispose();
    brushedMat.dispose();
    railAccentMat.dispose();
    glassMat.dispose();
    certMountMat.dispose();
    vaultSealMat.dispose();
  };

  return {
    corridorGroup,
    hallGroup,
    rebuildExhibits,
    updateLayout,
    getTargetExhibitX,
    applyVisuals,
    dispose,
  };
}
