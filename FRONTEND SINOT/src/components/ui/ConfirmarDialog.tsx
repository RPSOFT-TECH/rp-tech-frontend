import { Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';

interface ConfirmarDialogProps {
  abierto: boolean;
  titulo: string;
  descripcion: string;
  textoConfirmar?: string;
  variante?: 'peligro' | 'primario';
  procesando?: boolean;
  detalle?: ReactNode;
  onConfirmar: () => void;
  onCancelar: () => void;
}

export function ConfirmarDialog({
  abierto,
  titulo,
  descripcion,
  textoConfirmar = 'Confirmar',
  variante = 'primario',
  procesando = false,
  detalle,
  onConfirmar,
  onCancelar,
}: ConfirmarDialogProps) {
  if (!abierto) return null;

  const btnCls =
    variante === 'peligro'
      ? 'bg-rose-600 hover:bg-rose-700 text-white'
      : 'bg-blue-700 hover:bg-blue-800 text-white';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirmar-titulo"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
        <h2 id="confirmar-titulo" className="text-base font-bold text-slate-900">
          {titulo}
        </h2>
        <p className="mt-2 text-sm text-slate-600">{descripcion}</p>
        {detalle && <div className="mt-3">{detalle}</div>}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={procesando}
            onClick={onCancelar}
            className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={procesando}
            onClick={onConfirmar}
            className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50 ${btnCls}`}
          >
            {procesando && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            <span>{textoConfirmar}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

