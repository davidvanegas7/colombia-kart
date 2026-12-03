import type { PeerOptions } from 'peerjs';

/**
 * Configuración de la conexión P2P.
 *
 * Por defecto usa el servidor público y gratuito de PeerJS para la señalización
 * (solo pone en contacto a los celulares; la carrera no pasa por ahí).
 * Para producción, monta tu propio PeerServer y define en un archivo `.env`:
 *
 *   VITE_PEER_HOST=senal.tudominio.com
 *   VITE_PEER_PORT=443
 *   VITE_PEER_PATH=/
 *
 * Para los celulares que no logran conectarse directo (común en datos móviles),
 * agrega un servidor TURN:
 *
 *   VITE_TURN_URL=turn:turn.tudominio.com:3478
 *   VITE_TURN_USER=usuario
 *   VITE_TURN_PASS=clave
 */
export function peerOptions(): PeerOptions {
  const env = import.meta.env;
  const iceServers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];
  if (env.VITE_TURN_URL) {
    iceServers.push({
      urls: env.VITE_TURN_URL,
      username: env.VITE_TURN_USER,
      credential: env.VITE_TURN_PASS,
    });
  }

  const options: PeerOptions = { debug: 1, config: { iceServers } };
  if (env.VITE_PEER_HOST) {
    options.host = env.VITE_PEER_HOST;
    options.port = Number(env.VITE_PEER_PORT || 443);
    options.path = env.VITE_PEER_PATH || '/';
    options.secure = options.port === 443;
  }
  return options;
}

/** Máximo de jugadores humanos por sala. */
export const MAX_PLAYERS = 10;
/** Si el anfitrión activa los bots, se rellena hasta este número de corredores. */
export const BOT_FILL = 10;
