/**
 * Aquí van tus proyectos. Aparecen en:
 * - las vallas a los lados de la pista (una por cada curva cerrada, en este orden),
 * - el arco de salida ("presentado por" el primero de la lista),
 * - la pantalla de resultados y el pie de la sala de espera.
 *
 * Cada valla se pinta con los colores y el logo de su marca:
 * - `logo` es una imagen dentro de `public/` (PNG con fondo transparente). Si la imagen ya trae
 *   el nombre escrito, pon `logoHasName: true`; si es solo el símbolo, el nombre se escribe al lado.
 * - Sin `logo`, se escribe el nombre con `font` (y con `symbol` se dibuja un símbolo antes).
 * - `tagline` y `url` son opcionales: sin frase, el logo ocupa toda la valla; sin dirección,
 *   el proyecto se muestra en la sala y en los resultados sin enlace.
 */
export interface Promo {
  id: string;
  /** Nombre, como se escribe en los textos del juego. */
  title: string;
  /** Frase corta debajo del nombre. Vacía = solo el nombre. */
  tagline: string;
  /** Dirección del proyecto. Vacía = sin enlace. */
  url: string;
  /** Fondo de la valla. Con `color2` es un degradado de izquierda a derecha. */
  color: string;
  color2?: string;
  /** Color del nombre y de la frase en la valla. */
  textColor: string;
  /** Color de la marca para los detalles: el símbolo dibujado y la franja de las tarjetas del menú. */
  accent?: string;
  /** Imagen del logo, dentro de `public/`. */
  logo?: string;
  /** La imagen del logo ya trae el nombre escrito. */
  logoHasName?: boolean;
  /** Cómo se escribe el nombre en la valla, si es distinto de `title` (por ejemplo, en minúsculas). */
  wordmark?: string;
  /** Tipo de letra y grosor del nombre en la valla. */
  font?: string;
  fontWeight?: number;
  /** Símbolo que se dibuja antes del nombre cuando no hay imagen. */
  symbol?: 'sparkles';
}

export const PROMOS: Promo[] = [
  {
    // Logo blanco sobre el degradado morado del símbolo de la marca.
    id: 'pluralang',
    title: 'PluraLang',
    tagline: '',
    url: 'https://pluralang.com',
    color: '#6B60C6',
    color2: '#9820E8',
    textColor: '#ffffff',
    accent: '#8A38DE',
    logo: 'promos/pluralang-blanco.png',
    logoHasName: true,
  },
  {
    // Azul oscuro de la marca, con el cohete-lápiz y el nombre en blanco.
    id: 'maximo-puntaje',
    title: 'Máximo Puntaje',
    tagline: '',
    url: '',
    color: '#061A44',
    textColor: '#ffffff',
    accent: '#1D4ED8',
    logo: 'promos/maximo-puntaje.png',
    font: "'Plus Jakarta Sans', Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    fontWeight: 900,
  },
  {
    // PENDIENTE: no tengo el logo ni los colores de Superguide; por ahora va solo el nombre.
    id: 'superguide',
    title: 'Superguide',
    tagline: '',
    url: '',
    color: '#111827',
    textColor: '#ffffff',
    accent: '#111827',
  },
  {
    // Como en su sistema de diseño: fondo arena, nombre en serifa y el destello en terracota.
    id: 'youcali',
    title: 'YouCali',
    wordmark: 'youcali',
    tagline: '',
    url: '',
    color: '#FBF7F0',
    textColor: '#221C15',
    accent: '#B5441F',
    font: "Fraunces, 'Iowan Old Style', 'New York', Georgia, serif",
    fontWeight: 500,
    symbol: 'sparkles',
  },
];

/** Crédito discreto en la portada y en los resultados. */
export const CREDIT = {
  text: 'Hecho por Tu Nombre',
  url: 'https://example.com',
};

/** Añade parámetros UTM para medir de dónde vienen las visitas. */
export function promoUrl(url: string, placement: string, promoId = 'credit'): string {
  try {
    const u = new URL(url);
    u.searchParams.set('utm_source', 'colombiakart');
    u.searchParams.set('utm_medium', 'game');
    u.searchParams.set('utm_campaign', placement);
    u.searchParams.set('utm_content', promoId);
    return u.toString();
  } catch {
    return url;
  }
}
