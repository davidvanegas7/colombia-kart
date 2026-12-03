type TouchControl = 'left' | 'right' | 'brake' | 'drift' | 'rear';

/** Teclado en computador y botones táctiles en celular. */
export class InputController {
  steer = 0;
  throttle = 0;
  /** Botón de derrape presionado. */
  drift = false;
  /** Freno o flecha abajo presionado: al lanzar una llanta, sale hacia atrás. */
  back = false;
  /** Botón de mirar atrás presionado. */
  lookBack = false;
  /** Se presionó el botón del poder. */
  onItemDown: (() => void) | null = null;
  /** Se soltó el botón del poder. */
  onItemUp: (() => void) | null = null;
  readonly isTouch: boolean;
  private keys = new Set<string>();
  private touch: Record<TouchControl, boolean> = { left: false, right: false, brake: false, drift: false, rear: false };
  private cleanup: (() => void)[] = [];

  constructor(controls: HTMLElement | null) {
    this.isTouch = window.matchMedia('(pointer: coarse)').matches;

    const isItemKey = (code: string) => code === 'Space' || code === 'KeyX';
    const down = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (isItemKey(e.code) && !e.repeat) this.onItemDown?.();
      this.keys.add(e.code);
    };
    const up = (e: KeyboardEvent) => {
      // Primero se avisa y después se borra la tecla: así se sabe si la flecha abajo seguía presionada.
      if (isItemKey(e.code)) this.onItemUp?.();
      this.keys.delete(e.code);
    };
    const blur = () => {
      this.keys.clear();
      this.onItemUp?.();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    this.cleanup.push(() => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    });

    if (controls) {
      controls.querySelectorAll<HTMLElement>('[data-control]').forEach((el) => {
        const name = el.dataset.control as TouchControl | 'item';
        let pressed = false;
        const press = (e: PointerEvent) => {
          e.preventDefault();
          if (pressed) return;
          pressed = true;
          el.classList.add('pressed');
          if (name === 'item') this.onItemDown?.();
          else this.touch[name] = true;
        };
        const release = (e: PointerEvent) => {
          e.preventDefault();
          if (!pressed) return;
          pressed = false;
          el.classList.remove('pressed');
          if (name === 'item') this.onItemUp?.();
          else this.touch[name] = false;
        };
        el.addEventListener('pointerdown', press);
        el.addEventListener('pointerup', release);
        el.addEventListener('pointercancel', release);
        el.addEventListener('pointerleave', release);
        this.cleanup.push(() => {
          el.removeEventListener('pointerdown', press);
          el.removeEventListener('pointerup', release);
          el.removeEventListener('pointercancel', release);
          el.removeEventListener('pointerleave', release);
        });
      });
    }
  }

  private get braking(): boolean {
    const k = this.keys;
    return k.has('ArrowDown') || k.has('KeyS') || this.touch.brake;
  }

  update(dt: number): void {
    const k = this.keys;
    const left = k.has('ArrowLeft') || k.has('KeyA') || this.touch.left;
    const right = k.has('ArrowRight') || k.has('KeyD') || this.touch.right;
    const target = (right ? 1 : 0) - (left ? 1 : 0);
    this.steer += (target - this.steer) * Math.min(1, dt * 10);
    if (Math.abs(this.steer) < 0.01 && target === 0) this.steer = 0;

    const gas = k.has('ArrowUp') || k.has('KeyW');
    const brake = this.braking;
    this.back = brake;
    if (brake) this.throttle = -1;
    else if (gas || this.isTouch) this.throttle = 1; // En celular acelera solo.
    else this.throttle = 0;

    this.drift = k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyZ') || this.touch.drift;
    this.lookBack = k.has('KeyC') || k.has('KeyB') || this.touch.rear;
  }

  /** Lee al instante si se está frenando (para saber hacia dónde lanzar). */
  isBack(): boolean {
    return this.braking;
  }

  dispose(): void {
    for (const fn of this.cleanup) fn();
    this.cleanup = [];
  }
}
