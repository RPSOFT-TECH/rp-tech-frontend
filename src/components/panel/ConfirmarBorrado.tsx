'use client';

// Confirmación antes de borrar, con el nombre de lo que se borra. Si el
// borrado falla, el mensaje queda dentro de la ventana.

import { useState } from 'react';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import type { Resultado } from '@/lib/datos-simulados/types';

export function ConfirmarBorrado({
  objeto,
  nombre,
  consecuencia,
  onBorrar,
  onCerrar,
  onBorrado,
}: {
  /** "el anuncio", "la meta"… */
  objeto: string;
  nombre: string;
  consecuencia?: string;
  onBorrar: () => Promise<Resultado<true>>;
  onCerrar: () => void;
  onBorrado: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);
  return (
    <ConfirmModal
      open
      variant="destructive"
      title={`¿Borrar ${objeto}?`}
      description={
        <>
          <span className="font-semibold text-foreground">{nombre}</span>
          {consecuencia && <span className="mt-1 block">{consecuencia}</span>}
          {error && (
            <span role="alert" className="mt-2 block text-destructive">
              {error}
            </span>
          )}
        </>
      }
      confirmLabel="Borrar"
      loading={borrando}
      onClose={onCerrar}
      onConfirm={async () => {
        setBorrando(true);
        const r = await onBorrar();
        setBorrando(false);
        if (r.ok) onBorrado();
        else setError(r.error);
      }}
    />
  );
}
