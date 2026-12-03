export interface KartStats {
  /** Multiplica la velocidad máxima. */
  speed: number;
  /** Multiplica la aceleración. */
  accel: number;
  /** Multiplica la capacidad de giro. */
  handling: number;
}

/**
 * Vehículos. Cada uno se ve distinto y maneja distinto.
 * La forma en 3D de cada uno está en src/game/karts3d.ts y su dibujo para el menú en src/ui/art.ts.
 * Se pintan con los colores del piloto.
 */
export interface VehicleDef {
  id: string;
  name: string;
  description: string;
  stats: KartStats;
}

export const VEHICLES: VehicleDef[] = [
  { id: 'kart', name: 'Kart', description: 'Equilibrado: bueno en todo.', stats: { speed: 1, accel: 1, handling: 1 } },
  {
    id: 'chiva',
    name: 'Chiva',
    description: 'Pesada: la más rápida en recta, lenta para arrancar.',
    stats: { speed: 1.06, accel: 0.86, handling: 0.93 },
  },
  {
    id: 'yipao',
    name: 'Yipao',
    description: 'El jeep cafetero: arranca como ninguno.',
    stats: { speed: 0.98, accel: 1.14, handling: 1.0 },
  },
  {
    id: 'motocarro',
    name: 'Motocarro',
    description: 'Liviano y ágil: el que mejor gira.',
    stats: { speed: 0.95, accel: 1.06, handling: 1.14 },
  },
];

export function getVehicle(id: string): VehicleDef {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}
