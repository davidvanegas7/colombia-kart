import type { AbstractEngine } from '@babylonjs/core';
import { CHARACTERS, getCharacter } from '../config/characters';
import { getTrack } from '../config/tracks';
import { VEHICLES } from '../config/vehicles';
import { RaceClient } from '../game/race-client';
import { Showcase } from '../game/showcase';
import { Track } from '../game/track';
import { World } from '../game/world';
import type { StartMsg } from '../net/protocol';
import type { Hud } from '../ui/hud';

/**
 * El escenario 3D del juego. Mantiene cargada una pista a la vez y la usa
 * tanto de fondo animado en los menús como para la carrera, así al iniciar
 * una carrera en la pista que ya se estaba viendo no hay que volver a cargarla.
 */
export class Stage {
  private world: World | null = null;
  private showcase: Showcase | null = null;
  private race: RaceClient | null = null;
  private pending: string | null = null;
  private timer = 0;
  private heroChar = CHARACTERS[0].id;
  private heroKart = VEHICLES[0].id;

  constructor(private readonly engine: AbstractEngine) {
    engine.runRenderLoop(() => {
      const world = this.world;
      if (!world) return;
      const dt = Math.min(0.1, engine.getDeltaTime() / 1000);
      if (this.race) this.race.update(dt);
      else this.showcase?.update(dt);
      world.update(dt);
      world.scene.render();
    });
  }

  private ensureWorld(trackId: string): World {
    if (this.world && this.world.track.def.id === trackId) return this.world;
    this.showcase?.dispose();
    this.showcase = null;
    this.world?.dispose();
    this.world = new World(this.engine, new Track(getTrack(trackId)));
    return this.world;
  }

  /** Muestra una pista de fondo, con karts que corren solos. */
  showMenu(trackId: string): void {
    if (this.race) return;
    if (this.world?.track.def.id === trackId && this.showcase) return;
    this.pending = trackId;
    window.clearTimeout(this.timer);
    // Se arma un instante después para que el menú se dibuje primero.
    this.timer = window.setTimeout(() => {
      if (this.pending !== trackId || this.race) return;
      this.pending = null;
      const world = this.ensureWorld(trackId);
      if (!this.showcase) this.showcase = new Showcase(world, getCharacter(this.heroChar), this.heroKart);
    }, 120);
  }

  /** El piloto y el vehículo elegidos: son los que la cámara sigue en los menús. */
  setHero(charId: string, kartId: string): void {
    if (charId === this.heroChar && kartId === this.heroKart) return;
    this.heroChar = charId;
    this.heroKart = kartId;
    this.showcase?.setHero(getCharacter(charId), kartId);
  }

  startRace(start: StartMsg, myId: string, hud: Hud, send: (msg: unknown) => void): RaceClient {
    this.pending = null;
    window.clearTimeout(this.timer);
    this.stopRace();
    const world = this.ensureWorld(start.trackId);
    this.showcase?.dispose();
    this.showcase = null;
    this.engine.resize();
    this.race = new RaceClient(world, start, myId, hud, send);
    return this.race;
  }

  stopRace(): void {
    this.race?.dispose();
    this.race = null;
  }
}
