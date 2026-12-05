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

/** Un túnel: la carretera baja por una rampa, pasa bajo el suelo y vuelve a subir. Todo en índices de muestra. */
export interface Tunnel {
  name: string;
  /** Tramo techado (de boca a boca). */
  from: number;
  to: number;
  /** Tramo hundido completo, contando las rampas de entrada y salida. */
  zoneFrom: number;
  zoneTo: number;
  depth: number;
}

/** Un puente: la carretera pasa sobre el río. En índices de muestra. */
export interface Bridge {
  name: string;
  from: number;
  to: number;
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
/** En los túneles y en los puentes la barrera queda pegada a la carretera (distancia desde el borde). */
export const NARROW_WALL = 2.5;
/** En cuántas unidades se angosta la zona de escape antes de un túnel o de un puente. */
const WALL_TAPER = 40;
/** Grosor de las paredes del túnel y de los muros de sus rampas. */
export const TUNNEL_WALL = 3.5;
/** Largo de la rampa por la que la carretera baja al túnel. */
export const TUNNEL_RAMP = 64;
/** Dos cosas a más de esta diferencia de altura están en niveles distintos (la calle y el túnel de debajo): no se tocan. */
const LEVEL_GAP = 4;
/** Ancho de la orilla inclinada del río. */
const RIVER_BANK = 9;
/** En un recorrido abierto: a qué distancia del principio está la línea de salida y cuánto queda después de la meta. */
const OPEN_START = 46;
const OPEN_RUNOUT = 96;

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

function wrapPi(a: number): number {
  return a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));
}

/** 1 sobre un tramo plano de largo `flat` a cada lado, y baja a 0 en una rampa suave de largo `ramp`. */
function plateau(d: number, flat: number, ramp: number): number {
  if (d <= flat) return 1;
  if (d >= flat + ramp) return 0;
  return 0.5 * (1 + Math.cos((Math.PI * (d - flat)) / ramp));
}

function polyLength(pts: [number, number][], closed: boolean): number {
  let total = 0;
  const segs = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < segs; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return total;
}

/**
 * Reparte puntos a distancias iguales a lo largo de una curva. Si es cerrada devuelve `count` puntos;
 * si es abierta, `count + 1` (el último es el final de la curva).
 */
function resample(pts: [number, number][], count: number, closed: boolean): [number, number][] {
  const n = pts.length;
  const segs = closed ? n : n - 1;
  const cum = [0];
  for (let i = 1; i <= segs; i++) {
    const a = pts[i - 1];
    const b = pts[i % n];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[segs];
  const out: [number, number][] = [];
  let j = 0;
  const outCount = closed ? count : count + 1;
  for (let k = 0; k < outCount; k++) {
    const s = Math.min(total, (k * total) / count);
    while (j < segs - 1 && cum[j + 1] < s) j++;
    const a = pts[j];
    const b = pts[(j + 1) % n];
    const seg = cum[j + 1] - cum[j];
    const f = seg > 0 ? (s - cum[j]) / seg : 0;
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}

/**
 * Geometría de la pista: una curva muestreada cada ~2 unidades, con su relieve.
 * La usan el anfitrión (posiciones, poderes, bots) y cada celular (física y dibujo),
 * así que todos calculan exactamente lo mismo.
 *
 * La pista puede ser una vuelta cerrada o un recorrido abierto (de un punto a otro), partido en tramos
 * que hacen las veces de vueltas.
 *
 * La física es plana (x, z). La altura se usa para dibujar y, donde una calle pasa por encima de un túnel,
 * para saber quién va arriba y quién abajo: ahí dos karts pueden estar en el mismo punto del mapa
 * sin tocarse. Por eso cada cosa lleva el índice de la muestra de pista en la que va.
 */
export class Track {
  readonly def: TrackDef;
  readonly samples: TrackSample[];
  readonly length: number;
  readonly ds: number;
  readonly halfWidth: number;
  readonly bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** true si es un recorrido abierto (de un punto a otro) y no una vuelta cerrada. */
  readonly open: boolean;
  /** Dónde está la línea de salida y dónde la meta (en una vuelta cerrada, 0 y el largo de la pista). */
  readonly startS: number;
  readonly finishS: number;
  /** En un recorrido abierto, dónde termina cada tramo menos el último. */
  readonly marks: number[];
  /** Altura de la carretera en cada muestra. */
  readonly elev: Float32Array;
  /** Altura del suelo en cada muestra: igual a la de la carretera, menos en los túneles, donde la carretera va por debajo. */
  readonly ground: Float32Array;
  /** Curvatura en cada muestra (positiva = curva a la derecha). */
  readonly curvature: Float32Array;
  /** Lado interior del circuito: 1 = a la derecha del sentido de carrera, -1 = a la izquierda. */
  readonly inside: number;
  /** Flechas pintadas en la carretera: las verdes aceleran y las rojas frenan. */
  readonly pads: Pad[];
  /** Distancia del borde de la carretera a la barrera en cada muestra (se angosta en los túneles y los puentes). */
  readonly wall: Float32Array;
  readonly tunnels: Tunnel[] = [];
  readonly bridges: Bridge[] = [];
  /** Línea central del río (x, z seguidos), si la pista tiene uno. */
  readonly river: Float32Array | null = null;
  /** Distancia a la línea central en la última llamada a heightAt. */
  lastDist = 0;
  /** Altura de la carretera más cercana en la última llamada a heightAt. */
  lastRoad = 0;
  /** Resultado de la última llamada a heightAt. */
  lastHeight = 0;
  /** Índice de muestra encontrado en la última llamada a surfaceAt. */
  lastIdx = 0;
  /** En un recorrido abierto, cuánto se pasó de un extremo el punto de la última llamada a nearest (0 si no se pasó). */
  lastOver = 0;

  private readonly sx: Float32Array;
  private readonly sz: Float32Array;
  private readonly seed: number;
  /** Cuánto baja la carretera respecto al suelo en cada muestra (solo en los túneles y sus rampas). */
  private readonly sunk: Float32Array;
  /** Muestras hundidas, para buscar rápido si un punto cae dentro de un túnel o de su rampa. */
  private readonly sunkList: number[] = [];
  /** 1 en las muestras que van por un puente. */
  private readonly deck: Uint8Array;
  /** Largo de la curva densa hasta cada punto de control, para ubicar cosas por número de punto. */
  private readonly ctrlCum: number[];
  private readonly ctrlTotal: number;

  constructor(def: TrackDef) {
    this.def = def;
    this.halfWidth = def.width / 2;
    this.seed = hashText(def.id) & 0xffff;
    this.open = !!def.route;
    const closed = !this.open;

    // 1. Curva densa (Catmull-Rom) por los puntos de control.
    const pts = def.points;
    const n = pts.length;
    const SUB = 60;
    const ctrl = (i: number) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
    const dense: [number, number][] = [];
    const spans = closed ? n : n - 1;
    for (let i = 0; i < spans; i++) {
      const p0 = ctrl(i - 1);
      const p1 = ctrl(i);
      const p2 = ctrl(i + 1);
      const p3 = ctrl(i + 2);
      for (let j = 0; j < SUB; j++) {
        const t = j / SUB;
        dense.push([catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t)]);
      }
    }
    if (!closed) dense.push([pts[n - 1][0], pts[n - 1][1]]);

    // 2. Longitud total (y hasta cada punto de la curva densa: sirve para ubicar cosas por punto de control).
    const cum = [0];
    const dsegs = closed ? dense.length : dense.length - 1;
    for (let i = 1; i <= dsegs; i++) {
      const a = dense[i - 1];
      const b = dense[i % dense.length];
      cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    const total = cum[dsegs];
    this.ctrlCum = [];
    for (let i = 0; i <= spans; i++) this.ctrlCum.push(cum[Math.min(dsegs, i * SUB)]);
    this.ctrlTotal = total;

    // 3. Re-muestreo uniforme por distancia.
    let pts2 = resample(dense, Math.max(60, Math.round(total / SPACING)), closed);

    // 4. Se abren las curvas demasiado cerradas: si el radio es menor que el ancho de la pista
    //    más la barrera, la carretera se doblaría sobre sí misma.
    for (let pass = 0; pass < 600; pass++) {
      const n2 = pts2.length;
      const at = (i: number) => (closed ? pts2[((i % n2) + n2) % n2] : pts2[Math.max(0, Math.min(n2 - 1, i))]);
      const tight = new Uint8Array(n2);
      let any = false;
      for (let i = 0; i < n2; i++) {
        const a = at(i - 2);
        const b = pts2[i];
        const c = at(i + 2);
        const turn = Math.abs(wrapPi(Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1])));
        const chord = Math.hypot(c[0] - a[0], c[1] - a[1]) / 2;
        if (turn > 1e-4 && chord / turn < MIN_RADIUS) {
          any = true;
          for (let k = -9; k <= 9; k++) {
            if (closed) tight[(i + k + n2) % n2] = 1;
            else if (i + k > 0 && i + k < n2 - 1) tight[i + k] = 1;
          }
        }
      }
      if (!any) break;
      const next = pts2.map((p) => [p[0], p[1]] as [number, number]);
      for (let i = 0; i < n2; i++) {
        if (!tight[i]) continue;
        const a = at(i - 1);
        const c = at(i + 1);
        next[i] = [(a[0] + 2 * pts2[i][0] + c[0]) / 4, (a[1] + 2 * pts2[i][1] + c[1]) / 4];
      }
      pts2 = next;
    }
    const count = Math.max(60, Math.round(polyLength(pts2, closed) / SPACING));
    pts2 = resample(pts2, count, closed);
    const finalTotal = polyLength(pts2, closed);
    const N = pts2.length;
    this.length = finalTotal;
    this.ds = finalTotal / count;
    const res = pts2.map((p) => ({ x: p[0], z: p[1] }));
    const idx = (i: number) => (closed ? ((i % N) + N) % N : Math.max(0, Math.min(N - 1, i)));

    this.samples = res.map((p, k) => {
      const prev = res[idx(k - 1)];
      const next = res[idx(k + 1)];
      let tx = next.x - prev.x;
      let tz = next.z - prev.z;
      const l = Math.hypot(tx, tz) || 1;
      tx /= l;
      tz /= l;
      return { x: p.x, z: p.z, tx, tz, nx: tz, nz: -tx };
    });

    this.startS = this.open ? OPEN_START : 0;
    this.finishS = this.open ? this.length - OPEN_RUNOUT : this.length;
    this.marks = (def.route?.marks ?? []).map((u) => this.ctrlS(u));

    this.sx = new Float32Array(N);
    this.sz = new Float32Array(N);
    this.elev = new Float32Array(N);
    this.curvature = new Float32Array(N);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let area = 0;
    // Perfil de alturas por punto de control (para subidas y bajadas largas, como la de una loma).
    const profile = def.profile ?? [];
    let j = 0;
    for (let k = 0; k < N; k++) {
      const p = this.samples[k];
      const q = this.samples[(k + 1) % N];
      this.sx[k] = p.x;
      this.sz[k] = p.z;
      area += p.x * q.z - q.x * p.z;
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);

      let e = def.terrain.base;
      for (const [cycles, amp, phase] of def.terrain.waves) e += amp * Math.sin((2 * Math.PI * cycles * k) / count + phase);
      if (profile.length > 0) {
        // A qué punto de control corresponde esta muestra (con decimales).
        const at = ((k * this.ds) / this.length) * total;
        while (j < dsegs - 1 && cum[j + 1] < at) j++;
        const u = (j + (cum[j + 1] > cum[j] ? (at - cum[j]) / (cum[j + 1] - cum[j]) : 0)) / SUB;
        let h = profile[profile.length - 1][1];
        if (u <= profile[0][0]) h = profile[0][1];
        else {
          for (let q2 = 1; q2 < profile.length; q2++) {
            if (u > profile[q2][0]) continue;
            const [u0, h0] = profile[q2 - 1];
            const [u1, h1] = profile[q2];
            h = h0 + (h1 - h0) * smooth((u - u0) / (u1 - u0));
            break;
          }
        }
        e += h;
      }
      this.elev[k] = e;

      const a = this.samples[idx(k - 2)];
      const b = this.samples[idx(k + 2)];
      this.curvature[k] = wrapPi(Math.atan2(b.tx, b.tz) - Math.atan2(a.tx, a.tz)) / (4 * this.ds);
    }
    this.bounds = { minX, maxX, minZ, maxZ };
    this.inside = area > 0 ? -1 : 1;

    this.ground = new Float32Array(this.elev);
    this.wall = new Float32Array(N).fill(BARRIER_AT);
    this.sunk = new Float32Array(N);
    this.deck = new Uint8Array(N);
    /** Angosta la zona de escape entre dos muestras, y antes y después poco a poco. */
    const narrow = (from: number, to: number, margin: number) => {
      for (let k = 0; k < N; k++) {
        const d = k < from ? (from - k) * this.ds : k > to ? (k - to) * this.ds : 0;
        const w = NARROW_WALL + (BARRIER_AT - NARROW_WALL) * smooth((d - margin) / WALL_TAPER);
        if (w < this.wall[k]) this.wall[k] = w;
      }
    };
    for (const tn of def.tunnels ?? []) {
      const from = this.indexAt(this.ctrlS(tn.from));
      const to = this.indexAt(this.ctrlS(tn.to));
      let zoneFrom = from;
      let zoneTo = to;
      for (let k = 0; k < N; k++) {
        const d = k < from ? (from - k) * this.ds : k > to ? (k - to) * this.ds : 0;
        const drop = tn.depth * plateau(d, 0, TUNNEL_RAMP);
        if (drop <= 0) continue;
        this.elev[k] -= drop;
        this.sunk[k] = Math.max(this.sunk[k], drop);
        if (drop > 0.4) {
          zoneFrom = Math.min(zoneFrom, k);
          zoneTo = Math.max(zoneTo, k);
        }
      }
      narrow(from, to, TUNNEL_RAMP);
      this.tunnels.push({ name: tn.name, from, to, zoneFrom, zoneTo, depth: tn.depth });
    }
    for (let k = 0; k < N; k++) if (this.sunk[k] > 0.4) this.sunkList.push(k);
    for (const [a, b] of def.narrows ?? []) narrow(this.indexAt(this.ctrlS(a)), this.indexAt(this.ctrlS(b)), 0);
    for (const br of def.bridges ?? []) {
      const from = this.indexAt(this.ctrlS(br.from));
      const to = this.indexAt(this.ctrlS(br.to));
      for (let k = from; k <= to; k++) this.deck[k] = 1;
      narrow(from, to, 0);
      this.bridges.push({ name: br.name, from, to });
    }
    if (def.river) {
      // El río es una curva suave por sus puntos.
      const rp = def.river.points;
      const out: number[] = [];
      const at = (i: number) => rp[Math.max(0, Math.min(rp.length - 1, i))];
      for (let i = 0; i < rp.length - 1; i++) {
        for (let q2 = 0; q2 < 8; q2++) {
          const t = q2 / 8;
          out.push(catmull(at(i - 1)[0], at(i)[0], at(i + 1)[0], at(i + 2)[0], t), catmull(at(i - 1)[1], at(i)[1], at(i + 1)[1], at(i + 2)[1], t));
        }
      }
      out.push(rp[rp.length - 1][0], rp[rp.length - 1][1]);
      this.river = new Float32Array(out);
    }
    this.pads = padPositions(this);
  }

  // ------------------------------------------------------------ recorrido

  /** Distancia desde el principio de la pista hasta el punto de control número `u` (puede llevar decimales). */
  ctrlS(u: number): number {
    const c = this.ctrlCum;
    const i = Math.max(0, Math.min(c.length - 2, Math.floor(u)));
    const f = Math.max(0, Math.min(1, u - i));
    return ((c[i] + (c[i + 1] - c[i]) * f) / this.ctrlTotal) * this.length;
  }

  /** Índice de muestra válido: en una vuelta cerrada da la vuelta; en un recorrido abierto se queda en el extremo. */
  idx(i: number): number {
    const N = this.samples.length;
    return this.open ? Math.max(0, Math.min(N - 1, i)) : ((i % N) + N) % N;
  }

  /** Índice de la muestra que corresponde a la distancia `s`. */
  indexAt(s: number): number {
    return this.idx(Math.round(this.wrap(s) / this.ds));
  }

  wrap(s: number): number {
    const L = this.length;
    if (this.open) return Math.max(0, Math.min(L, s));
    return ((s % L) + L) % L;
  }

  /** Cuánto falta para llegar de `from` a `to` siguiendo la pista (negativo si `to` quedó atrás). */
  gap(from: number, to: number): number {
    if (this.open) return to - from;
    const L = this.length;
    const d = (((to - from) % L) + L) % L;
    return d > L / 2 ? d - L : d;
  }

  /** Distancia `s` de un punto dado como parte de la carrera (0 = salida, 1 = meta). */
  frac(f: number): number {
    return this.startS + f * (this.finishS - this.startS);
  }

  /** En un recorrido abierto, en qué tramo cae la distancia `s` (1 = el primero). */
  sectionAt(s: number): number {
    let n = 1;
    for (const m of this.marks) if (s >= m) n++;
    return n;
  }

  /** Avance total de un corredor, para ordenar posiciones. */
  progress(lap: number, s: number): number {
    return this.open ? s : lap * this.length + s;
  }

  /**
   * Dice si dos muestras de la pista están al mismo nivel. Donde una calle pasa por encima de un túnel,
   * lo que va por arriba no toca a lo que va por abajo aunque estén en el mismo punto del mapa.
   */
  sameLevel(a: number, b: number): boolean {
    return this.tunnels.length === 0 || Math.abs(this.elev[a] - this.elev[b]) < LEVEL_GAP;
  }

  /** true si la muestra va por dentro de un túnel (bajo techo). */
  roofed(i: number): boolean {
    for (const tn of this.tunnels) if (i >= tn.from && i <= tn.to) return true;
    return false;
  }

  /** Mitad del ancho de un túnel por dentro (hasta la pared), y contando la pared. */
  get tunnelInner(): number {
    return this.halfWidth + NARROW_WALL + 0.5;
  }

  get tunnelOuter(): number {
    return this.tunnelInner + TUNNEL_WALL;
  }

  /**
   * Si el punto cae dentro de un túnel o del foso de su rampa (contando los muros), devuelve la muestra
   * hundida más cercana; si no, -1. Ahí no hay terreno: lo que se ve es obra (muros, techo).
   */
  sunkAt(x: number, z: number, margin = 0): number {
    const lim = this.tunnelOuter + margin;
    let best = -1;
    let bestD = lim * lim;
    const { sx, sz } = this;
    for (const k of this.sunkList) {
      const dx = x - sx[k];
      const dz = z - sz[k];
      const d = dx * dx + dz * dz;
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    }
    return best;
  }

  /** Rectángulo que encierra los túneles y sus rampas (ahí el terreno se dibuja con más detalle), o null. */
  sunkArea(margin: number): { x0: number; x1: number; z0: number; z1: number } | null {
    if (this.sunkList.length === 0) return null;
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const k of this.sunkList) {
      x0 = Math.min(x0, this.sx[k]);
      x1 = Math.max(x1, this.sx[k]);
      z0 = Math.min(z0, this.sz[k]);
      z1 = Math.max(z1, this.sz[k]);
    }
    return { x0: x0 - margin, x1: x1 + margin, z0: z0 - margin, z1: z1 + margin };
  }

  /** Distancia a la línea central del río (infinito si la pista no tiene río). */
  riverDistance(x: number, z: number): number {
    const r = this.river;
    if (!r) return Infinity;
    let best = Infinity;
    for (let i = 0; i + 3 < r.length; i += 2) {
      const ax = r[i];
      const az = r[i + 1];
      const bx = r[i + 2] - ax;
      const bz = r[i + 3] - az;
      const l2 = bx * bx + bz * bz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / l2));
      const dx = x - ax - bx * t;
      const dz = z - az - bz * t;
      const d = dx * dx + dz * dz;
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }

  // ------------------------------------------------------------ posición

  /** Punto más cercano de la línea central. `hint` acelera la búsqueda si se conoce el índice anterior. */
  nearest(x: number, z: number, hint = -1): Nearest {
    const N = this.samples.length;
    const open = this.open;
    let best = -1;
    let bestD = Infinity;
    const scan = (from: number, to: number) => {
      for (let i = from; i <= to; i++) {
        if (open && (i < 0 || i >= N)) continue;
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
    const raw = best * this.ds + along;
    this.lastOver = open ? (raw < 0 ? raw : raw > this.length ? raw - this.length : 0) : 0;
    return { idx: best, s: this.wrap(raw), lat };
  }

  /** Punto de la línea central a la distancia `s` (acepta valores fuera de 0..length). */
  pointAt(s: number): TrackSample {
    const N = this.samples.length;
    const w = this.wrap(s);
    const f = w / this.ds;
    const i = this.open ? Math.min(Math.floor(f), N - 2) : Math.floor(f) % N;
    const t = f - Math.floor(f) + (this.open ? Math.floor(f) - i : 0);
    const a = this.samples[i];
    const b = this.samples[(i + 1) % N];
    let tx = a.tx + (b.tx - a.tx) * t;
    let tz = a.tz + (b.tz - a.tz) * t;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tx, tz, nx: tz, nz: -tx };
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

  // ------------------------------------------------------------ alturas

  /**
   * Altura del suelo en cualquier punto: cerca de la carretera sigue sus subidas y bajadas,
   * y lejos de ella se le suman lomas, montañas y, si hay, el fondo del mar o el cauce del río.
   * Sobre un túnel el suelo no baja con la carretera: sigue a nivel de la calle.
   */
  heightAt(x: number, z: number): number {
    const { sx, sz, ground, deck } = this;
    const n = sx.length;
    // En un recorrido largo, lejos de la carretera basta una de cada 4 muestras: a esa distancia
    // las vecinas pesan casi lo mismo, y la pista carga mucho más rápido.
    let step = 1;
    if (n > 700) {
      step = 4;
      for (let i = 0; i < n; i += 8) {
        const dx = x - sx[i];
        const dz = z - sz[i];
        if (dx * dx + dz * dz < 6400) {
          step = 1;
          break;
        }
      }
    }
    let sw = 0;
    let se = 0;
    let dmin = Infinity;
    let dland = Infinity;
    let best = 0;
    for (let i = 0; i < n; i += step) {
      const dx = x - sx[i];
      const dz = z - sz[i];
      const d2 = dx * dx + dz * dz;
      if (d2 < dmin) {
        dmin = d2;
        best = i;
      }
      if (d2 < dland && !deck[i]) dland = d2;
      const w = 1 / (d2 * d2 + 4);
      sw += w;
      se += w * ground[i];
    }
    if (step > 1) {
      // La distancia a la pista sí se mide exacta, con las vecinas de la muestra más cercana.
      for (let i = Math.max(0, best - step); i <= Math.min(n - 1, best + step); i++) {
        const dx = x - sx[i];
        const dz = z - sz[i];
        const d2 = dx * dx + dz * dz;
        if (d2 < dmin) dmin = d2;
      }
    }
    const e = se / sw;
    const d = Math.sqrt(dmin);
    this.lastDist = d;
    this.lastRoad = e;
    const b = smooth((d - this.halfWidth - BLEND_FROM) / (BLEND_TO - BLEND_FROM));
    let h = b > 0 ? e + b * this.relief(x, z, d) : e;
    const river = this.def.river;
    if (river) {
      // El cauce: se hunde hasta el fondo, con orillas inclinadas. Junto a la carretera no (solo pasa bajo los puentes).
      const r = this.riverDistance(x, z);
      const reach = river.half + RIVER_BANK;
      if (r < reach) {
        const guard = smooth((Math.sqrt(dland) - this.halfWidth - 6) / 8);
        const bed = this.def.terrain.base + river.level - river.depth;
        const cut = smooth((reach - r) / RIVER_BANK) * guard;
        if (bed < h) h += (bed - h) * cut;
      }
    }
    this.lastHeight = h;
    return h;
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
      // Ni dentro de un túnel ni sobre un puente: ahí no hay dónde poner nada.
      if (this.sunk[i] > 0.4 || this.deck[i]) continue;
      if (picked.some((j) => Math.min(Math.abs(i - j), N - Math.abs(i - j)) < minGap)) continue;
      picked.push(i);
    }
    return picked.map((idx) => ({ idx, side: this.curvature[idx] > 0 ? -1 : 1 }));
  }

  /** Altura de la carretera a la distancia `s` de la salida. Es plana de lado a lado. */
  elevAt(s: number): number {
    const N = this.elev.length;
    const f = this.wrap(s) / this.ds;
    const i = this.open ? Math.min(Math.floor(f), N - 2) : Math.floor(f) % N;
    const t = Math.min(1, f - i);
    return this.elev[i] + (this.elev[(i + 1) % N] - this.elev[i]) * t;
  }

  /** Altura del terreno dibujado (y de lo que se apoya en él) fuera de la carretera. */
  groundAt(x: number, z: number): number {
    const y = this.heightAt(x, z);
    // Dentro de un túnel o del foso de su rampa no hay terreno: se hunde bajo la carretera
    // (lo que se ve ahí son los muros y el techo).
    if (this.sunkList.length > 0) {
      const k = this.sunkAt(x, z, -0.3);
      if (k >= 0) return this.elev[k] - 1.4;
    }
    return y - (this.lastDist <= this.halfWidth + BARRIER_AT + 0.5 ? CORRIDOR_DROP : GROUND_DROP);
  }

  /**
   * Altura de la superficie por la que se mueven las cosas: la carretera entre las barreras
   * y el terreno más allá. `hint` es el índice de muestra de la llamada anterior, si se conoce.
   * Donde una calle pasa sobre un túnel hay que darlo siempre: es lo que dice si se va por arriba o por abajo.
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
    // En las zonas planas no hay relieve; alrededor vuelve poco a poco.
    for (const f of t.flat ?? []) r *= smooth((Math.hypot(x - f.x, z - f.z) - f.r) / 60);
    return r;
  }
}

/** Posiciones de las monedas de la pista: grupos de tres en fila. Igual en el anfitrión y en los celulares. */
export function coinPositions(track: Track): { x: number; z: number; idx: number }[] {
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
  const out: { x: number; z: number; idx: number }[] = [];
  for (const [frac, lane] of groups) {
    for (let j = 0; j < 3; j++) {
      const s = track.frac(frac) + j * 3.6;
      const p = track.pointAt(s);
      out.push({ x: p.x + p.nx * lane, z: p.z + p.nz * lane, idx: track.indexAt(s) });
    }
  }
  return out;
}

export interface BoxSpot {
  x: number;
  z: number;
  /** Muestra de la pista en la que está (para saber a qué nivel queda en un cruce). */
  idx: number;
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
    const p = track.pointAt(track.frac(frac));
    const idx = track.indexAt(track.frac(frac));
    for (const lane of [-5.4, -1.8, 1.8, 5.4]) out.push({ x: p.x + p.nx * lane, z: p.z + p.nz * lane, idx, double: false });
  }
  for (const [frac, lane] of DOUBLE_BOXES) {
    const p = track.pointAt(track.frac(frac));
    out.push({ x: p.x + p.nx * lane, z: p.z + p.nz * lane, idx: track.indexAt(track.frac(frac)), double: true });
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
  const span = Math.ceil(PAD.length / track.ds);
  // Cada grupo se corre un poco hasta el tramo más recto que tenga cerca: en plena curva, un impulso saca de la pista.
  const snapped = new Map<number, number>();
  const snap = (frac: number): number => {
    const known = snapped.get(frac);
    if (known !== undefined) return known;
    const center = Math.round(track.frac(frac) / track.ds);
    const reach = Math.round((track.length * 0.02) / track.ds);
    let best = center;
    let bestBend = Infinity;
    for (let d = -reach; d <= reach; d++) {
      let bend = 0;
      for (let j = 0; j <= span; j++) bend = Math.max(bend, Math.abs(track.curvature[track.idx(center + d + j)]));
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
    const into = track.gap(pad.s, s);
    if (into >= 0 && into <= PAD.length) return pad;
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
    const ahead = track.gap(s, pad.s);
    if (ahead > 28 || ahead < -PAD.length) continue;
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

// ------------------------------------------------------------ obras en la vía

/** Una valla de obra atravesada en la carretera. */
export interface Works {
  x: number;
  z: number;
  /** Muestra de la pista en la que está. */
  idx: number;
  s: number;
  lat: number;
}

export const WORKS = {
  /** Medio ancho de una valla, y a qué distancia de su centro se cuenta el choque. */
  half: 2.1,
  radius: 2.3,
};

/** Posiciones de las vallas de obra. Igual en el anfitrión y en los celulares. */
export function worksPositions(track: Track): Works[] {
  // Cada fila se corre un poco hasta el tramo más recto que tenga cerca: en plena curva no se alcanza a esquivar.
  const snapped = new Map<number, number>();
  const snap = (frac: number): number => {
    const known = snapped.get(frac);
    if (known !== undefined) return known;
    const center = Math.round(track.frac(frac) / track.ds);
    const reach = Math.round(16 / track.ds);
    const span = Math.round(14 / track.ds);
    let best = center;
    let bestBend = Infinity;
    for (let d = -reach; d <= reach; d++) {
      let bend = 0;
      for (let j = -span; j <= 2; j++) bend = Math.max(bend, Math.abs(track.curvature[track.idx(center + d + j)]));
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
  return (track.def.works ?? []).map(([frac, lat]) => {
    const s = snap(frac);
    const p = track.pointAt(s);
    return { x: p.x + p.nx * lat, z: p.z + p.nz * lat, idx: track.indexAt(s), s, lat };
  });
}

/**
 * Para los bots: si en el carril que llevan hay una valla de obra adelante, devuelve por dónde pasar.
 * Prefiere el carril libre más cercano; si las vallas no dejan ninguno bien libre (una fila con huecos
 * angostos), apunta al centro del hueco más amplio que tenga cerca.
 * `skip` trae los índices de las vallas que ya están tumbadas.
 */
export function worksLane(track: Track, works: readonly Works[], s: number, lane: number, skip?: ReadonlySet<number>): number {
  const row: number[] = [];
  works.forEach((w, i) => {
    if (skip?.has(i)) return;
    const ahead = track.gap(s, w.s);
    if (ahead > -4 && ahead < 44) row.push(w.lat);
  });
  if (row.length === 0) return lane;
  /** Distancia a la que se pasa tranquilo de una valla. */
  const need = WORKS.half + 2.6;
  const room = (l: number) => row.reduce((m, lat) => Math.min(m, Math.abs(l - lat)), Infinity);
  if (room(lane) >= need) return lane;
  const limit = track.halfWidth - 1.6;
  let best = lane;
  let bestScore = -Infinity;
  for (let l = -limit; l <= limit + 0.01; l += 0.25) {
    // Lo primero es no tocar la valla; entre opciones igual de seguras, la que quede más cerca.
    const score = Math.min(need, room(l)) * 10 - Math.abs(l - lane);
    if (score > bestScore) {
      bestScore = score;
      best = l;
    }
  }
  return best;
}
