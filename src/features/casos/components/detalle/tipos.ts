import type { CasoDetalle } from '@/lib/datos/actions';

export type EjecutarAccion = (fn: () => Promise<{ ok: boolean; error?: string }>) => void;

/** Para los formularios que también se abren desde la lista de casos. */
export interface FormEstadoProps {
  caso: Pick<CasoDetalle, 'id' | 'estado'>;
  onEjecutar: EjecutarAccion;
  onCerrar: () => void;
}

export interface FormAccionProps {
  caso: CasoDetalle;
  onEjecutar: EjecutarAccion;
  onCerrar: () => void;
}
