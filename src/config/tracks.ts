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
  /** Zonas donde el terreno queda plano, sin lomas (para construir algo grande, como un estadio). */
  flat?: { x: number; z: number; r: number }[];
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

/**
 * Recorrido de un solo sentido (de un punto a otro, no una vuelta cerrada), partido en tramos.
 * Cada tramo cuenta como una vuelta: en vez de "Vuelta 2/3" se ve "Tramo 2/3".
 */
export interface RouteDef {
  /** Nombre de cada tramo, en orden. */
  sections: string[];
  /** Dónde termina cada tramo menos el último: número del punto de control (puede llevar decimales). */
  marks: number[];
}

/** Túnel: la carretera baja por una rampa, pasa bajo el suelo y vuelve a subir. */
export interface TunnelDef {
  name: string;
  /** De qué punto de control a cuál va la parte techada (pueden llevar decimales). */
  from: number;
  to: number;
  /** Cuánto baja la carretera. */
  depth: number;
}

/** Puente sobre el río: de qué punto de control a cuál. */
export interface BridgeDef {
  name: string;
  from: number;
  to: number;
}

export interface RiverDef {
  /** Puntos (x, z) por donde pasa. Solo puede cruzar la pista por los puentes. */
  points: [number, number][];
  /** Mitad del ancho del agua. */
  half: number;
  /** Nivel del agua respecto a la calle (negativo = por debajo) y profundidad del cauce. */
  level: number;
  depth: number;
}

export interface TrackDef {
  id: string;
  city: string;
  name: string;
  description: string;
  /**
   * Puntos de control (x, z) de la línea central. La pista es una curva que pasa por ellos:
   * cerrada (una vuelta) o, si se define `route`, abierta (un recorrido de un punto a otro).
   */
  points: [number, number][];
  route?: RouteDef;
  /** Altura extra de la carretera a lo largo del recorrido: [punto de control, altura]. Entre dos renglones sube o baja suave. */
  profile?: [number, number][];
  tunnels?: TunnelDef[];
  bridges?: BridgeDef[];
  /** Tramos (de punto de control a punto de control) donde la barrera queda pegada a la carretera, sin zona de escape. */
  narrows?: [number, number][];
  river?: RiverDef;
  /** Carriles pintados en la carretera (2 si no se dice). */
  lanes?: number;
  /**
   * Vallas de obra atravesadas en la carretera: [parte de la carrera (0 a 1), carril].
   * Quien las toca queda como si le hubieran pegado con una llanta. Dos renglones con la misma parte
   * quedan lado a lado: hay que pasar por el hueco.
   */
  works?: [number, number][];
  width: number;
  /** Vueltas de la carrera. En un recorrido abierto, el número de tramos. */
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
    works: [[0.105, -4], [0.27, 4], [0.635, -3.5], [0.795, 3.5]],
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
    works: [[0.105, 4], [0.325, -4], [0.635, 3.5], [0.795, -3.5]],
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
    works: [[0.105, -4], [0.325, 4], [0.635, -3.5], [0.795, 3.5]],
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
  {
    id: 'cali',
    city: 'Cali',
    name: 'De Belalcázar al Pascual',
    description: 'Un recorrido de un solo sentido en 3 tramos: bajas la loma de Belalcázar, cruzas el Túnel Mundialista y sigues por la Quinta hasta el estadio.',
    // No es una vuelta: va del mirador de Belalcázar (occidente) al estadio (sur), pasando por el centro.
    //  0-15   La bajada de la loma, en zigzag, hasta el río.
    //  15-28  La avenida junto al río, el túnel bajo el bulevar y los dos puentes.
    //  28-38  Por encima del túnel (cerca del punto 29), la plaza y la calle Quinta hasta el estadio.
    //         Los últimos 240 van derecho hacia el oriente: es la entrada al estadio y la recta de la pista atlética.
    points: [
      [-740, -20], [-680, -40], [-610, -20], [-560, 40], [-580, 110], [-520, 150], [-450, 120], [-420, 50],
      [-440, -30], [-400, -90], [-330, -100], [-280, -50], [-290, 30], [-250, 90], [-190, 70], [-160, 10],
      [-100, -25], [-20, -35], [60, -40], [160, -30], [260, -10], [340, 30], [400, 80],
      [410, 150], [380, 220], [300, 250], [220, 220], [180, 155], [200, 65], [210, -20], [220, -100],
      [240, -180], [300, -240], [390, -260], [470, -300], [540, -360], [620, -380], [720, -380], [860, -380],
    ],
    route: {
      sections: ['La loma de Belalcázar', 'El río y el túnel', 'El centro y la Quinta'],
      marks: [15.3, 28.3],
    },
    profile: [
      // La loma, y casi al final la subidita de la Loma de la Cruz.
      [0, 78], [1, 78], [4, 62], [7, 44], [10, 26], [13, 10], [15.3, 0], [30.7, 0], [32, 7], [33.3, 0],
    ],
    tunnels: [{ name: 'Túnel Mundialista', from: 18, to: 20.9, depth: 9.5 }],
    bridges: [
      { name: 'Puente Ortiz', from: 22.55, to: 23.45 },
      { name: 'Puente de la Cervecería', from: 27.3, to: 28.1 },
    ],
    // Dentro del estadio la carretera va por la recta de la pista atlética: no hay zona de escape.
    narrows: [[36.65, 38]],
    river: {
      points: [
        [-130, 190], [-110, 100], [-70, 30], [30, 12], [110, 45], [195, 92], [300, 128], [410, 150], [520, 185], [650, 260],
      ],
      half: 12,
      level: -2.6,
      depth: 2.6,
    },
    lanes: 4,
    // La avenida es ancha: las obras cierran medio paso aquí y medio allá, para que no todo sea derecho.
    works: [
      [0.045, -6.5], [0.045, -2], [0.095, 2], [0.095, 6.5],
      [0.17, -2.2], [0.17, 2.2],
      [0.3, 2], [0.3, 6.5], [0.325, -6.5], [0.325, -2],
      [0.385, -7.5], [0.385, 0], [0.385, 7.5],
      [0.635, -2.2], [0.635, 2.2],
      [0.76, 2], [0.76, 6.5], [0.785, -6.5], [0.785, -2],
      [0.805, -7.5], [0.805, 0], [0.805, 7.5],
      [0.935, -2.2], [0.935, 2.2],
    ],
    width: 20,
    laps: 3,
    terrain: {
      base: 6,
      waves: [[3, 0.6, 0.4]],
      hills: 3,
      // El estadio (ver stadium en src/game/scenery/cali.ts) necesita suelo plano.
      flat: [{ x: 810, z: -343, r: 175 }],
      bumps: [
        // Cerro de las Tres Cruces (al norte de la bajada) y cerro de Cristo Rey (al sur).
        { x: -470, z: 290, r: 150, h: 85 },
        { x: -250, z: -200, r: 150, h: 85 },
        // Los Farallones, al fondo (lejos de la bajada, para que no se metan entre sus curvas).
        { x: -1140, z: -40, r: 390, h: 240 },
        { x: -1100, z: -520, r: 380, h: 215 },
        { x: -1100, z: 480, r: 380, h: 205 },
      ],
    },
    palette: {
      skyTop: '#3a8fd9',
      skyHorizon: '#d8ecf5',
      fog: '#cfe6f0',
      sun: '#fff1c9',
      sunIntensity: 0.98,
      ambient: 0.86,
      groundA: '#6fae4a',
      groundB: '#5d9c40',
      slope: '#3f8540',
      peak: '#4b7a4a',
      peakAt: 150,
      water: '#2f7a70',
      road: '#41454c',
      line: '#ffffff',
      curbA: '#d81e2c',
      curbB: '#ffffff',
    },
    fog: [340, 1400],
    sunDir: [-0.45, -1, -0.3],
  },
];

export function getTrack(id: string): TrackDef {
  return TRACKS.find((t) => t.id === id) ?? TRACKS[0];
}
