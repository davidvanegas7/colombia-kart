import type { Kit, Spot } from '../kit';
import { building, cityLetters, cityProps, colonialHouse, findPeak, nameSign, palm } from './common';

/** Monumento de dos botas viejas gigantes de bronce. */
function oldBoots(k: Kit, sp: Spot): void {
  const bronze = '#7a5a2e';
  // Gigantes, para que se reconozcan desde el kart.
  k.at(sp.x, sp.z, sp.ry + 0.5, undefined, 2.1);
  k.box('blocks:#d9c49a', 9.5, 1.3, 6.5, 0, 0.5, 0, { tile: [0.9, 0.7] });
  for (const side of [-1, 1]) {
    const x = side * 2.3;
    const lean = side * 0.22;
    k.box(bronze, 2.3, 1.5, 4.6, x, 1.9, 0.5, { ry: lean });
    k.sph(bronze, 2.5, x + Math.sin(lean) * 2.2, 2.0, 0.5 + Math.cos(lean) * 2.2, { sy: 0.72 });
    k.box('#5a4020', 2.5, 0.35, 5.2, x, 1.3, 0.6, { ry: lean });
    k.cyl(bronze, 2.1, 2.3, 3.4, x - Math.sin(lean) * 1.3, 4.2, 0.5 - Math.cos(lean) * 1.3, { tess: 10, rx: -0.1 });
    k.cyl('#2b1d14', 1.7, 1.7, 0.2, x - Math.sin(lean) * 1.3, 5.9, 0.35 - Math.cos(lean) * 1.3, { tess: 10 });
  }
  k.done();
  k.shadeRound(sp.x, sp.z, 9, 7);
}

/**
 * Torre del Reloj: la puerta amarilla de la ciudad amurallada. Cruza sobre la pista,
 * así que los karts pasan por debajo de su arco.
 */
function clockGate(k: Kit, s: number, half: number): void {
  const t = k.track;
  const p = t.pointAt(s);
  const wall = 'blocks:#f0c75e';
  const trim = '#f7f1dc';
  const span = half * 2 + 7;
  k.at(p.x, p.z, Math.atan2(p.tx, p.tz), t.elevAt(s) - 0.6);
  // Bajo y ancho: así cabe completo en la pantalla del piloto desde antes de llegar.
  for (const sx of [-1, 1]) {
    // Pilares con sus arcos laterales
    k.box(wall, 7, 9.2, 7.4, sx * half, 4.6, 0, { tile: [0.9, 0.7] });
    k.box('#3a2a1a', 3, 5.2, 7.6, sx * half, 2.6, 0);
    k.box(trim, 7.6, 0.5, 8, sx * half, 9.0, 0);
    // Ménsulas que le dan forma de arco a la entrada
    k.box(wall, 3.2, 2.4, 7.4, sx * (half - 5), 8.0, 0, { tile: [0.9, 0.7] });
    k.box(wall, 2.2, 1.4, 7.4, sx * (half - 7.6), 8.5, 0, { tile: [0.9, 0.7] });
  }
  // Dintel sobre la pista
  k.box(wall, span, 3.2, 7.4, 0, 10.8, 0, { tile: [0.9, 0.7] });
  k.box(trim, span + 0.6, 0.5, 8, 0, 12.65, 0);
  // Torre con el reloj por los dos lados
  k.box(wall, 8.6, 7.6, 8.6, 0, 16.7, 0, { tile: [0.9, 0.7] });
  for (const sz of [-1, 1]) {
    k.cyl('#fdfdf5', 5, 5, 0.3, 0, 16.9, sz * 4.4, { rx: Math.PI / 2, tess: 20 });
    k.cyl('#1f2937', 5.5, 5.5, 0.2, 0, 16.9, sz * 4.32, { rx: Math.PI / 2, tess: 20 });
    k.box('#1f2937', 0.28, 2.1, 0.3, 0, 17.7, sz * 4.6);
    k.box('#1f2937', 1.5, 0.28, 0.3, 0.65, 16.9, sz * 4.6);
  }
  k.box(trim, 9.4, 0.5, 9.4, 0, 20.75, 0);
  k.cyl(wall, 6.8, 6.8, 2.6, 0, 22.3, 0, { tess: 8, tile: [0.9, 0.7] });
  k.cone('#8a5a3a', 7.8, 5.6, 0, 26.4, 0, { tess: 8 });
  k.cyl('#d9dde3', 0.18, 0.18, 2.4, 0, 30.2, 0, { tess: 5 });
  k.done();
}

/** Estatua de bronce de una mujer indígena con una pluma, sobre un pedestal alto. */
function indigenousStatue(k: Kit, x: number, z: number, ry: number): void {
  const bronze = '#6b4a2a';
  // Al doble de tamaño, para que sobresalga por encima de la muralla.
  k.at(x, z, ry, undefined, 2.1);
  k.cyl('#c9c2b2', 9, 9, 0.6, 0, 0.2, 0, { tess: 16 });
  k.frustum('blocks:#d9c49a', 4.2, 4.2, 2.6, 2.6, 5.6, 0, 0.4, 0);
  k.box(bronze, 0.3, 1.7, 0.36, -0.2, 6.85, 0);
  k.box(bronze, 0.3, 1.7, 0.36, 0.2, 6.85, 0);
  k.box(bronze, 0.82, 1.3, 0.46, 0, 8.2, 0);
  k.sph(bronze, 0.56, 0, 9.15, 0);
  k.box(bronze, 0.5, 1.0, 0.16, 0, 8.6, -0.3);
  k.box(bronze, 0.2, 0.9, 0.2, 0.56, 8.2, 0.12, { rz: -0.4 });
  k.box(bronze, 0.2, 0.9, 0.2, -0.56, 8.3, 0.1, { rz: 0.5 });
  k.box('#c9a23a', 0.1, 1.0, 0.3, 0, 9.85, -0.12, { rx: -0.3 });
  k.done();
  k.shadeRound(x, z, 5, 10);
}

/** Vendedora de frutas con vestido de colores y la ponchera en la cabeza. */
function fruitSeller(k: Kit, x: number, z: number, ry: number, dress: [string, string, string]): void {
  const skin = '#5a3825';
  k.at(x, z, ry);
  k.cyl(dress[0], 0.75, 2.1, 1.7, 0, 0.8, 0, { tess: 10 });
  k.cyl(dress[1], 1.75, 1.95, 0.28, 0, 0.45, 0, { tess: 10 });
  k.cyl(dress[2], 1.2, 1.4, 0.22, 0, 0.95, 0, { tess: 10 });
  k.cyl(dress[2], 0.56, 0.72, 0.85, 0, 1.98, 0, { tess: 8 });
  k.sph(skin, 0.5, 0, 2.62, 0);
  k.box(skin, 0.14, 0.75, 0.14, -0.5, 2.7, 0, { rz: -0.55 });
  k.box(skin, 0.14, 0.75, 0.14, 0.5, 2.7, 0, { rz: 0.55 });
  k.cyl(dress[0], 0.56, 0.5, 0.2, 0, 2.9, 0, { tess: 8 });
  k.cyl('#c9ced6', 1.3, 0.75, 0.26, 0, 3.12, 0, { tess: 10 });
  k.sph('#f6c90e', 0.36, -0.28, 3.34, 0.1);
  k.sph('#e53e3e', 0.36, 0.24, 3.34, -0.12);
  k.sph('#2f9e44', 0.36, 0.05, 3.36, 0.3);
  k.sph('#f97316', 0.34, -0.05, 3.4, -0.25);
  k.done();
  k.shadeRound(x, z, 1.1, 2);
}

/** Galeón anclado en la bahía. */
function galleon(k: Kit, x: number, z: number, level: number): void {
  k.at(x, z, k.rnd() * 6.28, level - 0.4);
  k.frustum('#6b4226', 4, 16, 6.6, 22, 4.2, 0, 0, 0);
  k.box('#8a5a3a', 6.7, 0.3, 22, 0, 4.2, 0);
  k.box('#6b4226', 6.2, 3.2, 5, 0, 5.8, -8.5);
  k.box('#c9a23a', 6.3, 0.3, 5.1, 0, 7.5, -8.5);
  for (const mz of [-5, 1.5, 8]) {
    k.cyl('#5a3d24', 0.3, 0.42, 17, 0, 12.5, mz, { tess: 6 });
    k.box('#f4eeda', 7.6, 4.8, 0.22, 0, 9.4, mz, { rx: 0.12 });
    k.box('#f4eeda', 6, 4, 0.22, 0, 14.8, mz, { rx: 0.12 });
  }
  k.plane('flag', 2.6, 1.7, 1.4, 21.5, 8);
  k.done();
}

const STONE = 'blocks:#d9c49a';

/** Tramo de muralla con almenas, cañones y garitas, por el lado exterior de la pista. */
function wallRun(k: Kit, f0: number, f1: number): void {
  k.along(f0, f1, 5.2, 'out', 10.2, (sp, i) => {
    // La muralla se abre donde hay un monumento.
    if (!k.isFree(sp.x, sp.z, 2.8)) return;
    k.at(sp.x, sp.z, sp.ry, k.h(sp.x, sp.z) - 1);
    k.box(STONE, 5.7, 5.4, 2.6, 0, 2.7, 0, { tile: [0.7, 0.68] });
    k.box(STONE, 5.7, 0.9, 0.6, 0, 5.85, -1.0);
    k.box(STONE, 1.0, 0.7, 0.6, -1.5, 6.65, -1.0);
    k.box(STONE, 1.0, 0.7, 0.6, 1.5, 6.65, -1.0);
    if (i % 4 === 2) k.cyl('#2b2b2b', 0.34, 0.46, 2.4, 0, 5.8, -0.9, { rx: -1.4, tess: 8 });
    if (i % 11 === 0) {
      k.cyl(STONE, 2.8, 2.8, 3.4, 0, 7.1, -0.6, { tess: 8 });
      k.sph('#c9b38a', 3.0, 0, 8.8, -0.6, { sy: 0.75 });
      k.cone('#c9b38a', 0.7, 1.2, 0, 10.2, -0.6, { tess: 6 });
    }
    k.done();
  });
}

function boat(k: Kit, x: number, z: number, level: number): void {
  k.at(x, z, k.rnd() * 6.28, level - 0.25);
  k.frustum(k.pick(['#f7fafc', '#ce1126', '#003893', '#f6c90e']), 2.2, 6.4, 3.2, 8.6, 1.5, 0, 0, 0);
  k.box('#8a5a3a', 2.8, 0.12, 8, 0, 1.5, 0);
  k.cyl('#e2e8f0', 0.14, 0.18, 9, 0, 6, 0.5, { tess: 5 });
  k.cone('#ffffff', 5.6, 7.4, 0, 6.3, -1.3, { tess: 3, sx: 0.05 });
  k.done();
}

/** Cartagena: murallas, Torre del Reloj, castillo, casas con balcones y buganvilias, palmas y mar. */
export function cartagena(k: Kit): void {
  const t = k.track;
  const L = t.length;
  const level = t.def.terrain.sea?.level ?? -0.5;
  const rel = (x: number, z: number) => t.heightAt(x, z) - t.lastRoad;

  // --- Monumentos junto a la pista, en el exterior de las curvas.
  const land = (x: number, z: number) => k.h(x, z) > level + 1.2;
  // Monumentos gigantes y con el frente despejado, para que se vean desde el kart.
  const boots = k.cornerSpot(0, 14, 11, 5, land, 11);
  if (boots) {
    oldBoots(k, boots);
    nameSign(k, boots.s - 40, boots.side, 'Los Zapatos Viejos');
  }
  const statueSpot = k.cornerSpot(1, 13.5, 9, 0, land, 9);
  if (statueSpot) {
    indigenousStatue(k, statueSpot.x, statueSpot.z, statueSpot.ry);
    nameSign(k, statueSpot.s - 40, statueSpot.side, 'La India Catalina');
  }
  // La Torre del Reloj cruza sobre la pista, al final de una recta: se ve de frente y los karts pasan por su arco.
  const gateHalf = k.gateHalf(7);
  const gate = k.gateSpot(0.12, 0.93, gateHalf);
  if (gate) {
    clockGate(k, gate.s, gateHalf);
    k.landmarks.push({ name: 'Torre del Reloj', s: t.wrap(gate.s - Math.min(90, gate.run) + 30) });
  }
  cityLetters(k, 52, 'out', 'CARTAGENA');

  // Vendedoras de fruta con sus vestidos de colores, antes de la salida.
  const dresses: [string, string, string][] = [
    ['#fcd116', '#1d5fd1', '#ce1126'],
    ['#ce1126', '#fcd116', '#1d5fd1'],
    ['#1d5fd1', '#ce1126', '#fcd116'],
  ];
  dresses.forEach((dress, i) => {
    const sp = k.spot(L - 9 - i * 5, 'in', 9.8);
    if (k.claim(sp.x, sp.z, 1.6)) fruitSeller(k, sp.x, sp.z, sp.ry, dress);
  });

  wallRun(k, 0.05, 0.35);
  wallRun(k, 0.5, 0.82);

  // --- Lo de cualquier barrio: gasolinera, supermercados, tiendas, taxis y vendedores.
  cityProps(k, 'in');

  // Castillo de piedra escalonado sobre el cerro, con la bandera arriba.
  const hill = t.def.terrain.bumps[0];
  const peak = findPeak(k, hill.x, hill.z, 26);
  k.claim(peak.x, peak.z, 34);
  const fort = 'blocks:#cdb88c';
  k.at(peak.x, peak.z, 0.5, k.h(peak.x, peak.z) - 5.5);
  k.frustum(fort, 54, 40, 46, 33, 8, 0, 0, 0);
  k.frustum(fort, 34, 25, 29, 21, 5, 0, 8, 0);
  k.frustum(fort, 18, 13, 15, 10.5, 4.5, 0, 13, 0);
  for (const gx of [-22, 22]) {
    for (const gz of [-15.5, 15.5]) {
      k.cyl(fort, 2.4, 2.4, 3, gx, 9.5, gz, { tess: 8 });
      k.sph('#c2ab7c', 2.6, gx, 11.1, gz, { sy: 0.75 });
    }
  }
  k.cyl('#e2e8f0', 0.18, 0.22, 8, 0, 21.5, 0, { tess: 6 });
  k.plane('flag', 3.6, 2.4, 1.9, 24.2, 0);
  k.done();

  // Iglesia con cúpula.
  const ch = k.spot(0.43 * L, 'in', 24);
  if (k.edge(ch.x, ch.z) > 20 && k.claim(ch.x, ch.z, 15)) {
    const wall = 'blocks:#ecd9a6';
    k.at(ch.x, ch.z, ch.ry);
    k.box(wall, 13, 10, 22, 0, 5, -6, { tile: [0.9, 0.8] });
    k.gable('#b5533c', 23, 3, 14, 0, 10, -6, { ry: Math.PI / 2 });
    k.box(wall, 4.4, 17, 4.4, -5.2, 8.5, 5.5, { tile: [0.9, 0.8] });
    k.frustum('#b5533c', 5, 5, 0, 0, 4, -5.2, 17, 5.5);
    k.cyl(wall, 9, 9, 3, 0, 11.5, -10, { tess: 12 });
    k.sph('#c8653a', 9.4, 0, 13.2, -10, { sy: 0.9, seg: 10 });
    k.cyl('#f7f1dc', 1.6, 1.6, 2, 0, 18.2, -10, { tess: 8 });
    k.cone('#c8653a', 2, 1.6, 0, 20, -10, { tess: 8 });
    k.box('#3a2a1a', 3, 5, 0.4, 0, 2.5, 5.1);
    k.done();
  }

  // Casas coloniales de colores, con balcones de madera y buganvilias.
  const walls = ['#f6d55c', '#ed8a3f', '#f08fb0', '#4fc1b0', '#f7f1dc', '#ef6f6c', '#7fb3ff', '#f9c74f'];
  const flowers = ['#e0218a', '#e0218a', '#c2185b', '#ff7ab6'];
  const house = (x: number, z: number, ry: number) =>
    colonialHouse(k, x, z, ry, {
      w: k.rand(7.2, 8.6),
      d: 7.4,
      h: k.rnd() < 0.75 ? 7.4 : 4.8,
      wall: k.pick(walls),
      base: k.pick(['#f7f1dc', '#8a5a44', '#f7f1dc']),
      balcony: true,
      flowers: k.pick(flowers),
    });
  for (const [f0, f1] of [[0.07, 0.37], [0.5, 0.82], [0.86, 0.98]]) {
    k.along(f0, f1, 9.2, 'in', 12, (sp) => {
      if (k.claim(sp.x, sp.z, 4.8)) house(sp.x, sp.z, sp.ry);
    });
  }
  k.scatter(
    44,
    20,
    64,
    5.6,
    (x, z) => house(x, z, k.pick([0, Math.PI / 2, Math.PI, -Math.PI / 2])),
    (x, z) => k.h(x, z) > level + 1.6 && rel(x, z) < 2.5,
  );

  // Palmas en las calles y en la playa.
  k.scatter(76, 9.8, 66, 2.4, (x, z) => palm(k, x, z, k.rand(0.85, 1.25)), (x, z) => k.h(x, z) > level + 0.5);

  // Un galeón anclado en la bahía, y veleros.
  k.scatter(1, 62, 110, 22, (x, z) => galleon(k, x, z, level), (x, z) => k.h(x, z) < level - 2.5);

  k.scatter(8, 85, 200, 14, (x, z) => boat(k, x, z, level), (x, z) => k.h(x, z) < level - 2);

  // Edificios blancos de la ciudad moderna, al otro lado de la bahía.
  k.cast = false;
  for (const b of t.def.terrain.bumps.slice(1)) {
    for (let i = 0; i < 10; i++) {
      const a = k.rnd() * Math.PI * 2;
      const r = b.r * 0.5 * Math.sqrt(k.rnd());
      const x = b.x + Math.sin(a) * r;
      const z = b.z + Math.cos(a) * r;
      if (k.h(x, z) > level + 1 && k.claim(x, z, 11)) {
        building(k, x, z, 0, k.rand(12, 18), k.rand(12, 18), k.rand(36, 92), k.pick(['#f4f7fa', '#dfe9f2', '#cfe3ee']), '#e2e8f0');
      }
    }
  }
  k.cast = true;
}
