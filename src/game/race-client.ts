import { Camera, Vector3, type Mesh } from '@babylonjs/core';
import { getCharacter } from '../config/characters';
import { HOLDABLE, ITEMS, ITEM_LIST } from '../config/items';
import { getVehicle, type KartStats } from '../config/vehicles';
import { BLAST_RADIUS } from '../net/host-room';
import {
  FLAG_BOOST,
  FLAG_DRIFT_LEFT,
  FLAG_DRIFT_RIGHT,
  FLAG_HOLD,
  FLAG_PROTECTED,
  FLAG_SPIN,
  FLAG_ZAPPED,
  type HitCause,
  type ItemSlot,
  type RaceMsg,
  type SnapMsg,
  type StartMsg,
  type WarnKind,
} from '../net/protocol';
import type { Hud, MapDot } from '../ui/hud';
import { InputController } from './input';
import { aiInput, createKart, driftLevel, KART, stepKart, type KartState, type Obstacle } from './kart';
import { padLane, worksLane, worksPositions, type Track, type Works } from './track';
import { sound } from '../audio/sound';
import { Glide, RemoteClock } from './netsmooth';
import { PROJECTILE_KINDS, type KartView, type TireView, type World } from './world';

const SEND_INTERVAL = 0.05;
const ROLL_MS = 900;
/** Milisegundos que se adelanta la posición de los demás karts para compensar el retraso de la red. */
const LEAD_MS = 50;
/** Cuánto más rápido suena la música en la última vuelta. */
const LAST_LAP_RATE = 1.35;
/** Tamaño al que queda un vehículo mientras le dura el efecto del rayo. */
const ZAP_SCALE = 0.72;
/** En el último tramo de la invencibilidad la burbuja titila para avisar que se acaba. */
const PROTECT_ENDING_MS = 1500;
const ALERTS: Record<WarnKind, string> = {
  homing: '🎯 ¡Te persigue una llanta roja!',
  leader: '👑 ¡Te cae la llanta dorada!',
};

interface RemoteKart extends Obstacle {
  view: KartView;
  h: number;
  /** Suaviza su movimiento entre las posiciones que manda el anfitrión. */
  glide: Glide;
  flags: number;
  spinPhase: number;
  lean: number;
  charId: string;
  /** Tamaño actual (se encoge con el rayo). */
  scale: number;
  /** Índice de la muestra de pista más cercana (acelera la búsqueda). */
  idx: number;
}

interface FlyingTire {
  view: TireView;
  glide: Glide;
  /** Altura sobre el suelo: la que manda el anfitrión y la que se dibuja (suavizada). */
  ty: number;
  y: number;
  idx: number;
}

/**
 * Corre una carrera en un celular: física del kart propio, envío de su posición,
 * y dibujo de lo que manda el anfitrión (otros karts, llantas, aceite, cajas, monedas).
 */
export class RaceClient {
  readonly world: World;
  private readonly track: Track;
  private readonly laps: number;
  private readonly myId: string;
  private readonly myChar: string;
  private readonly stats: KartStats;
  private readonly own: KartState;
  private readonly ownView: KartView;
  private readonly remotes = new Map<string, RemoteKart>();
  /** La hora del anfitrión, para saber qué tan vieja es cada posición que llega. */
  private readonly clock = new RemoteClock();
  private readonly obstacles: RemoteKart[] = [];
  /** Nombre de cada corredor, para decir quién te pegó. */
  private readonly names = new Map<string, string>();
  /** Vallas de obra de la pista, y cuáles están tumbadas ahora. */
  private readonly works: Works[];
  private worksDown: ReadonlySet<number> = new Set();
  private readonly projectiles = new Map<number, FlyingTire>();
  private readonly hazards = new Map<number, Mesh>();
  private readonly incoming = new Map<number, WarnKind>();
  private readonly input: InputController;
  private readonly hud: Hud;
  private readonly send: (msg: unknown) => void;

  private phase: 'countdown' | 'race' = 'countdown';
  private countdownStart = performance.now();
  private lastCount = -1;
  private raceStart = 0;
  private finishTime = 0;
  private sendAcc = 0;
  private frame = 0;
  private rank = 1;
  private total = 1;
  private order: string[] = [];
  private slots: ItemSlot[] = [];
  private readonly rollUntil = new Map<number, number>();
  /** Id del poder que se está sosteniendo como escudo (o null). */
  private holdId: number | null = null;
  /** Hasta cuándo dura la protección del chontaduro (reloj local). */
  private protectedUntil = 0;
  private ownScale = 1;
  private camPos: Vector3 | null = null;
  private wasLookingBack = false;
  private fovExtra = 0;
  private bodyYaw = 0;
  private lastLapShown = 0;
  private lastThunder = 0;
  /** "Vuelta" en un circuito; "Tramo" en un recorrido de un solo sentido. */
  private lapWord = 'Vuelta';
  /** Último lugar anunciado (con la vuelta), para no repetirlo mientras se pasa por él. */
  private lastPlace = '';
  private autopilot = false;
  private devKey: ((e: KeyboardEvent) => void) | null = null;

  constructor(world: World, start: StartMsg, myId: string, hud: Hud, send: (msg: unknown) => void) {
    this.world = world;
    this.track = world.track;
    this.laps = start.laps;
    this.lapWord = this.track.open ? 'Tramo' : 'Vuelta';
    this.works = worksPositions(this.track);
    for (const g of start.grid) this.names.set(g.id, g.name);
    this.myId = myId;
    this.hud = hud;
    this.send = send;

    const mine = start.grid.find((g) => g.id === myId) ?? start.grid[0];
    const myChar = getCharacter(mine.charId);
    this.myChar = myChar.id;
    this.stats = getVehicle(mine.kartId).stats;
    this.own = createKart(this.track, mine.s, mine.lat);
    this.ownView = world.createKart(myChar, mine.kartId, null);

    for (const g of start.grid) {
      if (g.id === myId) continue;
      const k = createKart(this.track, g.s, g.lat);
      const ch = getCharacter(g.charId);
      const view = world.createKart(ch, g.kartId, g.name);
      const remote: RemoteKart = {
        view, x: k.x, z: k.z, h: k.h, glide: new Glide(k.x, k.z, k.h),
        flags: 0, spinPhase: 0, lean: 0, charId: ch.id, scale: 1, idx: k.idx,
      };
      this.remotes.set(g.id, remote);
      this.obstacles.push(remote);
    }
    this.total = start.grid.length;
    this.order = start.grid.map((g) => g.id);

    this.input = new InputController(hud.controls);
    this.input.onItemDown = () => this.onItemDown();
    this.input.onItemUp = () => this.onItemUp();
    hud.setLap(1, this.laps, this.lapWord);
    hud.setSlots([]);
    hud.setCoins(0);
    hud.setRacers(start.grid.map((g) => ({ id: g.id, name: g.name, charId: g.charId })));
    hud.setRanking(this.order, myId);
    // El mapa usa una de cada tres muestras de la pista: alcanza para dibujarla.
    hud.initMap(
      this.track.samples.filter((_, i) => i % 3 === 0),
      this.track.open,
      this.track.tunnels.map((tn) => [Math.ceil(tn.from / 3), Math.floor(tn.to / 3)]),
    );
    world.setBoxes(null);
    world.setCoins(null);
    world.setWorks(null);
    world.setStartLights(0);
    this.placeViews(0);

    if (import.meta.env.DEV) {
      // Solo en desarrollo: la tecla P activa el piloto automático para probar.
      this.devKey = (e: KeyboardEvent) => {
        if (e.code === 'KeyP') this.autopilot = !this.autopilot;
      };
      window.addEventListener('keydown', this.devKey);
      (window as unknown as { __ckRace?: RaceClient }).__ckRace = this;
    }
  }

  /** Estado para depurar en desarrollo. */
  debugState() {
    return {
      lap: this.own.lap,
      s: Math.round(this.own.s),
      lat: Math.round(this.own.lat * 10) / 10,
      speed: Math.round(this.own.speed * 10) / 10,
      rank: this.rank,
      total: this.total,
      coins: this.own.coins,
      items: this.slots.map((s) => `${s.item}x${s.charges}`),
      holding: this.holdId !== null,
      protected: performance.now() < this.protectedUntil,
      slow: Math.round(this.own.slowT * 10) / 10,
      incoming: [...this.incoming.values()],
      projectiles: [...this.projectiles.values()].map((p) => Math.round(p.ty * 10) / 10),
      hazards: this.hazards.size,
      remotes: this.remotes.size,
      spin: this.own.spinT > 0,
      boost: this.own.boostT > 0,
      drift: this.own.drift,
      finished: this.own.finished,
    };
  }

  handle(msg: RaceMsg): void {
    switch (msg.t) {
      case 'go':
        this.phase = 'race';
        this.raceStart = performance.now();
        this.world.setStartLights(0, true);
        this.hud.message('¡YA!', 900);
        sound.play('go');
        sound.music(this.track.def.id);
        break;
      case 'snap':
        this.applySnap(msg);
        break;
      case 'items': {
        this.slots = msg.slots;
        const until = performance.now() + ROLL_MS;
        for (const id of msg.rolled) this.rollUntil.set(id, until);
        if (msg.rolled.length > 0) sound.play('item_get');
        for (const id of [...this.rollUntil.keys()]) {
          if (!msg.slots.some((s) => s.id === id)) this.rollUntil.delete(id);
        }
        // Si el poder que se sostenía ya no es el primero (se gastó como escudo), se suelta.
        if (this.holdId !== null && msg.slots[0]?.id !== this.holdId) this.holdId = null;
        break;
      }
      case 'coins':
        // Las monedas las lleva el anfitrión; aquí solo cambian la velocidad máxima.
        if (msg.n > this.own.coins) sound.play('coin');
        this.own.coins = msg.n;
        this.hud.setCoins(msg.n);
        break;
      case 'hit': {
        this.own.spinT = KART.spinTime;
        this.own.speed *= 0.25;
        this.own.drift = 0;
        this.own.driftT = 0;
        // Se dice con qué te pegaron y quién fue (lo que pegó también se ve rebotar sobre el kart).
        const who = msg.from ? this.names.get(msg.from) : undefined;
        const text: Record<HitCause, string> = {
          tire: who ? `🛞 ¡Te pegó la llanta de ${who}!` : '🛞 ¡Te pegó una llanta!',
          homing: who ? `🎯 ¡La llanta roja de ${who}!` : '🎯 ¡Te alcanzó la llanta roja!',
          leader: '👑 ¡Te pegó la llanta dorada!',
          blast: '💥 ¡Te alcanzó la onda de la dorada!',
          oil: who ? `🛢️ ¡Pisaste el aceite de ${who}!` : '🛢️ ¡Pisaste tu propio aceite!',
          ram: who ? `🛡️ ¡Te embistió ${who}!` : '🛡️ ¡Te embistieron!',
          works: '🚧 ¡Chocaste con la obra!',
        };
        this.hud.message(text[msg.by] ?? '¡Auch!', 1700, false);
        sound.play(msg.by === 'works' ? 'crash' : 'hit');
        if (navigator.vibrate) navigator.vibrate(120);
        break;
      }
      case 'toss': {
        const view = msg.id === this.myId ? this.ownView : this.remotes.get(msg.id)?.view;
        if (view) this.world.coinToss(view);
        if (msg.id === this.myId) sound.play('coin_toss');
        break;
      }
      case 'boost':
        this.own.boostT = msg.dur;
        sound.play('turbo');
        break;
      case 'zap':
        // El anfitrión solo manda el rayo a quien NO está protegido. Si llega, la protección ya terminó:
        // se apaga aquí también para que nunca se vea "Invencible" y "Lento" al mismo tiempo.
        this.protectedUntil = 0;
        this.own.slowT = msg.dur;
        this.own.boostT = 0;
        this.holdId = null;
        this.hud.message('⚡ ¡Te cayó el rayo!', 1400, false);
        sound.play('bolt');
        if (navigator.vibrate) navigator.vibrate([80, 40, 80]);
        break;
      case 'protect':
        this.protectedUntil = performance.now() + msg.dur * 1000;
        this.own.slowT = 0;
        this.hud.message('✨ ¡Invencible!', 1000, false);
        sound.play('protect');
        break;
      case 'warn':
        this.incoming.set(msg.id, msg.kind);
        sound.play('alert');
        if (navigator.vibrate) navigator.vibrate([60, 60, 60]);
        break;
      case 'blocked':
        this.hud.message('🛡️ ¡Bloqueada!', 900, false);
        sound.play('block');
        break;
      case 'fx': {
        // Lo que pasa cerca se oye; lo que pasa lejos, cada vez menos.
        const dist = Math.hypot(msg.x - this.own.x, msg.z - this.own.z);
        const near = Math.max(0, 1 - dist / 70);
        if (msg.kind === 'hit') {
          this.world.impact(msg.x, msg.z, msg.i, msg.by);
          // (Mi propio golpe ya sonó con el aviso que me llega a mí.)
          if (dist > 3) sound.play(msg.by === 'works' ? 'crash' : 'hit', near * 0.6);
        } else if (msg.kind === 'blast') {
          this.world.blast(msg.x, msg.z, msg.i, BLAST_RADIUS);
          sound.play('explosion', 0.35 + near * 0.65);
        } else if (msg.kind === 'bolt') {
          this.world.bolt(msg.x, msg.z, msg.i);
          this.hud.flash();
          // Caen varios rayos a la vez (uno por corredor): el trueno suena una sola vez.
          const now = performance.now();
          if (now - this.lastThunder > 400 && this.own.slowT <= 0) sound.play('bolt', 0.6);
          this.lastThunder = now;
        } else {
          this.world.blast(msg.x, msg.z, msg.i, 3, '#e2e8f0');
          sound.play('block', near * 0.7);
        }
        break;
      }
    }
  }

  // ------------------------------------------------------------ poderes

  /**
   * Al presionar: los poderes normales se usan de una vez; las llantas se sostienen
   * detrás como escudo y se lanzan al soltar.
   */
  private onItemDown(): void {
    const first = this.slots[0];
    if (this.phase !== 'race' || !first || this.own.finished) return;
    if (performance.now() < (this.rollUntil.get(first.id) ?? 0)) return;
    if (HOLDABLE.includes(first.item)) {
      this.holdId = first.id;
      this.send({ t: 'hold', on: true });
    } else {
      this.send({ t: 'use' });
      // Los demás poderes suenan cuando el anfitrión confirma su efecto (turbo, rayo, protección, monedas).
      if (first.item === 'leader') sound.play('throw');
      else if (first.item === 'oil') sound.play('oil');
    }
  }

  private onItemUp(): void {
    if (this.holdId === null) return;
    const stillThere = this.slots[0]?.id === this.holdId;
    this.holdId = null;
    // Con freno o flecha abajo, la llanta sale hacia atrás.
    if (stillThere && this.phase === 'race') {
      this.send({ t: 'use', back: this.input.isBack() });
      sound.play('throw');
    } else {
      this.send({ t: 'hold', on: false });
    }
  }

  // ------------------------------------------------------------ red

  private applySnap(msg: SnapMsg): void {
    // Cada foto viene con la hora del anfitrión: con eso se sabe qué tan vieja es cada posición.
    this.clock.mark(msg.ts, performance.now());
    const seen = new Set<string>();
    for (const [id, x, z, h, flags, v, idx] of msg.k) {
      if (id === this.myId) continue;
      const r = this.remotes.get(id);
      if (!r) continue;
      seen.add(id);
      r.glide.set(x, z, h, v, msg.ts);
      r.flags = flags;
      // El anfitrión dice en qué tramo de la pista va: en un cruce, eso decide si se dibuja en el puente o en el túnel.
      r.idx = idx;
    }
    for (const [id, r] of this.remotes) {
      if (!seen.has(id)) {
        r.view.dispose();
        this.remotes.delete(id);
        const i = this.obstacles.indexOf(r);
        if (i >= 0) this.obstacles.splice(i, 1);
      }
    }

    const liveP = new Set<number>();
    for (const [id, kind, x, z, y, idx] of msg.p) {
      liveP.add(id);
      let p = this.projectiles.get(id);
      if (!p) {
        const view = this.world.createProjectile(PROJECTILE_KINDS[kind] ?? 'straight');
        view.root.position.set(x, this.track.surfaceAt(x, z, idx), z);
        p = { view, glide: new Glide(x, z), ty: y, y, idx };
        this.projectiles.set(id, p);
      }
      p.glide.track(x, z, msg.ts);
      p.ty = y;
      p.idx = idx;
    }
    for (const [id, p] of this.projectiles) {
      if (!liveP.has(id)) {
        p.view.root.dispose();
        this.projectiles.delete(id);
      }
    }
    // La alerta se apaga cuando la llanta que venía ya no existe.
    for (const id of [...this.incoming.keys()]) {
      if (!liveP.has(id)) this.incoming.delete(id);
    }

    const liveH = new Set<number>();
    for (const [id, x, z, idx] of msg.o) {
      liveH.add(id);
      if (!this.hazards.has(id)) this.hazards.set(id, this.world.createHazard(x, z, id, idx));
    }
    for (const [id, mesh] of this.hazards) {
      if (!liveH.has(id)) {
        mesh.dispose();
        this.hazards.delete(id);
      }
    }

    this.world.setBoxes(new Set(msg.b));
    this.worksDown = new Set(msg.w);
    this.world.setWorks(this.worksDown);
    this.world.setCoins(new Set(msg.c));

    this.order = msg.r;
    const idx = msg.r.indexOf(this.myId);
    if (idx >= 0) this.rank = idx + 1;
    this.total = msg.r.length;
  }

  // ------------------------------------------------------------ por cuadro

  update(dt: number): void {
    const now = performance.now();
    this.input.update(dt);
    this.frame++;

    if (this.phase === 'countdown') {
      const left = 3 - Math.floor((now - this.countdownStart) / 1000);
      if (left !== this.lastCount && left > 0) {
        this.lastCount = left;
        this.hud.message(String(left), 900);
        sound.play('countdown');
        this.world.setStartLights(4 - left);
      }
    } else {
      const wasFinished = this.own.finished;
      const autoLane = worksLane(this.track, this.works, this.own.s, padLane(this.track, this.own.s, 0), this.worksDown);
      const input = this.own.finished
        ? { ...aiInput(this.own, this.track, autoLane), throttle: 0.6 }
        : this.autopilot
          ? aiInput(this.own, this.track, autoLane)
          : { throttle: this.input.throttle, steer: this.input.steer, drift: this.input.drift };
      // Los demás karts son obstáculos: no se pueden atravesar.
      // Con el chontaduro activo es al revés: mi kart sigue derecho y el que se atraviese sale golpeado.
      this.own.invincible = now < this.protectedUntil;
      const padBefore = this.own.pad;
      stepKart(this.own, input, this.stats, dt, this.track, this.laps, this.obstacles);
      // Aviso al entrar a unas flechas de la carretera.
      if (this.own.pad !== padBefore && this.own.pad !== 0 && !wasFinished) {
        if (this.own.pad > 0) {
          this.hud.message('⏫ ¡Impulso!', 600, false);
          sound.play('boost_pad');
        } else {
          this.hud.message('⏬ ¡Flechas rojas!', 800, false);
          sound.play('slow_pad');
          if (navigator.vibrate) navigator.vibrate(60);
        }
      }
      if (!wasFinished && this.own.finished) {
        this.finishTime = now - this.raceStart;
        this.holdId = null;
        this.hud.message(`¡Llegaste ${this.rank}°!`, 0);
        sound.musicRate(1);
        sound.duck(4500, 0.25);
        sound.play('finish');
      } else if (!this.own.finished && this.own.lap > 1 && this.own.lap > this.lastLapShown) {
        // En un circuito se avisa la última vuelta; en un recorrido por tramos, cada tramo nuevo con su nombre.
        this.lastLapShown = this.own.lap;
        const section = this.track.def.route?.sections[this.own.lap - 1];
        const last = this.own.lap === this.laps;
        if (section) this.hud.message(last ? `¡Último tramo! ${section}` : `Tramo ${this.own.lap}: ${section}`, 1800, false);
        else if (last) this.hud.message('¡Última vuelta!', 1500, false);
        if (last) {
          // En la última vuelta (o el último tramo) suena la fanfarria y la música se acelera.
          sound.duck(2400);
          sound.play('last_lap');
          sound.musicRate(LAST_LAP_RATE);
        } else {
          sound.play('section');
        }
      }
      this.sendAcc += dt;
      if (this.sendAcc >= SEND_INTERVAL) {
        this.sendAcc = 0;
        const k = this.own;
        const flags =
          (k.spinT > 0 ? FLAG_SPIN : 0) |
          (k.boostT > 0 ? FLAG_BOOST : 0) |
          (k.drift < 0 ? FLAG_DRIFT_LEFT : 0) |
          (k.drift > 0 ? FLAG_DRIFT_RIGHT : 0);
        this.send({
          t: 'state', x: round(k.x), z: round(k.z), h: round(k.h), v: round(k.speed), lap: k.lap, s: round(k.s), fin: k.finished, f: flags,
          ts: Math.round(performance.now()),
        });
      }
    }

    this.placeViews(dt);
    this.updateHud(now);
  }

  private updateHud(now: number): void {
    const hud = this.hud;
    hud.setRank(this.rank, this.total);
    hud.setLap(this.own.lap, this.laps, this.lapWord);
    if (this.phase === 'race') hud.setTime(this.own.finished ? this.finishTime : now - this.raceStart);
    hud.setDrift(this.own.drift !== 0 ? driftLevel(this.own.driftT) : -1);
    hud.setSlots(
      this.slots.map((s, i) => {
        if (now < (this.rollUntil.get(s.id) ?? 0)) {
          const fake = ITEM_LIST[(Math.floor(now / 90) + i * 3) % ITEM_LIST.length];
          return { icon: ITEMS[fake].icon, charges: 0, rolling: true };
        }
        return { icon: ITEMS[s.item].icon, charges: s.charges, rolling: false };
      }),
      this.holdId !== null,
    );
    hud.setRanking(this.order, this.myId);

    if (now < this.protectedUntil) hud.setStatus('protected', Math.ceil((this.protectedUntil - now) / 1000));
    else if (this.own.slowT > 0) hud.setStatus('zapped', Math.ceil(this.own.slowT));
    else hud.setStatus('');

    // Al acercarse a un lugar emblemático, se anuncia su nombre una vez por vuelta.
    if (this.phase === 'race' && !this.own.finished) {
      const L = this.track.length;
      for (const lm of this.world.landmarks) {
        const ahead = (((lm.s - this.own.s) % L) + L) % L;
        if (ahead > 42) continue;
        const key = `${lm.name}|${this.own.lap}`;
        if (key !== this.lastPlace) {
          this.lastPlace = key;
          hud.place(lm.name);
        }
        break;
      }
    }

    // La dorada manda sobre la roja si vienen las dos.
    let alert = '';
    for (const kind of this.incoming.values()) {
      if (kind === 'leader' || alert === '') alert = ALERTS[kind];
    }
    hud.setAlert(alert);

    // El mapa se redibuja cada tres cuadros: es suficiente y cuesta menos.
    if (this.frame % 3 === 0) {
      const dots: MapDot[] = [];
      for (const r of this.remotes.values()) dots.push({ x: r.x, z: r.z, charId: r.charId, me: false });
      dots.push({ x: this.own.x, z: this.own.z, charId: this.myChar, me: true });
      hud.drawMap(dots);
    }
  }

  private placeViews(dt: number): void {
    const world = this.world;
    const k = this.own;
    const v = this.ownView;
    const now = performance.now();

    // Kart propio.
    const y = world.placeKart(v, k.x, k.z, k.h, k.s);
    const yawTarget = k.spinT > 0 ? 0 : k.drift * 0.2;
    this.bodyYaw += (yawTarget - this.bodyYaw) * Math.min(1, dt * 6);
    v.body.rotation.y = k.spinT > 0 ? k.spinT * 14 : this.bodyYaw;
    v.body.rotation.z = -this.bodyYaw * 0.3;
    v.flame.isVisible = k.boostT > 0;
    v.flame.scaling.y = 0.8 + Math.random() * 0.5;
    v.shield.isVisible = this.holdId !== null;
    for (const pivot of v.steer) pivot.rotation.y = this.input.steer * 0.42;
    world.setSparks(v, k.drift !== 0 ? driftLevel(k.driftT) : -1);
    world.setProtected(v, now < this.protectedUntil, this.protectedUntil - now < PROTECT_ENDING_MS);
    // Con el rayo el vehículo se encoge mientras anda lento.
    this.ownScale += ((k.slowT > 0 ? ZAP_SCALE : 1) - this.ownScale) * Math.min(1, dt * 8);
    v.root.scaling.setAll(this.ownScale);

    // Los demás karts: entre una posición y otra del anfitrión siguen avanzando a su velocidad,
    // y las correcciones se hacen poco a poco. Así no se ven a tirones aunque la red llegue dispareja.
    const hostNow = this.clock.ready ? this.clock.now(performance.now()) + LEAD_MS : NaN;
    for (const r of this.remotes.values()) {
      r.glide.step(hostNow, dt);
      r.x = r.glide.x;
      r.z = r.glide.z;
      r.h = r.glide.h;
      const near = this.track.nearest(r.x, r.z, r.idx);
      r.idx = near.idx;
      world.placeKart(r.view, r.x, r.z, r.h, near.s);
      if (r.flags & FLAG_SPIN) r.spinPhase += dt * 14;
      else r.spinPhase = 0;
      const drift = r.flags & FLAG_DRIFT_LEFT ? -1 : r.flags & FLAG_DRIFT_RIGHT ? 1 : 0;
      r.lean += (drift * 0.2 - r.lean) * Math.min(1, dt * 6);
      r.view.body.rotation.y = r.spinPhase > 0 ? r.spinPhase : r.lean;
      r.view.body.rotation.z = -r.lean * 0.3;
      r.view.flame.isVisible = (r.flags & FLAG_BOOST) !== 0;
      r.view.shield.isVisible = (r.flags & FLAG_HOLD) !== 0;
      world.setSparks(r.view, drift !== 0 ? 0 : -1);
      world.setProtected(r.view, (r.flags & FLAG_PROTECTED) !== 0);
      r.scale += ((r.flags & FLAG_ZAPPED ? ZAP_SCALE : 1) - r.scale) * Math.min(1, dt * 8);
      r.view.root.scaling.setAll(r.scale);
      // Un kart pegado a la cámara taparía toda la pista: se oculta mientras esté ahí
      // (pasa sobre todo en la parrilla de salida, con el que arranca justo detrás).
      if (this.camPos) {
        const dx = r.x - this.camPos.x;
        const dz = r.z - this.camPos.z;
        const d2 = dx * dx + dz * dz;
        r.view.root.setEnabled(d2 > 30);
        if (r.view.label) r.view.label.isVisible = d2 > 81;
      }
    }

    // Llantas.
    const pa = 1 - Math.exp(-20 * dt);
    for (const p of this.projectiles.values()) {
      // La sombra se queda en el suelo y la llanta sube: así se nota cuando va por el aire.
      const pos = p.view.root.position;
      p.glide.step(hostNow, dt);
      pos.x = p.glide.x;
      pos.z = p.glide.z;
      pos.y = this.track.surfaceAt(pos.x, pos.z, p.idx);
      p.idx = this.track.lastIdx;
      p.y += (p.ty - p.y) * pa;
      p.view.lift.position.y = p.y;
      p.view.lift.rotation.y += dt * (p.y > 1 ? 16 : 9);
    }

    this.placeCamera(dt, y);
  }

  /** Cámara detrás del kart; con el botón de mirar atrás, se pone delante y mira hacia atrás. */
  private placeCamera(dt: number, y: number): void {
    const world = this.world;
    const k = this.own;
    const lift = this.ownView.camLift;
    const back = this.input.lookBack && this.phase === 'race';
    const camH = k.h - k.slip * 0.4;
    // Mirando atrás, la cámara cambia de lado: queda delante del kart, apuntando hacia atrás.
    const dir = back ? -1 : 1;
    const fx = Math.sin(camH) * dir;
    const fz = Math.cos(camH) * dir;
    const desired = new Vector3(k.x - fx * (9.4 + lift), y + 4.3 + lift, k.z - fz * (9.4 + lift));
    // Al cambiar de vista no hay transición: la cámara salta de una vez.
    if (!this.camPos || dt === 0 || back !== this.wasLookingBack) this.camPos = desired.clone();
    else this.camPos = Vector3.Lerp(this.camPos, desired, 1 - Math.exp(-6 * dt));
    this.wasLookingBack = back;
    const floor = this.track.surfaceAt(this.camPos.x, this.camPos.z, k.idx) + 1.8;
    if (this.camPos.y < floor) this.camPos.y = floor;

    const cam = world.camera;
    // En vertical se fija el ancho de visión para que la pista no se vea tan angosta.
    const eng = world.scene.getEngine();
    const portrait = eng.getRenderHeight() > eng.getRenderWidth();
    this.fovExtra += ((k.boostT > 0 ? 0.14 : 0) - this.fovExtra) * Math.min(1, dt * 5);
    cam.fovMode = portrait ? Camera.FOVMODE_HORIZONTAL_FIXED : Camera.FOVMODE_VERTICAL_FIXED;
    cam.fov = (portrait ? 1.35 : 1.0) + this.fovExtra;
    cam.position.copyFrom(this.camPos);
    cam.setTarget(new Vector3(k.x + fx * 5, y + 1.3 + lift * 0.6, k.z + fz * 5));
  }

  /** Quita de la pista lo que puso esta carrera. El mundo se conserva. */
  dispose(): void {
    if (this.devKey) window.removeEventListener('keydown', this.devKey);
    this.input.dispose();
    this.ownView.dispose();
    for (const r of this.remotes.values()) r.view.dispose();
    for (const p of this.projectiles.values()) p.view.root.dispose();
    for (const h of this.hazards.values()) h.dispose();
    this.remotes.clear();
    this.obstacles.length = 0;
    this.projectiles.clear();
    this.hazards.clear();
    this.world.setBoxes(null);
    this.world.setCoins(null);
    this.world.setWorks(null);
    sound.music(null);
    this.world.setStartLights(0);
  }
}

function round(v: number): number {
  return Math.round(v * 100) / 100;
}
