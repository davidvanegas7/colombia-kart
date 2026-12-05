import { sound } from '../audio/sound';
import { getCharacter } from '../config/characters';
import { COIN_ICON, MAX_COINS } from '../config/items';
import { pilotArt } from './art';

export interface SlotView {
  icon: string;
  charges: number;
  rolling: boolean;
}

export interface MapDot {
  x: number;
  z: number;
  /** Piloto que va en ese punto. */
  charId: string;
  me: boolean;
}

/** Un corredor, para la lista de posiciones y el mapa. */
export interface Racer {
  id: string;
  name: string;
  charId: string;
}

const DRIFT_LABELS = ['Derrapando…', '¡Miniturbo listo!', '¡Súper turbo listo!'];

/** Información en pantalla durante la carrera (posición, vuelta, poderes, monedas, mapa, avisos). */
export class Hud {
  readonly el: HTMLElement;
  readonly controls: HTMLElement;
  private rankEl: HTMLElement;
  private lapEl: HTMLElement;
  private coinsEl: HTMLElement;
  private timeEl: HTMLElement;
  private slotEls: HTMLElement[];
  private touchItemEl: HTMLElement | null;
  private driftEl: HTMLElement;
  private alertEl: HTMLElement;
  private statusEl: HTMLElement;
  private placeEl: HTMLElement;
  private placeTimer = 0;
  private ranksEl: HTMLElement;
  private flashEl: HTMLElement;
  private msgEl: HTMLElement;
  private mapCanvas: HTMLCanvasElement;
  private mapBase: HTMLCanvasElement | null = null;
  private mapFit = { scale: 1, ox: 0, oz: 0, size: 0 };
  /** Retratos de los pilotos, ya listos para dibujarlos en el mapa. */
  private readonly faces = new Map<string, HTMLImageElement>();
  private racers = new Map<string, Racer>();
  private msgTimer = 0;
  private last: Record<string, string> = {};

  constructor(container: HTMLElement, isTouch: boolean) {
    container.innerHTML = `
      <div class="hud ${isTouch ? 'touch' : ''}">
        <div class="hud-flash" data-flash></div>
        <div class="hud-top">
          <div class="hud-left">
            <div class="hud-rank" data-rank>–</div>
            <div class="chip" data-lap></div>
            <div class="chip hud-coins" data-coins>${COIN_ICON}<span>0</span></div>
          </div>
          <div class="hud-center">
            <div class="hud-clock">
              <div class="chip hud-time" data-time>0:00.0</div>
              <button class="chip hud-sound" data-sound type="button"></button>
            </div>
            <div class="hud-alert" data-alert></div>
            <div class="hud-status" data-status></div>
            <div class="hud-place" data-place></div>
          </div>
          <div class="hud-right">
            <div class="hud-items">
              <div class="slot slot-main empty" data-slot><span class="icon"></span><span class="charges"></span></div>
              <div class="slot slot-next empty" data-slot><span class="icon"></span><span class="charges"></span></div>
            </div>
            <ol class="hud-ranks" data-ranks aria-label="Posiciones"></ol>
          </div>
        </div>
        <canvas class="hud-map" data-map aria-label="Mapa del circuito"></canvas>
        <div class="hud-msg" data-msg></div>
        <div class="hud-drift" data-drift></div>
        ${
          isTouch
            ? `<div class="hud-controls" data-controls>
                <div class="pad-left">
                  <button class="ctl" data-control="left" aria-label="Izquierda">◀</button>
                  <button class="ctl" data-control="right" aria-label="Derecha">▶</button>
                </div>
                <div class="pad-right">
                  <button class="ctl ctl-small" data-control="rear" aria-label="Mirar atrás">Atrás</button>
                  <button class="ctl ctl-small" data-control="brake" aria-label="Frenar">Freno</button>
                  <button class="ctl ctl-drift" data-control="drift" aria-label="Derrapar">Derrape</button>
                  <button class="ctl ctl-item" data-control="item" aria-label="Usar poder"><span class="icon" data-touch-item></span></button>
                </div>
              </div>`
            : `<div class="hud-hint"><b>Flechas</b> manejar · <b>Shift</b> derrapar · <b>Espacio</b> poder (mantén para escudo, con <b>↓</b> hacia atrás) · <b>C</b> mirar atrás</div>`
        }
      </div>`;
    const q = (sel: string) => container.querySelector(sel) as HTMLElement;
    this.el = q('.hud');
    sound.bindToggle(q('[data-sound]'));
    this.controls = q('[data-controls]') ?? this.el;
    this.rankEl = q('[data-rank]');
    this.lapEl = q('[data-lap]');
    this.coinsEl = q('[data-coins]');
    this.timeEl = q('[data-time]');
    this.slotEls = [...container.querySelectorAll<HTMLElement>('[data-slot]')];
    this.touchItemEl = container.querySelector('[data-touch-item]');
    this.driftEl = q('[data-drift]');
    this.alertEl = q('[data-alert]');
    this.statusEl = q('[data-status]');
    this.placeEl = q('[data-place]');
    this.ranksEl = q('[data-ranks]');
    this.flashEl = q('[data-flash]');
    this.msgEl = q('[data-msg]');
    this.mapCanvas = container.querySelector('[data-map]') as HTMLCanvasElement;
  }

  private set(key: string, value: string, apply: () => void): void {
    if (this.last[key] === value) return;
    this.last[key] = value;
    apply();
  }

  setRank(rank: number, total: number): void {
    this.set('rank', `${rank}/${total}`, () => {
      this.rankEl.innerHTML = `${rank}<sup>°</sup><small>/${total}</small>`;
    });
  }

  /** @param word "Vuelta" en un circuito; "Tramo" en un recorrido de un solo sentido */
  setLap(lap: number, laps: number, word = 'Vuelta'): void {
    const shown = Math.min(Math.max(lap, 1), laps);
    this.set('lap', `${word} ${shown}/${laps}`, () => {
      this.lapEl.textContent = `${word} ${shown}/${laps}`;
    });
  }

  setTime(ms: number): void {
    const text = formatTime(ms);
    this.set('time', text, () => {
      this.timeEl.textContent = text;
    });
  }

  /** Monedas que lleva el jugador. */
  setCoins(n: number): void {
    this.set('coins', String(n), () => {
      (this.coinsEl.querySelector('span') as HTMLElement).textContent = `${n}/${MAX_COINS}`;
      this.coinsEl.classList.toggle('full', n >= MAX_COINS);
      this.coinsEl.classList.remove('bump');
      // Reinicia la animación del contador.
      void this.coinsEl.offsetWidth;
      this.coinsEl.classList.add('bump');
    });
  }

  /** Poderes guardados: el primero es el que se usa; el segundo queda en espera. */
  setSlots(slots: SlotView[], holding = false): void {
    this.slotEls.forEach((el, i) => {
      const s = slots[i];
      const key = s ? `${s.icon}|${s.charges}|${s.rolling}|${i === 0 && holding}` : '';
      this.set(`slot${i}`, key, () => {
        (el.querySelector('.icon') as HTMLElement).innerHTML = s?.icon ?? '';
        (el.querySelector('.charges') as HTMLElement).textContent = s && s.charges > 1 ? `×${s.charges}` : '';
        el.classList.toggle('rolling', !!s?.rolling);
        el.classList.toggle('empty', !s);
        el.classList.toggle('holding', i === 0 && holding);
        if (i === 0 && this.touchItemEl) this.touchItemEl.innerHTML = s?.icon ?? '';
      });
    });
  }

  /** Indicador del derrape: -1 oculto, 0 derrapando, 1 miniturbo, 2 súper turbo. */
  setDrift(level: number): void {
    this.set('drift', String(level), () => {
      this.driftEl.className = `hud-drift${level >= 0 ? ` show l${level}` : ''}`;
      if (level >= 0) this.driftEl.textContent = DRIFT_LABELS[level];
    });
  }

  /** Alerta fija mientras una llanta viene por ti. Con texto vacío se oculta. */
  setAlert(text: string): void {
    this.set('alert', text, () => {
      this.alertEl.textContent = text;
      this.alertEl.classList.toggle('show', text !== '');
    });
  }

  /** Estado del jugador: invencible, golpeado por el rayo, o nada. */
  setStatus(kind: 'protected' | 'zapped' | '', seconds = 0): void {
    const text = kind === 'protected' ? `✨ Invencible ${seconds}s` : kind === 'zapped' ? `⚡ Lento ${seconds}s` : '';
    this.set('status', `${kind}|${text}`, () => {
      this.statusEl.textContent = text;
      this.statusEl.className = `hud-status${kind ? ` show ${kind}` : ''}`;
    });
  }

  /** Anuncia el lugar emblemático al que se está llegando. */
  place(name: string): void {
    window.clearTimeout(this.placeTimer);
    this.placeEl.textContent = `📍 ${name}`;
    this.placeEl.classList.add('show');
    this.placeTimer = window.setTimeout(() => this.placeEl.classList.remove('show'), 3600);
  }

  /** Destello de pantalla (cae un rayo). */
  flash(): void {
    this.flashEl.classList.remove('on');
    void this.flashEl.offsetWidth;
    this.flashEl.classList.add('on');
  }

  message(text: string, ms = 1200, big = true): void {
    window.clearTimeout(this.msgTimer);
    this.msgEl.textContent = text;
    this.msgEl.classList.toggle('big', big);
    this.msgEl.classList.add('show');
    if (ms > 0) this.msgTimer = window.setTimeout(() => this.msgEl.classList.remove('show'), ms);
  }

  // ------------------------------------------------------------ posiciones

  /** Registra los corredores: con esto se arman la lista de posiciones y los retratos del mapa. */
  setRacers(racers: Racer[]): void {
    this.racers = new Map(racers.map((r) => [r.id, r]));
    // Con muchos corredores la lista de posiciones se hace más compacta.
    this.ranksEl.classList.toggle('many', racers.length > 6);
    for (const r of racers) {
      if (this.faces.has(r.charId)) continue;
      const svg = pilotArt(getCharacter(r.charId), true);
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      this.faces.set(r.charId, img);
    }
  }

  /** Lista de posiciones: quién va en cada puesto, con su piloto. */
  setRanking(order: string[], myId: string): void {
    this.set('ranks', order.join(','), () => {
      this.ranksEl.innerHTML = order
        .map((id, i) => {
          const r = this.racers.get(id);
          if (!r) return '';
          return `<li class="${id === myId ? 'me' : ''}"><b>${i + 1}</b>${pilotArt(getCharacter(r.charId))}<span>${escapeHtml(r.name)}</span></li>`;
        })
        .join('');
    });
  }

  // ------------------------------------------------------------ mapa

  /**
   * Prepara el mapa del circuito: se dibuja una sola vez y luego solo se mueven los corredores.
   * @param open recorrido de un solo sentido: no se cierra, y se marca la meta al final
   * @param tunnels tramos que van bajo tierra, como rangos de índices de `points`: se pintan en gris
   */
  initMap(points: { x: number; z: number }[], open = false, tunnels: [number, number][] = []): void {
    const css = this.mapCanvas.clientWidth || 120;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = Math.round(css * dpr);
    this.mapCanvas.width = size;
    this.mapCanvas.height = size;

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of points) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    }
    const pad = size * 0.15;
    const scale = (size - pad * 2) / Math.max(maxX - minX, maxZ - minZ);
    this.mapFit = {
      scale,
      ox: size / 2 - ((minX + maxX) / 2) * scale,
      oz: size / 2 + ((minZ + maxZ) / 2) * scale,
      size,
    };

    const base = document.createElement('canvas');
    base.width = size;
    base.height = size;
    const ctx = base.getContext('2d');
    if (!ctx) return;
    const path = () => {
      ctx.beginPath();
      points.forEach((p, i) => {
        const [x, y] = this.toMap(p.x, p.z);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      if (!open) ctx.closePath();
    };
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    path();
    ctx.strokeStyle = 'rgba(7, 20, 51, 0.85)';
    ctx.lineWidth = size * 0.085;
    ctx.stroke();
    path();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = size * 0.045;
    ctx.stroke();
    // Los túneles se pintan en gris: se nota por dónde se va bajo tierra.
    for (const [from, to] of tunnels) {
      ctx.beginPath();
      for (let i = from; i <= to && i < points.length; i++) {
        const [x, y] = this.toMap(points[i].x, points[i].z);
        if (i === from) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineCap = 'butt';
      ctx.strokeStyle = '#8d99ae';
      ctx.lineWidth = size * 0.045;
      ctx.stroke();
      ctx.lineCap = 'round';
    }
    // Línea de salida (y, en un recorrido abierto, la meta al otro extremo).
    const mark = (a: number, b: number, color: string) => {
      const [x0, y0] = this.toMap(points[a].x, points[a].z);
      const [x1, y1] = this.toMap(points[b].x, points[b].z);
      const len = Math.hypot(x1 - x0, y1 - y0) || 1;
      const nx = (-(y1 - y0) / len) * size * 0.05;
      const ny = ((x1 - x0) / len) * size * 0.05;
      ctx.beginPath();
      ctx.moveTo(x0 - nx, y0 - ny);
      ctx.lineTo(x0 + nx, y0 + ny);
      ctx.strokeStyle = color;
      ctx.lineWidth = size * 0.03;
      ctx.stroke();
    };
    if (points.length > 1) {
      mark(0, 1, '#fcd116');
      if (open) mark(points.length - 1, points.length - 2, '#ce1126');
    }
    this.mapBase = base;
  }

  private toMap(x: number, z: number): [number, number] {
    const f = this.mapFit;
    return [f.ox + x * f.scale, f.oz - z * f.scale];
  }

  /**
   * Dibuja dónde va cada corredor, con la cara de su piloto. El último de la lista queda encima.
   */
  drawMap(dots: MapDot[]): void {
    const ctx = this.mapCanvas.getContext('2d');
    if (!ctx || !this.mapBase) return;
    const size = this.mapFit.size;
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(this.mapBase, 0, 0);
    for (const d of dots) {
      const [x, y] = this.toMap(d.x, d.z);
      const r = size * (d.me ? 0.085 : 0.066);
      const ch = getCharacter(d.charId);
      // Fondo del color del piloto y encima su retrato (sombrero y cara).
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = ch.color;
      ctx.fill();
      const face = this.faces.get(d.charId);
      if (face && face.complete && face.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(face, 13, 2, 54, 54, x - r, y - r, r * 2, r * 2);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.lineWidth = size * (d.me ? 0.024 : 0.014);
      ctx.strokeStyle = d.me ? '#fcd116' : '#ffffff';
      ctx.stroke();
    }
  }

  dispose(): void {
    window.clearTimeout(this.msgTimer);
    window.clearTimeout(this.placeTimer);
  }
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}

export function formatTime(ms: number): string {
  const total = Math.max(0, ms) / 1000;
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
