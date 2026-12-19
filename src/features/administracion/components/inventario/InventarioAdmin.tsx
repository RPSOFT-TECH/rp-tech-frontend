'use client';

// Inventario de repuestos: stock y precio de cada repuesto del catálogo.
// Gerente y Coordinador registran ingresos (compras) y ajustes (conteo
// físico) y cambian el precio. Las salidas las registra el sistema al
// cerrar cada reporte (Venta y Garantía). El stock puede quedar negativo
// si se usó más de lo que había: se ve en rojo para corregirlo.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownToLine, Boxes, CircleAlert, History, PackageCheck, Scale, Tag } from 'lucide-react';
import { Button, Input, Modal } from '@/components/ui';
import { AvisoError, BotonIcono, Chip, Esqueleto, EstadoVacio, FranjaEstado, Panel, fechaHora } from '@/components/panel';
import { cn } from '@/lib/utils';
import {
  cambiar_precio,
  inventario,
  movimientos_repuesto,
  mover_stock,
  type ItemInventario,
  type MovimientoStock,
  type TipoMovimiento,
} from '@/lib/datos/actions';

const soles = (n: number) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(n);
const normal = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const NOMBRE_MOVIMIENTO: Record<TipoMovimiento, string> = {
  ingreso: 'Ingreso',
  ajuste: 'Ajuste',
  salida_reporte: 'Salida por reporte',
};

type Accion = { tipo: 'ingreso' | 'ajuste' | 'precio' | 'historial'; item: ItemInventario };

function StockChip({ stock }: { stock: number }) {
  if (stock < 0) return <Chip tono="peligro">Negativo: {stock}</Chip>;
  if (stock === 0) return <Chip tono="alerta">Sin stock</Chip>;
  return <span className="font-semibold tabular-nums">{stock}</span>;
}

export function InventarioAdmin() {
  const [items, setItems] = useState<ItemInventario[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [soloAtencion, setSoloAtencion] = useState(false);
  const [accion, setAccion] = useState<Accion | null>(null);

  const cargar = useCallback(async () => {
    const r = await inventario();
    if (r.ok) {
      setItems(r.datos);
      setError(null);
    } else setError(r.error);
  }, []);

  useEffect(() => {
    let vigente = true;
    inventario().then((r) => {
      if (!vigente) return;
      if (r.ok) setItems(r.datos);
      else setError(r.error);
    });
    return () => {
      vigente = false;
    };
  }, []);

  const visibles = useMemo(() => {
    const b = normal(busqueda.trim());
    return (items ?? []).filter((i) => (!b || normal(i.descripcion).includes(b) || normal(i.codigo ?? '').includes(b)) && (!soloAtencion || i.stock <= 0));
  }, [items, busqueda, soloAtencion]);

  if (!items) return error ? <AvisoError texto={error} /> : <Esqueleto filas={6} />;

  const activos = items.filter((i) => i.activo);
  const unidades = activos.reduce((t, i) => t + Math.max(0, i.stock), 0);
  const atencion = activos.filter((i) => i.stock <= 0).length;
  const valor = activos.reduce((t, i) => t + (i.precio_venta && i.stock > 0 ? i.precio_venta * i.stock : 0), 0);

  return (
    <div className="space-y-4">
      <FranjaEstado
        titulo={
          <>
            <Boxes />
            <span>Inventario de repuestos</span>
          </>
        }
        datos={[
          {
            etiqueta: 'Repuestos activos',
            valor: activos.length,
            detalle: `${items.length - activos.length} inactivos`,
            icono: <Boxes />,
            tonoIcono: 'primario',
          },
          { etiqueta: 'Unidades en stock', valor: unidades, detalle: 'Suma de los activos', icono: <PackageCheck /> },
          {
            etiqueta: 'Sin stock o negativos',
            valor: atencion,
            detalle: atencion ? 'Revisa y registra un ingreso o ajuste' : 'Todo con stock',
            icono: <CircleAlert />,
            tono: atencion ? 'alerta' : 'exito',
          },
          { etiqueta: 'Valor estimado', valor: soles(valor), detalle: 'Stock × precio de venta', icono: <Tag /> },
        ]}
      />
      <AvisoError texto={error} />
      <Panel
        titulo="Repuestos"
        icono={<Boxes />}
        descripcion="Las salidas se registran solas al cerrar cada reporte (Venta y Garantía). Aquí cargas los ingresos, corriges con un ajuste y pones el precio."
        sinRelleno
        acciones={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              aria-label="Buscar repuesto"
              placeholder="Buscar por código o nombre"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="min-h-11 w-56 sm:min-h-9"
            />
            <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-9">
              <input type="checkbox" checked={soloAtencion} onChange={(e) => setSoloAtencion(e.target.checked)} className="size-4 accent-primary" />
              Solo sin stock
            </label>
          </div>
        }
      >
        {visibles.length === 0 ? (
          <EstadoVacio
            icono={<Boxes />}
            titulo={items.length === 0 ? 'El catálogo no tiene repuestos' : 'Ningún repuesto coincide'}
            descripcion={items.length === 0 ? 'El Gerente los agrega en Catálogos → Repuestos.' : 'Prueba con otro código o nombre.'}
          />
        ) : (
          <div role="table" aria-label="Inventario de repuestos">
            <div
              role="row"
              className="hidden grid-cols-[7rem_minmax(0,1fr)_8rem_8rem_13rem] gap-3 border-b border-border bg-muted/40 px-4 py-2.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase md:grid"
            >
              <span role="columnheader">Código</span>
              <span role="columnheader">Repuesto</span>
              <span role="columnheader">Stock</span>
              <span role="columnheader">Precio</span>
              <span role="columnheader" className="sr-only">
                Acciones
              </span>
            </div>
            {visibles.map((i) => (
              <div
                key={i.id}
                role="row"
                className={cn(
                  'grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-b border-border px-4 py-3 text-sm last:border-b-0 md:grid-cols-[7rem_minmax(0,1fr)_8rem_8rem_13rem] md:items-center',
                  !i.activo && 'opacity-60',
                )}
              >
                <span role="cell" className="font-mono text-xs text-muted-foreground md:order-none">
                  {i.codigo ?? '—'}
                </span>
                <span role="cell" className="col-span-2 min-w-0 md:col-span-1">
                  <span className="font-medium">{i.descripcion}</span>
                  {!i.activo && <span className="ml-2 text-xs text-muted-foreground">(inactivo)</span>}
                </span>
                <span role="cell" className="text-muted-foreground md:text-foreground">
                  <span className="mr-1 text-xs md:hidden">Stock:</span>
                  <StockChip stock={i.stock} />
                </span>
                <span role="cell" className="tabular-nums">
                  <span className="mr-1 text-xs text-muted-foreground md:hidden">Precio:</span>
                  {i.precio_venta === null ? <span className="text-muted-foreground">—</span> : soles(i.precio_venta)}
                </span>
                <span role="cell" className="col-span-2 flex flex-wrap gap-1.5 md:col-span-1 md:justify-end">
                  <Button
                    type="button"
                    size="sm"
                    className="min-h-11 gap-1 sm:min-h-8"
                    onClick={() => setAccion({ tipo: 'ingreso', item: i })}
                    aria-label={`Registrar ingreso de ${i.descripcion}`}
                  >
                    <ArrowDownToLine className="size-3.5" /> Ingreso
                  </Button>
                  <BotonIcono etiqueta={`Ajustar stock de ${i.descripcion}`} onClick={() => setAccion({ tipo: 'ajuste', item: i })}>
                    <Scale />
                  </BotonIcono>
                  <BotonIcono etiqueta={`Cambiar precio de ${i.descripcion}`} onClick={() => setAccion({ tipo: 'precio', item: i })}>
                    <Tag />
                  </BotonIcono>
                  <BotonIcono etiqueta={`Ver movimientos de ${i.descripcion}`} onClick={() => setAccion({ tipo: 'historial', item: i })}>
                    <History />
                  </BotonIcono>
                </span>
              </div>
            ))}
          </div>
        )}
      </Panel>
      {accion && accion.tipo !== 'historial' && (
        <ModalMovimiento
          accion={accion}
          onCerrar={() => setAccion(null)}
          onGuardado={() => {
            setAccion(null);
            void cargar();
          }}
        />
      )}
      {accion?.tipo === 'historial' && <ModalHistorial item={accion.item} onCerrar={() => setAccion(null)} />}
    </div>
  );
}

function ModalMovimiento({ accion, onCerrar, onGuardado }: { accion: Accion; onCerrar: () => void; onGuardado: () => void }) {
  const { tipo, item } = accion;
  const [cantidad, setCantidad] = useState(
    tipo === 'precio' ? (item.precio_venta?.toString() ?? '') : tipo === 'ajuste' ? String(Math.max(0, item.stock)) : '',
  );
  const [nota, setNota] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const titulo = tipo === 'ingreso' ? 'Registrar ingreso' : tipo === 'ajuste' ? 'Ajustar stock' : 'Precio de venta';
  const etiqueta = tipo === 'ingreso' ? 'Unidades que entran' : tipo === 'ajuste' ? 'Stock contado' : 'Precio por unidad (S/)';
  const n = Number(cantidad.replace(',', '.'));
  const vista =
    tipo === 'ingreso' && n > 0
      ? `Quedará en ${item.stock + n}.`
      : tipo === 'ajuste' && cantidad !== '' && n >= 0
        ? `Diferencia: ${n - item.stock >= 0 ? '+' : ''}${n - item.stock}.`
        : null;

  const guardar = async () => {
    if (tipo === 'historial') return;
    if (tipo === 'precio') {
      if (cantidad.trim() !== '' && (!Number.isFinite(n) || n < 0)) return setError('Escribe un precio válido o déjalo vacío.');
      setGuardando(true);
      const r = await cambiar_precio(item.id, cantidad.trim() === '' ? null : n);
      setGuardando(false);
      return r.ok ? onGuardado() : setError(r.error);
    }
    if (!Number.isFinite(n) || (tipo === 'ingreso' ? n <= 0 : n < 0)) {
      return setError(tipo === 'ingreso' ? 'La cantidad debe ser mayor que cero.' : 'El stock contado no puede ser negativo.');
    }
    setGuardando(true);
    const r = await mover_stock(item.id, tipo, n, nota);
    setGuardando(false);
    return r.ok ? onGuardado() : setError(r.error);
  };

  return (
    <Modal
      abierto
      onCerrar={onCerrar}
      titulo={titulo}
      descripcion={`${item.descripcion}${item.codigo ? ` · ${item.codigo}` : ''} · Stock actual: ${item.stock}`}
      tamano="sm"
    >
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void guardar();
        }}
      >
        <div className="space-y-1">
          <label htmlFor="inv_cantidad" className="text-xs font-medium text-muted-foreground">
            {etiqueta}
          </label>
          <Input
            id="inv_cantidad"
            inputMode="decimal"
            autoFocus
            value={cantidad}
            placeholder={tipo === 'precio' ? 'Sin precio' : undefined}
            onChange={(e) => {
              setError(null);
              setCantidad(e.target.value);
            }}
            className="min-h-11 sm:min-h-9"
          />
          {vista && <p className="text-xs text-muted-foreground">{vista}</p>}
        </div>
        {tipo !== 'precio' && (
          <div className="space-y-1">
            <label htmlFor="inv_nota" className="text-xs font-medium text-muted-foreground">
              Nota (opcional)
            </label>
            <Input
              id="inv_nota"
              maxLength={300}
              value={nota}
              placeholder={tipo === 'ingreso' ? 'Ej.: factura o proveedor' : 'Ej.: conteo de fin de mes'}
              onChange={(e) => setNota(e.target.value)}
              className="min-h-11 sm:min-h-9"
            />
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" onClick={onCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button type="submit" className="min-h-11 sm:min-h-9" disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ModalHistorial({ item, onCerrar }: { item: ItemInventario; onCerrar: () => void }) {
  const [lista, setLista] = useState<MovimientoStock[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    movimientos_repuesto(item.id).then((r) => {
      if (!vigente) return;
      if (r.ok) setLista(r.datos);
      else setError(r.error);
    });
    return () => {
      vigente = false;
    };
  }, [item.id]);

  return (
    <Modal abierto onCerrar={onCerrar} titulo="Movimientos" descripcion={`${item.descripcion} · Stock actual: ${item.stock}`} tamano="lg">
      {!lista ? (
        error ? (
          <AvisoError texto={error} />
        ) : (
          <Esqueleto filas={4} />
        )
      ) : lista.length === 0 ? (
        <EstadoVacio icono={<History />} titulo="Sin movimientos" descripcion="Empieza registrando un ingreso." />
      ) : (
        <ul className="max-h-[60vh] divide-y divide-border overflow-y-auto">
          {lista.map((m) => (
            <li key={m.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="font-medium">
                  {NOMBRE_MOVIMIENTO[m.tipo]}
                  {m.reporte_numero ? <span className="ml-1 font-normal text-muted-foreground">· reporte {m.reporte_numero}</span> : null}
                </p>
                <p className="text-xs text-muted-foreground">
                  {fechaHora(m.creado_en)}
                  {m.autor ? ` · ${m.autor}` : ''}
                  {m.nota && m.tipo !== 'salida_reporte' ? ` · ${m.nota}` : ''}
                </p>
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <p className={cn('font-semibold', m.cantidad >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive')}>
                  {m.cantidad >= 0 ? '+' : ''}
                  {m.cantidad}
                </p>
                <p className="text-xs text-muted-foreground">queda {m.stock_resultante}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
