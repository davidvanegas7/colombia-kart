import { Camera, Vector3 } from '@babylonjs/core';
import { CHARACTERS, type CharacterDef } from '../config/characters';
import { getVehicle, VEHICLES, type KartStats } from '../config/vehicles';
import { aiInput, createKart, stepKart, type KartState } from './kart';
import { worksLane, worksPositions, type Works } from './track';
import type { KartView, World } from './world';

interface DemoKart {
  k: KartState;
  view: KartView;
  lane: number;
  phase: number;
  stats: KartStats;
}

/**
 * Fondo animado de los menús: varios karts dan vueltas solos por la pista.
 * La cámara sigue de cerca al “protagonista”, que es el piloto y el vehículo
 * que el jugador tiene elegidos: así se ve en 3D lo que está escogiendo.
 */
export class Showcase {
  private readonly karts: DemoKart[] = [];
  private angle = 0.6;
  private time = 0;
  private camPos: Vector3 | null = null;
  private readonly works: Works[];

  constructor(
    readonly world: World,
    hero: CharacterDef,
    heroVehicle: string,
  ) {
    this.works = worksPositions(world.track);
    // El protagonista va de primero y más despacio, para que los demás lo rodeen.
    const s0 = world.track.startS;
    this.karts.push(this.spawn(hero, heroVehicle, s0 + 62, 0, 0, 0.8));
    for (let i = 0; i < 4; i++) {
      const ch = CHARACTERS[(CHARACTERS.indexOf(hero) + 1 + i) % CHARACTERS.length];
      const vehicle = VEHICLES[(i + 1) % VEHICLES.length].id;
      this.karts.push(this.spawn(ch, vehicle, s0 + 30 + i * 7, ((i % 3) - 1) * 3.8, i * 1.7, 0.82 + i * 0.02));
    }
    world.setBoxes(null);
    world.setStartLights(0, true);
    this.update(0);
  }

  private spawn(ch: CharacterDef, vehicle: string, s: number, lane: number, phase: number, pace: number): DemoKart {
    const k = createKart(this.world.track, s, lane);
    k.speed = 22;
    const stats = getVehicle(vehicle).stats;
    return { k, view: this.world.createKart(ch, vehicle, null), lane, phase, stats: { ...stats, speed: stats.speed * pace } };
  }

  /** Cambia el piloto y el vehículo del protagonista sin mover nada más. */
  setHero(ch: CharacterDef, vehicle: string): void {
    const hero = this.karts[0];
    hero.view.dispose();
    hero.view = this.world.createKart(ch, vehicle, null);
    const stats = getVehicle(vehicle).stats;
    hero.stats = { ...stats, speed: stats.speed * 0.8 };
  }

  update(dt: number): void {
    const world = this.world;
    const track = world.track;
    this.time += dt;
    for (const d of this.karts) {
      // Los karts del fondo también le sacan el cuerpo a las vallas de obra.
      const lane = worksLane(track, this.works, d.k.s, d.lane + Math.sin(this.time * 0.6 + d.phase) * 2);
      const others = this.karts.filter((o) => o !== d).map((o) => o.k);
      stepKart(d.k, aiInput(d.k, track, lane), d.stats, dt, track, 1e9, others);
      // En un recorrido abierto, al llegar a la meta vuelve a aparecer en la salida.
      if (track.open && d.k.s > track.finishS) {
        const speed = d.k.speed;
        d.k = createKart(track, track.startS + 4, d.lane);
        d.k.speed = speed;
        if (d === this.karts[0]) this.camPos = null;
      }
      world.placeKart(d.view, d.k.x, d.k.z, d.k.h, d.k.s);
    }

    // La cámara gira despacio alrededor del protagonista, mirándolo casi de frente.
    const hero = this.karts[0];
    const y = hero.view.root.position.y;
    this.angle += dt * 0.16;
    const a = hero.k.h + Math.sin(this.angle) * 2.4;
    const radius = 7.6 + hero.view.camLift * 2;
    const desired = new Vector3(hero.k.x + Math.sin(a) * radius, y + 3.9 + hero.view.camLift, hero.k.z + Math.cos(a) * radius);
    if (!this.camPos || dt === 0) this.camPos = desired.clone();
    else this.camPos = Vector3.Lerp(this.camPos, desired, 1 - Math.exp(-3 * dt));
    const floor = track.surfaceAt(this.camPos.x, this.camPos.z, hero.k.idx) + 2.2;
    if (this.camPos.y < floor) this.camPos.y = floor;

    const cam = world.camera;
    const eng = world.scene.getEngine();
    const portrait = eng.getRenderHeight() > eng.getRenderWidth();
    cam.fovMode = portrait ? Camera.FOVMODE_HORIZONTAL_FIXED : Camera.FOVMODE_VERTICAL_FIXED;
    cam.fov = portrait ? 1.05 : 0.9;
    cam.position.copyFrom(this.camPos);
    // Se apunta por debajo del kart para que quede en la parte de arriba de la pantalla,
    // donde el menú deja una ventana libre.
    cam.setTarget(new Vector3(hero.k.x, y - (portrait ? 0.9 : 0.8), hero.k.z));
  }

  dispose(): void {
    for (const d of this.karts) d.view.dispose();
    this.karts.length = 0;
  }
}
