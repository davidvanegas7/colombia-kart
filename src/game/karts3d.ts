import { Mesh, MeshBuilder, type Scene } from '@babylonjs/core';
import type { CharacterDef } from '../config/characters';

/** Lista de piezas agrupadas por material; al final se unen en pocas mallas. */
export class PartList {
  readonly parts = new Map<string, Mesh[]>();

  constructor(private readonly scene: Scene) {}

  private put(mat: string, mesh: Mesh, x: number, y: number, z: number, rx: number, ry: number, rz: number): void {
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    const list = this.parts.get(mat) ?? [];
    list.push(mesh);
    this.parts.set(mat, list);
  }

  box(mat: string, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, rz = 0): void {
    this.put(mat, MeshBuilder.CreateBox('k', { width: w, height: h, depth: d }, this.scene), x, y, z, rx, 0, rz);
  }

  cyl(mat: string, dTop: number, dBottom: number, h: number, x: number, y: number, z: number, rx = 0, rz = 0, tess = 12): void {
    const mesh = MeshBuilder.CreateCylinder('k', { diameterTop: dTop, diameterBottom: dBottom, height: h, tessellation: tess }, this.scene);
    this.put(mat, mesh, x, y, z, rx, 0, rz);
  }

  sph(mat: string, d: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): void {
    const mesh = MeshBuilder.CreateSphere('k', { diameter: d, segments: 8 }, this.scene);
    mesh.scaling.set(sx, sy, sz);
    this.put(mat, mesh, x, y, z, 0, 0, 0);
  }
}

export interface WheelSpec {
  x: number;
  y: number;
  z: number;
  /** Diámetro y ancho de la llanta. */
  d: number;
  w: number;
  /** Las llantas delanteras giran con la dirección. */
  steer: boolean;
}

/** Medidas del vehículo que necesita el resto del juego. */
export interface VehicleLayout {
  /** Dónde va sentado el piloto (base del torso). */
  seat: [number, number, number];
  wheels: WheelSpec[];
  /** Extremo trasero (z): ahí salen el fuego del turbo y la llanta de escudo. */
  rear: number;
  /** Altura total, para poner el nombre encima. */
  height: number;
  /** Tamaño de la sombra en el suelo. */
  shadow: [number, number];
  /** Cuánto sube la cámara para ver por encima del vehículo. */
  camLift: number;
}

const DARK = '#1a202c';
const METAL = '#8d99a8';
const LAMP = '#fff7c2!1';

function kart(c: CharacterDef, p: PartList): VehicleLayout {
  // Chasis bajo, alerón y motor a la vista.
  p.box(c.color, 1.46, 0.24, 2.5, 0, 0.44, 0);
  p.box(c.color, 0.92, 0.3, 0.9, 0, 0.56, 1.3);
  p.box(c.color, 0.66, 0.2, 0.5, 0, 0.5, 1.82);
  p.box(c.accent, 0.34, 0.36, 1.3, -0.76, 0.58, -0.1);
  p.box(c.accent, 0.34, 0.36, 1.3, 0.76, 0.58, -0.1);
  p.box(c.accent, 1.76, 0.07, 0.36, 0, 0.34, 1.95);
  p.box(DARK, 1.5, 0.14, 0.14, 0, 0.36, -1.3);
  p.box(DARK, 0.84, 0.8, 0.18, 0, 0.98, -0.62, -0.12);
  p.box(DARK, 0.84, 0.14, 0.7, 0, 0.6, -0.3);
  p.box(METAL, 0.86, 0.42, 0.56, 0, 0.74, -1.02);
  p.cyl(METAL, 0.14, 0.18, 0.7, -0.3, 0.8, -1.42, Math.PI / 2);
  p.cyl(METAL, 0.14, 0.18, 0.7, 0.3, 0.8, -1.42, Math.PI / 2);
  p.box(DARK, 0.08, 0.5, 0.3, -0.6, 1.08, -1.22);
  p.box(DARK, 0.08, 0.5, 0.3, 0.6, 1.08, -1.22);
  p.box(c.accent, 1.62, 0.08, 0.46, 0, 1.36, -1.24);
  p.cyl(DARK, 0.08, 0.08, 0.7, 0, 0.92, 0.5, -0.9, 0, 6);
  p.cyl(DARK, 0.5, 0.5, 0.07, 0, 1.14, 0.24, -0.9 + Math.PI / 2, 0, 10);
  return {
    seat: [0, 0.67, -0.3],
    wheels: [
      { x: -0.95, y: 0.4, z: 0.98, d: 0.8, w: 0.44, steer: true },
      { x: 0.95, y: 0.4, z: 0.98, d: 0.8, w: 0.44, steer: true },
      { x: -0.98, y: 0.44, z: -0.86, d: 0.88, w: 0.44, steer: false },
      { x: 0.98, y: 0.44, z: -0.86, d: 0.88, w: 0.44, steer: false },
    ],
    rear: -1.5,
    height: 2.3,
    shadow: [3.9, 5.0],
    camLift: 0,
  };
}

function chiva(c: CharacterDef, p: PartList): VehicleLayout {
  // Bus de escalera: carrocería alta y abierta, franjas de colores y equipaje en el techo.
  p.box(DARK, 1.6, 0.18, 3.3, 0, 0.5, 0);
  p.box(c.color, 1.84, 0.6, 2.5, 0, 0.92, -0.35);
  p.box('#fcd116', 1.87, 0.11, 2.5, 0, 1.04, -0.35);
  p.box('#003893', 1.87, 0.1, 2.5, 0, 0.92, -0.35);
  p.box('#ce1126', 1.87, 0.1, 2.5, 0, 0.8, -0.35);
  // Trompa con parrilla y farolas
  p.box(c.color, 1.44, 0.58, 0.9, 0, 0.9, 1.35);
  p.box('#e2e8f0', 1.1, 0.38, 0.06, 0, 0.88, 1.82);
  p.sph(LAMP, 0.22, -0.52, 0.98, 1.8);
  p.sph(LAMP, 0.22, 0.52, 0.98, 1.8);
  p.box(METAL, 1.66, 0.14, 0.16, 0, 0.52, 1.84);
  // Parales, techo y equipaje
  for (const px of [-0.88, 0.88]) {
    for (const pz of [0.85, -0.35, -1.55]) p.box(c.accent, 0.09, 1.34, 0.09, px, 1.88, pz);
  }
  p.box(c.accent, 1.96, 0.12, 2.75, 0, 2.6, -0.35);
  p.box(METAL, 1.7, 0.06, 2.3, 0, 2.72, -0.35);
  p.box('#8b5a2b', 0.7, 0.36, 0.6, -0.35, 2.92, -0.1);
  p.box('#2f855a', 0.6, 0.3, 0.5, 0.42, 2.89, -0.85);
  p.sph('#f6e05e', 0.5, 0.3, 2.9, 0.4, 1, 0.7, 1);
  // Bancas y escalera trasera
  p.box('#7b4a2d', 1.6, 0.1, 0.42, 0, 1.26, -0.5);
  p.box('#7b4a2d', 1.6, 0.1, 0.42, 0, 1.26, -1.25);
  p.box(METAL, 0.5, 1.5, 0.06, 0, 1.75, -1.63);
  p.cyl(DARK, 0.44, 0.44, 0.06, -0.38, 1.72, 0.92, 1.1, 0, 10);
  return {
    seat: [-0.38, 1.0, 0.42],
    wheels: [
      { x: -0.92, y: 0.48, z: 1.2, d: 0.96, w: 0.42, steer: true },
      { x: 0.92, y: 0.48, z: 1.2, d: 0.96, w: 0.42, steer: true },
      { x: -0.95, y: 0.5, z: -1.1, d: 1.0, w: 0.46, steer: false },
      { x: 0.95, y: 0.5, z: -1.1, d: 1.0, w: 0.46, steer: false },
    ],
    rear: -1.7,
    height: 3.2,
    shadow: [4.3, 6.0],
    camLift: 0.9,
  };
}

function yipao(c: CharacterDef, p: PartList): VehicleLayout {
  // Jeep cafetero: capó plano, parabrisas, llanta de repuesto y carga atrás.
  p.box(c.color, 1.7, 0.62, 1.9, 0, 0.86, -0.55);
  p.box(c.color, 1.3, 0.5, 1.1, 0, 0.8, 0.95);
  p.box(c.accent, 0.34, 0.12, 0.95, -0.8, 0.98, 1.0);
  p.box(c.accent, 0.34, 0.12, 0.95, 0.8, 0.98, 1.0);
  p.box('#1f2937', 1.2, 0.44, 0.06, 0, 0.8, 1.52);
  p.sph(LAMP, 0.24, -0.42, 0.86, 1.53);
  p.sph(LAMP, 0.24, 0.42, 0.86, 1.53);
  p.box(METAL, 1.75, 0.14, 0.18, 0, 0.5, 1.62);
  // Parabrisas y barra antivuelco
  p.box(DARK, 1.5, 0.06, 0.06, 0, 1.78, 0.42);
  p.box(DARK, 0.06, 0.64, 0.06, -0.74, 1.47, 0.42);
  p.box(DARK, 0.06, 0.64, 0.06, 0.74, 1.47, 0.42);
  p.box('#bfe3f5@0.4', 1.42, 0.58, 0.03, 0, 1.47, 0.42);
  p.box(DARK, 0.08, 0.82, 0.08, -0.8, 1.56, -0.55);
  p.box(DARK, 0.08, 0.82, 0.08, 0.8, 1.56, -0.55);
  p.box(DARK, 1.68, 0.08, 0.08, 0, 1.97, -0.55);
  // Repuesto y carga: bultos de café y un racimo de plátano
  p.cyl(DARK, 0.8, 0.8, 0.28, 0, 0.98, -1.62, Math.PI / 2);
  p.cyl(METAL, 0.34, 0.34, 0.3, 0, 0.98, -1.62, Math.PI / 2);
  p.box('#b08a57', 0.7, 0.42, 0.6, -0.38, 1.38, -1.05);
  p.box('#a37c4a', 0.7, 0.42, 0.6, 0.38, 1.38, -1.1);
  p.box('#b08a57', 0.7, 0.4, 0.6, 0, 1.78, -1.08);
  p.sph('#7cb342', 0.5, 0.5, 2.1, -1.0, 0.8, 1, 0.8);
  p.box(DARK, 0.6, 0.5, 0.14, -0.4, 1.22, -0.3);
  p.cyl(DARK, 0.46, 0.46, 0.06, -0.4, 1.36, 0.28, 1.0, 0, 10);
  return {
    seat: [-0.4, 0.98, -0.05],
    wheels: [
      { x: -0.92, y: 0.5, z: 1.0, d: 1.0, w: 0.42, steer: true },
      { x: 0.92, y: 0.5, z: 1.0, d: 1.0, w: 0.42, steer: true },
      { x: -0.92, y: 0.5, z: -0.95, d: 1.0, w: 0.42, steer: false },
      { x: 0.92, y: 0.5, z: -0.95, d: 1.0, w: 0.42, steer: false },
    ],
    rear: -1.85,
    height: 2.9,
    shadow: [4.1, 5.5],
    camLift: 0.35,
  };
}

function motocarro(c: CharacterDef, p: PartList): VehicleLayout {
  // Tres ruedas: manubrio adelante, techito y platón de carga atrás.
  p.box(METAL, 0.08, 1.05, 0.08, -0.15, 0.92, 1.36, -0.25);
  p.box(METAL, 0.08, 1.05, 0.08, 0.15, 0.92, 1.36, -0.25);
  p.box(DARK, 0.9, 0.07, 0.07, 0, 1.46, 1.2);
  p.sph(LAMP, 0.26, 0, 1.22, 1.5);
  p.box(c.color, 0.7, 0.62, 0.22, 0, 1.0, 1.24, -0.2);
  p.box(DARK, 1.0, 0.12, 1.7, 0, 0.5, 0.45);
  p.box(DARK, 0.7, 0.16, 0.62, 0, 0.86, 0.18);
  for (const px of [-0.55, 0.55]) p.box(c.accent, 0.07, 1.62, 0.07, px, 1.62, 0.95);
  for (const px of [-0.7, 0.7]) p.box(c.accent, 0.07, 1.1, 0.07, px, 1.88, -0.35);
  p.box(c.accent, 1.52, 0.1, 1.72, 0, 2.46, 0.33);
  // Platón con carga
  p.box(c.color, 1.6, 0.7, 1.25, 0, 0.95, -0.95);
  p.box(c.accent, 1.64, 0.1, 1.29, 0, 1.32, -0.95);
  p.box('#8b5a2b', 0.6, 0.4, 0.5, -0.32, 1.56, -0.9);
  p.sph('#f6ad55', 0.46, 0.36, 1.56, -1.0);
  p.sph('#7cb342', 0.4, 0.3, 1.52, -0.6);
  return {
    seat: [0, 0.92, 0.15],
    wheels: [
      { x: 0, y: 0.42, z: 1.5, d: 0.84, w: 0.3, steer: true },
      { x: -0.86, y: 0.42, z: -1.0, d: 0.84, w: 0.36, steer: false },
      { x: 0.86, y: 0.42, z: -1.0, d: 0.84, w: 0.36, steer: false },
    ],
    rear: -1.6,
    height: 2.75,
    shadow: [3.6, 5.2],
    camLift: 0.25,
  };
}

/** Arma el vehículo con los colores del piloto. */
export function buildVehicle(id: string, c: CharacterDef, p: PartList): VehicleLayout {
  switch (id) {
    case 'chiva':
      return chiva(c, p);
    case 'yipao':
      return yipao(c, p);
    case 'motocarro':
      return motocarro(c, p);
    default:
      return kart(c, p);
  }
}

/** Arma al piloto sentado: cuerpo, cara, peinado, sombrero y lo que lo distingue. */
export function buildDriver(c: CharacterDef, p: PartList, seat: [number, number, number]): void {
  const [x, y, z] = seat;
  // Cuerpo, brazos hacia el volante y manos
  p.box(c.color, 0.62, 0.62, 0.42, x, y + 0.36, z);
  p.box(c.color, 0.17, 0.16, 0.56, x - 0.34, y + 0.4, z + 0.3, -0.5);
  p.box(c.color, 0.17, 0.16, 0.56, x + 0.34, y + 0.4, z + 0.3, -0.5);
  p.sph(c.skin, 0.2, x - 0.34, y + 0.28, z + 0.55);
  p.sph(c.skin, 0.2, x + 0.34, y + 0.28, z + 0.55);
  // Cabeza y ojos
  p.sph(c.skin, 0.62, x, y + 0.95, z + 0.02);
  p.box('#1a202c', 0.07, 0.09, 0.05, x - 0.13, y + 1.0, z + 0.31);
  p.box('#1a202c', 0.07, 0.09, 0.05, x + 0.13, y + 1.0, z + 0.31);
  if (c.extras.includes('mustache')) p.box('#2b1d14', 0.3, 0.07, 0.06, x, y + 0.86, z + 0.32);

  // Peinado
  const hair = c.hair.color;
  if (c.hair.style === 'afro') {
    p.sph(hair, 0.96, x, y + 1.08, z - 0.1);
  } else {
    p.sph(hair, 0.66, x, y + 1.01, z - 0.07, 1, 0.92, 1);
    if (c.hair.style === 'bun') p.sph(hair, 0.3, x, y + 1.12, z - 0.4);
    if (c.hair.style === 'braids') {
      p.cyl(hair, 0.12, 0.09, 0.55, x - 0.3, y + 0.66, z - 0.05);
      p.cyl(hair, 0.12, 0.09, 0.55, x + 0.3, y + 0.66, z - 0.05);
    }
  }

  // Sombrero
  if (c.hat) {
    const hy = y + 1.25;
    p.cyl(c.hat.color, c.hat.brim, c.hat.brim, 0.05, x, hy, z, 0, 0, 16);
    p.cyl(c.hat.color, c.hat.crown * 0.9, c.hat.crown, c.hat.height, x, hy + c.hat.height / 2, z, 0, 0, 14);
    p.cyl(c.hat.band, c.hat.crown + 0.03, c.hat.crown + 0.03, 0.09, x, hy + 0.08, z, 0, 0, 14);
  }

  // Lo que distingue a cada uno
  if (c.extras.includes('poncho')) {
    p.box(c.extraColor, 0.82, 0.38, 0.58, x, y + 0.5, z);
    p.box(c.accent, 0.84, 0.06, 0.6, x, y + 0.44, z);
    p.box('#1a202c', 0.84, 0.04, 0.6, x, y + 0.36, z);
  }
  if (c.extras.includes('ruana')) {
    p.box(c.extraColor, 0.86, 0.52, 0.62, x, y + 0.42, z);
    p.box('#4b5563', 0.88, 0.06, 0.64, x, y + 0.2, z);
  }
  if (c.extras.includes('scarf')) {
    p.cyl(c.extraColor, 0.5, 0.5, 0.12, x, y + 0.68, z);
    p.box(c.extraColor, 0.14, 0.34, 0.06, x + 0.14, y + 0.5, z + 0.24);
  }
  if (c.extras.includes('flower')) {
    const up = c.hair.style === 'afro' ? 0.22 : 0;
    p.sph(c.extraColor, 0.22, x + 0.3 + up * 0.5, y + 1.18 + up, z + 0.14);
    p.sph('#fcd116', 0.1, x + 0.33 + up * 0.5, y + 1.19 + up, z + 0.24);
  }
}
