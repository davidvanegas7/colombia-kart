import type { Kit } from '../kit';
import { bogota } from './bogota';
import { cali } from './cali';
import { cartagena } from './cartagena';
import { cloud, flagPole, grandstand } from './common';
import { medellin } from './medellin';
import { structures } from './structures';

/** Zona de salida: tribuna con público y banderas. */
function startArea(k: Kit): void {
  const s0 = k.track.startS;
  const stand = k.spot(s0 - 24, 'out', 13.5);
  k.claim(stand.x, stand.z, 17);
  grandstand(k, stand, 30);
  for (const s of [9, 21, 33]) {
    for (const side of ['in', 'out'] as const) {
      const sp = k.spot(s0 + s, side, 9.3);
      k.claim(sp.x, sp.z, 1.5);
      flagPole(k, sp);
    }
  }
}

function clouds(k: Kit): void {
  const t = k.track;
  const top = t.def.terrain.bumps.reduce((m, b) => Math.max(m, b.h), 0);
  const base = Math.max(130, top + 70);
  const cx = (t.bounds.minX + t.bounds.maxX) / 2;
  const cz = (t.bounds.minZ + t.bounds.maxZ) / 2;
  k.cast = false;
  k.fog = false;
  for (let i = 0; i < 18; i++) {
    const a = k.rnd() * Math.PI * 2;
    const r = 260 + k.rnd() * 900;
    cloud(k, cx + Math.sin(a) * r, base + k.rnd() * 130, cz + Math.cos(a) * r, 1 + k.rnd() * 1.8);
  }
  k.cast = true;
  k.fog = true;
}

/** Arma el escenario de la pista: la zona de salida, la ciudad y las nubes. */
export function buildScenery(k: Kit): void {
  // Túneles, puentes y río van primero: reservan su sitio para que nada más caiga encima.
  structures(k);
  startArea(k);
  switch (k.track.def.id) {
    case 'bogota':
      bogota(k);
      break;
    case 'cartagena':
      cartagena(k);
      break;
    case 'medellin':
      medellin(k);
      break;
    case 'cali':
      cali(k);
      break;
  }
  clouds(k);
}
