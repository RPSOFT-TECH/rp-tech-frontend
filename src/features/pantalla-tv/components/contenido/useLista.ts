'use client';

// Carga una lista y expone recargar/ejecutar con el error a mostrar.
// Lo comparten los editores de contenido de la TV.

import { useCallback, useEffect, useState } from 'react';
import type { Resultado } from '@/lib/datos-simulados/types';

export function useLista<T>(leer: () => Promise<Resultado<T>>) {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const recargar = useCallback(async () => {
    const r = await leer();
    if (r.ok) setDatos(r.datos);
    else setError(r.error);
  }, [leer]);

  useEffect(() => {
    let vigente = true;
    leer().then((r) => {
      if (!vigente) return;
      if (r.ok) setDatos(r.datos);
      else setError(r.error);
    });
    return () => {
      vigente = false;
    };
  }, [leer]);

  /** Corre una escritura; si sale bien recarga y devuelve true. */
  const ejecutar = async (accion: () => Promise<Resultado<true>>): Promise<boolean> => {
    setOcupado(true);
    const r = await accion();
    setOcupado(false);
    if (!r.ok) {
      setError(r.error);
      return false;
    }
    setError(null);
    await recargar();
    return true;
  };

  return { datos, error, setError, ocupado, ejecutar, recargar };
}
