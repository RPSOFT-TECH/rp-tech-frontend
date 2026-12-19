'use client';

// Servicios de la TV. Franja con los números de hoy; luego lo que la TV
// muestra (simon_vista_programacion) con los casos de RP-TECH en solo lectura
// y "Abrir caso"; abajo, los servicios manuales con editar y borrar.

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CalendarClock, ClipboardList, ExternalLink, Pencil, Plus, Trash2, UserX, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Segmentado } from '@/components/ui/segmentado';
import { SelectorFecha } from '@/components/ui/selector-fecha';
import { hoyLima, sumarDias } from '@/lib/datos/actions';
import { AvisoError, BotonIcono, Chip, Esqueleto, EstadoVacio, FranjaEstado, Panel, fechaCorta, type Tono } from '@/components/panel';
import { ConfirmarBorrado } from '@/components/panel/ConfirmarBorrado';
import {
  SERVICIO_VACIO,
  borrarServicio,
  catalogosTv,
  idsDeCasos,
  programacion,
  serviciosManuales,
  type CatalogosTv,
  type PantallaTv,
  type ProgramacionTv,
  type ServicioManual,
  type ServicioTv,
} from '@/lib/datos/simon';
import { ModalServicioManual, NOMBRE_ESTADO_MANUAL, NOMBRE_PRIORIDAD } from './ModalServicioManual';

type Filtro = 'hoy' | 'proximos' | 'todos';
const DIAS_TERMINADOS = 7;
const COLUMNAS = 'md:grid-cols-[4.5rem_minmax(0,2fr)_minmax(0,1.6fr)_minmax(0,1fr)_9rem_8rem]';

function tonoEstado(texto: string): Tono {
  const t = texto.toLowerCase();
  if (t.includes('atend')) return 'info';
  if (t.includes('sin técnico') || t.includes('sin tecnico')) return 'peligro';
  if (t.includes('espera') || t.includes('cotiz')) return 'alerta';
  if (t.includes('termin')) return 'exito';
  return 'neutro';
}

export function ServiciosTv({ pantalla }: { pantalla: PantallaTv }) {
  const [catalogos, setCatalogos] = useState<CatalogosTv | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    catalogosTv().then((r) => r.ok && setCatalogos(r.datos));
  }, []);
  return (
    <div className="space-y-4">
      <VistaPreviaServicios key={version} pantalla={pantalla} />
      <ServiciosManuales catalogos={catalogos} onCambio={() => setVersion((n) => n + 1)} />
    </div>
  );
}

function VistaPreviaServicios({ pantalla }: { pantalla: PantallaTv }) {
  const [fecha, setFecha] = useState(hoyLima());
  const [filtro, setFiltro] = useState<Filtro>('hoy');
  const [datos, setDatos] = useState<ProgramacionTv | null>(null);
  const [ids, setIds] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    programacion(pantalla.codigo, fecha).then(async (r) => {
      if (!vigente) return;
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setError(null);
      setDatos(r.datos);
      const numeros = r.datos.servicios.map((s) => s.numero_orden).filter((n): n is string => !!n);
      const mapa = await idsDeCasos(numeros);
      if (vigente) setIds(mapa);
    });
    return () => {
      vigente = false;
    };
  }, [pantalla.codigo, fecha]);

  const filas = (datos?.servicios ?? []).filter((s) => filtro === 'todos' || (filtro === 'proximos' ? s.proximo : !s.proximo));
  const proximos = (datos?.servicios ?? []).filter((s) => s.proximo).length;
  const ind = datos?.indicadores ?? {};
  const fuente = datos ? (datos.fuente === 'ambas' ? 'RP-TECH y manuales' : datos.fuente === 'rptech' ? 'Solo RP-TECH' : 'Solo manuales') : '';

  return (
    <>
      {datos && (
        <FranjaEstado
          titulo={
            <>
              <ClipboardList />
              <span>Resumen de servicios</span>
            </>
          }
          datos={[
            {
              etiqueta: 'Servicios del día',
              valor: ind.servicios_hoy ?? 0,
              detalle: `${proximos} en Próximos`,
              icono: <CalendarClock />,
            },
            {
              etiqueta: 'Atendiendo',
              valor: ind.atendiendo ?? 0,
              detalle: 'Técnicos en campo',
              icono: <Wrench />,
              tono: 'info',
            },
            {
              etiqueta: 'Sin técnico',
              valor: ind.sin_tecnico ?? 0,
              detalle: 'Por asignar',
              icono: <UserX />,
              tono: (ind.sin_tecnico ?? 0) > 0 ? 'peligro' : 'neutro',
            },
            {
              etiqueta: 'Urgentes',
              valor: ind.urgentes ?? 0,
              detalle: `${ind.por_cotizar ?? 0} por cotizar`,
              icono: <AlertTriangle />,
              tono: (ind.urgentes ?? 0) > 0 ? 'alerta' : 'neutro',
            },
          ]}
        />
      )}
      <Panel
        titulo="Lo que muestra la TV"
        icono={<ClipboardList />}
        descripcion={`Fuente: ${fuente || '…'}. Los casos se editan en Casos; aquí solo se ven.`}
        sinRelleno
        acciones={
          <>
            <div className="w-44">
              <SelectorFecha id="fecha_tv" value={fecha} onChange={(v) => v && setFecha(v)} />
            </div>
            <div className="w-full sm:w-64">
              <Segmentado
                ariaLabel="Qué servicios ver"
                value={filtro}
                onChange={setFiltro}
                opciones={[
                  { value: 'hoy', label: 'Hoy' },
                  { value: 'proximos', label: 'Próximos' },
                  { value: 'todos', label: 'Todos' },
                ]}
              />
            </div>
          </>
        }
      >
        <AvisoError texto={error} />
        {!datos ? (
          !error && <Esqueleto filas={5} />
        ) : filas.length === 0 ? (
          <EstadoVacio
            icono={<CalendarClock />}
            titulo={filtro === 'proximos' ? 'Nada en Próximos' : 'Sin servicios este día'}
            descripcion={
              filtro === 'proximos' ? 'Aquí salen las visitas programadas para otros días.' : 'Programa casos en Casos o agrega un servicio manual abajo.'
            }
          />
        ) : (
          <div role="table" aria-label="Servicios que muestra la TV">
            <div
              role="row"
              className={`hidden gap-3 border-b border-border bg-muted/40 px-4 py-2.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase md:grid ${COLUMNAS}`}
            >
              <span role="columnheader">Hora</span>
              <span role="columnheader">Cliente</span>
              <span role="columnheader">Servicio</span>
              <span role="columnheader">Técnico</span>
              <span role="columnheader">Estado</span>
              <span role="columnheader" className="sr-only">
                Acción
              </span>
            </div>
            {filas.map((s) => (
              <FilaTv key={`${s.origen}-${s.n}`} servicio={s} casoId={s.numero_orden ? ids[s.numero_orden] : undefined} />
            ))}
          </div>
        )}
      </Panel>
    </>
  );
}

function FilaTv({ servicio: s, casoId }: { servicio: ServicioTv; casoId?: string }) {
  return (
    <div
      role="row"
      className={`grid grid-cols-[4rem_minmax(0,1fr)] gap-x-3 gap-y-1 border-b border-border px-4 py-2.5 text-sm last:border-b-0 hover:bg-muted/30 md:items-center ${COLUMNAS}`}
    >
      <span role="cell" className="row-span-2 font-mono text-xs text-muted-foreground md:row-span-1">
        {s.proximo && s.fecha ? fechaCorta(s.fecha) : (s.hora ?? '—')}
      </span>
      <span role="cell" className="min-w-0">
        <span className="block truncate font-semibold text-foreground">{s.cliente ?? 'Sin cliente'}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-1">
          <Chip tono={s.origen === 'rptech' ? 'primario' : 'neutro'}>{s.origen === 'rptech' ? (s.numero_orden ?? 'RP-TECH') : 'Manual'}</Chip>
          {s.ubicacion && <span className="truncate text-xs text-muted-foreground">{s.ubicacion}</span>}
        </span>
      </span>
      <span role="cell" className="col-start-2 min-w-0 truncate text-xs text-muted-foreground md:col-auto md:text-sm">
        {[s.servicio, s.maquina].filter(Boolean).join(' · ') || '—'}
      </span>
      <span role="cell" className="col-start-2 truncate text-xs md:col-auto md:text-sm">
        {s.tecnico ?? <span className="text-muted-foreground">Sin técnico</span>}
      </span>
      <span role="cell" className="col-start-2 md:col-auto">
        <Chip tono={tonoEstado(s.estado_texto)}>{s.estado_texto}</Chip>
        {s.motivo_espera && <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{s.motivo_espera}</span>}
      </span>
      <span role="cell" className="col-start-2 md:col-auto md:text-right">
        {s.origen === 'rptech' && casoId && (
          <Link
            href={`/casos/${casoId}`}
            className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-border px-2.5 text-xs font-medium transition-colors duration-150 hover:bg-muted sm:min-h-8"
          >
            <ExternalLink className="size-3.5" /> Abrir caso
          </Link>
        )}
      </span>
    </div>
  );
}

function ServiciosManuales({ catalogos, onCambio }: { catalogos: CatalogosTv | null; onCambio: () => void }) {
  const [lista, setLista] = useState<ServicioManual[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editando, setEditando] = useState<ServicioManual | null>(null);
  const [borrando, setBorrando] = useState<ServicioManual | null>(null);

  const cargar = useCallback(async () => {
    const r = await serviciosManuales(sumarDias(hoyLima(), -DIAS_TERMINADOS));
    if (r.ok) setLista(r.datos);
    else setError(r.error);
  }, []);
  useEffect(() => {
    let vigente = true;
    serviciosManuales(sumarDias(hoyLima(), -DIAS_TERMINADOS)).then((r) => {
      if (!vigente) return;
      if (r.ok) setLista(r.datos);
      else setError(r.error);
    });
    return () => {
      vigente = false;
    };
  }, []);

  const nombreDe = (opciones: { id: string; nombre: string }[] | undefined, id: string | null) => (id ? opciones?.find((o) => o.id === id)?.nombre : null);
  const nuevo = () => setEditando({ ...SERVICIO_VACIO, fecha: hoyLima() });
  const listo = async () => {
    await cargar();
    onCambio();
  };

  return (
    <Panel
      titulo="Servicios manuales"
      icono={<Wrench />}
      descripcion="Trabajos que no son casos de RP-TECH. Los casos salen en la TV solos."
      sinRelleno
      acciones={
        <Button type="button" className="min-h-11 sm:min-h-9" disabled={!catalogos} onClick={nuevo}>
          <Plus className="size-4" /> Nuevo servicio
        </Button>
      }
    >
      <AvisoError texto={error} />
      {!lista ? (
        !error && <Esqueleto filas={3} />
      ) : lista.length === 0 ? (
        <EstadoVacio
          icono={<Wrench />}
          titulo="Sin servicios manuales"
          descripcion="Úsalos solo para trabajos coordinados por fuera de RP-TECH."
          accion={
            <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" disabled={!catalogos} onClick={nuevo}>
              <Plus className="size-4" /> Agregar el primero
            </Button>
          }
        />
      ) : (
        <ul>
          {lista.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border px-4 py-2.5 text-sm last:border-b-0 hover:bg-muted/30">
              <span className="w-24 text-xs text-muted-foreground tabular-nums">
                {s.fecha ? fechaCorta(s.fecha) : 'Por agendar'}
                {s.hora && <span className="block font-mono">{s.hora}</span>}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{s.cliente_nombre ?? s.cliente_texto}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {[nombreDe(catalogos?.tipos, s.tipo_servicio_id), nombreDe(catalogos?.personas, s.tecnico_id), nombreDe(catalogos?.ciudades, s.ciudad_id)]
                    .filter(Boolean)
                    .join(' · ') || 'Sin detalle'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <Chip tono={s.estado === 'atendiendo' ? 'info' : s.estado === 'en_espera' ? 'alerta' : s.estado === 'terminado' ? 'exito' : 'neutro'}>
                  {NOMBRE_ESTADO_MANUAL[s.estado]}
                </Chip>
                {['critica', 'alta', 'urgente'].includes(s.prioridad) && <Chip tono="peligro">{NOMBRE_PRIORIDAD[s.prioridad]}</Chip>}
                {s.posventa_pendiente && <Chip tono="alerta">Por llamar</Chip>}
              </div>
              <div className="flex gap-1.5">
                <BotonIcono etiqueta="Editar servicio" onClick={() => setEditando(s)}>
                  <Pencil />
                </BotonIcono>
                <BotonIcono etiqueta="Borrar servicio" peligro onClick={() => setBorrando(s)}>
                  <Trash2 />
                </BotonIcono>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editando && catalogos && (
        <ModalServicioManual
          inicial={editando}
          catalogos={catalogos}
          onCerrar={() => setEditando(null)}
          onGuardado={async () => {
            setEditando(null);
            await listo();
          }}
        />
      )}
      {borrando?.id && (
        <ConfirmarBorrado
          objeto="el servicio manual"
          nombre={borrando.cliente_nombre ?? borrando.cliente_texto ?? ''}
          consecuencia="Deja de salir en la TV."
          onBorrar={() => borrarServicio(borrando.id as string)}
          onCerrar={() => setBorrando(null)}
          onBorrado={async () => {
            setBorrando(null);
            await listo();
          }}
        />
      )}
    </Panel>
  );
}
