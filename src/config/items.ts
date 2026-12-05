export type ItemType = 'turbo' | 'turbo3' | 'oil' | 'tire' | 'tire3' | 'homing' | 'leader' | 'bolt' | 'fruit' | 'coin';

export interface ItemDef {
  name: string;
  /** Emoji o dibujo SVG que se muestra en el círculo del poder. */
  icon: string;
  charges: number;
  description: string;
}

/** Moneda de mil pesos: anillo plateado y centro dorado. */
export const COIN_ICON = `<svg class="ico" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14.5" fill="#cfd4dc" stroke="#8b929c" stroke-width="1.4"/><circle cx="16" cy="16" r="9.6" fill="#e8b93a" stroke="#b98a1a" stroke-width="1"/><text x="16" y="19.4" text-anchor="middle" font-size="8.4" font-weight="900" fill="#7a5a10" font-family="system-ui,sans-serif">1000</text></svg>`;

/**
 * Fruta de la protección. Para cambiarla por borojó basta con cambiar aquí el dibujo
 * (un fruto café y redondo) y el nombre en ITEMS.fruit.
 */
const FRUIT_ICON = `<svg class="ico" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 7C24 7 27 14 26 20C25 26 20 29.5 16 29.5C12 29.5 7 26 6 20C5 14 8 7 16 7Z" fill="#e8552a"/><path d="M16 7C21 7 24 10 25 14C20 12.5 12 12.5 7 14C8 10 11 7 16 7Z" fill="#f7a531"/><path d="M10.5 6.5Q16 1.5 21.5 6.5Q16 10 10.5 6.5Z" fill="#3b2a1a"/><ellipse cx="11.5" cy="18" rx="2.2" ry="3.6" fill="rgba(255,255,255,.38)"/></svg>`;

export const ITEMS: Record<ItemType, ItemDef> = {
  turbo: { name: 'Batería', icon: '🔋', charges: 1, description: 'Un empujón de velocidad. Funciona igual dentro y fuera de la carretera.' },
  turbo3: { name: 'Batería x3', icon: '🔋', charges: 3, description: 'Tres empujones para usar cuando quieras.' },
  oil: { name: 'Aceite', icon: '🛢️', charges: 1, description: 'Deja una mancha detrás: quien la pise, pierde el control.' },
  tire: {
    name: 'Llanta',
    icon: '🛞',
    charges: 1,
    description: 'Sale derecho y golpea al primero que toque. No rebota: si se sale de la pista, se pierde.',
  },
  tire3: { name: 'Llanta x3', icon: '🛞', charges: 3, description: 'Tres llantas para lanzar o para usar de escudo.' },
  homing: { name: 'Llanta roja', icon: '🎯', charges: 1, description: 'Persigue al kart que va justo delante de ti.' },
  leader: {
    name: 'Llanta dorada',
    icon: '👑',
    charges: 1,
    description:
      'Recorre la pista golpeando a todos en su camino. Al llegar al primero lo rodea, le cae encima y suelta una onda expansiva que también golpea a los que estén cerca.',
  },
  bolt: {
    name: 'Rayo',
    icon: '⚡',
    charges: 1,
    description: 'Le cae un rayo a todos los demás: pierden los poderes que tengan guardados y 3 monedas, y andan más lento por unos segundos.',
  },
  fruit: {
    name: 'Chontaduro',
    icon: FRUIT_ICON,
    charges: 1,
    description:
      'Te vuelve invencible unos segundos: ningún poder te afecta, ni el rayo; el pasto y las flechas rojas no te frenan, y si chocas con otro vehículo tú sigues derecho y el otro sale golpeado. Mientras dura, tu vehículo destella de todos los colores dentro de una burbuja de energía.',
  },
  coin: { name: 'Monedas', icon: COIN_ICON, charges: 1, description: 'Te da 2 monedas. Entre más monedas tengas, más rápido vas.' },
};

/** Poderes que se pueden sostener detrás del kart como escudo y lanzar hacia atrás. */
export const HOLDABLE: readonly ItemType[] = ['tire', 'tire3', 'homing'];

// ------------------------------------------------------------ monedas

/** Máximo de monedas que puede llevar un jugador. */
export const MAX_COINS = 10;
/** Cuánto sube la velocidad máxima por cada moneda (0.012 = 1,2 %; con 10 monedas, 12 %). */
export const COIN_SPEED = 0.012;
/** Monedas que se pierden al recibir un golpe (llanta, aceite, onda expansiva, valla de obra) o cuando te cae el rayo. */
export const COINS_LOST_ON_HIT = 3;
/** Monedas que da el poder “Monedas” y las que da cada moneda de la pista. */
export const COINS_FROM_ITEM = 2;
export const COINS_FROM_TRACK = 1;

// ------------------------------------------------------------ rayo y protección

/** Segundos que dura la protección del chontaduro. */
export const PROTECT_SECONDS = 7;
/** Segundos que dura el efecto del rayo, y a qué fracción queda la velocidad máxima. */
export const ZAP_SECONDS = 4;
export const ZAP_SPEED = 0.6;

/** Trucos que se muestran en la pantalla “Ver poderes”. */
export const ITEM_TIPS: { title: string; text: string }[] = [
  { title: 'Dos poderes', text: 'Guardas hasta 2. Se usa primero el del círculo grande.' },
  { title: 'Caja doble', text: 'Casi todas las cajas dan 1 poder. La azul da 2, pero es una rareza: hay una sola por pista, pegada al borde.' },
  { title: 'Flechas', text: 'Las flechas verdes de la carretera te dan un impulso. Las rojas apuntan al revés y te frenan: esquívalas.' },
  { title: 'Monedas', text: `Recoge las de la pista (máximo ${MAX_COINS}). Cada una te hace un poco más rápido; si te golpean o te cae el rayo, pierdes ${COINS_LOST_ON_HIT}.` },
  { title: 'Escudo', text: 'Mantén presionado el botón del poder con una llanta: la llevas detrás y te protege de otra llanta. Al soltar, la lanzas.' },
  { title: 'Hacia atrás', text: 'Con flecha abajo (o Freno en celular) al lanzar, la llanta sale hacia atrás.' },
  { title: 'Mirar atrás', text: 'Mantén la tecla C (o el botón Atrás en celular) para ver quién viene detrás.' },
  { title: 'Avisos', text: 'Si te persigue una llanta roja o te va a caer la dorada, verás una alerta en pantalla.' },
];

export const ITEM_LIST = Object.keys(ITEMS) as ItemType[];

/** Cuántos poderes puede guardar un jugador al mismo tiempo. */
export const MAX_SLOTS = 2;

/**
 * Reparto de poderes según la posición. Cada número es el peso (probabilidad relativa)
 * de que salga ese poder; si un poder no aparece en una fila, ahí nunca sale.
 *
 * - first:  va primero. Solo poderes sencillos y defensivos.
 * - front:  grupo de adelante.
 * - middle: mitad del grupo.
 * - back:   grupo de atrás.
 * - last:   va último (con 4 o más corredores). Los mejores poderes para remontar.
 */
export type Tier = 'first' | 'front' | 'middle' | 'back' | 'last';

export const ITEM_WEIGHTS: Record<Tier, Partial<Record<ItemType, number>>> = {
  first: { coin: 30, oil: 30, tire: 22, turbo: 18 },
  front: { tire: 22, oil: 18, turbo: 18, homing: 16, coin: 12, tire3: 10, fruit: 4 },
  middle: { homing: 20, tire3: 17, turbo: 13, turbo3: 12, tire: 9, fruit: 8, oil: 7, leader: 6, coin: 6, bolt: 2 },
  back: { turbo3: 22, homing: 17, tire3: 16, leader: 12, fruit: 12, turbo: 9, bolt: 7, tire: 5 },
  last: { turbo3: 28, leader: 18, homing: 14, fruit: 14, tire3: 12, bolt: 10, turbo: 4 },
};

/** @param rank posición empezando en 0 (0 = primero) */
export function tierFor(rank: number, total: number): Tier {
  if (total <= 1) return 'middle';
  if (rank <= 0) return 'first';
  if (rank >= total - 1) return total >= 4 ? 'last' : 'back';
  const f = rank / (total - 1);
  if (f <= 0.34) return 'front';
  if (f <= 0.67) return 'middle';
  return 'back';
}

/**
 * Elige un poder para la posición dada.
 * @param exclude poderes que no pueden salir (por ejemplo, el que ya tiene guardado)
 */
export function rollItem(rank: number, total: number, exclude: readonly ItemType[] = [], rnd: () => number = Math.random): ItemType {
  const table = ITEM_WEIGHTS[tierFor(rank, total)];
  const options = ITEM_LIST.filter((k) => (table[k] ?? 0) > 0 && !exclude.includes(k));
  if (options.length === 0) return 'turbo';
  const sum = options.reduce((acc, k) => acc + (table[k] ?? 0), 0);
  let r = rnd() * sum;
  for (const k of options) {
    r -= table[k] ?? 0;
    if (r <= 0) return k;
  }
  return options[options.length - 1];
}
