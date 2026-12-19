'use client';

// Lista editable de repuestos del reporte en papel: código, descripción,
// cantidad y tipo. La descripción sugiere los repuestos del catálogo (el
// mismo que usa el técnico); si no está, se escribe a mano. El tipo puede
// quedar "Sin marcar" porque el papel no siempre lo marca.

import { useEffect, useId, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { CustomSelect, Input } from '@/components/ui';
import { obtener_catalogos } from '@/lib/datos/actions';

export interface FilaRepuesto {
  clave: string;
  codigo: string;
  descripcion: string;
  cantidad: string;
  tipo: '' | 'venta' | 'descarte' | 'garantia';
}

const TIPOS = [
  { value: '', label: 'Sin marcar' },
  { value: 'venta', label: 'Venta' },
  { value: 'descarte', label: 'Descarte' },
  { value: 'garantia', label: 'Garantía' },
];

let contador = 0;
export const filaNueva = (): FilaRepuesto => ({ clave: `n${++contador}`, codigo: '', descripcion: '', cantidad: '1', tipo: '' });

/** Fila tal como se compara y se envía a la base. */
export const normalizarFila = (f: FilaRepuesto) => ({
  codigo: f.codigo.trim() || null,
  descripcion: f.descripcion.trim(),
  cantidad: Number(f.cantidad.replace(',', '.')),
  tipo: f.tipo || null,
});

export function RepuestosEditables({ filas, onCambiar }: { filas: FilaRepuesto[]; onCambiar: (filas: FilaRepuesto[]) => void }) {
  const lista = useId();
  const [catalogo, setCatalogo] = useState<{ codigo: string; descripcion: string }[]>([]);

  useEffect(() => {
    let vigente = true;
    obtener_catalogos().then((c) => vigente && setCatalogo(c.repuestos.map((r) => ({ codigo: r.codigo ?? '', descripcion: r.descripcion }))));
    return () => {
      vigente = false;
    };
  }, []);

  const cambiar = (clave: string, cambio: Partial<FilaRepuesto>) => onCambiar(filas.map((f) => (f.clave === clave ? { ...f, ...cambio } : f)));

  // Si la descripción escrita es un repuesto del catálogo, completa su código.
  const elegirDescripcion = (clave: string, texto: string) => {
    const delCatalogo = catalogo.find((r) => r.descripcion.toLowerCase() === texto.trim().toLowerCase());
    const actual = filas.find((f) => f.clave === clave);
    cambiar(clave, { descripcion: texto, ...(delCatalogo && !actual?.codigo ? { codigo: delCatalogo.codigo } : {}) });
  };

  return (
    <div className="space-y-2 sm:col-span-2">
      <datalist id={lista}>
        {catalogo.map((r) => (
          <option key={`${r.codigo}-${r.descripcion}`} value={r.descripcion}>
            {r.codigo}
          </option>
        ))}
      </datalist>
      {filas.length === 0 ? <p className="text-sm text-muted-foreground">Sin repuestos.</p> : null}
      <ul className="space-y-2">
        {filas.map((f, i) => (
          <li
            key={f.clave}
            className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] gap-2 sm:grid-cols-[7rem_minmax(0,1fr)_auto] rounded-lg border border-border p-2"
          >
            <Input
              aria-label={`Código del repuesto ${i + 1}`}
              placeholder="Código"
              value={f.codigo}
              onChange={(e) => cambiar(f.clave, { codigo: e.target.value })}
              className="col-span-3 min-h-11 sm:col-span-1 sm:min-h-9"
            />
            <Input
              aria-label={`Descripción del repuesto ${i + 1}`}
              placeholder="Descripción (busca en el catálogo)"
              list={lista}
              value={f.descripcion}
              onChange={(e) => elegirDescripcion(f.clave, e.target.value)}
              className="col-span-3 min-h-11 sm:col-span-2 sm:min-h-9"
            />
            <Input
              aria-label={`Cantidad del repuesto ${i + 1}`}
              inputMode="decimal"
              value={f.cantidad}
              onChange={(e) => cambiar(f.clave, { cantidad: e.target.value })}
              className="min-h-11 sm:min-h-9"
            />
            <CustomSelect
              id={`hist_rep_tipo_${f.clave}`}
              value={f.tipo}
              onChange={(v) => cambiar(f.clave, { tipo: v as FilaRepuesto['tipo'] })}
              options={TIPOS}
              placeholder="Sin marcar"
            />
            <button
              type="button"
              aria-label={`Quitar el repuesto ${i + 1}`}
              title="Quitar"
              onClick={() => onCambiar(filas.filter((x) => x.clave !== f.clave))}
              className="inline-flex size-11 items-center justify-center rounded-lg border border-border text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive sm:size-9"
            >
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => onCambiar([...filas, filaNueva()])}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-dashed border-border px-3 text-sm font-medium text-primary hover:bg-muted sm:min-h-9"
      >
        <Plus className="size-4" /> Agregar repuesto
      </button>
    </div>
  );
}
