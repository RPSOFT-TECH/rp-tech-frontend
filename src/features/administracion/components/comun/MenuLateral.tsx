'use client';

// Lista de secciones a la izquierda (en el celular, un selector) para las
// pantallas de Administración con varias partes: se ve solo la elegida.

import { CustomSelect } from '@/components/ui';
import { cn } from '@/lib/utils';

export interface OpcionMenu<T extends string> {
  id: T;
  label: string;
  /** Dibuja una línea antes de esta opción (para separar grupos). */
  separar?: boolean;
  /** Número a la derecha cuando está elegida (por ejemplo, cuántos valores tiene). */
  total?: number | null;
}

export function MenuLateral<T extends string>({
  titulo,
  opciones,
  valor,
  onCambio,
}: {
  titulo: string;
  opciones: OpcionMenu<T>[];
  valor: T;
  onCambio: (id: T) => void;
}) {
  return (
    <nav aria-label={titulo} className="rounded-xl border border-border bg-card p-1.5 shadow-sm lg:sticky lg:top-0">
      <div className="lg:hidden">
        <CustomSelect
          id={`menu-${titulo}`}
          value={valor}
          onChange={(v) => onCambio(v as T)}
          options={opciones.map((o) => ({ value: o.id, label: o.label }))}
        />
      </div>
      <ul className="hidden flex-col gap-0.5 lg:flex">
        {opciones.map((o) => (
          <li key={o.id}>
            {o.separar && <div aria-hidden="true" className="mx-3 my-1.5 border-t border-border" />}
            <button
              type="button"
              onClick={() => onCambio(o.id)}
              aria-current={valor === o.id}
              className={cn(
                'flex h-9 w-full items-center justify-between rounded-md px-3 text-left text-sm',
                valor === o.id ? 'bg-accent font-semibold text-accent-foreground' : 'font-medium text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              {o.label}
              {valor === o.id && o.total != null && <span className="text-xs tabular-nums">{o.total}</span>}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
