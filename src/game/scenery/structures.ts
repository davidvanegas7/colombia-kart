import { Color3, StandardMaterial, Vector3 } from '@babylonjs/core';
import type { Kit } from '../kit';
import { NARROW_WALL, type Bridge, type Tunnel } from '../track';

const CONCRETE = 'blocks:#c9cdd4';
const PAVING = 'blocks:#e6dccb';
const BRICK = 'blocks:#b5654a';
const LIGHT = '#fff2c2!1';
/** Qué tan por debajo de la calle queda el piso del bulevar (así la calle que cruza por encima no se pelea con él). */
const ROOF_DROP = 0.5;
/** Grosor de la losa del techo. */
const SLAB = 1.0;

const UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);

/**
 * Obras de la pista que no son terreno: los túneles (rampas con sus muros, paredes, techo y bocas)
 * y los puentes sobre el río. El terreno ya viene con la forma: Track deja libre el foso de los túneles
 * y abre el cauce del río.
 */
export function structures(k: Kit): void {
  const t = k.track;
  if (t.tunnels.length === 0 && t.bridges.length === 0) return;

  // Dentro del túnel no da el sol: las paredes y el techo tienen su propio tono, sin luces de afuera.
  const mats = k.host.mats;
  const inside = new StandardMaterial('tunnelWall', k.scene);
  inside.diffuseTexture = mats.get('blocks:#ffffff').diffuseTexture;
  inside.disableLighting = true;
  inside.emissiveColor = new Color3(0.4, 0.42, 0.46);
  inside.specularColor = Color3.Black();
  mats.register('tunnel-wall', inside);

  const cast = k.cast;
  k.cast = false;
  for (const tn of t.tunnels) tunnel(k, tn);
  for (const br of t.bridges) bridge(k, br);
  k.cast = cast;
}

function span(from: number, to: number): number[] {
  const out: number[] = [];
  for (let i = from; i <= to; i++) out.push(i);
  return out;
}

function tunnel(k: Kit, tn: Tunnel): void {
  const t = k.track;
  const ih = t.tunnelInner;
  /** Punto junto a la muestra i, a `lat` de la línea central y a la altura y. */
  const at = (i: number, lat: number, y: number) => {
    const p = t.samples[i];
    return new Vector3(p.x + p.nx * lat, y, p.z + p.nz * lat);
  };
  /** Hacia la carretera (dir = -1) o hacia afuera (dir = 1), desde el lado `side`. */
  const sideways = (ids: number[], side: number, dir: number) => (j: number) => {
    const p = t.samples[ids[j]];
    return new Vector3(p.nx * side * dir, 0, p.nz * side * dir);
  };
  const road = (i: number) => t.elev[i];
  const street = (i: number) => t.ground[i];
  const ceil = (i: number) => street(i) - ROOF_DROP - SLAB;

  k.landmarks.push({ name: tn.name, s: t.wrap(tn.zoneFrom * t.ds - 30) });

  // --- Tramo techado: paredes, techo, luces y, encima, el piso del bulevar.
  const inner = span(tn.from, tn.to);
  for (const side of [-1, 1]) {
    k.strip('tunnel-wall', inner.map((i) => at(i, side * ih, road(i) - 0.4)), inner.map((i) => at(i, side * ih, ceil(i))), sideways(inner, side, -1));
    const glow = side * (ih - 0.06);
    k.strip(LIGHT, inner.map((i) => at(i, glow, road(i) + 5.7)), inner.map((i) => at(i, glow, road(i) + 6.05)), sideways(inner, side, -1));
    k.strip('#ffffff!0.9', inner.map((i) => at(i, glow, road(i) + 1.7)), inner.map((i) => at(i, glow, road(i) + 1.92)), sideways(inner, side, -1));
  }
  k.strip('tunnel-wall', inner.map((i) => at(i, -ih, ceil(i))), inner.map((i) => at(i, ih, ceil(i))), () => DOWN);
  const roofHalf = ih + 5;
  k.strip(PAVING, inner.map((i) => at(i, -roofHalf, street(i) - ROOF_DROP)), inner.map((i) => at(i, roofHalf, street(i) - ROOF_DROP)), () => UP, [16, 16]);
  // Sombra sobre el piso: adentro la carretera se ve más oscura que afuera.
  k.strip('shade', inner.map((i) => at(i, -ih, road(i) + 0.07)), inner.map((i) => at(i, ih, road(i) + 0.07)), () => UP);
  // Lámparas en el techo, en dos filas.
  for (let i = tn.from + 3; i < tn.to - 2; i += 5) {
    const p = t.samples[i];
    k.at(p.x, p.z, Math.atan2(p.tx, p.tz), 0);
    for (const lx of [-ih * 0.45, ih * 0.45]) k.box(LIGHT, 1.2, 0.12, 2.8, lx, ceil(i) - 0.07, 0);
    k.done();
  }

  // --- Rampas de entrada y de salida: van en un foso, entre dos muros con su baranda y su andén.
  for (const ids of [span(tn.zoneFrom, tn.from), span(tn.to, tn.zoneTo)]) {
    for (const side of [-1, 1]) {
      const a = side * ih;
      const b = side * (ih + 0.9);
      const c = side * roofHalf;
      k.strip(CONCRETE, ids.map((i) => at(i, a, road(i) - 0.4)), ids.map((i) => at(i, a, street(i) + 0.9)), sideways(ids, side, -1));
      k.strip(CONCRETE, ids.map((i) => at(i, a, street(i) + 0.9)), ids.map((i) => at(i, b, street(i) + 0.9)), () => UP);
      k.strip(CONCRETE, ids.map((i) => at(i, b, street(i) + 0.9)), ids.map((i) => at(i, b, street(i) - 0.1)), sideways(ids, side, 1));
      k.strip(PAVING, ids.map((i) => at(i, b, street(i) - 0.02)), ids.map((i) => at(i, c, street(i) - 0.02)), () => UP, [16, 16]);
    }
  }
  // Donde empieza y donde termina cada muro, un pilar.
  for (const i of [tn.zoneFrom, tn.zoneTo]) {
    const p = t.samples[i];
    k.at(p.x, p.z, Math.atan2(p.tx, p.tz), 0);
    for (const sx of [-1, 1]) k.box('#b9bec6', 1.5, 2.2, 1.5, sx * (ih + 0.45), street(i) + 0.3, 0);
    k.done();
  }

  // --- Bocas: dintel de concreto con el nombre del túnel y una franja roja.
  const sign = k.host.mats.sign({ text: tn.name.toUpperCase(), ratio: 9, bg: '#0f5132', fg: '#ffffff' });
  for (const [i, sz] of [
    [tn.from, -1],
    [tn.to, 1],
  ]) {
    const p = t.samples[i];
    const top = street(i) + 1.0;
    const bottom = ceil(i) - 0.9;
    k.at(p.x, p.z, Math.atan2(p.tx, p.tz), 0);
    k.box('#c9cdd4', roofHalf * 2, top - bottom, 1.4, 0, (top + bottom) / 2, sz * 0.7);
    k.box('#d81e2c', ih * 2, 0.4, 0.12, 0, bottom + 0.35, sz * 1.43);
    k.sign(sign, 18, 2, 0, bottom + 1.9, sz * 1.44, sz < 0);
    k.done();
  }
}

function bridge(k: Kit, br: Bridge): void {
  const t = k.track;
  const river = t.def.river;
  const edge = t.halfWidth + NARROW_WALL + 0.45;
  const out = edge + 0.7;
  const ids = span(br.from, br.to);
  const at = (i: number, lat: number, dy: number) => {
    const p = t.samples[i];
    return new Vector3(p.x + p.nx * lat, t.elev[i] + dy, p.z + p.nz * lat);
  };
  k.landmarks.push({ name: br.name, s: t.wrap(br.from * t.ds - 45) });

  // Baranda de ladrillo a cada lado y la panza del puente.
  for (const side of [-1, 1]) {
    k.strip(BRICK, ids.map((i) => at(i, side * edge, 1.3)), ids.map((i) => at(i, side * out, 1.3)), () => UP, [12, 6.4]);
    k.strip(BRICK, ids.map((i) => at(i, side * edge, 1.3)), ids.map((i) => at(i, side * edge, 0.9)), (j) => {
      const p = t.samples[ids[j]];
      return new Vector3(-p.nx * side, 0, -p.nz * side);
    });
    k.strip(BRICK, ids.map((i) => at(i, side * out, 1.3)), ids.map((i) => at(i, side * out, -1.9)), (j) => {
      const p = t.samples[ids[j]];
      return new Vector3(p.nx * side, 0, p.nz * side);
    });
  }
  k.strip('#8f6a58', ids.map((i) => at(i, -out, -1.9)), ids.map((i) => at(i, out, -1.9)), () => DOWN);

  // Dos pilas de ladrillo dentro del río (quedan tres arcos, como en los puentes viejos) y faroles.
  const depth = river ? -river.level + river.depth + 1.5 : 6;
  for (const f of [0.36, 0.64]) {
    const i = Math.round(br.from + (br.to - br.from) * f);
    const p = t.samples[i];
    k.at(p.x, p.z, Math.atan2(p.tx, p.tz), t.elev[i]);
    k.box(BRICK, out * 2 + 0.8, depth, 3.2, 0, -1.9 - depth / 2 + 0.2, 0, { tile: [3, 1.6] });
    k.done();
  }
  for (let i = br.from + 2; i <= br.to - 2; i += 6) {
    const p = t.samples[i];
    for (const side of [-1, 1]) {
      k.at(p.x + p.nx * side * (edge + 0.35), p.z + p.nz * side * (edge + 0.35), 0, t.elev[i]);
      k.cyl('#2d3748', 0.14, 0.2, 3.2, 0, 2.9, 0, { tess: 6 });
      k.sph(LIGHT, 0.7, 0, 4.7, 0, { seg: 6 });
      k.done();
    }
  }
}
