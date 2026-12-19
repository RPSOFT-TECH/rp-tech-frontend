'use client';

// Etiquetas y piezas comunes del módulo SINOT. Ningún estado se indica
// solo con color: cada etiqueta lleva su texto.

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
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

export function Etiqueta({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap', className ?? 'bg-muted text-foreground')}
    >
      {children}
    </span>
  );
}

export function EtiquetaTramo({ tramo }: { tramo: TramoSinot }) {
  return <Etiqueta className={TRAMO[tramo].clase}>{TRAMO[tramo].texto}</Etiqueta>;
}

/** 2026-12-07 → 07/12 (o 07/12/2026 con año). */
export function fechaCorta(iso: string | null | undefined, conAnio = false): string {
  if (!iso) return '—';
  const [a, m, d] = iso.slice(0, 10).split('-');
  return conAnio ? `${d}/${m}/${a}` : `${d}/${m}`;
}

export function fechaHora(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function Seccion({ titulo, extra, children, className }: { titulo: string; extra?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('overflow-hidden rounded-xl border border-border bg-card shadow-sm', className)}>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <h2 className="text-sm font-bold text-foreground">{titulo}</h2>
        {extra}
      </div>
      {children}
    </section>
  );
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="px-3 py-4 text-center text-xs text-muted-foreground">{children}</p>;
}

export function AvisoError({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return (
    <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
      {texto}
    </p>
  );
}
