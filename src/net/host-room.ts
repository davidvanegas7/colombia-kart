import { BOT_NAMES, CHARACTERS, getCharacter } from '../config/characters';
import {
  COINS_FROM_ITEM,
  COINS_FROM_TRACK,
  COINS_LOST_ON_HIT,
  HOLDABLE,
  ITEMS,
  MAX_COINS,
  MAX_SLOTS,
  PROTECT_SECONDS,
  rollItem,
  ZAP_SECONDS,
  type ItemType,
} from '../config/items';
import { BOT_FILL, MAX_PLAYERS } from '../config/network';
import { getTrack, TRACKS } from '../config/tracks';
import { getVehicle, VEHICLES, type KartStats } from '../config/vehicles';
import { aiInput, clamp, createKart, emptyKart, KART, progressOf, stepKart, type KartState } from '../game/kart';
import { BARRIER_AT, coinPositions, itemBoxPositions, padLane, Track, WORKS, worksLane, worksPositions, type BoxSpot, type Works } from '../game/track';
import type { Link } from './link';
import {
  FLAG_BOOST,
  FLAG_DRIFT_LEFT,
  FLAG_DRIFT_RIGHT,
  FLAG_HOLD,
  FLAG_PROTECTED,
  FLAG_SPIN,
  FLAG_ZAPPED,
  type ClientMsg,
  type GridSlot,
  type HitCause,
  type HostMsg,
  type ItemSlot,
  type PlayerInfo,
  type ResultRow,
  type SnapHazard,
  type SnapKart,
  type SnapProj,
} from './protocol';

const TICK_MS = 50;
const COUNTDOWN_MS = 3000;
const END_GRACE_MS = 25000;
/** Límite de seguridad por si nadie termina (p. ej. todos dejaron el celular quieto). */
const MAX_RACE_MS = 5 * 60_000;
const BOX_RESPAWN_MS = 4000;
const BOX_RADIUS = 2.4;
const COIN_RADIUS = 2.0;
const COIN_RESPAWN_MS = 9000;
const KART_HIT_RADIUS = 1.9;
/** Distancia a la que un kart protegido embiste a otro (un poco más que el contacto entre los dos). */
const RAM_RADIUS = KART.radius * 2 + 0.6;
const IMMUNE_MS = 1500;
/** Cuánto tarda la moneda en saltar y caer sobre el kart: al caer se suman las monedas. */
const COIN_TOSS_MS = 850;
/** Cuánto tarda en volver a pararse una valla de obra tumbada. */
const WORKS_RESPAWN_MS = 7000;

/** Tope (ms) para adelantar la posición de un jugador cuando su último reporte se atrasó. */
const STATE_AHEAD_MAX = 250;
const PROJECTILE_SPEED = { straight: 50, homing: 42, leader: 58 } as const;
const PROJECTILE_KIND_ID = { straight: 0, homing: 1, leader: 2 } as const;
type ProjectileKind = keyof typeof PROJECTILE_SPEED;

/** Una llanta que se sale de la pista sigue derecho esta distancia y se pierde. */
const TIRE_OFFROAD_RANGE = 45;
/** Distancia máxima de una llanta aunque nunca se salga de la pista. */
const TIRE_MAX_RANGE = 320;

/** Llanta dorada: a qué distancia empieza a rodear al líder, y cómo lo rodea. */
const LEADER_ORBIT_GAP = 13;
const LEADER_ORBIT_RADIUS = 3.6;
const LEADER_ORBIT_HEIGHT = 4.6;
const LEADER_ORBIT_TURNS = 2;
const LEADER_ORBIT_TIME = 1.5;
const LEADER_DROP_TIME = 0.35;
/** Radio de la onda expansiva al caer la llanta dorada: golpea a todos los que estén dentro. */
export const BLAST_RADIUS = 9;

interface Slot {
  id: string;
  name: string;
  charId: string;
  kartId: string;
  isBot: boolean;
  link: Link | null;
  inRace: boolean;
  k: KartState;
  /** Banderas que reporta el celular (girando, turbo, derrape). */
  flags: number;
  /** Hora del celular (ms) de la última posición que mandó, y diferencia entre su reloj y el del anfitrión. */
  stateTs: number;
  clockOffset: number;
  /** Poderes guardados (máximo MAX_SLOTS). Se usa el primero. */
  items: ItemSlot[];
  /** Lleva la llanta detrás como escudo. */
  holding: boolean;
  /** Monedas que lleva (0 a MAX_COINS). */
  coins: number;
  /** Hasta cuándo lo protege el chontaduro: mientras tanto, nada lo afecta. */
  protectedUntil: number;
  /** Hasta cuándo anda lento por el rayo. */
  zapUntil: number;
  immuneUntil: number;
  /** Monedas que vienen en el aire (poder de las monedas): cuándo caen y cuántas son. */
  coinDue: { at: number; n: number } | null;
  /** ms desde el inicio de la carrera en que terminó, según el reloj del anfitrión. */
  finishedAt: number | null;
  ai: { lane: number; phase: number; stats: KartStats; nextUse: number } | null;
}

interface Projectile {
  id: number;
  kind: ProjectileKind;
  x: number;
  z: number;
  /** Altura sobre el suelo. */
  y: number;
  dx: number;
  dz: number;
  owner: string;
  born: number;
  idx: number;
  target: string | null;
  /** Distancia recorrida en total y fuera de la pista. */
  dist: number;
  offDist: number;
  /** Solo para la llanta dorada. */
  phase: 'travel' | 'orbit' | 'drop';
  phaseT: number;
  prog: number;
  dir: number;
  lat: number;
  angle: number;
  radius: number;
  hits: Set<string>;
}

interface Hazard {
  id: number;
  x: number;
  z: number;
  /** Muestra de la pista en la que quedó (dice si está en el puente o en el túnel). */
  idx: number;
  owner: string;
  born: number;
}

interface Box extends BoxSpot {
  activeAt: number;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

function sanitizeName(name: unknown): string {
  const clean = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return clean || 'Jugador';
}

/**
 * La sala corre en el celular del anfitrión: reparte poderes, mueve las llantas,
 * decide los golpes, maneja los bots y calcula las posiciones.
 * Es TypeScript normal, así que el mismo código podría correr en un servidor.
 */
export class HostRoom {
  readonly hostId: string;
  private slots = new Map<string, Slot>();
  private phase: 'lobby' | 'countdown' | 'race' | 'results' = 'lobby';
  private trackId = TRACKS[0].id;
  private bots = true;
  private track: Track | null = null;
  private projectiles: Projectile[] = [];
  private hazards: Hazard[] = [];
  private boxes: Box[] = [];
  private coins: { x: number; z: number; idx: number; activeAt: number }[] = [];
  /** Vallas de obra: `downUntil` dice hasta cuándo está tumbada cada una. */
  private works: (Works & { downUntil: number })[] = [];
  private ranking: string[] = [];
  private nextId = 1;
  private raceStart = 0;
  private endDeadline = 0;
  private lastTick = performance.now();
  private timer: number;
  private goTimer = 0;

  constructor(hostId: string) {
    this.hostId = hostId;
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
  }

  /** Conecta un jugador (el propio anfitrión o un celular remoto). */
  attach(link: Link, id: string): void {
    let slot: Slot | null = null;
    link.onMessage((raw) => {
      const msg = raw as ClientMsg;
      if (!msg || typeof msg !== 'object') return;
      if (!slot) {
        if (msg.t !== 'hello') return;
        // Si ese jugador ya está en la sala, es un saludo repetido: se ignora.
        if (this.slots.has(id)) return;
        if (this.humans().length >= MAX_PLAYERS) {
          link.send({ t: 'kick', reason: 'La sala está llena.' } satisfies HostMsg);
          window.setTimeout(() => link.close(), 300);
          return;
        }
        slot = this.newSlot(id, sanitizeName(msg.name), getCharacter(msg.charId).id, getVehicle(msg.kartId).id, link);
        this.slots.set(id, slot);
        this.send(slot, { t: 'welcome', you: id });
        if (this.phase === 'lobby') this.broadcastLobby();
        else this.send(slot, { t: 'wait' });
        return;
      }
      this.handle(slot, msg);
    });
    link.onClose(() => {
      if (slot) this.removeSlot(slot.id);
    });
  }

  dispose(): void {
    window.clearInterval(this.timer);
    window.clearTimeout(this.goTimer);
    for (const s of this.slots.values()) s.link?.close();
    this.slots.clear();
  }

  // ---------------------------------------------------------------- jugadores

  private humans(): Slot[] {
    return [...this.slots.values()].filter((s) => !s.isBot);
  }

  private racers(): Slot[] {
    return [...this.slots.values()].filter((s) => s.inRace);
  }

  private newSlot(id: string, name: string, charId: string, kartId: string, link: Link | null): Slot {
    return {
      id,
      name,
      charId,
      kartId,
      isBot: link === null,
      link,
      inRace: false,
      k: emptyKart(),
      flags: 0,
      stateTs: -1,
      clockOffset: Infinity,
      items: [],
      holding: false,
      coins: 0,
      protectedUntil: 0,
      zapUntil: 0,
      immuneUntil: 0,
      coinDue: null,
      finishedAt: null,
      ai: null,
    };
  }

  private removeSlot(id: string): void {
    this.slots.delete(id);
    if (this.phase === 'lobby') this.broadcastLobby();
    if ((this.phase === 'race' || this.phase === 'countdown') && !this.humans().some((h) => h.inRace)) this.toLobby();
  }

  private info(s: Slot): PlayerInfo {
    return { id: s.id, name: s.name, charId: s.charId, kartId: s.kartId, isBot: s.isBot };
  }

  private send(slot: Slot, msg: HostMsg): void {
    slot.link?.send(msg);
  }

  private broadcast(msg: HostMsg, onlyRacers = false): void {
    for (const s of this.slots.values()) {
      if (s.isBot) continue;
      if (onlyRacers && !s.inRace) continue;
      this.send(s, msg);
    }
  }

  private broadcastLobby(): void {
    const players = this.humans()
      .sort((a, b) => (a.id === this.hostId ? -1 : b.id === this.hostId ? 1 : 0))
      .map((s) => this.info(s));
    this.broadcast({ t: 'lobby', players, trackId: this.trackId, bots: this.bots, hostId: this.hostId });
  }

  // ---------------------------------------------------------------- mensajes

  private handle(slot: Slot, msg: ClientMsg): void {
    const isHost = slot.id === this.hostId;
    switch (msg.t) {
      case 'state': {
        if (!slot.inRace || !this.track || (this.phase !== 'race' && this.phase !== 'countdown')) return;
        const k = slot.k;
        k.x = Number(msg.x) || 0;
        k.z = Number(msg.z) || 0;
        k.h = Number(msg.h) || 0;
        k.speed = Number(msg.v) || 0;
        k.lap = Number(msg.lap) || 0;
        k.s = Number(msg.s) || 0;
        k.finished = !!msg.fin;
        slot.flags = Number(msg.f) | 0;
        // Cada posición viene marcada con la hora del celular. Con el mensaje que menos tardó
        // se calcula la diferencia entre los dos relojes, para saber qué tan vieja es cada una.
        const ts = Number(msg.ts);
        if (Number.isFinite(ts)) {
          slot.clockOffset = Math.min(slot.clockOffset + 0.25, performance.now() - ts);
          slot.stateTs = ts;
        }
        const near = this.track.nearest(k.x, k.z, k.idx);
        k.idx = near.idx;
        k.lat = near.lat;
        if (k.finished && slot.finishedAt === null && this.phase === 'race') this.markFinished(slot, performance.now());
        break;
      }
      case 'use':
        if (this.phase === 'race' && slot.inRace) this.useItem(slot, performance.now(), !!msg.back);
        break;
      case 'hold': {
        // Solo las llantas se pueden llevar detrás como escudo.
        const current = slot.items[0];
        const can = this.phase === 'race' && slot.inRace && slot.finishedAt === null && !!current && HOLDABLE.includes(current.item);
        slot.holding = !!msg.on && can;
        break;
      }
      case 'setTrack':
        if (isHost && this.phase === 'lobby' && TRACKS.some((t) => t.id === msg.trackId)) {
          this.trackId = msg.trackId;
          this.broadcastLobby();
        }
        break;
      case 'setBots':
        if (isHost && this.phase === 'lobby') {
          this.bots = !!msg.on;
          this.broadcastLobby();
        }
        break;
      case 'start':
        if (isHost && this.phase === 'lobby') this.startRace();
        break;
      case 'toLobby':
        if (isHost && this.phase === 'results') this.toLobby();
        break;
      case 'hello':
        break;
    }
  }

  // ---------------------------------------------------------------- carrera

  private startRace(): void {
    const def = getTrack(this.trackId);
    const track = new Track(def);
    this.track = track;

    for (const s of [...this.slots.values()]) if (s.isBot) this.slots.delete(s.id);
    const humans = this.humans();
    if (this.bots) {
      const need = Math.max(0, BOT_FILL - humans.length);
      for (let i = 0; i < need; i++) {
        // Pilotos y vehículos se van rotando para que no haya dos bots iguales.
        const ch = CHARACTERS[(i + 1) % CHARACTERS.length];
        const vehicle = VEHICLES[(i + 1) % VEHICLES.length];
        const skill = 0.86 + Math.random() * 0.1;
        const bot = this.newSlot(`bot-${i}`, BOT_NAMES[i % BOT_NAMES.length], ch.id, vehicle.id, null);
        bot.ai = {
          lane: (Math.random() - 0.5) * 7,
          phase: Math.random() * 10,
          stats: { ...vehicle.stats, speed: vehicle.stats.speed * skill },
          nextUse: 0,
        };
        this.slots.set(bot.id, bot);
      }
    }

    // Parrilla en orden aleatorio, de a dos por fila, detrás de la línea.
    const racers = [...this.slots.values()].sort(() => Math.random() - 0.5);
    const grid: GridSlot[] = racers.map((s, i) => {
      const row = Math.floor(i / 2);
      const col = i % 2;
      const sGrid = track.wrap(track.startS - 6 - row * 6 - col * 2.5);
      const lat = col === 0 ? -3.5 : 3.5;
      s.k = createKart(track, sGrid, lat);
      s.stateTs = -1;
      s.inRace = true;
      s.items = [];
      s.holding = false;
      s.coins = 0;
      s.protectedUntil = 0;
      s.zapUntil = 0;
      s.finishedAt = null;
      s.immuneUntil = 0;
      s.coinDue = null;
      s.flags = 0;
      return { ...this.info(s), s: sGrid, lat };
    });

    this.projectiles = [];
    this.hazards = [];
    this.boxes = itemBoxPositions(track).map((p) => ({ ...p, activeAt: 0 }));
    this.coins = coinPositions(track).map((p) => ({ ...p, activeAt: 0 }));
    this.works = worksPositions(track).map((p) => ({ ...p, downUntil: 0 }));
    this.ranking = racers.map((s) => s.id);
    this.endDeadline = 0;
    this.phase = 'countdown';
    this.broadcast({ t: 'start', trackId: def.id, laps: def.laps, grid }, true);

    window.clearTimeout(this.goTimer);
    this.goTimer = window.setTimeout(() => {
      if (this.phase !== 'countdown') return;
      this.phase = 'race';
      this.raceStart = performance.now();
      this.lastTick = this.raceStart;
      this.broadcast({ t: 'go' }, true);
    }, COUNTDOWN_MS);
  }

  private markFinished(slot: Slot, now: number): void {
    slot.finishedAt = now - this.raceStart;
    slot.items = [];
    slot.holding = false;
    if (!slot.isBot && !this.endDeadline) this.endDeadline = now + END_GRACE_MS;
  }

  private finishRace(): void {
    this.computeRanking();
    const rows: ResultRow[] = this.ranking
      .map((id) => this.slots.get(id))
      .filter((s): s is Slot => !!s)
      .map((s) => ({ ...this.info(s), time: s.finishedAt }));
    this.phase = 'results';
    this.projectiles = [];
    this.hazards = [];
    this.broadcast({ t: 'results', rows }, true);
  }

  private toLobby(): void {
    window.clearTimeout(this.goTimer);
    for (const s of [...this.slots.values()]) {
      if (s.isBot) this.slots.delete(s.id);
      else s.inRace = false;
    }
    this.phase = 'lobby';
    this.track = null;
    this.broadcastLobby();
  }

  private tick(): void {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastTick) / 1000);
    this.lastTick = now;
    if (this.phase !== 'race' || !this.track) return;
    const track = this.track;
    const laps = track.def.laps;

    const karts = this.racers().map((s) => s.k);
    const down = new Set<number>();
    this.works.forEach((w, i) => {
      if (w.downUntil > now) down.add(i);
    });
    for (const s of this.slots.values()) {
      if (!s.isBot || !s.inRace || !s.ai) continue;
      // Los bots esquivan las flechas rojas y aprovechan las verdes que les quedan cerca.
      // ...y le sacan el cuerpo a las vallas de obra que estén paradas.
      const lane = worksLane(track, this.works, s.k.s, padLane(track, s.k.s, s.ai.lane + Math.sin(now / 1700 + s.ai.phase) * 2), down);
      const input = aiInput(s.k, track, lane);
      if (s.k.finished) input.throttle = Math.min(input.throttle, 0.6);
      s.k.invincible = now < s.protectedUntil;
      // Los bots chocan con los demás karts igual que los jugadores.
      stepKart(s.k, input, s.ai.stats, dt, track, laps, karts.filter((k) => k !== s.k));
      s.flags = (s.k.spinT > 0 ? FLAG_SPIN : 0) | (s.k.boostT > 0 ? FLAG_BOOST : 0);
      if (s.k.finished && s.finishedAt === null) this.markFinished(s, now);
      if (s.items.length > 0 && now >= s.ai.nextUse) {
        // El bot que va de primero lanza las llantas hacia atrás.
        this.useItem(s, now, this.ranking[0] === s.id);
        s.ai.nextUse = now + 1200 + Math.random() * 2500;
      }
    }

    this.computeRanking();
    this.ramProtected(now);
    this.updateBoxes(now);
    this.updateCoins(now);
    this.updateWorks(now);
    this.updateProjectiles(dt, now);
    this.updateHazards(now);

    const humans = this.humans().filter((h) => h.inRace);
    const allDone = humans.every((h) => h.finishedAt !== null);
    const graceOver = this.endDeadline > 0 && now >= this.endDeadline;
    const tooLong = now - this.raceStart > MAX_RACE_MS;
    if (humans.length > 0 && (allDone || graceOver || tooLong)) {
      this.finishRace();
      return;
    }
    this.broadcastSnap(now);
  }

  private computeRanking(): void {
    if (!this.track) return;
    const track = this.track;
    const racers = this.racers();
    racers.sort((a, b) => {
      if (a.finishedAt !== null || b.finishedAt !== null) {
        if (a.finishedAt === null) return 1;
        if (b.finishedAt === null) return -1;
        return a.finishedAt - b.finishedAt;
      }
      return progressOf(b.k, track) - progressOf(a.k, track);
    });
    this.ranking = racers.map((s) => s.id);
  }

  // ---------------------------------------------------------------- poderes

  private sendItems(slot: Slot, rolled: number[] = []): void {
    if (!slot.isBot) this.send(slot, { t: 'items', slots: slot.items, rolled });
  }

  /** Elige un poder para el jugador según su posición y lo que ya hay en juego. */
  private rollFor(slot: Slot): ItemType {
    const exclude: ItemType[] = slot.items.map((i) => i.item);
    const racers = this.racers();
    const rivals = racers.filter((s) => s.id !== slot.id && s.finishedAt === null).length;
    if (rivals === 0) exclude.push('homing', 'leader', 'bolt');
    if (slot.coins >= MAX_COINS) exclude.push('coin');
    // Solo puede haber una llanta dorada en juego a la vez.
    const leaderBusy = this.projectiles.some((p) => p.kind === 'leader') || racers.some((s) => s.items.some((i) => i.item === 'leader'));
    if (leaderBusy) exclude.push('leader');
    return rollItem(this.ranking.indexOf(slot.id), this.ranking.length, exclude);
  }

  private updateBoxes(now: number): void {
    const racers = this.racers();
    for (const box of this.boxes) {
      if (box.activeAt > now) continue;
      for (const s of racers) {
        if (s.finishedAt !== null || s.items.length >= MAX_SLOTS) continue;
        const dx = s.k.x - box.x;
        const dz = s.k.z - box.z;
        if (dx * dx + dz * dz > BOX_RADIUS * BOX_RADIUS || !this.level(s.k.idx, box.idx)) continue;
        box.activeAt = now + BOX_RESPAWN_MS;
        // Una caja doble llena los dos espacios (si están libres).
        const count = Math.min(box.double ? 2 : 1, MAX_SLOTS - s.items.length);
        const rolled: number[] = [];
        for (let i = 0; i < count; i++) {
          const item = this.rollFor(s);
          const entry: ItemSlot = { id: this.nextId++, item, charges: ITEMS[item].charges };
          s.items.push(entry);
          rolled.push(entry.id);
        }
        if (s.ai) s.ai.nextUse = now + 1000 + Math.random() * 2500;
        else this.sendItems(s, rolled);
        break;
      }
    }
  }

  // ---------------------------------------------------------------- monedas

  /** Cambia las monedas de un jugador (entre 0 y el máximo) y le avisa. */
  private setCoins(slot: Slot, n: number): void {
    const next = Math.max(0, Math.min(MAX_COINS, n));
    if (next === slot.coins) return;
    slot.coins = next;
    slot.k.coins = next;
    if (!slot.isBot) this.send(slot, { t: 'coins', n: next });
  }

  private updateCoins(now: number): void {
    const racers = this.racers();
    // Monedas del poder: se suman cuando la moneda que saltó cae sobre el kart.
    for (const s of racers) {
      if (!s.coinDue || now < s.coinDue.at) continue;
      const n = s.coinDue.n;
      s.coinDue = null;
      this.setCoins(s, s.coins + n);
    }
    for (const coin of this.coins) {
      if (coin.activeAt > now) continue;
      for (const s of racers) {
        if (s.finishedAt !== null || s.coins >= MAX_COINS) continue;
        const dx = s.k.x - coin.x;
        const dz = s.k.z - coin.z;
        if (dx * dx + dz * dz > COIN_RADIUS * COIN_RADIUS || !this.level(s.k.idx, coin.idx)) continue;
        coin.activeAt = now + COIN_RESPAWN_MS;
        this.setCoins(s, s.coins + COINS_FROM_TRACK);
        break;
      }
    }
  }

  // ---------------------------------------------------------------- protección

  /**
   * Un kart protegido por el chontaduro embiste: al tocar a otro vehículo sigue derecho,
   * y el otro queda como si le hubieran pegado con una llanta (gira y pierde monedas).
   */
  private ramProtected(now: number): void {
    const racers = this.racers();
    for (const p of racers) {
      if (now >= p.protectedUntil || p.finishedAt !== null) continue;
      for (const s of racers) {
        if (s === p || now < s.protectedUntil) continue;
        const dx = s.k.x - p.k.x;
        const dz = s.k.z - p.k.z;
        if (dx * dx + dz * dz > RAM_RADIUS * RAM_RADIUS || !this.level(s.k.idx, p.k.idx)) continue;
        this.applyHit(s, now, 'ram', p.id);
      }
    }
  }

  // ---------------------------------------------------------------- rayo

  /**
   * Rayo: a todos los demás les quita los poderes guardados y 3 monedas, y los deja andando lento un rato.
   * No afecta a quien esté protegido por el chontaduro.
   */
  private strikeAll(owner: Slot, now: number): void {
    for (const s of this.racers()) {
      if (s === owner || s.finishedAt !== null || now < s.protectedUntil) continue;
      s.items = [];
      s.holding = false;
      s.zapUntil = now + ZAP_SECONDS * 1000;
      // También cuesta monedas, igual que un golpe.
      this.setCoins(s, s.coins - COINS_LOST_ON_HIT);
      if (s.isBot) {
        s.k.slowT = ZAP_SECONDS;
      } else {
        this.sendItems(s);
        this.send(s, { t: 'zap', dur: ZAP_SECONDS });
      }
      this.broadcast({ t: 'fx', kind: 'bolt', x: r2(s.k.x), z: r2(s.k.z), i: s.k.idx }, true);
    }
  }

  /** @param back si es una llanta, sale hacia atrás */
  private useItem(slot: Slot, now: number, back = false): void {
    const current = slot.items[0];
    if (!current || slot.finishedAt !== null) return;
    const k = slot.k;
    const fx = Math.sin(k.h);
    const fz = Math.cos(k.h);
    switch (current.item) {
      case 'turbo':
      case 'turbo3':
        if (slot.isBot) k.boostT = 1.3;
        else this.send(slot, { t: 'boost', dur: 1.3 });
        break;
      case 'oil':
        this.hazards.push({ id: this.nextId++, x: k.x - fx * 3.2, z: k.z - fz * 3.2, idx: k.idx, owner: slot.id, born: now });
        break;
      case 'tire':
      case 'tire3':
        this.spawnProjectile('straight', slot, now, back);
        break;
      case 'homing':
        this.spawnProjectile('homing', slot, now, back);
        break;
      case 'leader':
        this.spawnProjectile('leader', slot, now, false);
        break;
      case 'bolt':
        this.strikeAll(slot, now);
        break;
      case 'fruit':
        slot.protectedUntil = now + PROTECT_SECONDS * 1000;
        // La protección también quita lo que ya lo estaba afectando.
        slot.zapUntil = 0;
        if (slot.isBot) slot.k.slowT = 0;
        else this.send(slot, { t: 'protect', dur: PROTECT_SECONDS });
        break;
      case 'coin':
        // La moneda salta sobre el kart (lo ven todos) y las monedas se suman cuando cae.
        slot.coinDue = { at: now + COIN_TOSS_MS, n: (slot.coinDue?.n ?? 0) + COINS_FROM_ITEM };
        this.broadcast({ t: 'toss', id: slot.id }, true);
        break;
    }
    current.charges--;
    if (current.charges <= 0) slot.items.shift();
    slot.holding = false;
    this.sendItems(slot);
  }

  /**
   * Si el kart lleva una llanta detrás como escudo, la gasta para detener la que le iba a pegar.
   * Devuelve true si la detuvo.
   */
  private tryBlock(slot: Slot): boolean {
    if (!slot.holding) return false;
    const current = slot.items[0];
    if (!current || !HOLDABLE.includes(current.item)) {
      slot.holding = false;
      return false;
    }
    current.charges--;
    if (current.charges <= 0) {
      slot.items.shift();
      slot.holding = false;
    }
    this.sendItems(slot);
    this.send(slot, { t: 'blocked' });
    return true;
  }

  private leaderTarget(owner: string): string | null {
    return this.ranking.find((id) => id !== owner && this.slots.get(id)?.finishedAt === null) ?? null;
  }

  private spawnProjectile(kind: ProjectileKind, slot: Slot, now: number, back: boolean): void {
    const k = slot.k;
    const dir = back ? -1 : 1;
    const fx = Math.sin(k.h) * dir;
    const fz = Math.cos(k.h) * dir;
    const p: Projectile = {
      id: this.nextId++,
      kind,
      x: k.x + fx * 3.2,
      z: k.z + fz * 3.2,
      y: 0,
      dx: fx,
      dz: fz,
      owner: slot.id,
      born: now,
      idx: k.idx,
      target: null,
      dist: 0,
      offDist: 0,
      phase: 'travel',
      phaseT: 0,
      prog: 0,
      dir: 1,
      lat: k.lat,
      angle: 0,
      radius: LEADER_ORBIT_RADIUS,
      hits: new Set(),
    };
    if (kind === 'homing') {
      const rank = this.ranking.indexOf(slot.id);
      // Lanzada hacia atrás no persigue a nadie: sale derecho.
      p.target = !back && rank > 0 ? this.ranking[rank - 1] : null;
      if (!p.target) p.kind = 'straight';
      const tgt = p.target ? this.slots.get(p.target) : undefined;
      if (tgt && !tgt.isBot) this.send(tgt, { t: 'warn', kind: 'homing', id: p.id });
    }
    if (kind === 'leader' && this.track) {
      p.prog = progressOf(k, this.track) + 3;
      p.target = this.leaderTarget(slot.id);
    }
    this.projectiles.push(p);
  }

  /**
   * Golpea a un corredor. `by` dice con qué y `from` quién fue: al golpeado se le avisa,
   * y todos ven el golpe (la llanta rebota, salpica el aceite...).
   */
  private applyHit(slot: Slot, now: number, by: HitCause, from?: string, force = false): boolean {
    if (!slot.inRace || slot.finishedAt !== null) return false;
    // Protegido por el chontaduro: ningún poder lo afecta, ni siquiera la llanta dorada.
    if (now < slot.protectedUntil) return false;
    if (!force && now < slot.immuneUntil) return false;
    slot.immuneUntil = now + IMMUNE_MS;
    this.setCoins(slot, slot.coins - COINS_LOST_ON_HIT);
    if (slot.isBot) {
      slot.k.spinT = KART.spinTime;
      slot.k.speed *= 0.25;
      slot.k.drift = 0;
    } else {
      this.send(slot, { t: 'hit', by, from: from !== undefined && from !== slot.id ? from : undefined });
    }
    this.broadcast({ t: 'fx', kind: 'hit', x: r2(slot.k.x), z: r2(slot.k.z), i: slot.k.idx, by }, true);
    return true;
  }

  /** Vallas de obra: el que las toca queda golpeado y la valla se cae un rato. El protegido las tumba sin frenarse. */
  private updateWorks(now: number): void {
    const racers = this.racers();
    for (const w of this.works) {
      if (w.downUntil > now) continue;
      for (const s of racers) {
        if (s.finishedAt !== null || !this.level(s.k.idx, w.idx)) continue;
        const dx = s.k.x - w.x;
        const dz = s.k.z - w.z;
        if (dx * dx + dz * dz > WORKS.radius * WORKS.radius) continue;
        w.downUntil = now + WORKS_RESPAWN_MS;
        if (now >= s.protectedUntil) this.applyHit(s, now, 'works');
        else this.broadcast({ t: 'fx', kind: 'block', x: r2(w.x), z: r2(w.z), i: w.idx }, true);
        break;
      }
    }
  }

  private updateProjectiles(dt: number, now: number): void {
    const track = this.track;
    if (!track) return;
    const racers = this.racers();
    this.projectiles = this.projectiles.filter((p) =>
      p.kind === 'leader' ? this.stepLeader(p, dt, now, track, racers) : this.stepTire(p, dt, now, track, racers),
    );
  }

  /** Llanta normal y llanta roja. Devuelve false cuando hay que quitarla. */
  private stepTire(p: Projectile, dt: number, now: number, track: Track, racers: Slot[]): boolean {
    const age = now - p.born;
    const speed = PROJECTILE_SPEED[p.kind];

    if (p.kind === 'homing') {
      const tgt = p.target ? this.slots.get(p.target) : undefined;
      if (!tgt || !tgt.inRace || tgt.finishedAt !== null) {
        p.kind = 'straight';
      } else {
        const near = track.nearest(p.x, p.z, p.idx);
        p.idx = near.idx;
        const dist = Math.hypot(tgt.k.x - p.x, tgt.k.z - p.z);
        let ax: number;
        let az: number;
        // De cerca va directo al objetivo... si están al mismo nivel: al que va por el puente no se le llega desde el túnel.
        if (dist < 28 && track.sameLevel(near.idx, tgt.k.idx)) {
          ax = tgt.k.x - p.x;
          az = tgt.k.z - p.z;
        } else {
          // Lejos del objetivo sigue la línea de la pista.
          const look = track.pointAt(near.s + 12);
          ax = look.x - p.x;
          az = look.z - p.z;
        }
        const cur = Math.atan2(p.dx, p.dz);
        let diff = Math.atan2(ax, az) - cur;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        const maxTurn = 5 * dt;
        const next = cur + Math.max(-maxTurn, Math.min(maxTurn, diff));
        p.dx = Math.sin(next);
        p.dz = Math.cos(next);
      }
    }

    const step = speed * dt;
    p.x += p.dx * step;
    p.z += p.dz * step;
    p.dist += step;
    const near = track.nearest(p.x, p.z, p.idx);
    p.idx = near.idx;

    // En el puente y en el túnel hay pared: ahí la llanta se deshace contra ella.
    const wall = track.wall[near.idx];
    if (wall < BARRIER_AT - 0.5 && Math.abs(near.lat) > track.halfWidth + wall - 0.5) {
      this.broadcast({ t: 'fx', kind: 'block', x: r2(p.x), z: r2(p.z), i: near.idx }, true);
      return false;
    }
    // En el resto de la pista no rebota: si se sale, salta la barrera, sigue derecho y se pierde.
    if (Math.abs(near.lat) > track.halfWidth + BARRIER_AT - 2) p.offDist += step;
    p.y = p.offDist > 0 && p.offDist < 12 ? Math.sin((p.offDist / 12) * Math.PI) * 1.4 : 0;

    if (p.y < 0.6) {
      for (const s of racers) {
        if (s.id === p.owner && age < 600) continue;
        if (!track.sameLevel(p.idx, s.k.idx)) continue;
        if ((s.k.x - p.x) ** 2 + (s.k.z - p.z) ** 2 < KART_HIT_RADIUS * KART_HIT_RADIUS) {
          // Contra un kart protegido la llanta se deshace; una llanta sostenida como escudo también la detiene.
          if (now < s.protectedUntil || this.tryBlock(s)) this.broadcast({ t: 'fx', kind: 'block', x: r2(p.x), z: r2(p.z), i: p.idx }, true);
          else this.applyHit(s, now, p.kind === 'homing' ? 'homing' : 'tire', p.owner);
          return false;
        }
      }
    }
    if (p.kind === 'straight') return p.offDist < TIRE_OFFROAD_RANGE && p.dist < TIRE_MAX_RANGE;
    return age < 12000 && p.offDist < TIRE_OFFROAD_RANGE * 2;
  }

  /**
   * Llanta dorada: recorre la pista golpeando a quien se cruce; al llegar cerca del líder
   * se eleva, le da dos vueltas alrededor, le cae encima y suelta una onda expansiva.
   */
  private stepLeader(p: Projectile, dt: number, now: number, track: Track, racers: Slot[]): boolean {
    const age = now - p.born;

    if (p.phase === 'travel') {
      p.target = this.leaderTarget(p.owner);
      const tgt = p.target ? this.slots.get(p.target) : undefined;
      const gap = tgt ? progressOf(tgt.k, track) - p.prog : Infinity;
      // En un recorrido abierto, si llega al final de la calle sin alcanzar a nadie, se pierde.
      if (track.open && (p.prog >= track.length - 2 || p.prog <= 2)) return false;
      // Normalmente el líder va adelante; si quedó atrás de quien la lanzó, la llanta se devuelve.
      if (tgt && p.dist === 0) p.dir = gap >= 0 ? 1 : -1;
      const step = PROJECTILE_SPEED.leader * dt;
      p.prog += p.dir * step;
      p.dist += step;
      const wantLat = tgt && Math.abs(gap) < 45 ? tgt.k.lat : 0;
      p.lat += (wantLat - p.lat) * Math.min(1, dt * 4);
      const pt = track.pointAt(p.prog);
      p.x = pt.x + pt.nx * p.lat;
      p.z = pt.z + pt.nz * p.lat;
      p.y = 0;
      p.idx = track.indexAt(p.prog);

      for (const s of racers) {
        if (s.id === p.owner || s.id === p.target || p.hits.has(s.id) || !track.sameLevel(p.idx, s.k.idx)) continue;
        if ((s.k.x - p.x) ** 2 + (s.k.z - p.z) ** 2 < 2.3 * 2.3) {
          p.hits.add(s.id);
          this.applyHit(s, now, 'leader', p.owner);
        }
      }

      if (!tgt) return age < 15000;
      const dist = Math.hypot(tgt.k.x - p.x, tgt.k.z - p.z);
      if (Math.abs(gap) < LEADER_ORBIT_GAP || (dist < LEADER_ORBIT_GAP && track.sameLevel(p.idx, tgt.k.idx))) {
        p.phase = 'orbit';
        p.phaseT = 0;
        p.angle = Math.atan2(p.x - tgt.k.x, p.z - tgt.k.z);
        p.radius = Math.max(LEADER_ORBIT_RADIUS, Math.min(dist, LEADER_ORBIT_GAP));
        if (!tgt.isBot) this.send(tgt, { t: 'warn', kind: 'leader', id: p.id });
      }
      return age < 30000;
    }

    // Rodeando o cayendo: ya no cambia de objetivo.
    const tgt = p.target ? this.slots.get(p.target) : undefined;
    if (!tgt || !tgt.inRace || tgt.finishedAt !== null) return false;
    p.phaseT += dt;
    p.idx = tgt.k.idx;

    if (p.phase === 'orbit') {
      const f = Math.min(1, p.phaseT / LEADER_ORBIT_TIME);
      const angle = p.angle + f * LEADER_ORBIT_TURNS * 2 * Math.PI;
      const rise = Math.min(1, p.phaseT / 0.4);
      const radius = p.radius + (LEADER_ORBIT_RADIUS - p.radius) * rise;
      p.x = tgt.k.x + Math.sin(angle) * radius;
      p.z = tgt.k.z + Math.cos(angle) * radius;
      p.y = LEADER_ORBIT_HEIGHT * rise * rise * (3 - 2 * rise);
      if (f >= 1) {
        p.phase = 'drop';
        p.phaseT = 0;
        p.angle = angle;
      }
      return true;
    }

    const f = Math.min(1, p.phaseT / LEADER_DROP_TIME);
    const radius = LEADER_ORBIT_RADIUS * (1 - f);
    p.x = tgt.k.x + Math.sin(p.angle) * radius;
    p.z = tgt.k.z + Math.cos(p.angle) * radius;
    p.y = LEADER_ORBIT_HEIGHT + (0.9 - LEADER_ORBIT_HEIGHT) * f * f;
    if (f >= 1) {
      // Impacto: le pega al líder sí o sí, y la onda expansiva golpea a los que estén cerca.
      const cx = tgt.k.x;
      const cz = tgt.k.z;
      this.applyHit(tgt, now, 'leader', p.owner, true);
      for (const s of racers) {
        if (s === tgt || !track.sameLevel(s.k.idx, tgt.k.idx)) continue;
        if ((s.k.x - cx) ** 2 + (s.k.z - cz) ** 2 < BLAST_RADIUS * BLAST_RADIUS) this.applyHit(s, now, 'blast', p.owner);
      }
      this.broadcast({ t: 'fx', kind: 'blast', x: r2(cx), z: r2(cz), i: tgt.k.idx }, true);
      return false;
    }
    return true;
  }

  /** Dice si dos muestras de la pista están al mismo nivel (ver Track.sameLevel). */
  private level(a: number, b: number): boolean {
    return !this.track || this.track.sameLevel(a, b);
  }

  private updateHazards(now: number): void {
    const racers = this.racers();
    this.hazards = this.hazards.filter((hz) => {
      if (now - hz.born > 30000) return false;
      for (const s of racers) {
        if (s.id === hz.owner && now - hz.born < 1200) continue;
        if (!this.level(s.k.idx, hz.idx)) continue;
        if ((s.k.x - hz.x) ** 2 + (s.k.z - hz.z) ** 2 < KART_HIT_RADIUS * KART_HIT_RADIUS) {
          this.applyHit(s, now, 'oil', hz.owner);
          return false;
        }
      }
      return true;
    });
  }

  private broadcastSnap(now: number): void {
    const mask = FLAG_SPIN | FLAG_BOOST | FLAG_DRIFT_LEFT | FLAG_DRIFT_RIGHT;
    const k: SnapKart[] = this.racers().map((s) => {
      // La posición de un jugador llegó hace unos milisegundos: se adelanta a esta hora según su
      // velocidad. Así todas las posiciones de la foto corresponden al mismo instante, y en las
      // otras pantallas ese kart no se ve avanzar a tirones.
      let x = s.k.x;
      let z = s.k.z;
      if (!s.isBot && s.stateTs >= 0 && !(s.flags & FLAG_SPIN)) {
        const age = clamp(now - s.clockOffset - s.stateTs, 0, STATE_AHEAD_MAX) / 1000;
        x += Math.sin(s.k.h) * s.k.speed * age;
        z += Math.cos(s.k.h) * s.k.speed * age;
      }
      return [
      s.id,
      r2(x),
      r2(z),
      r2(s.k.h),
      (s.flags & mask) | (s.holding ? FLAG_HOLD : 0) | (now < s.protectedUntil ? FLAG_PROTECTED : 0) | (now < s.zapUntil ? FLAG_ZAPPED : 0),
      r2(s.k.speed),
      s.k.idx,
      ];
    });
    const p: SnapProj[] = this.projectiles.map((pr) => [pr.id, PROJECTILE_KIND_ID[pr.kind], r2(pr.x), r2(pr.z), r2(pr.y), pr.idx]);
    const o: SnapHazard[] = this.hazards.map((hz) => [hz.id, r2(hz.x), r2(hz.z), hz.idx]);
    const b: number[] = [];
    this.boxes.forEach((box, i) => {
      if (box.activeAt > now) b.push(i);
    });
    const c: number[] = [];
    this.coins.forEach((coin, i) => {
      if (coin.activeAt > now) c.push(i);
    });
    const w: number[] = [];
    this.works.forEach((wk, i) => {
      if (wk.downUntil > now) w.push(i);
    });
    this.broadcast({ t: 'snap', ts: Math.round(now), k, p, o, b, c, w, r: this.ranking }, true);
  }
}
