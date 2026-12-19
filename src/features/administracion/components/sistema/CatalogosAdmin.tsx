'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  borrar_valor_catalogo,
  cambiar_activo_catalogo,
  es_superadmin,
  tiene_rol,
  CODIGOS_CATALOGO,
  crear_valor_catalogo,
  listar_catalogo,
  mover_catalogo,
  renombrar_catalogo,
  type CodigoCatalogo,
  type ItemCatalogo,
} from '@/lib/datos/actions';
import { ChevronDown, ChevronUp, ListOrdered, Plus, Trash2 } from 'lucide-react';
import { BotonIcono, Chip, Esqueleto, EstadoVacio, Panel } from '@/components/panel';
import { ConfirmarBorrado } from '@/components/panel/ConfirmarBorrado';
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

// Valores de un catálogo: orden, nombre, activo y borrar. Los cambios de
// nombre y activo se guardan solos; borrar pide confirmación.
function CatalogoValores({ codigo, onTotal }: { codigo: CodigoCatalogo; onTotal: (total: number) => void }) {
  const [items, setItems] = useState<ItemCatalogo[] | null>(null);
  const [marca, setMarca] = useState(0);
  const [busqueda, setBusqueda] = useState('');
  const [borrando, setBorrando] = useState<ItemCatalogo | null>(null);
  const puedeBorrar = es_superadmin() || tiene_rol('gerente');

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

  const lista = items ?? [];
  const texto = plano(busqueda.trim());
  const visibles = texto ? lista.filter((item) => plano(`${item.nombre} ${item.codigo ?? ''}`).includes(texto)) : lista;
  const activos = lista.filter((item) => item.activo).length;

  return (
    <Panel
      titulo={NOMBRES[codigo]}
      icono={<ListOrdered />}
      descripcion="Se ofrecen en este orden en los formularios. Nombre y activo se guardan solos; los inactivos no se ofrecen, pero se conservan en lo antiguo."
      acciones={
        items && (
          <>
            <Chip>{lista.length} valores</Chip>
            <Chip tono="exito">{activos} activos</Chip>
          </>
        )
      }
      sinRelleno
    >
      <div className="space-y-3 border-b border-border bg-muted/30 px-4 py-3">
        <AltaCatalogo codigo={codigo} onCreado={recargar} />
        {lista.length > 8 && <Buscador valor={busqueda} onCambio={setBusqueda} placeholder={`Buscar en ${NOMBRES[codigo].toLowerCase()}`} />}
      </div>
      {!items ? (
        <Esqueleto filas={4} />
      ) : visibles.length === 0 ? (
        <EstadoVacio
          icono={<ListOrdered />}
          titulo={lista.length === 0 ? 'Este catálogo aún no tiene valores' : 'Nada coincide con la búsqueda'}
          descripcion={lista.length === 0 ? 'Agrega el primero arriba: se ofrecerá en los formularios en ese orden.' : 'Prueba con otra palabra.'}
        />
      ) : (
        <ol>
          {visibles.map((item, indice) => (
            <FilaCatalogo
              key={item.id}
              codigo={codigo}
              item={item}
              numero={lista.indexOf(item) + 1}
              // Con búsqueda el orden visible no es el real: no se mueve.
              puedeSubir={!texto && indice > 0}
              puedeBajar={!texto && indice < visibles.length - 1}
              onMover={(direccion) => void mover(item.id, direccion)}
              onGuardado={recargar}
              onBorrar={puedeBorrar ? () => setBorrando(item) : undefined}
            />
          ))}
        </ol>
      )}
      {borrando && (
        <ConfirmarBorrado
          objeto="este valor"
          nombre={borrando.nombre}
          consecuencia="Si ya se usó en casos, equipos o reportes no se borrará: te diremos dónde y podrás desactivarlo."
          onBorrar={() => borrar_valor_catalogo(codigo, borrando.id)}
          onCerrar={() => setBorrando(null)}
          onBorrado={() => {
            setBorrando(null);
            toast.success('Valor borrado');
            recargar();
          }}
          alternativa={
            borrando.activo
              ? {
                  etiqueta: 'Desactivar',
                  accion: () => cambiar_activo_catalogo(codigo, borrando.id, false),
                  onHecho: () => {
                    setBorrando(null);
                    toast.success('Valor desactivado: ya no se ofrece en los formularios');
                    recargar();
                  },
                }
              : undefined
          }
        />
      )}
    </Panel>
  );
}

function FilaCatalogo({
  codigo,
  item,
  numero,
  puedeSubir,
  puedeBajar,
  onMover,
  onGuardado,
  onBorrar,
}: {
  codigo: CodigoCatalogo;
  item: ItemCatalogo;
  numero: number;
  puedeSubir: boolean;
  puedeBajar: boolean;
  onMover: (direccion: 'subir' | 'bajar') => void;
  onGuardado: () => void;
  onBorrar?: () => void;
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
    <li
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-2 transition-colors duration-150 last:border-b-0 hover:bg-muted/30',
        !activo && 'bg-muted/40',
      )}
    >
      <div className="flex flex-col">
        <button
          type="button"
          aria-label={`Subir ${item.nombre}`}
          disabled={!puedeSubir}
          onClick={() => onMover('subir')}
          className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
        >
          <ChevronUp className="size-4" />
        </button>
        <button
          type="button"
          aria-label={`Bajar ${item.nombre}`}
          disabled={!puedeBajar}
          onClick={() => onMover('bajar')}
          className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
        >
          <ChevronDown className="size-4" />
        </button>
      </div>
      <span className="w-7 text-xs text-muted-foreground tabular-nums">#{numero}</span>
      <div className="min-w-0 flex-1">
        <input
          aria-label={`Nombre de ${item.nombre}`}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          onBlur={() => void guardarNombre()}
          onKeyDown={salirConEnter}
          className={cn(
            'h-9 w-full rounded-md border border-transparent bg-transparent px-2 font-semibold outline-none hover:border-input focus-visible:border-primary focus-visible:bg-card',
            !activo && 'text-muted-foreground',
          )}
        />
        {esRepuesto && (
          <p className="px-2 text-xs text-muted-foreground">
            <span className="font-mono">{item.codigo}</span> · {item.consumible ? 'Consumible' : 'No consumible'}
          </p>
        )}
      </div>
      <IndicadorGuardado estado={estado} />
      <label className="flex min-h-11 cursor-pointer items-center gap-2 sm:min-h-0">
        <Switch checked={activo} onCheckedChange={(v) => void cambiarActivo(v)} aria-label={`Activo: ${item.nombre}`} />
        <Chip tono={activo ? 'exito' : 'neutro'} className="w-16 justify-center">
          {activo ? 'Activo' : 'Inactivo'}
        </Chip>
      </label>
      {onBorrar && (
        <BotonIcono etiqueta={`Borrar ${item.nombre}`} peligro onClick={onBorrar}>
          <Trash2 />
        </BotonIcono>
      )}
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
