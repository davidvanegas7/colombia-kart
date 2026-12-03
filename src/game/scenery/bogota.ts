import { Vector3 } from '@babylonjs/core';
import type { Kit, Spot } from '../kit';
import { building, bus, cityLetters, cityProps, colonialHouse, findPeak, lamp, nameSign, pine, roundTree, viewSpot } from './common';
import type { ViewSpot } from './common';

/** Catedral de piedra con dos torres y cúpula, frente a la plaza. */
function cathedral(k: Kit, sp: Spot): void {
  const stone = 'blocks:#e9dfc8';
  k.at(sp.x, sp.z, sp.ry, k.h(sp.x, sp.z) - 0.8);
  k.box('#cfc8b8', 26, 1.0, 9, 0, 0.5, 4);
  k.box(stone, 22, 13.8, 14, 0, 6.9, -7, { tile: [1.1, 0.9] });
  k.gable(stone, 3, 3.6, 11, 0, 13.8, -0.4, { ry: Math.PI / 2 });
  for (const tx of [-8.5, 8.5]) {
    k.box(stone, 5, 21.8, 5, tx, 10.9, -1.5, { tile: [1.1, 0.9] });
    k.box('#f4eeda', 5.6, 0.5, 5.6, tx, 22, -1.5);
    k.cyl(stone, 3.6, 3.6, 3, tx, 23.7, -1.5, { tess: 8 });
    k.sph('#7d9484', 3.8, tx, 25.4, -1.5, { sy: 0.8 });
    k.cyl('#d9c27a', 0.14, 0.14, 1.8, tx, 27.6, -1.5, { tess: 5 });
    k.box('#3b2a1a', 1.6, 2.6, 0.3, tx, 16, 1.05);
  }
  k.box('#3b2a1a', 3.2, 6.4, 0.4, 0, 4, 0.12);
  k.box('#3b2a1a', 1.8, 4.2, 0.4, -5.2, 2.9, 0.12);
  k.box('#3b2a1a', 1.8, 4.2, 0.4, 5.2, 2.9, 0.12);
  k.cyl(stone, 7, 7, 2.6, 0, 15.1, -9, { tess: 12 });
  k.sph('#7d9484', 7.4, 0, 16.8, -9, { sy: 0.85, seg: 10 });
  k.cyl('#d9c27a', 0.16, 0.16, 2, 0, 20.6, -9, { tess: 5 });
  k.done();
  k.shade(sp.x - Math.sin(sp.ry) * 7, sp.z - Math.cos(sp.ry) * 7, 22, 14, sp.ry, 16);
}

/** Estatua de bronce sobre pedestal, en el centro de la plaza. */
function statue(k: Kit, x: number, z: number, ry: number): void {
  const bronze = '#4f5b4a';
  // Al doble de tamaño: una estatua de tamaño real no se distingue desde el kart.
  k.at(x, z, ry, undefined, 1.9);
  k.box('#cfc8b8', 3.6, 0.7, 3.6, 0, 0.3, 0);
  k.box('#e2dccd', 2.2, 3.6, 2.2, 0, 2.4, 0);
  k.box(bronze, 0.34, 1.5, 0.4, -0.22, 4.95, 0);
  k.box(bronze, 0.34, 1.5, 0.4, 0.22, 4.95, 0);
  k.box(bronze, 0.95, 1.3, 0.55, 0, 6.3, 0);
  k.box(bronze, 1.1, 1.7, 0.2, 0, 6.0, -0.36);
  k.sph(bronze, 0.56, 0, 7.25, 0);
  k.box(bronze, 0.22, 0.9, 0.22, 0.62, 6.5, 0.22, { rx: -0.6 });
  k.box('#c9ced6', 0.07, 1.6, 0.07, 0.62, 6.25, 0.8, { rx: -1.2 });
  k.done();
  k.shadeRound(x, z, 3, 7);
}

/** Puente peatonal rojo de estructura metálica que cruza sobre la pista, con el aviso verde de la ciudad. */
function footbridge(k: Kit, s: number, half: number): void {
  const t = k.track;
  const p = t.pointAt(s);
  const red = '#c8102e';
  const span = half * 2;
  const sign = k.host.mats.sign({ text: 'BOGOTÁ', sub: '2.600 metros más cerca de las estrellas', ratio: 5.2, bg: '#14532d', fg: '#ffffff' });
  k.at(p.x, p.z, Math.atan2(p.tx, p.tz), t.elevAt(s) - 0.6);
  for (const sx of [-1, 1]) {
    // Torres de acceso con escalera
    k.box('#aab3be', 4.2, 10.6, 5, sx * half, 5.3, 0);
    k.box(red, 4.8, 0.4, 5.6, sx * half, 14, 0);
    k.box('#8d99a8', 3.2, 0.5, 13, sx * (half + 0.2), 5.2, -8.6, { rx: 0.72 });
    for (const pz of [-2.3, 2.3]) k.box(red, 0.3, 3.2, 0.3, sx * half, 12.3, pz);
  }
  // Tablero y cerchas a los dos lados
  k.box('#6b7280', span, 0.5, 4.4, 0, 10.5, 0);
  k.box(red, span, 0.22, 4.8, 0, 13.9, 0);
  for (const pz of [-2.2, 2.2]) {
    k.box(red, span, 0.3, 0.3, 0, 10.9, pz);
    k.box(red, span, 0.3, 0.3, 0, 13.6, pz);
    for (let x = -half + 2; x < half - 1; x += 4) {
      k.box(red, 0.24, 2.7, 0.24, x, 12.25, pz);
      k.box(red, 4.8, 0.2, 0.2, x + 2, 12.25, pz, { rz: 0.59 });
    }
  }
  // Aviso verde, de frente a los que vienen
  k.box('#0f3d22', 17.4, 3.7, 0.3, 0, 16.3, -2.3);
  k.sign(sign, 17, 3.27, 0, 16.3, -2.5, true);
  k.box(red, 0.3, 1.2, 0.3, -6, 14.4, -2.3);
  k.box(red, 0.3, 1.2, 0.3, 6, 14.4, -2.3);
  k.done();
}

/** Plaza de toros redonda, de ladrillo, con su portada blanca. */
function bullring(k: Kit, sp: Spot): void {
  k.at(sp.x, sp.z, sp.ry, k.h(sp.x, sp.z) - 1.3, 1.3);
  k.cyl('win:#b5523b', 26, 26, 10, 0, 5, -13, { tess: 22, tile: [2.6, 3.2] });
  k.cyl('#8a3f2b', 27, 27, 0.8, 0, 10.3, -13, { tess: 22 });
  k.cyl('#d9c9a8', 22, 22, 0.4, 0, 10.2, -13, { tess: 22 });
  k.box('#f4eeda', 7, 9.4, 1.6, 0, 4.7, -0.3);
  k.gable('#b5533c', 7.6, 1.6, 2.4, 0, 9.4, -0.3);
  k.box('#3b2a1a', 3, 5.4, 0.4, 0, 3.4, 0.55);
  for (const fx of [-2.6, 2.6]) {
    k.cyl('#d9dde3', 0.12, 0.12, 4, fx, 12.2, -0.3, { tess: 5 });
    k.plane('flag', 1.9, 1.2, fx + 1.0, 13.4, -0.3);
  }
  k.done();
  k.shadeRound(sp.x - Math.sin(sp.ry) * 17, sp.z - Math.cos(sp.ry) * 17, 19, 11);
}

/** Bogotá: cerros orientales con Monserrate, La Candelaria, edificios de ladrillo y buses rojos. */
export function bogota(k: Kit): void {
  const t = k.track;
  const L = t.length;
  const rel = (x: number, z: number) => t.heightAt(x, z) - t.lastRoad;

  // --- Lugares emblemáticos, en el exterior de las curvas: hacia allá mira el piloto al llegar.
  const flatLand = (x: number, z: number) => rel(x, z) < 6;
  // Van cerca de la pista, grandes y con el frente despejado, para que se vean desde el kart.
  const plaza = k.cornerSpot(0, 16.5, 17, 16, flatLand, 14);
  if (plaza) {
    cathedral(k, plaza);
    statue(k, plaza.x + Math.sin(plaza.ry) * 6.5, plaza.z + Math.cos(plaza.ry) * 6.5, plaza.ry);
    nameSign(k, plaza.s - 40, plaza.side, 'Plaza de Bolívar');
  }
  const ring = k.cornerSpot(1, 13.5, 21, 34, flatLand, 16);
  if (ring) {
    bullring(k, ring);
    nameSign(k, ring.s - 40, ring.side, 'Plaza de toros');
  }
  // Puente peatonal rojo sobre la pista, en un tramo recto.
  const bridgeHalf = k.gateHalf(4.2);
  const bridge = k.gateSpot(0.4, 0.6, bridgeHalf) ?? k.gateSpot(0.6, 0.95, bridgeHalf);
  if (bridge) {
    footbridge(k, bridge.s, bridgeHalf);
    k.landmarks.push({ name: 'Puente peatonal', s: t.wrap(bridge.s - 50) });
  }
  cityLetters(k, 46, 'out', 'BOGOTÁ');
  // Monserrate: se busca en los cerros orientales el punto donde la iglesia cabe en la pantalla
  // del piloto (en la cima queda tan alta y tan tapada que la cámara no la alcanza a mostrar).
  // Se prueba con varios tamaños y se deja el que más se ve.
  let monsScale = 1.5;
  let mons: ViewSpot | null = null;
  for (const scale of [1.5, 1.2, 0.95]) {
    const found = viewSpot(k, { x0: 150, x1: 330, z0: -100, z1: 330 }, 33 * scale - 7, (x, z) => k.edge(x, z) > 45 && rel(x, z) > 9);
    if (found && (!mons || found.score > mons.score)) {
      mons = found;
      monsScale = scale;
    }
  }
  mons ??= { ...findPeak(k, 320, 130, 70), s: L * 0.2, from: L * 0.2 - 30, score: 0 };
  // Se deja libre la franja junto a la pista por donde se mira hacia la iglesia.
  for (const s of [mons.from, (mons.from + mons.s) / 2, mons.s]) {
    const p = t.pointAt(s);
    const d = Math.hypot(mons.x - p.x, mons.z - p.z);
    for (let a = 14; a < Math.min(80, d - 30); a += 9) k.reserve(p.x + ((mons.x - p.x) / d) * a, p.z + ((mons.z - p.z) / d) * a, 7);
  }
  nameSign(k, mons.from + 30, 'out', 'Cerro de Monserrate');

  // --- Lo de cualquier barrio: gasolinera, supermercados, tiendas, taxis y vendedores.
  cityProps(k, 'out');

  // Buses articulados rojos junto a la pista.
  for (const f of [0.07, 0.48, 0.73]) {
    const sp = k.spot(f * L, 'out', 10.5);
    if (k.edge(sp.x, sp.z) > 9.5 && k.claim(sp.x, sp.z, 10)) bus(k, sp);
  }

  // La Candelaria: casas coloniales de colores con techos de teja.
  const walls = ['#f4efe2', '#f2d16b', '#e58f5a', '#7fb3d5', '#f4efe2', '#d96c6c', '#8fc7a0'];
  for (const side of ['in', 'out'] as const) {
    for (const dist of [12, 22]) {
      k.along(0.22, 0.43, 9.6, side, dist, (sp) => {
        if (!k.claim(sp.x, sp.z, 4.7)) return;
        const tall = k.rnd() < 0.5;
        colonialHouse(k, sp.x, sp.z, sp.ry, {
          w: k.rand(7, 8.6),
          d: 7,
          h: tall ? 7.2 : 4.6,
          wall: k.pick(walls),
          base: k.pick(['#2f6f4f', '#8a3b2f', '#2b5c8a', '#8a5a44']),
          balcony: tall,
        });
      });
    }
  }

  // Alumbrado en la recta de salida.
  for (const side of ['in', 'out'] as const) {
    k.along(0.01, 0.1, 18, side, 9.2, (sp) => lamp(k, sp));
    k.along(0.9, 0.99, 18, side, 9.2, (sp) => lamp(k, sp));
  }

  // Torre alta en el centro del circuito, con franjas de luz amarilla, azul y roja.
  const cx = (t.bounds.minX + t.bounds.maxX) / 2;
  const cz = (t.bounds.minZ + t.bounds.maxZ) / 2;
  const c = k.clearSpot(cx, cz, 16);
  if (c) {
    k.at(c.x, c.z, 0.3);
    k.box('win:#dfe4ea', 12, 64, 12, 0, 32, 0, { tile: [2.4, 3.2] });
    k.box('#fcd116!0.8', 12.3, 1.3, 12.3, 0, 60.6, 0);
    k.box('#003893!0.8', 12.3, 1.3, 12.3, 0, 59.0, 0);
    k.box('#ce1126!0.8', 12.3, 1.3, 12.3, 0, 57.4, 0);
    k.box('#4a5568', 9, 3, 9, 0, 65.5, 0);
    k.cyl('#cbd5e0', 0.2, 0.4, 10, 0, 72, 0, { tess: 5 });
    k.done();
  }

  // Edificios de ladrillo y concreto en la parte plana de la ciudad.
  const tints = ['#b5523b', '#a94f38', '#c9cdd4', '#9aa3b0', '#c46a4a', '#d8d2c4', '#b5523b'];
  k.scatter(
    64,
    13,
    120,
    9.5,
    (x, z) => building(k, x, z, k.pick([0, Math.PI / 2, 0.35]), k.rand(8, 14), k.rand(8, 14), k.rand(9, 36), k.pick(tints)),
    (x, z) => rel(x, z) < 5,
  );

  // Árboles cerca de la pista (con sombra) y bosque en los cerros (sin sombra, están lejos).
  k.scatter(26, 10.5, 60, 4, (x, z) => roundTree(k, x, z, k.rand(0.8, 1.15), k.pick(['#3c7d45', '#2f6b3a', '#4a8a55'])), (x, z) => rel(x, z) < 6);
  k.scatter(40, 10.5, 70, 3.6, (x, z) => pine(k, x, z, k.rand(0.9, 1.4)));
  k.cast = false;
  k.scatter(130, 70, 330, 5, (x, z) => pine(k, x, z, k.rand(1.5, 2.6), k.pick(['#2f6b3a', '#285e34', '#356f3d'])), (x, z) => rel(x, z) > 8);

  // Monserrate: la iglesia blanca en la cima del cerro, con su teleférico.
  const peak = { x: mons.x, z: mons.z };
  // Más grande que una iglesia normal: está lejos, en el cerro, y así se distingue desde la pista.
  // Mira hacia el punto de la pista desde donde mejor se ve.
  const from = t.pointAt(mons.s);
  k.at(peak.x, peak.z, Math.atan2(from.x - peak.x, from.z - peak.z), k.h(peak.x, peak.z) - 7, monsScale);
  k.box('#e8e4d8', 36, 6, 28, 0, 3, 0);
  k.box('#f7f5ee', 12, 11, 24, 0, 11.5, -2);
  k.gable('#a8442f', 25, 4, 13, 0, 17, -2, { ry: Math.PI / 2 });
  k.box('#f7f5ee', 6, 20, 6, 0, 16, 12);
  k.frustum('#a8442f', 6.6, 6.6, 0, 0, 7, 0, 26, 12);
  k.box('#3b2a1a', 3, 5, 0.4, 0, 8.5, 15.1);
  k.done();

  // El teleférico baja derecho hacia la pista y su estación queda cerca de la barrera.
  let near = t.samples[0];
  for (const p of t.samples) {
    if (Math.hypot(p.x - peak.x, p.z - peak.z) < Math.hypot(near.x - peak.x, near.z - peak.z)) near = p;
  }
  const reach = Math.hypot(near.x - peak.x, near.z - peak.z);
  const ux = (near.x - peak.x) / reach;
  const uz = (near.z - peak.z) / reach;
  let base = { x: near.x - ux * 24, z: near.z - uz * 24 };
  for (const d of [24, 32, 40, 50]) {
    base = { x: near.x - ux * d, z: near.z - uz * d };
    if (k.claim(base.x, base.z, 6.5)) break;
  }
  const top = { x: peak.x + ux * 20, z: peak.z + uz * 20 };
  const path: Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const f = i / 14;
    const x = base.x + (top.x - base.x) * f;
    const z = base.z + (top.z - base.z) * f;
    const y = k.h(x, z) + 7;
    path.push(new Vector3(x, y, z));
    if (i > 0 && i < 14 && i % 2 === 0) {
      k.at(x, z, 0);
      k.box('#cbd5e0', 0.7, 7.4, 0.7, 0, 3.5, 0);
      k.box('#cbd5e0', 2.6, 0.4, 0.5, 0, 7.0, 0);
      k.done();
    }
  }
  k.tube('#3a3f4a', path, 0.22);
  for (const i of [4, 9]) {
    const p = path[i];
    k.at(p.x, p.z, 0, p.y);
    k.box('#d0202e', 2.4, 2.2, 3.2, 0, -1.6, 0);
    k.box('#1f2937', 2.44, 0.8, 2.6, 0, -1.3, 0);
    k.done();
  }
  k.at(base.x, base.z, Math.atan2(ux, uz));
  k.box('#f7f5ee', 8, 6, 10, 0, 3, 0);
  k.gable('#a8442f', 11, 2, 9, 0, 6, 0, { ry: Math.PI / 2 });
  k.done();
  k.cast = true;
}
