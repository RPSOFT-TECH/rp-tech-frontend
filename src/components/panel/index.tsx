'use client';

// Piezas de panel compartidas por los módulos de oficina (Asistencia,
// Pantalla TV): sección con título, etiqueta, aviso de error, vacío y
// formatos de fecha en hora de Lima. Ningún estado se indica solo con color.

import type { CSSProperties, ReactNode } from 'react';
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
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
        <h2 className="text-[15px] leading-tight font-bold text-foreground">{titulo}</h2>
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

// ---------------------------------------------------------------------------
// Kit de oficina (estructura de SIMON, marca de RP-TECH)
// ---------------------------------------------------------------------------

export type Tono = 'neutro' | 'primario' | 'exito' | 'alerta' | 'peligro' | 'info';

const TONO_CHIP: Record<Tono, string> = {
  neutro: 'border-border bg-muted text-foreground',
  primario: 'border-primary/25 bg-primary/10 text-primary',
  exito: 'border-emerald-600/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  alerta: 'border-amber-600/30 bg-amber-500/15 text-amber-800 dark:text-amber-300',
  peligro: 'border-destructive/30 bg-destructive/10 text-destructive',
  info: 'border-sky-600/25 bg-sky-500/10 text-sky-700 dark:text-sky-400',
};

/** Estado con texto y color; el texto siempre dice lo mismo que el color. */
export function Chip({ tono = 'neutro', icono, children, className }: { tono?: Tono; icono?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap', TONO_CHIP[tono], className)}>
      {icono}
      {children}
    </span>
  );
}

const TONO_VALOR: Record<Tono, string> = {
  neutro: 'text-foreground',
  primario: 'text-primary',
  exito: 'text-emerald-700 dark:text-emerald-400',
  alerta: 'text-amber-700 dark:text-amber-300',
  peligro: 'text-destructive',
  info: 'text-sky-700 dark:text-sky-400',
};

export interface DatoFranja {
  etiqueta: string;
  valor: ReactNode;
  detalle?: ReactNode;
  icono: ReactNode;
  tono?: Tono;
  /** Color del ícono; sin valor toma el del tono, o gris. */
  tonoIcono?: Tono;
  /** Números y tiempos en letra monoespaciada, como en SIMON. */
  mono?: boolean;
}

/**
 * Resumen de estado arriba de una sección, como el "Estado de transmisión" de
 * SIMON: sin tarjeta, con un rótulo arriba y columnas separadas por líneas.
 */
export function FranjaEstado({ datos, titulo, className }: { datos: DatoFranja[]; titulo?: ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-3 py-1', className)}>
      {titulo && (
        <h2 className="flex items-center gap-2 border-b border-border pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase [&_svg]:size-3.5 [&_svg]:text-primary">
          {titulo}
        </h2>
      )}
      <dl
        style={{ '--columnas': datos.length } as CSSProperties}
        className={cn(
          'grid grid-cols-2 gap-4 lg:gap-0 lg:divide-x lg:divide-border lg:[grid-template-columns:repeat(var(--columnas),minmax(0,1fr))]',
          '[&>*:last-child:nth-child(odd)]:col-span-2 lg:[&>*:last-child:nth-child(odd)]:col-span-1',
        )}
      >
        {datos.map((d) => (
          <div key={d.etiqueta} className="flex min-w-0 items-center gap-3 lg:px-5 lg:first:pl-0 lg:last:pr-0">
            <span
              aria-hidden="true"
              className={cn(
                'grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-muted/50 [&_svg]:size-4',
                d.tonoIcono || d.tono ? TONO_VALOR[(d.tonoIcono ?? d.tono) as Tono] : 'text-muted-foreground',
              )}
            >
              {d.icono}
            </span>
            <div className="min-w-0">
              <dt className="text-[11px] font-medium text-muted-foreground uppercase">{d.etiqueta}</dt>
              <dd className={cn('truncate text-base leading-tight font-semibold sm:text-lg', d.mono && 'font-mono', TONO_VALOR[d.tono ?? 'neutro'])}>
                {d.valor}
              </dd>
              {d.detalle && <dd className={cn('truncate text-xs text-muted-foreground', d.mono && 'font-mono')}>{d.detalle}</dd>}
            </div>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Bloque de trabajo como los de SIMON: borde fino, sin sombra marcada, título con ícono. */
export function Panel({
  titulo,
  descripcion,
  icono,
  acciones,
  children,
  className,
  sinRelleno,
}: {
  titulo: string;
  descripcion?: ReactNode;
  icono?: ReactNode;
  acciones?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Sin padding interno (tablas y listas que llegan al borde). */
  sinRelleno?: boolean;
}) {
  return (
    <section className={cn('overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_2px_0_rgb(15_23_42/0.03)]', className)}>
      <header className={cn('flex flex-wrap items-center justify-between gap-3 px-5 pt-4', sinRelleno ? 'border-b border-border pb-3' : 'pb-1')}>
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base leading-tight font-semibold text-foreground sm:text-lg">
            {icono && (
              <span aria-hidden="true" className="text-primary [&_svg]:size-4">
                {icono}
              </span>
            )}
            {titulo}
          </h2>
          {descripcion && <p className="mt-0.5 text-xs text-muted-foreground">{descripcion}</p>}
        </div>
        {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
      </header>
      <div className={sinRelleno ? undefined : 'px-5 pt-3 pb-5'}>{children}</div>
    </section>
  );
}

/** Vacío que enseña: qué va aquí y cómo empezar. */
export function EstadoVacio({ icono, titulo, descripcion, accion }: { icono: ReactNode; titulo: string; descripcion?: ReactNode; accion?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
      <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground [&_svg]:size-5">
        {icono}
      </span>
      <p className="text-sm font-semibold text-foreground">{titulo}</p>
      {descripcion && <p className="max-w-sm text-xs text-muted-foreground">{descripcion}</p>}
      {accion && <div className="mt-1">{accion}</div>}
    </div>
  );
}

/** Filas de carga con la forma del contenido, en vez de un “Cargando…”. */
export function Esqueleto({ filas = 3, className }: { filas?: number; className?: string }) {
  return (
    <div className={cn('space-y-2 p-4', className)} aria-busy="true" aria-label="Cargando">
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="h-9 animate-pulse rounded-md bg-muted motion-reduce:animate-none" style={{ opacity: 1 - i * 0.18 }} />
      ))}
    </div>
  );
}

/** Botón de solo ícono con nombre accesible y tooltip nativo. */
export function BotonIcono({
  etiqueta,
  onClick,
  children,
  peligro,
  disabled,
}: {
  etiqueta: string;
  onClick: () => void;
  children: ReactNode;
  peligro?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'inline-flex size-11 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors duration-150 sm:size-8 [&_svg]:size-4',
        'hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
        peligro && 'hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive',
      )}
    >
      {children}
    </button>
  );
}
