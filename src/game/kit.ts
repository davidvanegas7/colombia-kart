import { Mesh, MeshBuilder, TransformNode, Vector3, Vector4, VertexData, type Scene } from '@babylonjs/core';
import type { Mats } from './materials';
import { BARRIER_AT, type Track } from './track';

export interface PartOpts {
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
  /** Lados del cilindro o cono. */
  tess?: number;
  /** Segmentos de la esfera. */
  seg?: number;
  /** Para cajas con textura: [ancho de una ventana o bloque, alto de un piso], en unidades del mundo. */
  tile?: [number, number];
}

export interface Spot {
  x: number;
  z: number;
  /** Giro para que el frente (z local positivo) mire hacia la pista. */
  ry: number;
}

export type Side = 'in' | 'out';

/** Un lugar ya reservado junto a la pista. */
export interface PlacedSpot extends Spot {
  /** Distancia a lo largo de la pista. */
  s: number;
  side: Side;
}

/** Lo que el escenario necesita del mundo: materiales, animaciones y la dirección del sol. */
export interface SceneryHost {
  mats: Mats;
  /** Registra algo que se mueve (góndolas, trenes, agua). */
  animate(fn: (dt: number, time: number) => void): void;
  /** Cuánto se corre la sombra en el suelo por cada unidad de altura. */
  sun: { x: number; z: number };
}

/** Envolvente convexa de un grupo de puntos, ordenada. */
function hull(points: [number, number][]): [number, number][] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: [number, number][] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}
type P3 = [number, number, number];

export interface Bucket {
  mat: string;
  cast: boolean;
  fog: boolean;
  meshes: Mesh[];
}

/** Crea un sólido a partir de sus caras (polígonos convexos), con las normales hacia afuera. */
export function solidMesh(name: string, faces: P3[][], scene: Scene): Mesh {
  let cx = 0;
  let cy = 0;
  let cz = 0;
  let n = 0;
  for (const face of faces) {
    for (const v of face) {
      cx += v[0];
      cy += v[1];
      cz += v[2];
      n++;
    }
  }
  cx /= n;
  cy /= n;
  cz /= n;

  const positions: number[] = [];
  const indices: number[] = [];
  const uvs: number[] = [];
  for (const face of faces) {
    let fx = 0;
    let fy = 0;
    let fz = 0;
    for (const v of face) {
      fx += v[0];
      fy += v[1];
      fz += v[2];
    }
    const wx = fx / face.length - cx;
    const wy = fy / face.length - cy;
    const wz = fz / face.length - cz;
    for (let j = 1; j < face.length - 1; j++) {
      let a = face[0];
      const b = face[j];
      let c = face[j + 1];
      // Misma convención que VertexData.ComputeNormals: n = (a - b) x (c - b).
      const ux = a[0] - b[0];
      const uy = a[1] - b[1];
      const uz = a[2] - b[2];
      const vx = c[0] - b[0];
      const vy = c[1] - b[1];
      const vz = c[2] - b[2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      if (nx * wx + ny * wy + nz * wz < 0) {
        const tmp = a;
        a = c;
        c = tmp;
      }
      const base = positions.length / 3;
      for (const p of [a, b, c]) {
        positions.push(p[0], p[1], p[2]);
        uvs.push((p[0] + p[2]) * 0.2, p[1] * 0.25);
      }
      indices.push(base, base + 1, base + 2);
    }
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  const vd = new VertexData();
  vd.positions = positions;
  vd.indices = indices;
  vd.normals = normals;
  vd.uvs = uvs;
  const mesh = new Mesh(name, scene);
  vd.applyToMesh(mesh);
  return mesh;
}

/**
 * Juego de piezas para armar el escenario con figuras simples.
 * Todas las piezas del mismo material se unen al final en una sola malla,
 * así el celular dibuja pocas cosas aunque haya cientos de casas y árboles.
 */
export class Kit {
  /** Si a las piezas siguientes se les pinta sombra en el suelo (solo vale la pena cerca de la pista). */
  cast = true;
  /** Si a las piezas siguientes les afecta la neblina. */
  fog = true;

  private readonly buckets = new Map<string, Bucket>();
  private readonly nodes: TransformNode[] = [];
  private parent: TransformNode | null = null;
  private readonly claimed: { x: number; z: number; r: number }[] = [];
  /** Lugares emblemáticos de la pista, con la distancia a la que se anuncian en pantalla. */
  readonly landmarks: { name: string; s: number }[] = [];

  constructor(
    readonly scene: Scene,
    readonly track: Track,
    readonly rnd: () => number,
    readonly host: SceneryHost,
  ) {}

  // ------------------------------------------------------------ utilidades

  /** Altura del suelo dibujado. */
  h(x: number, z: number): number {
    return this.track.groundAt(x, z);
  }

  /** Distancia al borde de la pista (o a la orilla del río, si queda más cerca: ahí tampoco se construye). */
  edge(x: number, z: number): number {
    const t = this.track;
    const road = t.edgeDistance(x, z);
    const river = t.def.river;
    return river ? Math.min(road, t.riverDistance(x, z) - river.half - 13) : road;
  }

  rand(a: number, b: number): number {
    return a + this.rnd() * (b - a);
  }

  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.rnd() * list.length) % list.length];
  }

  /** Reserva un círculo de terreno. Devuelve false si ya hay algo ahí. */
  claim(x: number, z: number, r: number): boolean {
    for (const c of this.claimed) {
      const d = c.r + r;
      if ((c.x - x) * (c.x - x) + (c.z - z) * (c.z - z) < d * d) return false;
    }
    this.claimed.push({ x, z, r });
    return true;
  }

  /** Punto junto a la pista: a `dist` del borde, en el lado interior o exterior del circuito. */
  spot(s: number, side: Side, dist: number): Spot {
    const t = this.track;
    const p = t.pointAt(s);
    const sign = side === 'in' ? t.inside : -t.inside;
    const off = t.halfWidth + dist;
    return { x: p.x + p.nx * sign * off, z: p.z + p.nz * sign * off, ry: Math.atan2(-sign * p.nx, -sign * p.nz) };
  }

  /** Busca cerca de (cx, cz) un lugar libre, a más de `r` del borde de la pista. */
  clearSpot(cx: number, cz: number, r: number): { x: number; z: number } | null {
    for (let rad = 0; rad <= 120; rad += 6) {
      const steps = rad === 0 ? 1 : 10;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const x = cx + Math.sin(a) * rad;
        const z = cz + Math.cos(a) * rad;
        if (this.edge(x, z) >= r && this.claim(x, z, r * 0.8)) return { x, z };
      }
    }
    return null;
  }

  /** Reparte cosas al azar por el mapa, entre dos distancias al borde de la pista. */
  scatter(
    count: number,
    minEdge: number,
    maxEdge: number,
    radius: number,
    place: (x: number, z: number) => void,
    ok?: (x: number, z: number) => boolean,
  ): void {
    const b = this.track.bounds;
    let placed = 0;
    for (let tries = 0; tries < count * 14 && placed < count; tries++) {
      const x = b.minX - maxEdge + this.rnd() * (b.maxX - b.minX + maxEdge * 2);
      const z = b.minZ - maxEdge + this.rnd() * (b.maxZ - b.minZ + maxEdge * 2);
      const e = this.edge(x, z);
      if (e < minEdge || e > maxEdge) continue;
      if (ok && !ok(x, z)) continue;
      if (!this.claim(x, z, radius)) continue;
      place(x, z);
      placed++;
    }
  }

  /** Reserva un círculo de terreno sin preguntar si estaba libre (para despejar el frente de un monumento). */
  reserve(x: number, z: number, r: number): void {
    this.claimed.push({ x, z, r });
  }

  /**
   * Busca dónde poner algo que cruce por encima de la pista (un arco, un puente): un tramo recto
   * al que se llegue de frente desde lejos, para que el piloto lo vea venir completo.
   * Devuelve la distancia `s` del mejor punto entre las fracciones f0 y f1 y desde cuántas unidades
   * antes se ve de frente (`run`), y reserva el sitio de los dos apoyos.
   * @param half distancia de la línea central al centro de cada apoyo
   */
  gateSpot(f0: number, f1: number, half: number): { s: number; run: number } | null {
    const t = this.track;
    const N = t.samples.length;
    // Primero se intenta con tramos bien rectos; si no hay, se aceptan curvas suaves.
    for (const maxBend of [0.008, 0.03]) {
      let best = -1;
      let bestRun = -1;
      for (let i = Math.floor(f0 * N); i < Math.floor(f1 * N); i++) {
        let worst = 0;
        for (let j = -10; j <= 10; j++) worst = Math.max(worst, Math.abs(t.curvature[(i + j + N) % N]));
        if (worst > maxBend) continue;
        const p = t.samples[i % N];
        let ok = true;
        for (const sx of [-1, 1]) {
          const x = p.x + p.nx * sx * half;
          const z = p.z + p.nz * sx * half;
          // El apoyo no puede caer sobre otro tramo de la pista ni sobre algo ya puesto.
          if (this.edge(x, z) < half - t.halfWidth - 1 || !this.isFree(x, z, 5)) ok = false;
        }
        if (!ok) continue;
        // Desde cuánto antes se ve de frente: se retrocede por la pista mientras quede delante y centrado.
        let run = 0;
        for (let d = 6; d <= 160; d += 4) {
          const q = t.samples[(((i - Math.round(d / t.ds)) % N) + N) % N];
          const dx = p.x - q.x;
          const dz = p.z - q.z;
          const forward = dx * q.tx + dz * q.tz;
          if (forward <= 0 || Math.abs(dx * q.tz - dz * q.tx) > forward * 0.4) break;
          run = d;
        }
        if (run > bestRun) {
          bestRun = run;
          best = i % N;
        }
      }
      if (best < 0) continue;
      const p = t.samples[best];
      for (const sx of [-1, 1]) this.reserve(p.x + p.nx * sx * half, p.z + p.nz * sx * half, 6.5);
      return { s: best * t.ds, run: bestRun };
    }
    return null;
  }

  /** Distancia de la línea central al centro de los apoyos de un arco que deje libre la pista y sus barreras. */
  gateHalf(pierWidth: number): number {
    return this.track.halfWidth + BARRIER_AT + 1 + pierWidth / 2;
  }

  /** Dice si un círculo de terreno está libre, sin reservarlo. */
  isFree(x: number, z: number, r: number): boolean {
    for (const c of this.claimed) {
      const d = c.r + r;
      if ((c.x - x) * (c.x - x) + (c.z - z) * (c.z - z) < d * d) return false;
    }
    return true;
  }

  /**
   * Busca, desde una fracción de la pista hacia adelante, un lugar libre junto a ella y lo reserva.
   * @param depth cuánto se extiende lo que se va a poner hacia el lado contrario a la pista
   */
  findSpot(frac: number, side: Side, dist: number, radius: number, depth = 0, ok?: (x: number, z: number) => boolean): PlacedSpot | null {
    const L = this.track.length;
    for (let i = 0; i < 18; i++) {
      const s = frac * L + i * 7;
      const sp = this.spot(s, side, dist);
      if (this.edge(sp.x, sp.z) < dist - 1.2) continue;
      // El fondo tampoco puede quedar sobre otro tramo de la pista.
      const bx = sp.x - Math.sin(sp.ry) * depth;
      const bz = sp.z - Math.cos(sp.ry) * depth;
      if (depth > 0 && this.edge(bx, bz) < 9) continue;
      if (ok && (!ok(sp.x, sp.z) || !ok(bx, bz))) continue;
      if (!this.claim(sp.x - Math.sin(sp.ry) * depth * 0.5, sp.z - Math.cos(sp.ry) * depth * 0.5, radius)) continue;
      return { ...sp, s, side };
    }
    return null;
  }

  /**
   * Lugar en el exterior de una de las curvas más cerradas: hacia allá mira el piloto al llegar,
   * así que es donde mejor se ve un monumento.
   * @param rank 0 es la curva más cerrada; si no cabe ahí, prueba con las siguientes
   */
  cornerSpot(
    rank: number,
    dist: number,
    radius: number,
    depth = 0,
    ok?: (x: number, z: number) => boolean,
    front = 0,
  ): PlacedSpot | null {
    const t = this.track;
    const corners = t.corners(9);
    for (let i = rank; i < corners.length; i++) {
      const c = corners[i];
      const p = t.samples[c.idx];
      const off = t.halfWidth + dist;
      const x = p.x + p.nx * c.side * off;
      const z = p.z + p.nz * c.side * off;
      const ry = Math.atan2(-c.side * p.nx, -c.side * p.nz);
      if (this.edge(x, z) < dist - 1.5) continue;
      const bx = x - Math.sin(ry) * depth;
      const bz = z - Math.cos(ry) * depth;
      if (depth > 0 && this.edge(bx, bz) < 9) continue;
      if (ok && (!ok(x, z) || !ok(bx, bz))) continue;
      if (!this.claim(x - Math.sin(ry) * depth * 0.5, z - Math.cos(ry) * depth * 0.5, radius)) continue;
      // Se despeja el frente (entre el monumento y la pista) para que nada lo tape.
      if (front > 0) {
        const gap = Math.max(0, dist - 8);
        this.reserve(x + Math.sin(ry) * gap * 0.5, z + Math.cos(ry) * gap * 0.5, Math.max(front, gap * 0.5 + 1));
      }
      return { x, z, ry, s: c.idx * t.ds, side: c.side === t.inside ? 'in' : 'out' };
    }
    return null;
  }

  /** Recorre un tramo de la pista (de la fracción f0 a f1) colocando algo cada `step` unidades. */
  along(f0: number, f1: number, step: number, side: Side, dist: number, place: (sp: Spot, i: number) => void): void {
    const L = this.track.length;
    let i = 0;
    for (let s = f0 * L; s < f1 * L; s += step) {
      const sp = this.spot(s, side, dist);
      // Evita los puntos que quedan demasiado cerca de otro tramo de la pista.
      if (this.edge(sp.x, sp.z) >= dist - 1.2) place(sp, i);
      i++;
    }
  }

  // ------------------------------------------------------------ grupos

  /**
   * Abre un grupo: las piezas siguientes usan coordenadas locales a (x, suelo, z), giradas `ry`.
   * @param scale agranda o achica todo el grupo (para monumentos que deben verse desde lejos)
   */
  at(x: number, z: number, ry = 0, y?: number, scale = 1): this {
    const node = new TransformNode('grp', this.scene);
    node.position.set(x, y ?? this.h(x, z), z);
    node.rotation.y = ry;
    node.scaling.set(scale, scale, scale);
    this.nodes.push(node);
    this.parent = node;
    return this;
  }

  done(): void {
    this.parent = null;
  }

  // ------------------------------------------------------------ piezas

  private add(mesh: Mesh, mat: string, x: number, y: number, z: number, o?: PartOpts): Mesh {
    mesh.position.set(x, y, z);
    if (o) {
      mesh.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
      mesh.scaling.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
    }
    mesh.parent = this.parent;
    const key = `${mat}|${this.cast ? 1 : 0}|${this.fog ? 1 : 0}`;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { mat, cast: this.cast, fog: this.fog, meshes: [] };
      this.buckets.set(key, bucket);
    }
    bucket.meshes.push(mesh);
    return mesh;
  }

  /** Caja centrada en (x, y, z). */
  box(mat: string, w: number, h: number, d: number, x: number, y: number, z: number, o?: PartOpts): Mesh {
    let faceUV: Vector4[] | undefined;
    if (o?.tile) {
      const nu = Math.max(1, Math.round(w / o.tile[0])) / 4;
      const nd = Math.max(1, Math.round(d / o.tile[0])) / 4;
      const nv = Math.max(1, Math.round(h / o.tile[1])) / 4;
      const plain = new Vector4(0.01, 0.01, 0.03, 0.03);
      faceUV = [new Vector4(0, 0, nu, nv), new Vector4(0, 0, nu, nv), new Vector4(0, 0, nd, nv), new Vector4(0, 0, nd, nv), plain, plain];
    }
    const mesh = MeshBuilder.CreateBox('p', { width: w, height: h, depth: d, faceUV, wrap: true }, this.scene);
    return this.add(mesh, mat, x, y, z, o);
  }

  /** Cilindro (o cono truncado) con el eje vertical. */
  cyl(mat: string, dTop: number, dBottom: number, h: number, x: number, y: number, z: number, o?: PartOpts): Mesh {
    let faceUV: Vector4[] | undefined;
    if (o?.tile) {
      // La textura da la vuelta al cilindro repitiéndose según su tamaño.
      const nu = Math.max(1, Math.round((Math.PI * Math.max(dTop, dBottom)) / o.tile[0])) / 4;
      const nv = Math.max(1, Math.round(h / o.tile[1])) / 4;
      const plain = new Vector4(0.01, 0.01, 0.03, 0.03);
      faceUV = [plain, new Vector4(0, 0, nu, nv), plain];
    }
    const mesh = MeshBuilder.CreateCylinder(
      'p',
      { diameterTop: dTop, diameterBottom: dBottom, height: h, tessellation: o?.tess ?? 10, faceUV },
      this.scene,
    );
    return this.add(mesh, mat, x, y, z, o);
  }

  cone(mat: string, d: number, h: number, x: number, y: number, z: number, o?: PartOpts): Mesh {
    return this.cyl(mat, 0, d, h, x, y, z, o);
  }

  sph(mat: string, d: number, x: number, y: number, z: number, o?: PartOpts): Mesh {
    const mesh = MeshBuilder.CreateSphere('p', { diameter: d, segments: o?.seg ?? 6 }, this.scene);
    return this.add(mesh, mat, x, y, z, o);
  }

  /** Tubo que pasa por varios puntos (cables, barandas). */
  tube(mat: string, path: Vector3[], radius: number): Mesh {
    const mesh = MeshBuilder.CreateTube('p', { path, radius, tessellation: 5, cap: Mesh.CAP_ALL }, this.scene);
    return this.add(mesh, mat, 0, 0, 0);
  }

  /**
   * Franja entre dos líneas de puntos (muros, techos y pisos que siguen la pista). Las dos líneas tienen
   * la misma cantidad de puntos. `face(i)` dice hacia dónde mira la cara en el tramo i (para la luz).
   * @param tile tamaño en el mundo de una repetición de la textura: [a lo largo, a lo ancho]
   */
  strip(mat: string, a: Vector3[], b: Vector3[], face: (i: number) => Vector3, tile: [number, number] = [12, 6.4]): Mesh {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let u = 0;
    for (let i = 0; i < a.length; i++) {
      if (i > 0) u += Vector3.Distance(a[i], a[i - 1]);
      positions.push(a[i].x, a[i].y, a[i].z, b[i].x, b[i].y, b[i].z);
      uvs.push(u / tile[0], 0, u / tile[0], Vector3.Distance(a[i], b[i]) / tile[1]);
    }
    const tri = (i1: number, i2: number, i3: number, w: Vector3) => {
      // Misma convención que VertexData.ComputeNormals: n = (p1 - p2) x (p3 - p2).
      const ux = positions[i1 * 3] - positions[i2 * 3];
      const uy = positions[i1 * 3 + 1] - positions[i2 * 3 + 1];
      const uz = positions[i1 * 3 + 2] - positions[i2 * 3 + 2];
      const vx = positions[i3 * 3] - positions[i2 * 3];
      const vy = positions[i3 * 3 + 1] - positions[i2 * 3 + 1];
      const vz = positions[i3 * 3 + 2] - positions[i2 * 3 + 2];
      const dot = (uy * vz - uz * vy) * w.x + (uz * vx - ux * vz) * w.y + (ux * vy - uy * vx) * w.z;
      if (dot >= 0) indices.push(i1, i2, i3);
      else indices.push(i3, i2, i1);
    };
    for (let i = 0; i < a.length - 1; i++) {
      const w = face(i);
      const i0 = i * 2;
      tri(i0, i0 + 1, i0 + 2, w);
      tri(i0 + 1, i0 + 3, i0 + 2, w);
    }
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    const vd = new VertexData();
    vd.positions = positions;
    vd.indices = indices;
    vd.normals = normals;
    vd.uvs = uvs;
    const mesh = new Mesh('strip', this.scene);
    vd.applyToMesh(mesh);
    const parent = this.parent;
    this.parent = null;
    this.add(mesh, mat, 0, 0, 0);
    this.parent = parent;
    return mesh;
  }

  plane(mat: string, w: number, h: number, x: number, y: number, z: number, o?: PartOpts): Mesh {
    const mesh = MeshBuilder.CreatePlane('p', { width: w, height: h }, this.scene);
    return this.add(mesh, mat, x, y, z, o);
  }

  /**
   * Letrero plano que se lee desde el frente del grupo (z local positivo).
   * Con `back` se lee desde atrás.
   */
  sign(mat: string, w: number, h: number, x: number, y: number, z: number, back = false): Mesh {
    return this.plane(mat, w, h, x, y, z, { ry: back ? 0 : Math.PI });
  }

  /** Techo a dos aguas: la cumbrera va a lo largo de x; (x, y, z) es el centro de la base. */
  gable(mat: string, w: number, rise: number, d: number, x: number, y: number, z: number, o?: PartOpts): Mesh {
    const a = w / 2;
    const b = d / 2;
    const mesh = solidMesh(
      'p',
      [
        [[-a, 0, b], [a, 0, b], [a, rise, 0], [-a, rise, 0]],
        [[-a, 0, -b], [a, 0, -b], [a, rise, 0], [-a, rise, 0]],
        [[-a, 0, -b], [-a, 0, b], [-a, rise, 0]],
        [[a, 0, -b], [a, 0, b], [a, rise, 0]],
        [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b]],
      ],
      this.scene,
    );
    return this.add(mesh, mat, x, y, z, o);
  }

  /**
   * Pirámide truncada de base rectangular (w0 x d0) y tapa (w1 x d1); (x, y, z) es el centro de la base.
   * Con la tapa en 0 es una pirámide.
   */
  frustum(mat: string, w0: number, d0: number, w1: number, d1: number, h: number, x: number, y: number, z: number, o?: PartOpts): Mesh {
    const a = w0 / 2;
    const b = d0 / 2;
    const c = Math.max(0.01, w1 / 2);
    const e = Math.max(0.01, d1 / 2);
    const mesh = solidMesh(
      'p',
      [
        [[-a, 0, b], [a, 0, b], [c, h, e], [-c, h, e]],
        [[-a, 0, -b], [a, 0, -b], [c, h, -e], [-c, h, -e]],
        [[-a, 0, -b], [-a, 0, b], [-c, h, e], [-c, h, -e]],
        [[a, 0, -b], [a, 0, b], [c, h, e], [c, h, -e]],
        [[-c, h, -e], [c, h, -e], [c, h, e], [-c, h, e]],
        [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b]],
      ],
      this.scene,
    );
    return this.add(mesh, mat, x, y, z, o);
  }

  // ------------------------------------------------------------ sombras pintadas

  /**
   * Pinta en el suelo la sombra de algo de planta rectangular (w x d, girado ry) y altura h.
   * Son sombras fijas: no cuestan nada al dibujar, a diferencia de las sombras en tiempo real.
   */
  shade(x: number, z: number, w: number, d: number, ry: number, h: number): void {
    if (!this.cast) return;
    const len = Math.min(h, 22);
    const ox = this.host.sun.x * len;
    const oz = this.host.sun.z * len;
    const c = Math.cos(ry);
    const s = Math.sin(ry);
    const pts: [number, number][] = [];
    for (const [lx, lz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]) {
      const px = x + lx * c + lz * s;
      const pz = z - lx * s + lz * c;
      pts.push([px, pz], [px + ox, pz + oz]);
    }
    this.shadePoly(hull(pts));
  }

  /** Sombra redonda (árboles, palmas): cae desplazada según la altura de la copa. */
  shadeRound(x: number, z: number, r: number, h: number): void {
    if (!this.cast) return;
    const len = Math.min(h, 18) * 0.85;
    const cx = x + this.host.sun.x * len;
    const cz = z + this.host.sun.z * len;
    const pts: [number, number][] = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
    this.shadePoly(pts);
  }

  private shadePoly(poly: [number, number][]): void {
    if (poly.length < 3) return;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (const p of poly) {
      positions.push(p[0], this.h(p[0], p[1]) + 0.16, p[1]);
      normals.push(0, 1, 0);
      uvs.push(0, 0);
    }
    for (let i = 1; i < poly.length - 1; i++) indices.push(0, i, i + 1);
    const vd = new VertexData();
    vd.positions = positions;
    vd.indices = indices;
    vd.normals = normals;
    vd.uvs = uvs;
    const mesh = new Mesh('shade', this.scene);
    vd.applyToMesh(mesh);
    const parent = this.parent;
    this.parent = null;
    this.add(mesh, 'shade', 0, 0, 0);
    this.parent = parent;
  }

  // ------------------------------------------------------------ cierre

  /** Une las piezas por material y entrega cada malla resultante. */
  finish(apply: (mesh: Mesh, bucket: Bucket) => void): void {
    for (const bucket of this.buckets.values()) {
      if (bucket.meshes.length === 0) continue;
      const merged = bucket.meshes.length === 1 ? this.bake(bucket.meshes[0]) : Mesh.MergeMeshes(bucket.meshes, true, true);
      if (merged) apply(merged, bucket);
    }
    this.buckets.clear();
    for (const node of this.nodes) node.dispose();
    this.nodes.length = 0;
  }

  private bake(mesh: Mesh): Mesh {
    mesh.computeWorldMatrix(true);
    const wm = mesh.getWorldMatrix().clone();
    mesh.parent = null;
    mesh.position.set(0, 0, 0);
    mesh.rotation.set(0, 0, 0);
    mesh.scaling.set(1, 1, 1);
    mesh.bakeTransformIntoVertices(wm);
    return mesh;
  }
}
