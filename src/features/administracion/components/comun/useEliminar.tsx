'use client';

// Pide confirmación antes de borrar y muestra el resultado.
// Uso: const { pedir, modal } = useEliminar(eliminar_sede, onCambio);
//      <FilaEditable onEliminar={() => pedir(sede.id, sede.nombre)} />  {modal}

import { useState, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import type { Resultado } from '@/lib/datos-simulados/types';
import { leerSesionEstable } from '@/lib/datos/actions';

// Borran el Gerente y el Superadministrador (la base lo vuelve a comprobar).
export function usePuedeBorrar(): boolean {
  const sesion = useSyncExternalStore(() => () => {}, leerSesionEstable, () => null);
  return (sesion?.rolesVigentes ?? []).some((r) => r === 'superadmin' || r === 'gerente');
}

export function useEliminar(accion: (id: string) => Promise<Resultado<unknown>>, onListo: () => void, exito: string) {
  const [pendiente, setPendiente] = useState<{ id: string; nombre: string } | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  const confirmar = async () => {
    if (!pendiente) return;
    setTrabajando(true);
    const resultado = await accion(pendiente.id);
    setTrabajando(false);
    setPendiente(null);
    if (!resultado.ok) {
      toast.error(resultado.error);
      return;
    }
    toast.success(exito);
    onListo();
  };

  const modal = (
    <ConfirmModal
      open={!!pendiente}
      onClose={() => setPendiente(null)}
      onConfirm={confirmar}
      loading={trabajando}
      title={`¿Eliminar «${pendiente?.nombre ?? ''}»?`}
      description="Se borra para siempre. Si se usa en algún caso no se podrá borrar: en ese caso desactívalo."
      confirmLabel="Eliminar"
    />
  );

  return { pedir: (id: string, nombre: string) => setPendiente({ id, nombre }), modal };
}
