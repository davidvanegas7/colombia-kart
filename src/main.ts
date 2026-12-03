import './style.css';
import { Engine } from '@babylonjs/core';
import QRCode from 'qrcode';
import { track } from './analytics';
import { Session } from './app/session';
import { Stage } from './app/stage';
import { CHARACTERS } from './config/characters';
import { TRACKS } from './config/tracks';
import { VEHICLES } from './config/vehicles';
import { HostRoom } from './net/host-room';
import { createLocalPair, linkFromConnection } from './net/link';
import { describePeerError, joinHost, openHostPeer } from './net/peer';
import { renderHome, renderLoading } from './ui/screens';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;

const engine = new Engine(canvas, true, { stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' }, false);
// Resolución limitada para que corra fluido en celulares.
engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.5));
window.addEventListener('resize', () => engine.resize());

const stage = new Stage(engine);
/** Pista que se ve de fondo en la portada: una distinta en cada visita. */
const HOME_TRACK = TRACKS[Math.floor(Math.random() * TRACKS.length)].id;

// ------------------------------------------------------------------ preferencias

interface Prefs {
  name: string;
  charId: string;
  kartId: string;
}

const PREFS_KEY = 'colombia-kart:prefs';
function loadPrefs(): Prefs {
  const fallback: Prefs = { name: '', charId: CHARACTERS[0].id, kartId: VEHICLES[0].id };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return { name: String(p.name ?? ''), charId: String(p.charId ?? fallback.charId), kartId: String(p.kartId ?? fallback.kartId) };
    }
  } catch {
    /* almacenamiento no disponible */
  }
  return fallback;
}
function savePrefs(prefs: Prefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* almacenamiento no disponible */
  }
}

// ------------------------------------------------------------------ flujo

let session: Session | null = null;
const joinId = new URLSearchParams(location.search).get('sala');

function inviteUrlFor(roomId: string): string {
  const u = new URL(location.href);
  u.search = '';
  u.hash = '';
  u.searchParams.set('sala', roomId);
  return u.toString();
}

function qrFor(url: string): Promise<string> {
  return QRCode.toDataURL(url, { margin: 1, width: 400, color: { dark: '#0b1f4d', light: '#ffffff' } });
}

function goHome(error?: string): void {
  session?.dispose();
  session = null;
  document.body.classList.remove('racing');
  stage.stopRace();
  stage.showMenu(HOME_TRACK);
  const prefs = loadPrefs();
  renderHome(ui, {
    ...prefs,
    joinId,
    error,
    onCreate: (name, charId, kartId) => void createRoom({ name, charId, kartId }),
    onJoin: (name, charId, kartId) => joinId && void joinRoom(joinId, { name, charId, kartId }),
    onSelect: (charId, kartId) => stage.setHero(charId, kartId),
  });
}

async function createRoom(prefs: Prefs): Promise<void> {
  savePrefs(prefs);
  renderLoading(ui, 'Creando la sala…');
  try {
    const peer = await openHostPeer();
    const room = new HostRoom('host');
    const [clientSide, roomSide] = createLocalPair();
    room.attach(roomSide, 'host');
    peer.on('connection', (conn) => {
      // Cada conexión se registra una sola vez, aunque el aviso de apertura llegue repetido.
      let attached = false;
      const attach = () => {
        if (attached) return;
        attached = true;
        room.attach(linkFromConnection(conn), conn.peer);
      };
      if (conn.open) attach();
      else conn.on('open', attach);
    });
    // Si se cae la conexión con el servidor de señalización, la carrera sigue;
    // solo hace falta reconectar para que puedan entrar jugadores nuevos.
    peer.on('disconnected', () => {
      if (!peer.destroyed) peer.reconnect();
    });

    const inviteUrl = inviteUrlFor(peer.id);
    const qrDataUrl = await qrFor(inviteUrl);
    session = new Session({ stage, ui, link: clientSide, peer, room, inviteUrl, qrDataUrl, onExit: goHome });
    if (import.meta.env.DEV) (window as unknown as { __ckRoom?: HostRoom }).__ckRoom = room;
    clientSide.send({ t: 'hello', ...prefs });
    track('room_created');
  } catch (err) {
    console.error(err);
    goHome(describePeerError(err));
  }
}

async function joinRoom(roomId: string, prefs: Prefs): Promise<void> {
  savePrefs(prefs);
  renderLoading(ui, 'Conectando a la sala…');
  try {
    const { peer, conn } = await joinHost(roomId);
    const link = linkFromConnection(conn);
    const inviteUrl = inviteUrlFor(roomId);
    const qrDataUrl = await qrFor(inviteUrl);
    session = new Session({ stage, ui, link, peer, room: null, inviteUrl, qrDataUrl, onExit: goHome });
    link.send({ t: 'hello', ...prefs });
    track('room_joined');
  } catch (err) {
    console.error(err);
    goHome(describePeerError(err));
  }
}

window.addEventListener('beforeunload', () => session?.dispose());

if (import.meta.env.DEV) {
  // Solo en desarrollo: acceso desde la consola para probar.
  (window as unknown as { __ckStage?: Stage }).__ckStage = stage;
}

goHome();
