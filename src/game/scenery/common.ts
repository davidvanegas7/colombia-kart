import type { Kit, Side, Spot } from '../kit';

export function pine(k: Kit, x: number, z: number, s = 1, color = '#2f6b3a'): void {
  k.at(x, z, k.rnd() * 6.28);
  k.cyl('#6b4a2f', 0.5 * s, 0.7 * s, 2.4 * s, 0, 1.0 * s, 0, { tess: 6 });
  k.cone(color, 4.4 * s, 4.6 * s, 0, 4.1 * s, 0, { tess: 7 });
  k.cone(color, 3.2 * s, 3.9 * s, 0, 6.6 * s, 0, { tess: 7 });
  k.done();
  k.shadeRound(x, z, 2.2 * s, 4.5 * s);
}

/** @param seg qué tan redonda se dibuja la copa (menos = más liviana para el celular) */
export function roundTree(k: Kit, x: number, z: number, s: number, canopy: string, seg = 6): void {
  k.at(x, z, k.rnd() * 6.28);
  k.cyl('#6b4a2f', 0.45 * s, 0.65 * s, 3.6 * s, 0, 1.6 * s, 0, { tess: 6 });
  k.sph(canopy, 4.8 * s, 0, 5.0 * s, 0, { sy: 0.82, seg });
  k.sph(canopy, 3.2 * s, 1.3 * s, 5.9 * s, 0.5 * s, { seg });
  k.sph(canopy, 2.8 * s, -1.2 * s, 5.5 * s, -0.7 * s, { seg });
  k.done();
  k.shadeRound(x, z, 2.6 * s, 5 * s);
}

/** @param coconuts con cocos (se pueden quitar donde hay muchas palmas, para aligerar) */
export function palm(k: Kit, x: number, z: number, s = 1, coconuts = true): void {
  k.at(x, z, k.rnd() * 6.28);
  k.cyl('#9a7b52', 0.34 * s, 0.56 * s, 8.6 * s, 0, 4.1 * s, 0, { tess: 6, rz: 0.05 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    k.cone('#2f8f4e', 1.2 * s, 4.4 * s, Math.sin(a) * 1.7 * s, 8.0 * s, Math.cos(a) * 1.7 * s, { tess: 4, rx: 1.95, ry: a, sz: 0.35 });
  }
  if (coconuts) {
    // Los cocos son tan pequeños que no hace falta dibujarlos redondos.
    k.sph('#5a3d24', 0.6 * s, 0.3 * s, 7.9 * s, 0.1 * s, { seg: 2 });
    k.sph('#5a3d24', 0.6 * s, -0.25 * s, 7.85 * s, -0.2 * s, { seg: 2 });
  }
  k.done();
  k.shadeRound(x, z, 2.6 * s, 8 * s);
}

export interface HouseOpts {
  w: number;
  d: number;
  h: number;
  wall: string;
  base?: string;
  roof?: string;
  balcony?: boolean;
  /** Color de las flores del balcón. */
  flowers?: string;
}

/** Casa colonial con techo de teja; el frente (con balcón) mira hacia +z local. */
export function colonialHouse(k: Kit, x: number, z: number, ry: number, o: HouseOpts): void {
  k.at(x, z, ry, k.h(x, z) - 0.6);
  const H = o.h + 0.6;
  k.box(`win:${o.wall}`, o.w, H, o.d, 0, H / 2, 0, { tile: [2.8, o.h > 5.5 ? o.h / 2 : o.h] });
  k.box(o.base ?? '#8a5a44', o.w + 0.12, 1.5, o.d + 0.12, 0, 0.75, 0);
  k.gable(o.roof ?? '#b5533c', o.w + 1.0, 1.8, o.d + 1.3, 0, H, 0);
  if (o.balcony) {
    const by = 0.6 + o.h * 0.5;
    k.box('#6b4226', o.w * 0.72, 0.16, 1.1, 0, by, o.d / 2 + 0.5);
    k.box('#6b4226', o.w * 0.72, 0.8, 0.1, 0, by + 0.45, o.d / 2 + 1.02);
    if (o.flowers) for (const fx of [-0.28, 0, 0.28]) k.sph(o.flowers, 1.0, fx * o.w, by + 0.95, o.d / 2 + 1.0, { sy: 0.7 });
  }
  k.done();
  k.shade(x, z, o.w + 0.8, o.d + 1, ry, o.h + 1);
}

/** Edificio con ventanas. */
export function building(k: Kit, x: number, z: number, ry: number, w: number, d: number, h: number, tint: string, cap = '#4a5568'): void {
  k.at(x, z, ry, k.h(x, z) - 1.2);
  const H = h + 1.2;
  k.box(`win:${tint}`, w, H, d, 0, H / 2, 0, { tile: [3.0, 3.4] });
  k.box(cap, w + 0.5, 0.5, d + 0.5, 0, H + 0.25, 0);
  if (h > 16 && k.rnd() < 0.6) k.box('#6b7280', w * 0.35, 1.8, d * 0.35, w * 0.15, H + 1.4, -d * 0.1);
  k.done();
  k.shade(x, z, w, d, ry, h);
}

export function lamp(k: Kit, sp: Spot): void {
  k.at(sp.x, sp.z, sp.ry);
  k.cyl('#4a5568', 0.16, 0.22, 7.4, 0, 2.8, 0, { tess: 6 });
  k.box('#4a5568', 0.16, 0.16, 1.7, 0, 6.4, 0.75);
  k.box('#fff6c9!1', 0.5, 0.18, 0.8, 0, 6.28, 1.35);
  k.done();
}

/** Tribuna con público; el frente mira hacia la pista. */
export function grandstand(k: Kit, sp: Spot, len: number): void {
  k.at(sp.x, sp.z, sp.ry);
  for (let i = 0; i < 4; i++) {
    const h = 1.2 + i * 1.2;
    k.box('#9aa3ae', len, h + 0.6, 1.7, 0, h / 2 - 0.3, -i * 1.7);
  }
  k.plane('crowd', len - 1, 7.4, 0, 4.0, -2.0, { rx: -0.96 });
  k.box('#ce1126', len + 1.2, 0.25, 9.4, 0, 8.6, -2.6, { rx: -0.1 });
  k.box('#4a5568', 0.35, 9, 0.35, -len / 2, 4.3, -6.4);
  k.box('#4a5568', 0.35, 9, 0.35, len / 2, 4.3, -6.4);
  k.box('#4a5568', 0.35, 9, 0.35, 0, 4.3, -6.4);
  k.done();
  k.shade(sp.x - Math.sin(sp.ry) * 2.6, sp.z - Math.cos(sp.ry) * 2.6, len, 8, sp.ry, 7);
}

export function flagPole(k: Kit, sp: Spot): void {
  k.at(sp.x, sp.z, sp.ry + Math.PI / 2);
  k.cyl('#d9dde3', 0.16, 0.2, 10.2, 0, 4.2, 0, { tess: 6 });
  k.plane('flag', 3.2, 2.1, 1.7, 8.1, 0);
  k.done();
}

/** Bus articulado, estacionado paralelo a la pista (rojo si no se dice otro color). */
export function bus(k: Kit, sp: Spot, color = '#d0202e', stripe = '#f2c200'): void {
  k.at(sp.x, sp.z, sp.ry);
  for (const cx of [-4.8, 4.8]) {
    k.box(color, 8.6, 2.5, 2.7, cx, 2.0, 0);
    k.box('#1f2937', 8.0, 0.95, 2.76, cx, 2.45, 0);
    k.box(stripe, 8.62, 0.22, 2.74, cx, 1.25, 0);
    for (const wx of [-2.6, 2.6]) {
      for (const wz of [-1.25, 1.25]) k.cyl('#15171c', 1.0, 1.0, 0.35, cx + wx, 0.5, wz, { rx: Math.PI / 2, tess: 10 });
    }
  }
  k.box('#3a3f4a', 1.0, 2.3, 2.4, 0, 2.0, 0);
  k.box('#2a2d33', 17.6, 1.2, 2.2, 0, 0.1, 0);
  k.done();
  k.shade(sp.x, sp.z, 18.2, 2.7, sp.ry, 3.2);
}

export function cloud(k: Kit, x: number, y: number, z: number, s: number): void {
  const mat = '#ffffff!0.72';
  k.at(x, z, k.rnd() * 6.28, y);
  k.sph(mat, 44 * s, 0, 0, 0, { sy: 0.42, sz: 0.7, seg: 5 });
  k.sph(mat, 32 * s, 24 * s, 3 * s, 6 * s, { sy: 0.48, sz: 0.75, seg: 5 });
  k.sph(mat, 28 * s, -22 * s, -2 * s, -5 * s, { sy: 0.46, sz: 0.8, seg: 5 });
  k.done();
}

/** Busca el punto más alto del terreno alrededor de (cx, cz). */
export function findPeak(k: Kit, cx: number, cz: number, r: number): { x: number; z: number } {
  let best = { x: cx, z: cz };
  let bestH = -Infinity;
  for (let x = cx - r; x <= cx + r; x += 8) {
    for (let z = cz - r; z <= cz + r; z += 8) {
      const h = k.h(x, z);
      if (h > bestH) {
        bestH = h;
        best = { x, z };
      }
    }
  }
  return best;
}

/** Un sitio en un cerro que se ve desde la pista: dónde queda, desde dónde se ve y qué tanto. */
export interface ViewSpot {
  x: number;
  z: number;
  /** Punto de la pista desde donde se ve más cerca. */
  s: number;
  /** Punto de la pista donde empieza a verse. */
  from: number;
  /** Qué tan grande y por cuánto tramo se ve (sirve para comparar opciones). */
  score: number;
}

/**
 * Busca dónde poner algo alto y lejano (la iglesia de un cerro) para que quepa en la pantalla
 * del piloto. La cámara va detrás del kart mirando un poco hacia abajo, así que lo que queda
 * muy alto o muy cerca se sale por el borde de arriba, y lo que queda detrás de una loma no se ve.
 * Recorre la zona, y para cada punto mira desde cuántos tramos de la pista se vería completo,
 * de frente y sin que el terreno lo tape; devuelve el mejor.
 *
 * @param top altura de la cosa sobre el suelo donde se apoya
 */
export function viewSpot(
  k: Kit,
  area: { x0: number; x1: number; z0: number; z1: number },
  top: number,
  ok: (x: number, z: number) => boolean,
): ViewSpot | null {
  const t = k.track;
  const N = t.samples.length;
  // La misma cámara de la carrera: 9,4 detrás y 4,3 arriba del kart.
  const CAM_BACK = 9.4;
  const CAM_UP = 4.3;
  // Hasta dónde sube la vista sobre el horizonte sin salirse de la pantalla (unos 14°).
  const MAX_RISE = 0.25;
  // Qué tan de frente tiene que quedar (unos 24° a cada lado).
  const MAX_SIDE = 0.45;
  /** Distancia a la que se ve desde la muestra i de la pista, o 0 si desde ahí no se ve. */
  const seen = (i: number, x: number, z: number, ground: number): number => {
    const p = t.samples[i];
    const cx = p.x - p.tx * CAM_BACK;
    const cz = p.z - p.tz * CAM_BACK;
    const cy = t.elev[i] + CAM_UP;
    const dx = x - cx;
    const dz = z - cz;
    const dist = Math.hypot(dx, dz);
    if (dist < 90 || dist > 300) return 0;
    const forward = dx * p.tx + dz * p.tz;
    if (forward <= 0 || Math.abs(dx * p.tz - dz * p.tx) > forward * MAX_SIDE) return 0;
    if (ground + top - cy > dist * MAX_RISE) return 0;
    // Que ninguna loma se atraviese entre la cámara y la parte baja de la iglesia.
    const y = ground + top * 0.3;
    const steps = Math.ceil(dist / 14);
    for (let n = 1; n < steps; n++) {
      const f = n / steps;
      if (k.h(cx + dx * f, cz + dz * f) > cy + (y - cy) * f) return 0;
    }
    return dist;
  };
  let best: { x: number; z: number; ground: number; i: number } | null = null;
  let bestScore = 0;
  for (let x = area.x0; x <= area.x1; x += 10) {
    for (let z = area.z0; z <= area.z1; z += 10) {
      if (!ok(x, z)) continue;
      const ground = k.h(x, z);
      let score = 0;
      let nearest = Infinity;
      let nearestI = 0;
      for (let i = 0; i < N; i += 4) {
        const dist = seen(i, x, z, ground);
        if (dist === 0) continue;
        score += top / dist;
        if (dist < nearest) {
          nearest = dist;
          nearestI = i;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        best = { x, z, ground, i: nearestI };
      }
    }
  }
  if (!best) return null;
  // Hacia atrás por la pista, hasta donde empieza a verse.
  let first = best.i;
  for (let n = 0; n < N; n++) {
    const j = (first - 1 + N) % N;
    if (seen(j, best.x, best.z, best.ground) === 0) break;
    first = j;
  }
  return { x: best.x, z: best.z, s: best.i * t.ds, from: first * t.ds, score: bestScore };
}

// ------------------------------------------------------------ letreros

/**
 * Letrero café de sitio turístico, junto a la barrera, mirando hacia los que vienen.
 * También registra el lugar: al acercarse, su nombre aparece en pantalla.
 */
export function nameSign(k: Kit, s: number, side: Side, text: string): void {
  k.landmarks.push({ name: text, s: k.track.wrap(s) });
  const sp = k.spot(s, side, 8.9);
  if (k.edge(sp.x, sp.z) < 7.6 || !k.isFree(sp.x, sp.z, 1.2)) return;
  const p = k.track.pointAt(s);
  // Mira hacia atrás en la pista (hacia quien viene) y un poco hacia la carretera.
  const ry = Math.atan2(-p.tx * 0.85 + Math.sin(sp.ry) * 0.5, -p.tz * 0.85 + Math.cos(sp.ry) * 0.5);
  const mat = k.host.mats.sign({ text, ratio: 4.2, bg: '#7a4a21', fg: '#ffffff' });
  k.at(sp.x, sp.z, ry);
  k.box('#4a5568', 0.2, 6.4, 0.2, -3.0, 2.6, 0);
  k.box('#4a5568', 0.2, 6.4, 0.2, 3.0, 2.6, 0);
  k.box('#5a3616', 7.5, 2.0, 0.14, 0, 4.9, 0);
  k.sign(mat, 7.2, 1.72, 0, 4.9, 0.1);
  k.done();
}

/** Letras gigantes de colores con el nombre de la ciudad, como las de las plazas turísticas. */
export function cityLetters(k: Kit, s: number, side: Side, text: string): void {
  const sp = k.spot(s, side, 12.5);
  const w = text.length * 2.5;
  if (k.edge(sp.x, sp.z) < 11 || !k.claim(sp.x, sp.z, w * 0.45)) return;
  const h = 3.6;
  const mat = k.host.mats.sign({ text, ratio: w / h, rainbow: true });
  k.at(sp.x, sp.z, sp.ry);
  k.box('#e2e8f0', w + 1, 0.7, 1.6, 0, 0.05, 0);
  k.sign(mat, w, h, 0, 2.3, 0.08);
  k.sign(mat, w, h, 0, 2.3, -0.08, true);
  k.done();
}

// ------------------------------------------------------------ cosas típicas de ciudad

/** Supermercado de barrio con su aviso (nombres inventados: Aros, C2). */
export function supermarket(k: Kit, sp: Spot, name: string, color: string): void {
  const sign = k.host.mats.sign({ text: name, ratio: 4, bg: color, fg: '#ffffff' });
  k.at(sp.x, sp.z, sp.ry, k.h(sp.x, sp.z) - 0.6);
  k.box('#5b6068', 19, 0.5, 5, 0, 0.5, 2.2);
  k.box('#f1f3f5', 17, 6.6, 12, 0, 3.6, -6);
  k.box('#4a5568', 17.6, 0.4, 12.6, 0, 7.1, -6);
  k.box(color, 17.4, 2.0, 0.5, 0, 5.9, 0.1);
  k.sign(sign, 7.6, 1.9, 0, 5.9, 0.4);
  k.box('#22344f', 13, 3.3, 0.2, 0, 2.6, 0.05);
  for (const fx of [-6.5, -2.2, 2.2, 6.5]) k.box('#e2e8f0', 0.22, 3.4, 0.3, fx, 2.6, 0.1);
  k.box('#e2e8f0', 13.4, 0.2, 0.3, 0, 4.3, 0.1);
  // Carritos de mercado y un par de canastas
  for (let i = 0; i < 4; i++) k.box('#9aa3ae', 0.7, 0.8, 1.0, 6.2 + (i % 2) * 0.8, 1.2, 1.4 + Math.floor(i / 2) * 1.1);
  k.box(color, 1.2, 0.9, 0.9, -6.6, 1.2, 1.2);
  k.done();
  k.shade(sp.x - Math.sin(sp.ry) * 6, sp.z - Math.cos(sp.ry) * 6, 17, 12, sp.ry, 7);
}

/** Estación de gasolina (nombre inventado: Torpel) con techo, surtidores y aviso de precios. */
export function gasStation(k: Kit, sp: Spot): void {
  const red = '#d9202a';
  const fascia = k.host.mats.sign({ text: 'Torpel', ratio: 6, bg: red, fg: '#ffffff' });
  const prices = k.host.mats.sign({ text: 'Torpel', sub: 'Corriente 15.800 · Extra 21.300', ratio: 0.9, bg: red, fg: '#ffffff' });
  k.at(sp.x, sp.z, sp.ry);
  k.box('#5b6068', 18, 0.5, 14, 0, -0.1, -6);
  // Techo sobre cuatro columnas
  k.box('#f8fafc', 15, 0.7, 9, 0, 5.6, -5.5);
  k.box(red, 15.3, 0.95, 0.3, 0, 5.6, -0.9);
  k.box(red, 0.3, 0.95, 9.3, -7.6, 5.6, -5.5);
  k.box(red, 0.3, 0.95, 9.3, 7.6, 5.6, -5.5);
  k.sign(fascia, 5.4, 0.9, 0, 5.6, -0.72);
  for (const px of [-5.5, 5.5]) for (const pz of [-3, -8]) k.box('#e2e8f0', 0.5, 5.4, 0.5, px, 2.6, pz);
  // Islas con surtidores
  for (const px of [-3.4, 3.4]) {
    k.box('#9aa3ae', 1.5, 0.35, 4.6, px, 0.3, -5.5);
    for (const pz of [-4.4, -6.6]) {
      k.box(red, 0.9, 1.9, 0.7, px, 1.4, pz);
      k.box('#1f2937', 0.62, 0.5, 0.74, px, 1.9, pz);
      k.box('#f8fafc', 0.92, 0.3, 0.72, px, 2.45, pz);
    }
  }
  // Tienda de la estación
  k.box('#f1f3f5', 8, 3.8, 4, 0, 1.8, -13);
  k.box(red, 8.2, 0.7, 0.3, 0, 3.5, -10.9);
  k.box('#22344f', 4.6, 1.8, 0.2, 0, 1.9, -10.95);
  // Aviso de precios
  k.box('#e2e8f0', 0.45, 5, 0.45, 9, 2.4, -1.2);
  k.box(red, 3.2, 3.6, 0.5, 9, 6.6, -1.2);
  k.sign(prices, 3.0, 3.35, 9, 6.6, -0.93);
  k.sign(prices, 3.0, 3.35, 9, 6.6, -1.47, true);
  k.done();
  k.shade(sp.x - Math.sin(sp.ry) * 5.5, sp.z - Math.cos(sp.ry) * 5.5, 15, 9, sp.ry, 4);
}

/** Tienda de barrio con toldo, canastas de fruta y sillas plásticas. */
export function tienda(k: Kit, sp: Spot, name: string, awning: string): void {
  const sign = k.host.mats.sign({ text: name, ratio: 5.2, bg: '#fdf6e3', fg: '#7a2e2e' });
  k.at(sp.x, sp.z, sp.ry, k.h(sp.x, sp.z) - 0.6);
  k.box('win:#f3e2b8', 7.4, 5.2, 6, 0, 2.6, -3, { tile: [2.6, 4.6] });
  k.box('#8a5a44', 7.5, 1.4, 6.1, 0, 0.9, -3);
  k.gable('#b5533c', 8.2, 1.5, 7, 0, 5.2, -3);
  k.sign(sign, 5.6, 1.08, 0, 4.5, 0.06);
  k.box(awning, 7.2, 0.14, 2.2, 0, 3.7, 1.0, { rx: 0.28 });
  k.box('#f8fafc', 7.2, 0.15, 0.5, 0, 3.42, 2.0, { rx: 0.28 });
  // Canastas de fruta
  const fruit = ['#f6c90e', '#e53e3e', '#2f9e44', '#f97316'];
  for (let i = 0; i < 3; i++) {
    const cx = -2.4 + i * 1.3;
    k.box('#7b4a2d', 1.0, 0.7, 0.8, cx, 0.95, 1.2);
    k.sph(fruit[i % fruit.length], 0.5, cx - 0.2, 1.45, 1.2);
    k.sph(fruit[(i + 1) % fruit.length], 0.5, cx + 0.22, 1.45, 1.15);
  }
  // Mesa y sillas plásticas
  k.cyl('#f8fafc', 1.3, 1.3, 0.08, 2.2, 1.4, 1.6, { tess: 10 });
  k.cyl('#f8fafc', 0.12, 0.12, 0.8, 2.2, 1.0, 1.6, { tess: 5 });
  for (const [cx, cz] of [[1.3, 1.6], [3.1, 1.6]] as const) {
    k.box('#e53e3e', 0.55, 0.08, 0.55, cx, 1.05, cz);
    k.box('#e53e3e', 0.55, 0.6, 0.08, cx, 1.35, cz - 0.25);
  }
  k.done();
  k.shade(sp.x - Math.sin(sp.ry) * 3, sp.z - Math.cos(sp.ry) * 3, 7.4, 6, sp.ry, 6);
}

/** Carrito de vendedor ambulante con sombrilla de colores. */
export function vendorCart(k: Kit, sp: Spot): void {
  const colors = ['#e53e3e', '#f6c90e', '#1d5fd1', '#2f9e44', '#f97316'];
  const a = k.pick(colors);
  const b = k.pick(colors);
  k.at(sp.x, sp.z, sp.ry + k.rand(-0.4, 0.4));
  k.box('#f8fafc', 2.2, 1.0, 1.2, 0, 1.0, 0);
  k.box(a, 2.24, 0.28, 1.24, 0, 0.72, 0);
  k.cyl('#15171c', 0.7, 0.7, 0.14, -0.7, 0.35, 0.66, { rx: Math.PI / 2, tess: 10 });
  k.cyl('#15171c', 0.7, 0.7, 0.14, 0.7, 0.35, 0.66, { rx: Math.PI / 2, tess: 10 });
  k.cyl('#d9dde3', 0.08, 0.08, 2.6, 0.7, 2.6, -0.3, { tess: 5 });
  k.cone(b, 3.6, 1.0, 0.7, 4.3, -0.3, { tess: 8 });
  k.cyl('#f8fafc', 3.7, 3.7, 0.06, 0.7, 3.82, -0.3, { tess: 8 });
  k.sph('#f6ad55', 0.4, -0.5, 1.68, 0.1);
  k.sph('#f6c90e', 0.4, 0, 1.68, -0.1);
  k.sph('#7cb342', 0.4, 0.45, 1.68, 0.15);
  k.done();
  k.shadeRound(sp.x, sp.z, 1.7, 3.6);
}

/** Taxi amarillo estacionado, paralelo a la pista. */
export function taxi(k: Kit, sp: Spot): void {
  k.at(sp.x, sp.z, sp.ry + Math.PI / 2);
  k.box('#f6c90e', 1.9, 0.8, 4.3, 0, 0.85, 0);
  k.box('#1f2937', 1.72, 0.7, 2.2, 0, 1.58, -0.2);
  k.box('#f6c90e', 1.76, 0.1, 2.1, 0, 1.97, -0.2);
  k.box('#f8fafc', 0.7, 0.26, 0.3, 0, 2.14, -0.2);
  k.box('#1f2937', 1.92, 0.16, 0.5, 0, 0.62, 2.05);
  k.sph('#fff7c2!1', 0.22, -0.6, 0.9, 2.16);
  k.sph('#fff7c2!1', 0.22, 0.6, 0.9, 2.16);
  for (const wx of [-0.95, 0.95]) for (const wz of [-1.35, 1.35]) k.cyl('#15171c', 0.72, 0.72, 0.3, wx, 0.36, wz, { rz: Math.PI / 2, tess: 10 });
  k.done();
  k.shade(sp.x, sp.z, 4.6, 2.2, sp.ry, 1.6);
}

/**
 * Reparte por la pista lo que se ve en cualquier ciudad colombiana: una estación de gasolina,
 * dos supermercados de barrio, tiendas, taxis amarillos y vendedores con sombrilla.
 * @param side lado de la pista donde van las construcciones grandes
 */
export function cityProps(k: Kit, side: Side): void {
  const t = k.track;
  const other: Side = side === 'out' ? 'in' : 'out';
  const sea = t.def.terrain.sea;
  // Terreno plano y seco.
  const flat = (x: number, z: number) => {
    const h = t.heightAt(x, z);
    return Math.abs(h - t.lastRoad) < 3.5 && (!sea || h > sea.level + 2.2);
  };

  const gas = k.findSpot(0.11, side, 12, 11, 15, flat) ?? k.findSpot(0.55, other, 12, 11, 15, flat);
  if (gas) gasStation(k, gas);
  const aros = k.findSpot(0.46, side, 13, 10, 12, flat) ?? k.findSpot(0.25, other, 13, 10, 12, flat);
  if (aros) supermarket(k, aros, 'Aros', '#f97316');
  const c2 = k.findSpot(0.68, other, 13, 10, 12, flat) ?? k.findSpot(0.78, side, 13, 10, 12, flat);
  if (c2) supermarket(k, c2, 'C2', '#dc2626');

  const shops: [number, Side, string, string][] = [
    [0.31, other, 'Tienda La Esquina', '#2f9e44'],
    [0.86, side, 'Panadería El Trigal', '#e53e3e'],
    [0.58, side, 'Fruver Doña Rosa', '#f97316'],
  ];
  for (const [frac, where, name, awning] of shops) {
    const sp = k.findSpot(frac, where, 11.5, 5, 6, flat);
    if (sp) tienda(k, sp, name, awning);
  }

  [0.035, 0.17, 0.27, 0.4, 0.53, 0.63, 0.77, 0.9].forEach((frac, i) => {
    const sp = k.findSpot(frac, i % 2 === 0 ? side : other, 9.8, 2.3, 0, flat);
    if (sp) vendorCart(k, sp);
  });
  [0.09, 0.22, 0.36, 0.5, 0.61, 0.73, 0.83].forEach((frac, i) => {
    const sp = k.findSpot(frac, i % 2 === 0 ? other : side, 10.6, 3.2, 0, flat);
    if (sp) taxi(k, sp);
  });
}
