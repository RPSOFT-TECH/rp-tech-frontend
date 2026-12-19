'use client';

// Etiquetas y piezas comunes del módulo SINOT. Ningún estado se indica
// solo con color: cada etiqueta lleva su texto.
// Las piezas de panel (Seccion, Etiqueta, fechas…) viven en @/components/panel.

export { AvisoError, Etiqueta, Seccion, Vacio, fechaCorta, fechaHora } from '@/components/panel';

import { Etiqueta } from '@/components/panel';
import type { EstadoMemorandum, EstadoMensaje, EstadoTardanza, TipoMensaje, TramoSinot, EstadoMeta } from '@/lib/datos/sinot';

export const TRAMO: Record<TramoSinot, { texto: string; clase: string }> = {
  a_tiempo: {
    texto: 'A tiempo',
    clase: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
  leve: {
    texto: 'Leve',
    clase: 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  },
  grave: {
    texto: 'Grave',
    clase: 'bg-orange-100 text-orange-900 dark:bg-orange-950/50 dark:text-orange-300',
  },
  muy_grave: {
    texto: 'Muy grave',
    clase: 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300',
  },
  fuera_de_hora: {
    texto: 'Fuera de hora',
    clase: 'bg-purple-100 text-purple-900 dark:bg-purple-950/50 dark:text-purple-300',
  },
};

export const ESTADO_TARDANZA: Record<EstadoTardanza, string> = {
  vigente: 'Vigente',
  por_decidir: 'Por decidir',
  autorizada: 'Autorizada',
  no_autorizada: 'No autorizada',
  anulada: 'Anulada',
};

export const ACCION: Record<string, string> = {
  aviso: 'Aviso',
  advertencia: 'Advertencia',
  memorandum: 'Memorándum',
  por_decidir: 'Por decidir',
  inasistencia: 'Inasistencia',
  ninguna: '—',
};

export const TIPO_MENSAJE: Record<TipoMensaje, string> = {
  aviso: 'Aviso',
  advertencia: 'Advertencia',
  memorandum: 'Memorándum',
  correccion: 'Corrección',
};

export const ESTADO_MENSAJE: Record<EstadoMensaje, string> = {
  por_aprobar: 'Por aprobar',
  por_enviar: 'Por enviar',
  enviando: 'Enviando',
  enviado: 'Enviado',
  fallido: 'Falló',
  incierto: 'Por verificar',
  anulado: 'Anulado',
};

/** Lo que Meta informa por el webhook después del envío. */
export const ESTADO_META: Record<EstadoMeta, string> = {
  aceptado: 'Aceptado por Meta',
  enviado: 'Enviado por Meta',
  entregado: 'Entregado',
  leido: 'Leído',
  fallido: 'No entregado',
};

export const ESTADO_MEMORANDUM: Record<EstadoMemorandum, string> = {
  por_validar: 'Por validar',
  por_imprimir: 'Por imprimir',
  impreso: 'Impreso',
  entregado: 'Entregado',
  firme: 'Firme',
  sin_efecto: 'Sin efecto',
  anulado: 'Anulado',
};

export function EtiquetaTramo({ tramo }: { tramo: TramoSinot }) {
  return <Etiqueta className={TRAMO[tramo].clase}>{TRAMO[tramo].texto}</Etiqueta>;
}
