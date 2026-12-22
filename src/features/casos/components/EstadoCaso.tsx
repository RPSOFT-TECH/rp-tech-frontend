import { Badge } from '@/components/ui';
import type { EstadoCaso, EstadoDelCaso } from '@/lib/datos/actions';
import { etiquetaPrioridad, nivelPrioridad } from '@/lib/prioridad';

// RPT-S6-T07: situación de la visita (casos.estado). Nadie la elige: cambia
// con cada acción. Las tres de espera salen del motivo.
const ETIQUETA: Record<EstadoCaso, string> = {
  por_programar: 'Sin técnico',
  programado: 'Programado',
  en_atencion: 'Atendiendo',
  en_espera: 'En espera',
  atendido: 'Terminado',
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

const ESPERA_POR_MOTIVO: Record<string, string> = {
  'Pieza o repuesto': 'Espera de repuesto',
  'Aprobación de cotización': 'Cotizado',
  'Respuesta del cliente': 'Espera de respuesta',
};

export function etiquetaEstado(estado: string, motivoEspera?: string | null): string {
  if (estado === 'en_espera' && motivoEspera && ESPERA_POR_MOTIVO[motivoEspera]) return ESPERA_POR_MOTIVO[motivoEspera];
  return estado in ETIQUETA ? ETIQUETA[estado as EstadoCaso] : estado;
}

export function EstadoBadge({ estado, motivoEspera }: { estado: string; motivoEspera?: string | null }) {
  const clave = estado as EstadoCaso;
  return (
    <Badge className={`h-6 gap-1.5 border-0 px-2.5 text-xs font-semibold whitespace-nowrap ${TONO[clave] || TONO.programado}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {etiquetaEstado(estado, motivoEspera)}
    </Badge>
  );
}

// RPT-S7-T01: estado del caso (casos.estado_caso), el que elige la coordinadora.
export const ESTADOS_DEL_CASO: EstadoDelCaso[] = ['por_programar', 'en_curso', 'en_espera', 'cerrado'];

const ETIQUETA_DEL_CASO: Record<EstadoDelCaso, string> = {
  por_programar: 'Abierto por programar',
  en_curso: 'Abierto en curso',
  en_espera: 'Abierto en espera',
  cerrado: 'Cerrado',
};

const TONO_DEL_CASO: Record<EstadoDelCaso, string> = {
  por_programar: TONO.por_programar,
  en_curso: TONO.en_atencion,
  en_espera: TONO.en_espera,
  cerrado: TONO.cerrado,
};

interface CasoConEstado {
  estado: EstadoCaso;
  estado_caso: EstadoDelCaso;
}

/** Nombre del estado del caso; anulado va aparte de los cuatro estados. */
export function etiquetaDelCaso(estado: EstadoDelCaso | 'anulado'): string {
  return estado === 'anulado' ? ETIQUETA.anulado : ETIQUETA_DEL_CASO[estado] ?? estado;
}

export function estadoVisible(caso: CasoConEstado): EstadoDelCaso | 'anulado' {
  return caso.estado === 'anulado' ? 'anulado' : caso.estado_caso;
}

export function tonoDelCaso(caso: CasoConEstado): string {
  return caso.estado === 'anulado' ? TONO.anulado : TONO_DEL_CASO[caso.estado_caso];
}

export function EstadoDelCasoBadge({ caso }: { caso: CasoConEstado }) {
  return (
    <Badge className={`h-6 gap-1.5 border-0 px-2.5 text-xs font-semibold whitespace-nowrap ${tonoDelCaso(caso)}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {etiquetaDelCaso(estadoVisible(caso))}
    </Badge>
  );
}

/** Situación de la visita para la columna Técnico; vacía si ya la dice el estado del caso. */
export function situacionTecnico(caso: CasoConEstado & { tecnico_nombre?: string | null }): string | null {
  if (caso.estado === 'en_espera' || caso.estado === 'cerrado' || caso.estado === 'anulado') return null;
  // Con una visita anterior ya cerrada, "Sin técnico" junto a su nombre confunde.
  if (caso.estado === 'por_programar' && caso.tecnico_nombre) return 'Falta programar otra visita';
  return ETIQUETA[caso.estado];
}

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
