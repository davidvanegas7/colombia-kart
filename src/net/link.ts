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

class LocalLink extends Emitter implements Link {
  other!: LocalLink;

  send(msg: unknown): void {
    if (this.closed) return;
    const target = this.other;
    queueMicrotask(() => target.emitMessage(msg));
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

  conn.on('data', (data) => {
    lastSeen = performance.now();
    if (typeof data === 'object' && data !== null && (data as { t?: unknown }).t === 'ping') return;
    em.emitMessage(data);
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
