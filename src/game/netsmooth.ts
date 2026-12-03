/**
 * Movimiento fluido de lo que llega por la red (los demás karts y las llantas).
 *
 * Las posiciones llegan unas 20 veces por segundo, pero no parejas: a veces se atrasan y luego
 * llegan varias juntas. Si el kart solo "persiguiera" la última posición recibida, se vería
 * a tirones: frena cuando no llega nada y salta cuando llega todo junto.
 *
 * En cambio, cada posición viene marcada con la hora del anfitrión y con la velocidad del kart.
 * Entre una y otra, el kart sigue avanzando solo, a su velocidad. Cuando llega una posición nueva,
 * la diferencia con lo que se venía dibujando se corrige poco a poco, sin salto.
 */

import { clamp, wrapAngle } from './kart';

/** Cuánto tiempo sigue avanzando solo si no llega nada (ms). Después se queda quieto. */
const AHEAD_MAX = 400;
/** En cuánto tiempo se disuelve una corrección (s). */
const BLEND = 0.15;
/** Si la corrección es más grande que esto, no se suaviza: se salta de una vez. */
const SNAP_DIST = 14;
/** Giro máximo que se acepta al calcular qué tan rápido está girando (rad/s). */
const TURN_MAX = 3.5;

/**
 * La hora del otro equipo, vista desde este. Los relojes de dos equipos no coinciden,
 * así que se calcula la diferencia con el mensaje que menos tardó en llegar.
 */
export class RemoteClock {
  private offset = Infinity;

  /** Registra la llegada de un mensaje marcado con la hora `ts` del otro equipo. */
  mark(ts: number, localNow: number): void {
    // Baja de una vez con un mensaje más rápido; sube muy despacio, por si el retraso de la red cambia.
    this.offset = Math.min(this.offset + 0.25, localNow - ts);
  }

  get ready(): boolean {
    return Number.isFinite(this.offset);
  }

  /** La hora del otro equipo en este momento. */
  now(localNow: number): number {
    return localNow - this.offset;
  }
}

/** Posición y rumbo suavizados de algo que se mueve y cuyas posiciones llegan por la red. */
export class Glide {
  /** Lo que se dibuja. */
  x = 0;
  z = 0;
  h = 0;

  // Última muestra recibida: posición, rumbo, velocidad, giro y su hora (del anfitrión).
  private sx = 0;
  private sz = 0;
  private sh = 0;
  private vx = 0;
  private vz = 0;
  private w = 0;
  private st = -1;
  // Corrección pendiente: lo que se dibuja menos lo que dice la muestra. Se va disolviendo.
  private ex = 0;
  private ez = 0;
  private eh = 0;
  /** Hora (del anfitrión) con la que se dibujó por última vez. */
  private drawnAt = -1;

  constructor(x = 0, z = 0, h = 0) {
    this.reset(x, z, h);
  }

  /** Lo pone en un sitio de una vez, sin suavizar. */
  reset(x: number, z: number, h = 0): void {
    this.x = this.sx = x;
    this.z = this.sz = z;
    this.h = this.sh = h;
    this.vx = this.vz = this.w = 0;
    this.ex = this.ez = this.eh = 0;
    this.st = -1;
    this.drawnAt = -1;
  }

  /**
   * Muestra nueva de un kart: posición, rumbo y velocidad a la hora `ts` del anfitrión.
   * @param speed velocidad en la dirección del rumbo
   */
  set(x: number, z: number, h: number, speed: number, ts: number): void {
    if (ts <= this.st) return;
    let w = 0;
    if (this.st >= 0 && ts - this.st < 400) w = clamp((wrapAngle(h - this.sh) * 1000) / (ts - this.st), -TURN_MAX, TURN_MAX);
    this.accept(x, z, h, Math.sin(h) * speed, Math.cos(h) * speed, w, ts);
  }

  /** Muestra nueva de algo sin rumbo ni velocidad (una llanta): la velocidad sale de la muestra anterior. */
  track(x: number, z: number, ts: number): void {
    if (ts <= this.st) return;
    let vx = 0;
    let vz = 0;
    if (this.st >= 0 && ts - this.st < 400) {
      vx = ((x - this.sx) * 1000) / (ts - this.st);
      vz = ((z - this.sz) * 1000) / (ts - this.st);
    }
    this.accept(x, z, 0, vx, vz, 0, ts);
  }

  private accept(x: number, z: number, h: number, vx: number, vz: number, w: number, ts: number): void {
    this.sx = x;
    this.sz = z;
    this.sh = h;
    this.vx = vx;
    this.vz = vz;
    this.w = w;
    this.st = ts;
    if (this.drawnAt < 0) {
      // Todavía no se ha dibujado con hora del anfitrión: la corrección es contra donde está parado.
      this.ex = this.x - x;
      this.ez = this.z - z;
      this.eh = wrapAngle(this.h - h);
    } else {
      // Dónde lo habría puesto esta muestra en el momento del último dibujo: la diferencia
      // con lo que se dibujó es lo que hay que corregir, poco a poco.
      const age = this.age(this.drawnAt);
      this.ex = this.x - (x + vx * age);
      this.ez = this.z - (z + vz * age);
      this.eh = wrapAngle(this.h - (h + w * age));
    }
    // Un cambio muy grande (un reinicio, por ejemplo) no se suaviza: se salta de una vez.
    if (Math.hypot(this.ex, this.ez) > SNAP_DIST) this.ex = this.ez = this.eh = 0;
  }

  /** Segundos que la muestra lleva de vieja a la hora `hostNow`, con tope. */
  private age(hostNow: number): number {
    return clamp(hostNow - this.st, 0, AHEAD_MAX) / 1000;
  }

  /**
   * Calcula dónde dibujarlo ahora.
   * @param hostNow hora del anfitrión en este momento (ms)
   * @param dt segundos desde el cuadro anterior
   */
  step(hostNow: number, dt: number): void {
    if (this.st < 0 || !Number.isFinite(hostNow)) return;
    const age = this.age(hostNow);
    const keep = Math.exp(-dt / BLEND);
    this.ex *= keep;
    this.ez *= keep;
    this.eh *= keep;
    this.x = this.sx + this.vx * age + this.ex;
    this.z = this.sz + this.vz * age + this.ez;
    this.h = wrapAngle(this.sh + this.w * age + this.eh);
    this.drawnAt = hostNow;
  }
}
