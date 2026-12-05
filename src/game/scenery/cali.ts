import { Color3, StandardMaterial, Vector3 } from '@babylonjs/core';
import type { Kit, Side, Spot } from '../kit';
import { building, bus, cityLetters, cityProps, findPeak, lamp, nameSign, palm, roundTree, viewSpot, type ViewSpot } from './common';

const STONE = '#f4f2ec';
const BRONZE = '#8a5a2b';
const GOLD = '#e0b84a';
const TILE = '#b5523b';

/** Cristo Rey: la estatua blanca de brazos abiertos en lo alto del cerro. */
function cristo(k: Kit, x: number, z: number, ry: number, scale: number): void {
  k.at(x, z, ry, k.h(x, z) - 2, scale);
  k.frustum('#b9b4a8', 9, 9, 6.5, 6.5, 7, 0, 0, 0);
  k.box('#cfcabd', 5.6, 2, 5.6, 0, 8, 0);
  k.frustum(STONE, 4.4, 3.4, 2.8, 2.3, 12.5, 0, 9, 0);
  k.box(STONE, 3.5, 3.4, 2.5, 0, 20.4, 0);
  k.box(STONE, 17.5, 1.5, 1.7, 0, 20.6, 0);
  k.sph(STONE, 2.8, 0, 23.7, 0, { seg: 8 });
  k.done();
}

/** Las Tres Cruces del cerro: la del medio más alta. */
function crosses(k: Kit, x: number, z: number, ry: number, scale: number): void {
  k.at(x, z, ry, k.h(x, z) - 1.5, scale);
  k.box('#b9b4a8', 23, 2.4, 6, 0, 1.2, 0);
  for (const [cx, h] of [
    [-7.6, 15],
    [0, 21],
    [7.6, 15],
  ]) {
    k.box(STONE, 1.4, h, 1.4, cx, 2.4 + h / 2, 0);
    k.box(STONE, h * 0.44, 1.4, 1.4, cx, 2.4 + h * 0.72, 0);
  }
  k.done();
}

/** Monumento a Sebastián de Belalcázar: la estatua de bronce que señala la ciudad desde el mirador. */
function belalcazar(k: Kit, sp: Spot): void {
  const dark = '#6e4722';
  k.at(sp.x, sp.z, sp.ry, undefined, 1.5);
  k.cyl('#d9d2c2', 17, 17, 0.5, 0, 0.15, 0, { tess: 20 });
  k.frustum('#b9b4a8', 6, 6, 4.4, 4.4, 2, 0, 0.4, 0);
  k.box('#cfcabd', 3.6, 7, 3.6, 0, 5.9, 0);
  k.box('#b9b4a8', 4.4, 0.6, 4.4, 0, 9.7, 0);
  for (const lx of [-0.55, 0.55]) k.cyl(BRONZE, 0.7, 0.85, 3, lx, 11.5, 0, { tess: 6 });
  k.box(BRONZE, 2.2, 2.8, 1.3, 0, 14.3, 0);
  k.box(dark, 2.7, 4.6, 0.3, 0, 13.3, -0.85, { rx: -0.12 });
  k.sph(BRONZE, 1.25, 0, 16.4, 0, { seg: 6 });
  k.cyl(dark, 2.1, 2.1, 0.16, 0, 17.0, 0, { tess: 10 });
  k.cyl(dark, 1.0, 1.15, 0.75, 0, 17.4, 0, { tess: 8 });
  // El brazo derecho señala; la mano izquierda va sobre la espada.
  k.box(BRONZE, 3.3, 0.6, 0.6, 2.5, 15.5, 0.5, { rz: 0.16, ry: -0.3 });
  k.box(BRONZE, 0.55, 2.4, 0.55, -1.4, 14.0, 0.1);
  k.box('#d9dde3', 0.14, 3.4, 0.14, -1.75, 12.3, 0.4, { rx: 0.2 });
  k.done();
  // Barandas y bancas del mirador.
  for (let i = 0; i < 8; i++) {
    const a = sp.ry + Math.PI + ((i - 3.5) / 8) * 2.4;
    k.at(sp.x + Math.sin(a) * 12, sp.z + Math.cos(a) * 12, a);
    k.box('#e2e8f0', 4.4, 0.2, 0.2, 0, 1.3, 0);
    k.box('#e2e8f0', 0.2, 1.3, 0.2, -2.1, 0.65, 0);
    k.box('#e2e8f0', 0.2, 1.3, 0.2, 2.1, 0.65, 0);
    k.done();
  }
  k.shadeRound(sp.x, sp.z, 4, 18);
}

/** Capilla colonial blanca con espadaña (el campanario plano de la fachada) y techo de teja. */
function chapel(k: Kit, sp: Spot): void {
  const W = '#f6f3ea';
  k.at(sp.x, sp.z, sp.ry, undefined, 1.25);
  k.box(W, 9, 6.4, 14, 0, 3.2, -8.2);
  k.gable(TILE, 14.6, 3, 10, 0, 6.4, -8.2, { ry: Math.PI / 2 });
  // Fachada: más alta que la nave, con tres vanos para las campanas y remate en punta.
  k.box(W, 10.4, 9.6, 1.1, 0, 4.8, -0.6);
  k.gable(W, 10.4, 3.2, 1.1, 0, 9.6, -0.6);
  k.box(TILE, 10.8, 0.35, 1.5, 0, 9.5, -0.6);
  for (const bx of [-2.6, 0, 2.6]) {
    k.box('#3b2a1c', 1.3, 2.0, 1.2, bx, 7.9, -0.6);
    k.sph(GOLD, 0.8, bx, 7.7, -0.6, { seg: 5 });
  }
  k.box('#5a3d24', 2.4, 4.0, 0.3, 0, 2.0, 0.02);
  k.box('#5a3d24', 0.22, 2.2, 0.22, 0, 13.9, -0.6);
  k.box('#5a3d24', 1.3, 0.22, 0.22, 0, 14.4, -0.6);
  // Atrio empedrado.
  k.box('#c9c2b2', 14, 0.4, 7, 0, 0.1, 3.4);
  k.done();
  k.shade(sp.x - Math.sin(sp.ry) * 8, sp.z - Math.cos(sp.ry) * 8, 12, 18, sp.ry, 9);
}

/** Iglesia gótica blanca y azul, con una torre alta en el centro y dos más bajas a los lados (La Ermita). */
function gothicChurch(k: Kit, sp: Spot): void {
  const W = '#eef1f5';
  const B = '#8fb4d9';
  const D = '#4f6f96';
  k.at(sp.x, sp.z, sp.ry, undefined, 1.2);
  k.box(W, 12, 10.5, 18, 0, 5.25, -10.4);
  k.gable(D, 18.4, 4.6, 12.8, 0, 10.5, -10.4, { ry: Math.PI / 2 });
  k.box(W, 5.2, 18, 5.2, 0, 9, -1.6);
  k.frustum(B, 5.2, 5.2, 0, 0, 11, 0, 18, -1.6);
  k.box(D, 0.25, 2.2, 0.25, 0, 30, -1.6);
  k.box(D, 1.3, 0.25, 0.25, 0, 30.3, -1.6);
  for (const sx of [-1, 1]) {
    k.box(W, 3.6, 12, 3.6, sx * 4.5, 6, -1.3);
    k.frustum(B, 3.6, 3.6, 0, 0, 7, sx * 4.5, 12, -1.3);
    k.box(D, 1.1, 3.2, 0.2, sx * 4.5, 7.4, 0.56);
    k.cone(D, 1.1, 1.2, sx * 4.5, 9.6, 0.5, { tess: 4, sz: 0.2 });
  }
  k.box(D, 2.6, 4.4, 0.3, 0, 2.2, 1.05);
  k.cone(D, 2.6, 1.8, 0, 5.3, 1.0, { tess: 4, sz: 0.15 });
  k.cyl(B, 2.4, 2.4, 0.3, 0, 10.6, 1.05, { rx: Math.PI / 2, tess: 12 });
  k.cyl('#ffffff', 1.4, 1.4, 0.34, 0, 10.6, 1.07, { rx: Math.PI / 2, tess: 12 });
  for (const sx of [-1, 1]) {
    for (const z of [-5, -10.4, -15.8]) k.cone(B, 0.9, 2.6, sx * 5.6, 11.8, z, { tess: 4 });
  }
  k.done();
  k.shade(sp.x - Math.sin(sp.ry) * 10, sp.z - Math.cos(sp.ry) * 10, 14, 24, sp.ry, 18);
}

/** Un gato sentado: el grande de bronce (El Gato del Río) y sus "novias" de colores, más pequeñas. */
function cat(k: Kit, x: number, z: number, ry: number, scale: number, color: string, y?: number): void {
  k.at(x, z, ry + Math.PI / 2, y, scale);
  k.box('#8f8a7e', 7, 1.2, 4.2, 0, 0.6, 0);
  k.sph(color, 5.0, -0.2, 4.3, 0, { sx: 1.3, sy: 0.92, sz: 0.85, seg: 8 });
  for (const lx of [-2.1, 1.7]) {
    for (const lz of [-0.9, 0.9]) k.cyl(color, 1.0, 1.15, 2.6, lx, 2.3, lz, { tess: 6 });
  }
  k.sph(color, 3.5, 3.5, 6.1, 0, { seg: 8 });
  for (const ez of [-0.95, 0.95]) k.cone(color, 1.2, 1.5, 3.4, 8.1, ez, { tess: 4 });
  for (const ez of [-0.72, 0.72]) k.sph('#f6e27a!0.8', 0.55, 4.95, 6.45, ez, { seg: 5 });
  k.sph('#3b2412', 0.5, 5.25, 5.8, 0, { seg: 5 });
  k.tube(color, [new Vector3(-3.2, 4.4, 0), new Vector3(-4.8, 5.2, 0), new Vector3(-5.3, 7.2, 0), new Vector3(-4.5, 9.0, 0), new Vector3(-3.4, 9.5, 0)], 0.42);
  k.done();
}

/** Las trompetas gigantes doradas de la plazoleta de la salsa. */
function trumpets(k: Kit, sp: Spot): void {
  k.at(sp.x, sp.z, sp.ry, undefined, 1.3);
  k.cyl('#d9d2c2', 15, 15, 0.5, 0, 0.15, 0, { tess: 18 });
  k.box('#2d3748', 9, 1.4, 4, 0, 0.9, 0);
  for (const [cx, tilt, len] of [
    [-3, 0.5, 10],
    [0, 0, 12.5],
    [3, -0.5, 10],
  ]) {
    const ax = -Math.sin(tilt);
    const ay = Math.cos(tilt);
    const by = 1.6 + (len / 2) * ay;
    const bx = cx + (len / 2) * ax;
    k.cyl(GOLD, 0.6, 0.6, len, bx, by, 0, { rz: tilt, tess: 8 });
    // La campana de la trompeta, arriba; y los pistones, a media altura.
    k.cyl(GOLD, 4.0, 0.7, 3.0, bx + ax * (len / 2 + 1.3), by + ay * (len / 2 + 1.3), 0, { rz: tilt, tess: 12 });
    for (const off of [-1.1, 0, 1.1]) k.cyl(GOLD, 0.5, 0.5, 1.6, bx + ax * off + ay * 0.7, by + ay * off - ax * 0.7, 0, { rz: tilt, tess: 6 });
  }
  k.done();
  k.shadeRound(sp.x, sp.z, 6, 10);
}

/** Catedral blanca de dos torres con cúpulas, frente a la plaza. */
function cathedral(k: Kit, x: number, z: number, ry: number): void {
  const W = '#f1ede2';
  const G = '#9aa3ae';
  k.at(x, z, ry, undefined, 1.15);
  k.box(W, 20, 12, 24, 0, 6, -12);
  k.gable(G, 24.4, 4, 20.6, 0, 12, -12, { ry: Math.PI / 2 });
  k.gable(W, 11, 3.4, 1, 0, 12, 0.2);
  for (const sx of [-1, 1]) {
    k.box(W, 5.4, 19, 5.4, sx * 7.6, 9.5, -2.4);
    k.box('#3b4252', 1.6, 3, 0.3, sx * 7.6, 15.5, 0.36);
    k.sph(G, 5.2, sx * 7.6, 19, -2.4, { sy: 0.85, seg: 8 });
    k.box(G, 0.2, 2.2, 0.2, sx * 7.6, 22.3, -2.4);
    k.box(G, 1.1, 0.2, 0.2, sx * 7.6, 22.8, -2.4);
  }
  for (const cx of [-3.3, -1.1, 1.1, 3.3]) k.cyl(W, 0.9, 0.9, 9, cx, 4.5, 0.8, { tess: 8 });
  k.box(W, 10, 1, 2.2, 0, 9.5, 0.6);
  k.box('#5a3d24', 3, 5.4, 0.3, 0, 2.7, 0.05);
  k.done();
  k.shade(x - Math.sin(ry) * 13, z - Math.cos(ry) * 13, 22, 28, ry, 16);
}

/** Edificio alto de vidrio oscuro con franjas claras y antena: el más alto de la ciudad. */
function tower(k: Kit, x: number, z: number): void {
  k.at(x, z, 0.3);
  k.box('win:#4a5868', 15, 96, 15, 0, 48, 0, { tile: [2.5, 3.2] });
  for (const sx of [-1, 1]) k.box('#e2e8f0', 1.4, 96, 15.4, sx * 5, 48, 0);
  k.box('#2d3748', 11, 5, 11, 0, 98.5, 0);
  k.cyl('#d81e2c', 0.5, 0.7, 20, 0, 111, 0, { tess: 6 });
  k.cyl('#ffffff', 0.55, 0.55, 5, 0, 108, 0, { tess: 6 });
  k.done();
  k.shade(x, z, 15, 15, 0.3, 60);
}

/**
 * Estadio Olímpico Pascual Guerrero, como es: un óvalo cerrado de tribunas de dos pisos con sillas azules,
 * la pista atlética azul alrededor de la cancha y, encima, el anillo de bóvedas blancas en gajos sobre
 * columnas blancas inclinadas. Al lado, las piscinas.
 *
 * La carrera entra por una puerta bajo la tribuna y termina sobre la recta de la pista atlética, con la
 * cancha al lado. Las medidas están pensadas para que la carretera (sin zona de escape, ver `narrows`
 * en la pista) quepa justo en esa recta.
 */
function stadium(k: Kit): void {
  const t = k.track;
  const mats = k.host.mats;
  const end = t.pointAt(t.length);
  /** Mitad del largo de las rectas; radio de las curvas en el borde de la tribuna; a qué distancia del eje va la carretera. */
  const A = 42;
  const R0 = 52;
  const ROAD = 37;
  // Ejes del estadio: `a` a lo largo (el sentido de la carrera) y `l` de lado (hacia la cancha, a la izquierda).
  const ax = end.tx;
  const az = end.tz;
  const lx = -end.nx;
  const lz = -end.nz;
  // El final de la carretera queda poco antes de la curva del fondo.
  const cx = end.x - ax * 50 + lx * ROAD;
  const cz = end.z - az * 50 + lz * ROAD;
  const y0 = t.elevAt(t.length - 60);
  const yaw = Math.atan2(ax, az);
  const world = (along: number, lat: number) => ({ x: cx + ax * along + lx * lat, z: cz + az * along + lz * lat });
  k.reserve(cx, cz, 150);
  k.landmarks.push({ name: 'Estadio Pascual Guerrero', s: t.finishS - 190 });

  // Sillas azules, con algo de hinchada de rojo.
  const seatTex = mats.texture('tex-seats', 128, 128, (ctx, w, h) => {
    const blues = ['#1f5fbf', '#2a74d9', '#1b52a8', '#2468c9'];
    for (let y = 0; y < h; y += 8) {
      ctx.fillStyle = blues[(y / 8) % blues.length];
      ctx.fillRect(0, y, w, 8);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, y + 7, w, 1);
      for (let x = 0; x < w; x += 6) ctx.fillRect(x + 5, y, 1, 7);
    }
    const fans = ['#e03131', '#e03131', '#ffffff', '#f8d7da', '#c92a2a'];
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = fans[i % fans.length];
      ctx.fillRect(((i * 37) % 21) * 6 + 1, ((i * 53) % 16) * 8 + 1, 4, 5);
    }
  });
  const seats = new StandardMaterial('seats', k.scene);
  seats.diffuseTexture = seatTex;
  seats.emissiveColor = new Color3(0.3, 0.3, 0.3);
  seats.specularColor = Color3.Black();
  seats.backFaceCulling = false;
  mats.register('seats', seats);

  const CONCRETE = '#9aa0a8';
  const WHITE = '#ffffff';
  /** Un módulo de tribuna en el punto (along, lat) del borde interior, mirando hacia afuera según (oa, ol). */
  const bay = (along: number, lat: number, oa: number, ol: number, curve: boolean) => {
    const p = world(along, lat);
    const ox = ax * oa + lx * ol;
    const oz = az * oa + lz * ol;
    /** Ancho del módulo a un radio dado: en las curvas se abre hacia afuera. */
    const width = (r: number) => (curve ? 2 * r * Math.sin(Math.PI / 28) : 14) + 0.3;
    /** Dice si a ese radio el módulo queda encima de la carretera (ahí va la puerta, sin tribuna baja ni columnas). */
    const overRoad = (r: number, reach: number) => {
      const qa = along + oa * (r - R0);
      const ql = lat + ol * (r - R0);
      return Math.abs(ql + ROAD) < reach && qa < 56;
    };
    // El frente (z local positivo) mira hacia la cancha.
    k.at(p.x, p.z, Math.atan2(-ox, -oz), y0);
    if (!overRoad(58, 20)) {
      // Piso de abajo: losa inclinada, sillas, muro del frente y muro de atrás.
      k.box(CONCRETE, width(58), 0.9, 13.4, 0, 4.1, -6.2, { rx: 0.45 });
      k.plane('seats', width(58), 13.3, 0, 4.57, -5.97, { rx: -1.12 });
      k.box('#e8ecf1', width(52), 3.2, 0.6, 0, 0.2, 0.1);
      k.box(CONCRETE, width(64), 9.4, 0.8, 0, 2.7, -12.2);
    }
    // Piso de arriba: losa inclinada (por fuera se le ve la panza de concreto), sillas y baranda.
    k.box(CONCRETE, width(71), 0.9, 16.8, 0, 14.12, -19.24, { rx: 0.571 });
    k.plane('seats', width(71), 16.6, 0, 14.57, -18.96, { rx: -1.0 });
    k.box('#e8ecf1', width(64), 1.2, 0.5, 0, 10.4, -11.9);
    if (!overRoad(78, 23)) k.box(CONCRETE, 1.3, 21, 1.3, width(78) / 2, 8.5, -25.6);
    // Columnas blancas en V, por fuera: una pata hacia la tribuna y otra hacia el borde del techo.
    if (!overRoad(82, 23)) {
      k.cyl(WHITE, 0.9, 1.1, 22.3, width(82) / 2, 9.25, -27, { rx: 0.272, tess: 6 });
      k.cyl(WHITE, 0.8, 1.0, 21.4, width(82) / 2, 9.05, -31.7, { rx: -0.16, tess: 6 });
    }
    // El techo: una bóveda blanca por módulo, más ancha hacia afuera y levantada hacia la cancha.
    // (Con un poco de brillo propio: desde abajo la lona se ve clara, y desde arriba se siguen notando los gajos.)
    k.cyl('#ffffff!0.2', width(49), width(86), 37.7, 0, 23.8, -15.5, { rx: Math.PI / 2 - 0.192, sz: 0.3, tess: 8 });
    k.done();
  };
  for (let i = 0; i < 6; i++) {
    const along = -A + 14 * (i + 0.5);
    bay(along, R0, 0, 1, false);
    bay(-along, -R0, 0, -1, false);
  }
  for (let i = 0; i < 14; i++) {
    const phi = (Math.PI * (i + 0.5)) / 14;
    const c = Math.cos(phi);
    const sn = Math.sin(phi);
    bay(A + R0 * sn, R0 * c, sn, c, true);
    bay(-A - R0 * sn, -R0 * c, -sn, -c, true);
  }

  // La cancha y la pista atlética azul. Donde pasa la carretera (la recta de este lado) no se pinta pista.
  const yField = y0 + 0.45;
  k.at(cx, cz, yaw, yField);
  k.box('#3f9a3f', 52, 0.5, 88, 0, -0.25, 0);
  for (let i = -3; i <= 3; i++) if (i % 2 === 0) k.box('#4aa84a', 48, 0.06, 12, 0, 0.02, i * 12);
  // Líneas: borde, mitad y áreas.
  const line = (w: number, d: number, x: number, z: number) => k.box('#ffffff', w, 0.05, d, x, 0.06, z);
  line(48, 0.5, 0, -42);
  line(48, 0.5, 0, 42);
  line(0.5, 84, -24, 0);
  line(0.5, 84, 24, 0);
  line(48, 0.5, 0, 0);
  for (const sz of [-1, 1]) {
    line(26, 0.5, 0, sz * 30);
    line(0.5, 12, -13, sz * 36);
    line(0.5, 12, 13, sz * 36);
    // Arcos.
    k.box('#ffffff', 7.3, 2.4, 0.2, 0, 1.2, sz * 42.4);
  }
  k.cyl('#ffffff', 14, 14, 0.05, 0, 0.05, 0, { tess: 20 });
  k.cyl('#3f9a3f', 13, 13, 0.06, 0, 0.055, 0, { tess: 20 });
  // Recta del otro lado (la de este lado es la carretera).
  k.box('#2f6fd6', 22, 0.3, 84, -ROAD, -0.15, 0);
  for (const lane of [-8, -4, 0, 4, 8]) k.box('#dbe7fb', 0.25, 0.04, 84, -ROAD + lane, 0.02, 0);
  k.done();
  const UPV = new Vector3(0, 1, 0);
  for (const end2 of [-1, 1]) {
    const inner: Vector3[] = [];
    const outer: Vector3[] = [];
    const flush = () => {
      if (inner.length > 1) k.strip('#2f6fd6', [...inner], [...outer], () => UPV);
      inner.length = 0;
      outer.length = 0;
    };
    for (let i = 0; i <= 28; i++) {
      const phi = (Math.PI * i) / 28;
      const along = end2 * (A + 37 * Math.sin(phi));
      const lat = end2 * 37 * Math.cos(phi);
      // Sobre la carretera no va pista: ahí manda el asfalto.
      if (Math.abs(lat + ROAD) < 14 && along < 54) {
        flush();
        continue;
      }
      const pi = world(end2 * (A + 26 * Math.sin(phi)), end2 * 26 * Math.cos(phi));
      const po = world(end2 * (A + 48 * Math.sin(phi)), end2 * 48 * Math.cos(phi));
      inner.push(new Vector3(pi.x, yField, pi.z));
      outer.push(new Vector3(po.x, yField, po.z));
    }
    flush();
  }

  // El nombre, por fuera, sobre la puerta por donde entra la carrera; y la pantalla, al fondo.
  const gate = world(-A - Math.sqrt(87 * 87 - ROAD * ROAD), -ROAD);
  const name = mats.sign({ text: 'ESTADIO OLÍMPICO PASCUAL GUERRERO', ratio: 11, bg: '#0b3d91', fg: '#ffffff' });
  k.at(gate.x, gate.z, yaw + Math.PI, y0);
  k.box('#0b3d91', 46, 5, 0.6, 0, 13.4, 0);
  k.sign(name, 44, 4, 0, 13.4, 0.35);
  k.done();
  const screen = world(A + 50.5, -6);
  k.at(screen.x, screen.z, yaw + Math.PI, y0);
  k.box('#1a202c', 26, 9, 0.8, 0, 14, 0);
  k.sign(mats.sign({ text: 'CALI', sub: 'Capital deportiva de América', ratio: 2.9, bg: '#0b1f4d', fg: '#ffffff' }), 24.6, 8.4, 0, 14, 0.45);
  k.done();

  // Las piscinas, al lado.
  const pool = world(10, 122);
  k.at(pool.x, pool.z, yaw, y0);
  k.box('#d9dde3', 34, 0.5, 78, 0, 0.1, 0);
  k.box('#35c4dc', 25, 0.3, 50, 0, 0.3, -9);
  k.box('#35c4dc', 21, 0.3, 21, 0, 0.3, 26);
  for (let i = -3; i <= 3; i++) k.box('#ffffff', 0.25, 0.04, 50, i * 3.1, 0.47, -9);
  k.box('#e8ecf1', 4, 9, 4, 0, 4.6, 37.5);
  k.box('#e8ecf1', 6, 0.5, 7, 0, 9, 34.5);
  k.box('#9aa0a8', 7, 3.6, 78, 20.5, 1.8, 0, { rz: 0.2 });
  k.done();
}

/** Loma de la Cruz: la cruz de piedra en lo alto y los quioscos de artesanías con techo de teja. */
function crossHill(k: Kit, sp: Spot): void {
  k.at(sp.x, sp.z, sp.ry, undefined, 1.2);
  k.box('#c9c2b2', 22, 0.5, 14, 0, 0.15, -6);
  k.frustum('#b9b4a8', 5, 5, 3.4, 3.4, 2.4, 0, 0.3, -8);
  k.box('#e2ded2', 1.1, 9, 1.1, 0, 7.2, -8);
  k.box('#e2ded2', 4.6, 1.1, 1.1, 0, 9.2, -8);
  for (const kx of [-8, 8]) {
    for (const kz of [-2.5, -10]) {
      k.box('#f3e3b4', 4.6, 2.6, 3.6, kx, 1.5, kz);
      k.gable(TILE, 5.6, 1.5, 4.6, kx, 2.8, kz);
      k.box(k.pick(['#d6336c', '#2f9e44', '#f97316', '#1d5fd1']), 4.0, 0.9, 0.2, kx, 1.5, kz + 1.85);
    }
  }
  k.done();
  k.shade(sp.x - Math.sin(sp.ry) * 8, sp.z - Math.cos(sp.ry) * 8, 22, 14, sp.ry, 6);
}

/** Parque del Perro: la estatua del perro sobre su pedestal, en un parquecito redondo. */
function dogPark(k: Kit, sp: Spot): void {
  const D = '#d9c7a8';
  k.at(sp.x, sp.z, sp.ry + Math.PI / 2, undefined, 1.5);
  k.cyl('#7fb548', 14, 14, 0.4, 0, 0.1, 0, { tess: 18 });
  k.cyl('#d9d2c2', 7, 7, 0.5, 0, 0.2, 0, { tess: 14 });
  k.box('#8f8a7e', 5.6, 2.2, 2.6, 0, 1.4, 0);
  // Cuerpo, patas, cabeza con hocico y orejas caídas, y la cola.
  k.box(D, 3.6, 1.5, 1.4, 0, 4.3, 0);
  for (const lx of [-1.4, 1.4]) {
    for (const lz of [-0.45, 0.45]) k.cyl(D, 0.42, 0.5, 1.5, lx, 3.2, lz, { tess: 6 });
  }
  k.sph(D, 1.6, 2.2, 5.4, 0, { seg: 6 });
  k.box(D, 1.1, 0.7, 0.8, 3.1, 5.1, 0);
  k.sph('#3b2412', 0.4, 3.65, 5.2, 0, { seg: 4 });
  for (const ez of [-0.7, 0.7]) k.box('#8a5a2b', 0.3, 1.0, 0.6, 2.0, 5.5, ez, { rx: ez > 0 ? 0.3 : -0.3 });
  k.box(D, 0.3, 1.4, 0.3, -1.9, 5.2, 0, { rz: 0.6 });
  k.done();
  k.shadeRound(sp.x, sp.z, 5, 6);
}

/** Muro que cierra cada extremo del recorrido. */
function endWall(k: Kit, s: number): void {
  const t = k.track;
  const i = t.indexAt(s);
  const p = t.samples[i];
  k.at(p.x, p.z, Math.atan2(p.tx, p.tz), t.elev[i]);
  k.box('#cfd4da', (t.halfWidth + t.wall[i]) * 2 + 1, 1.3, 0.8, 0, 0.5, 0);
  k.box('#d81e2c', (t.halfWidth + t.wall[i]) * 2 + 1, 0.3, 0.84, 0, 0.95, 0);
  k.done();
}

/**
 * Cali, de occidente a sur: la loma de Belalcázar, el río Cali con su gato, el Túnel Mundialista
 * bajo el Bulevar del Río, La Ermita, el centro con sus palmas y el estadio, con el Cristo Rey
 * y las Tres Cruces en los cerros.
 */
export function cali(k: Kit): void {
  const t = k.track;
  const L = t.length;
  const rel = (x: number, z: number) => t.heightAt(x, z) - t.lastRoad;
  const flatLand = (x: number, z: number) => Math.abs(rel(x, z)) < 5;
  /** Distancia a lo largo de la pista del punto de control `u`, y la misma como parte del largo (0 a 1). */
  const at = (u: number) => t.ctrlS(u);
  const fr = (u: number) => at(u) / L;
  /** El lado de la pista que da al río en el punto `s`. */
  const riverSide = (s: number): Side => {
    const a = k.spot(s, 'in', 20);
    const b = k.spot(s, 'out', 20);
    return t.riverDistance(a.x, a.z) < t.riverDistance(b.x, b.z) ? 'in' : 'out';
  };
  const other = (side: Side): Side => (side === 'in' ? 'out' : 'in');

  endWall(k, 2);
  endWall(k, L - 2);
  stadium(k);

  // --- En los cerros: el Cristo Rey y las Tres Cruces, donde se alcancen a ver desde el kart.
  const hillSpot = (area: { x0: number; x1: number; z0: number; z1: number }, height: number, peak: { x: number; z: number }) => {
    // Un solo tamaño: probar varios triplica la búsqueda y aquí los cerros quedan a buena distancia.
    const scale = 1.5;
    const found = viewSpot(k, area, height * scale - 2, (x, z) => k.edge(x, z) > 45 && rel(x, z) > 8);
    if (found) return { ...found, scale };
    return { ...findPeak(k, peak.x, peak.z, 60), s: at(5), from: at(5) - 30, score: 0, scale };
  };
  /** Deja libre la franja por donde se mira desde la pista hacia el monumento. */
  const clearView = (spot: ViewSpot) => {
    for (const s of [spot.from, (spot.from + spot.s) / 2, spot.s]) {
      const p = t.pointAt(s);
      const d = Math.hypot(spot.x - p.x, spot.z - p.z);
      for (let a = 14; a < Math.min(90, d - 30); a += 9) k.reserve(p.x + ((spot.x - p.x) / d) * a, p.z + ((spot.z - p.z) / d) * a, 8);
    }
  };
  const facing = (spot: ViewSpot) => {
    const p = t.pointAt(spot.from);
    return Math.atan2(p.x - spot.x, p.z - spot.z);
  };
  k.cast = false;
  const tc = hillSpot({ x0: -600, x1: -350, z0: 170, z1: 400 }, 23, { x: -470, z: 290 });
  k.reserve(tc.x, tc.z, 18);
  clearView(tc);
  crosses(k, tc.x, tc.z, facing(tc), tc.scale);
  nameSign(k, tc.from + 30, 'out', 'Cerro de las Tres Cruces');
  const cr = hillSpot({ x0: -380, x1: -130, z0: -320, z1: -90 }, 25, { x: -250, z: -200 });
  k.reserve(cr.x, cr.z, 16);
  clearView(cr);
  cristo(k, cr.x, cr.z, facing(cr), cr.scale);
  nameSign(k, cr.from + 30, 'out', 'Cristo Rey');
  k.cast = true;

  // --- Tramo 1: el mirador de Belalcázar y la capilla de San Antonio, en la loma.
  // La estatua va adelante de la salida: desde la parrilla se ve completa, señalando la ciudad.
  const mirador = k.findSpot((t.startS + 92) / L, 'in', 20, 15, 4) ?? k.findSpot((t.startS + 92) / L, 'out', 20, 15, 4);
  if (mirador) {
    belalcazar(k, mirador);
    k.landmarks.push({ name: 'Mirador de Belalcázar', s: t.startS + 4 });
  }
  // La capilla va en el exterior de una curva de la loma: hacia allá mira el piloto al llegar.
  let sanAntonio: (Spot & { s: number; side: Side }) | null = null;
  for (const c of t.corners(12)) {
    const s = c.idx * t.ds;
    if (s < at(2.5) || s > at(13)) continue;
    const p = t.samples[c.idx];
    const off = t.halfWidth + 17;
    const x = p.x + p.nx * c.side * off;
    const z = p.z + p.nz * c.side * off;
    const ry = Math.atan2(-c.side * p.nx, -c.side * p.nz);
    if (k.edge(x, z) < 15.5 || k.edge(x - Math.sin(ry) * 18, z - Math.cos(ry) * 18) < 9) continue;
    if (!k.claim(x - Math.sin(ry) * 9, z - Math.cos(ry) * 9, 15)) continue;
    k.reserve(x + Math.sin(ry) * 4.5, z + Math.cos(ry) * 4.5, 13);
    sanAntonio = { x, z, ry, s, side: c.side === t.inside ? 'in' : 'out' };
    break;
  }
  if (sanAntonio) {
    chapel(k, sanAntonio);
    nameSign(k, sanAntonio.s - 40, sanAntonio.side, 'Capilla de San Antonio');
  }
  // Casas blancas de teja del barrio, a los dos lados de la bajada.
  for (const side of ['in', 'out'] as const) {
    k.along(fr(1.4), fr(14.6), 13, side, 13, (sp) => {
      if (k.rnd() < 0.5 || !k.claim(sp.x, sp.z, 5.2)) return;
      const w = k.rand(7, 9.5);
      const h = k.rand(4.2, 6.4);
      k.at(sp.x, sp.z, sp.ry, k.h(sp.x, sp.z) - 2);
      k.box(k.pick(['#f6f3ea', '#f6f3ea', '#f3e3b4', '#e9d9c4']), w, h + 2, 7, 0, (h + 2) / 2, -3.5);
      k.gable(TILE, w + 0.8, 2.2, 8, 0, h + 2, -3.5);
      k.box('#5a3d24', 1.4, 2.6, 0.2, k.rand(-2, 2), 3.3, 0.02);
      k.done();
    });
  }

  // --- Tramo 2: el Gato del Río y sus novias, junto al agua.
  const sCat = at(15.55);
  const bank = riverSide(sCat);
  const riverHalf = t.def.river?.half ?? 0;
  /** Un sitio en la orilla, entre la avenida y el agua (o null si ahí no cabe). */
  const onBank = (s: number, dist: number, r: number): Spot | null => {
    const sp = k.spot(s, bank, dist);
    if (t.riverDistance(sp.x, sp.z) < riverHalf + 5 || t.edgeDistance(sp.x, sp.z) < dist - 1.5) return null;
    return k.claim(sp.x, sp.z, r) ? sp : null;
  };
  const gato = onBank(sCat, 15, 8);
  if (gato) {
    cat(k, gato.x, gato.z, gato.ry, 1.5, BRONZE);
    k.shadeRound(gato.x, gato.z, 6.5, 6);
    nameSign(k, sCat - 45, bank, 'El Gato del Río');
  }
  ['#e86fa3', '#38bdf8', '#f6d743', '#7c3aed', '#f97316'].forEach((color, i) => {
    const sp = onBank(sCat + 36 + i * 27, 12.5, 4);
    if (sp) cat(k, sp.x, sp.z, sp.ry + k.rand(-0.5, 0.5), 0.62, color);
  });

  // El Bulevar del Río va encima del túnel: palmas, faroles y bancas a todo lo largo.
  for (const tn of t.tunnels) {
    const edge = t.tunnelInner + 2.4;
    for (let i = tn.from + 4; i < tn.to - 3; i += 7) {
      const p = t.samples[i];
      const y = t.ground[i] - 0.5;
      for (const side of [-1, 1]) {
        const x = p.x + p.nx * side * edge;
        const z = p.z + p.nz * side * edge;
        // No se pone nada donde otra calle cruza por encima del túnel.
        if (t.edgeDistance(x, z) < t.tunnelInner + 1 - t.halfWidth) continue;
        const ry = Math.atan2(-p.nx * side, -p.nz * side);
        const n = Math.round((i - tn.from) / 7);
        if (n % 2 === 0) {
          k.at(x, z, k.rnd() * 6.28, y, 1.25);
          k.cyl('#9a7b52', 0.34, 0.56, 8.6, 0, 4.1, 0, { tess: 6 });
          for (let q = 0; q < 6; q++) {
            const a = (q / 6) * Math.PI * 2;
            k.cone('#2f8f4e', 1.2, 4.4, Math.sin(a) * 1.7, 8.0, Math.cos(a) * 1.7, { tess: 4, rx: 1.95, ry: a, sz: 0.35 });
          }
          k.done();
        } else {
          k.at(x, z, ry, y);
          k.cyl('#2d3748', 0.14, 0.2, 4.4, 0, 2.2, 0, { tess: 6 });
          k.sph('#fff2c2!1', 0.7, 0, 4.6, 0, { seg: 5 });
          k.box('#8a5a3c', 3.2, 0.2, 0.9, 0, 0.7, -2.4);
          k.box('#4a5568', 0.2, 0.7, 0.8, -1.3, 0.35, -2.4);
          k.box('#4a5568', 0.2, 0.7, 0.8, 1.3, 0.35, -2.4);
          k.done();
        }
      }
    }
    k.landmarks.push({ name: 'Bulevar del Río', s: t.wrap(tn.to * t.ds + 40) });
  }

  // La Ermita, a la salida del túnel, del lado del río.
  const sErmita = at(21.75);
  const ermita = k.findSpot(sErmita / L, riverSide(sErmita), 17, 15, 22) ?? k.findSpot(sErmita / L, other(riverSide(sErmita)), 17, 15, 22);
  if (ermita) {
    gothicChurch(k, ermita);
    nameSign(k, ermita.s - 50, ermita.side, 'La Ermita');
  }

  // --- Tramo 3: al otro lado del río, la torre más alta y las trompetas de la salsa.
  const tw = k.clearSpot(300, 195, 16);
  if (tw) tower(k, tw.x, tw.z);
  const sSalsa = at(24.6);
  const salsa = k.findSpot(sSalsa / L, 'in', 16, 10, 6) ?? k.findSpot(sSalsa / L, 'out', 16, 10, 6);
  if (salsa) {
    trumpets(k, salsa);
    nameSign(k, salsa.s - 45, salsa.side, 'Plazoleta de la Salsa');
  }

  // La plaza de las palmas altas, con su estatua y la catedral al fondo.
  const sPlaza = at(30.1);
  const plaza = k.findSpot(sPlaza / L, 'out', 12, 24, 44, flatLand) ?? k.findSpot(sPlaza / L, 'in', 12, 24, 44, flatLand);
  if (plaza) {
    const bx = -Math.sin(plaza.ry);
    const bz = -Math.cos(plaza.ry);
    const cx = plaza.x + bx * 17;
    const cz = plaza.z + bz * 17;
    k.at(cx, cz, plaza.ry);
    k.box('#e6dccb', 36, 0.3, 36, 0, 0.05, 0);
    k.box('#b9b4a8', 3, 4.6, 3, 0, 2.3, 0);
    k.cyl(BRONZE, 0.9, 1.1, 3.6, 0, 6.4, 0, { tess: 6 });
    k.sph(BRONZE, 1.1, 0, 8.7, 0, { seg: 6 });
    k.done();
    for (const px of [-13, -4.5, 4.5, 13]) {
      for (const pz of [-13, -4.5, 4.5, 13]) {
        if (Math.abs(px) < 6 && Math.abs(pz) < 6) continue;
        const c = Math.cos(plaza.ry);
        const s = Math.sin(plaza.ry);
        palm(k, cx + px * c + pz * s, cz - px * s + pz * c, 1.75);
      }
    }
    cathedral(k, plaza.x + bx * 37, plaza.z + bz * 37, plaza.ry);
    nameSign(k, plaza.s - 50, plaza.side, 'Plaza de Cayzedo');
  }
  // Sobre la Quinta: la Loma de la Cruz, en lo alto de la subidita, y más adelante el Parque del Perro.
  const sCruz = at(32);
  const cruz = k.findSpot(sCruz / L, 'out', 13, 13, 14) ?? k.findSpot(sCruz / L, 'in', 13, 13, 14);
  if (cruz) {
    crossHill(k, cruz);
    nameSign(k, cruz.s - 50, cruz.side, 'Loma de la Cruz');
  }
  const sPerro = at(34.2);
  const perro = k.findSpot(sPerro / L, 'in', 16, 11, 6) ?? k.findSpot(sPerro / L, 'out', 16, 11, 6);
  if (perro) {
    dogPark(k, perro);
    nameSign(k, perro.s - 45, perro.side, 'Parque del Perro');
  }
  cityLetters(k, at(36.2), 'out', 'CALI');

  // Buses azules articulados sobre la calle Quinta.
  for (const u of [30.9, 33.2, 35.3]) {
    const sp = k.spot(at(u), 'in', 10.5);
    if (k.edge(sp.x, sp.z) > 9.5 && k.claim(sp.x, sp.z, 10)) bus(k, sp, '#1c5fb0', '#8ed13a');
  }

  // --- Lo de cualquier barrio: gasolinera, supermercados, tiendas, taxis y vendedores.
  cityProps(k, 'out');

  // Palmas y faroles en las avenidas del valle.
  for (const [u0, u1] of [
    [15.4, 17.2],
    [21.8, 22.4],
    [23.6, 27.2],
    [28.2, 37.2],
  ]) {
    for (const side of ['in', 'out'] as const) {
      k.along(fr(u0), fr(u1), 15, side, 9.6, (sp, i) => {
        if (!k.claim(sp.x, sp.z, 2.4)) return;
        if (i % 3 === 2) lamp(k, sp);
        else palm(k, sp.x, sp.z, k.rand(0.95, 1.2), false);
      });
    }
  }

  // El centro: edificios claros en el valle (en la loma no, para no tapar la vista).
  const tints = ['#f1ede2', '#e7dfcf', '#dfe6ee', '#f4d9b0', '#c9d7e3', '#f6f1e7'];
  k.scatter(
    74,
    14,
    82,
    9,
    (x, z) => building(k, x, z, k.pick([0, Math.PI / 2, 0.35]), k.rand(8, 13), k.rand(8, 13), k.rand(9, 34), k.pick(tints), TILE),
    (x, z) => x > -60 && flatLand(x, z),
  );

  // Samanes grandes junto al río, guayacanes y palmas.
  k.scatter(32, 10.5, 70, 5.2, (x, z) => roundTree(k, x, z, k.rand(1.2, 1.7), k.pick(['#2f7d3a', '#3c8f47']), 4), (x, z) => t.riverDistance(x, z) < 70 || x < -150);
  k.scatter(20, 10.5, 86, 4.2, (x, z) => roundTree(k, x, z, k.rand(0.8, 1.15), k.pick(['#e86fa3', '#f2c618']), 4), (x, z) => rel(x, z) < 9);
  k.scatter(26, 10.5, 110, 3.2, (x, z) => palm(k, x, z, k.rand(0.9, 1.3), false), (x, z) => x > -200 && rel(x, z) < 7);

  // Lejos de la pista: casas que suben por las laderas y bosque en los cerros.
  k.cast = false;
  const walls = ['#c0603a', '#d9c7a8', '#cc7a4e', '#e8dcc6', '#b5523b', '#d08a5c'];
  k.scatter(
    170,
    45,
    330,
    3.4,
    (x, z) => {
      const w = k.rand(4, 6.5);
      const d = k.rand(4, 6);
      const h = k.rand(3.4, 7) + 1.8;
      k.at(x, z, k.rnd() * Math.PI, k.h(x, z) - 1.8);
      k.box(`win:${k.pick(walls)}`, w, h, d, 0, h / 2, 0, { tile: [2.2, 2.8] });
      k.box(k.pick(['#9aa3ae', '#b0623f', '#7d8590']), w + 0.4, 0.25, d + 0.4, 0, h + 0.12, 0);
      k.done();
    },
    (x, z) => {
      const r = rel(x, z);
      return x < -180 && r > 6 && r < 70;
    },
  );
  k.scatter(52, 60, 380, 5.5, (x, z) => roundTree(k, x, z, k.rand(1.5, 2.4), k.pick(['#2f7d3a', '#2a6e35']), 3), (x, z) => rel(x, z) > 8);
  k.cast = true;
}
