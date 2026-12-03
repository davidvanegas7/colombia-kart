import { Color4, Mesh, MeshBuilder, TransformNode, Vector3 } from '@babylonjs/core';
import type { Kit, Spot } from '../kit';
import { building, cityLetters, cityProps, colonialHouse, nameSign, roundTree } from './common';

const BRONZE = '#7a5a2e';

/** Plazoleta con esculturas de bronce gordas y redondas: un gato y un caballo. */
function sculpturePlaza(k: Kit, sp: Spot): void {
  // Casi al doble de tamaño: son esculturas monumentales y así se reconocen desde el kart.
  k.at(sp.x, sp.z, sp.ry, undefined, 1.8);
  k.cyl('#c9c2b2', 15.5, 15.5, 0.6, 0, 0.1, -3, { tess: 20 });
  // Gato
  k.box('#8f8a7e', 4.4, 1.2, 7.4, -4.6, 0.9, -2);
  k.sph(BRONZE, 3.4, -4.6, 3.5, -2.4, { sx: 1.0, sy: 0.85, sz: 1.5, seg: 10 });
  k.sph(BRONZE, 2.3, -4.6, 4.3, 0.2, { seg: 10 });
  k.cone(BRONZE, 0.7, 0.8, -5.2, 5.5, 0.2, { tess: 4 });
  k.cone(BRONZE, 0.7, 0.8, -4.0, 5.5, 0.2, { tess: 4 });
  for (const lx of [-5.4, -3.8]) for (const lz of [-3.7, -1.1]) k.cyl(BRONZE, 0.85, 0.95, 1.5, lx, 2.1, lz, { tess: 8 });
  k.cyl(BRONZE, 0.4, 0.55, 3.2, -4.6, 3.6, -5.6, { rx: 1.15, tess: 8 });
  // Caballo
  k.box('#8f8a7e', 4.4, 1.2, 8, 4.6, 0.9, -3);
  k.sph(BRONZE, 3.7, 4.6, 5.3, -3.2, { sx: 0.95, sy: 0.9, sz: 1.6, seg: 10 });
  for (const lx of [3.85, 5.35]) for (const lz of [-4.9, -1.5]) k.cyl(BRONZE, 0.95, 1.05, 3.0, lx, 2.9, lz, { tess: 8 });
  k.cyl(BRONZE, 1.3, 1.7, 2.6, 4.6, 6.9, -0.9, { rx: 0.5, tess: 8 });
  k.sph(BRONZE, 1.4, 4.6, 7.9, 0.2, { sz: 1.45, seg: 8 });
  k.cyl(BRONZE, 0.3, 0.5, 2.4, 4.6, 5.2, -6.3, { rx: 1.0, tess: 6 });
  k.done();
  k.shadeRound(sp.x - Math.sin(sp.ry) * 5, sp.z - Math.cos(sp.ry) * 5, 12, 6);
}

/** Pueblito de casas blancas con iglesia y fuente, como los de la región. */
function pueblito(k: Kit, sp: Spot): void {
  const f = { x: Math.sin(sp.ry), z: Math.cos(sp.ry) };
  const r = { x: Math.cos(sp.ry), z: -Math.sin(sp.ry) };
  const at = (lx: number, lz: number) => ({ x: sp.x + r.x * lx + f.x * lz, z: sp.z + r.z * lx + f.z * lz });

  // Iglesia al fondo
  k.at(sp.x, sp.z, sp.ry, k.h(sp.x, sp.z) - 0.6);
  k.box('#f7f5ee', 8, 7.6, 13, 0, 3.8, -11.5);
  k.gable('#b5533c', 14, 2.4, 9, 0, 7.6, -11.5, { ry: Math.PI / 2 });
  k.box('#f7f5ee', 4.2, 13.6, 4.2, 0, 6.8, -4.4);
  k.frustum('#b5533c', 4.8, 4.8, 0, 0, 3.6, 0, 13.6, -4.4);
  k.box('#3b2a1a', 2, 3.6, 0.3, 0, 2.4, -2.25);
  k.box('#3b2a1a', 1.2, 1.8, 0.3, 0, 10.4, -2.25);
  // Fuente en la plaza
  k.cyl('#c9c2b2', 17, 17, 0.5, 0, 0.6, 3.5, { tess: 18 });
  k.cyl('#b8b0a0', 5, 5, 0.9, 0, 1.2, 3.5, { tess: 12 });
  k.cyl('#7fc8e8', 4.4, 4.4, 0.2, 0, 1.62, 3.5, { tess: 12 });
  k.cyl('#b8b0a0', 0.8, 1.2, 2, 0, 2.3, 3.5, { tess: 8 });
  k.sph('#7fc8e8', 1.3, 0, 3.4, 3.5, { sy: 0.5 });
  k.done();
  k.shade(sp.x - f.x * 11.5, sp.z - f.z * 11.5, 8, 13, sp.ry, 9);

  // Casas blancas con puertas y balcones de colores, a los lados de la plaza
  const trims = ['#2f9e44', '#1d5fd1', '#e53e3e', '#f6c90e'];
  [[-10.5, -3, Math.PI / 2], [-10.5, 6, Math.PI / 2], [10.5, -3, -Math.PI / 2], [10.5, 6, -Math.PI / 2]].forEach(([lx, lz, turn], i) => {
    const p = at(lx, lz);
    colonialHouse(k, p.x, p.z, sp.ry + turn, { w: 7.4, d: 6.4, h: 6.6, wall: '#f7f5ee', base: trims[i], balcony: true, flowers: '#e0218a' });
  });
}

/** Silleta: armazón de madera con un gran disco de flores. */
function silleta(k: Kit, sp: Spot): void {
  k.at(sp.x, sp.z, sp.ry);
  k.box('#7b4a2d', 0.16, 3.4, 0.16, -0.9, 1.6, -0.5, { rx: -0.22 });
  k.box('#7b4a2d', 0.16, 3.4, 0.16, 0.9, 1.6, -0.5, { rx: -0.22 });
  k.box('#7b4a2d', 2.2, 0.16, 0.16, 0, 0.9, -0.3);
  k.cyl('flowers', 3.4, 3.4, 0.26, 0, 2.5, -0.05, { rx: Math.PI / 2 - 0.22, tess: 18 });
  k.cyl('#7b4a2d', 3.6, 3.6, 0.12, 0, 2.48, -0.2, { rx: Math.PI / 2 - 0.22, tess: 18 });
  k.done();
}

const GONDOLA_DROP = 2.75;

/** Metrocable: estaciones, torres, cable y góndolas que suben y bajan por encima de la pista. */
function metrocable(k: Kit, from: { x: number; z: number }, toward: { x: number; z: number }): void {
  const t = k.track;
  let dx = toward.x - from.x;
  let dz = toward.z - from.z;
  const len = Math.hypot(dx, dz) || 1;
  dx /= len;
  dz /= len;

  // Sube hacia la montaña hasta llegar a buena altura.
  let reach = 120;
  for (; reach < 430; reach += 10) {
    const x = from.x + dx * reach;
    const z = from.z + dz * reach;
    if (t.heightAt(x, z) - t.lastRoad > 92) break;
  }

  const tops: Vector3[] = [];
  const ry = Math.atan2(dx, dz);
  const steps = Math.max(3, Math.round(reach / 46));
  for (let i = 0; i <= steps; i++) {
    let d = (reach * i) / steps;
    // Las torres no pueden quedar sobre la carretera.
    if (i > 0 && i < steps) {
      for (const shift of [0, 7, -7, 14, -14, 21, -21]) {
        if (k.edge(from.x + dx * (d + shift), from.z + dz * (d + shift)) > 10) {
          d += shift;
          break;
        }
      }
    }
    const x = from.x + dx * d;
    const z = from.z + dz * d;
    const ground = k.h(x, z);
    const station = i === 0 || i === steps;
    const top = ground + (station ? 8.5 : 15);
    tops.push(new Vector3(x, top, z));
    k.at(x, z, ry, ground);
    if (station) {
      k.box('#e2e8f0', 9, 5.5, 12, 0, 2.75, 0);
      k.box('#2f855a', 10, 0.5, 13, 0, 9.4, 0);
      for (const px of [-4, 4]) for (const pz of [-5.5, 5.5]) k.box('#9aa3ae', 0.5, 4, 0.5, px, 7.4, pz);
    } else {
      k.frustum('#d9dde3', 1.6, 1.6, 0.8, 0.8, 15, 0, 0, 0);
      k.box('#d9dde3', 4.2, 0.5, 0.7, 0, 15.1, 0);
    }
    k.done();
  }
  const sideX = Math.cos(ry) * 1.3;
  const sideZ = -Math.sin(ry) * 1.3;
  for (const s of [-1, 1]) {
    k.tube('#3a3f4a', tops.map((p) => new Vector3(p.x + sideX * s, p.y, p.z + sideZ * s)), 0.14);
  }

  // Góndolas: una malla base y copias que se mueven por el cable.
  const scene = k.scene;
  const white = new Color4(0.96, 0.97, 0.98, 1);
  const green = new Color4(0.18, 0.55, 0.34, 1);
  const glass = new Color4(0.2, 0.27, 0.38, 1);
  const gray = new Color4(0.3, 0.33, 0.38, 1);
  const cabin = MeshBuilder.CreateBox('cabin', { width: 2.0, height: 2.1, depth: 2.5, faceColors: [glass, glass, white, white, green, white] }, scene);
  const arm = MeshBuilder.CreateBox('arm', { width: 0.14, height: 1.7, depth: 0.14, faceColors: [gray, gray, gray, gray, gray, gray] }, scene);
  arm.position.y = 1.9;
  const gondola = Mesh.MergeMeshes([cabin, arm], true, true) as Mesh;
  gondola.material = k.host.mats.get('#ffffff');
  gondola.isPickable = false;

  const cum = [0];
  for (let i = 1; i < tops.length; i++) cum.push(cum[i - 1] + Vector3.Distance(tops[i - 1], tops[i]));
  const total = cum[cum.length - 1];
  const along = (u: number, out: Vector3) => {
    const d = u * total;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    const f = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    Vector3.LerpToRef(tops[i - 1], tops[i], f, out);
  };

  const count = 8;
  const units: (Mesh | ReturnType<Mesh['createInstance']>)[] = [gondola];
  for (let i = 1; i < count; i++) {
    const inst = gondola.createInstance(`gondola${i}`);
    inst.isPickable = false;
    units.push(inst);
  }
  const tmp = new Vector3();
  k.host.animate((_dt, time) => {
    for (let i = 0; i < units.length; i++) {
      const up = i % 2 === 0;
      const u = (time * 0.018 + i / units.length) % 1;
      along(up ? u : 1 - u, tmp);
      const s = up ? 1 : -1;
      units[i].position.set(tmp.x + sideX * s, tmp.y - GONDOLA_DROP, tmp.z + sideZ * s);
      units[i].rotation.y = ry;
    }
  });
}

/** Viaducto del metro que cruza el valle por encima de la pista, con un tren que va y viene. */
function metroViaduct(k: Kit): void {
  const t = k.track;
  const ax = 6;
  const az = -380;
  const bx = 50;
  const bz = 380;
  const len = Math.hypot(bx - ax, bz - az);
  const dx = (bx - ax) / len;
  const dz = (bz - az) / len;
  const ry = Math.atan2(dx, dz);

  // Altura del tablero: por encima del punto más alto de la carretera que cruza.
  let deckY = t.def.terrain.base + 10;
  for (let d = 0; d <= len; d += 3) {
    const x = ax + dx * d;
    const z = az + dz * d;
    if (k.edge(x, z) < 9) {
      t.heightAt(x, z);
      deckY = Math.max(deckY, t.lastRoad + 9.5);
    }
  }

  const SEG = 20;
  let first = Infinity;
  let last = -Infinity;
  const mid = len / 2;
  const open = (d: number) => k.h(ax + dx * d, az + dz * d) < deckY - 1.5;
  // El viaducto llega hasta donde la montaña lo tapa.
  for (let d = mid; d >= 0 && open(d); d -= SEG) first = d;
  for (let d = mid; d <= len && open(d); d += SEG) last = d;
  if (!Number.isFinite(first) || !Number.isFinite(last)) return;

  for (let d = first; d <= last; d += SEG) {
    const x = ax + dx * d;
    const z = az + dz * d;
    const ground = k.h(x, z);
    k.at(x, z, ry, 0);
    k.box('#b9bec6', 4.4, 1.2, SEG + 0.2, 0, deckY - 0.6, 0);
    k.box('#9aa3ae', 0.3, 0.9, SEG + 0.2, -2.05, deckY + 0.45, 0);
    k.box('#9aa3ae', 0.3, 0.9, SEG + 0.2, 2.05, deckY + 0.45, 0);
    if (k.edge(x, z) > 10) {
      const h = deckY - 1.2 - ground + 1;
      k.box('#aeb4bd', 2.2, h, 2.2, 0, ground - 1 + h / 2, 0);
      k.box('#aeb4bd', 4.0, 0.9, 2.8, 0, deckY - 1.6, 0);
    }
    k.done();
  }

  // Tren de tres vagones.
  const scene = k.scene;
  const fill = (c: Color4) => [c, c, c, c, c, c];
  const body = MeshBuilder.CreateBox('car', { width: 3.0, height: 3.0, depth: 15.6, faceColors: fill(new Color4(0.95, 0.96, 0.97, 1)) }, scene);
  const stripe = MeshBuilder.CreateBox('stripe', { width: 3.06, height: 0.5, depth: 15.62, faceColors: fill(new Color4(0.18, 0.55, 0.34, 1)) }, scene);
  stripe.position.y = -0.55;
  const windows = MeshBuilder.CreateBox('windows', { width: 3.04, height: 0.9, depth: 14.2, faceColors: fill(new Color4(0.16, 0.2, 0.28, 1)) }, scene);
  windows.position.y = 0.5;
  const car = Mesh.MergeMeshes([body, stripe, windows], true, true) as Mesh;
  car.material = k.host.mats.get('#ffffff');
  car.isPickable = false;
  const train = new TransformNode('train', scene);
  train.rotation.y = ry;
  car.parent = train;
  for (const off of [-16.4, 16.4]) {
    const inst = car.createInstance('car');
    inst.parent = train;
    inst.position.z = off;
    inst.isPickable = false;
  }
  const from = first + 30;
  const to = Math.max(from + 1, last - 30);
  k.host.animate((_dt, time) => {
    const f = (1 - Math.cos(time * 0.16)) / 2;
    const d = from + (to - from) * f;
    train.position.set(ax + dx * d, deckY + 1.7, az + dz * d);
  });
}

/** Medellín: valle entre montañas, casas de ladrillo en las laderas, metrocable, metro y flores. */
export function medellin(k: Kit): void {
  const t = k.track;
  const L = t.length;
  const rel = (x: number, z: number) => t.heightAt(x, z) - t.lastRoad;

  // --- Lugares emblemáticos, en el exterior de las curvas: hacia allá mira el piloto al llegar.
  const flatLand = (x: number, z: number) => Math.abs(rel(x, z)) < 7;
  // Van cerca de la pista, grandes y con el frente despejado, para que se vean desde el kart.
  const plaza = k.cornerSpot(0, 19, 19, 10, flatLand, 17);
  if (plaza) {
    sculpturePlaza(k, plaza);
    nameSign(k, plaza.s - 40, plaza.side, 'Plaza de las Esculturas');
  }
  const town = k.cornerSpot(1, 17, 18, 18, flatLand, 15);
  if (town) {
    pueblito(k, town);
    nameSign(k, town.s - 40, town.side, 'Pueblito Paisa');
  }
  cityLetters(k, 46, 'out', 'MEDELLÍN');
  nameSign(k, L * 0.3, 'out', 'Metrocable');

  // Silletas de flores, como las de la feria.
  k.along(0.21, 0.29, 9, 'out', 9.5, (sp) => {
    if (k.claim(sp.x, sp.z, 2)) silleta(k, sp);
  });

  // --- Lo de cualquier barrio: gasolinera, supermercados, tiendas, taxis y vendedores.
  cityProps(k, 'out');

  // Escultura redonda de bronce en una plazoleta junto a la salida.
  const pl = k.spot(0.055 * L, 'in', 15);
  if (k.edge(pl.x, pl.z) > 13 && k.claim(pl.x, pl.z, 7)) {
    const bronze = '#7a5a2e';
    k.at(pl.x, pl.z, pl.ry);
    k.cyl('#c9c2b2', 11, 11, 0.6, 0, 0.2, 0, { tess: 16 });
    k.box('#8f8a7e', 4.6, 1.5, 3, 0, 1.2, 0);
    k.sph(bronze, 3.6, 0, 4.0, 0, { sx: 1.3, sz: 0.95, seg: 10 });
    k.sph(bronze, 1.5, 2.3, 5.4, 0, { seg: 8 });
    k.cone(bronze, 0.6, 1.1, 3.3, 5.3, 0, { rz: -Math.PI / 2, tess: 6 });
    k.cyl(bronze, 0.6, 0.7, 1.4, -0.6, 2.5, 0.6, { tess: 8 });
    k.cyl(bronze, 0.6, 0.7, 1.4, -0.6, 2.5, -0.6, { tess: 8 });
    k.cone(bronze, 1.4, 2.0, -2.6, 4.3, 0, { rz: Math.PI / 2 + 0.3, tess: 6 });
    k.done();
  }

  // Jardineras de flores a lo largo de la recta de salida.
  for (const side of ['in', 'out'] as const) {
    k.along(0.1, 0.2, 10, side, 10.6, (sp) => {
      if (!k.claim(sp.x, sp.z, 2.6)) return;
      k.at(sp.x, sp.z, sp.ry);
      k.cyl('#7a5230', 4.4, 4.0, 0.9, 0, 0.3, 0, { tess: 10 });
      k.cyl('flowers', 4.0, 4.0, 0.2, 0, 0.82, 0, { tess: 10 });
      k.done();
    });
  }

  metroViaduct(k);

  // Centro: torre con remate en punta y edificios alrededor.
  const cx = (t.bounds.minX + t.bounds.maxX) / 2;
  const cz = (t.bounds.minZ + t.bounds.maxZ) / 2;
  const c = k.clearSpot(cx, cz - 8, 15);
  if (c) {
    k.at(c.x, c.z, 0.2);
    k.box('win:#4a5263', 13, 48, 13, 0, 24, 0, { tile: [2.2, 3.2] });
    k.frustum('#3b4252', 13, 13, 0.8, 0.8, 22, 0, 48, 0);
    k.cyl('#cbd5e0', 0.2, 0.3, 8, 0, 74, 0, { tess: 5 });
    k.done();
  }
  const tints = ['#c9cdd4', '#b5523b', '#d8d2c4', '#9aa3b0', '#c46a4a', '#e2e8f0'];
  k.scatter(
    34,
    13,
    78,
    9,
    (x, z) => building(k, x, z, k.pick([0, Math.PI / 2, 0.3]), k.rand(8, 13), k.rand(8, 13), k.rand(10, 34), k.pick(tints)),
    (x, z) => rel(x, z) < 6,
  );

  // Metrocable desde el valle hasta la ladera oriental.
  const station = k.clearSpot(-30, 45, 12) ?? { x: -30, z: 45 };
  metrocable(k, station, t.def.terrain.bumps[0]);

  // Guayacanes amarillos y rosados, y árboles verdes.
  const blossoms = ['#f2c618', '#f2c618', '#e86fa3', '#f6d743'];
  k.scatter(46, 10.5, 90, 4.2, (x, z) => roundTree(k, x, z, k.rand(0.8, 1.2), k.pick(blossoms)), (x, z) => rel(x, z) < 9);
  k.scatter(30, 10.5, 80, 4.2, (x, z) => roundTree(k, x, z, k.rand(0.85, 1.25), k.pick(['#2f7d3a', '#3c8f47'])));

  // Lejos de la pista: casas de ladrillo que suben por las laderas, y bosque.
  k.cast = false;
  const bricks = ['#c0603a', '#b5523b', '#cc7a4e', '#a8502f', '#d08a5c'];
  k.scatter(
    320,
    42,
    350,
    3.4,
    (x, z) => {
      const w = k.rand(4, 6.5);
      const d = k.rand(4, 6);
      const h = k.rand(3.4, 7.5) + 1.8;
      k.at(x, z, k.rnd() * Math.PI, k.h(x, z) - 1.8);
      k.box(`win:${k.pick(bricks)}`, w, h, d, 0, h / 2, 0, { tile: [2.2, 2.8] });
      k.box(k.pick(['#9aa3ae', '#b0623f', '#7d8590']), w + 0.4, 0.25, d + 0.4, 0, h + 0.12, 0);
      k.done();
    },
    (x, z) => {
      const r = rel(x, z);
      return r > 10 && r < 125;
    },
  );
  k.scatter(90, 60, 360, 5.5, (x, z) => roundTree(k, x, z, k.rand(1.5, 2.4), k.pick(['#2f7d3a', '#2a6e35', '#3c8f47'])), (x, z) => rel(x, z) > 8);
  k.cast = true;
}
