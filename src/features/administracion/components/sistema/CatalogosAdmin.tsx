'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  cambiar_activo_catalogo,
  CODIGOS_CATALOGO,
  crear_valor_catalogo,
  listar_catalogo,
  mover_catalogo,
  renombrar_catalogo,
  type CodigoCatalogo,
  type ItemCatalogo,
} from '@/lib/datos/actions';
import { ChevronDown, ChevronUp, Plus } from 'lucide-react';
import { Button } from '@/components/ui';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { claseCampo } from '../comun/clases';
import { MenuLateral } from '../comun/MenuLateral';
import { Buscador, IndicadorGuardado, plano, salirConEnter, useGuardadoFila } from '../comun/guardado';
import { GlosarioAdmin } from './GlosarioAdmin';
import { ModelosEquipoAdmin } from './ModelosEquipoAdmin';

const NOMBRES: Record<CodigoCatalogo, string> = {
  tipos_servicio: 'Tipos de servicio',
  modos_servicio: 'Modos de servicio',
  modalidades: 'Atención (dónde se atiende)',
  canales: 'Canales',
  lineas_maquina: 'Líneas de máquina',
  modelos_cabezal: 'Modelos de cabezal',
  motivos_espera: 'Motivos de espera',
  ciudades: 'Ciudades',
  tintas: 'Tinta',
  repuestos: 'Repuestos',
};

// Secciones que no son una lista simple de valores: tienen su propio formulario.
const OTRAS = {
  modelos_equipo: 'Modelos de equipo',
  glosario: 'Glosario del dictado',
} as const;
type Otra = keyof typeof OTRAS;
type Seccion = CodigoCatalogo | Otra;
const CLAVES_OTRAS = Object.keys(OTRAS) as Otra[];

// Una sola lista a la izquierda: al elegir algo, a la derecha se ve solo eso.
export function CatalogosAdmin() {
  const [seccion, setSeccion] = useState<Seccion>('tipos_servicio');
  const [total, setTotal] = useState<number | null>(null);

  const elegir = (valor: Seccion) => {
    setTotal(null);
    setSeccion(valor);
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start">
      <MenuLateral
        titulo="Catálogos"
        valor={seccion}
        onCambio={elegir}
        opciones={[
          ...CODIGOS_CATALOGO.map((id) => ({ id: id as Seccion, label: NOMBRES[id], total: seccion === id ? total : null })),
          ...CLAVES_OTRAS.map((id, i) => ({ id: id as Seccion, label: OTRAS[id], separar: i === 0 })),
        ]}
      />
      {seccion === 'modelos_equipo' ? (
        <ModelosEquipoAdmin />
      ) : seccion === 'glosario' ? (
        <GlosarioAdmin />
      ) : (
        <CatalogoValores key={seccion} codigo={seccion} onTotal={setTotal} />
      )}
    </div>
  );
}

// Valores de un catálogo: orden, nombre y activo. Cada cambio se guarda solo.
function CatalogoValores({ codigo, onTotal }: { codigo: CodigoCatalogo; onTotal: (total: number) => void }) {
  const [items, setItems] = useState<ItemCatalogo[]>([]);
  const [marca, setMarca] = useState(0);
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    let vigente = true;
    listar_catalogo(codigo).then((datos) => {
      if (!vigente) return;
      setItems(datos);
      onTotal(datos.length);
    });
    return () => {
      vigente = false;
    };
  }, [codigo, marca, onTotal]);

  const recargar = () => setMarca((valor) => valor + 1);
  const mover = async (id: string, direccion: 'subir' | 'bajar') => {
    const resultado = await mover_catalogo(codigo, id, direccion);
    if (!resultado.ok) toast.error(resultado.error ?? 'No se pudo mover.');
    else recargar();
  };

  const texto = plano(busqueda.trim());
  const visibles = texto ? items.filter((item) => plano(`${item.nombre} ${item.codigo ?? ''}`).includes(texto)) : items;

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <header className="space-y-3 border-b border-border p-4">
        <div>
          <h3 className="text-base font-semibold">{NOMBRES[codigo]}</h3>
          <p className="text-sm text-muted-foreground">
            Se ofrecen en este orden en los formularios. Los cambios se guardan solos. Los inactivos no se ofrecen, pero se conservan en los casos antiguos.
          </p>
        </div>
        <AltaCatalogo codigo={codigo} onCreado={recargar} />
        {items.length > 8 && <Buscador valor={busqueda} onCambio={setBusqueda} placeholder={`Buscar en ${NOMBRES[codigo].toLowerCase()}`} />}
      </header>
      {visibles.length === 0 ? (
        <p className="p-6 text-center text-sm text-muted-foreground">{items.length === 0 ? 'Este catálogo aún no tiene valores.' : 'Nada coincide con la búsqueda.'}</p>
      ) : (
        <ul>
          {visibles.map((item, indice) => (
            <FilaCatalogo
              key={item.id}
              codigo={codigo}
              item={item}
              // Con búsqueda el orden visible no es el real: no se mueve.
              puedeSubir={!texto && indice > 0}
              puedeBajar={!texto && indice < visibles.length - 1}
              onMover={(direccion) => void mover(item.id, direccion)}
              onGuardado={recargar}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function FilaCatalogo({
  codigo,
  item,
  puedeSubir,
  puedeBajar,
  onMover,
  onGuardado,
}: {
  codigo: CodigoCatalogo;
  item: ItemCatalogo;
  puedeSubir: boolean;
  puedeBajar: boolean;
  onMover: (direccion: 'subir' | 'bajar') => void;
  onGuardado: () => void;
}) {
  const [nombre, setNombre] = useState(item.nombre);
  const [activo, setActivo] = useState(item.activo);
  const { estado, guardar } = useGuardadoFila();
  const esRepuesto = codigo === 'repuestos';

  const guardarNombre = async () => {
    const limpio = nombre.trim();
    if (limpio === item.nombre) return;
    if (!limpio) {
      setNombre(item.nombre);
      return;
    }
    if (await guardar(() => renombrar_catalogo(codigo, item.id, limpio))) onGuardado();
    else setNombre(item.nombre);
  };

  const cambiarActivo = async (valor: boolean) => {
    setActivo(valor);
    if (await guardar(() => cambiar_activo_catalogo(codigo, item.id, valor))) onGuardado();
    else setActivo(!valor);
  };

  return (
    <li className={cn('flex flex-wrap items-center gap-3 border-b border-border px-4 py-2 last:border-b-0', !activo && 'bg-muted/40')}>
      <div className="flex flex-col">
        <button
          type="button"
          aria-label="Subir"
          disabled={!puedeSubir}
          onClick={() => onMover('subir')}
          className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
        >
          <ChevronUp className="size-4" />
        </button>
        <button
          type="button"
          aria-label="Bajar"
          disabled={!puedeBajar}
          onClick={() => onMover('bajar')}
          className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
        >
          <ChevronDown className="size-4" />
        </button>
      </div>
      <div className="min-w-0 flex-1">
        <input
          aria-label={`Nombre de ${item.nombre}`}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          onBlur={() => void guardarNombre()}
          onKeyDown={salirConEnter}
          className="h-9 w-full rounded-md border border-transparent bg-transparent px-2 font-semibold outline-none hover:border-input focus-visible:border-primary focus-visible:bg-card"
        />
        {esRepuesto && (
          <p className="px-2 text-xs text-muted-foreground">
            <span className="font-mono">{item.codigo}</span> · {item.consumible ? 'Consumible' : 'No consumible'}
          </p>
        )}
      </div>
      <IndicadorGuardado estado={estado} />
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <Switch checked={activo} onCheckedChange={(v) => void cambiarActivo(v)} aria-label={`Activo: ${item.nombre}`} />
        <span className="w-14">{activo ? 'Activo' : 'Inactivo'}</span>
      </label>
    </li>
  );
}

function AltaCatalogo({ codigo, onCreado }: { codigo: CodigoCatalogo; onCreado: () => void }) {
  const [nombre, setNombre] = useState('');
  const [codigoRepuesto, setCodigoRepuesto] = useState('');
  const [consumible, setConsumible] = useState(false);
  const esRepuesto = codigo === 'repuestos';

  const guardar = async () => {
    const resultado = await crear_valor_catalogo(codigo, {
      nombre,
      codigo: esRepuesto ? codigoRepuesto : null,
      consumible,
    });
    if (!resultado.ok) {
      toast.error(resultado.error);
      return;
    }
    toast.success('Valor agregado');
    setNombre('');
    setCodigoRepuesto('');
    setConsumible(false);
    onCreado();
  };

  return (
    <form
      className="flex flex-col gap-2 sm:flex-row sm:items-center"
      onSubmit={(e) => {
        e.preventDefault();
        void guardar();
      }}
    >
      {esRepuesto && (
        <input
          aria-label="Código del repuesto"
          value={codigoRepuesto}
          onChange={(e) => setCodigoRepuesto(e.target.value)}
          placeholder="Código"
          className={cn(claseCampo, 'sm:w-36')}
        />
      )}
      <input aria-label="Nombre del valor" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nuevo valor" className={cn(claseCampo, 'sm:flex-1')} />
      {esRepuesto && (
        <label className="flex min-h-10 items-center gap-2 text-sm whitespace-nowrap">
          <input type="checkbox" checked={consumible} onChange={(e) => setConsumible(e.target.checked)} className="size-4 accent-primary" />
          Consumible
        </label>
      )}
      <Button type="submit" className="h-11 gap-1.5 px-4 md:h-10" disabled={!nombre.trim()}>
        <Plus className="size-4" />
        Agregar
      </Button>
    </form>
  );
}
