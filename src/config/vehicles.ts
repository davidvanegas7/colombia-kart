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
 *
 * Están equilibrados para que una carrera limpia de 3 vueltas quede a menos de 2 segundos entre
 * el más rápido y el más lento, y casi empatada si hay golpes de por medio. La velocidad máxima pesa
 * muchísimo más que lo demás: subirle 1 % a un vehículo le quita casi 1 segundo por carrera, así que
 * si se cambia la velocidad hay que compensar con bastante aceleración.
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
    stats: { speed: 1.02, accel: 0.76, handling: 0.9 },
  },
  {
    id: 'yipao',
    name: 'Yipao',
    description: 'El jeep cafetero: arranca como ninguno.',
    stats: { speed: 0.988, accel: 1.28, handling: 1.0 },
  },
  {
    id: 'motocarro',
    name: 'Motocarro',
    description: 'Liviano y ágil: el que mejor gira.',
    stats: { speed: 0.993, accel: 1.1, handling: 1.15 },
  },
];

export function getVehicle(id: string): VehicleDef {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}
