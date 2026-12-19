// =========================================================
// Inventario de repuestos: stock y precio del catálogo y sus movimientos.
// El stock solo cambia con repuesto_movimiento (ingreso o ajuste) y al
// cerrar un reporte (salida de Venta y Garantía). Lo usan el Gerente, el
// Coordinador y el superadmin; la base vuelve a comprobarlo.
// Decisiones: docs/decisiones/2026-12-19-inventario-repuestos.md del backend.
// =========================================================
import type { Resultado } from '../datos-simulados/types';
import { supabase } from './cliente';
import { fallo, mensaje, ok } from './base';
import { empresa_actual } from './admin';

export interface ItemInventario {
  id: string;
  codigo: string | null;
  descripcion: string;
  consumible: boolean;
  activo: boolean;
  stock: number;
  precio_venta: number | null;
}

export type TipoMovimiento = 'ingreso' | 'ajuste' | 'salida_reporte';

export interface MovimientoStock {
  id: string;
  tipo: TipoMovimiento;
  cantidad: number;
  stock_resultante: number;
  nota: string | null;
  creado_en: string;
  autor: string | null;
  reporte_id: string | null;
  reporte_numero: string | null;
}

type Fila = Record<string, unknown>;
const numero = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export async function inventario(): Promise<Resultado<ItemInventario[]>> {
  const empresa = empresa_actual();
  if (!empresa) return ok([]);
  const { data, error } = await supabase()
    .from('repuestos')
    .select('id, codigo, descripcion, consumible, activo, stock, precio_venta')
    .eq('empresa_id', empresa)
    .order('descripcion');
  if (error) return fallo(mensaje(error));
  return ok(
    ((data ?? []) as Fila[]).map((r) => ({
      id: String(r.id),
      codigo: (r.codigo as string | null) ?? null,
      descripcion: String(r.descripcion),
      consumible: !!r.consumible,
      activo: !!r.activo,
      stock: Number(r.stock ?? 0),
      precio_venta: numero(r.precio_venta),
    })),
  );
}

export async function movimientos_repuesto(repuestoId: string): Promise<Resultado<MovimientoStock[]>> {
  const { data, error } = await supabase()
    .from('repuesto_movimientos')
    .select('id, tipo, cantidad, stock_resultante, nota, creado_en, reporte_id, autor:perfiles(nombre_completo), reporte:reportes(numero)')
    .eq('repuesto_id', repuestoId)
    .order('creado_en', { ascending: false })
    .limit(50);
  if (error) return fallo(mensaje(error));
  return ok(
    ((data ?? []) as Fila[]).map((m) => {
      const autor = m.autor as { nombre_completo?: string } | null;
      const reporte = m.reporte as { numero?: string | number } | null;
      return {
        id: String(m.id),
        tipo: m.tipo as TipoMovimiento,
        cantidad: Number(m.cantidad),
        stock_resultante: Number(m.stock_resultante),
        nota: (m.nota as string | null) ?? null,
        creado_en: String(m.creado_en),
        autor: autor?.nombre_completo ?? null,
        reporte_id: (m.reporte_id as string | null) ?? null,
        reporte_numero: reporte?.numero === undefined || reporte?.numero === null ? null : String(reporte.numero),
      };
    }),
  );
}

/** Ingreso: suma la cantidad. Ajuste: deja el stock en la cantidad contada. Devuelve el stock nuevo. */
export async function mover_stock(repuestoId: string, tipo: 'ingreso' | 'ajuste', cantidad: number, nota: string): Promise<Resultado<number>> {
  const { data, error } = await supabase().rpc('repuesto_movimiento', {
    p_repuesto: repuestoId,
    p_tipo: tipo,
    p_cantidad: cantidad,
    p_nota: nota.trim() || null,
  });
  if (error) return fallo(error.code === '42501' ? 'Solo el Gerente o el Coordinador mueven el stock.' : mensaje(error));
  return ok(Number(data));
}

export async function cambiar_precio(repuestoId: string, precio: number | null): Promise<Resultado<true>> {
  const { error } = await supabase().rpc('repuesto_precio', { p_repuesto: repuestoId, p_precio: precio });
  if (error) return fallo(error.code === '42501' ? 'Solo el Gerente o el Coordinador cambian el precio.' : mensaje(error));
  return ok(true);
}
