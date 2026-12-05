import {
  Color3,
  Color4,
  Constants,
  DirectionalLight,
  DynamicTexture,
  FresnelParameters,
  HemisphericLight,
  type InstancedMesh,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
  UniversalCamera,
  Vector3,
  VertexData,
  type AbstractEngine,
} from '@babylonjs/core';
import type { CharacterDef } from '../config/characters';
import { PROMOS, type Promo } from '../config/promos';
import { buildDriver, buildVehicle, PartList } from './karts3d';
import { Kit, type SceneryHost } from './kit';
import { Mats } from './materials';
import { seededRandom, smooth, valueNoise } from './noise';
import { buildScenery } from './scenery';
import type { HitCause } from '../net/protocol';
import { BARRIER_AT, coinPositions, itemBoxPositions, PAD, WORKS, worksPositions, type Pad, type Track } from './track';

export interface TireView {
  /** Va pegado al suelo (lleva la sombra). */
  root: TransformNode;
  /** La llanta en sí: sube y baja respecto al suelo. */
  lift: TransformNode;
}

export interface KartView {
  root: TransformNode;
  /** Carrocería: gira al recibir un golpe y se ladea al derrapar. */
  body: TransformNode;
  flame: Mesh;
  /** Chispas del derrape en las llantas traseras. */
  sparks: Mesh[];
  /** Llantas delanteras, que giran con la dirección. */
  steer: TransformNode[];
  /** Letrero con el nombre (los demás karts). */
  label: Mesh | null;
  /** Llanta que se lleva detrás como escudo. */
  shield: Mesh;
  /** Cuánto debe subir la cámara para ver por encima de este vehículo. */
  camLift: number;
  /** Mallas de la carrocería y el piloto con su material normal, para hacerlas destellar al ser invencible. */
  paint: { mesh: Mesh; base: StandardMaterial }[];
  /** Radios (ancho, alto, largo) y altura del centro de la burbuja que envuelve al vehículo invencible. */
  bubble: [number, number, number, number];
  /** Burbuja y destellos de invencible: se arman la primera vez que hacen falta. */
  aura: KartAura | null;
  dispose(): void;
}

interface KartAura {
  node: TransformNode;
  bubble: Mesh;
  stars: InstancedMesh[];
}

export type ProjectileKind = 'straight' | 'homing' | 'leader';
export const PROJECTILE_KINDS: ProjectileKind[] = ['straight', 'homing', 'leader'];

/** Colores por los que pasa un vehículo invencible (chontaduro): el arcoíris completo, bien encendido. */
const RAINBOW = ['#ff2d20', '#ff8a00', '#ffe100', '#22d43a', '#00c8ff', '#2f5bff', '#9a3dff', '#ff38cf'];
/** Cuántos destellos le dan vueltas a un vehículo invencible. */
const AURA_STARS = 6;
const SPARK_COLORS = ['#ffffff!1', '#4fc3ff!1', '#ff8c1a!1'];

interface Rail {
  /** Distancia lateral a la línea central (negativa = izquierda). */
  lat: number;
  /** Altura sobre la carretera. */
  y: number;
  /** Va pegado a la barrera: donde la barrera se acerca a la carretera (puente, túnel), se acerca con ella. */
  atWall?: boolean;
}

interface Band {
  a: Rail;
  b: Rail;
  /** Hacia dónde mira la cara: arriba, hacia la pista o hacia afuera. */
  face: 'up' | 'in' | 'out';
  u0?: number;
  u1?: number;
}

function hex(c: string): Color3 {
  return Color3.FromHexString(c);
}

function mergeOrKeep(list: Mesh[]): Mesh {
  if (list.length === 1) {
    const m = list[0];
    m.bakeCurrentTransformIntoVertices();
    return m;
  }
  return Mesh.MergeMeshes(list, true, true) as Mesh;
}

/** Todo lo visual de una pista: terreno, carretera, ciudad, karts y objetos. */
export class World implements SceneryHost {
  readonly scene: Scene;
  readonly camera: UniversalCamera;
  readonly mats: Mats;
  readonly track: Track;
  /** Cuánto se corre una sombra en el suelo por cada unidad de altura. */
  readonly sun: { x: number; z: number };
  /** Lugares emblemáticos de la pista: su nombre aparece en pantalla al acercarse. */
  readonly landmarks: { name: string; s: number }[];
  private readonly boxes: { node: TransformNode; blob: Mesh; baseY: number }[] = [];
  private readonly coins: { mesh: TransformNode; baseY: number }[] = [];
  /** La moneda de la que salen las demás (para la que salta al usar el poder). */
  private coinBase: Mesh | null = null;
  /** Vallas de obra: `fall` va de 0 (parada) a 1 (tumbada). */
  private readonly works: { node: TransformNode; fall: number; down: boolean }[] = [];
  private worksLamp: StandardMaterial | null = null;
  private readonly animations: ((dt: number, time: number) => void)[] = [];
  private readonly startLights: Mesh[] = [];
  private oilMat: StandardMaterial | null = null;
  private readonly glow = new WeakMap<KartView, number>();
  /** Material de las burbujas de invencible: una sola para todos, que va cambiando de color. */
  private auraMat: StandardMaterial | null = null;
  private auraStar: Mesh | null = null;
  private rainbow: StandardMaterial[] | null = null;
  private time = 0;

  constructor(engine: AbstractEngine, track: Track) {
    this.track = track;
    const def = track.def;
    const pal = def.palette;
    const scene = new Scene(engine);
    this.scene = scene;
    this.mats = new Mats(scene);
    scene.skipPointerMovePicking = true;
    const fog = hex(pal.fog);
    scene.clearColor = new Color4(fog.r, fog.g, fog.b, 1);
    scene.fogMode = Scene.FOGMODE_LINEAR;
    scene.fogColor = fog;
    scene.fogStart = def.fog[0];
    scene.fogEnd = def.fog[1];
    scene.ambientColor = new Color3(0.3, 0.3, 0.3);

    const hemi = new HemisphericLight('hemi', new Vector3(0.1, 1, 0.1), scene);
    hemi.intensity = pal.ambient;
    hemi.diffuse = hex(pal.skyHorizon).scale(0.5).add(new Color3(0.5, 0.5, 0.5));
    hemi.groundColor = new Color3(0.36, 0.36, 0.4);
    hemi.specular = Color3.Black();

    const sunDir = new Vector3(def.sunDir[0], def.sunDir[1], def.sunDir[2]).normalize();
    const sun = new DirectionalLight('sun', sunDir, scene);
    sun.intensity = pal.sunIntensity;
    sun.diffuse = hex(pal.sun);
    // Las sombras pintadas se alargan un poco más que el sol real para que se noten desde la pista.
    const flat = Math.hypot(sunDir.x, sunDir.z) || 1;
    this.sun = { x: (sunDir.x / flat) * 0.95, z: (sunDir.z / flat) * 0.95 };

    this.camera = new UniversalCamera('cam', new Vector3(0, 30, -40), scene);
    this.camera.fov = 1.0;
    this.camera.minZ = 1;
    this.camera.maxZ = 4000;
    this.camera.inputs.clear();

    this.buildSky();
    this.buildTerrain();
    this.buildRoad();
    this.buildPads();
    this.buildItemBoxes();
    this.buildCoins();
    this.buildWorks();

    const kit = new Kit(scene, track, seededRandom(def.id), this);
    this.buildStart(kit);
    this.buildBoards(kit);
    buildScenery(kit);
    this.landmarks = kit.landmarks;
    kit.finish((mesh, bucket) => {
      mesh.material = this.mats.get(bucket.mat);
      mesh.applyFog = bucket.fog;
      mesh.isPickable = false;
      mesh.freezeWorldMatrix();
    });
  }

  // ------------------------------------------------------------ SceneryHost

  animate(fn: (dt: number, time: number) => void): void {
    this.animations.push(fn);
  }

  // ------------------------------------------------------------ por cuadro

  /** Animaciones del escenario. Se llama una vez por cuadro. */
  update(dt: number): void {
    this.time += dt;
    const t = this.time;
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      b.node.rotation.y = t * 1.4 + i;
      b.node.position.y = b.baseY + Math.sin(t * 2.2 + i) * 0.15;
    }
    for (let i = 0; i < this.coins.length; i++) {
      const c = this.coins[i];
      c.mesh.rotation.y = t * 3 + i * 0.7;
      c.mesh.position.y = c.baseY + Math.sin(t * 3 + i) * 0.12;
    }
    // Las vallas de obra caen de golpe y se vuelven a parar despacio; sus luces titilan.
    for (const w of this.works) {
      const goal = w.down ? 1 : 0;
      if (w.fall === goal) continue;
      w.fall = goal > w.fall ? Math.min(1, w.fall + dt * 7) : Math.max(0, w.fall - dt * 1.6);
      w.node.rotation.x = w.fall * 1.5;
    }
    if (this.worksLamp) this.worksLamp.emissiveColor.set(1, 0.62, 0.05).scaleInPlace(Math.sin(t * 7) > 0 ? 1 : 0.25);
    // La burbuja de invencible recorre el arcoíris.
    if (this.auraMat) Color3.HSVtoRGBToRef((t * 300) % 360, 0.7, 1, this.auraMat.emissiveColor);
    // De atrás hacia adelante: un efecto puede quitarse de la lista al terminar.
    for (let i = this.animations.length - 1; i >= 0; i--) this.animations[i](dt, t);
  }

  /**
   * Coloca un kart sobre la carretera, inclinado según la pendiente. Devuelve su altura.
   * @param s distancia del kart a lo largo de la pista
   */
  placeKart(view: KartView, x: number, z: number, h: number, s: number): number {
    const t = this.track;
    const p = t.pointAt(s);
    const along = (Math.sin(h) * p.tx + Math.cos(h) * p.tz) * 1.3;
    const yF = t.elevAt(s + along);
    const yB = t.elevAt(s - along);
    const y = (yF + yB) / 2;
    view.root.position.set(x, y, z);
    view.root.rotation.y = h;
    view.root.rotation.x = -Math.atan2(yF - yB, 2.6);
    return y;
  }

  /** Muestra u oculta las cajas de poderes. `off` trae los índices de las que no están. */
  setBoxes(off: ReadonlySet<number> | null): void {
    this.boxes.forEach((b, i) => {
      const on = !off || !off.has(i);
      b.node.setEnabled(on);
      b.blob.setEnabled(on);
    });
  }

  /** Muestra u oculta las monedas de la pista. `off` trae los índices de las que ya se recogieron. */
  setCoins(off: ReadonlySet<number> | null): void {
    this.coins.forEach((c, i) => c.mesh.setEnabled(!off || !off.has(i)));
  }

  /**
   * Invencible (chontaduro): mientras dura, el vehículo y el piloto destellan con todos los colores,
   * los envuelve una burbuja de energía y les dan vueltas unos destellos. Al terminar vuelven a sus colores.
   * @param ending se está acabando: la burbuja titila para avisar
   */
  setProtected(view: KartView, on: boolean, ending = false): void {
    const was = this.glow.get(view) ?? -1;
    if (!on) {
      if (was === -1) return;
      this.glow.set(view, -1);
      for (const p of view.paint) p.mesh.material = p.base;
      view.aura?.node.setEnabled(false);
      return;
    }
    const t = this.time;
    // Los materiales solo se cambian cuando toca rotar los colores, no en cada cuadro.
    const state = Math.floor(t * 14);
    if (was !== state) {
      this.glow.set(view, state);
      view.paint.forEach((p, i) => {
        p.mesh.material = this.rainbowMat(i * 3 + state);
      });
    }
    const aura = (view.aura ??= this.buildAura(view));
    if (was === -1) {
      aura.node.setEnabled(true);
      this.sparkle(view.root, view.bubble[3], '#ffffff');
    }
    const [rx, ry, rz, cy] = view.bubble;
    const pulse = 1 + Math.sin(t * 9) * 0.05;
    aura.bubble.scaling.set(rx * pulse, ry * pulse, rz * pulse);
    aura.bubble.visibility = ending && Math.sin(t * 26) < 0 ? 0.2 : 1;
    aura.stars.forEach((star, i) => {
      const a = t * 4.2 + (i / AURA_STARS) * Math.PI * 2;
      star.position.set(Math.cos(a) * rx * 1.08, cy + Math.sin(t * 3.1 + i * 2.1) * ry * 0.6, Math.sin(a) * rz * 1.08);
      star.rotation.y = t * 9 + i;
      const size = 0.75 + 0.55 * Math.abs(Math.sin(t * 8 + i * 1.7));
      star.scaling.set(size, size * 2, size);
    });
  }

  /** Colores del destello de invencible. Brillan casi sin depender de la luz, para que salgan puros y no lavados. */
  private rainbowMat(i: number): StandardMaterial {
    this.rainbow ??= RAINBOW.map((c, n) => {
      const m = new StandardMaterial(`rainbow${n}`, this.scene);
      const color = hex(c);
      m.diffuseColor = color.scale(0.3);
      m.emissiveColor = color.scale(0.82);
      m.specularColor = Color3.Black();
      return m;
    });
    return this.rainbow[i % this.rainbow.length];
  }

  /** Burbuja de energía y destellos que rodean a un vehículo invencible. */
  private buildAura(view: KartView): KartAura {
    const scene = this.scene;
    if (!this.auraMat) {
      // Solo se ve el borde, que brilla; por el centro se sigue viendo el vehículo y la pista.
      const m = new StandardMaterial('aura', scene);
      m.diffuseColor = Color3.Black();
      m.specularColor = Color3.Black();
      m.emissiveColor = Color3.White();
      m.disableLighting = true;
      m.alpha = 0.03;
      m.alphaMode = Constants.ALPHA_ADD;
      m.disableDepthWrite = true;
      m.fogEnabled = false;
      const rim = new FresnelParameters();
      rim.leftColor = Color3.White();
      rim.rightColor = Color3.Black();
      rim.bias = 0.02;
      rim.power = 0.55;
      m.opacityFresnelParameters = rim;
      this.auraMat = m;
    }
    if (!this.auraStar) {
      const star = MeshBuilder.CreatePolyhedron('auraStar', { type: 1, size: 0.17 }, scene);
      star.material = this.mats.get('#fff7c2!1');
      star.isPickable = false;
      star.isVisible = false;
      this.auraStar = star;
    }
    const node = new TransformNode('aura', scene);
    node.parent = view.root;
    const bubble = MeshBuilder.CreateSphere('auraBubble', { diameter: 2, segments: 14 }, scene);
    bubble.material = this.auraMat;
    bubble.isPickable = false;
    bubble.parent = node;
    bubble.position.y = view.bubble[3];
    const stars: InstancedMesh[] = [];
    for (let i = 0; i < AURA_STARS; i++) {
      const star = this.auraStar.createInstance('auraStar');
      star.isPickable = false;
      star.parent = node;
      stars.push(star);
    }
    return { node, bubble, stars };
  }

  /** Semáforo de salida: `red` luces rojas encendidas, o todas en verde. */
  setStartLights(red: number, green = false): void {
    this.startLights.forEach((light, i) => {
      light.material = this.mats.get(green ? '#22c55e!1' : i < red ? '#ef4444!1' : '#2b3038');
    });
  }

  dispose(): void {
    this.scene.dispose();
  }

  // ------------------------------------------------------------ cielo

  private buildSky(): void {
    const pal = this.track.def.palette;
    const top = hex(pal.skyTop);
    const horizon = hex(pal.skyHorizon);
    const fog = hex(pal.fog);
    const dome = MeshBuilder.CreateSphere('sky', { diameter: 3600, segments: 20, sideOrientation: Mesh.BACKSIDE }, this.scene);
    const pos = dome.getVerticesData('position') as number[];
    const colors: number[] = [];
    for (let i = 0; i < pos.length; i += 3) {
      const t = pos[i + 1] / 1800;
      let c: Color3;
      if (t <= 0.02) c = fog;
      else if (t < 0.12) c = Color3.Lerp(fog, horizon, (t - 0.02) / 0.1);
      else c = Color3.Lerp(horizon, top, Math.pow((t - 0.12) / 0.88, 0.55));
      colors.push(c.r, c.g, c.b, 1);
    }
    dome.setVerticesData('color', colors);
    const m = new StandardMaterial('skyMat', this.scene);
    m.disableLighting = true;
    m.emissiveColor = Color3.White();
    m.diffuseColor = Color3.Black();
    m.specularColor = Color3.Black();
    m.fogEnabled = false;
    dome.material = m;
    dome.infiniteDistance = true;
    dome.applyFog = false;
    dome.isPickable = false;
  }

  // ------------------------------------------------------------ terreno

  private buildTerrain(): void {
    const t = this.track;
    const pal = t.def.palette;
    const sea = t.def.terrain.sea;
    const M = 480;
    const x0 = t.bounds.minX - M;
    const x1 = t.bounds.maxX + M;
    const z0 = t.bounds.minZ - M;
    const z1 = t.bounds.maxZ + M;
    // Cuadros de unas 8 unidades. Un recorrido largo ocupa más mapa y necesita más cuadros.
    const N = Math.max(150, Math.min(230, Math.round(Math.max(x1 - x0, z1 - z0) / 8.3)));

    const cA = hex(pal.groundA);
    const cB = hex(pal.groundB);
    const cSlope = hex(pal.slope);
    const cPeak = hex(pal.peak);
    const cSand = hex(pal.sand ?? pal.groundA);
    const cDeep = cSand.scale(0.55);

    const positions: number[] = [];
    const colors: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    /** Agrega un punto del terreno con su altura y su color. Devuelve su índice. */
    const vertex = (x: number, z: number): number => {
      const y = t.groundAt(x, z);
      const rel = t.lastHeight - t.lastRoad;
      positions.push(x, y, z);
      uvs.push(x / 14, z / 14);

      const n1 = valueNoise(x * 0.045, z * 0.045, 3);
      const n2 = valueNoise(x * 0.19, z * 0.19, 9);
      let c = Color3.Lerp(cA, cB, n1).scale(0.9 + 0.2 * n2);
      c = Color3.Lerp(c, cSlope.scale(0.9 + 0.2 * n2), smooth((rel - 5) / (pal.peakAt * 0.4)));
      c = Color3.Lerp(c, cPeak.scale(0.92 + 0.16 * n1), smooth((rel - pal.peakAt * 0.55) / (pal.peakAt * 0.45)));
      if (sea) {
        const above = y - sea.level;
        if (above < 1.8) c = Color3.Lerp(cSand, c, smooth((above - 0.5) / 1.3));
        if (above < 0) c = Color3.Lerp(c, cDeep, smooth(-above / 3));
      }
      colors.push(c.r, c.g, c.b, 1);
      return positions.length / 3 - 1;
    };
    const cw = (x1 - x0) / N;
    const ch = (z1 - z0) / N;
    for (let iz = 0; iz <= N; iz++) {
      for (let ix = 0; ix <= N; ix++) vertex(x0 + cw * ix, z0 + ch * iz);
    }

    // Alrededor de los túneles la cuadrícula es más fina: con cuadros grandes el terreno
    // se metería dentro del túnel y del foso de sus rampas.
    const area = t.sunkArea(30);
    // Cada cuadro fino tiene que caber dentro del grosor del muro.
    const FINE = Math.max(4, Math.ceil(Math.hypot(cw, ch) / 2.9));
    let px0 = 0;
    let px1 = 0;
    let pz0 = 0;
    let pz1 = 0;
    if (area) {
      px0 = Math.max(0, Math.floor((area.x0 - x0) / cw));
      px1 = Math.min(N, Math.ceil((area.x1 - x0) / cw));
      pz0 = Math.max(0, Math.floor((area.z0 - z0) / ch));
      pz1 = Math.min(N, Math.ceil((area.z1 - z0) / ch));
    }
    for (let iz = 0; iz < N; iz++) {
      for (let ix = 0; ix < N; ix++) {
        if (ix >= px0 && ix < px1 && iz >= pz0 && iz < pz1) continue;
        const a = iz * (N + 1) + ix;
        const b = a + 1;
        const c = a + N + 1;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
    /** Puntos del borde de la zona fina: [punto, vecino grueso a, vecino grueso b, fracción entre los dos]. */
    const seam: [number, number, number, number][] = [];
    if (px1 > px0 && pz1 > pz0) {
      const nx = (px1 - px0) * FINE;
      const nz = (pz1 - pz0) * FINE;
      const base = positions.length / 3;
      const coarse = (ix: number, iz: number) => iz * (N + 1) + ix;
      for (let jz = 0; jz <= nz; jz++) {
        for (let jx = 0; jx <= nx; jx++) {
          const v = vertex(x0 + cw * (px0 + jx / FINE), z0 + ch * (pz0 + jz / FINE));
          const onZ = jz === 0 || jz === nz;
          const onX = jx === 0 || jx === nx;
          if (!onZ && !onX) continue;
          // En el borde, el punto fino toma la altura y el color de la línea entre los dos puntos gruesos
          // que tiene a los lados: así las dos cuadrículas calzan sin dejar rendijas.
          const along = onZ ? jx : jz;
          const lo = Math.floor(along / FINE);
          const hi = Math.ceil(along / FINE);
          const f = along / FINE - lo;
          const a = onZ ? coarse(px0 + lo, pz0 + jz / FINE) : coarse(px0 + jx / FINE, pz0 + lo);
          const b = onZ ? coarse(px0 + hi, pz0 + jz / FINE) : coarse(px0 + jx / FINE, pz0 + hi);
          positions[v * 3 + 1] = positions[a * 3 + 1] + (positions[b * 3 + 1] - positions[a * 3 + 1]) * f;
          for (let q = 0; q < 3; q++) colors[v * 4 + q] = colors[a * 4 + q] + (colors[b * 4 + q] - colors[a * 4 + q]) * f;
          seam.push([v, a, b, f]);
        }
      }
      for (let jz = 0; jz < nz; jz++) {
        for (let jx = 0; jx < nx; jx++) {
          const a = base + jz * (nx + 1) + jx;
          const b = a + 1;
          const c = a + nx + 1;
          const d = c + 1;
          indices.push(a, b, c, b, d, c);
        }
      }
    }
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    // En la costura, cada cuadrícula solo conoce sus propios triángulos: se promedian las normales
    // de los dos lados para que la luz no marque una raya.
    const sum = new Map<number, [number, number, number]>();
    for (const [v, a, , f] of seam) {
      if (f !== 0) continue;
      const n: [number, number, number] = [normals[v * 3] + normals[a * 3], normals[v * 3 + 1] + normals[a * 3 + 1], normals[v * 3 + 2] + normals[a * 3 + 2]];
      const l = Math.hypot(n[0], n[1], n[2]) || 1;
      sum.set(a, [n[0] / l, n[1] / l, n[2] / l]);
    }
    for (const [a, n] of sum) for (let q = 0; q < 3; q++) normals[a * 3 + q] = n[q];
    for (const [v, a, b, f] of seam) {
      for (let q = 0; q < 3; q++) normals[v * 3 + q] = normals[a * 3 + q] + (normals[b * 3 + q] - normals[a * 3 + q]) * f;
    }
    const vd = new VertexData();
    vd.positions = positions;
    vd.indices = indices;
    vd.normals = normals;
    vd.colors = colors;
    vd.uvs = uvs;
    const ground = new Mesh('terrain', this.scene);
    vd.applyToMesh(ground);

    const detail = this.mats.texture('tex-ground', 256, 256, (ctx, w, h) => {
      const rnd = seededRandom('ground');
      ctx.fillStyle = '#eeeeee';
      ctx.fillRect(0, 0, w, h);
      // Manchas suaves claras y oscuras (se repiten sin costura en los bordes).
      for (let i = 0; i < 420; i++) {
        const dark = rnd() < 0.55;
        ctx.fillStyle = dark ? `rgba(0,0,0,${(0.025 + rnd() * 0.05).toFixed(3)})` : `rgba(255,255,255,${(0.12 + rnd() * 0.25).toFixed(3)})`;
        const r = 3 + rnd() * 11;
        const x = rnd() * w;
        const y = rnd() * h;
        for (const ox of [-w, 0, w]) {
          for (const oy of [-h, 0, h]) {
            ctx.beginPath();
            ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    });
    const m = new StandardMaterial('terrainMat', this.scene);
    m.diffuseTexture = detail;
    m.specularColor = Color3.Black();
    ground.material = m;
    ground.isPickable = false;
    ground.freezeWorldMatrix();

    const river = t.def.river;
    if (pal.water && (sea || (river && t.river))) {
      const waves = this.mats.texture('tex-water', 256, 256, (ctx, w, h) => {
        const rnd = seededRandom('water');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(0,40,80,0.16)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 46; i++) {
          const x = rnd() * w;
          const y = rnd() * h;
          const len = 18 + rnd() * 34;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + len / 2, y - 5, x + len, y);
          ctx.stroke();
        }
      });
      waves.uScale = 150;
      waves.vScale = 150;
      const wm = new StandardMaterial('waterMat', this.scene);
      wm.diffuseColor = hex(pal.water);
      wm.diffuseTexture = waves;
      wm.emissiveColor = hex(pal.water).scale(0.28);
      wm.specularColor = new Color3(0.35, 0.35, 0.35);
      wm.specularPower = 48;
      wm.alpha = 0.84;
      if (sea) {
        const water = MeshBuilder.CreateGround('water', { width: 5000, height: 5000 }, this.scene);
        water.position.set((x0 + x1) / 2, sea.level, (z0 + z1) / 2);
        water.material = wm;
        water.isPickable = false;
      }
      if (river && t.river) {
        // El río es una cinta de agua que sigue su cauce, a la altura de la calle menos lo que baje la orilla.
        const r = t.river;
        const half = river.half + 4;
        const wp: number[] = [];
        const wn: number[] = [];
        const wu: number[] = [];
        const wi: number[] = [];
        const count = r.length / 2;
        for (let i = 0; i < count; i++) {
          const ax = r[Math.max(0, i - 1) * 2];
          const az = r[Math.max(0, i - 1) * 2 + 1];
          const bx = r[Math.min(count - 1, i + 1) * 2];
          const bz = r[Math.min(count - 1, i + 1) * 2 + 1];
          const l = Math.hypot(bx - ax, bz - az) || 1;
          const nx = (bz - az) / l;
          const nz = -(bx - ax) / l;
          const x = r[i * 2];
          const z = r[i * 2 + 1];
          t.heightAt(x, z);
          const y = t.lastRoad + river.level;
          for (const side of [-1, 1]) {
            wp.push(x + nx * side * half, y, z + nz * side * half);
            wn.push(0, 1, 0);
            wu.push((x + nx * side * half) / 5000, (z + nz * side * half) / 5000);
          }
          if (i > 0) {
            const a = (i - 1) * 2;
            wi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a + 2, a + 1, a, a + 2, a + 3, a + 1);
          }
        }
        const wd = new VertexData();
        wd.positions = wp;
        wd.normals = wn;
        wd.uvs = wu;
        wd.indices = wi;
        const water = new Mesh('river', this.scene);
        wd.applyToMesh(water);
        water.material = wm;
        water.isPickable = false;
      }
      this.animate((dt) => {
        waves.uOffset += dt * 0.012;
        waves.vOffset += dt * 0.007;
      });
    }
  }

  // ------------------------------------------------------------ carretera

  /** Construye franjas a lo largo de toda la pista (carretera, bordillos, barreras). */
  private bands(name: string, bands: Band[], vTile: number, mat: StandardMaterial): Mesh {
    const t = this.track;
    const N = t.samples.length;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const tri = (i1: number, i2: number, i3: number, wx: number, wy: number, wz: number) => {
      const ux = positions[i1 * 3] - positions[i2 * 3];
      const uy = positions[i1 * 3 + 1] - positions[i2 * 3 + 1];
      const uz = positions[i1 * 3 + 2] - positions[i2 * 3 + 2];
      const vx = positions[i3 * 3] - positions[i2 * 3];
      const vy = positions[i3 * 3 + 1] - positions[i2 * 3 + 1];
      const vz = positions[i3 * 3 + 2] - positions[i2 * 3 + 2];
      const dot = (uy * vz - uz * vy) * wx + (uz * vx - ux * vz) * wy + (ux * vy - uy * vx) * wz;
      if (dot >= 0) indices.push(i1, i2, i3);
      else indices.push(i3, i2, i1);
    };

    // Una vuelta cerrada se une con su principio; un recorrido abierto, no.
    // En un recorrido largo se usa una muestra de cada dos: son la mitad de puntos y no se nota.
    const ids: number[] = [];
    if (t.open) {
      const step = N > 1100 ? 2 : 1;
      for (let i = 0; i < N - 1; i += step) ids.push(i);
      ids.push(N - 1);
    } else {
      for (let i = 0; i <= N; i++) ids.push(i);
    }
    const rings = ids.length;
    for (const band of bands) {
      const base = positions.length / 3;
      for (const i of ids) {
        const p = t.samples[i % N];
        const v = (i * t.ds) / vTile;
        for (const [rail, u] of [
          [band.a, band.u0 ?? 0],
          [band.b, band.u1 ?? 1],
        ] as [Rail, number][]) {
          const lat = rail.atWall ? rail.lat - Math.sign(rail.lat) * (BARRIER_AT - t.wall[i % N]) : rail.lat;
          const x = p.x + p.nx * lat;
          const z = p.z + p.nz * lat;
          positions.push(x, t.elev[i % N] + rail.y, z);
          uvs.push(u, v);
        }
      }
      const sign = Math.sign(band.a.lat + band.b.lat) || 1;
      for (let j = 0; j < rings - 1; j++) {
        const p = t.samples[ids[j] % N];
        const a0 = base + j * 2;
        const dir = band.face === 'in' ? -sign : sign;
        const wx = band.face === 'up' ? 0 : p.nx * dir;
        const wy = band.face === 'up' ? 1 : 0;
        const wz = band.face === 'up' ? 0 : p.nz * dir;
        tri(a0, a0 + 1, a0 + 2, wx, wy, wz);
        tri(a0 + 1, a0 + 3, a0 + 2, wx, wy, wz);
      }
    }
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    const vd = new VertexData();
    vd.positions = positions;
    vd.indices = indices;
    vd.normals = normals;
    vd.uvs = uvs;
    const mesh = new Mesh(name, this.scene);
    vd.applyToMesh(mesh);
    mat.backFaceCulling = false;
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    return mesh;
  }

  private buildRoad(): void {
    const t = this.track;
    const pal = t.def.palette;
    const hw = t.halfWidth;

    const roadTex = this.mats.texture('tex-road', 256, 256, (ctx, w, h) => {
      const rnd = seededRandom('road');
      ctx.fillStyle = pal.road;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1600; i++) {
        ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.1)';
        ctx.fillRect(rnd() * w, rnd() * h, 2, 2);
      }
      ctx.fillStyle = pal.line;
      ctx.fillRect(6, 0, 6, h);
      ctx.fillRect(w - 12, 0, 6, h);
      const lanes = t.def.lanes ?? 2;
      if (lanes <= 2) {
        ctx.fillStyle = '#f2c200';
        ctx.fillRect(w / 2 - 3, 0, 6, h * 0.5);
      } else {
        // Avenida de un solo sentido: rayas blancas entre carril y carril.
        for (let i = 1; i < lanes; i++) ctx.fillRect(9 + ((w - 18) * i) / lanes - 2, 0, 4, h * 0.5);
      }
    });
    const roadMat = new StandardMaterial('roadMat', this.scene);
    roadMat.diffuseTexture = roadTex;
    roadMat.specularColor = new Color3(0.05, 0.05, 0.05);
    this.bands('road', [{ a: { lat: -hw, y: 0 }, b: { lat: hw, y: 0 }, face: 'up' }], 12, roadMat);

    const curbTex = this.mats.texture('tex-curb', 64, 64, (ctx, w, h) => {
      ctx.fillStyle = pal.curbA;
      ctx.fillRect(0, 0, w, h / 2);
      ctx.fillStyle = pal.curbB;
      ctx.fillRect(0, h / 2, w, h / 2);
    });
    const curbMat = new StandardMaterial('curbMat', this.scene);
    curbMat.diffuseTexture = curbTex;
    curbMat.specularColor = Color3.Black();
    const curbs: Band[] = [];
    for (const s of [-1, 1]) {
      curbs.push({ a: { lat: s * hw, y: 0.01 }, b: { lat: s * (hw + 0.8), y: 0.1 }, face: 'up' });
      curbs.push({ a: { lat: s * (hw + 0.8), y: 0.1 }, b: { lat: s * (hw + 1.5), y: -0.14 }, face: 'up' });
    }
    this.bands('curbs', curbs, 5, curbMat);

    // Zona de escape entre el bordillo y la barrera (pasto o arena): ahí el kart va más lento.
    const shoulderMat = new StandardMaterial('shoulderMat', this.scene);
    shoulderMat.diffuseColor = Color3.Lerp(hex(pal.groundA), hex(pal.groundB), 0.6).scale(0.97);
    shoulderMat.diffuseTexture = this.mats.texture('tex-ground', 256, 256, () => undefined);
    shoulderMat.specularColor = Color3.Black();
    const shoulders: Band[] = [];
    for (const s of [-1, 1]) {
      shoulders.push({ a: { lat: s * (hw + 1.5), y: -0.14 }, b: { lat: s * (hw + BARRIER_AT), y: -0.08, atWall: true }, face: 'up', u0: 0, u1: 0.39 });
    }
    this.bands('shoulders', shoulders, 14, shoulderMat);

    // Barrera a cada lado: marca hasta dónde se puede salir el kart.
    const barrierTex = this.mats.texture('tex-barrier', 64, 64, (ctx, w, h) => {
      ctx.fillStyle = '#cfd4da';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, 0, w, 2);
      ctx.fillStyle = pal.curbA;
      ctx.fillRect(44, 0, 20, h / 2);
      ctx.fillStyle = '#f7fafc';
      ctx.fillRect(44, h / 2, 20, h / 2);
    });
    const barrierMat = new StandardMaterial('barrierMat', this.scene);
    barrierMat.diffuseTexture = barrierTex;
    barrierMat.specularColor = Color3.Black();
    const b0 = hw + BARRIER_AT;
    const b1 = b0 + 0.45;
    const barriers: Band[] = [];
    for (const s of [-1, 1]) {
      barriers.push({ a: { lat: s * b0, y: -0.3, atWall: true }, b: { lat: s * b0, y: 0.95, atWall: true }, face: 'in' });
      barriers.push({ a: { lat: s * b0, y: 0.95, atWall: true }, b: { lat: s * b1, y: 0.95, atWall: true }, face: 'up', u0: 0.78, u1: 0.95 });
      barriers.push({ a: { lat: s * b1, y: -1.2, atWall: true }, b: { lat: s * b1, y: 0.95, atWall: true }, face: 'out' });
    }
    this.bands('barriers', barriers, 6, barrierMat);
  }

  // ------------------------------------------------------------ flechas de la carretera

  /**
   * Flechas pintadas sobre la carretera. Las verdes apuntan hacia adelante (impulso) y las rojas
   * apuntan al revés (freno); en las dos, el dibujo se mueve hacia donde apunta la flecha.
   */
  private buildPads(): void {
    const t = this.track;
    const look: Record<Pad['kind'], { from: string; to: string; arrow: string; edge: string }> = {
      fast: { from: '#0a9d4c', to: '#1fe07a', arrow: '#f4ffd6', edge: '#fcd116' },
      slow: { from: '#8f0f1c', to: '#ef2b3d', arrow: '#ffe1e1', edge: '#ffffff' },
    };
    for (const kind of ['fast', 'slow'] as const) {
      const pads = t.pads.filter((p) => p.kind === kind);
      if (pads.length === 0) continue;
      const c = look[kind];
      const tex = this.mats.texture(`tex-pad-${kind}`, 128, 128, (ctx, w, h) => {
        const grad = ctx.createLinearGradient(0, h, 0, 0);
        grad.addColorStop(0, c.from);
        grad.addColorStop(1, c.to);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        // Bordes a los lados, para que el tramo se recorte bien contra el asfalto.
        ctx.fillStyle = c.edge;
        ctx.fillRect(0, 0, 7, h);
        ctx.fillRect(w - 7, 0, 7, h);
        // Una flecha en V por baldosa; apunta hacia arriba de la textura.
        ctx.strokeStyle = c.arrow;
        ctx.lineWidth = 20;
        ctx.lineJoin = 'miter';
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(24, h * 0.86);
        ctx.lineTo(w / 2, h * 0.3);
        ctx.lineTo(w - 24, h * 0.86);
        ctx.stroke();
      });
      const mat = new StandardMaterial(`pad-${kind}`, this.scene);
      mat.diffuseTexture = tex;
      mat.emissiveColor = new Color3(0.62, 0.62, 0.62);
      mat.specularColor = Color3.Black();
      // Va pintado sobre la carretera: se dibuja encima aunque queden a la misma altura.
      mat.zOffset = -4;

      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      const step = 1;
      const rows = Math.round(PAD.length / step);
      // Cada flecha ocupa un cuadro tan largo como ancho es el tramo.
      const tile = PAD.halfWidth * 2;
      for (const pad of pads) {
        const base = positions.length / 3;
        for (let j = 0; j <= rows; j++) {
          const d = j * step;
          const p = t.pointAt(pad.s + d);
          const y = t.elevAt(pad.s + d) + 0.05;
          // En las rojas la textura va al revés: la flecha apunta hacia atrás.
          const v = (kind === 'fast' ? d : PAD.length - d) / tile;
          for (const [side, u] of [[-1, 0], [1, 1]] as const) {
            const lat = pad.lat + side * PAD.halfWidth;
            positions.push(p.x + p.nx * lat, y, p.z + p.nz * lat);
            uvs.push(kind === 'fast' ? u : 1 - u, v);
          }
        }
        for (let j = 0; j < rows; j++) {
          const a = base + j * 2;
          indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      const normals: number[] = [];
      VertexData.ComputeNormals(positions, indices, normals);
      const vd = new VertexData();
      vd.positions = positions;
      vd.indices = indices;
      vd.normals = normals;
      vd.uvs = uvs;
      const mesh = new Mesh(`pads-${kind}`, this.scene);
      vd.applyToMesh(mesh);
      mat.backFaceCulling = false;
      mesh.material = mat;
      mesh.isPickable = false;
      mesh.freezeWorldMatrix();
      // El dibujo corre hacia donde apunta la flecha.
      this.animate((dt) => {
        tex.vOffset = (tex.vOffset - dt * 1.5) % 1;
      });
    }
  }

  // ------------------------------------------------------------ salida

  private buildStart(kit: Kit): void {
    const t = this.track;
    const i0 = t.indexAt(t.startS);
    const p = t.samples[i0];
    const yaw = Math.atan2(p.tx, p.tz);
    const hw = t.halfWidth;
    const y0 = t.elev[i0];

    // Línea de meta a cuadros.
    const checker = this.mats.texture(
      'tex-checker',
      256,
      32,
      (ctx) => {
        for (let x = 0; x < 16; x++) {
          for (let y = 0; y < 2; y++) {
            ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#111111';
            ctx.fillRect(x * 16, y * 16, 16, 16);
          }
        }
      },
      false,
    );
    const lineMat = new StandardMaterial('lineMat', this.scene);
    lineMat.diffuseTexture = checker;
    lineMat.specularColor = Color3.Black();
    lineMat.zOffset = -2;
    const line = MeshBuilder.CreateGround('startLine', { width: hw * 2, height: 2.2 }, this.scene);
    line.position.set(p.x, y0 + 0.03, p.z);
    line.rotation.y = yaw;
    line.material = lineMat;
    line.isPickable = false;

    // Pórtico de salida.
    const post = hw + t.wall[i0] + 0.25;
    kit.at(p.x, p.z, yaw, y0);
    for (const sx of [-post, post]) {
      kit.box('#2d3748', 0.7, 11.6, 0.7, sx, 5.6, 0);
      kit.box('#fcd116', 1.0, 0.6, 1.0, sx, 0.2, 0);
    }
    kit.box('#1a202c', post * 2 + 0.7, 0.4, 0.8, 0, 11.4, 0);
    kit.box('#1a202c', post * 2 + 0.7, 0.3, 0.8, 0, 9.3, 0);
    kit.box('#141a24', 4.6, 1.3, 0.4, 0, 8.5, 0.15);
    kit.done();

    const gantry = new TransformNode('gantry', this.scene);
    gantry.position.set(p.x, y0, p.z);
    gantry.rotation.y = yaw;

    const sponsor = PROMOS[0];
    const signW = 13;
    const tex = new DynamicTexture('signTex', { width: 1024, height: 144 }, this.scene, true);
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
    ctx.fillStyle = '#0b1f4d';
    ctx.fillRect(0, 0, 1024, 144);
    for (const x0 of [0, 880]) {
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 6; j++) {
          ctx.fillStyle = (i + j) % 2 === 0 ? '#ffffff' : '#111111';
          ctx.fillRect(x0 + i * 24, j * 24, 24, 24);
        }
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 900 72px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillText('COLOMBIA KART', 512, 58, 680);
    ctx.fillStyle = '#fcd116';
    ctx.font = '600 28px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillText(`presentado por ${sponsor.title}`, 512, 116, 680);
    tex.update();
    const signMat = new StandardMaterial('signMat', this.scene);
    signMat.diffuseTexture = tex;
    signMat.emissiveColor = new Color3(0.45, 0.45, 0.45);
    signMat.specularColor = Color3.Black();
    const sign = MeshBuilder.CreatePlane('sign', { width: signW, height: (signW * 144) / 1024 }, this.scene);
    sign.parent = gantry;
    sign.position.set(0, 10.35, -0.45);
    sign.material = signMat;
    sign.isPickable = false;

    // Semáforo.
    for (const lx of [-1.6, 0, 1.6]) {
      const light = MeshBuilder.CreateSphere('startLight', { diameter: 0.9, segments: 8 }, this.scene);
      light.parent = gantry;
      light.position.set(lx * 0.9, 8.5, -0.2);
      light.isPickable = false;
      this.startLights.push(light);
    }
    this.setStartLights(0);

    // En un recorrido por tramos: un pórtico al empezar cada tramo y la meta al final, con su línea a cuadros.
    const route = t.def.route;
    if (!route) return;
    const gate = (s: number, text: string, sub: string, bg: string) => {
      const i = t.indexAt(s);
      const q = t.samples[i];
      const half = hw + t.wall[i] + 0.25;
      kit.at(q.x, q.z, Math.atan2(q.tx, q.tz), t.elev[i]);
      for (const sx of [-half, half]) {
        kit.box('#2d3748', 0.7, 10.6, 0.7, sx, 5.1, 0);
        kit.box('#fcd116', 1.0, 0.6, 1.0, sx, 0.2, 0);
      }
      kit.box('#1a202c', half * 2 + 0.7, 2.6, 0.5, 0, 9.3, 0);
      kit.sign(this.mats.sign({ text, sub, ratio: 5.2, bg, fg: '#ffffff' }), 12.5, 2.4, 0, 9.3, -0.3, true);
      kit.done();
    };
    t.marks.forEach((s, n) => gate(s, `TRAMO ${n + 2}`, route.sections[n + 1] ?? '', '#0b1f4d'));
    gate(t.finishS, 'META', t.def.city, '#ce1126');
    const fi = t.indexAt(t.finishS);
    const fp = t.samples[fi];
    const finish = MeshBuilder.CreateGround('finishLine', { width: hw * 2, height: 2.2 }, this.scene);
    finish.position.set(fp.x, t.elev[fi] + 0.03, fp.z);
    finish.rotation.y = Math.atan2(fp.tx, fp.tz);
    finish.material = lineMat;
    finish.isPickable = false;
  }

  // ------------------------------------------------------------ vallas

  /** Pinta la valla de un proyecto con sus colores y su logo. `img` llega cuando la imagen termina de cargar. */
  private drawBoard(ctx: CanvasRenderingContext2D, W: number, H: number, promo: Promo, img: HTMLImageElement | null): void {
    if (promo.color2) {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, promo.color);
      grad.addColorStop(1, promo.color2);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = promo.color;
    }
    ctx.fillRect(0, 0, W, H);

    const pad = 60;
    // Con frase, el logo sube un poco para dejarle sitio abajo.
    const room = promo.tagline ? H - 70 : H;
    const cy = room / 2 + (promo.tagline ? 8 : 0);
    ctx.textBaseline = 'middle';

    if (img && promo.logoHasName) {
      // El logo ya trae el nombre: va solo, tan grande como quepa.
      const k = Math.min((W - pad * 2) / img.width, (room - pad * 1.5) / img.height);
      ctx.drawImage(img, (W - img.width * k) / 2, cy - (img.height * k) / 2, img.width * k, img.height * k);
    } else {
      // Símbolo (imagen o dibujo) a la izquierda y el nombre al lado, centrados como un solo bloque.
      const name = promo.wordmark ?? promo.title;
      const family = promo.font ?? "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
      const weight = promo.fontWeight ?? 900;
      const hasMark = (img !== null && !promo.logoHasName) || promo.symbol !== undefined;
      const mark = hasMark ? Math.min(190, room - pad) : 0;
      const gap = hasMark ? 34 : 0;
      const avail = W - pad * 2 - mark - gap;
      const fit = (lines: string[], max: number): number => {
        ctx.font = `${weight} 100px ${family}`;
        const wide = Math.max(...lines.map((l) => ctx.measureText(l).width));
        return Math.floor(Math.min(max, (100 * avail) / wide));
      };
      // El nombre va en un renglón; si es de dos palabras y así queda más grande, va en dos.
      let lines = [name];
      let size = fit(lines, Math.min(200, room - 90));
      const cut = name.indexOf(' ');
      if (cut > 0) {
        const two = [name.slice(0, cut), name.slice(cut + 1)];
        const size2 = fit(two, (room - 70) / 2.1);
        if (size2 > size * 1.1) {
          lines = two;
          size = size2;
        }
      }
      ctx.font = `${weight} ${size}px ${family}`;
      const textW = Math.max(...lines.map((l) => ctx.measureText(l).width));
      const x0 = (W - (mark + gap + textW)) / 2;
      if (img && !promo.logoHasName) {
        const k = Math.min(mark / img.width, mark / img.height);
        ctx.drawImage(img, x0 + (mark - img.width * k) / 2, cy - (img.height * k) / 2, img.width * k, img.height * k);
      } else if (promo.symbol === 'sparkles') {
        // El destello de la marca: dos estrellas de cuatro puntas, en trazo.
        ctx.save();
        ctx.translate(x0, cy - mark / 2);
        ctx.scale(mark / 24, mark / 24);
        ctx.strokeStyle = promo.accent ?? promo.textColor;
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke(new Path2D('M10 4.5 11.6 9 16 10.5l-4.4 1.6L10 16.5l-1.6-4.4L4 10.5 8.4 9z'));
        ctx.stroke(new Path2D('M17.5 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z'));
        ctx.restore();
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = promo.textColor;
      const lineH = size * 1.05;
      lines.forEach((line, n) => {
        ctx.fillText(line, x0 + mark + gap, cy + size * 0.04 + (n - (lines.length - 1) / 2) * lineH);
      });
    }

    if (promo.tagline) {
      ctx.textAlign = 'center';
      ctx.fillStyle = promo.textColor;
      ctx.globalAlpha = 0.85;
      ctx.font = "600 44px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
      ctx.fillText(promo.tagline, W / 2, H - 52, W - pad * 2);
      ctx.globalAlpha = 1;
    }
  }

  private boardMaterial(promo: Promo): string {
    const key = `board:${promo.id}`;
    const W = 1024;
    const H = 320;
    const tex = new DynamicTexture(`${key}-tex`, { width: W, height: H }, this.scene, true);
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
    this.drawBoard(ctx, W, H, promo, null);
    tex.update();
    if (promo.logo) {
      // El logo se carga aparte; cuando llega, se vuelve a pintar la valla con él.
      const img = new Image();
      img.onload = () => {
        this.drawBoard(ctx, W, H, promo, img);
        tex.update();
      };
      img.src = import.meta.env.BASE_URL + promo.logo;
    }
    tex.anisotropicFilteringLevel = 8;
    const m = new StandardMaterial(`${key}-mat`, this.scene);
    m.diffuseTexture = tex;
    // Casi sin sombreado, como una valla iluminada: los colores de la marca se ven tal cual.
    m.emissiveColor = new Color3(0.82, 0.82, 0.82);
    m.specularColor = Color3.Black();
    this.mats.register(key, m);
    return key;
  }

  /**
   * Vallas de tus proyectos: paneles grandes sobre postes, detrás de la barrera, en el exterior de las
   * curvas más cerradas, que es hacia donde mira el piloto al llegar a la curva.
   */
  private buildBoards(kit: Kit): void {
    const t = this.track;
    const hw = t.halfWidth;
    // Tamaño de cada valla (la textura es 3,2 veces más ancha que alta) y a qué altura queda su borde de abajo.
    const BW = 11.2;
    const BH = 3.5;
    const BASE = 1.15;
    const step = BW + 0.9;
    const picked = t.corners(4).map((c) => c.idx);
    picked.forEach((i, g) => {
      const mat = this.boardMaterial(PROMOS[g % PROMOS.length]);
      const side = t.curvature[i] > 0 ? -1 : 1;
      for (const j of [-1, 0, 1]) {
        const p = t.pointAt(i * t.ds + j * step);
        const off = hw + BARRIER_AT + 0.9;
        const x = p.x + p.nx * side * off;
        const z = p.z + p.nz * side * off;
        const cy = BASE + BH / 2;
        kit.at(x, z, Math.atan2(side * p.nx, side * p.nz), t.elevAt(i * t.ds + j * step));
        kit.box('#1f2937', BW + 0.3, BH + 0.3, 0.18, 0, cy, 0.13);
        for (const px of [-BW / 2 + 1.3, BW / 2 - 1.3]) kit.box('#1f2937', 0.26, BASE + 0.2, 0.26, px, (BASE + 0.2) / 2 - 0.2, 0.2);
        kit.plane(mat, BW, BH, 0, cy, 0.02);
        kit.done();
      }
    });
  }

  // ------------------------------------------------------------ cajas de poderes

  private buildItemBoxes(): void {
    const draw = (name: string, from: string, mid: string, to: string, text: string, ink: string) => {
      const tex = new DynamicTexture(name, { width: 128, height: 128 }, this.scene, true);
      const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
      const grad = ctx.createLinearGradient(0, 0, 128, 128);
      grad.addColorStop(0, from);
      grad.addColorStop(0.5, mid);
      grad.addColorStop(1, to);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, 120, 120);
      ctx.fillStyle = ink;
      ctx.font = '900 92px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 64, 70);
      tex.update();
      const m = new StandardMaterial(`${name}-mat`, this.scene);
      m.diffuseTexture = tex;
      m.emissiveColor = new Color3(0.55, 0.55, 0.55);
      m.specularColor = new Color3(0.3, 0.3, 0.3);
      m.alpha = 0.93;
      return m;
    };
    const single = draw('boxTex', '#fcd116', '#ffffff', '#ce1126', '?', '#0b1f4d');
    const double = draw('boxTex2', '#38bdf8', '#ffffff', '#7c3aed', '?', '#0b1f4d');

    for (const spot of itemBoxPositions(this.track)) {
      const node = new TransformNode('itemBox', this.scene);
      const groundY = this.track.surfaceAt(spot.x, spot.z, spot.idx);
      const baseY = groundY + 1.25;
      node.position.set(spot.x, baseY, spot.z);
      const blob = this.blob(2.6, 2.6);
      blob.position.set(spot.x, groundY + 0.05, spot.z);
      const cube = MeshBuilder.CreateBox('cube', { size: 1.5 }, this.scene);
      cube.parent = node;
      cube.rotation.set(0.6, 0, 0.6);
      cube.material = spot.double ? double : single;
      cube.isPickable = false;
      if (spot.double) {
        // Caja doble: un segundo cubo encima.
        const top = MeshBuilder.CreateBox('cube2', { size: 1.15 }, this.scene);
        top.parent = node;
        top.position.y = 1.55;
        top.rotation.set(0.6, 0.8, 0.6);
        top.material = double;
        top.isPickable = false;
      }
      this.boxes.push({ node, blob, baseY });
    }
  }

  // ------------------------------------------------------------ monedas

  /** Monedas de la pista: como la de mil pesos, con anillo plateado y centro dorado. */
  private buildCoins(): void {
    const scene = this.scene;
    const silver = new Color4(0.8, 0.83, 0.87, 1);
    const gold = new Color4(0.93, 0.74, 0.22, 1);
    const ring = MeshBuilder.CreateCylinder('coinRing', { diameter: 1.5, height: 0.14, tessellation: 20, faceColors: [silver, silver, silver] }, scene);
    const core = MeshBuilder.CreateCylinder('coinCore', { diameter: 0.98, height: 0.2, tessellation: 18, faceColors: [gold, gold, gold] }, scene);
    const base = Mesh.MergeMeshes([ring, core], true, true) as Mesh;
    // De canto: el eje del cilindro queda horizontal para que la moneda se vea de frente.
    base.rotation.x = Math.PI / 2;
    base.bakeCurrentTransformIntoVertices();
    const m = new StandardMaterial('coinMat', scene);
    m.diffuseColor = Color3.White();
    m.emissiveColor = new Color3(0.42, 0.42, 0.42);
    m.specularColor = new Color3(0.9, 0.85, 0.6);
    m.specularPower = 28;
    base.material = m;
    base.isPickable = false;
    this.coinBase = base;

    coinPositions(this.track).forEach((spot, i) => {
      const mesh = i === 0 ? base : base.createInstance(`coin${i}`);
      mesh.isPickable = false;
      const baseY = this.track.surfaceAt(spot.x, spot.z, spot.idx) + 1.05;
      mesh.position.set(spot.x, baseY, spot.z);
      this.coins.push({ mesh, baseY });
    });
  }

  // ------------------------------------------------------------ obras en la vía

  /** Vallas de obra: dos tablas a rayas naranjas sobre patas, con su letrero y sus luces. */
  private buildWorks(): void {
    const spots = worksPositions(this.track);
    if (spots.length === 0) return;
    const scene = this.scene;
    const stripes = this.mats.texture('tex-works', 128, 32, (ctx, w, h) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f97316';
      for (let x = -h; x < w + h; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, h);
        ctx.lineTo(x + 16, h);
        ctx.lineTo(x + 16 + h, 0);
        ctx.lineTo(x + h, 0);
        ctx.fill();
      }
    });
    const boardMat = new StandardMaterial('worksBoard', scene);
    boardMat.diffuseTexture = stripes;
    boardMat.emissiveColor = new Color3(0.35, 0.35, 0.35);
    boardMat.specularColor = Color3.Black();
    const lamp = new StandardMaterial('worksLamp', scene);
    lamp.diffuseColor = Color3.Black();
    lamp.emissiveColor = new Color3(1, 0.62, 0.05);
    lamp.disableLighting = true;
    this.worksLamp = lamp;
    const signMat = this.mats.get(this.mats.sign({ text: 'OBRA', ratio: 2.6, bg: '#f59e0b', fg: '#111827' }));

    const W = WORKS.half * 2;
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) => {
      const m = MeshBuilder.CreateBox('w', { width: w, height: h, depth: d }, scene);
      m.position.set(x, y, z);
      m.rotation.x = rx;
      return m;
    };
    const boards = Mesh.MergeMeshes([box(W, 0.7, 0.12, 0, 1.3, 0), box(W, 0.45, 0.12, 0, 0.62, 0)], true, true) as Mesh;
    boards.material = boardMat;
    const legs: Mesh[] = [];
    for (const lx of [-W / 2 + 0.25, W / 2 - 0.25]) {
      legs.push(box(0.14, 1.9, 0.14, lx, 0.9, 0.3, -0.3), box(0.14, 1.9, 0.14, lx, 0.9, -0.3, 0.3));
    }
    legs.push(box(0.1, 1.0, 0.1, 0, 2.1, 0));
    const frame = Mesh.MergeMeshes(legs, true, true) as Mesh;
    frame.material = this.mats.get('#4a5568');
    const bulbs = Mesh.MergeMeshes(
      [-W / 2 + 0.25, W / 2 - 0.25].map((lx) => {
        const b = MeshBuilder.CreateSphere('b', { diameter: 0.5, segments: 6 }, scene);
        b.position.set(lx, 1.95, 0);
        return b;
      }),
      true,
      true,
    ) as Mesh;
    bulbs.material = lamp;
    const front = MeshBuilder.CreatePlane('s', { width: 2.6, height: 1.0 }, scene);
    front.position.set(0, 2.55, -0.02);
    const back = MeshBuilder.CreatePlane('s', { width: 2.6, height: 1.0 }, scene);
    back.position.set(0, 2.55, 0.02);
    back.rotation.y = Math.PI;
    const sign = Mesh.MergeMeshes([front, back], true, true) as Mesh;
    sign.material = signMat;
    const parts = [boards, frame, bulbs, sign];
    for (const part of parts) part.isPickable = false;

    spots.forEach((spot, i) => {
      const p = this.track.samples[spot.idx];
      const node = new TransformNode('works', scene);
      node.position.set(spot.x, this.track.surfaceAt(spot.x, spot.z, spot.idx), spot.z);
      node.rotation.y = Math.atan2(p.tx, p.tz);
      for (const part of parts) {
        const mesh = i === 0 ? part : part.createInstance('w');
        mesh.parent = node;
        mesh.isPickable = false;
      }
      this.works.push({ node, fall: 0, down: false });
    });
  }

  /** Dice cuáles vallas de obra están tumbadas (`down` trae sus índices; null = todas paradas). */
  setWorks(down: ReadonlySet<number> | null): void {
    this.works.forEach((w, i) => {
      w.down = !!down && down.has(i);
    });
  }

  // ------------------------------------------------------------ efectos sobre los karts

  /** Poder de las monedas: una moneda salta sobre el kart, gira en el aire y le cae encima con un destello. */
  coinToss(view: KartView, onLand?: () => void): void {
    if (!this.coinBase) return;
    // Una copia de la moneda de la pista (nace donde está la original: se centra sobre el kart).
    const coin = this.coinBase.clone('toss');
    coin.parent = view.root;
    coin.position.set(0, 1.5, 0);
    coin.rotation.set(0, 0, 0);
    coin.setEnabled(true);
    coin.isPickable = false;
    const life = 0.85;
    let t = 0;
    const step = (dt: number) => {
      t += dt;
      const f = Math.min(1, t / life);
      coin.position.y = 1.5 + 4.4 * 4 * f * (1 - f);
      coin.rotation.y += dt * 20;
      const size = 1.9 - 0.5 * f;
      coin.scaling.setAll(size);
      if (f < 1) return;
      coin.dispose();
      const i = this.animations.indexOf(step);
      if (i >= 0) this.animations.splice(i, 1);
      this.sparkle(view.root, 1.4, '#fcd116');
      onLand?.();
    };
    this.animations.push(step);
  }

  /** Destello corto pegado a algo que se mueve: un anillo que se abre y se desvanece. */
  private sparkle(parent: TransformNode, y: number, color: string): void {
    const mat = new StandardMaterial('sparkMat', this.scene);
    mat.disableLighting = true;
    mat.emissiveColor = hex(color);
    mat.diffuseColor = Color3.Black();
    mat.backFaceCulling = false;
    const ring = MeshBuilder.CreateTorus('spark', { diameter: 1.4, thickness: 0.22, tessellation: 24 }, this.scene);
    ring.material = mat;
    ring.parent = parent;
    ring.position.y = y;
    ring.isPickable = false;
    let t = 0;
    const step = (dt: number) => {
      t += dt;
      const f = Math.min(1, t / 0.4);
      ring.scaling.set(1 + f * 2.2, 1, 1 + f * 2.2);
      ring.position.y = y + f * 0.8;
      mat.alpha = 1 - f;
      if (f < 1) return;
      ring.dispose(false, true);
      const i = this.animations.indexOf(step);
      if (i >= 0) this.animations.splice(i, 1);
    };
    this.animations.push(step);
  }

  /**
   * Muestra con qué le pegaron a un kart, para que se alcance a ver: la llanta rebota hacia arriba
   * girando, el aceite salpica, la valla salta en pedazos. Lo ven todos.
   */
  impact(x: number, z: number, idx: number, by: HitCause): void {
    const y = this.track.surfaceAt(x, z, idx);
    const tint: Record<HitCause, string> = {
      tire: '#ffffff',
      homing: '#ff5a4d',
      leader: '#f6c90e',
      blast: '#f6c90e',
      oil: '#6b4fa0',
      ram: '#1d5fd1',
      works: '#f97316',
    };
    this.blast(x, z, idx, 3.4, tint[by]);

    const things: { node: TransformNode; vx: number; vz: number; up: number; spin: number }[] = [];
    if (by === 'tire' || by === 'homing' || by === 'leader') {
      // La llanta que pegó sale rebotada, bien grande, por encima del kart.
      const view = this.createProjectile(by === 'tire' ? 'straight' : by);
      view.root.position.set(x, y + 0.6, z);
      view.root.scaling.setAll(1.5);
      const a = Math.random() * Math.PI * 2;
      things.push({ node: view.root, vx: Math.sin(a) * 2.2, vz: Math.cos(a) * 2.2, up: 13, spin: 15 });
    } else if (by === 'oil' || by === 'works') {
      const colors = by === 'oil' ? ['#0b0b12', '#1a1326'] : ['#f97316', '#ffffff', '#f97316'];
      for (let i = 0; i < 7; i++) {
        const piece =
          by === 'oil'
            ? MeshBuilder.CreateSphere('drop', { diameter: 0.5 + Math.random() * 0.4, segments: 4 }, this.scene)
            : MeshBuilder.CreateBox('plank', { width: 1.5, height: 0.3, depth: 0.12 }, this.scene);
        piece.material = this.mats.get(colors[i % colors.length]);
        piece.isPickable = false;
        const node = new TransformNode('bit', this.scene);
        piece.parent = node;
        node.position.set(x, y + 0.8, z);
        const a = (i / 7) * Math.PI * 2 + Math.random();
        const v = 4 + Math.random() * 4;
        things.push({ node, vx: Math.sin(a) * v, vz: Math.cos(a) * v, up: 7 + Math.random() * 5, spin: 8 + Math.random() * 8 });
      }
    }
    if (things.length === 0) return;
    const life = 0.95;
    let t = 0;
    const step = (dt: number) => {
      t += dt;
      const f = Math.min(1, t / life);
      for (const th of things) {
        th.node.position.x += th.vx * dt;
        th.node.position.z += th.vz * dt;
        th.node.position.y = y + 0.6 + th.up * t - 15 * t * t;
        th.node.rotation.x += th.spin * dt;
        th.node.rotation.z += th.spin * 0.6 * dt;
        if (f > 0.75) th.node.scaling.scaleInPlace(Math.max(0.01, 1 - dt * 5));
      }
      if (f < 1) return;
      for (const th of things) th.node.dispose(false, false);
      const i = this.animations.indexOf(step);
      if (i >= 0) this.animations.splice(i, 1);
    };
    this.animations.push(step);
  }

  // ------------------------------------------------------------ karts y objetos

  /** Arma un vehículo con su piloto. `label` es el nombre que flota encima (los demás karts). */
  createKart(ch: CharacterDef, vehicleId: string, label: string | null): KartView {
    const scene = this.scene;
    const root = new TransformNode('kart', scene);
    const body = new TransformNode('kartBody', scene);
    body.parent = root;

    const parts = new PartList(scene);
    const layout = buildVehicle(vehicleId, ch, parts);
    buildDriver(ch, parts, layout.seat);
    const paint: KartView['paint'] = [];
    for (const [mat, list] of parts.parts) {
      const merged = mergeOrKeep(list);
      const base = this.mats.get(mat);
      merged.material = base;
      merged.parent = body;
      merged.isPickable = false;
      paint.push({ mesh: merged, base });
    }
    const shadow = this.blob(layout.shadow[0], layout.shadow[1]);
    shadow.parent = root;
    shadow.position.y = 0.06;

    // Llantas (las delanteras giran con la dirección)
    const rubber = new Color4(0.08, 0.08, 0.09, 1);
    const rim = new Color4(0.62, 0.65, 0.7, 1);
    const wheelMat = this.mats.get('#ffffff');
    const steer: TransformNode[] = [];
    let rearX = 0.9;
    let rearZ = layout.rear;
    for (const w of layout.wheels) {
      const m = MeshBuilder.CreateCylinder('wheel', { diameter: w.d, height: w.w, tessellation: 14, faceColors: [rim, rubber, rim] }, scene);
      m.rotation.z = Math.PI / 2;
      m.material = wheelMat;
      m.isPickable = false;
      if (w.steer) {
        const pivot = new TransformNode('steer', scene);
        pivot.parent = body;
        pivot.position.set(w.x, w.y, w.z);
        m.parent = pivot;
        steer.push(pivot);
      } else {
        m.parent = body;
        m.position.set(w.x, w.y, w.z);
        rearX = Math.abs(w.x);
        rearZ = w.z - w.d / 2;
      }
    }

    // Fuego del turbo
    const flame = MeshBuilder.CreateCylinder('flame', { diameterTop: 0, diameterBottom: 0.62, height: 1.6, tessellation: 8 }, scene);
    flame.material = this.mats.get('#ff9a1f!1');
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(0, 0.8, layout.rear - 0.8);
    flame.parent = body;
    flame.isVisible = false;
    flame.isPickable = false;

    // Chispas del derrape, junto a las llantas traseras
    const sparks: Mesh[] = [];
    for (const sx of [-rearX, rearX]) {
      const spark = MeshBuilder.CreateSphere('spark', { diameter: 0.42, segments: 4 }, scene);
      spark.material = this.mats.get(SPARK_COLORS[0]);
      spark.position.set(sx, 0.16, rearZ - 0.1);
      spark.parent = body;
      spark.isVisible = false;
      spark.isPickable = false;
      sparks.push(spark);
    }

    // Llanta de escudo: se ve detrás del vehículo mientras se mantiene presionado el poder
    const shield = MeshBuilder.CreateTorus('shield', { diameter: 1.15, thickness: 0.46, tessellation: 14 }, scene);
    shield.material = this.mats.get('#26282c');
    shield.rotation.x = Math.PI / 2;
    shield.position.set(0, 0.64, layout.rear - 0.85);
    shield.parent = body;
    shield.isVisible = false;
    shield.isPickable = false;

    let labelPlane: Mesh | null = null;
    if (label) {
      const tex = new DynamicTexture('labelTex', { width: 256, height: 64 }, scene, false);
      tex.hasAlpha = true;
      const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
      ctx.clearRect(0, 0, 256, 64);
      ctx.fillStyle = 'rgba(11, 31, 77, 0.72)';
      ctx.beginPath();
      ctx.roundRect(8, 8, 240, 48, 24);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 128, 33, 220);
      tex.update();
      const m = new StandardMaterial('labelMat', scene);
      m.diffuseTexture = tex;
      m.useAlphaFromDiffuseTexture = true;
      m.disableLighting = true;
      m.emissiveColor = Color3.White();
      m.backFaceCulling = false;
      m.fogEnabled = false;
      labelPlane = MeshBuilder.CreatePlane('label', { width: 2.0, height: 0.5 }, scene);
      labelPlane.material = m;
      labelPlane.position.set(0, layout.height + 0.45, 0);
      labelPlane.billboardMode = TransformNode.BILLBOARDMODE_ALL;
      labelPlane.parent = root;
      labelPlane.isPickable = false;
      labelPlane.applyFog = false;
    }

    return {
      root,
      body,
      flame,
      sparks,
      steer,
      label: labelPlane,
      shield,
      camLift: layout.camLift,
      paint,
      bubble: [layout.shadow[0] * 0.43, layout.height * 0.6 + 0.3, layout.shadow[1] * 0.47, layout.height * 0.45],
      aura: null,
      dispose: () => {
        labelPlane?.dispose(false, true);
        root.dispose();
      },
    };
  }

  /** Cambia el color de las chispas según el miniturbo cargado (-1 = sin chispas). */
  setSparks(view: KartView, level: number): void {
    for (const spark of view.sparks) {
      spark.isVisible = level >= 0;
      if (level >= 0) {
        spark.material = this.mats.get(SPARK_COLORS[Math.min(2, level)]);
        const s = 0.7 + level * 0.35 + Math.sin(this.time * 40 + spark.position.x) * 0.2;
        spark.scaling.set(s, s, s);
      }
    }
  }

  /** Sombra suave en el suelo. */
  private blob(w: number, d: number): Mesh {
    const m = MeshBuilder.CreateGround('blob', { width: w, height: d }, this.scene);
    m.material = this.mats.get('blob');
    m.isPickable = false;
    return m;
  }

  createProjectile(kind: ProjectileKind): TireView {
    const root = new TransformNode(`proj-${kind}`, this.scene);
    const lift = new TransformNode('lift', this.scene);
    lift.parent = root;
    const color = kind === 'leader' ? '#f6c90e!0.55' : kind === 'homing' ? '#e53e3e!0.45' : '#26282c';
    const size = kind === 'leader' ? 1.75 : 1.15;
    const tire = MeshBuilder.CreateTorus('tire', { diameter: size, thickness: size * 0.4, tessellation: 16 }, this.scene);
    tire.material = this.mats.get(color);
    tire.rotation.x = Math.PI / 2;
    tire.parent = lift;
    tire.position.y = size * 0.55;
    tire.isPickable = false;
    const hub = MeshBuilder.CreateCylinder('hub', { diameter: size * 0.55, height: size * 0.3, tessellation: 10 }, this.scene);
    hub.material = this.mats.get(kind === 'straight' ? '#8d99a8' : '#ffffff!0.6');
    hub.rotation.x = Math.PI / 2;
    hub.parent = lift;
    hub.position.y = size * 0.55;
    hub.isPickable = false;
    if (kind === 'leader') {
      // La dorada mete miedo: púas rojas por todo el borde y a los lados, y un resplandor rojo alrededor.
      const spikeMat = this.mats.get('#d11a1a!0.7');
      const cy = size * 0.55;
      const reach = size * 0.5 + size * 0.2;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const spike = MeshBuilder.CreateCylinder('spike', { diameterTop: 0, diameterBottom: size * 0.24, height: size * 0.62, tessellation: 5 }, this.scene);
        spike.material = spikeMat;
        spike.parent = lift;
        spike.position.set(Math.cos(a) * (reach + size * 0.25), cy + Math.sin(a) * (reach + size * 0.25), 0);
        spike.rotation.z = a - Math.PI / 2;
        spike.isPickable = false;
      }
      for (const side of [-1, 1]) {
        const spike = MeshBuilder.CreateCylinder('spike', { diameterTop: 0, diameterBottom: size * 0.3, height: size * 0.7, tessellation: 5 }, this.scene);
        spike.material = spikeMat;
        spike.parent = lift;
        spike.position.set(0, cy, side * size * 0.45);
        spike.rotation.x = (side * Math.PI) / 2;
        spike.isPickable = false;
      }
      const aura = MeshBuilder.CreateSphere('aura', { diameter: size * 2.5, segments: 8 }, this.scene);
      aura.material = this.mats.get('#ff2d1a@0.2!1');
      aura.parent = lift;
      aura.position.y = cy;
      aura.isPickable = false;
    }
    const shadow = this.blob(size * 1.7, size * 1.7);
    shadow.parent = root;
    shadow.position.y = 0.06;
    return { root, lift };
  }

  /**
   * Mancha de aceite: un manchón irregular con salpicaduras, distinto en cada derrame.
   * @param seed número que decide la forma (el id del derrame)
   */
  createHazard(x: number, z: number, seed: number, idx: number): Mesh {
    const rnd = seededRandom(`oil-${seed}`);
    const positions: number[] = [];
    const indices: number[] = [];
    const normals: number[] = [];
    const blotch = (cx: number, cz: number, radius: number, wobble: number, sides: number) => {
      const base = positions.length / 3;
      const p1 = rnd() * 6.28;
      const p2 = rnd() * 6.28;
      const p3 = rnd() * 6.28;
      positions.push(cx, 0, cz);
      normals.push(0, 1, 0);
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        const r = radius * (1 + wobble * (0.5 * Math.sin(a * 2 + p1) + 0.34 * Math.sin(a * 3 + p2) + 0.12 * Math.sin(a * 5 + p3)));
        positions.push(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r);
        normals.push(0, 1, 0);
      }
      for (let i = 0; i < sides; i++) indices.push(base, base + 1 + i, base + 1 + ((i + 1) % sides));
    };
    blotch(0, 0, 1.7, 0.5, 34);
    // Salpicaduras alrededor
    const drops = 3 + Math.floor(rnd() * 3);
    for (let i = 0; i < drops; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 2.0 + rnd() * 1.1;
      blotch(Math.cos(a) * d, Math.sin(a) * d, 0.22 + rnd() * 0.3, 0.3, 12);
    }
    const vd = new VertexData();
    vd.positions = positions;
    vd.indices = indices;
    vd.normals = normals;
    const mesh = new Mesh('oil', this.scene);
    vd.applyToMesh(mesh);

    let m = this.oilMat;
    if (!m) {
      m = new StandardMaterial('oilMat', this.scene);
      m.diffuseColor = new Color3(0.03, 0.03, 0.05);
      m.emissiveColor = new Color3(0.05, 0.03, 0.09);
      m.specularColor = new Color3(0.75, 0.7, 0.9);
      m.specularPower = 42;
      m.alpha = 0.94;
      m.zOffset = -2;
      m.backFaceCulling = false;
      this.oilMat = m;
    }
    mesh.material = m;
    mesh.rotation.y = rnd() * Math.PI * 2;
    mesh.position.set(x, this.track.surfaceAt(x, z, idx) + 0.05, z);
    mesh.isPickable = false;
    return mesh;
  }

  /** Rayo que cae sobre un punto: un zigzag brillante y un destello. */
  bolt(x: number, z: number, idx: number): void {
    const scene = this.scene;
    const y = this.track.surfaceAt(x, z, idx);
    const mat = new StandardMaterial('boltMat', scene);
    mat.disableLighting = true;
    mat.emissiveColor = new Color3(1, 0.97, 0.6);
    mat.diffuseColor = Color3.Black();
    const pieces: Mesh[] = [];
    let px = 0;
    for (let i = 0; i < 5; i++) {
      const nx = i === 4 ? 0 : (i % 2 === 0 ? 1 : -1) * (1.2 + (i % 3) * 0.5);
      const h = 4.4;
      const seg = MeshBuilder.CreateBox('bolt', { width: 0.5, height: Math.hypot(h, nx - px) + 0.3, depth: 0.5 }, scene);
      seg.material = mat;
      seg.position.set(x + (px + nx) / 2, y + 22 - i * h - h / 2, z);
      seg.rotation.z = Math.atan2(nx - px, h);
      seg.isPickable = false;
      pieces.push(seg);
      px = nx;
    }
    const life = 0.45;
    let t = 0;
    const step = (dt: number) => {
      t += dt;
      const f = Math.min(1, t / life);
      mat.alpha = f < 0.5 ? 1 : 1 - (f - 0.5) * 2;
      for (const seg of pieces) seg.isVisible = Math.floor(t * 30) % 3 !== 1;
      if (f >= 1) {
        for (const seg of pieces) seg.dispose();
        mat.dispose();
        const i = this.animations.indexOf(step);
        if (i >= 0) this.animations.splice(i, 1);
      }
    };
    this.animations.push(step);
    this.blast(x, z, idx, 4, '#fff7a8');
  }

  /**
   * Onda expansiva: un anillo que crece y se desvanece, con un destello en el centro.
   * @param radius hasta dónde llega el anillo
   */
  blast(x: number, z: number, idx: number, radius: number, color = '#fcd116'): void {
    const scene = this.scene;
    const y = this.track.surfaceAt(x, z, idx);
    const c = hex(color);
    const ringMat = new StandardMaterial('blastMat', scene);
    ringMat.disableLighting = true;
    ringMat.emissiveColor = c;
    ringMat.diffuseColor = Color3.Black();
    ringMat.backFaceCulling = false;
    const ring = MeshBuilder.CreateTorus('blast', { diameter: 2, thickness: 0.3, tessellation: 36 }, scene);
    ring.material = ringMat;
    ring.position.set(x, y + 0.5, z);
    ring.isPickable = false;
    const flashMat = new StandardMaterial('flashMat', scene);
    flashMat.disableLighting = true;
    flashMat.emissiveColor = Color3.Lerp(c, Color3.White(), 0.6);
    flashMat.diffuseColor = Color3.Black();
    const flash = MeshBuilder.CreateSphere('flash', { diameter: 2, segments: 8 }, scene);
    flash.material = flashMat;
    flash.position.set(x, y + 1, z);
    flash.isPickable = false;

    const life = 0.65;
    let t = 0;
    const step = (dt: number) => {
      t += dt;
      const f = Math.min(1, t / life);
      const ease = 1 - (1 - f) * (1 - f);
      const s = 1 + ease * (radius - 1);
      ring.scaling.set(s, 1 + ease * 2.5, s);
      ringMat.alpha = 0.9 * (1 - f);
      const fs = 1 + ease * radius * 0.35;
      flash.scaling.set(fs, fs, fs);
      flashMat.alpha = 0.75 * (1 - f) * (1 - f);
      if (f >= 1) {
        ring.dispose(false, true);
        flash.dispose(false, true);
        const i = this.animations.indexOf(step);
        if (i >= 0) this.animations.splice(i, 1);
      }
    };
    this.animations.push(step);
  }
}
