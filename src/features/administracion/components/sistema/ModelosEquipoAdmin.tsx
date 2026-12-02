'use client';

// RPT-S4-T02: catálogo de modelos de equipo. El Gerente completa la marca, el
// cabezal y el N° de cabezales de cada modelo; al registrar una máquina de un
// cliente con ese modelo, el cabezal se completa solo.

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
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
import { Buscador, IndicadorGuardado, plano, salirConEnter, useGuardadoFila } from '../comun/guardado';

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
  const [busqueda, setBusqueda] = useState('');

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

  const agregar = async () => {
    const r = await guardarModeloEquipo(nuevo);
    if (!r.ok) {
      toast.error(r.error ?? 'No se pudo guardar.');
      return;
    }
    toast.success('Modelo agregado');
    setNuevo(NUEVO);
    setMarca((v) => v + 1);
  };

  const nombreLinea = (id: string) => lineas.find((l) => l.id === id)?.nombre ?? '';
  const texto = plano(busqueda.trim());
  const visibles = texto ? modelos.filter((m) => plano(`${m.modelo} ${m.marca ?? ''} ${nombreLinea(m.linea_id)}`).includes(texto)) : modelos;

  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div>
        <h3 className="text-base font-semibold text-foreground">Modelos de equipo</h3>
        <p className="text-sm text-muted-foreground">
          Marca, cabezal y N° de cabezales de cada modelo. Al registrar una máquina de este modelo, el cabezal se completa solo. Los cambios se guardan solos.
        </p>
      </div>

      {modelos.length > 8 && <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Buscar modelo, marca o línea" />}
      <div>
        {visibles.map((m) => (
          <FilaModelo key={m.id} modelo={m} linea={nombreLinea(m.linea_id)} cabezales={cabezales} />
        ))}
        {visibles.length === 0 && modelos.length > 0 && <p className="py-4 text-center text-sm text-muted-foreground">Nada coincide con la búsqueda.</p>}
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
        <SelectorCabezal cabezales={cabezales} valor={nuevo.modelo_cabezal_id} onCambio={(v) => setNuevo({ ...nuevo, modelo_cabezal_id: v })} etiqueta="Cabezal del modelo nuevo" />
        <SelectorCantidad valor={nuevo.cabezal_cantidad} onCambio={(v) => setNuevo({ ...nuevo, cabezal_cantidad: v })} etiqueta="N° de cabezales del modelo nuevo" />
        <Button type="button" onClick={() => void agregar()} disabled={!nuevo.linea_id || !nuevo.modelo.trim()} className="min-h-11 gap-1.5">
          <Plus className="size-4" />
          Agregar
        </Button>
      </div>
    </section>
  );
}

function SelectorCabezal({ cabezales, valor, onCambio, etiqueta }: { cabezales: Opcion[]; valor: string | null; onCambio: (v: string | null) => void; etiqueta: string }) {
  return (
    <select aria-label={etiqueta} className={claseCampo} value={valor ?? ''} onChange={(e) => onCambio(e.target.value || null)}>
      <option value="">Cabezal…</option>
      {cabezales.map((c) => (
        <option key={c.id} value={c.id}>{c.nombre}</option>
      ))}
    </select>
  );
}

function SelectorCantidad({ valor, onCambio, etiqueta }: { valor: number | null; onCambio: (v: number | null) => void; etiqueta: string }) {
  return (
    <select aria-label={etiqueta} className={claseCampo} value={valor ?? ''} onChange={(e) => onCambio(e.target.value ? Number(e.target.value) : null)}>
      <option value="">N°</option>
      {CANTIDADES_CABEZAL.map((n) => (
        <option key={n} value={n}>{n}</option>
      ))}
    </select>
  );
}

// Un modelo: la marca se guarda al salir del campo; cabezal y N° al elegirlos.
function FilaModelo({ modelo, linea, cabezales }: { modelo: ModeloEquipo; linea: string; cabezales: Opcion[] }) {
  const [actual, setActual] = useState(modelo);
  const [guardado, setGuardado] = useState(modelo);
  const { estado, guardar } = useGuardadoFila();

  const guardarCon = async (cambios: Partial<ModeloEquipo>) => {
    const siguiente = { ...actual, ...cambios, marca: (cambios.marca ?? actual.marca)?.trim() || null };
    setActual(siguiente);
    if (JSON.stringify(siguiente) === JSON.stringify(guardado)) return;
    if (await guardar(() => guardarModeloEquipo(siguiente))) setGuardado(siguiente);
    else setActual(guardado);
  };

  return (
    <div className="grid grid-cols-2 gap-2 border-b border-border py-2 sm:grid-cols-[1.4fr_1fr_1.2fr_5rem_6rem] sm:items-center">
      <p className="col-span-2 text-sm font-semibold text-foreground sm:col-span-1">
        {modelo.modelo}
        <span className="block text-xs font-normal text-muted-foreground">{linea}</span>
      </p>
      <input
        aria-label={`Marca de ${modelo.modelo}`}
        placeholder="Marca"
        className={claseCampo}
        value={actual.marca ?? ''}
        onChange={(e) => setActual({ ...actual, marca: e.target.value })}
        onBlur={() => void guardarCon({ marca: actual.marca })}
        onKeyDown={salirConEnter}
      />
      <SelectorCabezal cabezales={cabezales} valor={actual.modelo_cabezal_id} onCambio={(v) => void guardarCon({ modelo_cabezal_id: v })} etiqueta={`Cabezal de ${modelo.modelo}`} />
      <SelectorCantidad valor={actual.cabezal_cantidad} onCambio={(v) => void guardarCon({ cabezal_cantidad: v })} etiqueta={`N° de cabezales de ${modelo.modelo}`} />
      <IndicadorGuardado estado={estado} />
    </div>
  );
}
