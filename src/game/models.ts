import * as THREE from 'three';
import type { FlowDirection } from './types';

function dirToAngleY(dir: FlowDirection): number {
  switch (dir) {
    case 'N':
      return 0;
    case 'E':
      return -Math.PI / 2;
    case 'S':
      return Math.PI;
    case 'W':
      return Math.PI / 2;
  }
}

export function createContactShadow(
  shadowTex: THREE.CanvasTexture,
  sizeX: number,
  sizeZ: number
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.45,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sizeX, sizeZ), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.015;
  return mesh;
}

export function createCuteTree(seed: number, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x8b5a2b,
    roughness: 0.9,
    metalness: 0.0,
  });
  const greens = [0x3ea85c, 0x4cc26a, 0x2e8f52, 0x62cf6c];
  const leafColor = greens[Math.abs(Math.floor(seed * 7)) % greens.length];
  const leafMat = new THREE.MeshStandardMaterial({
    color: leafColor,
    roughness: 0.72,
    metalness: 0.0,
    flatShading: true,
  });

  // 1. Root flare
  const root = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.12, 6), trunkMat);
  root.position.y = 0.06;
  root.castShadow = true;
  group.add(root);

  // 2. Main trunk
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.44, 6), trunkMat);
  trunk.position.y = 0.28;
  trunk.castShadow = true;
  group.add(trunk);

  // 3-5. Layered low-poly foliage puffs
  const mainPuff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), leafMat);
  mainPuff.position.set(0, 0.62, 0);
  mainPuff.scale.set(1.05, 0.95, 1.05);
  mainPuff.castShadow = true;
  group.add(mainPuff);

  const sidePuff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.19, 0), leafMat);
  sidePuff.position.set(0.16, 0.54, 0.08);
  sidePuff.castShadow = true;
  group.add(sidePuff);

  const topPuff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), leafMat);
  topPuff.position.set(-0.08, 0.80, -0.05);
  topPuff.castShadow = true;
  group.add(topPuff);

  group.scale.setScalar(scale * (0.9 + ((seed * 13) % 0.22)));
  return group;
}

export function createHouseModel(
  wallHex: number,
  roofHex: number,
  rotationY: number
): THREE.Group {
  const group = new THREE.Group();

  const plinthMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9 });
  const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofHex,
    roughness: 0.5,
    flatShading: true,
  });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x7c4a27, roughness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbfe6ff,
    roughness: 0.15,
    metalness: 0.25,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.7 });

  // Plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.12, 0.96), plinthMat);
  plinth.position.y = 0.06;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  // Body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.68, 0.86), wallMat);
  body.position.y = 0.46;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Gable pitched roof using ExtrudeGeometry
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.56, 0);
  roofShape.lineTo(0, 0.46);
  roofShape.lineTo(0.56, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 1.0,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -0.5);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 0.79;
  roof.castShadow = true;
  group.add(roof);

  // Door + cute awning
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.05), doorMat);
  door.position.set(-0.18, 0.29, 0.43);
  group.add(door);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.18), roofMat);
  awning.position.set(-0.18, 0.48, 0.49);
  awning.rotation.x = 0.25;
  awning.castShadow = true;
  group.add(awning);

  // Windows with trim
  for (const wx of [0.22]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.05), trimMat);
    frame.position.set(wx, 0.48, 0.43);
    group.add(frame);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.18, 0.06), glassMat);
    glass.position.set(wx, 0.48, 0.435);
    group.add(glass);
  }

  // Side windows
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.20, 0.24), glassMat);
    sw.position.set(side * 0.48, 0.48, 0);
    group.add(sw);
  }

  // Chimney accent
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.30, 0.14), plinthMat);
  chimney.position.set(0.26, 1.06, -0.2);
  chimney.castShadow = true;
  group.add(chimney);

  group.rotation.y = rotationY;
  return group;
}

export function createShophouseModel(
  wallHex: number,
  awningHex: number,
  rotationY: number
): THREE.Group {
  const group = new THREE.Group();

  const baseMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 });
  const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.72 });
  const awningMat = new THREE.MeshStandardMaterial({ color: awningHex, roughness: 0.55 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.15,
    metalness: 0.3,
  });

  // Base
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.12, 1.06), baseMat);
  base.position.y = 0.06;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Two-story body
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.32, 0.94), wallMat);
  body.position.y = 0.78;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Roof parapet
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 1.0), trimMat);
  parapet.position.y = 1.48;
  parapet.castShadow = true;
  group.add(parapet);

  // Rooftop AC unit
  const ac = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.18, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.4 })
  );
  ac.position.set(0.22, 1.62, -0.15);
  ac.castShadow = true;
  group.add(ac);

  // Shopfront glass
  const shopGlass = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.05), glassMat);
  shopGlass.position.set(0, 0.38, 0.47);
  group.add(shopGlass);

  // Awning canopy
  const awning = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.32), awningMat);
  awning.position.set(0, 0.66, 0.56);
  awning.rotation.x = 0.32;
  awning.castShadow = true;
  group.add(awning);

  // Upper floor windows + balcony ledge
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.16), trimMat);
  ledge.position.set(0, 0.88, 0.52);
  group.add(ledge);

  for (const wx of [-0.26, 0.26]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.30, 0.06), glassMat);
    win.position.set(wx, 1.12, 0.47);
    group.add(win);
  }

  group.rotation.y = rotationY;
  return group;
}

export function createMarketModel(rotationY: number): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.85 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 });
  const tentA = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6, flatShading: true });
  const tentB = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.6, flatShading: true });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.1, 1.18), baseMat);
  base.position.y = 0.05;
  base.receiveShadow = true;
  group.add(base);

  // 4 corner posts
  for (const px of [-0.46, 0.46]) {
    for (const pz of [-0.46, 0.46]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.68, 6), pillarMat);
      post.position.set(px, 0.44, pz);
      post.castShadow = true;
      group.add(post);
    }
  }

  // Striped low-poly market canopy
  for (let i = 0; i < 4; i++) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.12, 1.18),
      i % 2 === 0 ? tentA : tentB
    );
    stripe.position.set(-0.48 + i * 0.32, 0.82, 0);
    stripe.castShadow = true;
    group.add(stripe);
  }

  // Top pyramid peak
  const peak = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.34, 4), tentA);
  peak.rotation.y = Math.PI / 4;
  peak.position.y = 1.04;
  peak.castShadow = true;
  group.add(peak);

  // Produce stalls
  const crateColors = [0xef4444, 0x22c55e, 0xeab308];
  for (let i = 0; i < 3; i++) {
    const stall = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.24, 0.48),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 })
    );
    stall.position.set(-0.32 + i * 0.32, 0.22, 0.05);
    stall.castShadow = true;
    group.add(stall);

    const produce = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.1, 0.4),
      new THREE.MeshStandardMaterial({ color: crateColors[i], roughness: 0.65 })
    );
    produce.position.set(-0.32 + i * 0.32, 0.38, 0.05);
    group.add(produce);
  }

  group.rotation.y = rotationY;
  return group;
}

export function createSchoolModel(): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.48, flatShading: true });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.18, metalness: 0.3 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.14, 1.12), baseMat);
  base.position.y = 0.07;
  base.receiveShadow = true;
  group.add(base);

  const main = new THREE.Mesh(new THREE.BoxGeometry(1.14, 1.1, 0.94), wallMat);
  main.position.y = 0.69;
  main.castShadow = true;
  main.receiveShadow = true;
  group.add(main);

  // Sloped blue school roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.88, 0.46, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.06, 1, 0.92);
  roof.position.y = 1.47;
  roof.castShadow = true;
  group.add(roof);

  // Clock tower turret
  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.34), wallMat);
  tower.position.set(0, 1.66, 0.12);
  tower.castShadow = true;
  group.add(tower);

  const clock = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.05, 16),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
  );
  clock.rotation.x = Math.PI / 2;
  clock.position.set(0, 1.69, 0.30);
  group.add(clock);

  const bellRoof = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.24, 4), accentMat);
  bellRoof.rotation.y = Math.PI / 4;
  bellRoof.position.set(0, 1.98, 0.12);
  bellRoof.castShadow = true;
  group.add(bellRoof);

  // Two rows of windows
  for (const wy of [0.56, 0.96]) {
    for (const wx of [-0.34, 0, 0.34]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.05), glassMat);
      win.position.set(wx, wy, 0.48);
      group.add(win);
    }
  }

  return group;
}

export function createOfficeTowerModel(wallHex: number, heightScale = 1): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.78 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.45, metalness: 0.18 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.12,
    metalness: 0.55,
    emissive: 0x0284c7,
    emissiveIntensity: 0.1,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 });

  const h = 1.65 + heightScale * 0.72;

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.18, 1.16), baseMat);
  base.position.y = 0.09;
  base.receiveShadow = true;
  base.castShadow = true;
  group.add(base);

  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.96, h, 0.96), bodyMat);
  tower.position.y = 0.18 + h / 2;
  tower.castShadow = true;
  tower.receiveShadow = true;
  group.add(tower);

  // Ribbon glass bands
  const floors = Math.floor(h / 0.36);
  for (let i = 0; i < floors; i++) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.99, 0.18, 0.99), glassMat);
    band.position.y = 0.46 + i * 0.35;
    group.add(band);
  }

  // Crown + antenna
  const crown = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.2, 0.76), trimMat);
  crown.position.y = 0.18 + h + 0.1;
  crown.castShadow = true;
  group.add(crown);

  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.035, 0.45, 6),
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.3 })
  );
  mast.position.set(0.18, 0.18 + h + 0.4, -0.15);
  group.add(mast);

  return group;
}

export function createDrainModel(isBlocked: boolean): {
  group: THREE.Group;
  marker?: THREE.Object3D;
  swirl?: THREE.Mesh;
} {
  const group = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: isBlocked ? 0x64748b : 0x334155,
    metalness: 0.65,
    roughness: 0.38,
  });

  // Outer grate frame flush with road top
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 0.56), frameMat);
  frame.position.y = 0.02;
  frame.receiveShadow = true;
  group.add(frame);

  // Dark shaft interior
  const pit = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.045, 0.44),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.95 })
  );
  pit.position.y = 0.021;
  group.add(pit);

  // Steel grate bars
  for (let i = -1; i <= 1; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.05), frameMat);
    bar.position.set(0, 0.024, i * 0.12);
    group.add(bar);
  }

  if (isBlocked) {
    // Pile of leaves, twigs & trash bags blocking the drain
    const debrisColors = [0xd97706, 0x92400e, 0xca8a04, 0x57534e];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const blob = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.095 + (i % 2) * 0.03, 0),
        new THREE.MeshStandardMaterial({
          color: debrisColors[i % debrisColors.length],
          roughness: 0.92,
          flatShading: true,
        })
      );
      blob.position.set(Math.cos(ang) * 0.11, 0.075 + (i % 3) * 0.025, Math.sin(ang) * 0.11);
      blob.castShadow = true;
      group.add(blob);
    }

    // Floating cute orange warning marker (gentle vertical bobbing in engine)
    const marker = new THREE.Group();
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.34, 4),
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        roughness: 0.4,
        emissive: 0xea580c,
        emissiveIntensity: 0.25,
      })
    );
    cone.rotation.x = Math.PI;
    cone.position.y = 0.05;
    marker.add(cone);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.032, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xfb923c })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.05;
    marker.add(ring);

    marker.position.y = 0.65;
    group.add(marker);
    return { group, marker };
  }

  // Clear drain suction ring
  const swirl = new THREE.Mesh(
    new THREE.RingGeometry(0.12, 0.27, 20),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  swirl.rotation.x = -Math.PI / 2;
  swirl.position.y = 0.06;
  group.add(swirl);

  return { group, swirl };
}

export function createRetentionPondModel(): {
  group: THREE.Group;
  waterMesh: THREE.Mesh;
} {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.55 });
  const bedMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.92 });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.7,
    roughness: 0.35,
  });

  // Outer stone coping wall (4 raised border edges to look recessed)
  const wallH = 0.16;
  const sideLen = 1.18;
  const thick = 0.12;
  const positions: Array<[number, number, number, number]> = [
    [0, -0.53, sideLen, thick],
    [0, 0.53, sideLen, thick],
    [-0.53, 0, thick, sideLen - thick * 2],
    [0.53, 0, thick, sideLen - thick * 2],
  ];
  for (const [px, pz, sx, sz] of positions) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(sx, wallH, sz), stoneMat);
    wall.position.set(px, wallH / 2, pz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
  }

  // Teal accent cap strips
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.03, 0.14), rimMat);
  cap.position.set(0, wallH + 0.015, 0.53);
  group.add(cap);
  const capBack = cap.clone();
  capBack.position.z = -0.53;
  group.add(capBack);

  // Dark teal bottom bed
  const bed = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.04, 0.98), bedMat);
  bed.position.y = 0.02;
  bed.receiveShadow = true;
  group.add(bed);

  // Intake drain grill on one corner
  const grate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.06), steelMat);
  grate.position.set(-0.26, 0.1, -0.45);
  group.add(grate);

  // Cute safety bollard posts
  for (const px of [-0.52, 0.52]) {
    for (const pz of [-0.52, 0.52]) {
      const bollard = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.045, 0.24, 6),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.45 })
      );
      bollard.position.set(px, 0.26, pz);
      bollard.castShadow = true;
      group.add(bollard);
    }
  }

  // Rising water plane inside retention pond
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    roughness: 0.15,
    metalness: 0.05,
    transparent: true,
    opacity: 0.84,
    clearcoat: 0.8,
  });
  const waterMesh = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.1, 0.94), waterMat);
  waterMesh.position.y = 0.06;
  group.add(waterMesh);

  return { group, waterMesh };
}

export function createWaterPumpModel(targetDir: FlowDirection): {
  group: THREE.Group;
  rotor: THREE.Object3D;
} {
  const group = new THREE.Group();

  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.35,
    metalness: 0.22,
  });
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.42,
    metalness: 0.15,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.35,
    metalness: 0.72,
  });
  const hoseMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.5,
    metalness: 0.05,
  });

  // Wheeled platform base
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.09, 0.42), steelMat);
  deck.position.y = 0.14;
  deck.castShadow = true;
  group.add(deck);

  for (const wx of [-0.18, 0.18]) {
    for (const wz of [-0.21, 0.21]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10), steelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.08, wz);
      wheel.castShadow = true;
      group.add(wheel);
    }
  }

  // Pump motor housing
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.3, 0.28), yellowMat);
  body.position.set(-0.04, 0.33, 0);
  body.castShadow = true;
  group.add(body);

  // Cylinder pressure turbine
  const turbine = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 12), redMat);
  turbine.rotation.z = Math.PI / 2;
  turbine.position.set(0.18, 0.3, 0);
  turbine.castShadow = true;
  group.add(turbine);

  // Rotating beacon / impeller indicator on top
  const rotor = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 8), steelMat);
  rotor.add(hub);
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.04, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35 })
  );
  blade.position.y = 0.07;
  rotor.add(blade);
  rotor.position.set(-0.04, 0.54, 0);
  group.add(rotor);

  // Curved discharge pipe arcing toward -Z (rotated to targetDir)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.38, -0.1),
    new THREE.Vector3(0.0, 0.56, -0.28),
    new THREE.Vector3(0.0, 0.38, -0.52),
  ]);
  const pipe = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.055, 8, false), hoseMat);
  pipe.castShadow = true;
  group.add(pipe);

  group.rotation.y = dirToAngleY(targetDir);
  return { group, rotor };
}

export function createSlopeOverlay(
  arrowTex: THREE.CanvasTexture,
  slopeDir: FlowDirection
): THREE.Group {
  const group = new THREE.Group();

  // Subtle raised chevron decal flush on top of asphalt
  const mat = new THREE.MeshBasicMaterial({
    map: arrowTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), mat);
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.035;
  group.add(plane);

  // Bright cyan curb gutter strips on both sides
  const gutterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.35,
    metalness: 0.25,
  });
  const leftGutter = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 1.05), gutterMat);
  leftGutter.position.set(-0.48, 0.025, 0);
  group.add(leftGutter);
  const rightGutter = leftGutter.clone();
  rightGutter.position.x = 0.48;
  group.add(rightGutter);

  group.rotation.y = dirToAngleY(slopeDir);
  return group;
}

export function createMiniCarModel(colorHex: number): {
  group: THREE.Group;
  hazardLights: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.35,
    metalness: 0.15,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.4,
    metalness: 0.05,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.12,
    metalness: 0.55,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.9,
  });

  // Main chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.56), bodyMat);
  chassis.position.y = 0.13;
  chassis.castShadow = true;
  group.add(chassis);

  // Cute rounded-ish cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.13, 0.32), cabinMat);
  cabin.position.set(0, 0.26, -0.03);
  cabin.castShadow = true;
  group.add(cabin);

  // Windshield strip
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.295, 0.08, 0.26), windowMat);
  glass.position.set(0, 0.255, -0.03);
  group.add(glass);

  // 4 wheels
  for (const wx of [-0.16, 0.16]) {
    for (const wz of [-0.17, 0.17]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 10), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.065, wz);
      group.add(wheel);
    }
  }

  // Headlights
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  for (const hx of [-0.1, 0.1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.03), headMat);
    hl.position.set(hx, 0.14, 0.285);
    group.add(hl);
  }

  // Rear hazard lights (glow when stuck in deep flood)
  const hazardLights: THREE.Mesh[] = [];
  for (const hx of [-0.1, 0.1]) {
    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.05, 0.03),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    tl.position.set(hx, 0.14, -0.285);
    group.add(tl);
    hazardLights.push(tl);
  }

  return { group, hazardLights };
}

export function createCloudModel(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.92,
    metalness: 0.0,
    flatShading: true,
  });

  const puffs: Array<[number, number, number, number]> = [
    [0, 0.1, 0, 0.95],
    [-0.78, -0.08, 0.05, 0.72],
    [0.82, -0.06, -0.06, 0.74],
    [-0.36, 0.38, 0.18, 0.62],
    [0.38, 0.32, -0.15, 0.58],
  ];

  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat);
    m.position.set(x, y, z);
    m.scale.set(1.15, 0.78, 0.92);
    group.add(m);
  }

  group.scale.setScalar(scale);
  return group;
}
