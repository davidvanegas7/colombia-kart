import type Peer from 'peerjs';
import { track } from '../analytics';
import type { RaceClient } from '../game/race-client';
import type { HostRoom } from '../net/host-room';
import type { Link } from '../net/link';
import type { ClientMsg, HostMsg, LobbyMsg, StartMsg } from '../net/protocol';
import { Hud } from '../ui/hud';
import { renderLobby, renderResults, renderWait } from '../ui/screens';
import type { Stage } from './stage';

export interface SessionOptions {
  stage: Stage;
  ui: HTMLElement;
  link: Link;
  peer: Peer;
  room: HostRoom | null;
  /** Código para entrar a la sala escribiéndolo. */
  roomCode: string;
  inviteUrl: string;
  qrDataUrl: string;
  /** Vuelve a la portada, opcionalmente con un mensaje. */
  onExit: (message?: string) => void;
}

/** Una partida desde el punto de vista de un celular (anfitrión o invitado). */
export class Session {
  private myId = '';
  private lobby: LobbyMsg | null = null;
  private race: RaceClient | null = null;
  private hud: Hud | null = null;
  private lastTrack: string | null = null;
  private disposed = false;

  constructor(private readonly o: SessionOptions) {
    o.link.onMessage((m) => this.onMessage(m as HostMsg));
    o.link.onClose(() => {
      if (!this.disposed) o.onExit('Se perdió la conexión con la sala.');
    });
  }

  get isHost(): boolean {
    return this.o.room !== null;
  }

  send(msg: ClientMsg): void {
    this.o.link.send(msg);
  }

  private onMessage(msg: HostMsg): void {
    if (this.disposed || !msg || typeof msg !== 'object') return;
    switch (msg.t) {
      case 'welcome':
        this.myId = msg.you;
        break;
      case 'lobby':
        this.lobby = msg;
        this.lastTrack = msg.trackId;
        this.stopRace();
        this.o.stage.showMenu(msg.trackId);
        this.showLobby();
        break;
      case 'start':
        if (msg.grid.some((g) => g.id === this.myId)) this.startRace(msg);
        else renderWait(this.o.ui, () => this.o.onExit());
        break;
      case 'go':
      case 'snap':
      case 'items':
      case 'coins':
      case 'hit':
      case 'boost':
      case 'zap':
      case 'protect':
      case 'toss':
      case 'warn':
      case 'blocked':
      case 'fx':
        this.race?.handle(msg);
        break;
      case 'results':
        this.stopRace();
        if (this.lastTrack) this.o.stage.showMenu(this.lastTrack);
        track('race_finished', { position: msg.rows.findIndex((r) => r.id === this.myId) + 1, players: msg.rows.length });
        renderResults(this.o.ui, {
          results: msg,
          myId: this.myId,
          isHost: this.isHost,
          onLobby: () => this.send({ t: 'toLobby' }),
          onExit: () => this.o.onExit(),
        });
        break;
      case 'wait':
        renderWait(this.o.ui, () => this.o.onExit());
        break;
      case 'kick':
        this.o.onExit(msg.reason);
        break;
    }
  }

  private showLobby(): void {
    if (!this.lobby) return;
    renderLobby(this.o.ui, {
      lobby: this.lobby,
      myId: this.myId,
      isHost: this.isHost,
      roomCode: this.o.roomCode,
      inviteUrl: this.o.inviteUrl,
      qrDataUrl: this.o.qrDataUrl,
      onTrack: (trackId) => this.send({ t: 'setTrack', trackId }),
      onBots: (on) => this.send({ t: 'setBots', on }),
      onStart: () => this.send({ t: 'start' }),
      onExit: () => this.o.onExit(),
    });
  }

  private startRace(msg: StartMsg): void {
    this.stopRace();
    this.lastTrack = msg.trackId;
    track('race_started', { track: msg.trackId, players: msg.grid.length });
    const container = document.createElement('div');
    container.className = 'race-ui';
    this.o.ui.replaceChildren(container);
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    this.hud = new Hud(container, isTouch);
    document.body.classList.add('racing');
    this.race = this.o.stage.startRace(msg, this.myId, this.hud, (m) => this.o.link.send(m));
  }

  private stopRace(): void {
    if (!this.race) return;
    this.o.stage.stopRace();
    this.race = null;
    this.hud?.dispose();
    this.hud = null;
    document.body.classList.remove('racing');
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopRace();
    this.o.room?.dispose();
    this.o.link.close();
    this.o.peer.destroy();
  }
}
