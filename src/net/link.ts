import type { DataConnection } from 'peerjs';

/**
 * Un canal de mensajes entre un celular y el anfitrión.
 * El anfitrión también es jugador: su propio celular se conecta a la sala
 * con un enlace local en memoria, así el código del juego es el mismo para todos.
 */
export interface Link {
  send(msg: unknown): void;
  onMessage(cb: (msg: unknown) => void): void;
  onClose(cb: () => void): void;
  close(): void;
}

class Emitter {
  private msgCbs: ((msg: unknown) => void)[] = [];
  private closeCbs: (() => void)[] = [];
  closed = false;

  onMessage(cb: (msg: unknown) => void): void {
    this.msgCbs.push(cb);
  }

  onClose(cb: () => void): void {
    this.closeCbs.push(cb);
  }

  emitMessage(msg: unknown): void {
    if (this.closed) return;
    for (const cb of this.msgCbs) cb(msg);
  }

  emitClose(): void {
    if (this.closed) return;
    this.closed = true;
    for (const cb of this.closeCbs) cb();
  }
}

/**
 * Solo en desarrollo: imita una red mala para probar cómo se ve el juego con retraso.
 * Se activa desde la consola, por ejemplo:
 *   __ckLag = { base: 60, jitter: 50, stallEvery: 3000, stallMs: 300 }
 * - base y jitter: retraso fijo y variable de cada mensaje (ms);
 * - stallEvery y stallMs: cada tanto, un mensaje se atrasa más (como cuando se pierde un paquete).
 * El canal es ordenado: lo que viene detrás de un mensaje atrasado espera y luego llega en ráfaga.
 */
interface LagSim {
  base: number;
  jitter: number;
  stallEvery?: number;
  stallMs?: number;
}

function withLag(deliver: (msg: unknown) => void): (msg: unknown) => void {
  if (!import.meta.env.DEV) return deliver;
  let lastOut = 0;
  let nextStall = 0;
  return (msg) => {
    const cfg = (window as unknown as { __ckLag?: LagSim }).__ckLag;
    if (!cfg) {
      deliver(msg);
      return;
    }
    const now = performance.now();
    let at = now + cfg.base + Math.random() * cfg.jitter;
    if (cfg.stallEvery && now >= nextStall) {
      at += cfg.stallMs ?? 250;
      nextStall = now + cfg.stallEvery * (0.5 + Math.random());
    }
    at = Math.max(at, lastOut);
    lastOut = at;
    window.setTimeout(() => deliver(msg), at - now);
  };
}

class LocalLink extends Emitter implements Link {
  other!: LocalLink;
  private deliver: ((msg: unknown) => void) | null = null;

  send(msg: unknown): void {
    if (this.closed) return;
    const target = this.other;
    this.deliver ??= withLag((m) => target.emitMessage(m));
    const deliver = this.deliver;
    queueMicrotask(() => deliver(msg));
  }

  close(): void {
    if (this.closed) return;
    this.emitClose();
    this.other.emitClose();
  }
}

/** Dos extremos conectados en memoria (para el jugador anfitrión). */
export function createLocalPair(): [Link, Link] {
  const a = new LocalLink();
  const b = new LocalLink();
  a.other = b;
  b.other = a;
  return [a, b];
}

const PING_MS = 2000;
const TIMEOUT_MS = 9000;

/** Envuelve una conexión WebRTC de PeerJS y detecta si el otro lado desapareció. */
export function linkFromConnection(conn: DataConnection): Link {
  const em = new Emitter();
  let lastSeen = performance.now();

  const finish = () => {
    window.clearInterval(timer);
    em.emitClose();
  };

  const timer = window.setInterval(() => {
    if (em.closed) return;
    if (performance.now() - lastSeen > TIMEOUT_MS) {
      try {
        conn.close();
      } catch {
        /* ya estaba cerrada */
      }
      finish();
      return;
    }
    if (conn.open) conn.send({ t: 'ping' });
  }, PING_MS);

  const deliver = withLag((data) => em.emitMessage(data));
  conn.on('data', (data) => {
    lastSeen = performance.now();
    if (typeof data === 'object' && data !== null && (data as { t?: unknown }).t === 'ping') return;
    deliver(data);
  });
  conn.on('close', finish);
  conn.on('error', finish);

  return {
    send: (msg) => {
      if (!em.closed && conn.open) conn.send(msg);
    },
    onMessage: (cb) => em.onMessage(cb),
    onClose: (cb) => em.onClose(cb),
    close: () => {
      try {
        conn.close();
      } catch {
        /* ya estaba cerrada */
      }
      finish();
    },
  };
}
