/**
 * Punto único para medir. Usa Google Analytics 4 si la compilación trae el identificador de medición
 * en VITE_GA_ID (se ve así: G-XXXXXXXXXX). Sin identificador no se carga ni se envía nada.
 *
 * Con solo cargarlo, Analytics ya cuenta las visitas y de qué país y dispositivo llegan.
 * Además se le mandan los momentos del juego (`track`): salas creadas, carreras, clics en los proyectos.
 *
 * - No se usa para publicidad: esas funciones quedan negadas.
 * - No se manda el código de la sala: la dirección se reporta sin lo que va después del "?".
 */
export type AnalyticsEvent =
  | 'room_created'
  | 'room_joined'
  | 'invite_shared'
  | 'race_started'
  | 'race_finished'
  | 'promo_click'
  | 'powers_viewed';

const GA_ID = import.meta.env.VITE_GA_ID;

type Gtag = (...args: unknown[]) => void;
let gtag: Gtag | null = null;

if (GA_ID && typeof window !== 'undefined') {
  const w = window as unknown as { dataLayer?: unknown[] };
  const layer = (w.dataLayer ??= []);
  // Analytics espera recibir el objeto `arguments` tal cual, no una lista.
  gtag = function () {
    // eslint-disable-next-line prefer-rest-params
    layer.push(arguments);
  } as Gtag;
  gtag('js', new Date());
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'granted',
  });
  gtag('config', GA_ID, {
    page_location: location.origin + location.pathname,
    // Si llegó por el enlace de invitación de una sala (sin decir cuál).
    invited: new URLSearchParams(location.search).has('sala') ? 'si' : 'no',
  });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(script);
}

export function track(event: AnalyticsEvent, props: Record<string, string | number> = {}): void {
  if (gtag) gtag('event', event, props);
  else if (import.meta.env.DEV) console.debug('[analytics]', event, props);
}
