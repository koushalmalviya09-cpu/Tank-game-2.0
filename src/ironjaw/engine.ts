import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { IronjawAudio } from './audio';
import { createBattlefieldMap, type BattleMap } from './map';
import type { IronjawMultiplayerClient } from './multiplayer';
import { createTankRig, type TankRig } from './tank';
import { createDesertTextures, type DesertTextures } from './textures';
import {
  getPaintById,
  getPaintFromHex,
  TANK_LOADOUTS,
  TANK_PAINTS,
  type BoxObstacle,
  type CameraMode,
  type GamePhase,
  type GraphicsQuality,
  type HudSnapshot,
  type KillFeedItem,
  type LightingPreset,
  type MapId,
  type MinimapPoint,
  type RemoteShellEvent,
  type RoomPlayer,
  type ScoreboardEntry,
  type TankLoadout,
  type TankLoadoutId,
  type TankPaint,
  type TankPaintId,
} from './types';

const BOT_NAMES = ['Viper-2', 'Nomad', 'Kestrel', 'Dune', 'Hammer', 'Jackal', 'Cobra', 'Mirage'];

const VALLEY_LIGHTING: typeof LIGHTING = {
  golden: {
    bg: 0xbcd4ea,
    fogColor: 0xcbe0ec,
    fogNear: 240,
    fogFar: 940,
    sunColor: 0xffe4bc,
    sunInt: 2.8,
    sunPos: [140, 108, -155],
    hemiSky: 0x9ad0fa,
    hemiGround: 0x6f7f56,
    hemiInt: 1.04,
    skyTop: 0x2b6cb0,
    skyHorizon: 0xdcebf5,
    exposure: 1.02,
  },
  midday: {
    bg: 0xcfe2f2,
    fogColor: 0xd7e7f2,
    fogNear: 270,
    fogFar: 1020,
    sunColor: 0xfffaf0,
    sunInt: 2.65,
    sunPos: [60, 145, 50],
    hemiSky: 0xb2dcff,
    hemiGround: 0x829168,
    hemiInt: 1.08,
    skyTop: 0x1e60a8,
    skyHorizon: 0xe6f1f8,
    exposure: 0.99,
  },
  duststorm: {
    bg: 0x9da9b0,
    fogColor: 0xaab5ba,
    fogNear: 120,
    fogFar: 540,
    sunColor: 0xe0ecf5,
    sunInt: 1.9,
    sunPos: [-110, 72, -85],
    hemiSky: 0xbccad4,
    hemiGround: 0x5c6858,
    hemiInt: 1.0,
    skyTop: 0x566873,
    skyHorizon: 0xbec8cc,
    exposure: 0.98,
  },
};

const ALPINE_LIGHTING: typeof LIGHTING = {
  golden: {
    bg: 0xc8d9ea,
    fogColor: 0xd0e0ee,
    fogNear: 105,
    fogFar: 335,
    sunColor: 0xffe4c4,
    sunInt: 2.65,
    sunPos: [84, 62, -78],
    hemiSky: 0xaed4f7,
    hemiGround: 0x7b93ab,
    hemiInt: 1.05,
    skyTop: 0x2c66a6,
    skyHorizon: 0xe3eef7,
    exposure: 1.02,
  },
  midday: {
    bg: 0xdce8f4,
    fogColor: 0xdde8f2,
    fogNear: 118,
    fogFar: 360,
    sunColor: 0xffffff,
    sunInt: 2.45,
    sunPos: [42, 98, 28],
    hemiSky: 0xbde0ff,
    hemiGround: 0x8ea4ba,
    hemiInt: 1.08,
    skyTop: 0x2266b8,
    skyHorizon: 0xeef5fc,
    exposure: 0.96,
  },
  duststorm: {
    bg: 0xa8bac9,
    fogColor: 0xb4c4d1,
    fogNear: 48,
    fogFar: 205,
    sunColor: 0xddebfa,
    sunInt: 1.85,
    sunPos: [-64, 42, -52],
    hemiSky: 0xc6d8e6,
    hemiGround: 0x627382,
    hemiInt: 1.02,
    skyTop: 0x5c7287,
    skyHorizon: 0xcad6e0,
    exposure: 0.98,
  },
};

const LIGHTING: Record<
  LightingPreset,
  {
    bg: number;
    fogColor: number;
    fogNear: number;
    fogFar: number;
    sunColor: number;
    sunInt: number;
    sunPos: [number, number, number];
    hemiSky: number;
    hemiGround: number;
    hemiInt: number;
    skyTop: number;
    skyHorizon: number;
    exposure: number;
  }
> = {
  golden: {
    bg: 0xdfb98e,
    fogColor: 0xdfb98e,
    fogNear: 96,
    fogFar: 315,
    sunColor: 0xffd194,
    sunInt: 2.85,
    sunPos: [-92, 58, -84],
    hemiSky: 0x87b6e0,
    hemiGround: 0x9b7448,
    hemiInt: 0.96,
    skyTop: 0x356499,
    skyHorizon: 0xebcba4,
    exposure: 1.06,
  },
  midday: {
    bg: 0xdccdb6,
    fogColor: 0xdfcfb8,
    fogNear: 112,
    fogFar: 340,
    sunColor: 0xfff8ea,
    sunInt: 2.65,
    sunPos: [38, 96, 32],
    hemiSky: 0x8ec8f5,
    hemiGround: 0xb89c72,
    hemiInt: 1.02,
    skyTop: 0x246ebd,
    skyHorizon: 0xdde8f0,
    exposure: 1.03,
  },
  duststorm: {
    bg: 0xbc8c58,
    fogColor: 0xc2925c,
    fogNear: 52,
    fogFar: 225,
    sunColor: 0xffbc73,
    sunInt: 2.3,
    sunPos: [-70, 40, -45],
    hemiSky: 0xdba874,
    hemiGround: 0x735234,
    hemiInt: 0.98,
    skyTop: 0x8b6138,
    skyHorizon: 0xdaa772,
    exposure: 1.01,
  },
};

interface TankEntity {
  id: string;
  name: string;
  loadout: TankLoadout;
  paint: TankPaint;
  isBot: boolean;
  isRemote: boolean;
  rig: TankRig;
  x: number;
  z: number;
  vx: number;
  vz: number;
  hullYaw: number;
  turretYaw: number;
  pitch: number;
  targetX: number;
  targetZ: number;
  targetHullYaw: number;
  targetTurretYaw: number;
  targetPitch: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  spawnShield: number;
  reloadTimer: number;
  boostEnergy: number;
  boostActive: boolean;
  repairCooldown: number;
  overchargeTimer: number;
  recoilOffset: number;
  flashTimer: number;
  dustTimer: number;
  kills: number;
  deaths: number;
  damageDealt: number;
  score: number;
  // AI memory
  aiWaypointX: number;
  aiWaypointZ: number;
  aiTimer: number;
  aiFireJitter: number;
}

interface ShellEntity {
  active: boolean;
  ownerId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  damage: number;
  overcharge: boolean;
  mesh: THREE.Mesh;
}

interface ParticleEntity {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  grow: number;
  mesh: THREE.Mesh;
}

interface SupplyCrate {
  kind: 'repair' | 'overcharge' | 'fuel';
  x: number;
  z: number;
  active: boolean;
  respawnTimer: number;
  mesh: THREE.Group;
}

export interface IronjawEngineCallbacks {
  onHudUpdate: (snap: HudSnapshot) => void;
  onPhaseChange: (phase: GamePhase) => void;
  onRoundEnd: (results: ScoreboardEntry[]) => void;
}

const TANK_RADIUS = 2.55;
const SHELL_SPEED = 86;
const GRAVITY = 8.5;
const REPAIR_COOLDOWN = 14;
const TARGET_KILLS = 15;
const ROUND_SECONDS = 180;

// Zero-GC scratch objects
const _muzzlePos = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.8);
const _aimHit = new THREE.Vector3();

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function getLoadout(id: TankLoadoutId): TankLoadout {
  return TANK_LOADOUTS.find((l) => l.id === id) || TANK_LOADOUTS[0];
}

export class IronjawEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private muzzleLight: THREE.PointLight;
  private textures: DesertTextures;
  private map: BattleMap;
  private mapId: MapId = 'desert';
  private lightingPreset: LightingPreset = 'golden';
  private quality: GraphicsQuality = 'high';
  private isMobileTouch = false;
  private envTex: THREE.Texture;
  readonly audio = new IronjawAudio();
  private mp: IronjawMultiplayerClient;
  private callbacks: IronjawEngineCallbacks;

  private rafId = 0;
  private isTimeoutFrame = false;
  private disposed = false;
  private lastTs = 0;
  private elapsed = 0;

  // Match state
  private phase: GamePhase = 'TITLE';
  private inOnlineRoom = false;
  private roundSeconds = ROUND_SECONDS;
  private timeRemaining = ROUND_SECONDS;
  private targetKills = TARGET_KILLS;
  private selfId = 'self';
  private selfName = 'Ranger';
  private selfLoadout: TankLoadout = TANK_LOADOUTS[0];
  private selfPaint: TankPaint = TANK_PAINTS[0];
  private pingMs: number | null = null;
  private killStreak = 0;
  private lastKillTime = 0;
  private lastScoreboardPush = 0;
  private lastScoreboard: ScoreboardEntry[] = [];
  private shakeMag = 0;
  private muzzleLightTimer = 0;
  private hitMarkerSeq = 0;
  private hitMarkerKill = false;
  private damageFlashSeq = 0;
  private reticleLocked = false;
  private banner: { text: string; sub?: string; seq: number } | null = null;
  private bannerTimer = 0;
  private bannerSeq = 1;
  private killFeed: KillFeedItem[] = [];
  private nextFeedId = 1;
  private lastHudPush = 0;

  // Entities & pools
  private tanks = new Map<string, TankEntity>();
  private shells: ShellEntity[] = [];
  private sparks: ParticleEntity[] = [];
  private dustPool: ParticleEntity[] = [];
  private crates: SupplyCrate[] = [];

  // Input state (Desktop + Android Dual-Thumb)
  private keys = new Set<string>();
  private mouseDown = false;
  private rightMouseDown = false;
  private driveX = 0;
  private driveY = 0;
  private aimStickX = 0;
  private aimStickY = 0;
  private aimStickActive = false;
  private touchBoost = false;
  private touchFire = false;
  private aimYaw = Math.PI * 0.25;
  private aimPitch = 0;
  private sunOffset = new THREE.Vector3(-46, 36, -42);
  private cameraMode: CameraMode = 'chase';
  private camYaw = Math.PI * 0.25;
  private camPitch = 0;
  private orthoYaw = Math.PI; // Rotatable camera yaw for Tactical / Overhead views
  private camAnchorX = 0;
  private camAnchorZ = 0;
  private camReady = false;
  private cursorNdcX = 0;
  private cursorNdcY = 0;
  private cursorInside = false;
  private aimScreenX = 0.5;
  private aimScreenY = 0.5;
  private lastMouseX: number | null = null;
  private lastMouseY: number | null = null;
  private contextLostHandler: (e: Event) => void;

  constructor(container: HTMLElement, mp: IronjawMultiplayerClient, callbacks: IronjawEngineCallbacks) {
    this.container = container;
    this.mp = mp;
    this.callbacks = callbacks;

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
    this.renderer.toneMappingExposure = 1.04;
    this.isMobileTouch = window.matchMedia('(pointer: coarse)').matches;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.isMobileTouch ? 1.35 : 1.75),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = this.isMobileTouch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.contextLostHandler = (e: Event) => {
      e.preventDefault();
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.contextLostHandler, false);

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(58, w / Math.max(1, h), 0.4, 2200);

    // Player-following tight shadow frustum = sharper shadows AND 2-4x faster on mobile GPUs!
    this.sunLight = new THREE.DirectionalLight(0xffd194, 2.85);
    this.sunLight.position.set(-46, 36, -42);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const shadowRes = this.isMobileTouch ? 1024 : 2048;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    const d = 54;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 165;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.035;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight(0x99b9d6, 0x9c7b52, 0.92);
    this.scene.add(this.hemiLight);

    const rim = new THREE.DirectionalLight(0xcce2f5, 0.55);
    rim.position.set(55, 22, 50);
    this.scene.add(rim);

    // Momentary point light flash at muzzle when firing
    this.muzzleLight = new THREE.PointLight(0xffc966, 0, 22);
    this.scene.add(this.muzzleLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createDesertTextures(maxAniso);
    this.map = createBattlefieldMap(this.mapId, this.textures);
    this.scene.add(this.map.group);

    this.applyLighting(this.lightingPreset);
    this.initPools();
    this.rebuildCratesForMap();
    this.spawnSoloSkirmish();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTs = performance.now();
    this.loop();
  }

  private initPools(): void {
    // High-velocity armor-piercing tracer shells
    const shellGeo = new THREE.CapsuleGeometry(0.14, 0.9, 4, 8);
    shellGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
      const mesh = new THREE.Mesh(shellGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shells.push({
        active: false,
        ownerId: '',
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        life: 0,
        damage: 38,
        overcharge: false,
        mesh,
      });
    }

    // Metallic sparks & concrete shrapnel bursts
    const sparkGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
    for (let i = 0; i < 96; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffb84d, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.sparks.push({
        active: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 0.5,
        gravity: 22, grow: 0,
        mesh,
      });
    }

    // Soft rising desert dust plumes behind treads & explosions
    const dustGeo = new THREE.PlaneGeometry(1.8, 1.8);
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.textures.dustPuff,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(dustGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.dustPool.push({
        active: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 1.0,
        gravity: -1.4, grow: 2.2,
        mesh,
      });
    }
  }

  private rebuildCratesForMap(): void {
    // Cleanly remove & dispose previous map's supply crates
    this.crates.forEach((c) => {
      this.scene.remove(c.mesh);
      c.mesh.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    });
    this.crates = [];

    const colorByKind: Record<SupplyCrate['kind'], number> = {
      repair: 0x22c55e,
      overcharge: 0xf59e0b,
      fuel: 0x38bdf8,
    };
    this.map.crateSpots.forEach((s) => {
      const g = new THREE.Group();
      g.position.set(s.x, 0.72, s.z);
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 1.05, 1.35),
        new THREE.MeshStandardMaterial({ color: 0x3c3a34, roughness: 0.72, metalness: 0.35 }),
      );
      box.castShadow = true;
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(1.42, 0.24, 1.42),
        new THREE.MeshBasicMaterial({ color: colorByKind[s.kind] }),
      );
      g.add(box, band);
      this.scene.add(g);
      this.crates.push({ kind: s.kind, x: s.x, z: s.z, active: true, respawnTimer: 0, mesh: g });
    });
  }

  applyLighting(preset: LightingPreset): void {
    this.lightingPreset = preset;
    const table =
      this.mapId === 'alpine' ? ALPINE_LIGHTING : this.mapId === 'valley' ? VALLEY_LIGHTING : LIGHTING;
    const cfg = table[preset];
    this.scene.background = new THREE.Color(cfg.bg);
    this.scene.fog = new THREE.Fog(cfg.fogColor, cfg.fogNear, cfg.fogFar);
    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunInt;
    this.sunOffset.set(cfg.sunPos[0] * 0.55, cfg.sunPos[1] * 0.65, cfg.sunPos[2] * 0.55);
    this.sunLight.position.copy(this.sunOffset);
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiInt;
    this.map.skyUniforms.uTopColor.value.setHex(cfg.skyTop);
    this.map.skyUniforms.uHorizonColor.value.setHex(cfg.skyHorizon);
    this.map.skyUniforms.uSunDir.value.set(...cfg.sunPos).normalize();
    this.renderer.toneMappingExposure = cfg.exposure;
  }

  setMap(nextMapId: MapId): void {
    if (this.mapId === nextMapId) return;
    this.mapId = nextMapId;
    this.scene.remove(this.map.group);
    this.map.dispose();
    this.map = createBattlefieldMap(nextMapId, this.textures);
    this.map.ambientPoints.visible = this.quality !== 'fast';
    this.scene.add(this.map.group);
    this.applyLighting(this.lightingPreset);
    this.clearShells();
    this.rebuildCratesForMap();
    if (this.phase === 'TITLE' || this.phase === 'LOBBY') {
      const spawns = this.map.spawnPoints;
      let idx = 0;
      for (const t of this.tanks.values()) {
        const slot = spawns[idx % spawns.length];
        idx += 1;
        t.x = slot.x;
        t.z = slot.z;
        t.targetX = slot.x;
        t.targetZ = slot.z;
        t.vx = 0;
        t.vz = 0;
        t.hullYaw = slot.yaw;
        t.turretYaw = slot.yaw;
        t.targetHullYaw = slot.yaw;
        t.targetTurretYaw = slot.yaw;
        t.rig.root.position.set(t.x, 0, t.z);
        t.rig.hull.rotation.y = t.hullYaw;
        t.rig.turret.rotation.y = t.turretYaw;
        if (t.id === this.selfId) {
          this.aimYaw = slot.yaw;
          this.camYaw = slot.yaw;
          this.camAnchorX = slot.x;
          this.camAnchorZ = slot.z;
          this.camReady = false;
        }
      }
    }
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.pushHud(true);
  }

  setQuality(q: GraphicsQuality): void {
    this.quality = q;
    this.map.ambientPoints.visible = q !== 'fast';
    if (!this.isSoftwareGl) {
      const dpr = window.devicePixelRatio || 1;
      const cap =
        q === 'ultra'
          ? this.isMobileTouch
            ? 2.0
            : 2.25
          : q === 'high'
            ? this.isMobileTouch
              ? 1.4
              : 1.75
            : 1.0;
      this.renderer.setPixelRatio(Math.min(dpr, cap));
      const enableShadows = q !== 'fast';
      this.renderer.shadowMap.enabled = enableShadows;
      this.sunLight.castShadow = enableShadows;
      if (enableShadows) {
        const res = q === 'ultra' ? (this.isMobileTouch ? 1536 : 2048) : this.isMobileTouch ? 1024 : 2048;
        if (this.sunLight.shadow.mapSize.x !== res) {
          this.sunLight.shadow.mapSize.set(res, res);
          this.sunLight.shadow.map?.dispose();
          this.sunLight.shadow.map = null;
        }
      }
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  setPingMs(ms: number | null): void {
    this.pingMs = ms;
  }

  // ---- Camera & Android Dual-Thumb Input API ----
  setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.camReady = false;
    this.cursorInside = false;
    this.lastMouseX = null;
    this.lastMouseY = null;
    if (mode !== 'chase' && document.pointerLockElement === this.renderer.domElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }
    this.pushHud(true);
  }

  setDriveInput(x: number, y: number): void {
    this.driveX = THREE.MathUtils.clamp(x, -1, 1);
    this.driveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  addTurretDelta(dxPx: number, dyPx: number): void {
    if (this.phase !== 'PLAYING') return;
    // Clamp sudden multi-touch jump spikes so camera never randomly whips/spins
    const dx = THREE.MathUtils.clamp(dxPx, -65, 65);
    const dy = THREE.MathUtils.clamp(dyPx, -45, 45);
    if (this.cameraMode === 'chase') {
      // Crisp responsive swipe camera rotation for Android & touchscreens
      this.aimYaw -= dx * 0.0072;
      this.aimPitch = THREE.MathUtils.clamp(this.aimPitch - dy * 0.002, -0.1, 0.16);
    } else {
      // Allow freely rotating Tactical / Top camera angle too!
      this.orthoYaw -= dx * 0.0066;
    }
  }

  private resetInputs(): void {
    this.driveX = 0;
    this.driveY = 0;
    this.touchFire = false;
    this.touchBoost = false;
    this.aimStickActive = false;
    this.aimStickX = 0;
    this.aimStickY = 0;
  }

  setAimStick(x: number, y: number, active: boolean): void {
    this.aimStickX = x;
    this.aimStickY = y;
    this.aimStickActive = active;
  }

  setTouchFiring(firing: boolean): void {
    this.touchFire = firing;
    if (firing) this.audio.unlock();
  }

  setTouchBoost(active: boolean): void {
    this.touchBoost = active;
    if (active) this.audio.unlock();
  }

  triggerRepair(): void {
    if (this.phase !== 'PLAYING') return;
    const self = this.tanks.get(this.selfId);
    if (!self || !self.alive || self.repairCooldown > 0 || self.hp >= self.maxHp) return;
    this.audio.unlock();
    self.hp = Math.min(self.maxHp, self.hp + Math.round(self.maxHp * 0.35));
    self.repairCooldown = REPAIR_COOLDOWN;
    this.audio.playRepair();
    this.pushBanner('Field Repair', `+${Math.round(self.maxHp * 0.35)} Armor`);
    this.pushHud(true);
  }

  setProfile(name: string, loadoutId: TankLoadoutId, paintId?: TankPaintId): void {
    this.selfName = name.trim().slice(0, 14) || 'Ranger';
    this.selfLoadout = getLoadout(loadoutId);
    if (paintId) {
      this.selfPaint = getPaintById(paintId);
    }
    const self = this.tanks.get(this.selfId);
    if (self) {
      self.name = this.selfName;
      self.loadout = this.selfLoadout;
      self.paint = this.selfPaint;
      self.maxHp = this.selfLoadout.maxHp;
      self.hp = Math.min(self.hp, self.maxHp);
      self.rig.setPalette(self.paint.hullColor, self.paint.camoAccent, self.paint.turretColor);
    }
  }

  private clearTanks(): void {
    for (const t of this.tanks.values()) {
      this.scene.remove(t.rig.root);
      t.rig.dispose();
    }
    this.tanks.clear();
  }

  private addTank(opts: {
    id: string;
    name: string;
    loadout: TankLoadout;
    paint?: TankPaint;
    isBot: boolean;
    isRemote: boolean;
    x: number;
    z: number;
    yaw: number;
  }): TankEntity {
    const paint: TankPaint = opts.paint || getPaintFromHex(opts.loadout.hullColor);
    const rig = createTankRig(
      paint.hullColor,
      paint.camoAccent,
      paint.turretColor,
      this.textures.contactShadow,
      !this.isSoftwareGl,
      this.textures.armorBump,
    );
    rig.root.position.set(opts.x, 0, opts.z);
    rig.hull.rotation.y = opts.yaw;
    rig.turret.rotation.y = opts.yaw;
    this.scene.add(rig.root);

    const entity: TankEntity = {
      id: opts.id,
      name: opts.name,
      loadout: opts.loadout,
      paint,
      isBot: opts.isBot,
      isRemote: opts.isRemote,
      rig,
      x: opts.x,
      z: opts.z,
      vx: 0,
      vz: 0,
      hullYaw: opts.yaw,
      turretYaw: opts.yaw,
      pitch: 0,
      targetX: opts.x,
      targetZ: opts.z,
      targetHullYaw: opts.yaw,
      targetTurretYaw: opts.yaw,
      targetPitch: 0,
      hp: opts.loadout.maxHp,
      maxHp: opts.loadout.maxHp,
      alive: true,
      respawnTimer: 0,
      spawnShield: 2.0,
      reloadTimer: 0,
      boostEnergy: 1,
      boostActive: false,
      repairCooldown: 0,
      overchargeTimer: 0,
      recoilOffset: 0,
      flashTimer: 0,
      dustTimer: 0,
      kills: 0,
      deaths: 0,
      damageDealt: 0,
      score: 0,
      aiWaypointX: (Math.random() - 0.5) * 60,
      aiWaypointZ: (Math.random() - 0.5) * 60,
      aiTimer: 1.5,
      aiFireJitter: 0.08,
    };
    this.tanks.set(opts.id, entity);
    return entity;
  }

  private clearShells(): void {
    for (const s of this.shells) {
      s.active = false;
      s.mesh.visible = false;
    }
  }

  private resetCrates(): void {
    this.crates.forEach((c) => {
      c.active = true;
      c.respawnTimer = 0;
      c.mesh.visible = true;
    });
  }

  private spawnSoloSkirmish(): void {
    this.clearTanks();
    this.clearShells();
    this.resetCrates();
    this.inOnlineRoom = false;
    this.selfId = 'self';
    this.killFeed = [];
    this.killStreak = 0;
    this.lastKillTime = 0;

    const spawns = this.map.spawnPoints;
    const pSlot = spawns[0];
    this.addTank({
      id: this.selfId,
      name: this.selfName,
      loadout: this.selfLoadout,
      paint: this.selfPaint,
      isBot: false,
      isRemote: false,
      x: pSlot.x,
      z: pSlot.z,
      yaw: pSlot.yaw,
    });
    this.aimYaw = pSlot.yaw;
    this.aimPitch = 0;
    this.camYaw = pSlot.yaw;
    this.camPitch = 0;
    this.camAnchorX = pSlot.x;
    this.camAnchorZ = pSlot.z;
    this.camReady = false;

    // 7 smart AI enemy tanks with varied paint schemes roaming the active battlefield
    const botPaints = TANK_PAINTS.filter((p) => p.id !== this.selfPaint.id);
    for (let i = 1; i < 8; i++) {
      const slot = spawns[i % spawns.length];
      const loadout = TANK_LOADOUTS[i % TANK_LOADOUTS.length];
      const paint = botPaints[(i - 1) % botPaints.length];
      this.addTank({
        id: `bot_${i}`,
        name: BOT_NAMES[(i - 1) % BOT_NAMES.length],
        loadout,
        paint,
        isBot: true,
        isRemote: false,
        x: slot.x,
        z: slot.z,
        yaw: slot.yaw,
      });
    }
  }

  startSoloMatch(): void {
    this.audio.unlock();
    this.roundSeconds = ROUND_SECONDS;
    this.timeRemaining = ROUND_SECONDS;
    this.targetKills = TARGET_KILLS;
    this.spawnSoloSkirmish();
    this.setPhase('PLAYING');
    this.pushBanner('Engage', `First to ${TARGET_KILLS} kills`);
    this.pushHud(true);
  }

  startOnlineMatch(
    players: RoomPlayer[],
    myId: string,
    roundSeconds: number,
    targetKills: number,
    fillBots = true,
    mapId?: MapId,
  ): void {
    this.audio.unlock();
    if (mapId && mapId !== this.mapId) {
      this.setMap(mapId);
    }
    this.clearTanks();
    this.clearShells();
    this.resetCrates();
    this.inOnlineRoom = true;
    this.selfId = myId;
    this.roundSeconds = roundSeconds;
    this.timeRemaining = roundSeconds;
    this.targetKills = targetKills;
    this.killFeed = [];
    this.killStreak = 0;
    this.lastKillTime = 0;

    const spawns = this.map.spawnPoints;
    players.forEach((p, idx) => {
      const slot = spawns[idx % spawns.length];
      const isMe = p.id === myId;
      const paint = isMe ? this.selfPaint : getPaintFromHex(p.hullColor || getLoadout(p.loadoutId).hullColor);
      const t = this.addTank({
        id: p.id,
        name: p.name,
        loadout: getLoadout(p.loadoutId),
        paint,
        isBot: false,
        isRemote: !isMe,
        x: p.x ?? slot.x,
        z: p.z ?? slot.z,
        yaw: p.hullYaw ?? slot.yaw,
      });
      if (isMe) {
        this.aimYaw = t.hullYaw;
        this.aimPitch = 0;
        this.camYaw = t.hullYaw;
        this.camPitch = 0;
        this.camAnchorX = t.x;
        this.camAnchorZ = t.z;
        this.camReady = false;
      }
    });

    // Optional AI fill so small friend rooms stay action-packed when enabled by host
    const botNeed = fillBots ? Math.max(0, 6 - players.length) : 0;
    for (let b = 0; b < botNeed; b++) {
      const slot = spawns[(players.length + b) % spawns.length];
      this.addTank({
        id: `mp_bot_${b}`,
        name: BOT_NAMES[b % BOT_NAMES.length],
        loadout: TANK_LOADOUTS[(b + 1) % TANK_LOADOUTS.length],
        paint: TANK_PAINTS[(b + 3) % TANK_PAINTS.length],
        isBot: true,
        isRemote: false,
        x: slot.x,
        z: slot.z,
        yaw: slot.yaw,
      });
    }

    this.setPhase('PLAYING');
    this.pushBanner('Match Live', `First to ${targetKills} kills`);
    this.pushHud(true);
  }

  returnToTitle(): void {
    this.spawnSoloSkirmish();
    this.setPhase('TITLE');
    this.pushHud(true);
  }

  setPhase(next: GamePhase): void {
    this.phase = next;
    if (next !== 'PLAYING') {
      this.resetInputs();
      this.mouseDown = false;
      this.rightMouseDown = false;
    }
    this.callbacks.onPhaseChange(next);
  }

  applyRemoteTank(p: RoomPlayer): void {
    if (p.id === this.selfId) return;
    const paint = getPaintFromHex(p.hullColor || getLoadout(p.loadoutId).hullColor);
    let t = this.tanks.get(p.id);
    let shouldSnap = false;
    if (!t) {
      t = this.addTank({
        id: p.id,
        name: p.name,
        loadout: getLoadout(p.loadoutId),
        paint,
        isBot: false,
        isRemote: true,
        x: p.x,
        z: p.z,
        yaw: p.hullYaw,
      });
      shouldSnap = true;
    } else {
      if (t.paint.hullColor.toLowerCase() !== paint.hullColor.toLowerCase()) {
        t.paint = paint;
        t.rig.setPalette(paint.hullColor, paint.camoAccent, paint.turretColor);
      }
      // Snap cleanly on respawn or large sync correction instead of sliding/teleporting across cover
      if ((!t.alive && p.alive) || Math.hypot(p.x - t.x, p.z - t.z) > 28) {
        shouldSnap = true;
      }
    }
    t.name = p.name;
    t.targetX = p.x;
    t.targetZ = p.z;
    t.vx = p.alive ? p.vx : 0;
    t.vz = p.alive ? p.vz : 0;
    t.targetHullYaw = p.hullYaw;
    t.targetTurretYaw = p.turretYaw;
    t.targetPitch = p.pitch;
    if (shouldSnap) {
      t.x = p.x;
      t.z = p.z;
      t.hullYaw = p.hullYaw;
      t.turretYaw = p.turretYaw;
      t.pitch = p.pitch;
      t.rig.root.position.set(t.x, 0, t.z);
    }
    t.hp = p.hp;
    t.maxHp = p.maxHp;
    t.alive = p.alive;
    t.kills = p.kills;
    t.deaths = p.deaths;
    t.damageDealt = p.damageDealt;
    t.score = p.score;
    t.rig.root.visible = p.alive;
  }

  removeRemoteTank(id: string): void {
    const t = this.tanks.get(id);
    if (!t) return;
    this.scene.remove(t.rig.root);
    t.rig.dispose();
    this.tanks.delete(id);
  }

  spawnRemoteShell(shell: RemoteShellEvent): void {
    if (shell.ownerId === this.selfId) return;
    this.spawnShell(shell.ownerId, shell.x, shell.y, shell.z, shell.vx, shell.vy, shell.vz, shell.damage, shell.overcharge);
  }

  applyRemoteHit(fromId: string, damage: number): void {
    const self = this.tanks.get(this.selfId);
    if (!self || !self.alive || self.spawnShield > 0) return;
    this.damageTank(self, fromId, damage);
  }

  pushKillEvent(item: Omit<KillFeedItem, 'id'> & { killerId?: string; victimId?: string }): void {
    this.killFeed.unshift({
      id: this.nextFeedId++,
      killerName: item.killerName,
      killerColor: item.killerColor,
      victimName: item.victimName,
      victimColor: item.victimColor,
    });
    if (this.killFeed.length > 4) this.killFeed.pop();
    if (this.inOnlineRoom && item.killerId === this.selfId && item.victimId && item.victimId !== this.selfId) {
      const self = this.tanks.get(this.selfId);
      if (self) {
        self.kills += 1;
        self.score += 100;
      }
      this.registerSelfKillBanner(item.victimName);
    }
    this.pushHud(true);
  }

  private registerSelfKillBanner(victimName: string): void {
    this.hitMarkerSeq += 1;
    this.hitMarkerKill = true;
    const now = this.elapsed;
    if (now - this.lastKillTime < 9.0) {
      this.killStreak += 1;
    } else {
      this.killStreak = 1;
    }
    this.lastKillTime = now;
    if (this.killStreak >= 4) {
      this.audio.playStreakChime(this.killStreak);
      this.pushBanner('Rampage!', `${this.killStreak}× Streak · ${victimName}`);
    } else if (this.killStreak === 3) {
      this.audio.playStreakChime(3);
      this.pushBanner('Triple Kill!', `+100 · ${victimName}`);
    } else if (this.killStreak === 2) {
      this.audio.playStreakChime(2);
      this.pushBanner('Double Kill!', `+100 · ${victimName}`);
    } else {
      this.audio.playKillConfirm();
      this.pushBanner('Target Destroyed', `+100 · ${victimName}`);
    }
  }

  private pushBanner(text: string, sub?: string): void {
    this.banner = { text, sub, seq: this.bannerSeq++ };
    this.bannerTimer = 2.0;
  }

  private spawnShell(
    ownerId: string,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    damage: number,
    overcharge: boolean,
  ): void {
    for (let i = 0; i < this.shells.length; i++) {
      const s = this.shells[i];
      if (s.active) continue;
      s.active = true;
      s.ownerId = ownerId;
      s.x = x; s.y = y; s.z = z;
      s.vx = vx; s.vy = vy; s.vz = vz;
      s.damage = damage;
      s.overcharge = overcharge;
      s.life = 2.2;
      s.mesh.position.set(x, y, z);
      s.mesh.lookAt(x + vx, y + vy, z + vz);
      (s.mesh.material as THREE.MeshBasicMaterial).color.setHex(overcharge ? 0xff7a2e : 0xfde047);
      s.mesh.visible = true;
      return;
    }
  }

  private spawnSparks(x: number, y: number, z: number, colorHex: number, count: number, speed: number): void {
    let n = 0;
    for (let i = 0; i < this.sparks.length && n < count; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.x = x; p.y = y; p.z = z;
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.85) * speed;
      p.vx = Math.cos(a) * sp;
      p.vy = 2.8 + Math.random() * speed * 0.65;
      p.vz = Math.sin(a) * sp;
      p.maxLife = 0.28 + Math.random() * 0.34;
      p.life = p.maxLife;
      p.gravity = 24;
      p.mesh.position.set(x, y, z);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = 1;
      p.mesh.visible = true;
      n++;
    }
  }

  private spawnDust(x: number, y: number, z: number, scale = 1.0, count = 1, vy = 1.6): void {
    let n = 0;
    for (let i = 0; i < this.dustPool.length && n < count; i++) {
      const d = this.dustPool[i];
      if (d.active) continue;
      d.active = true;
      d.x = x + (Math.random() - 0.5) * 1.1;
      d.y = y;
      d.z = z + (Math.random() - 0.5) * 1.1;
      d.vx = (Math.random() - 0.5) * 1.8;
      d.vy = vy + Math.random() * 1.2;
      d.vz = (Math.random() - 0.5) * 1.8;
      d.maxLife = 0.7 + Math.random() * 0.55;
      d.life = d.maxLife;
      d.grow = scale * 2.2;
      d.mesh.position.set(d.x, d.y, d.z);
      d.mesh.scale.setScalar(scale);
      (d.mesh.material as THREE.MeshBasicMaterial).opacity = 0.58;
      d.mesh.visible = true;
      n++;
    }
  }

  private fireTank(t: TankEntity): void {
    if (!t.alive || t.reloadTimer > 0) return;
    t.reloadTimer = t.loadout.reloadSeconds;
    t.recoilOffset = 0.72;
    t.flashTimer = 0.08;
    t.rig.muzzleFlash.visible = true;
    t.rig.muzzleAnchor.getWorldPosition(_muzzlePos);

    const overcharge = t.overchargeTimer > 0;
    const dmg = Math.round(t.loadout.damage * (overcharge ? 1.45 : 1));
    let vx: number;
    let vy: number;
    let vz: number;

    if (t.id === this.selfId && this.phase === 'PLAYING' && this.cameraMode === 'chase') {
      // Aim shell straight toward the exact 3D point under the player's crosshair with light gravity lead
      _ndc.set(0, 0);
      _raycaster.setFromCamera(_ndc, this.camera);
      let targetDist = 60;
      _aimHit.copy(_raycaster.ray.origin).addScaledVector(_raycaster.ray.direction, targetDist);
      if (_raycaster.ray.direction.y < -0.001) {
        const tGround = (1.6 - _raycaster.ray.origin.y) / _raycaster.ray.direction.y;
        if (tGround > 8 && tGround < 95) {
          targetDist = tGround;
          _aimHit.copy(_raycaster.ray.origin).addScaledVector(_raycaster.ray.direction, tGround);
        }
      }
      const ax = _aimHit.x - _muzzlePos.x;
      const ay = _aimHit.y - _muzzlePos.y;
      const az = _aimHit.z - _muzzlePos.z;
      const adist = Math.hypot(ax, ay, az) || 1;
      const flight = Math.min(1.0, adist / SHELL_SPEED);
      vx = (ax / adist) * SHELL_SPEED;
      vy = THREE.MathUtils.clamp(((ay + 0.5 * GRAVITY * flight * flight) / adist) * SHELL_SPEED, -18, 22);
      vz = (az / adist) * SHELL_SPEED;
    } else if (t.id === this.selfId && this.phase === 'PLAYING') {
      // Flat laser-accurate shot straight along turret heading in Tactical / Overhead views
      const dx = Math.sin(t.turretYaw);
      const dz = Math.cos(t.turretYaw);
      vx = dx * SHELL_SPEED;
      vy = 0.65;
      vz = dz * SHELL_SPEED;
    } else {
      const cosP = Math.cos(t.pitch);
      const dx = Math.sin(t.turretYaw) * cosP;
      const dy = Math.sin(t.pitch);
      const dz = Math.cos(t.turretYaw) * cosP;
      vx = dx * SHELL_SPEED;
      vy = dy * SHELL_SPEED + 0.9;
      vz = dz * SHELL_SPEED;
    }

    this.spawnShell(t.id, _muzzlePos.x, _muzzlePos.y, _muzzlePos.z, vx, vy, vz, dmg, overcharge);
    this.spawnDust(_muzzlePos.x, _muzzlePos.y - 0.1, _muzzlePos.z, 1.45, 2, 0.8);

    // Recoil kick on local player
    if (t.id === this.selfId && this.phase === 'PLAYING') {
      this.shakeMag = Math.max(this.shakeMag, 0.42);
      this.muzzleLight.position.copy(_muzzlePos);
      this.muzzleLight.intensity = 6.5;
      this.muzzleLightTimer = 0.06;
      this.audio.playCannon(overcharge);
      if (this.inOnlineRoom) {
        this.mp.sendState(
          {
            x: t.x,
            z: t.z,
            vx: t.vx,
            vz: t.vz,
            hullYaw: t.hullYaw,
            turretYaw: t.turretYaw,
            pitch: t.pitch,
            hp: t.hp,
            maxHp: t.maxHp,
            alive: t.alive,
            kills: t.kills,
            deaths: t.deaths,
            damageDealt: t.damageDealt,
            score: t.score,
          },
          true,
        );
        this.mp.sendFire({
          x: _muzzlePos.x,
          y: _muzzlePos.y,
          z: _muzzlePos.z,
          vx,
          vy,
          vz,
          damage: dmg,
          overcharge,
        });
      }
    }
  }

  private damageTank(victim: TankEntity, attackerId: string, amount: number): void {
    if (!victim.alive || victim.spawnShield > 0) return;
    victim.hp = Math.max(0, victim.hp - amount);

    if (victim.id === this.selfId) {
      this.damageFlashSeq += 1;
      this.shakeMag = Math.max(this.shakeMag, 0.55);
      this.audio.playImpact(true);
    }

    const attacker = this.tanks.get(attackerId);
    if (attacker && attacker.id !== victim.id) {
      attacker.damageDealt += Math.round(amount);
      attacker.score += Math.round(amount * 0.5);
    }

    if (victim.hp <= 0) {
      victim.hp = 0;
      victim.alive = false;
      victim.deaths += 1;
      victim.respawnTimer = 3.0;
      victim.rig.root.visible = false;
      if (victim.id === this.selfId) {
        // Clear any held touch/joystick input so respawn never sticks driving one way
        this.resetInputs();
      }

      // Fiery armor explosion + tall smoke plume
      this.spawnSparks(victim.x, 1.8, victim.z, 0xff7b24, 24, 18);
      this.spawnSparks(victim.x, 1.8, victim.z, 0xfde047, 14, 14);
      this.spawnDust(victim.x, 1.6, victim.z, 2.8, 7, 3.8);

      if (this.phase === 'PLAYING') {
        this.audio.playExplosion();
      }

      if (attacker && attacker.id !== victim.id) {
        attacker.kills += 1;
        attacker.score += 100;
        if (this.phase === 'PLAYING') {
          if (attacker.id === this.selfId) {
            this.registerSelfKillBanner(victim.name);
          }
          if (this.inOnlineRoom && victim.id === this.selfId) {
            this.mp.sendKill(
              attacker.id,
              attacker.name,
              attacker.paint.hullColor,
              victim.id,
              victim.name,
              victim.paint.hullColor,
            );
          } else {
            this.pushKillEvent({
              killerName: attacker.name,
              killerColor: attacker.paint.hullColor,
              victimName: victim.name,
              victimColor: victim.paint.hullColor,
            });
          }
          if (!this.inOnlineRoom && attacker.kills >= this.targetKills) {
            this.finishSoloRound();
          }
        }
      }
    }
  }

  private respawnTank(t: TankEntity): void {
    // Pick spawn slot farthest from living rivals
    const spawns = this.map.spawnPoints;
    let best = spawns[Math.floor(Math.random() * spawns.length)];
    let bestScore = -1;
    for (const s of spawns) {
      let minDist = Infinity;
      for (const other of this.tanks.values()) {
        if (other.id === t.id || !other.alive) continue;
        const d = Math.hypot(other.x - s.x, other.z - s.z);
        if (d < minDist) minDist = d;
      }
      if (minDist > bestScore) {
        bestScore = minDist;
        best = s;
      }
    }
    t.x = best.x;
    t.z = best.z;
    t.vx = 0;
    t.vz = 0;
    t.hullYaw = best.yaw;
    t.turretYaw = best.yaw;
    t.pitch = 0;
    t.hp = t.maxHp;
    t.alive = true;
    t.spawnShield = 2.0;
    t.reloadTimer = 0;
    t.rig.root.visible = true;
    if (t.id === this.selfId) {
      this.aimYaw = best.yaw;
      this.aimPitch = 0;
      this.camYaw = best.yaw;
      this.camPitch = 0;
      this.camAnchorX = best.x;
      this.camAnchorZ = best.z;
      this.camReady = false;
      if (this.inOnlineRoom) {
        this.mp.sendState(
          {
            x: t.x,
            z: t.z,
            vx: 0,
            vz: 0,
            hullYaw: t.hullYaw,
            turretYaw: t.turretYaw,
            pitch: 0,
            hp: t.hp,
            maxHp: t.maxHp,
            alive: true,
            kills: t.kills,
            deaths: t.deaths,
            damageDealt: t.damageDealt,
            score: t.score,
          },
          true,
        );
      }
    }
  }

  private resolveObstacleCollision(t: TankEntity): void {
    const obs = this.map.obstacles;
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i];
      const closestX = THREE.MathUtils.clamp(t.x, o.cx - o.hx, o.cx + o.hx);
      const closestZ = THREE.MathUtils.clamp(t.z, o.cz - o.hz, o.cz + o.hz);
      const dx = t.x - closestX;
      const dz = t.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < TANK_RADIUS * TANK_RADIUS) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.001) {
          const push = TANK_RADIUS - dist;
          t.x += (dx / dist) * push;
          t.z += (dz / dist) * push;
        } else {
          // Deep inside fallback: push outward along nearest axis
          const penX = o.hx + TANK_RADIUS - Math.abs(t.x - o.cx);
          const penZ = o.hz + TANK_RADIUS - Math.abs(t.z - o.cz);
          if (penX < penZ) t.x += t.x >= o.cx ? penX : -penX;
          else t.z += t.z >= o.cz ? penZ : -penZ;
        }
      }
    }
    const half = this.map.halfExtent;
    t.x = THREE.MathUtils.clamp(t.x, -half + 2.5, half - 2.5);
    t.z = THREE.MathUtils.clamp(t.z, -half + 2.5, half - 2.5);
  }

  private hasLineOfSight(ax: number, az: number, bx: number, bz: number): boolean {
    const steps = 10;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const px = ax + (bx - ax) * t;
      const pz = az + (bz - az) * t;
      for (let i = 0; i < this.map.obstacles.length; i++) {
        const o: BoxObstacle = this.map.obstacles[i];
        if (o.height < 1.8) continue;
        if (px > o.cx - o.hx && px < o.cx + o.hx && pz > o.cz - o.hz && pz < o.cz + o.hz) {
          return false;
        }
      }
    }
    return true;
  }

  private stepAi(t: TankEntity, dt: number): void {
    t.aiTimer -= dt;
    if (t.aiTimer <= 0) {
      t.aiTimer = 2.0 + Math.random() * 2.5;
      t.aiFireJitter = (Math.random() - 0.5) * 0.14;
      const roam = Math.min(this.map.halfExtent - 25, 240);
      t.aiWaypointX = (Math.random() - 0.5) * roam * 1.8;
      t.aiWaypointZ = (Math.random() - 0.5) * roam * 1.8;
    }

    // Find closest visible enemy tank
    let target: TankEntity | null = null;
    let bestDist = Infinity;
    for (const other of this.tanks.values()) {
      if (other.id === t.id || !other.alive) continue;
      const d = Math.hypot(other.x - t.x, other.z - t.z);
      if (d < bestDist) {
        bestDist = d;
        target = other;
      }
    }

    let goalX = t.aiWaypointX;
    let goalZ = t.aiWaypointZ;

    if (target) {
      const canSee = bestDist < 58 && this.hasLineOfSight(t.x, t.z, target.x, target.z);
      if (canSee) {
        const wantYaw = Math.atan2(target.x - t.x, target.z - t.z) + t.aiFireJitter;
        t.turretYaw = lerpAngle(t.turretYaw, wantYaw, 1 - Math.exp(-3.8 * dt));
        t.pitch = 0.02;
        if (bestDist < 52 && t.reloadTimer <= 0 && Math.abs(lerpAngle(0, wantYaw - t.turretYaw, 1)) < 0.25) {
          this.fireTank(t);
        }
      }
      if (bestDist > 22) {
        goalX = target.x;
        goalZ = target.z;
      }
    }

    const desiredHull = Math.atan2(goalX - t.x, goalZ - t.z);
    t.hullYaw = lerpAngle(t.hullYaw, desiredHull, 1 - Math.exp(-2.2 * dt));
    const speed = t.loadout.speed * 0.72;
    t.vx = Math.sin(t.hullYaw) * speed;
    t.vz = Math.cos(t.hullYaw) * speed;
    t.x += t.vx * dt;
    t.z += t.vz * dt;
    this.resolveObstacleCollision(t);
  }

  private stepPhysics(dt: number): void {
    if (this.phase === 'PLAYING') {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0 && !this.inOnlineRoom) {
        this.finishSoloRound();
        return;
      }
    }

    const tanksArr = Array.from(this.tanks.values());
    for (let i = 0; i < tanksArr.length; i++) {
      const t = tanksArr[i];
      if (!t.alive) {
        if (!t.isRemote) {
          t.respawnTimer -= dt;
          if (t.respawnTimer <= 0) this.respawnTank(t);
        }
        continue;
      }

      if (t.spawnShield > 0) t.spawnShield = Math.max(0, t.spawnShield - dt);
      if (t.reloadTimer > 0) t.reloadTimer = Math.max(0, t.reloadTimer - dt);
      if (t.repairCooldown > 0) t.repairCooldown = Math.max(0, t.repairCooldown - dt);
      if (t.overchargeTimer > 0) t.overchargeTimer = Math.max(0, t.overchargeTimer - dt);
      if (t.recoilOffset > 0) t.recoilOffset = Math.max(0, t.recoilOffset - dt * 2.8);
      if (t.flashTimer > 0) {
        t.flashTimer -= dt;
        if (t.flashTimer <= 0) t.rig.muzzleFlash.visible = false;
      }

      if (t.isRemote) {
        // Low-latency bounded dead-reckoning (prevents overshoot teleporting through walls)
        const half = this.map.halfExtent;
        const leadSec = Math.min(0.045, (this.pingMs ?? 60) * 0.00045);
        const leadX = THREE.MathUtils.clamp(t.vx * leadSec, -2.2, 2.2);
        const leadZ = THREE.MathUtils.clamp(t.vz * leadSec, -2.2, 2.2);
        const predX = THREE.MathUtils.clamp(t.targetX + leadX, -half + 2.5, half - 2.5);
        const predZ = THREE.MathUtils.clamp(t.targetZ + leadZ, -half + 2.5, half - 2.5);
        t.x = THREE.MathUtils.damp(t.x, predX, 22, dt);
        t.z = THREE.MathUtils.damp(t.z, predZ, 22, dt);
        t.hullYaw = lerpAngle(t.hullYaw, t.targetHullYaw, 1 - Math.exp(-18 * dt));
        t.turretYaw = lerpAngle(t.turretYaw, t.targetTurretYaw, 1 - Math.exp(-20 * dt));
        t.pitch = THREE.MathUtils.damp(t.pitch, t.targetPitch, 18, dt);
      } else if (this.phase === 'COUNTDOWN') {
        // Hold spawn positions cleanly during the 3-2-1 countdown
        t.vx = 0;
        t.vz = 0;
      } else if (t.isBot || this.phase === 'TITLE' || this.phase === 'LOBBY') {
        this.stepAi(t, dt);
      } else if (t.id === this.selfId) {
        // Combine Android left virtual joystick + Desktop WASD
        let inX = this.driveX; // +1 right, -1 left
        let inY = this.driveY; // +1 forward/up, -1 backward/down
        if (Math.abs(inX) < 0.05 && Math.abs(inY) < 0.05) {
          inX = 0;
          inY = 0;
          if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inY += 1;
          if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inY -= 1;
          if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inX += 1;
          if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inX -= 1;
        }

        // Q/E keyboard camera + turret rotation in ALL camera modes
        if (this.cameraMode === 'chase') {
          if (this.keys.has('KeyQ')) this.aimYaw += 2.45 * dt;
          if (this.keys.has('KeyE')) this.aimYaw -= 2.45 * dt;
        } else {
          if (this.keys.has('KeyQ')) this.orthoYaw += 2.05 * dt;
          if (this.keys.has('KeyE')) this.orthoYaw -= 2.05 * dt;
        }

        // Aiming per camera mode
        const moveRefYaw = this.cameraMode === 'chase' ? this.camYaw : this.orthoYaw;
        if (this.cameraMode === 'chase') {
          this.aimScreenX = 0.5;
          this.aimScreenY = 0.5;
          // Desktop-only gentle edge-turn (disabled on touch so synthetic touch mousemoves NEVER spin camera!)
          if (
            !this.isMobileTouch &&
            this.cursorInside &&
            document.pointerLockElement !== this.renderer.domElement &&
            Math.abs(this.cursorNdcX) > 0.78
          ) {
            const edgeFactor = (Math.abs(this.cursorNdcX) - 0.78) / 0.22;
            this.aimYaw -= Math.sign(this.cursorNdcX) * edgeFactor * 1.85 * dt;
          }
        } else if (this.aimStickActive) {
          // Android twin-stick directional aim synced to current camera yaw
          const fx = Math.sin(moveRefYaw);
          const fz = Math.cos(moveRefYaw);
          const rx = -Math.cos(moveRefYaw);
          const rz = Math.sin(moveRefYaw);
          const wx = fx * this.aimStickY + rx * this.aimStickX;
          const wz = fz * this.aimStickY + rz * this.aimStickX;
          this.aimYaw = Math.atan2(wx, wz);
          this.aimPitch = 0;
          this.aimScreenX = 0.5;
          this.aimScreenY = 0.5;
        } else if (this.cursorInside) {
          // Desktop direct raycast-to-ground aiming — point straight at any enemy!
          _ndc.set(this.cursorNdcX, this.cursorNdcY);
          _raycaster.setFromCamera(_ndc, this.camera);
          if (_raycaster.ray.intersectPlane(_groundPlane, _aimHit)) {
            const dx = _aimHit.x - t.x;
            const dz = _aimHit.z - t.z;
            if (Math.hypot(dx, dz) > 0.8) {
              this.aimYaw = Math.atan2(dx, dz);
              this.aimPitch = 0;
            }
          }
          this.aimScreenX = (this.cursorNdcX + 1) * 0.5;
          this.aimScreenY = (1 - this.cursorNdcY) * 0.5;
        }

        // Camera-relative directional driving (feels natural & NEVER inverted even after rotating!)
        const cfX = Math.sin(moveRefYaw);
        const cfZ = Math.cos(moveRefYaw);
        const crX = -Math.cos(moveRefYaw);
        const crZ = Math.sin(moveRefYaw);
        const inputMag = Math.min(1, Math.hypot(inX, inY));

        const wantBoost = this.touchBoost || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
        if (wantBoost && t.boostEnergy > 0.08 && inputMag > 0.08) {
          t.boostActive = true;
          t.boostEnergy = Math.max(0, t.boostEnergy - dt * 0.45);
        } else {
          t.boostActive = false;
          t.boostEnergy = Math.min(1, t.boostEnergy + dt * 0.22);
        }

        let targetVx = 0;
        let targetVz = 0;
        if (inputMag > 0.06) {
          const wantX = cfX * inY + crX * inX;
          const wantZ = cfZ * inY + crZ * inX;
          const wantYaw = Math.atan2(wantX, wantZ);
          let diff = ((wantYaw - t.hullYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (diff < -Math.PI) diff += Math.PI * 2;

          const agileTurn = t.loadout.turnSpeed * 2.15;
          let driveSign = 1;
          let turnTargetYaw = wantYaw;

          // Smart reverse when pushing back behind the hull (instant peek-and-back-up behind cover!)
          if (Math.abs(diff) > Math.PI * 0.62) {
            driveSign = -1;
            turnTargetYaw = wantYaw + Math.PI;
          }

          t.hullYaw = lerpAngle(t.hullYaw, turnTargetYaw, 1 - Math.exp(-agileTurn * dt));
          const alignFactor = Math.max(0.45, Math.abs(Math.cos(diff)));
          const maxSp = t.loadout.speed * (t.boostActive ? 1.48 : 1.0) * inputMag * alignFactor;
          targetVx = Math.sin(t.hullYaw) * driveSign * maxSp;
          targetVz = Math.cos(t.hullYaw) * driveSign * maxSp;
        }

        t.vx = THREE.MathUtils.damp(t.vx, targetVx, 9.5, dt);
        t.vz = THREE.MathUtils.damp(t.vz, targetVz, 9.5, dt);
        t.x += t.vx * dt;
        t.z += t.vz * dt;
        this.resolveObstacleCollision(t);

        // Crisp, responsive turret tracking
        t.turretYaw = lerpAngle(t.turretYaw, this.aimYaw, 1 - Math.exp(-18 * dt));
        t.pitch = THREE.MathUtils.damp(t.pitch, this.aimPitch, 14, dt);

        if (this.mouseDown || this.touchFire || this.keys.has('Space')) {
          this.fireTank(t);
        }

        // Check line-of-fire enemy lock for tactical crosshair feedback
        this.reticleLocked = false;
        const dirX = Math.sin(t.turretYaw);
        const dirZ = Math.cos(t.turretYaw);
        for (let k = 0; k < tanksArr.length; k++) {
          const other = tanksArr[k];
          if (other.id === t.id || !other.alive) continue;
          const rx = other.x - t.x;
          const rz = other.z - t.z;
          const proj = rx * dirX + rz * dirZ;
          if (proj > 2 && proj < 78) {
            const perp = Math.abs(rx * dirZ - rz * dirX);
            if (perp < 2.9 && this.hasLineOfSight(t.x, t.z, other.x, other.z)) {
              this.reticleLocked = true;
              break;
            }
          }
        }
      }

      // Tank vs Tank solid hull separation
      for (let j = i + 1; j < tanksArr.length; j++) {
        const b = tanksArr[j];
        if (!b.alive) continue;
        const dx = b.x - t.x;
        const dz = b.z - t.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        const minDist = TANK_RADIUS * 2;
        if (dist < minDist) {
          const ov = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const nz = dz / dist;
          if (!t.isRemote) {
            t.x -= nx * ov;
            t.z -= nz * ov;
          }
          if (!b.isRemote) {
            b.x += nx * ov;
            b.z += nz * ov;
          }
        }
      }

      // Supply crate pickup
      for (let c = 0; c < this.crates.length; c++) {
        const cr = this.crates[c];
        if (!cr.active) continue;
        if (Math.hypot(t.x - cr.x, t.z - cr.z) < 3.4) {
          cr.active = false;
          cr.respawnTimer = 18;
          cr.mesh.visible = false;
          if (cr.kind === 'repair') t.hp = Math.min(t.maxHp, t.hp + 45);
          else if (cr.kind === 'overcharge') t.overchargeTimer = 12;
          else t.boostEnergy = 1;
          if (t.id === this.selfId && this.phase === 'PLAYING') {
            this.audio.playRepair();
            this.pushBanner(
              cr.kind === 'repair' ? 'Armor Crate' : cr.kind === 'overcharge' ? 'Overcharge Shells' : 'Turbo Fuel',
              cr.kind === 'repair' ? '+45 HP' : cr.kind === 'overcharge' ? '+45% Damage' : 'Boost Refilled',
            );
          }
        }
      }

      // Dust wakes behind spinning caterpillar treads
      const speed = Math.hypot(t.vx, t.vz);
      t.dustTimer -= dt;
      if (speed > 3.5 && t.dustTimer <= 0) {
        t.dustTimer = t.boostActive ? 0.05 : 0.09;
        const bx = t.x - Math.sin(t.hullYaw) * 2.4;
        const bz = t.z - Math.cos(t.hullYaw) * 2.4;
        this.spawnDust(bx, 0.45, bz, t.boostActive ? 1.35 : 0.95, 1, 0.7);
      }

      // Sync articulated 3D tank rig transforms
      t.rig.root.position.set(t.x, 0, t.z);
      t.rig.hull.rotation.y = t.hullYaw;
      t.rig.turret.rotation.y = t.turretYaw;
      t.rig.gunPivot.rotation.x = -t.pitch;
      t.rig.barrelGroup.position.z = -t.recoilOffset;
      const wheelSpin = speed * dt * 1.4;
      for (let w = 0; w < t.rig.roadWheels.length; w++) {
        t.rig.roadWheels[w].rotation.x += wheelSpin;
      }

      // Enemy-only floating HP bar & callsign sprite + own-tank heading chevron + spawn shield ring
      const isSelf = t.id === this.selfId;
      t.rig.setSelfHighlight(isSelf && this.phase === 'PLAYING');
      t.rig.setShieldActive(t.spawnShield > 0 && this.phase === 'PLAYING');
      t.rig.updateEnemyHud(t.name, t.hp, t.maxHp, t.isBot, !isSelf && this.phase === 'PLAYING', t.paint.hullColor);
    }

    // Step ballistic shells + exact obstacle/tank impact checks
    for (let i = 0; i < this.shells.length; i++) {
      const s = this.shells[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0 || s.y <= 0.05) {
        if (s.y <= 0.05) this.spawnDust(s.x, 0.35, s.z, 1.5, 3, 1.8);
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      s.vy -= GRAVITY * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.mesh.position.set(s.x, s.y, s.z);
      s.mesh.lookAt(s.x + s.vx, s.y + s.vy, s.z + s.vz);

      // Obstacle hit check
      let hitWall = false;
      for (let oIdx = 0; oIdx < this.map.obstacles.length; oIdx++) {
        const o = this.map.obstacles[oIdx];
        if (s.y <= o.height && s.x >= o.cx - o.hx && s.x <= o.cx + o.hx && s.z >= o.cz - o.hz && s.z <= o.cz + o.hz) {
          this.spawnSparks(s.x, s.y, s.z, 0xd8c3a5, 7, 10);
          this.spawnDust(s.x, s.y, s.z, 1.3, 2, 1.2);
          if (s.ownerId === this.selfId && this.phase === 'PLAYING') this.audio.playImpact(false);
          s.active = false;
          s.mesh.visible = false;
          hitWall = true;
          break;
        }
      }
      if (hitWall) continue;

      // Tank armor hit check
      for (let k = 0; k < tanksArr.length; k++) {
        const t = tanksArr[k];
        if (!t.alive || t.id === s.ownerId) continue;
        if (s.y <= 3.1 && Math.hypot(s.x - t.x, s.z - t.z) < 2.65) {
          this.spawnSparks(s.x, s.y, s.z, 0xffd26e, 12, 14);
          const owner = this.tanks.get(s.ownerId);
          // Avoid DOUBLE DAMAGE in online rooms: remote human shells are visual-only on target
          // because the shooter sends authoritative `tank:hit` directly.
          const isRemoteHumanShell = this.inOnlineRoom && Boolean(owner?.isRemote);
          if (!t.isRemote) {
            if (!isRemoteHumanShell) {
              this.damageTank(t, s.ownerId, s.damage);
            }
          } else if (s.ownerId === this.selfId && this.inOnlineRoom) {
            this.mp.sendHit(t.id, s.damage, s.x, s.z);
            const selfTank = this.tanks.get(this.selfId);
            if (selfTank && selfTank.id !== t.id) {
              selfTank.damageDealt += Math.round(s.damage);
              selfTank.score += Math.round(s.damage * 0.5);
            }
          }
          if (s.ownerId === this.selfId && this.phase === 'PLAYING') {
            this.hitMarkerSeq += 1;
            this.hitMarkerKill = false;
            this.audio.playImpact(true);
          }
          s.active = false;
          s.mesh.visible = false;
          break;
        }
      }
    }

    // Crate respawns & gentle hover spin
    for (let c = 0; c < this.crates.length; c++) {
      const cr = this.crates[c];
      if (!cr.active) {
        cr.respawnTimer -= dt;
        if (cr.respawnTimer <= 0) {
          cr.active = true;
          cr.mesh.visible = true;
        }
      } else {
        cr.mesh.rotation.y += dt * 1.1;
        cr.mesh.position.y = 0.72 + Math.sin(this.elapsed * 2.6 + c) * 0.14;
      }
    }

    // Broadcast local player state in online rooms
    if (this.inOnlineRoom && this.phase === 'PLAYING') {
      const self = this.tanks.get(this.selfId);
      if (self) {
        this.mp.sendState({
          x: self.x,
          z: self.z,
          vx: self.vx,
          vz: self.vz,
          hullYaw: self.hullYaw,
          turretYaw: self.turretYaw,
          pitch: self.pitch,
          hp: self.hp,
          maxHp: self.maxHp,
          alive: self.alive,
          kills: self.kills,
          deaths: self.deaths,
          damageDealt: self.damageDealt,
          score: self.score,
        });
      }
    }
  }

  private updateEffects(dt: number): void {
    this.map.radarDish.rotation.y += dt * 0.85;
    this.map.skyUniforms.uTime.value = this.elapsed;

    // Spin Redline Valley wind turbine rotors (or any rotating landmarks)
    for (let i = 0; i < this.map.rotatingProps.length; i++) {
      this.map.rotatingProps[i].rotation.z += dt * (1.05 + (i % 3) * 0.2);
    }

    // Gentle drifting dust (Desert), snowfall (Alpine), or pollen (Valley)
    if (this.map.ambientPoints.visible) {
      if (this.mapId === 'valley') {
        const self = this.tanks.get(this.selfId);
        if (self) this.map.ambientPoints.position.set(self.x, 0, self.z);
      } else {
        this.map.ambientPoints.position.set(0, 0, 0);
      }
      const attr = this.map.ambientPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const dy = this.map.ambientSpeedY * dt;
      const dx = this.map.ambientDriftX * dt;
      const maxY = this.mapId === 'alpine' ? 34 : this.mapId === 'valley' ? 22 : 18;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += dx;
        arr[i + 1] += dy;
        if (arr[i] > 130) arr[i] = -130;
        else if (arr[i] < -130) arr[i] = 130;
        if (arr[i + 1] < 0.6) arr[i + 1] = maxY;
      }
      attr.needsUpdate = true;
    }

    if (this.muzzleLightTimer > 0) {
      this.muzzleLightTimer -= dt;
      if (this.muzzleLightTimer <= 0) this.muzzleLight.intensity = 0;
    }

    for (let i = 0; i < this.sparks.length; i++) {
      const p = this.sparks[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.x += dt * 9;
      const r = p.life / p.maxLife;
      p.mesh.scale.setScalar(0.5 + r * 0.8);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = r;
    }

    for (let i = 0; i < this.dustPool.length; i++) {
      const d = this.dustPool[i];
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      const p = 1 - d.life / d.maxLife;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      d.mesh.position.set(d.x, d.y, d.z);
      d.mesh.quaternion.copy(this.camera.quaternion);
      d.mesh.scale.setScalar(1 + p * d.grow);
      (d.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.45;
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner = null;
    }
  }

  private updateCamera(dt: number): void {
    this.shakeMag = Math.max(0, this.shakeMag - dt * 2.4);
    const sx = (Math.random() - 0.5) * this.shakeMag;
    const sy = (Math.random() - 0.5) * this.shakeMag * 0.6;

    const self = this.tanks.get(this.selfId);

    if (this.phase === 'TITLE' || this.phase === 'LOBBY') {
      // Low dramatic cinematic sweep showcasing your chosen tank right in the foreground desert street!
      if (self) {
        const orbit = this.elapsed * 0.22;
        _camDesired.set(
          self.x + Math.sin(orbit) * 14,
          6.2 + Math.sin(this.elapsed * 0.35) * 0.6,
          self.z + Math.cos(orbit) * 14,
        );
        _camLook.set(self.x, 1.8, self.z);
        this.camera.position.lerp(_camDesired, 1 - Math.exp(-3.5 * dt));
        this.camera.lookAt(_camLook);
      }
      return;
    }

    if (!self) return;

    // Smooth single-source anchor & yaw (prevents lookAt/position micro-jitter!)
    if (!this.camReady) {
      this.camAnchorX = self.x;
      this.camAnchorZ = self.z;
      this.camYaw = this.aimYaw;
      this.camPitch = this.aimPitch;
      this.camReady = true;
    } else {
      this.camAnchorX = THREE.MathUtils.damp(this.camAnchorX, self.x, 12, dt);
      this.camAnchorZ = THREE.MathUtils.damp(this.camAnchorZ, self.z, 12, dt);
      this.camYaw = lerpAngle(this.camYaw, this.aimYaw, 1 - Math.exp(-15 * dt));
      this.camPitch = THREE.MathUtils.damp(this.camPitch, this.aimPitch, 14, dt);
    }

    let targetFov = self.boostActive ? 63 : 56;

    if (this.cameraMode === 'chase') {
      // Elevated, pulled-back tactical over-the-tank camera — tank rests cleanly in lower third!
      const distBack = 14.4;
      const baseHeight = 7.1;
      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);

      // Smart anti-clip: smoothly lift camera UP over cover instead of slamming inside the turret
      let wallLift = 0;
      let actualDist = distBack;
      for (let s = 1; s <= 6; s++) {
        const d = (s / 6) * distBack;
        const cx = this.camAnchorX - sinY * d;
        const cz = this.camAnchorZ - cosY * d;
        for (let i = 0; i < this.map.obstacles.length; i++) {
          const o = this.map.obstacles[i];
          if (o.height >= 2.2 && cx > o.cx - o.hx - 0.9 && cx < o.cx + o.hx + 0.9 && cz > o.cz - o.hz - 0.9 && cz < o.cz + o.hz + 0.9) {
            wallLift = Math.max(wallLift, o.height + 2.6 - baseHeight);
            actualDist = Math.min(actualDist, Math.max(9.2, d + 1.2));
            break;
          }
        }
      }

      _camDesired.set(
        this.camAnchorX - sinY * actualDist + cosY * sx,
        baseHeight + wallLift + sy - this.camPitch * 3.0,
        this.camAnchorZ - cosY * actualDist - sinY * sx,
      );
      _camLook.set(
        this.camAnchorX + sinY * 26,
        2.6 + this.camPitch * 20,
        this.camAnchorZ + cosY * 26,
      );
    } else if (this.cameraMode === 'tactical') {
      // Crisp elevated rotatable 3/4 street-combat angle with wide flanking visibility
      targetFov = self.boostActive ? 54 : 50;
      const ox = Math.sin(this.orthoYaw);
      const oz = Math.cos(this.orthoYaw);
      _camDesired.set(this.camAnchorX - ox * 19.5 + sx, 23.0 + sy, this.camAnchorZ - oz * 19.5);
      _camLook.set(this.camAnchorX + ox * 3.0, 1.0, this.camAnchorZ + oz * 3.0);
    } else {
      // Classic rotatable top-down tank battle overhead view
      targetFov = self.boostActive ? 50 : 46;
      const ox = Math.sin(this.orthoYaw);
      const oz = Math.cos(this.orthoYaw);
      _camDesired.set(this.camAnchorX - ox * 10.0 + sx, 40.0 + sy, this.camAnchorZ - oz * 10.0);
      _camLook.set(this.camAnchorX, 0.5, this.camAnchorZ);
    }

    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.copy(_camDesired);
    this.camera.lookAt(_camLook);

    // Keep tight directional shadow camera centered on your tank for crisp, fast shadows everywhere on the big map
    if (this.sunLight.castShadow) {
      this.sunLight.target.position.set(self.x, 0, self.z);
      this.sunLight.position.set(self.x + this.sunOffset.x, this.sunOffset.y, self.z + this.sunOffset.z);
      this.sunLight.target.updateMatrixWorld();
    }
  }

  private buildScoreboard(): ScoreboardEntry[] {
    return Array.from(this.tanks.values())
      .map((t) => ({
        id: t.id,
        name: t.name,
        loadoutName: t.loadout.name,
        hullColor: t.paint.hullColor,
        isBot: t.isBot,
        isSelf: t.id === this.selfId,
        kills: t.kills,
        deaths: t.deaths,
        damageDealt: t.damageDealt,
        score: t.score,
        alive: t.alive,
      }))
      .sort((a, b) => (b.kills !== a.kills ? b.kills - a.kills : b.score - a.score));
  }

  private finishSoloRound(): void {
    this.setPhase('ROUND_OVER');
    this.callbacks.onRoundEnd(this.buildScoreboard());
  }

  private pushHud(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 85) return;
    this.lastHudPush = now;

    const self = this.tanks.get(this.selfId);
    const minimap: MinimapPoint[] = [];
    const half = this.map.halfExtent;
    for (const cr of this.crates) {
      if (cr.active) {
        minimap.push({ x: cr.x / half, z: cr.z / half, kind: cr.kind });
      }
    }
    for (const t of this.tanks.values()) {
      if (!t.alive) continue;
      minimap.push({
        x: t.x / half,
        z: t.z / half,
        yaw: t.id === this.selfId ? t.turretYaw : undefined,
        kind: t.id === this.selfId ? 'self' : 'enemy',
      });
    }

    const includeBoard = force || this.phase !== 'PLAYING' || now - this.lastScoreboardPush > 450;
    if (includeBoard) {
      this.lastScoreboardPush = now;
      this.lastScoreboard = this.buildScoreboard();
    }

    this.callbacks.onHudUpdate({
      timeRemaining: Math.ceil(this.timeRemaining),
      targetKills: this.targetKills,
      hp: Math.ceil(self?.hp || 0),
      maxHp: self?.maxHp || 120,
      reloadProgress: self ? 1 - THREE.MathUtils.clamp(self.reloadTimer / self.loadout.reloadSeconds, 0, 1) : 1,
      boostEnergy: self?.boostEnergy ?? 1,
      repairCharge: self ? 1 - THREE.MathUtils.clamp(self.repairCooldown / REPAIR_COOLDOWN, 0, 1) : 1,
      overchargeTimer: self?.overchargeTimer || 0,
      speedKmh: self ? Math.round(Math.hypot(self.vx, self.vz) * 3.8) : 0,
      kills: self?.kills || 0,
      deaths: self?.deaths || 0,
      score: self?.score || 0,
      alive: Boolean(self?.alive),
      respawnIn: self ? Math.ceil(self.respawnTimer) : 0,
      reticleLocked: this.reticleLocked,
      aimScreenX: this.aimScreenX,
      aimScreenY: this.aimScreenY,
      cameraMode: this.cameraMode,
      hitMarkerSeq: this.hitMarkerSeq,
      hitMarkerKill: this.hitMarkerKill,
      damageFlashSeq: this.damageFlashSeq,
      banner: this.banner,
      killFeed: this.killFeed,
      scoreboard: this.lastScoreboard,
      minimap,
      mapId: this.mapId,
      pingMs: this.pingMs,
    });
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.isTimeoutFrame = true;
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.rafId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.rafId = window.setTimeout(() => this.loop(), 80);
        }
      };
      this.rafId = window.setTimeout(poll, 5);
    } else {
      this.isTimeoutFrame = false;
      this.rafId = requestAnimationFrame(() => this.loop());
    }
  }

  private loop(): void {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(Math.max((now - this.lastTs) / 1000, 0.001), 0.05);
    this.lastTs = now;
    this.elapsed += dt;

    this.stepPhysics(dt);
    this.updateEffects(dt);
    this.updateCamera(dt);

    const self = this.tanks.get(this.selfId);
    this.audio.updateEngine(
      self ? Math.min(1, Math.hypot(self.vx, self.vz) / 18) : 0,
      this.phase === 'PLAYING' && Boolean(self?.alive),
    );

    this.renderer.render(this.scene, this.camera);
    this.pushHud(false);
    this.scheduleNextFrame();
  }

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    this.keys.add(e.code);
    if (e.code === 'KeyR' && this.phase === 'PLAYING') {
      this.triggerRepair();
    }
    if (e.code === 'KeyC' && this.phase === 'PLAYING') {
      const order: CameraMode[] = ['chase', 'tactical', 'overhead'];
      const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
      this.setCameraMode(next);
    }
    if (e.code === 'Space' && this.phase === 'PLAYING') {
      e.preventDefault();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent): void => {
    // On touch devices TankTouchControls owns aiming — ignore synthetic mousemove events
    if (this.isMobileTouch) return;
    const caps = (e as MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } }).sourceCapabilities;
    if (caps?.firesTouchEvents) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.cursorNdcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.cursorNdcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.cursorInside = true;
    }
    if (this.phase !== 'PLAYING') return;
    if (this.cameraMode !== 'chase') {
      if (this.rightMouseDown && this.lastMouseX !== null) {
        const dx = THREE.MathUtils.clamp(e.clientX - this.lastMouseX, -60, 60);
        this.orthoYaw -= dx * 0.0055;
      }
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      return;
    }
    if (document.pointerLockElement === this.renderer.domElement) {
      const mx = THREE.MathUtils.clamp(e.movementX, -60, 60);
      const my = THREE.MathUtils.clamp(e.movementY, -40, 40);
      this.aimYaw -= mx * 0.0036;
      this.aimPitch = THREE.MathUtils.clamp(this.aimPitch - my * 0.0014, -0.1, 0.16);
    } else if (this.lastMouseX !== null && this.lastMouseY !== null) {
      const dx = THREE.MathUtils.clamp(e.clientX - this.lastMouseX, -60, 60);
      const dy = THREE.MathUtils.clamp(e.clientY - this.lastMouseY, -40, 40);
      const boost = this.rightMouseDown ? 1.55 : 1.15;
      this.aimYaw -= dx * 0.0046 * boost;
      this.aimPitch = THREE.MathUtils.clamp(this.aimPitch - dy * 0.0014 * boost, -0.1, 0.16);
    }
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  };

  private onMouseLeave = (): void => {
    this.cursorInside = false;
    this.lastMouseX = null;
    this.lastMouseY = null;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'PLAYING') return;
    this.audio.unlock();
    if (e.button === 2) {
      this.rightMouseDown = true;
      return;
    }
    if (e.button !== 0) return;
    this.mouseDown = true;
    // Try pointer lock in Chase mode on non-touch desktop for limitless 360 mouse look
    if (
      this.cameraMode === 'chase' &&
      !window.matchMedia('(pointer: coarse)').matches &&
      document.pointerLockElement !== this.renderer.domElement &&
      this.renderer.domElement.requestPointerLock
    ) {
      try {
        const res = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
        res?.catch?.(() => {});
      } catch {
        // Iframe may block pointer lock; relative + edge turn handles it cleanly
      }
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 2) this.rightMouseDown = false;
    if (e.button === 0) this.mouseDown = false;
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.phase === 'PLAYING') e.preventDefault();
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.mouseDown = false;
    this.rightMouseDown = false;
    this.touchFire = false;
    this.touchBoost = false;
    this.driveX = 0;
    this.driveY = 0;
    this.aimStickActive = false;
    this.cursorInside = false;
    this.lastMouseX = null;
    this.lastMouseY = null;
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    this.renderer.domElement.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('mouseleave', this.onMouseLeave);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('mouseup', this.onMouseUp);
  }

  dispose(): void {
    this.disposed = true;
    if (this.isTimeoutFrame) clearTimeout(this.rafId);
    else cancelAnimationFrame(this.rafId);

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.renderer.domElement.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('mouseleave', this.onMouseLeave);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.contextLostHandler);

    this.clearTanks();
    this.map.dispose();
    this.textures.dispose();
    this.envTex.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
