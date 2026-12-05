/**
 * Sonido del juego: la música de cada pista y los efectos (poderes, golpes, monedas, avisos).
 *
 * Los archivos están en public/audio y se generan con `npm run audio` (ver scripts/generate-audio.mjs).
 * Si falta alguno, simplemente no suena: el juego sigue igual.
 *
 * Los navegadores no dejan sonar nada hasta que la persona toca la pantalla o una tecla, así que
 * todo arranca con el primer toque.
 */

export type Sfx =
  | 'countdown'
  | 'go'
  | 'item_get'
  | 'throw'
  | 'turbo'
  | 'oil'
  | 'coin'
  | 'coin_toss'
  | 'hit'
  | 'crash'
  | 'bolt'
  | 'protect'
  | 'block'
  | 'boost_pad'
  | 'slow_pad'
  | 'alert'
  | 'explosion'
  | 'section'
  | 'last_lap'
  | 'finish';

export const SFX: readonly Sfx[] = [
  'countdown', 'go', 'item_get', 'throw', 'turbo', 'oil', 'coin', 'coin_toss', 'hit', 'crash', 'bolt', 'protect',
  'block', 'boost_pad', 'slow_pad', 'alert', 'explosion', 'section', 'last_lap', 'finish',
];

/** Qué tan fuerte suena cada efecto respecto a los demás (1 = normal). */
const LEVEL: Partial<Record<Sfx, number>> = {
  countdown: 0.7,
  go: 0.55,
  coin: 0.6,
  boost_pad: 0.65,
  slow_pad: 0.55,
  section: 0.9,
  alert: 0.75,
};

const KEY = 'colombia-kart:sonido';
const MUSIC_VOLUME = 0.42;
const BASE = `${import.meta.env.BASE_URL}audio/`;

class Sound {
  muted = false;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly buffers = new Map<Sfx, AudioBuffer>();
  private readonly asked = new Set<Sfx>();
  private musicEl: HTMLAudioElement | null = null;
  /** Pista cuya música debe estar sonando (aunque todavía no se haya podido arrancar). */
  private musicId: string | null = null;
  private rate = 1;
  private duckTimer = 0;
  private readonly toggles = new Set<HTMLElement>();

  constructor() {
    try {
      this.muted = localStorage.getItem(KEY) === '0';
    } catch {
      /* almacenamiento no disponible */
    }
    if (typeof window === 'undefined') return;
    const unlock = () => this.unlock();
    for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, unlock, { passive: true });
    document.addEventListener('visibilitychange', () => {
      // Con el juego en segundo plano la música se calla.
      if (document.hidden) this.musicEl?.pause();
      else this.resumeMusic();
    });
  }

  /** Arranca el audio. Solo funciona después de un toque o una tecla. */
  private unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.ctx.destination);
      // Los efectos son livianos: se cargan todos de una vez para que suenen sin demora.
      for (const name of SFX) void this.load(name);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.resumeMusic();
  }

  private async load(name: Sfx): Promise<void> {
    if (!this.ctx || this.asked.has(name)) return;
    this.asked.add(name);
    try {
      const res = await fetch(`${BASE}sfx/${name}.mp3`);
      if (!res.ok) return;
      this.buffers.set(name, await this.ctx.decodeAudioData(await res.arrayBuffer()));
    } catch {
      /* si el archivo no está o no se puede leer, ese efecto no suena */
    }
  }

  /**
   * Hace sonar un efecto.
   * @param volume de 0 a 1 (para lo que pasa lejos)
   */
  play(name: Sfx, volume = 1): void {
    const ctx = this.ctx;
    const buffer = this.buffers.get(name);
    if (!ctx || !this.master || !buffer || this.muted || volume <= 0.02) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = Math.min(1, volume) * (LEVEL[name] ?? 1);
    src.connect(gain);
    gain.connect(this.master);
    src.start();
  }

  /** Pone la música de una pista (o la quita, con null). Vuelve a velocidad normal. */
  music(trackId: string | null): void {
    this.rate = 1;
    if (trackId === this.musicId) {
      if (this.musicEl) this.musicEl.playbackRate = 1;
      return;
    }
    this.musicId = trackId;
    if (this.musicEl) {
      this.musicEl.pause();
      this.musicEl.src = '';
      this.musicEl = null;
    }
    if (!trackId) return;
    const el = new Audio(`${BASE}music/${trackId}.mp3`);
    el.loop = true;
    el.preload = 'auto';
    el.volume = this.muted ? 0 : MUSIC_VOLUME;
    this.musicEl = el;
    this.resumeMusic();
  }

  /** Acelera o devuelve a lo normal la música (en la última vuelta suena más rápido, sin cambiar de tono). */
  musicRate(rate: number): void {
    this.rate = rate;
    if (this.musicEl) this.musicEl.playbackRate = rate;
  }

  /** Baja la música un momento para que se oiga bien un aviso (la fanfarria de última vuelta, la llegada). */
  duck(ms: number, level = 0.35): void {
    const el = this.musicEl;
    if (!el || this.muted) return;
    el.volume = MUSIC_VOLUME * level;
    window.clearTimeout(this.duckTimer);
    this.duckTimer = window.setTimeout(() => {
      if (this.musicEl === el && !this.muted) el.volume = MUSIC_VOLUME;
    }, ms);
  }

  private resumeMusic(): void {
    const el = this.musicEl;
    if (!el || document.hidden) return;
    el.playbackRate = this.rate;
    // Si el navegador todavía no deja sonar, se intenta de nuevo con el próximo toque.
    void el.play().catch(() => undefined);
  }

  /** Prende o apaga todo el sonido, y lo recuerda para la próxima vez. */
  toggle(): void {
    this.muted = !this.muted;
    try {
      localStorage.setItem(KEY, this.muted ? '0' : '1');
    } catch {
      /* almacenamiento no disponible */
    }
    if (this.master) this.master.gain.value = this.muted ? 0 : 1;
    if (this.musicEl) this.musicEl.volume = this.muted ? 0 : MUSIC_VOLUME;
    for (const el of this.toggles) this.paint(el);
  }

  /** Conecta un botón para prender y apagar el sonido. */
  bindToggle(el: HTMLElement): void {
    this.toggles.add(el);
    this.paint(el);
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggle();
    });
  }

  private paint(el: HTMLElement): void {
    if (!el.isConnected && this.toggles.size > 1) {
      this.toggles.delete(el);
      return;
    }
    el.textContent = this.muted ? '🔇' : '🔊';
    el.setAttribute('aria-label', this.muted ? 'Activar sonido' : 'Silenciar');
    el.setAttribute('aria-pressed', String(!this.muted));
  }
}

export const sound = new Sound();
