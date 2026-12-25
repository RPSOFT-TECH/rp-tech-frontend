'use client';

import { CustomSelect } from '@/components/ui/custom-select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CONDICIONES_PAGO, type CondicionPago } from '@/lib/datos/actions';

/**
 * RPT-S7-T03: bloque de pago del caso. Solo aparece cuando el modo de
 * servicio es "Facturado" (el que lleva la bandera requiere_pago).
 *
 * Aquí la coordinadora define la condición del pago y, si quiere, el monto
 * estimado. Los pagos registrados y el estado (Pendiente, Parcial o Pagado)
 * son del T02: por ahora solo se guarda lo que se escribe aquí.
 */
export interface DatosPago {
  condicion: CondicionPago | '';
  montoEstimado: string;
}

export const PAGO_VACIO: DatosPago = {
  condicion: '',
  montoEstimado: '',
};

interface BloquePagoProps {
  valor: DatosPago;
  onChange: (valor: DatosPago) => void;
}

export function BloquePago({ valor, onChange }: BloquePagoProps) {
  return (
    <>
      <hr className="border-border md:col-span-12" />

      <div className="space-y-1.5 md:col-span-4 lg:col-span-4">
        <Label htmlFor="pago_condicion">Condición del pago</Label>
        <CustomSelect
          id="pago_condicion"
          value={valor.condicion}
          onChange={(v) => onChange({ ...valor, condicion: v as CondicionPago | '' })}
          placeholder="Selecciona la condición..."
          options={CONDICIONES_PAGO.map((item) => ({ value: item.value, label: item.label }))}
        />
      </div>

      <div className="space-y-1.5 md:col-span-4 lg:col-span-4">
        <Label htmlFor="pago_monto">Monto estimado</Label>
        <Input
          id="pago_monto"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          placeholder="Opcional"
          value={valor.montoEstimado}
          onChange={(e) => onChange({ ...valor, montoEstimado: e.target.value })}
        />
      </div>

      <div className="md:col-span-4 lg:col-span-4 md:pt-6">
        <p className="text-xs text-muted-foreground">
          El monto estimado lo corriges cuando conozcas el cobro final.
        </p>
      </div>
    </>
  );
}
