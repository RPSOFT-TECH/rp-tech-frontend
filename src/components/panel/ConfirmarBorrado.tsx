'use client';

// Confirmación antes de borrar, con el nombre de lo que se borra. Si el
// borrado falla, el mensaje queda dentro de la ventana; si hay una salida
// (por ejemplo, desactivar lo que ya está en uso), el botón pasa a ofrecerla.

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
  alternativa,
}: {
  /** "el anuncio", "la meta"… */
  objeto: string;
  nombre: string;
  consecuencia?: string;
  onBorrar: () => Promise<Resultado<true>>;
  onCerrar: () => void;
  onBorrado: () => void;
  /** Se ofrece cuando el borrado falla, en lugar de volver a intentar. */
  alternativa?: { etiqueta: string; accion: () => Promise<Resultado<true>>; onHecho: () => void };
}) {
  const [error, setError] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);
  const ofrecerAlternativa = !!error && !!alternativa;
  return (
    <ConfirmModal
      open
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
      variant={ofrecerAlternativa ? 'warning' : 'destructive'}
      confirmLabel={ofrecerAlternativa ? alternativa.etiqueta : 'Borrar'}
      loading={borrando}
      onClose={onCerrar}
      onConfirm={async () => {
        setBorrando(true);
        const r = ofrecerAlternativa ? await alternativa.accion() : await onBorrar();
        setBorrando(false);
        if (r.ok) (ofrecerAlternativa ? alternativa.onHecho : onBorrado)();
        else setError(r.error);
      }}
    />
  );
}
