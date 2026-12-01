// A dónde vuelve el detalle de un reporte del histórico: a la lista con sus
// filtros o a la ficha del cliente desde la que se entró. La pantalla de
// origen lo anota antes de abrir el detalle.

const CLAVE = 'rptech_volver_historico';

export interface Volver {
  url: string;
  etiqueta: string;
}

const POR_DEFECTO: Volver = { url: '/historico', etiqueta: 'Histórico' };

export function recordarVolver(url: string, etiqueta: string): void {
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify({ url, etiqueta }));
  } catch {
    /* sin almacenamiento: se vuelve a la lista */
  }
}

export function leerVolver(): Volver {
  try {
    const v = JSON.parse(sessionStorage.getItem(CLAVE) ?? 'null') as Volver | null;
    // Solo rutas de la propia app.
    if (v && typeof v.url === 'string' && v.url.startsWith('/') && !v.url.startsWith('//')) return v;
  } catch {
    /* valor dañado: se usa el de por defecto */
  }
  return POR_DEFECTO;
}
