export interface Bump {
  x: number;
  z: number;
  /** Radio de la montaña. */
  r: number;
  /** Altura de la montaña. */
  h: number;
}

export interface TerrainDef {
  /** Altura base de la carretera. */
  base: number;
  /** Subidas y bajadas de la carretera: [ciclos por vuelta, amplitud, fase]. */
  waves: [number, number, number][];
  /** Amplitud de las lomas lejos de la carretera. */
  hills: number;
  /** Montañas alrededor del circuito. */
  bumps: Bump[];
  /** Mar: nivel del agua, y entre qué distancias a la pista se hunde el terreno. */
  sea?: { level: number; from: number; to: number; depth: number };
}

export interface Palette {
  skyTop: string;
  skyHorizon: string;
  fog: string;
  sun: string;
  sunIntensity: number;
  ambient: number;
  /** Suelo cerca de la pista (dos tonos que se mezclan). */
  groundA: string;
  groundB: string;
  /** Laderas y cimas. */
  slope: string;
  peak: string;
  /** Altura a la que el terreno ya tiene color de cima. */
  peakAt: number;
  sand?: string;
  water?: string;
  road: string;
  line: string;
  curbA: string;
  curbB: string;
}

export interface TrackDef {
  id: string;
  city: string;
  name: string;
  description: string;
  /** Puntos de control (x, z) de la línea central. La pista es una curva cerrada que pasa por ellos. */
  points: [number, number][];
  width: number;
  laps: number;
  terrain: TerrainDef;
  palette: Palette;
  /** Distancia a la que empieza y termina la neblina. */
  fog: [number, number];
  /** Dirección de la luz del sol. */
  sunDir: [number, number, number];
}

export const TRACKS: TrackDef[] = [
  {
    id: 'bogota',
    city: 'Bogotá',
    name: 'Circuito Monserrate',
    description: 'Calles de ladrillo y casas de La Candelaria al pie de los cerros orientales.',
    points: [
      [0, -120], [80, -110], [130, -60], [120, 10], [70, 40], [90, 100],
      [30, 140], [-50, 120], [-80, 60], [-40, 20], [-110, -20], [-100, -90],
    ],
    width: 16,
    laps: 3,
    terrain: {
      base: 6,
      waves: [[2, 2.6, 0.4], [3, 1.2, 2.0]],
      hills: 4,
      bumps: [
        { x: 330, z: -230, r: 250, h: 120 },
        { x: 345, z: -40, r: 235, h: 150 },
        { x: 320, z: 130, r: 215, h: 140 },
        { x: 350, z: 320, r: 250, h: 125 },
        { x: 470, z: 40, r: 330, h: 175 },
      ],
    },
    palette: {
      skyTop: '#4f83bd',
      skyHorizon: '#d3e2ee',
      fog: '#c9d9e6',
      sun: '#fff3df',
      sunIntensity: 0.85,
      ambient: 0.78,
      groundA: '#63963f',
      groundB: '#4f8438',
      slope: '#3c6e3a',
      peak: '#5b6b48',
      peakAt: 150,
      road: '#3b3f45',
      line: '#f4f4f4',
      curbA: '#ce1126',
      curbB: '#f7fafc',
    },
    fog: [240, 950],
    sunDir: [-0.5, -1, 0.3],
  },
  {
    id: 'cartagena',
    city: 'Cartagena',
    name: 'Murallas de Cartagena',
    description: 'Murallas de piedra, casas de colores con balcones y el mar Caribe alrededor.',
    points: [
      [0, -100], [100, -100], [140, -50], [140, 30], [100, 70], [40, 60],
      [20, 110], [-40, 120], [-120, 80], [-130, 0], [-100, -70],
    ],
    width: 16,
    laps: 3,
    terrain: {
      base: 1.8,
      waves: [[2, 0.5, 0], [5, 0.25, 1]],
      hills: 0.5,
      bumps: [
        { x: 8, z: -18, r: 58, h: 13 },
        { x: -430, z: -210, r: 150, h: 10 },
        { x: -380, z: -350, r: 140, h: 10 },
      ],
      sea: { level: -0.5, from: 26, to: 72, depth: 7 },
    },
    palette: {
      skyTop: '#2687d6',
      skyHorizon: '#c4e8f6',
      fog: '#c2e4f1',
      sun: '#fff0c4',
      sunIntensity: 1.0,
      ambient: 0.88,
      groundA: '#e4d09c',
      groundB: '#d8c28c',
      slope: '#c7b07a',
      peak: '#b89f6b',
      peakAt: 14,
      sand: '#f0e3b8',
      water: '#1a8fb9',
      road: '#4a4a4f',
      line: '#ffffff',
      curbA: '#fcd116',
      curbB: '#003893',
    },
    fog: [280, 1200],
    sunDir: [0.35, -1, 0.45],
  },
  {
    id: 'medellin',
    city: 'Medellín',
    name: 'Metrocable Express',
    description: 'Subidas y bajadas por el valle, bajo el metrocable y el viaducto del metro.',
    points: [
      [0, -130], [60, -120], [90, -70], [60, -30], [110, 10], [120, 80], [60, 120],
      [0, 90], [-40, 130], [-110, 100], [-100, 30], [-60, 0], [-110, -60], [-70, -120],
    ],
    width: 16,
    laps: 3,
    terrain: {
      base: 12,
      waves: [[2, 6.5, 0.6], [3, 3.2, 2.2]],
      hills: 8,
      bumps: [
        { x: 390, z: 0, r: 265, h: 170 },
        { x: 300, z: 310, r: 245, h: 150 },
        { x: 0, z: 410, r: 265, h: 160 },
        { x: -320, z: 300, r: 250, h: 170 },
        { x: -410, z: 0, r: 265, h: 180 },
        { x: -300, z: -330, r: 250, h: 150 },
        { x: 0, z: -430, r: 265, h: 165 },
        { x: 320, z: -310, r: 245, h: 155 },
      ],
    },
    palette: {
      skyTop: '#4a97d4',
      skyHorizon: '#d7eaf3',
      fog: '#d0e4ed',
      sun: '#fff5d8',
      sunIntensity: 0.92,
      ambient: 0.82,
      groundA: '#66a347',
      groundB: '#56923f',
      slope: '#3f803c',
      peak: '#356b38',
      peakAt: 170,
      road: '#40444b',
      line: '#f4f4f4',
      curbA: '#2f855a',
      curbB: '#f7fafc',
    },
    fog: [260, 1000],
    sunDir: [0.4, -1, -0.35],
  },
];

export function getTrack(id: string): TrackDef {
  return TRACKS.find((t) => t.id === id) ?? TRACKS[0];
}
