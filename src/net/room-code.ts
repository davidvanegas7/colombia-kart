/**
 * Código de sala: lo que se le dicta a un amigo para que entre sin QR ni enlace.
 * Por dentro, la sala se llama `ck-` más el código en minúsculas.
 */

const PREFIX = 'ck-';
/** Sin l, o, 0 ni 1, que se confunden al leerlos o al dictarlos. */
const CHARS = 'abcdefghijkmnpqrstuvwxyz23456789';
export const ROOM_CODE_LENGTH = 6;

/** Nombre nuevo para una sala. Es corto para que el QR sea pequeño y el código se pueda dictar. */
export function randomRoomId(): string {
  let id = PREFIX;
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) id += CHARS[Math.floor(Math.random() * CHARS.length)];
  return id;
}

/** El código tal como se le muestra a la gente: sin el prefijo y en mayúsculas. */
export function roomCode(roomId: string): string {
  return (roomId.startsWith(PREFIX) ? roomId.slice(PREFIX.length) : roomId).toUpperCase();
}

/**
 * Limpia lo que alguien escribió o pegó: vale el código solo, el nombre completo de la sala
 * o el enlace de invitación entero. Devuelve los caracteres válidos en mayúsculas, que pueden
 * ser menos de los que hacen falta si todavía está escribiendo.
 */
export function cleanRoomCode(text: string): string {
  let t = text.trim().toLowerCase();
  const fromLink = /[?&]sala=([^&#\s]+)/.exec(t);
  if (fromLink) t = fromLink[1];
  else if (t.includes('/')) return '';
  if (t.startsWith(PREFIX)) t = t.slice(PREFIX.length);
  let out = '';
  for (const ch of t) {
    // Un 1 o una ele solo pueden ser una I mal leída: esos dos nunca salen en un código.
    const c = ch === '1' || ch === 'l' ? 'i' : ch;
    if (CHARS.includes(c)) out += c;
    if (out.length === ROOM_CODE_LENGTH) break;
  }
  return out.toUpperCase();
}

/** Nombre interno de la sala para un código completo, o `null` si le faltan caracteres. */
export function roomIdFromCode(text: string): string | null {
  const code = cleanRoomCode(text);
  return code.length === ROOM_CODE_LENGTH ? PREFIX + code.toLowerCase() : null;
}
