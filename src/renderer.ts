import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BALL_RADIUS, TABLE, WALL_H, WALL_T } from './config';
import type { Physics } from './physics';
import { BUMPERS, FLIPPERS, WALLS } from './table';

// Physics (x, y) -> Three (x, height, -y). A physics angle t maps to rotation.y = t.
const CAMERA_ELEVATION = (62 * Math.PI) / 180;
const CAMERA_TARGET = new THREE.Vector3(0, 0, -4);

function playfieldTexture(): THREE.CanvasTexture {
  const w = 512, h = 1024;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#1b1458'); grad.addColorStop(0.55, '#14103f'); grad.addColorStop(1, '#0a0824');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(140,120,255,0.18)'; g.lineWidth = 2;
  for (let i = 1; i < 6; i++) { g.beginPath(); g.arc(w / 2, h * 0.3, i * 46, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(w * 0.8, h * 0.0, w * 0.2, h); // shooter lane
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export class Renderer {
  private readonly gl: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(40, 1, 1, 600);
  private readonly ballMesh: THREE.Mesh;
  private readonly shadow: THREE.Mesh;
  private readonly flipperMeshes: THREE.Object3D[] = [];
  private readonly bumperMats: THREE.MeshStandardMaterial[] = [];
  private readonly flash: number[] = BUMPERS.map(() => 0);

  constructor(private readonly host: HTMLElement, private readonly physics: Physics) {
    this.gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.gl.toneMapping = THREE.ACESFilmicToneMapping;
    host.appendChild(this.gl.domElement);

    const pmrem = new THREE.PMREMGenerator(this.gl);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.background = new THREE.Color(0x07070f);

    this.scene.add(new THREE.HemisphereLight(0xaab4ff, 0x221a44, 0.7));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(-30, 80, 40);
    this.scene.add(sun);

    // Playfield
    const field = new THREE.Mesh(
      new THREE.PlaneGeometry(TABLE.halfW * 2, TABLE.halfH * 2 + 2).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: playfieldTexture(), roughness: 0.55, metalness: 0.05 }),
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
      new THREE.MeshStandardMaterial({ color: 0xc9cfe8, metalness: 0.9, roughness: 0.25 }),
    ));

    // Bumpers
    for (const b of BUMPERS) {
      const mat = new THREE.MeshStandardMaterial({ color: 0xff4d6d, emissive: 0xff2244, emissiveIntensity: 0.4, roughness: 0.4 });
      this.bumperMats.push(mat);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(b.r, b.r, 2.6, 32), mat);
      m.position.set(b.x, 1.3, -b.y);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(b.r * 0.6, b.r * 0.6, 0.4, 32),
        new THREE.MeshStandardMaterial({ color: 0xffe3ea, metalness: 0.6, roughness: 0.2 }),
      );
      cap.position.set(b.x, 2.8, -b.y);
      this.scene.add(m, cap);
    }

    // Flippers
    for (const def of FLIPPERS) {
      const r = def.thickness / 2;
      const geo = new THREE.CapsuleGeometry(r, def.length - def.thickness, 6, 16).rotateZ(Math.PI / 2);
      geo.translate((def.dir * def.length) / 2, 0, 0);
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffd25c, metalness: 0.5, roughness: 0.3 }));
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
    this.gl.render(this.scene, this.camera);
  }

  private resize(): void {
    const w = this.host.clientWidth || window.innerWidth;
    const h = this.host.clientHeight || window.innerHeight;
    this.gl.setSize(w, h, false);
    this.camera.aspect = w / h;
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
