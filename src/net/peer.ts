import Peer, { type DataConnection, type PeerError } from 'peerjs';
import { peerOptions } from '../config/network';

function randomRoomId(): string {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  let id = 'ck-';
  for (let i = 0; i < 6; i++) id += chars[Math.floor(Math.random() * chars.length)];
  return id;
}

type AnyPeerError = PeerError<string> | Error;

function errorType(err: unknown): string {
  return (err as { type?: string })?.type ?? (err as Error)?.message ?? 'unknown';
}

/** Abre el "celular anfitrión" con un id corto para que el QR sea pequeño. */
export function openHostPeer(): Promise<Peer> {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const tryOpen = () => {
      attempts++;
      const peer = new Peer(randomRoomId(), peerOptions());
      const onOpen = () => {
        peer.off('open', onOpen);
        peer.off('error', onError);
        resolve(peer);
      };
      const onError = (err: AnyPeerError) => {
        peer.off('open', onOpen);
        peer.off('error', onError);
        peer.destroy();
        if (errorType(err) === 'unavailable-id' && attempts < 5) tryOpen();
        else reject(err);
      };
      peer.on('open', onOpen);
      peer.on('error', onError);
    };
    tryOpen();
  });
}

/** Se conecta a la sala de un anfitrión. */
export function joinHost(hostId: string, timeoutMs = 15000): Promise<{ peer: Peer; conn: DataConnection }> {
  return new Promise((resolve, reject) => {
    const peer = new Peer(peerOptions());
    let done = false;
    const fail = (err: unknown) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      peer.destroy();
      reject(err);
    };
    const timer = window.setTimeout(() => fail(new Error('timeout')), timeoutMs);
    peer.on('error', fail);
    peer.on('open', () => {
      const conn = peer.connect(hostId, { reliable: true, serialization: 'json' });
      conn.on('open', () => {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        peer.off('error', fail);
        resolve({ peer, conn });
      });
      conn.on('error', fail);
    });
  });
}

/** Traduce los errores de PeerJS a mensajes para el jugador. */
export function describePeerError(err: unknown): string {
  switch (errorType(err)) {
    case 'peer-unavailable':
      return 'No encontramos esa sala. Puede que el anfitrión ya haya salido.';
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return 'No se pudo conectar al servidor de señalización. Revisa tu conexión a internet.';
    case 'browser-incompatible':
      return 'Este navegador no soporta WebRTC. Prueba con Chrome o Safari actualizados.';
    case 'timeout':
      return 'La conexión tardó demasiado. En algunas redes móviles hace falta un servidor TURN; prueba con Wi-Fi.';
    default:
      return 'No se pudo conectar a la sala. Intenta de nuevo.';
  }
}
