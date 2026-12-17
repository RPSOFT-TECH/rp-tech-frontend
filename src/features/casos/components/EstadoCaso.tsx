import { Badge } from '@/components/ui';
import type { EstadoCaso } from '@/lib/datos/actions';
import { etiquetaPrioridad, nivelPrioridad } from '@/lib/prioridad';

const ETIQUETA: Record<EstadoCaso, string> = {
  por_programar: 'Por programar',
  programado: 'Programado',
  en_atencion: 'En atención',
  en_espera: 'En espera',
  atendido: 'Atendido',
  cerrado: 'Cerrado',
  anulado: 'Anulado',
};

const TONO: Record<EstadoCaso, string> = {
  por_programar: 'bg-estado-por text-estado-por-fg',
  programado: 'bg-estado-prog text-estado-prog-fg',
  en_atencion: 'bg-estado-aten text-estado-aten-fg',
  en_espera: 'bg-estado-esp text-estado-esp-fg',
  atendido: 'bg-estado-ok text-estado-ok-fg',
  cerrado: 'bg-estado-ok text-estado-ok-fg',
  anulado: 'bg-estado-anu text-estado-anu-fg',
};

export function etiquetaEstado(estado: string): string {
  return estado in ETIQUETA ? ETIQUETA[estado as EstadoCaso] : estado;
}

export function EstadoBadge({ estado }: { estado: string }) {
  const clave = estado as EstadoCaso;
  return (
    <Badge className={`h-6 gap-1.5 border-0 px-2.5 text-xs font-semibold whitespace-nowrap ${TONO[clave] || TONO.programado}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {etiquetaEstado(estado)}
    </Badge>
  );
}

export const ESTADOS_FILTRO: EstadoCaso[] = [
  'por_programar',
  'programado',
  'en_atencion',
  'en_espera',
  'atendido',
  'cerrado',
  'anulado',
];

/**
 * Etiqueta de prioridad (RPT-S6-T04), siempre con la palabra, nunca solo el
 * color. Crítica y alta en rojo; media y programada en tono neutro.
 */
export function PrioridadBadge({ prioridad }: { prioridad?: string | null }) {
  const nivel = nivelPrioridad(prioridad);
  const fuerte = nivel === 'critica' || nivel === 'alta';
  return (
    <Badge
      className={
        fuerte
          ? 'h-6 gap-1 border-0 bg-destructive px-2.5 text-xs font-bold whitespace-nowrap text-white'
          : 'h-6 border border-border bg-muted px-2.5 text-xs font-semibold whitespace-nowrap text-foreground'
      }
    >
      {fuerte ? <span aria-hidden>!</span> : null}
      {etiquetaPrioridad(nivel)}
    </Badge>
  );
}
