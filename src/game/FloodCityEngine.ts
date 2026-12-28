import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  createCloudModel,
  createContactShadow,
  createCuteTree,
  createDrainModel,
  createHouseModel,
  createMarketModel,
  createMiniCarModel,
  createOfficeTowerModel,
  createRetentionPondModel,
  createSchoolModel,
  createShophouseModel,
  createSlopeOverlay,
  createWaterPumpModel,
} from './models';
import { dirOffset, FloodSimulation } from './simulation';
import { createProceduralTextureSet, type ProceduralTextureSet } from './textures';
import type {
  ActionFeedback,
  CarRoute,
  HudSnapshot,
  LevelConfig,
  ScoreBreakdown,
  TileState,
  ToolId,
} from './types';

const TILE_SIZE = 1.45;

// Pre-allocated math helpers (Zero GC inside render loop)
const _tmpVec = new THREE.Vector3();
const _tmpVec2 = new THREE.Vector3();
const _skyStorm = new THREE.Color(0x88a8c4);
const _skyClear = new THREE.Color(0xa6dcf5);
const _skyTarget = new THREE.Color();
const _cloudStorm = new THREE.Color(0xb8c5d6);
const _cloudClear = new THREE.Color(0xffffff);
const _cloudTarget = new THREE.Color();

interface TileVisual {
  tile: TileState;
  hitMesh: THREE.Mesh;
  waterMesh?: THREE.Mesh;
  drainGroup?: THREE.Group;
  drainMarker?: THREE.Object3D;
  drainSwirl?: THREE.Mesh;
  pondGroup?: THREE.Group;
  pondWater?: THREE.Mesh;
  pumpGroup?: THREE.Group;
  pumpRotor?: THREE.Object3D;
  slopeGroup?: THREE.Group;
  propGroup?: THREE.Group;
  displayedWater: number;
  displayedPondFill: number;
}

interface CarRuntime {
  route: CarRoute;
  group: THREE.Group;
  hazardLights: THREE.Mesh[];
  segmentIndex: number;
  segmentProgress: number;
  currentSpeed: number;
}

interface SplashDrop {
  mesh: THREE.Mesh;
  origin: THREE.Vector3;
  dir: THREE.Vector3;
  phase: number;
  speed: number;
}

interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onFeedback: (feedback: ActionFeedback) => void;
  onLevelEnd: (result: ScoreBreakdown) => void;
}

export class FloodCityEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private sound: SoundEngine;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: ProceduralTextureSet;

  private worldGroup: THREE.Group;
  private envGroup: THREE.Group;
  private clouds: THREE.Group[] = [];
  private cloudMaterials: THREE.MeshStandardMaterial[] = [];

  private rainPoints!: THREE.LineSegments;
  private rainPositions!: Float32Array;
  private rainCount = 340;

  private tileVisuals: TileVisual[] = [];
  private hitMeshes: THREE.Mesh[] = [];
  private cars: CarRuntime[] = [];
  private splashDrops: SplashDrop[] = [];

  private hoverRing!: THREE.Mesh;
  private hoverMat!: THREE.MeshBasicMaterial;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private lastRaycastTime = 0;

  private sim: FloodSimulation | null = null;
  private currentLevel: LevelConfig | null = null;
  private activeTool: ToolId = 'clear_drain';
  private interactive = false;
  private attractMode = true;

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private hudTimer = 0;
  private feedbackCounter = 0;

  private cameraLerpActive = false;
  private camGoalPos = new THREE.Vector3();
  private camGoalTarget = new THREE.Vector3();

  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private splashGeo = new THREE.SphereGeometry(0.042, 6, 5);
  private splashMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.85,
  });

  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onResizeBound: () => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks, sound: SoundEngine) {
    this.container = container;
    this.callbacks = callbacks;
    this.sound = sound;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bcce6);
    this.scene.fog = new THREE.FogExp2(0x9bcce6, 0.018);

    // Procedural Studio Environment (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || 1280) / Math.max(1, container.clientHeight || 720),
      0.5,
      160
    );
    this.camera.position.set(10, 10.5, 11.5);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.minPolarAngle = Math.PI * 0.16;
    this.controls.minDistance = 5.8;
    this.controls.maxDistance = 26;
    this.controls.enablePan = true;
    this.controls.addEventListener('start', () => {
      this.cameraLerpActive = false;
    });

    this.textures = createProceduralTextureSet(this.renderer.capabilities.getMaxAnisotropy());
    this.worldGroup = new THREE.Group();
    this.envGroup = new THREE.Group();
    this.scene.add(this.envGroup);
    this.scene.add(this.worldGroup);

    this.setupLighting();
    this.setupSurroundingLandscape();
    this.setupHoverIndicator();
    this.setupRain();
    this.setupClouds();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Dedicated raycast layer 1 for clickable grid proxies
    this.raycaster.layers.set(1);

    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onResizeBound = this.handleResize.bind(this);
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
    };
    this.onContextRestoredBound = () => {
      this.handleResize();
    };

    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointermove', this.onPointerMoveBound);
    canvas.addEventListener('pointerdown', this.onPointerDownBound);
    canvas.addEventListener('pointerup', this.onPointerUpBound);
    canvas.addEventListener('webglcontextlost', this.onContextLostBound);
    canvas.addEventListener('webglcontextrestored', this.onContextRestoredBound);
    window.addEventListener('resize', this.onResizeBound);

    this.lastTime = performance.now();
    this.tick();
  }

  private setupLighting(): void {
    // Cool sky / lush grass ground hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(0xcbe8ff, 0x76b865, 0.85);
    this.scene.add(this.hemiLight);

    // Warm ivory directional sun/key light
    this.keyLight = new THREE.DirectionalLight(0xfff4d9, 1.55);
    this.keyLight.position.set(14, 22, 12);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 55;
    const d = 14;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.03;
    this.scene.add(this.keyLight);

    // Subtle cool rim backlight for crisp low-poly silhouette separation
    const rim = new THREE.DirectionalLight(0x9bd7ff, 0.55);
    rim.position.set(-14, 10, -14);
    this.scene.add(rim);
  }

  private setupSurroundingLandscape(): void {
    // Continuous rolling meadow terrain extending far past the playable town into horizon fog
    const meadow = new THREE.Mesh(
      new THREE.CylinderGeometry(58, 62, 1.2, 40),
      new THREE.MeshStandardMaterial({ color: 0x86c978, roughness: 0.94, metalness: 0.0 })
    );
    meadow.position.y = -0.78;
    meadow.receiveShadow = true;
    this.envGroup.add(meadow);

    // Gentle low-poly distant hills framing the outdoor horizon
    const hillMatA = new THREE.MeshStandardMaterial({
      color: 0x72ba6c,
      roughness: 0.92,
      flatShading: true,
    });
    const hillMatB = new THREE.MeshStandardMaterial({
      color: 0x66ad64,
      roughness: 0.95,
      flatShading: true,
    });

    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + 0.15;
      const dist = 20 + (i % 3) * 6;
      const radius = 5.5 + (i % 4) * 2.1;
      const hill = new THREE.Mesh(
        new THREE.ConeGeometry(radius, 3.6 + (i % 3) * 1.8, 7),
        i % 2 === 0 ? hillMatA : hillMatB
      );
      hill.position.set(Math.cos(ang) * dist, 1.1, Math.sin(ang) * dist);
      hill.rotation.y = ang;
      this.envGroup.add(hill);
    }

    // Perimeter low-poly tree groves around outer meadow
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const dist = 11.8 + (i % 3) * 2.1;
      const tree = createCuteTree(i + 3, 1.15);
      tree.position.set(Math.cos(ang) * dist, -0.18, Math.sin(ang) * dist);
      this.envGroup.add(tree);
    }
  }

  private setupHoverIndicator(): void {
    this.hoverMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.hoverRing = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.68, 4), this.hoverMat);
    this.hoverRing.rotation.x = -Math.PI / 2;
    this.hoverRing.rotation.z = Math.PI / 4;
    this.hoverRing.position.y = 0.08;
    this.hoverRing.visible = false;
    this.scene.add(this.hoverRing);
  }

  private setupRain(): void {
    this.rainPositions = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      this.resetRainDrop(i, true);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.55,
    });
    this.rainPoints = new THREE.LineSegments(geo, mat);
    this.rainPoints.frustumCulled = false;
    this.scene.add(this.rainPoints);
  }

  private resetRainDrop(i: number, randomHeight = false): void {
    const spread = 16;
    const x = (Math.random() - 0.5) * spread;
    const z = (Math.random() - 0.5) * spread;
    const y = randomHeight ? Math.random() * 11 : 9.5 + Math.random() * 2.5;
    const idx = i * 6;
    this.rainPositions[idx] = x;
    this.rainPositions[idx + 1] = y;
    this.rainPositions[idx + 2] = z;
    this.rainPositions[idx + 3] = x - 0.09;
    this.rainPositions[idx + 4] = y - 0.62;
    this.rainPositions[idx + 5] = z + 0.04;
  }

  private setupClouds(): void {
    const positions: Array<[number, number, number, number]> = [
      [-6.5, 8.2, -5.2, 1.35],
      [1.2, 8.8, -6.5, 1.5],
      [6.8, 8.0, -3.6, 1.2],
      [-4.2, 8.5, 4.8, 1.15],
      [5.6, 8.6, 5.2, 1.25],
    ];

    for (const [x, y, z, s] of positions) {
      const c = createCloudModel(s);
      c.position.set(x, y, z);
      c.userData.baseX = x;
      c.userData.phase = Math.random() * Math.PI * 2;
      c.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (!this.cloudMaterials.includes(mat)) {
            this.cloudMaterials.push(mat);
          }
        }
      });
      this.clouds.push(c);
      this.scene.add(c);
    }
  }

  private gridToWorld(x: number, z: number, level: LevelConfig): [number, number] {
    const wx = (x - (level.width - 1) / 2) * TILE_SIZE;
    const wz = (z - (level.height - 1) / 2) * TILE_SIZE;
    return [wx, wz];
  }

  public loadLevel(level: LevelConfig, startPlaying: boolean): void {
    this.currentLevel = level;
    this.sim = new FloodSimulation(level);
    this.interactive = startPlaying;
    this.attractMode = !startPlaying;
    this.hoverRing.visible = false;

    this.clearWorld();
    this.buildLevelMeshes(level, this.sim);

    this.camGoalPos.set(level.cameraPos[0], level.cameraPos[1], level.cameraPos[2]);
    this.camGoalTarget.set(
      level.cameraTarget[0],
      level.cameraTarget[1],
      level.cameraTarget[2]
    );
    this.cameraLerpActive = true;

    if (startPlaying) {
      this.sim.paused = false;
      this.callbacks.onHudUpdate(this.sim.getHudSnapshot());
    } else {
      this.sim.paused = true;
    }
  }

  public setInteractiveMode(interactive: boolean, attractMode: boolean): void {
    this.interactive = interactive;
    this.attractMode = attractMode;
    if (this.sim) {
      this.sim.paused = !interactive;
    }
    if (!interactive) {
      this.hoverRing.visible = false;
    }
    if (interactive && this.sim) {
      this.callbacks.onHudUpdate(this.sim.getHudSnapshot());
    }
  }

  public setPaused(paused: boolean): void {
    if (this.sim && this.interactive) {
      this.sim.paused = paused;
      this.callbacks.onHudUpdate(this.sim.getHudSnapshot());
    }
  }

  public setActiveTool(tool: ToolId): void {
    this.activeTool = tool;
  }

  public resetCamera(): void {
    if (!this.currentLevel) return;
    this.camGoalPos.set(
      this.currentLevel.cameraPos[0],
      this.currentLevel.cameraPos[1],
      this.currentLevel.cameraPos[2]
    );
    this.camGoalTarget.set(
      this.currentLevel.cameraTarget[0],
      this.currentLevel.cameraTarget[1],
      this.currentLevel.cameraTarget[2]
    );
    this.cameraLerpActive = true;
  }

  private clearWorld(): void {
    while (this.worldGroup.children.length > 0) {
      const child = this.worldGroup.children[0];
      this.worldGroup.remove(child);
    }
    this.tileVisuals = [];
    this.hitMeshes = [];
    this.cars = [];
    this.splashDrops = [];
  }

  private buildLevelMeshes(level: LevelConfig, sim: FloodSimulation): void {
    // Town board base plinth sitting flush in the meadow
    const boardW = level.width * TILE_SIZE + 0.55;
    const boardD = level.height * TILE_SIZE + 0.55;
    const basePlinth = new THREE.Mesh(
      new THREE.BoxGeometry(boardW, 0.52, boardD),
      new THREE.MeshStandardMaterial({ color: 0xe7dfd2, roughness: 0.88 })
    );
    basePlinth.position.y = -0.34;
    basePlinth.receiveShadow = true;
    this.worldGroup.add(basePlinth);

    const tileGeo = new THREE.BoxGeometry(TILE_SIZE - 0.02, 0.16, TILE_SIZE - 0.02);
    const canalBedGeo = new THREE.BoxGeometry(TILE_SIZE, 0.12, TILE_SIZE);
    const canalWaterGeo = new THREE.PlaneGeometry(TILE_SIZE, TILE_SIZE);
    const roadWaterGeo = new THREE.BoxGeometry(TILE_SIZE - 0.16, 0.3, TILE_SIZE - 0.16);
    const hitGeo = new THREE.PlaneGeometry(TILE_SIZE, TILE_SIZE);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    const canalBedMat = new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.9 });
    const canalWaterMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      map: this.textures.canalWater,
      roughness: 0.18,
      metalness: 0.08,
      transparent: true,
      opacity: 0.88,
      clearcoat: 0.6,
    });

    for (const tile of sim.tiles) {
      const [wx, wz] = this.gridToWorld(tile.x, tile.z, level);
      const group = new THREE.Group();
      group.position.set(wx, 0, wz);
      this.worldGroup.add(group);

      // Invisible raycast proxy strictly on layer 1
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.rotation.x = -Math.PI / 2;
      hitMesh.position.y = 0.08;
      hitMesh.layers.set(1);
      group.add(hitMesh);

      const visual: TileVisual = {
        tile,
        hitMesh,
        displayedWater: tile.waterLevel,
        displayedPondFill: tile.pondFill,
      };
      hitMesh.userData.visual = visual;
      this.hitMeshes.push(hitMesh);
      this.tileVisuals.push(visual);

      if (tile.kind === 'canal') {
        const bed = new THREE.Mesh(canalBedGeo, canalBedMat);
        bed.position.y = -0.22;
        bed.receiveShadow = true;
        group.add(bed);

        const water = new THREE.Mesh(canalWaterGeo, canalWaterMat);
        water.rotation.x = -Math.PI / 2;
        water.position.y = -0.05;
        group.add(water);
        continue;
      }

      if (tile.kind === 'road') {
        const roadTex = this.textures.roadMaskCache.get(tile.roadMask) ?? this.textures.grass;
        const roadMat = new THREE.MeshStandardMaterial({
          map: roadTex,
          roughness: 0.78,
          metalness: 0.04,
        });
        const slab = new THREE.Mesh(tileGeo, roadMat);
        slab.position.y = -0.08;
        slab.receiveShadow = true;
        group.add(slab);

        // Dynamic translucent puddle water mesh covering the road tile
        const wMat = new THREE.MeshPhysicalMaterial({
          color: 0x0ea5e9,
          roughness: 0.14,
          metalness: 0.06,
          transparent: true,
          opacity: 0.0,
          clearcoat: 0.75,
        });
        const waterMesh = new THREE.Mesh(roadWaterGeo, wMat);
        waterMesh.position.y = 0.01;
        waterMesh.scale.y = 0.01;
        waterMesh.visible = false;
        group.add(waterMesh);
        visual.waterMesh = waterMesh;

        if (tile.hasDrain) {
          const built = createDrainModel(tile.drainBlocked);
          group.add(built.group);
          visual.drainGroup = built.group;
          visual.drainMarker = built.marker;
          visual.drainSwirl = built.swirl;
        }
        continue;
      }

      // Grass / Park / Plaza / Building base
      const topMap =
        tile.kind === 'park'
          ? this.textures.park
          : tile.kind === 'plaza'
            ? this.textures.plaza
            : this.textures.grass;
      const baseMat = new THREE.MeshStandardMaterial({
        map: topMap,
        roughness: 0.88,
        metalness: 0.0,
      });
      const slab = new THREE.Mesh(tileGeo, baseMat);
      slab.position.y = -0.04;
      slab.receiveShadow = true;
      group.add(slab);

      const propGroup = new THREE.Group();
      propGroup.position.y = 0.04;
      group.add(propGroup);
      visual.propGroup = propGroup;

      const facingRot = this.pickFacingRotation(tile, sim);

      if (tile.kind === 'house') {
        propGroup.add(createContactShadow(this.textures.contactShadow, 1.25, 1.2));
        propGroup.add(createHouseModel(tile.buildingColor, tile.roofColor, facingRot));
      } else if (tile.kind === 'shophouse') {
        propGroup.add(createContactShadow(this.textures.contactShadow, 1.32, 1.25));
        propGroup.add(createShophouseModel(tile.buildingColor, tile.roofColor, facingRot));
      } else if (tile.kind === 'market') {
        propGroup.add(createContactShadow(this.textures.contactShadow, 1.35, 1.35));
        propGroup.add(createMarketModel(facingRot));
      } else if (tile.kind === 'school') {
        propGroup.add(createContactShadow(this.textures.contactShadow, 1.38, 1.26));
        propGroup.add(createSchoolModel());
      } else if (tile.kind === 'office') {
        propGroup.add(createContactShadow(this.textures.contactShadow, 1.34, 1.34));
        propGroup.add(createOfficeTowerModel(tile.buildingColor, (tile.variant % 3) * 0.45));
      } else if (tile.kind === 'park') {
        // Place cute trees along outer corners so the center clearly invites a retention pond
        const t1 = createCuteTree(tile.variant, 0.82);
        t1.position.set(-0.42, 0, -0.38);
        propGroup.add(t1);
        const t2 = createCuteTree(tile.variant + 5, 0.72);
        t2.position.set(0.4, 0, 0.36);
        propGroup.add(t2);
      } else if (tile.kind === 'grass' && tile.treeCount > 0) {
        const t1 = createCuteTree(tile.variant + 2, 0.88);
        t1.position.set(0.18, 0, -0.18);
        propGroup.add(t1);
      }
    }

    // Build adorable mini cars driving along road routes
    for (const route of level.carRoutes) {
      if (route.waypoints.length < 2) continue;
      const carBuilt = createMiniCarModel(route.color);
      const [sx, sz] = this.gridToWorld(route.waypoints[0][0], route.waypoints[0][1], level);
      carBuilt.group.position.set(sx, 0.01, sz);
      this.worldGroup.add(carBuilt.group);
      this.cars.push({
        route,
        group: carBuilt.group,
        hazardLights: carBuilt.hazardLights,
        segmentIndex: 0,
        segmentProgress: Math.random() * 0.4,
        currentSpeed: route.speed,
      });
    }
  }

  private pickFacingRotation(tile: TileState, sim: FloodSimulation): number {
    const s = sim.getTile(tile.x, tile.z + 1);
    if (s && s.kind === 'road') return 0;
    const n = sim.getTile(tile.x, tile.z - 1);
    if (n && n.kind === 'road') return Math.PI;
    const e = sim.getTile(tile.x + 1, tile.z);
    if (e && e.kind === 'road') return Math.PI / 2;
    const w = sim.getTile(tile.x - 1, tile.z);
    if (w && w.kind === 'road') return -Math.PI / 2;
    return 0;
  }

  private rebuildTileAttachment(visual: TileVisual, toolId: ToolId): void {
    const parent = visual.hitMesh.parent as THREE.Group;

    if (toolId === 'clear_drain') {
      if (visual.drainGroup) {
        parent.remove(visual.drainGroup);
        visual.drainGroup = undefined;
        visual.drainMarker = undefined;
        visual.drainSwirl = undefined;
      }
      const built = createDrainModel(false);
      parent.add(built.group);
      visual.drainGroup = built.group;
      visual.drainSwirl = built.swirl;
    }

    if (toolId === 'retention_pond') {
      if (visual.propGroup) {
        visual.propGroup.visible = false;
      }
      const built = createRetentionPondModel();
      built.group.position.y = 0.04;
      parent.add(built.group);
      visual.pondGroup = built.group;
      visual.pondWater = built.waterMesh;
    }

    if (toolId === 'water_pump') {
      const built = createWaterPumpModel(visual.tile.pumpTargetDir);
      built.group.position.set(0.28, 0.03, 0.25);
      parent.add(built.group);
      visual.pumpGroup = built.group;
      visual.pumpRotor = built.rotor;

      // Spawn animated arcing water spray droplets toward target direction
      const [ox, oz] = dirOffset(visual.tile.pumpTargetDir);
      const origin = new THREE.Vector3(
        parent.position.x + 0.28 + ox * 0.45,
        0.4,
        parent.position.z + 0.25 + oz * 0.45
      );
      for (let i = 0; i < 6; i++) {
        const drop = new THREE.Mesh(this.splashGeo, this.splashMat);
        this.worldGroup.add(drop);
        this.splashDrops.push({
          mesh: drop,
          origin: origin.clone(),
          dir: new THREE.Vector3(ox, 0, oz),
          phase: i / 6,
          speed: 1.5,
        });
      }
    }

    if (toolId === 'road_slope') {
      const overlay = createSlopeOverlay(this.textures.slopeArrow, visual.tile.slopeDir);
      parent.add(overlay);
      visual.slopeGroup = overlay;
    }
  }

  private updateHoverVisual(now: number): void {
    if (!this.interactive || !this.sim) {
      this.hoverRing.visible = false;
      return;
    }
    if (now - this.lastRaycastTime < 35) return;
    this.lastRaycastTime = now;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);

    if (hits.length === 0) {
      this.hoverRing.visible = false;
      this.renderer.domElement.style.cursor = 'grab';
      return;
    }

    const visual = hits[0].object.userData.visual as TileVisual | undefined;
    if (!visual) return;

    const parent = visual.hitMesh.parent as THREE.Group;
    const check = this.sim.canApplyTool(this.activeTool, visual.tile.x, visual.tile.z);

    this.hoverRing.position.set(parent.position.x, 0.09, parent.position.z);
    this.hoverRing.visible = true;
    this.hoverMat.color.setHex(check.ok ? 0x22c55e : 0xf43f5e);
    this.renderer.domElement.style.cursor = check.ok ? 'pointer' : 'not-allowed';
  }

  private handlePointerMove(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerDown(e: PointerEvent): void {
    this.sound.unlock();
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
  }

  private handlePointerUp(e: PointerEvent): void {
    if (!this.interactive || !this.sim || e.button !== 0) return;

    const dragDist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (dragDist > 7) return; // user was rotating/orbiting camera

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    if (hits.length === 0) return;

    const visual = hits[0].object.userData.visual as TileVisual | undefined;
    if (!visual) return;

    const res = this.sim.applyTool(this.activeTool, visual.tile.x, visual.tile.z);
    this.feedbackCounter += 1;

    if (!res.ok) {
      this.sound.playError();
      this.callbacks.onFeedback({
        id: this.feedbackCounter,
        text: res.message,
        tone: 'warning',
        x: visual.tile.x,
        z: visual.tile.z,
      });
      return;
    }

    this.rebuildTileAttachment(visual, this.activeTool);

    if (this.activeTool === 'clear_drain') this.sound.playClearDrain();
    else if (this.activeTool === 'retention_pond') this.sound.playBuildPond();
    else if (this.activeTool === 'water_pump') this.sound.playPlacePump();
    else if (this.activeTool === 'road_slope') this.sound.playBuildSlope();

    this.callbacks.onFeedback({
      id: this.feedbackCounter,
      text: res.message,
      tone: 'success',
      x: visual.tile.x,
      z: visual.tile.z,
    });
    this.callbacks.onHudUpdate(this.sim.getHudSnapshot());
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  }

  private updateCars(dt: number): void {
    if (!this.currentLevel || !this.sim) return;

    for (const car of this.cars) {
      const wp = car.route.waypoints;
      const from = wp[car.segmentIndex];
      const nextIdx = (car.segmentIndex + 1) % wp.length;
      const to = wp[nextIdx];

      const [fx, fz] = this.gridToWorld(from[0], from[1], this.currentLevel);
      const [tx, tz] = this.gridToWorld(to[0], to[1], this.currentLevel);

      const curTile = this.sim.getTile(
        Math.round(THREE.MathUtils.lerp(from[0], to[0], car.segmentProgress)),
        Math.round(THREE.MathUtils.lerp(from[1], to[1], car.segmentProgress))
      );

      const water = curTile?.waterLevel ?? 0;
      const flooded = water > 0.62;
      const speedFactor = flooded ? 0.22 : water > 0.3 ? 0.58 : 1.0;

      car.currentSpeed = THREE.MathUtils.damp(
        car.currentSpeed,
        car.route.speed * speedFactor,
        4,
        dt
      );

      const segLen = Math.max(1, Math.hypot(to[0] - from[0], to[1] - from[1]));
      car.segmentProgress += (car.currentSpeed * dt) / segLen;

      if (car.segmentProgress >= 1) {
        car.segmentProgress -= 1;
        car.segmentIndex = nextIdx;
      }

      const px = THREE.MathUtils.lerp(fx, tx, car.segmentProgress);
      const pz = THREE.MathUtils.lerp(fz, tz, car.segmentProgress);

      // Gentle right-hand lane offset
      const dx = tx - fx;
      const dz = tz - fz;
      const len = Math.max(0.001, Math.hypot(dx, dz));
      const rx = -dz / len;
      const rz = dx / len;

      car.group.position.set(px + rx * 0.24, 0.015 + Math.min(water * 0.06, 0.04), pz + rz * 0.24);
      car.group.rotation.y = Math.atan2(dx, dz);

      // Blink rear hazard lights when struggling in deep flood
      const blink = flooded && Math.floor(this.elapsed * 4) % 2 === 0;
      for (const hl of car.hazardLights) {
        (hl.material as THREE.MeshBasicMaterial).color.setHex(blink ? 0xfacc15 : 0xef4444);
      }
    }
  }

  private updateAtmosphere(dt: number): void {
    const rainRatio = this.sim
      ? Math.min(1, this.sim.rainIntensity / 0.075)
      : 0.45;

    this.sound.setRainLevel(this.interactive && !this.sim?.paused ? rainRatio : rainRatio * 0.25);

    // Transition sky/fog/clouds smoothly from stormy blue-gray to bright cheerful sky
    _skyTarget.copy(_skyClear).lerp(_skyStorm, rainRatio * 0.85);
    (this.scene.background as THREE.Color).lerp(_skyTarget, Math.min(1, dt * 1.4));
    if (this.scene.fog) {
      (this.scene.fog as THREE.FogExp2).color.copy(this.scene.background as THREE.Color);
    }

    _cloudTarget.copy(_cloudClear).lerp(_cloudStorm, rainRatio * 0.8);
    for (const mat of this.cloudMaterials) {
      mat.color.lerp(_cloudTarget, Math.min(1, dt * 1.5));
    }

    // Drift clouds gently
    for (const c of this.clouds) {
      c.position.x =
        (c.userData.baseX as number) +
        Math.sin(this.elapsed * 0.14 + (c.userData.phase as number)) * 1.6;
    }

    // Update falling rain particles
    const dropSpeed = 10 + rainRatio * 10;
    const activeCount = Math.floor(this.rainCount * (0.2 + rainRatio * 0.8));
    for (let i = 0; i < this.rainCount; i++) {
      const idx = i * 6;
      if (i >= activeCount) {
        this.rainPositions[idx + 1] = -50;
        this.rainPositions[idx + 4] = -50;
        continue;
      }
      this.rainPositions[idx] -= 1.2 * dt;
      this.rainPositions[idx + 1] -= dropSpeed * dt;
      this.rainPositions[idx + 2] += 0.55 * dt;
      this.rainPositions[idx + 3] = this.rainPositions[idx] - 0.09;
      this.rainPositions[idx + 4] = this.rainPositions[idx + 1] - 0.62;
      this.rainPositions[idx + 5] = this.rainPositions[idx + 2] + 0.04;

      if (this.rainPositions[idx + 1] < 0) {
        this.resetRainDrop(i, false);
      }
    }
    this.rainPoints.geometry.attributes.position.needsUpdate = true;

    // Gentle scrolling canal texture
    this.textures.canalWater.offset.y = (this.elapsed * 0.18) % 1;
    this.textures.canalWater.offset.x = Math.sin(this.elapsed * 0.35) * 0.04;
  }

  private updateTileVisuals(dt: number): void {
    for (const v of this.tileVisuals) {
      if (v.waterMesh) {
        v.displayedWater = THREE.MathUtils.damp(v.displayedWater, v.tile.waterLevel, 6, dt);
        const w = v.displayedWater;
        const mat = v.waterMesh.material as THREE.MeshPhysicalMaterial;
        if (w < 0.03) {
          v.waterMesh.visible = false;
        } else {
          v.waterMesh.visible = true;
          const h = Math.min(0.28, w * 0.24);
          v.waterMesh.scale.y = h / 0.3;
          v.waterMesh.position.y =
            h * 0.5 + 0.005 + Math.sin(this.elapsed * 3.1 + v.tile.x * 1.4 + v.tile.z) * 0.006;
          mat.opacity = Math.min(0.84, 0.25 + w * 0.52);
          // Shift tint slightly deeper/browner when heavily flooded
          if (w > 0.72) {
            mat.color.setHex(0x0369a1);
          } else {
            mat.color.setHex(0x0ea5e9);
          }
        }
      }

      if (v.drainMarker) {
        v.drainMarker.position.y = 0.62 + Math.sin(this.elapsed * 4.2 + v.tile.x) * 0.09;
        v.drainMarker.rotation.y += dt * 1.8;
      }

      if (v.drainSwirl) {
        v.drainSwirl.rotation.z -= dt * 2.2;
        const scale = 0.85 + Math.sin(this.elapsed * 3.5 + v.tile.z) * 0.12;
        v.drainSwirl.scale.setScalar(scale);
      }

      if (v.pondWater) {
        v.displayedPondFill = THREE.MathUtils.damp(v.displayedPondFill, v.tile.pondFill, 4, dt);
        const fh = 0.05 + v.displayedPondFill * 0.16;
        v.pondWater.scale.y = fh / 0.1;
        v.pondWater.position.y = 0.03 + fh * 0.5;
      }

      if (v.pumpRotor) {
        v.pumpRotor.rotation.y += dt * 10;
      }
    }

    // Arcing water spray droplets from pumps
    for (const drop of this.splashDrops) {
      drop.phase = (drop.phase + dt * drop.speed) % 1;
      const t = drop.phase;
      _tmpVec.copy(drop.origin).addScaledVector(drop.dir, t * 0.92);
      _tmpVec.y += Math.sin(t * Math.PI) * 0.34 - t * 0.26;
      drop.mesh.position.copy(_tmpVec);
      drop.mesh.scale.setScalar(1 - t * 0.55);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    if (this.attractMode && this.currentLevel) {
      // Gentle scenic orbit around the cute 3D diorama on the home/login screen
      const radius = Math.hypot(this.currentLevel.cameraPos[0], this.currentLevel.cameraPos[2]);
      const angle = this.elapsed * 0.16;
      _tmpVec.set(
        Math.cos(angle) * radius * 0.94,
        this.currentLevel.cameraPos[1] * 0.92,
        Math.sin(angle) * radius * 0.94
      );
      this.camera.position.lerp(_tmpVec, Math.min(1, dt * 1.8));
      this.controls.target.set(0, 0.2, 0);
    } else if (this.cameraLerpActive) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.camGoalPos.x, 5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.camGoalPos.y, 5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.camGoalPos.z, 5, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.camGoalTarget.x, 5, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.camGoalTarget.y, 5, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.camGoalTarget.z, 5, dt);

      _tmpVec2.copy(this.camera.position).sub(this.camGoalPos);
      if (_tmpVec2.length() < 0.08) {
        this.cameraLerpActive = false;
      }
    }

    this.controls.update();

    if (this.sim && this.interactive && !this.sim.paused && !this.sim.finished) {
      const endResult = this.sim.step(dt);
      if (endResult) {
        if (endResult.won) this.sound.playVictory();
        else this.sound.playDefeat();
        this.callbacks.onHudUpdate(this.sim.getHudSnapshot());
        this.callbacks.onLevelEnd(endResult);
      } else {
        this.hudTimer += dt;
        if (this.hudTimer >= 0.16) {
          this.hudTimer = 0;
          this.callbacks.onHudUpdate(this.sim.getHudSnapshot());
        }
      }
    }

    this.updateAtmosphere(dt);
    this.updateTileVisuals(dt);
    this.updateCars(dt);
    this.updateHoverVisual(now);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointermove', this.onPointerMoveBound);
    canvas.removeEventListener('pointerdown', this.onPointerDownBound);
    canvas.removeEventListener('pointerup', this.onPointerUpBound);
    canvas.removeEventListener('webglcontextlost', this.onContextLostBound);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestoredBound);
    window.removeEventListener('resize', this.onResizeBound);

    this.controls.dispose();
    this.textures.dispose();
    this.splashGeo.dispose();
    this.splashMat.dispose();
    this.renderer.dispose();

    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
