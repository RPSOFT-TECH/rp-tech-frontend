'use client';

// Piezas de panel compartidas por los módulos de oficina (Asistencia,
// Pantalla TV): sección con título, etiqueta, aviso de error, vacío y
// formatos de fecha en hora de Lima. Ningún estado se indica solo con color.

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Etiqueta({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap', className ?? 'bg-muted text-foreground')}
    >
      {children}
    </span>
  );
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
