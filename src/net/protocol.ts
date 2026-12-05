import type { ItemType } from '../config/items';

export interface PlayerInfo {
  id: string;
  name: string;
  /** Piloto elegido. */
  charId: string;
  /** Vehículo elegido. */
  kartId: string;
  isBot: boolean;
}

export interface GridSlot extends PlayerInfo {
  s: number;
  lat: number;
}

export interface ResultRow extends PlayerInfo {
  /** Tiempo en ms, o null si no terminó. */
  time: number | null;
}

/** Un poder guardado. El primero de la lista es el que se usa. */
export interface ItemSlot {
  id: number;
  item: ItemType;
  charges: number;
}

/** Banderas del estado de un kart. */
export const FLAG_SPIN = 1;
export const FLAG_BOOST = 2;
export const FLAG_DRIFT_LEFT = 4;
export const FLAG_DRIFT_RIGHT = 8;
/** Lleva una llanta detrás como escudo. */
export const FLAG_HOLD = 16;
/** Está protegido por el chontaduro: nada lo afecta. */
export const FLAG_PROTECTED = 32;
/** Le cayó el rayo: anda más lento. */
export const FLAG_ZAPPED = 64;

/**
 * La última casilla de cada uno es la muestra de la pista en la que va. En una pista en ocho es lo que
 * dice si está en el puente o en el túnel, que en el mapa son el mismo punto.
 */
/** [id, x, z, rumbo, banderas, velocidad, muestra] */
export type SnapKart = [string, number, number, number, number, number, number];
/** [id, tipo (0 recta, 1 perseguidora, 2 al primero), x, z, altura sobre el suelo, muestra] */
export type SnapProj = [number, number, number, number, number, number];
/** [id, x, z, muestra] */
export type SnapHazard = [number, number, number, number];

/** Qué fue lo que le pegó a un kart. */
export type HitCause = 'tire' | 'homing' | 'leader' | 'blast' | 'oil' | 'ram' | 'works';

/** Qué llanta viene hacia ti. */
export type WarnKind = 'leader' | 'homing';

/** Mensajes de un celular al anfitrión. */
export type ClientMsg =
  | { t: 'hello'; name: string; charId: string; kartId: string }
  | {
      t: 'state';
      x: number;
      z: number;
      h: number;
      v: number;
      lap: number;
      s: number;
      fin: boolean;
      /** Banderas: girando, turbo, derrape. */
      f: number;
      /** Hora del celular (ms) a la que corresponde esta posición. */
      ts: number;
    }
  /** Usa el poder. Con `back`, las llantas salen hacia atrás. */
  | { t: 'use'; back?: boolean }
  /** Sostiene (o deja de sostener) la llanta detrás como escudo. */
  | { t: 'hold'; on: boolean }
  | { t: 'setTrack'; trackId: string }
  | { t: 'setBots'; on: boolean }
  | { t: 'start' }
  | { t: 'toLobby' };

export interface LobbyMsg {
  t: 'lobby';
  players: PlayerInfo[];
  trackId: string;
  bots: boolean;
  hostId: string;
}

export interface StartMsg {
  t: 'start';
  trackId: string;
  laps: number;
  grid: GridSlot[];
}

export interface SnapMsg {
  t: 'snap';
  /** Hora del anfitrión (ms) a la que corresponden las posiciones. */
  ts: number;
  k: SnapKart[];
  p: SnapProj[];
  o: SnapHazard[];
  /** Índices de cajas de poderes que no están disponibles. */
  b: number[];
  /** Índices de monedas de la pista que ya se recogieron. */
  c: number[];
  /** Índices de las vallas de obra que están tumbadas. */
  w: number[];
  /** Ids en orden de posición. */
  r: string[];
}

export interface ResultsMsg {
  t: 'results';
  rows: ResultRow[];
}

/** Mensajes del anfitrión a los celulares. */
export type HostMsg =
  | { t: 'welcome'; you: string }
  | LobbyMsg
  | StartMsg
  | { t: 'go' }
  | SnapMsg
  /** Poderes guardados; `rolled` trae los ids de los que acaban de salir de una caja. */
  | { t: 'items'; slots: ItemSlot[]; rolled: number[] }
  /** Cuántas monedas tienes ahora. */
  | { t: 'coins'; n: number }
  /** Te pegaron: con qué y, si aplica, quién fue. */
  | { t: 'hit'; by: HitCause; from?: string }
  /** Alguien usó el poder de las monedas: la moneda salta sobre su kart y al caer se le suman. */
  | { t: 'toss'; id: string }
  | { t: 'boost'; dur: number }
  /** Te cayó el rayo: andas más lento durante `dur` segundos. */
  | { t: 'zap'; dur: number }
  /** Estás protegido durante `dur` segundos. */
  | { t: 'protect'; dur: number }
  /** Una llanta viene por ti; `id` es el de la llanta. */
  | { t: 'warn'; kind: WarnKind; id: number }
  /** Tu escudo detuvo una llanta. */
  | { t: 'blocked' }
  /** Efecto visual para todos: onda expansiva, choque contra un escudo o rayo. */
  | { t: 'fx'; kind: 'blast' | 'block' | 'bolt'; x: number; z: number; /** Muestra de la pista donde ocurre. */ i: number }
  /** Golpe a un kart, para que todos vean qué le pegó (la llanta rebota, salpica el aceite...). */
  | { t: 'fx'; kind: 'hit'; x: number; z: number; i: number; by: HitCause }
  | ResultsMsg
  | { t: 'wait' }
  | { t: 'kick'; reason: string };

export type RaceMsg = Extract<
  HostMsg,
  { t: 'go' | 'snap' | 'items' | 'coins' | 'hit' | 'toss' | 'boost' | 'zap' | 'protect' | 'warn' | 'blocked' | 'fx' }
>;
