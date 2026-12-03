/**
 * Punto único para medir. Hoy solo escribe en la consola; conecta aquí
 * Plausible, Umami o Google Analytics, por ejemplo:
 *
 *   (window as any).plausible?.(event, { props });
 */
export type AnalyticsEvent =
  | 'room_created'
  | 'room_joined'
  | 'invite_shared'
  | 'race_started'
  | 'race_finished'
  | 'promo_click'
  | 'powers_viewed';

export function track(event: AnalyticsEvent, props: Record<string, string | number> = {}): void {
  console.debug('[analytics]', event, props);
}
