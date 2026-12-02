'use client';

// Piezas para las listas de Administración que se guardan solas:
// - useGuardadoFila: guarda un cambio de una fila y dice cómo va.
// - IndicadorGuardado: "Guardando…" / "Guardado" junto a la fila.
// - Buscador: filtra la lista mientras se escribe.

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Check, Loader2, Search } from 'lucide-react';
import { claseCampo } from './clases';

export type EstadoGuardado = 'quieto' | 'guardando' | 'guardado';
type Accion = () => Promise<{ ok: boolean; error?: string }>;

/** Tiempo que se muestra "Guardado" antes de ocultarse. */
const MOSTRAR_GUARDADO_MS = 1500;

export function useGuardadoFila() {
  const [estado, setEstado] = useState<EstadoGuardado>('quieto');
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (temporizador.current) clearTimeout(temporizador.current);
    },
    [],
  );

  /** Ejecuta el guardado. Devuelve false si falló (ya mostró el error). */
  const guardar = useCallback(async (accion: Accion) => {
    if (temporizador.current) clearTimeout(temporizador.current);
    setEstado('guardando');
    const resultado = await accion();
    if (!resultado.ok) {
      toast.error(resultado.error ?? 'No se pudo guardar.');
      setEstado('quieto');
      return false;
    }
    setEstado('guardado');
    temporizador.current = setTimeout(() => setEstado('quieto'), MOSTRAR_GUARDADO_MS);
    return true;
  }, []);

  return { estado, guardar };
}

export function IndicadorGuardado({ estado }: { estado: EstadoGuardado }) {
  return (
    <span aria-live="polite" className="inline-flex w-24 shrink-0 items-center gap-1 text-xs">
      {estado === 'guardando' && (
        <>
          <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
          <span className="text-muted-foreground">Guardando…</span>
        </>
      )}
      {estado === 'guardado' && (
        <>
          <Check className="size-3.5 text-estado-ok-fg" />
          <span className="text-estado-ok-fg">Guardado</span>
        </>
      )}
    </span>
  );
}

export function Buscador({ valor, onCambio, placeholder }: { valor: string; onCambio: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <input type="search" aria-label={placeholder} placeholder={placeholder} value={valor} onChange={(e) => onCambio(e.target.value)} className={`${claseCampo} pl-9`} />
    </div>
  );
}

/** Texto sin tildes ni mayúsculas, para buscar. */
export const plano = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Al presionar Enter en un campo, se sale del campo (y se guarda). */
export const salirConEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
  if (e.key === 'Enter') e.currentTarget.blur();
};
