'use client';

// RPT-S4-T02: catálogo de modelos de equipo. El Gerente completa la marca, el
// cabezal y el N° de cabezales de cada modelo; al registrar una máquina de un
// cliente con ese modelo, el cabezal se completa solo.

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Save } from 'lucide-react';
import { Button } from '@/components/ui';
import {
  CANTIDADES_CABEZAL,
  guardarModeloEquipo,
  lineasMaquina,
  listarModelosEquipo,
  modelosCabezal,
  type ModeloEquipo,
  type Opcion,
} from '@/lib/datos/catalogos-s4';
import { claseCampo } from '../comun/clases';

const NUEVO: Omit<ModeloEquipo, 'id' | 'activo'> = {
  linea_id: '',
  marca: '',
  modelo: '',
  modelo_cabezal_id: null,
  cabezal_cantidad: null,
};

export function ModelosEquipoAdmin() {
  const [modelos, setModelos] = useState<ModeloEquipo[]>([]);
  const [lineas, setLineas] = useState<Opcion[]>([]);
  const [cabezales, setCabezales] = useState<Opcion[]>([]);
  const [nuevo, setNuevo] = useState(NUEVO);
  const [marca, setMarca] = useState(0);

  useEffect(() => {
    let vigente = true;
    Promise.all([listarModelosEquipo(), lineasMaquina(), modelosCabezal()]).then(([m, l, c]) => {
      if (!vigente) return;
      setModelos(m);
      setLineas(l);
      setCabezales(c);
    });
    return () => {
      vigente = false;
    };
  }, [marca]);

  const cambiar = (id: string, cambios: Partial<ModeloEquipo>) =>
    setModelos((lista) => lista.map((m) => (m.id === id ? { ...m, ...cambios } : m)));

  const guardar = async (m: Omit<ModeloEquipo, 'id' | 'activo'> & { id?: string; activo?: boolean }) => {
    const r = await guardarModeloEquipo(m);
    if (!r.ok) {
      toast.error(r.error ?? 'No se pudo guardar.');
      return;
    }
    toast.success('Modelo guardado');
    if (!m.id) setNuevo(NUEVO);
    setMarca((v) => v + 1);
  };

  const selectorCabezal = (valor: string | null, onCambio: (v: string | null) => void, etiqueta: string) => (
    <select aria-label={etiqueta} className={claseCampo} value={valor ?? ''} onChange={(e) => onCambio(e.target.value || null)}>
      <option value="">Cabezal…</option>
      {cabezales.map((c) => (
        <option key={c.id} value={c.id}>{c.nombre}</option>
      ))}
    </select>
  );

  const selectorCantidad = (valor: number | null, onCambio: (v: number | null) => void, etiqueta: string) => (
    <select aria-label={etiqueta} className={claseCampo} value={valor ?? ''} onChange={(e) => onCambio(e.target.value ? Number(e.target.value) : null)}>
      <option value="">N°</option>
      {CANTIDADES_CABEZAL.map((n) => (
        <option key={n} value={n}>{n}</option>
      ))}
    </select>
  );

  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div>
        <h3 className="text-base font-semibold text-foreground">Modelos de equipo</h3>
        <p className="text-sm text-muted-foreground">
          Marca, cabezal y N° de cabezales de cada modelo. Al registrar una máquina de este modelo, el cabezal se completa solo.
        </p>
      </div>

      <div className="space-y-2">
        {modelos.map((m) => (
          <div key={m.id} className="grid grid-cols-2 gap-2 border-b border-border pb-2 sm:grid-cols-[1.4fr_1fr_1.2fr_5rem_auto] sm:items-center">
            <p className="col-span-2 text-sm font-semibold text-foreground sm:col-span-1">
              {m.modelo}
              <span className="block text-xs font-normal text-muted-foreground">{lineas.find((l) => l.id === m.linea_id)?.nombre}</span>
            </p>
            <input aria-label={`Marca de ${m.modelo}`} placeholder="Marca" className={claseCampo} value={m.marca ?? ''} onChange={(e) => cambiar(m.id, { marca: e.target.value })} />
            {selectorCabezal(m.modelo_cabezal_id, (v) => cambiar(m.id, { modelo_cabezal_id: v }), `Cabezal de ${m.modelo}`)}
            {selectorCantidad(m.cabezal_cantidad, (v) => cambiar(m.id, { cabezal_cantidad: v }), `N° de cabezales de ${m.modelo}`)}
            <Button type="button" variant="outline" onClick={() => void guardar(m)} className="min-h-11 gap-1.5">
              <Save className="size-4" />
              Guardar
            </Button>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-[1fr_1fr_1fr_1.2fr_5rem_auto] sm:items-center">
        <select aria-label="Línea del modelo nuevo" className={claseCampo} value={nuevo.linea_id} onChange={(e) => setNuevo({ ...nuevo, linea_id: e.target.value })}>
          <option value="">Línea…</option>
          {lineas.map((l) => (
            <option key={l.id} value={l.id}>{l.nombre}</option>
          ))}
        </select>
        <input aria-label="Marca del modelo nuevo" placeholder="Marca" className={claseCampo} value={nuevo.marca ?? ''} onChange={(e) => setNuevo({ ...nuevo, marca: e.target.value })} />
        <input aria-label="Modelo nuevo" placeholder="Modelo" className={claseCampo} value={nuevo.modelo} onChange={(e) => setNuevo({ ...nuevo, modelo: e.target.value })} />
        {selectorCabezal(nuevo.modelo_cabezal_id, (v) => setNuevo({ ...nuevo, modelo_cabezal_id: v }), 'Cabezal del modelo nuevo')}
        {selectorCantidad(nuevo.cabezal_cantidad, (v) => setNuevo({ ...nuevo, cabezal_cantidad: v }), 'N° de cabezales del modelo nuevo')}
        <Button type="button" onClick={() => void guardar(nuevo)} disabled={!nuevo.linea_id || !nuevo.modelo.trim()} className="min-h-11 gap-1.5">
          <Plus className="size-4" />
          Agregar
        </Button>
      </div>
    </section>
  );
}
