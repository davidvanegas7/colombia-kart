import type { TrackDef } from '../config/tracks';
import { fbm, hashText, smooth } from './noise';

/** Un punto de la línea central con su dirección (t) y su normal hacia la derecha (n). */
export interface TrackSample {
  x: number;
  z: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
}

export interface Nearest {
  /** Índice de la muestra más cercana. */
  idx: number;
  /** Distancia recorrida desde la línea de salida (0..length). */
  s: number;
  /** Distancia lateral a la línea central (positivo = derecha). */
  lat: number;
}

const SPACING = 2;

/** El terreno se dibuja un poco por debajo de la carretera para que no se crucen. */
export const GROUND_DROP = 0.1;
/** Entre las barreras el terreno baja más: ahí lo cubren la carretera y las zonas de escape. */
const CORRIDOR_DROP = 0.6;
/** Distancia del borde de la pista a la barrera. Más allá no se puede pasar. */
export const BARRIER_AT = 7;
/** Radio mínimo de las curvas (medido en la línea central). */
const MIN_RADIUS = 17.5;
/** A partir de aquí (medido desde la línea central, tras la barrera) el terreno deja de ser plano. */
const BLEND_FROM = 9.5;
const BLEND_TO = 80;

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

function wrapPi(a: number): number {
  return a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));
}

/** Reparte `count` puntos a distancias iguales a lo largo de una curva cerrada. */
function resample(pts: [number, number][], count: number): [number, number][] {
  const n = pts.length;
  const cum = [0];
  for (let i = 1; i <= n; i++) {
    const a = pts[i - 1];
    const b = pts[i % n];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[n];
  const out: [number, number][] = [];
  let j = 0;
  for (let k = 0; k < count; k++) {
    const s = (k * total) / count;
    while (j < n - 1 && cum[j + 1] < s) j++;
    const a = pts[j];
    const b = pts[(j + 1) % n];
    const seg = cum[j + 1] - cum[j];
    const f = seg > 0 ? (s - cum[j]) / seg : 0;
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}

/**
 * Geometría de la pista: una curva cerrada muestreada cada ~2 unidades, con su relieve.
 * La usan el anfitrión (posiciones, poderes, bots) y cada celular (física y dibujo),
 * así que todos calculan exactamente lo mismo.
 *
 * La física es plana (x, z). La altura solo se usa para dibujar.
 */
export class Track {
  readonly def: TrackDef;
  readonly samples: TrackSample[];
  readonly length: number;
  readonly ds: number;
  readonly halfWidth: number;
  readonly bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** Altura de la carretera en cada muestra. */
  readonly elev: Float32Array;
  /** Curvatura en cada muestra (positiva = curva a la derecha). */
  readonly curvature: Float32Array;
  /** Lado interior del circuito: 1 = a la derecha del sentido de carrera, -1 = a la izquierda. */
  readonly inside: number;
  /** Flechas pintadas en la carretera: las verdes aceleran y las rojas frenan. */
  readonly pads: Pad[];
  /** Distancia a la línea central en la última llamada a heightAt. */
  lastDist = 0;
  /** Altura de la carretera más cercana en la última llamada a heightAt. */
  lastRoad = 0;
  /** Resultado de la última llamada a heightAt. */
  lastHeight = 0;
  /** Índice de muestra encontrado en la última llamada a surfaceAt. */
  lastIdx = 0;

  private readonly sx: Float32Array;
  private readonly sz: Float32Array;
  private readonly seed: number;

  constructor(def: TrackDef) {
    this.def = def;
    this.halfWidth = def.width / 2;
    this.seed = hashText(def.id) & 0xffff;

    // 1. Curva densa (Catmull-Rom cerrada).
    const pts = def.points;
    const n = pts.length;
    const SUB = 60;
    const dense: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      for (let j = 0; j < SUB; j++) {
        const t = j / SUB;
        dense.push([catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t)]);
      }
    }

    // 2. Longitud total.
    let total = 0;
    for (let i = 0; i < dense.length; i++) {
      const a = dense[i];
      const b = dense[(i + 1) % dense.length];
      total += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }

    // 3. Re-muestreo uniforme por distancia.
    let pts2 = resample(dense, Math.max(60, Math.round(total / SPACING)));

    // 4. Se abren las curvas demasiado cerradas: si el radio es menor que el ancho de la pista
    //    más la barrera, la carretera se doblaría sobre sí misma.
    for (let pass = 0; pass < 600; pass++) {
      const n2 = pts2.length;
      const tight = new Uint8Array(n2);
      let any = false;
      for (let i = 0; i < n2; i++) {
        const a = pts2[(i - 2 + n2) % n2];
        const b = pts2[i];
        const c = pts2[(i + 2) % n2];
        const turn = Math.abs(wrapPi(Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1])));
        const chord = Math.hypot(c[0] - a[0], c[1] - a[1]) / 2;
        if (turn > 1e-4 && chord / turn < MIN_RADIUS) {
          any = true;
          for (let k = -9; k <= 9; k++) tight[(i + k + n2) % n2] = 1;
        }
      }
      if (!any) break;
      const next = pts2.map((p) => [p[0], p[1]] as [number, number]);
      for (let i = 0; i < n2; i++) {
        if (!tight[i]) continue;
        const a = pts2[(i - 1 + n2) % n2];
        const c = pts2[(i + 1) % n2];
        next[i] = [(a[0] + 2 * pts2[i][0] + c[0]) / 4, (a[1] + 2 * pts2[i][1] + c[1]) / 4];
      }
      pts2 = next;
    }
    let smoothTotal = 0;
    for (let i = 0; i < pts2.length; i++) {
      const a = pts2[i];
      const b = pts2[(i + 1) % pts2.length];
      smoothTotal += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    const count = Math.max(60, Math.round(smoothTotal / SPACING));
    pts2 = resample(pts2, count);
    let finalTotal = 0;
    for (let i = 0; i < count; i++) {
      const a = pts2[i];
      const b = pts2[(i + 1) % count];
      finalTotal += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    this.length = finalTotal;
    this.ds = finalTotal / count;
    const res = pts2.map((p) => ({ x: p[0], z: p[1] }));

    this.samples = res.map((p, k) => {
      const prev = res[(k - 1 + count) % count];
      const next = res[(k + 1) % count];
      let tx = next.x - prev.x;
      let tz = next.z - prev.z;
      const l = Math.hypot(tx, tz) || 1;
      tx /= l;
      tz /= l;
      return { x: p.x, z: p.z, tx, tz, nx: tz, nz: -tx };
    });

    this.sx = new Float32Array(count);
    this.sz = new Float32Array(count);
    this.elev = new Float32Array(count);
    this.curvature = new Float32Array(count);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let area = 0;
    for (let k = 0; k < count; k++) {
      const p = this.samples[k];
      const q = this.samples[(k + 1) % count];
      this.sx[k] = p.x;
      this.sz[k] = p.z;
      area += p.x * q.z - q.x * p.z;
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);

      let e = def.terrain.base;
      for (const [cycles, amp, phase] of def.terrain.waves) e += amp * Math.sin((2 * Math.PI * cycles * k) / count + phase);
      this.elev[k] = e;

      const a = this.samples[(k - 2 + count) % count];
      const b = this.samples[(k + 2) % count];
      this.curvature[k] = wrapPi(Math.atan2(b.tx, b.tz) - Math.atan2(a.tx, a.tz)) / (4 * this.ds);
    }
    this.bounds = { minX, maxX, minZ, maxZ };
    this.inside = area > 0 ? -1 : 1;
    this.pads = padPositions(this);
  }

  /** Punto más cercano de la línea central. `hint` acelera la búsqueda si se conoce el índice anterior. */
  nearest(x: number, z: number, hint = -1): Nearest {
    const N = this.samples.length;
    let best = -1;
    let bestD = Infinity;
    const scan = (from: number, to: number) => {
      for (let i = from; i <= to; i++) {
        const k = ((i % N) + N) % N;
        const dx = this.sx[k] - x;
        const dz = this.sz[k] - z;
        const d = dx * dx + dz * dz;
        if (d < bestD) {
          bestD = d;
          best = k;
        }
      }
    };
    if (hint >= 0) scan(hint - 30, hint + 30);
    const lim = this.halfWidth + 25;
    if (best < 0 || bestD > lim * lim) {
      bestD = Infinity;
      scan(0, N - 1);
    }
    const p = this.samples[best];
    const dx = x - p.x;
    const dz = z - p.z;
    const along = dx * p.tx + dz * p.tz;
    const lat = dx * p.nx + dz * p.nz;
    return { idx: best, s: this.wrap(best * this.ds + along), lat };
  }

  /** Punto de la línea central a la distancia `s` (acepta valores fuera de 0..length). */
  pointAt(s: number): TrackSample {
    const N = this.samples.length;
    const w = this.wrap(s);
    const f = w / this.ds;
    const i = Math.floor(f) % N;
    const t = f - Math.floor(f);
    const a = this.samples[i];
    const b = this.samples[(i + 1) % N];
    let tx = a.tx + (b.tx - a.tx) * t;
    let tz = a.tz + (b.tz - a.tz) * t;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tx, tz, nx: tz, nz: -tx };
  }

  wrap(s: number): number {
    const L = this.length;
    return ((s % L) + L) % L;
  }

  /** Distancia al borde de la pista (negativa si el punto está sobre la carretera). */
  edgeDistance(x: number, z: number): number {
    const { sx, sz } = this;
    let dmin = Infinity;
    for (let i = 0; i < sx.length; i++) {
      const dx = x - sx[i];
      const dz = z - sz[i];
      const d2 = dx * dx + dz * dz;
      if (d2 < dmin) dmin = d2;
    }
    return Math.sqrt(dmin) - this.halfWidth;
  }

  /**
   * Altura del suelo en cualquier punto: sobre la carretera sigue sus subidas y bajadas,
   * y lejos de ella se le suman lomas, montañas y, si hay, el fondo del mar.
   */
  heightAt(x: number, z: number): number {
    const { sx, sz, elev } = this;
    let sw = 0;
    let se = 0;
    let dmin = Infinity;
    for (let i = 0; i < sx.length; i++) {
      const dx = x - sx[i];
      const dz = z - sz[i];
      const d2 = dx * dx + dz * dz;
      if (d2 < dmin) dmin = d2;
      const w = 1 / (d2 * d2 + 4);
      sw += w;
      se += w * elev[i];
    }
    const e = se / sw;
    const d = Math.sqrt(dmin);
    this.lastDist = d;
    this.lastRoad = e;
    const b = smooth((d - this.halfWidth - BLEND_FROM) / (BLEND_TO - BLEND_FROM));
    this.lastHeight = b > 0 ? e + b * this.relief(x, z, d) : e;
    return this.lastHeight;
  }

  /**
   * Las curvas más cerradas de la pista, de la más cerrada a la menos.
   * `side` es el lado exterior de la curva (1 = derecha del sentido de carrera, -1 = izquierda):
   * hacia allá mira el piloto al llegar, así que es buen lugar para vallas y monumentos.
   */
  corners(count: number): { idx: number; side: number }[] {
    const N = this.samples.length;
    const order = Array.from({ length: N }, (_, i) => i).sort((a, b) => Math.abs(this.curvature[b]) - Math.abs(this.curvature[a]));
    const picked: number[] = [];
    const minGap = N / (count + 3);
    for (const i of order) {
      if (picked.length >= count || Math.abs(this.curvature[i]) < 0.012) break;
      if (Math.min(i, N - i) < 30) continue;
      if (picked.some((j) => Math.min(Math.abs(i - j), N - Math.abs(i - j)) < minGap)) continue;
      picked.push(i);
    }
    return picked.map((idx) => ({ idx, side: this.curvature[idx] > 0 ? -1 : 1 }));
  }

  /** Altura de la carretera a la distancia `s` de la salida. Es plana de lado a lado. */
  elevAt(s: number): number {
    const N = this.elev.length;
    const f = this.wrap(s) / this.ds;
    const i = Math.floor(f) % N;
    const t = f - Math.floor(f);
    return this.elev[i] + (this.elev[(i + 1) % N] - this.elev[i]) * t;
  }

  /** Altura del terreno dibujado (y de lo que se apoya en él) fuera de la carretera. */
  groundAt(x: number, z: number): number {
    const y = this.heightAt(x, z);
    return y - (this.lastDist <= this.halfWidth + BARRIER_AT + 0.5 ? CORRIDOR_DROP : GROUND_DROP);
  }

  /**
   * Altura de la superficie por la que se mueven las cosas: la carretera entre las barreras
   * y el terreno más allá. `hint` es el índice de muestra de la llamada anterior, si se conoce.
   */
  surfaceAt(x: number, z: number, hint = -1): number {
    const near = this.nearest(x, z, hint);
    this.lastIdx = near.idx;
    if (Math.abs(near.lat) <= this.halfWidth + BARRIER_AT + 0.5) return this.elevAt(near.s);
    return this.heightAt(x, z);
  }

  private relief(x: number, z: number, d: number): number {
    const t = this.def.terrain;
    let r = fbm(x * 0.011, z * 0.011, this.seed) * t.hills;
    for (const b of t.bumps) {
      const q = Math.hypot(x - b.x, z - b.z) / b.r;
      if (q < 1) {
        const c = Math.cos((q * Math.PI) / 2);
        const c2 = c * c;
        r += b.h * c2 * (1 + 0.22 * fbm(x * 0.013, z * 0.013, this.seed + 7)) + b.h * c * 0.1 * fbm(x * 0.04, z * 0.04, this.seed + 13);
      }
    }
    if (t.sea) r -= smooth((d - this.halfWidth - t.sea.from) / (t.sea.to - t.sea.from)) * t.sea.depth;
    return r;
  }
}

/** Posiciones de las monedas de la pista: grupos de tres en fila. Igual en el anfitrión y en los celulares. */
export function coinPositions(track: Track): { x: number; z: number }[] {
  const groups: [number, number][] = [
    [0.07, -4],
    [0.2, 3.5],
    [0.29, 0],
    [0.44, -3],
    [0.52, 4.5],
    [0.67, 0],
    [0.74, -4.5],
    [0.92, 3],
  ];
  const out: { x: number; z: number }[] = [];
  for (const [frac, lane] of groups) {
    for (let j = 0; j < 3; j++) {
      const p = track.pointAt(frac * track.length + j * 3.6);
      out.push({ x: p.x + p.nx * lane, z: p.z + p.nz * lane });
    }
  }
  return out;
}

export interface BoxSpot {
  x: number;
  z: number;
  /** Las cajas dobles dan dos poderes. */
  double: boolean;
}

/** En qué partes de la vuelta hay una fila de cajas de poderes (de 0 a 1). Todas son sencillas. */
const BOX_ROWS = [0.14, 0.36, 0.6, 0.84];
/**
 * La caja doble es una rareza: hay una sola por pista, apartada, pegada al borde de la carretera.
 * [parte de la vuelta, carril]. Para que haya más, se agregan más renglones.
 */
const DOUBLE_BOXES: [number, number][] = [[0.48, -5.8]];

/**
 * Posiciones de las cajas de poderes: filas de cajas sencillas y, muy de vez en cuando, una caja doble.
 * Igual en el anfitrión y en los celulares.
 */
export function itemBoxPositions(track: Track): BoxSpot[] {
  const out: BoxSpot[] = [];
  for (const frac of BOX_ROWS) {
    const p = track.pointAt(frac * track.length);
    for (const lane of [-5.4, -1.8, 1.8, 5.4]) out.push({ x: p.x + p.nx * lane, z: p.z + p.nz * lane, double: false });
  }
  for (const [frac, lane] of DOUBLE_BOXES) {
    const p = track.pointAt(frac * track.length);
    out.push({ x: p.x + p.nx * lane, z: p.z + p.nz * lane, double: true });
  }
  return out;
}

// ------------------------------------------------------------ flechas de la carretera

/**
 * Flechas pintadas en la carretera. Las verdes apuntan hacia adelante y dan un impulso;
 * las rojas apuntan al revés y frenan. Se distinguen por el color y por hacia dónde apuntan.
 */
export interface Pad {
  /** Dónde empieza, a lo largo de la pista. */
  s: number;
  /** Centro, de lado a lado (0 = línea central; positivo = a la derecha). */
  lat: number;
  kind: 'fast' | 'slow';
}

export const PAD = {
  /** Largo y medio ancho de cada tramo de flechas. */
  length: 10,
  halfWidth: 2.3,
  /** Segundos de impulso que dan las verdes (igual que un turbo corto). */
  boost: 0.85,
  /** A qué fracción de la velocidad máxima te dejan las rojas. */
  slow: 0.45,
};

/**
 * Dónde van las flechas: [parte de la vuelta (0 a 1), carril, tipo].
 * Dos renglones con la misma parte de la vuelta quedan lado a lado: hay que escoger el carril bueno.
 */
const PAD_LAYOUT: [number, number, Pad['kind']][] = [
  [0.25, -3.6, 'fast'],
  [0.25, 3.6, 'slow'],
  [0.41, 3.2, 'fast'],
  [0.56, 0, 'slow'],
  [0.7, 3.6, 'fast'],
  [0.7, -3.6, 'slow'],
  [0.89, -3.2, 'fast'],
];

/** Posiciones de las flechas. Igual en el anfitrión y en los celulares. */
export function padPositions(track: Track): Pad[] {
  const N = track.samples.length;
  const span = Math.ceil(PAD.length / track.ds);
  // Cada grupo se corre un poco hasta el tramo más recto que tenga cerca: en plena curva, un impulso saca de la pista.
  const snapped = new Map<number, number>();
  const snap = (frac: number): number => {
    const known = snapped.get(frac);
    if (known !== undefined) return known;
    const center = Math.round((frac * track.length) / track.ds);
    const reach = Math.round((track.length * 0.02) / track.ds);
    let best = center;
    let bestBend = Infinity;
    for (let d = -reach; d <= reach; d++) {
      let bend = 0;
      for (let j = 0; j <= span; j++) bend = Math.max(bend, Math.abs(track.curvature[(((center + d + j) % N) + N) % N]));
      // Entre dos tramos igual de rectos, se prefiere el que menos se aleja del sitio pedido.
      bend += Math.abs(d) * 0.00002;
      if (bend < bestBend) {
        bestBend = bend;
        best = center + d;
      }
    }
    const s = track.wrap(best * track.ds);
    snapped.set(frac, s);
    return s;
  };
  return PAD_LAYOUT.map(([frac, lat, kind]) => ({ s: snap(frac), lat, kind }));
}

/** Las flechas que está pisando un kart en la posición (s, lat) de la pista, o null. */
export function padAt(track: Track, s: number, lat: number): Pad | null {
  for (const pad of track.pads) {
    if (Math.abs(lat - pad.lat) > PAD.halfWidth + 0.5) continue;
    if (track.wrap(s - pad.s) <= PAD.length) return pad;
  }
  return null;
}

/**
 * Para los bots: corrige el carril para esquivar las flechas rojas que tengan delante
 * y aprovechar las verdes que les queden cerca.
 */
export function padLane(track: Track, s: number, lane: number): number {
  const limit = track.halfWidth - 1.4;
  for (const pad of track.pads) {
    const ahead = track.wrap(pad.s - s);
    if (ahead > 28 && ahead < track.length - PAD.length) continue;
    const gap = lane - pad.lat;
    if (pad.kind === 'slow') {
      if (Math.abs(gap) < PAD.halfWidth + 1.7) {
        const side = gap !== 0 ? Math.sign(gap) : pad.lat > 0 ? -1 : 1;
        return Math.max(-limit, Math.min(limit, pad.lat + side * (PAD.halfWidth + 2)));
      }
    } else if (Math.abs(gap) < 3) {
      return pad.lat;
    }
  }
  return lane;
}
