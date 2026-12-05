import type { CharacterDef } from '../config/characters';

/**
 * Retrato del piloto.
 * @param standalone true para usarlo como imagen suelta (en el mapa de la carrera); false para ponerlo en la página
 */
export function pilotArt(c: CharacterDef, standalone = false): string {
  const hair = c.hair.color;
  const has = (e: string) => c.extras.includes(e as never);
  const out: string[] = [];

  // Pelo que queda detrás de la cabeza
  if (c.hair.style === 'afro') out.push(`<circle cx="40" cy="33" r="23" fill="${hair}"/>`);
  if (c.hair.style === 'braids') {
    out.push(`<rect x="18" y="34" width="7" height="30" rx="3.5" fill="${hair}"/><rect x="55" y="34" width="7" height="30" rx="3.5" fill="${hair}"/>`);
  }
  if (c.hair.style === 'bun') out.push(`<circle cx="40" cy="14" r="7" fill="${hair}"/>`);

  // Hombros y ropa
  out.push(`<path d="M12 80 Q12 58 40 58 Q68 58 68 80Z" fill="${c.color}"/>`);
  if (has('poncho')) {
    out.push(
      `<path d="M14 80 Q16 60 40 60 Q64 60 66 80Z" fill="${c.extraColor}"/>`,
      `<path d="M18 71 H62" stroke="${c.accent}" stroke-width="3"/><path d="M16 76.5 H64" stroke="#1a202c" stroke-width="1.6"/>`,
    );
  }
  if (has('ruana')) {
    out.push(`<path d="M9 80 Q11 60 40 60 Q69 60 71 80Z" fill="${c.extraColor}"/><path d="M40 61 V80" stroke="rgba(0,0,0,.28)" stroke-width="2"/>`);
  }

  // Cuello y cabeza
  out.push(`<rect x="34" y="48" width="12" height="13" rx="4" fill="${c.skin}"/>`);
  if (has('scarf')) out.push(`<path d="M25 57 Q40 67 55 57 L53 64 Q40 73 27 64Z" fill="${c.extraColor}"/>`);
  out.push(`<circle cx="40" cy="36" r="16" fill="${c.skin}"/>`);
  if (c.hair.style !== 'afro') out.push(`<path d="M24 35 Q23 18 40 18 Q57 18 56 35 Q50 26 40 26 Q30 26 24 35Z" fill="${hair}"/>`);

  // Cara
  out.push(`<circle cx="34" cy="38" r="2.1" fill="#1a202c"/><circle cx="46" cy="38" r="2.1" fill="#1a202c"/>`);
  if (has('mustache')) out.push(`<path d="M30 44.5 Q40 38.5 50 44.5 Q40 48 30 44.5Z" fill="#2b1d14"/>`);
  else out.push(`<path d="M34 44 Q40 49 46 44" stroke="#7a2e2e" stroke-width="2" fill="none" stroke-linecap="round"/>`);

  // Sombrero
  if (c.hat) {
    const rx = 15 + c.hat.brim * 9.5;
    out.push(
      `<ellipse cx="40" cy="22" rx="${rx.toFixed(1)}" ry="4.6" fill="${c.hat.color}" stroke="rgba(0,0,0,.18)" stroke-width="1"/>`,
      `<path d="M28 22 Q28 7 40 7 Q52 7 52 22Z" fill="${c.hat.color}" stroke="rgba(0,0,0,.18)" stroke-width="1"/>`,
      `<rect x="28.3" y="17.5" width="23.4" height="3.6" fill="${c.hat.band}"/>`,
    );
  }
  if (has('flower')) {
    const fy = c.hat ? 19 : 22;
    out.push(`<circle cx="56" cy="${fy}" r="5.2" fill="${c.extraColor}"/><circle cx="56" cy="${fy}" r="2" fill="#fcd116"/>`);
  }
  const attrs = standalone ? 'xmlns="http://www.w3.org/2000/svg" width="80" height="80"' : 'class="pilot-art" aria-hidden="true"';
  return `<svg ${attrs} viewBox="0 0 80 80">${out.join('')}</svg>`;
}

const WHEEL = (x: number, y: number, r: number) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#111827"/><circle cx="${x}" cy="${y}" r="${(r * 0.42).toFixed(1)}" fill="#aab3c2"/>`;
const SHADOW = `<ellipse cx="60" cy="66" rx="50" ry="4" fill="rgba(11,31,77,.15)"/>`;

const VEHICLE_ART: Record<string, string> = {
  kart: `
    ${SHADOW}
    <rect class="pa" x="8" y="24" width="26" height="6" rx="2"/><rect x="15" y="29" width="4" height="16" fill="#1f2937"/>
    <path class="pc" d="M12 52 L24 40 H80 L108 48 V56 H12 Z"/><path class="pa" d="M80 40 L108 48 H88 Z"/>
    <rect class="pa" x="40" y="47" width="34" height="5" rx="2"/>
    <rect x="30" y="26" width="7" height="16" rx="2" fill="#1f2937"/>
    <path d="M56 31 L66 40" stroke="#1f2937" stroke-width="3" stroke-linecap="round"/>
    ${WHEEL(30, 56, 11)}${WHEEL(92, 57, 10)}`,
  chiva: `
    ${SHADOW}
    <rect x="22" y="4" width="16" height="9" rx="2" fill="#8b5a2b"/><rect x="42" y="6" width="13" height="7" rx="2" fill="#2f855a"/><ellipse cx="68" cy="9" rx="7" ry="4" fill="#f6e05e"/>
    <rect class="pa" x="8" y="13" width="92" height="5" rx="2.5"/>
    <g fill="#1f2937"><rect x="13" y="18" width="3" height="20"/><rect x="39" y="18" width="3" height="20"/><rect x="65" y="18" width="3" height="20"/><rect x="90" y="18" width="3" height="20"/></g>
    <rect class="pc" x="8" y="36" width="88" height="20" rx="3"/>
    <rect x="8" y="40" width="88" height="3.2" fill="#fcd116"/><rect x="8" y="44.2" width="88" height="3" fill="#003893"/><rect x="8" y="48.2" width="88" height="3" fill="#ce1126"/>
    <path class="pc" d="M96 40 H108 Q113 40 113 46 V56 H96Z"/><rect x="109" y="45" width="4" height="5" rx="1" fill="#fff7c2"/>
    ${WHEEL(30, 57, 10.5)}${WHEEL(92, 57, 10.5)}`,
  yipao: `
    ${SHADOW}
    <circle cx="9" cy="42" r="8.5" fill="#111827"/><circle cx="9" cy="42" r="3.4" fill="#aab3c2"/>
    <rect x="16" y="22" width="15" height="12" rx="3" fill="#b08a57"/><rect x="24" y="14" width="14" height="10" rx="3" fill="#a37c4a"/><circle cx="43" cy="27" r="6.5" fill="#7cb342"/>
    <path d="M52 36 V18 H66" stroke="#1f2937" stroke-width="3.2" fill="none"/>
    <path d="M68 36 L74 18" stroke="#1f2937" stroke-width="3.2" stroke-linecap="round"/>
    <path class="pc" d="M12 35 H68 V41 H104 Q111 41 111 47 V56 H12Z"/>
    <rect class="pa" x="78" y="41" width="28" height="3.4" rx="1.7"/>
    <rect x="107" y="46" width="4" height="5" rx="1" fill="#fff7c2"/>
    ${WHEEL(32, 57, 11)}${WHEEL(90, 57, 11)}`,
  motocarro: `
    ${SHADOW}
    <rect class="pa" x="32" y="10" width="60" height="5" rx="2.5"/>
    <rect x="38" y="15" width="3" height="20" fill="#1f2937"/><rect x="84" y="15" width="3" height="24" fill="#1f2937"/>
    <rect x="15" y="20" width="13" height="11" rx="2" fill="#8b5a2b"/><circle cx="36" cy="25" r="5.5" fill="#f6ad55"/>
    <rect class="pa" x="8" y="30" width="40" height="5" rx="2"/><rect class="pc" x="8" y="34" width="40" height="19" rx="3"/>
    <rect x="46" y="49" width="46" height="5" rx="2" fill="#1f2937"/>
    <rect x="56" y="41" width="17" height="5" rx="2" fill="#1f2937"/>
    <path class="pc" d="M86 32 L99 36 L97 51 H86Z"/>
    <path d="M95 36 L103 57" stroke="#8d99a8" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M85 29 L99 27" stroke="#1f2937" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="101" cy="33" r="3" fill="#fff7c2"/>
    ${WHEEL(26, 57, 10)}${WHEEL(103, 58, 9)}`,
};

/**
 * Dibujo de perfil del vehículo. Las partes con clase `pc` y `pa` toman los colores
 * del piloto elegido (variables CSS --c y --a del contenedor).
 */
export function vehicleArt(id: string): string {
  return `<svg class="vehicle-art" viewBox="0 0 120 70" aria-hidden="true">${VEHICLE_ART[id] ?? VEHICLE_ART.kart}</svg>`;
}

/** Silueta de cada ciudad para las tarjetas de pista. */
export function cityArt(id: string): string {
  const art: Record<string, string> = {
    bogota: `
      <path d="M0 64V40L22 22l18 12L58 12l20 18 18-10 24 16v28Z" fill="rgba(255,255,255,.3)"/>
      <rect x="54" y="6" width="8" height="7" fill="#fff"/><path d="M52.5 6.5l5.5-6 5.5 6Z" fill="#fff"/>
      <g fill="rgba(255,255,255,.88)"><rect x="8" y="40" width="10" height="24"/><rect x="21" y="47" width="12" height="17"/><rect x="84" y="33" width="9" height="31"/><rect x="97" y="44" width="13" height="20"/></g>`,
    cartagena: `
      <circle cx="98" cy="15" r="9" fill="rgba(255,255,255,.6)"/>
      <rect x="62" y="22" width="14" height="26" fill="#fff"/><path d="M60 22l9-13 9 13Z" fill="#fff"/><circle cx="69" cy="31" r="3.6" fill="rgba(0,0,0,.35)"/>
      <path d="M0 64V46h8v-5h8v5h8v-5h8v5h8v-5h8v5h72v18Z" fill="rgba(255,255,255,.85)"/>
      <path d="M96 46V30M96 30c-6-3-10 0-12 3M96 30c6-3 10 0 12 3M96 30c-3-6-8-6-11-5M96 30c3-6 8-6 11-5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>`,
    medellin: `
      <path d="M0 64V30L18 14l22 26 20 12 24-18 20-22 16 14v38Z" fill="rgba(255,255,255,.3)"/>
      <path d="M8 23L112 11" stroke="#fff" stroke-width="1.3"/>
      <rect x="32" y="21" width="8" height="7" rx="1.5" fill="#fff"/><rect x="72" y="16.5" width="8" height="7" rx="1.5" fill="#fff"/>
      <path d="M55 64V32l5-16 5 16v32Z" fill="rgba(255,255,255,.88)"/>
      <g fill="rgba(255,255,255,.7)"><rect x="40" y="46" width="10" height="18"/><rect x="70" y="42" width="11" height="22"/></g>`,
    cali: `
      <path d="M0 64V34L20 20l22 14 20-8 22-14 18 12 18 14v26Z" fill="rgba(255,255,255,.3)"/>
      <g stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none"><path d="M20 20V10M17 13.5h6M13.5 23v-7M11.5 18.5h4M26.5 23v-7M24.5 18.5h4"/></g>
      <path d="M84 12V3M79 6h10" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
      <rect x="56" y="30" width="8" height="34" fill="rgba(255,255,255,.88)"/><path d="M60 30V21" stroke="#fff" stroke-width="1.4"/>
      <g stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"><path d="M102 64V40M102 40c-5-3-9-1-11 2M102 40c5-3 9-1 11 2M102 40c-2-5-7-6-10-5M102 40c2-5 7-6 10-5"/><path d="M38 64V46M38 46c-4-2.5-7-1-9 1.5M38 46c4-2.5 7-1 9 1.5M38 46c-2-4-6-5-8-4M38 46c2-4 6-5 8-4"/></g>`,
  };
  return `<svg class="city-art" viewBox="0 0 120 64" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${art[id] ?? ''}</svg>`;
}
