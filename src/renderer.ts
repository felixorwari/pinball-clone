import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BALL_RADIUS, TABLE, WALL_H, WALL_T } from './config';
import type { Physics } from './physics';
import { createBumperMesh } from './bumper-mesh';
import { PostFx } from './postfx';
import { QualityController, bloomEnabled, pixelRatioFor, type QualityLevel } from './quality';
import { safeAspect } from './viewport';
import { createPlayfieldTexture, createSpaceBackdrop } from './table-art';
import { BUMPERS, FLIPPERS, WALLS } from './table';

// Physics (x, y) -> Three (x, height, -y). A physics angle t maps to rotation.y = t.
const CAMERA_ELEVATION = (62 * Math.PI) / 180;
const CAMERA_TARGET = new THREE.Vector3(0, 0, -4);

export class Renderer {
  private readonly gl: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(40, 1, 1, 600);
  private readonly ballMesh: THREE.Mesh;
  private readonly shadow: THREE.Mesh;
  private readonly flipperMeshes: THREE.Object3D[] = [];
  private readonly bumperMats: THREE.MeshStandardMaterial[] = [];
  private readonly flash: number[] = BUMPERS.map(() => 0);
  private readonly quality = new QualityController();
  private fx!: PostFx;

  constructor(private readonly host: HTMLElement, private readonly physics: Physics) {
    this.gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.gl.setPixelRatio(pixelRatioFor(this.quality.level, window.devicePixelRatio));
    this.gl.toneMapping = THREE.ACESFilmicToneMapping;
    host.appendChild(this.gl.domElement);

    const pmrem = new THREE.PMREMGenerator(this.gl);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.background = createSpaceBackdrop();

    this.scene.add(new THREE.HemisphereLight(0xaab4ff, 0x221a44, 0.5));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(-30, 80, 40);
    this.scene.add(sun);

    // Playfield
    const field = new THREE.Mesh(
      new THREE.PlaneGeometry(TABLE.halfW * 2, TABLE.halfH * 2 + 2).rotateX(-Math.PI / 2),
      new THREE.MeshPhysicalMaterial({ map: createPlayfieldTexture(), alphaTest: 0.5, roughness: 0.6, clearcoat: 0.6, clearcoatRoughness: 0.15, envMapIntensity: 0.25 }),
    );
    this.scene.add(field);

    // Static walls, merged into one draw call
    const wallGeoms = WALLS.map((w) => {
      const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1];
      const g = new THREE.BoxGeometry(Math.hypot(dx, dy) + WALL_T, WALL_H, WALL_T);
      g.rotateY(Math.atan2(dy, dx));
      g.translate((w.a[0] + w.b[0]) / 2, WALL_H / 2, -(w.a[1] + w.b[1]) / 2);
      return g;
    });
    this.scene.add(new THREE.Mesh(
      mergeGeometries(wallGeoms),
      new THREE.MeshStandardMaterial({ color: 0x8890bb, metalness: 0.9, roughness: 0.3, envMapIntensity: 0.7 }),
    ));

    // Cabinet rails along both long sides, merged into one draw call
    const railLen = TABLE.halfH + (TABLE.halfH - TABLE.halfW) + 4; // from the drain up to where the arc begins
    const railX = TABLE.halfW + WALL_T / 2 + 1.8;
    const railZ = (TABLE.halfH + 2 - (TABLE.halfH - TABLE.halfW)) / 2;
    const rails = [-railX, railX].map((x) => new THREE.BoxGeometry(3, 4, railLen).translate(x, 2, railZ));
    this.scene.add(new THREE.Mesh(
      mergeGeometries(rails),
      new THREE.MeshStandardMaterial({ color: 0x555a85, metalness: 0.9, roughness: 0.35, envMapIntensity: 0.6 }),
    ));

    // Bumpers
    for (const b of BUMPERS) {
      const { group, flashMaterial } = createBumperMesh(b);
      this.bumperMats.push(flashMaterial);
      this.scene.add(group);
    }

    // Flippers
    for (const def of FLIPPERS) {
      const r = def.thickness / 2;
      const geo = new THREE.CapsuleGeometry(r, def.length - def.thickness, 6, 16).rotateZ(Math.PI / 2);
      geo.translate((def.dir * def.length) / 2, 0, 0);
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xd9a93f, metalness: 0.5, roughness: 0.4, envMapIntensity: 0.4 }));
      const pivot = new THREE.Group();
      pivot.position.set(def.px, r + 0.2, -def.py);
      pivot.add(mesh);
      this.flipperMeshes.push(pivot);
      this.scene.add(pivot);
    }

    // Ball + blob shadow
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_RADIUS, 32, 24),
      new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.12, envMapIntensity: 1.4 }),
    );
    this.scene.add(this.ballMesh);
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(BALL_RADIUS * 1.15, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }),
    );
    this.shadow.position.y = 0.02;
    this.scene.add(this.shadow);

    this.fx = new PostFx(this.gl, this.scene, this.camera);
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  flashBumper(i: number): void { this.flash[i] = 1; }

  render(alpha: number, dt: number): void {
    const p = this.physics;
    const x = p.prevX + (p.x - p.prevX) * alpha;
    const y = p.prevY + (p.y - p.prevY) * alpha;
    this.ballMesh.position.set(x, BALL_RADIUS, -y);
    this.shadow.position.set(x + 0.4, 0.02, -y + 0.4);

    p.flippers.forEach((f, i) => {
      this.flipperMeshes[i].rotation.y = f.prevAngle + (f.angle - f.prevAngle) * alpha;
    });

    for (let i = 0; i < this.flash.length; i++) {
      this.flash[i] = Math.max(0, this.flash[i] - dt * 5);
      this.bumperMats[i].emissiveIntensity = 0.4 + this.flash[i] * 3;
    }
    if (this.quality.update(dt * 1000)) this.applyQuality();
    this.fx.render();
  }

  /** Manual quality toggle (Q key): high -> medium -> low -> high. */
  cycleQuality(): QualityLevel {
    const level = this.quality.cycle();
    this.applyQuality();
    return level;
  }

  private applyQuality(): void {
    const level = this.quality.level;
    this.gl.setPixelRatio(pixelRatioFor(level, window.devicePixelRatio));
    this.fx.setBloomEnabled(bloomEnabled(level));
    this.resize();
  }

  private resize(): void {
    const w = this.host.clientWidth || window.innerWidth;
    const h = this.host.clientHeight || window.innerHeight;
    if (w > 0 && h > 0) {
      this.gl.setSize(w, h, false);
      this.fx.setSize(w, h, this.gl.getPixelRatio());
    }
    this.camera.aspect = safeAspect(w, h);
    this.camera.updateProjectionMatrix();
    this.fitCamera();
  }

  /** Pull the camera back along a fixed tilt until the whole table is on screen (any aspect ratio). */
  private fitCamera(): void {
    const corners = [
      new THREE.Vector3(-TABLE.halfW, 0, -TABLE.halfH), new THREE.Vector3(TABLE.halfW, 0, -TABLE.halfH),
      new THREE.Vector3(-TABLE.halfW, 0, TABLE.halfH), new THREE.Vector3(TABLE.halfW, 0, TABLE.halfH),
    ];
    const dir = new THREE.Vector3(0, Math.sin(CAMERA_ELEVATION), Math.cos(CAMERA_ELEVATION));
    const v = new THREE.Vector3();
    let lo = 20, hi = 500;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      this.camera.position.copy(CAMERA_TARGET).addScaledVector(dir, mid);
      this.camera.lookAt(CAMERA_TARGET);
      this.camera.updateMatrixWorld();
      const fits = corners.every((c) => {
        v.copy(c).project(this.camera);
        return Math.abs(v.x) <= 0.9 && Math.abs(v.y) <= 0.86;
      });
      if (fits) hi = mid; else lo = mid;
    }
    this.camera.position.copy(CAMERA_TARGET).addScaledVector(dir, hi);
    this.camera.lookAt(CAMERA_TARGET);
  }
}
