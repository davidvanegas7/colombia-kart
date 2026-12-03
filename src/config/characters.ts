/** Sombrero típico del piloto. */
export interface HatDef {
  /** Diámetro del ala. */
  brim: number;
  /** Diámetro de la copa. */
  crown: number;
  /** Altura de la copa. */
  height: number;
  color: string;
  band: string;
}

export type HairStyle = 'short' | 'bun' | 'afro' | 'braids';
export type Extra = 'mustache' | 'poncho' | 'ruana' | 'scarf' | 'flower';

/**
 * Pilotos. Solo cambian el aspecto: la ropa, el sombrero, el peinado y los colores
 * con los que se pinta el vehículo. Cómo maneja depende del vehículo (src/config/vehicles.ts).
 */
export interface CharacterDef {
  id: string;
  name: string;
  city: string;
  /** Color principal: la ropa del piloto y la pintura del vehículo. */
  color: string;
  /** Color secundario del vehículo. */
  accent: string;
  skin: string;
  hair: { style: HairStyle; color: string };
  hat?: HatDef;
  extras: Extra[];
  /** Color del poncho, la ruana, la bufanda o la flor. */
  extraColor: string;
}

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'rolo', name: 'Rolo', city: 'Bogotá', color: '#2b6cb0', accent: '#fcd116', skin: '#e8b98f',
    hair: { style: 'short', color: '#2b1d14' },
    hat: { brim: 0.92, crown: 0.6, height: 0.32, color: '#2d3748', band: '#a0aec0' },
    extras: ['ruana'], extraColor: '#6b7280',
  },
  {
    id: 'paisa', name: 'Paisa', city: 'Medellín', color: '#2f855a', accent: '#f6e05e', skin: '#d9a47a',
    hair: { style: 'short', color: '#2b1d14' },
    hat: { brim: 1.15, crown: 0.62, height: 0.3, color: '#f7f3e3', band: '#1a202c' },
    extras: ['mustache', 'poncho'], extraColor: '#f7f3e3',
  },
  {
    id: 'costena', name: 'Costeña', city: 'Barranquilla', color: '#d69e2e', accent: '#c53030', skin: '#a8734c',
    hair: { style: 'bun', color: '#1f1410' },
    hat: { brim: 1.28, crown: 0.6, height: 0.3, color: '#e9dcb5', band: '#3b2f2f' },
    extras: ['flower'], extraColor: '#e53e3e',
  },
  {
    id: 'calena', name: 'Caleña', city: 'Cali', color: '#c53030', accent: '#fefcbf', skin: '#7a4f33',
    hair: { style: 'afro', color: '#17100c' },
    extras: ['flower'], extraColor: '#f6c90e',
  },
  {
    id: 'llanero', name: 'Llanero', city: 'Villavicencio', color: '#dd6b20', accent: '#2d3748', skin: '#c68c5e',
    hair: { style: 'short', color: '#2b1d14' },
    hat: { brim: 1.32, crown: 0.66, height: 0.38, color: '#b7926a', band: '#5b4329' },
    extras: ['mustache', 'scarf'], extraColor: '#e53e3e',
  },
  {
    id: 'cafetera', name: 'Cafetera', city: 'Eje Cafetero', color: '#7b4a2d', accent: '#68d391', skin: '#f1c9a5',
    hair: { style: 'braids', color: '#4a2c17' },
    hat: { brim: 1.1, crown: 0.6, height: 0.3, color: '#f3e9d2', band: '#68d391' },
    extras: ['flower'], extraColor: '#ed64a6',
  },
];

export function getCharacter(id: string): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

/** Nombres para los bots: fauna colombiana. */
export const BOT_NAMES = ['Chigüiro', 'Guacamaya', 'Cóndor', 'Tití', 'Jaguar', 'Danta', 'Manatí', 'Rana dorada', 'Oso de anteojos'];
