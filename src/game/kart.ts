import { COIN_SPEED, ZAP_SPEED } from '../config/items';
import type { KartStats } from '../config/vehicles';
import { PAD, padAt, type Track } from './track';

export interface KartState {
  x: number;
  z: number;
  /** Rumbo en radianes: 0 mira hacia +z, positivo gira a la derecha. */
  h: number;
  speed: number;
  idx: number;
  s: number;
  lat: number;
  /** Vuelta actual: 0 en la parrilla, 1 al cruzar la salida por primera vez. */
  lap: number;
  halfway: boolean;
  finished: boolean;
  /** Segundos que le quedan girando después de un golpe. */
  spinT: number;
  /** Segundos de turbo restantes. */
  boostT: number;
  /** Derrape: -1 a la izquierda, 1 a la derecha, 0 sin derrapar. */
  drift: number;
  /** Segundos que lleva derrapando. */
  driftT: number;
  /** Ángulo con el que el kart se desliza de lado (suavizado). */
  slip: number;
  /** Qué tanto del giro del derrape ya entró (0 a 1): el derrape arranca suave. */
  driftBlend: number;
  /** Monedas que lleva: cada una sube un poco la velocidad máxima. */
  coins: number;
  /** Segundos que le quedan andando lento por el rayo. */
  slowT: number;
  /** Protegido por el chontaduro: al chocar sigue derecho, y ni el pasto ni las flechas rojas lo frenan. */
  invincible: boolean;
  /** Flechas de la carretera que está pisando: 1 verdes (impulso), -1 rojas (freno), 0 ninguna. */
  pad: number;
}

export interface KartInput {
  /** -1 (frenar/reversa) a 1 (acelerar). */
  throttle: number;
  /** -1 (izquierda) a 1 (derecha). */
  steer: number;
  /** Botón de derrape presionado. */
  drift?: boolean;
}

/** Posición de otro kart, para las colisiones. */
export interface Obstacle {
  x: number;
  z: number;
  /** Muestra de la pista en la que va: en un cruce, el que va por el puente no choca con el del túnel. */
  idx?: number;
}

export const KART = {
  maxSpeed: 30,
  accel: 22,
  brake: 40,
  reverseMax: 9,
  coast: 7,
  turn: 2.1,
  boostSpeed: 46,
  offroadFactor: 0.5,
  /** Qué tan cerca de la barrera puede llegar el centro del kart. */
  wallGap: 1.1,
  spinTime: 1.3,
  /** Radio del kart para los choques entre vehículos. */
  radius: 1.25,
  /** Velocidad mínima para empezar a derrapar. */
  driftMinSpeed: 13,
  /**
   * Giro durante el derrape, relativo al giro normal:
   * con contravolante (mínimo), sin tocar la dirección queda en el medio, y girando hacia la curva (máximo).
   */
  driftTurnMin: 0.3,
  driftTurnMax: 1.22,
  /** Segundos que tarda el derrape en llegar a su giro completo. */
  driftEase: 0.35,
  /** Cuánto se desliza de lado el kart al derrapar (radianes). */
  driftSlip: 0.17,
  /** Segundos derrapando para cargar el miniturbo azul y el naranja, y cuánto dura cada uno. */
  driftCharge1: 1.0,
  driftCharge2: 2.2,
  driftBoost1: 0.55,
  driftBoost2: 1.0,
};

export function wrapAngle(a: number): number {
  return a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/** Nivel del miniturbo cargado: 0 nada, 1 azul, 2 naranja. */
export function driftLevel(driftT: number): number {
  return driftT >= KART.driftCharge2 ? 2 : driftT >= KART.driftCharge1 ? 1 : 0;
}

export function emptyKart(): KartState {
  return {
    x: 0, z: 0, h: 0, speed: 0, idx: 0, s: 0, lat: 0, lap: 0,
    halfway: true, finished: false, spinT: 0, boostT: 0, drift: 0, driftT: 0, slip: 0, driftBlend: 0,
    coins: 0, slowT: 0, invincible: false, pad: 0,
  };
}

export function createKart(track: Track, s: number, lat: number): KartState {
  const p = track.pointAt(s);
  const x = p.x + p.nx * lat;
  const z = p.z + p.nz * lat;
  const near = track.nearest(x, z, track.indexAt(s));
  return { ...emptyKart(), x, z, h: Math.atan2(p.tx, p.tz), idx: near.idx, s: near.s, lat: near.lat };
}

/** Progreso total en la carrera; sirve para ordenar posiciones. */
export function progressOf(k: Pick<KartState, 'lap' | 's'>, track: Track): number {
  return track.progress(k.lap, k.s);
}

function updateProgress(k: KartState, track: Track, laps: number): void {
  const prevS = k.s;
  const near = track.nearest(k.x, k.z, k.idx);
  k.idx = near.idx;
  k.s = near.s;
  k.lat = near.lat;
  if (track.open) {
    // Recorrido abierto: no se dan vueltas. Cada tramo cuenta como una, y la meta está al final.
    const over = track.lastOver;
    if (over !== 0) {
      // Los extremos del recorrido están cerrados: no se puede seguir de largo.
      const p = track.samples[k.idx];
      k.x -= p.tx * over;
      k.z -= p.tz * over;
      if (k.speed * over > 0) k.speed = 0;
    }
    k.lap = k.s >= track.finishS ? laps + 1 : k.s < track.startS ? 0 : Math.min(laps, track.sectionAt(k.s));
    if (!k.finished && k.lap > laps) k.finished = true;
    return;
  }
  const L = track.length;
  if (prevS > 0.7 * L && k.s < 0.3 * L) {
    // Cruzó la línea hacia adelante.
    if (k.halfway) {
      k.lap++;
      k.halfway = false;
    }
  } else if (prevS < 0.3 * L && k.s > 0.7 * L) {
    // Cruzó la línea en reversa.
    k.lap--;
    k.halfway = true;
  }
  if (k.s > 0.35 * L && k.s < 0.65 * L) k.halfway = true;
  if (!k.finished && k.lap > laps) k.finished = true;
}

/**
 * Choques entre vehículos: dos karts no pueden ocupar el mismo espacio.
 * Cada kart se aparta la mitad de lo que se pisa con el otro (el otro hace lo mismo desde su lado),
 * y si va de frente contra él, pierde velocidad.
 */
function collide(k: KartState, others: readonly Obstacle[], dt: number, track: Track): void {
  const min = KART.radius * 2;
  const fx = Math.sin(k.h);
  const fz = Math.cos(k.h);
  for (const o of others) {
    if (o.idx !== undefined && !track.sameLevel(k.idx, o.idx)) continue;
    const dx = k.x - o.x;
    const dz = k.z - o.z;
    const d2 = dx * dx + dz * dz;
    if (d2 >= min * min || d2 < 1e-6) continue;
    const d = Math.sqrt(d2);
    const nx = dx / d;
    const nz = dz / d;
    const push = (min - d) * 0.5;
    k.x += nx * push;
    k.z += nz * push;
    const into = -(nx * fx + nz * fz);
    if (into > 0.25 && k.speed > 4) k.speed = Math.max(4, k.speed - 34 * into * dt);
  }
}

/**
 * Física arcade de un kart. La usan los celulares (kart propio) y el anfitrión (bots).
 * @param others posiciones de los demás karts, para que no se atraviesen
 */
export function stepKart(
  k: KartState,
  input: KartInput,
  stats: KartStats,
  dt: number,
  track: Track,
  laps: number,
  others?: readonly Obstacle[],
): void {
  let throttle = input.throttle;
  let steer = input.steer;

  if (k.spinT > 0) {
    k.spinT = Math.max(0, k.spinT - dt);
    throttle = 0;
    steer = 0;
    k.speed *= Math.max(0, 1 - 3 * dt);
  }

  // --- Derrape: se mantiene el botón mientras se gira. Al soltar, da un miniturbo si se cargó.
  if (k.drift !== 0) {
    if (k.spinT > 0 || k.speed < KART.driftMinSpeed * 0.7) {
      k.drift = 0;
      k.driftT = 0;
    } else if (!input.drift) {
      const level = driftLevel(k.driftT);
      if (level === 1) k.boostT = Math.max(k.boostT, KART.driftBoost1);
      if (level === 2) k.boostT = Math.max(k.boostT, KART.driftBoost2);
      k.drift = 0;
      k.driftT = 0;
    } else {
      k.driftT += dt;
    }
  } else if (input.drift && k.spinT <= 0 && Math.abs(steer) > 0.35 && k.speed > KART.driftMinSpeed) {
    k.drift = Math.sign(steer);
    k.driftT = 0;
  }
  k.driftBlend = clamp(k.driftBlend + (k.drift !== 0 ? dt : -dt * 2) / KART.driftEase, 0, 1);

  // Las monedas suben la velocidad máxima; el rayo la baja mientras dure.
  if (k.slowT > 0) k.slowT = Math.max(0, k.slowT - dt);
  const pace = stats.speed * (1 + k.coins * COIN_SPEED) * (k.slowT > 0 ? ZAP_SPEED : 1);
  // Fuera de la carretera se anda más lento... menos con el chontaduro, que pasa por el pasto como si nada.
  const off = Math.abs(k.lat) > track.halfWidth && !k.invincible;
  const max = KART.maxSpeed * pace * (off ? KART.offroadFactor : 1);

  if (k.boostT > 0) {
    // El turbo empuja igual dentro y fuera de la carretera.
    k.boostT = Math.max(0, k.boostT - dt);
    k.speed = Math.min(KART.boostSpeed * pace, k.speed + 70 * dt);
  } else if (throttle > 0) {
    if (k.speed < max) k.speed = Math.min(max, k.speed + KART.accel * stats.accel * throttle * dt);
    else k.speed = Math.max(max, k.speed - 30 * dt);
  } else if (throttle < 0) {
    if (k.speed > 0) k.speed = Math.max(0, k.speed - KART.brake * dt);
    else k.speed = Math.max(-KART.reverseMax, k.speed - KART.accel * 0.6 * dt);
  } else {
    const c = KART.coast * dt;
    k.speed = Math.abs(k.speed) <= c ? 0 : k.speed - Math.sign(k.speed) * c;
    if (k.speed > max) k.speed = Math.max(max, k.speed - 30 * dt);
  }

  const normalRate = steer * clamp(k.speed / 8, -1, 1);
  let rate = normalRate;
  if (k.drift !== 0) {
    // Derrapando siempre gira hacia el lado del derrape: más cerrado si se gira hacia la curva.
    // El giro entra poco a poco para que no sea un tirón.
    const into = (steer * k.drift + 1) / 2;
    const driftRate = k.drift * (KART.driftTurnMin + (KART.driftTurnMax - KART.driftTurnMin) * into);
    rate = normalRate + (driftRate - normalRate) * k.driftBlend;
  }
  k.h = wrapAngle(k.h + rate * KART.turn * stats.handling * dt);
  k.slip += (k.drift * KART.driftSlip - k.slip) * Math.min(1, dt * 5);

  // En un recorrido abierto, el que ya llegó frena solo antes de que se acabe la calle.
  if (track.open && k.finished) k.speed = Math.min(k.speed, Math.max(0, (track.length - 16 - k.s) * 0.7));

  // Al derrapar, el kart apunta más hacia la curva de lo que realmente avanza.
  const dir = k.h - k.slip;
  k.x += Math.sin(dir) * k.speed * dt;
  k.z += Math.cos(dir) * k.speed * dt;

  // Protegido, los demás no lo mueven: sigue derecho (y el anfitrión golpea al que se le atraviese).
  if (others && others.length > 0 && !k.invincible) collide(k, others, dt, track);

  updateProgress(k, track, laps);

  // Flechas de la carretera: las verdes dan un impulso; las rojas frenan (menos al que va protegido).
  const pad = k.spinT > 0 ? null : padAt(track, k.s, k.lat);
  k.pad = 0;
  if (pad?.kind === 'fast') {
    k.boostT = Math.max(k.boostT, PAD.boost);
    k.pad = 1;
  } else if (pad && !k.invincible) {
    k.boostT = 0;
    k.speed = Math.min(k.speed, KART.maxSpeed * PAD.slow);
    k.pad = -1;
  }

  // Barrera a los lados de la pista (en el puente y en el túnel queda pegada a la carretera).
  const lim = track.halfWidth + track.wall[k.idx] - KART.wallGap;
  if (Math.abs(k.lat) > lim) {
    const p = track.samples[k.idx];
    const sg = Math.sign(k.lat);
    const over = Math.abs(k.lat) - lim;
    k.x -= p.nx * sg * over;
    k.z -= p.nz * sg * over;
    k.lat = sg * lim;
    k.speed *= Math.max(0, 1 - 2.5 * dt);
  }
}

/** Piloto automático: lo usan los bots y tu kart cuando ya terminaste la carrera. */
export function aiInput(k: KartState, track: Track, lane: number): KartInput {
  const look = track.pointAt(k.s + 10 + Math.max(0, k.speed) * 0.35);
  const tx = look.x + look.nx * lane;
  const tz = look.z + look.nz * lane;
  const desired = Math.atan2(tx - k.x, tz - k.z);
  const diff = wrapAngle(desired - k.h);
  return { throttle: Math.abs(diff) > 0.9 ? 0.4 : 1, steer: clamp(diff * 2.2, -1, 1) };
}
