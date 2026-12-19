'use client';

// Servicios de la TV. Arriba, la vista previa: lo que la TV muestra hoy y en
// Próximos (simon_vista_programacion), con los casos de RP-TECH en solo
// lectura y un enlace al caso. Abajo, los servicios manuales: los que no
// existen como caso en RP-TECH, que solo se crean y editan aquí.

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Segmentado } from '@/components/ui/segmentado';
import { SelectorFecha } from '@/components/ui/selector-fecha';
import { hoyLima, sumarDias } from '@/lib/datos/actions';
import { AvisoError, Etiqueta, Seccion, Vacio, fechaCorta } from '@/components/panel';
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

export function ServiciosTv({ pantalla }: { pantalla: PantallaTv }) {
  const [catalogos, setCatalogos] = useState<CatalogosTv | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    catalogosTv().then((r) => r.ok && setCatalogos(r.datos));
  }, []);
  return (
    <div className="space-y-3">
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

  return (
    <Seccion
      titulo="Lo que muestra la TV"
      extra={datos ? <span className="text-[11px] text-muted-foreground">Fuente: {datos.fuente === 'ambas' ? 'RP-TECH y manuales' : datos.fuente === 'rptech' ? 'solo RP-TECH' : 'solo manuales'}</span> : null}
    >
      <div className="flex flex-wrap items-end gap-3 border-b border-border p-3">
        <div className="w-44">
          <SelectorFecha id="fecha_tv" label="Día" value={fecha} onChange={(v) => v && setFecha(v)} />
        </div>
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
      <AvisoError texto={error} />
      {!datos ? (
        !error && <Vacio>Cargando…</Vacio>
      ) : filas.length === 0 ? (
        <Vacio>{filtro === 'proximos' ? 'No hay servicios para los próximos días.' : 'No hay servicios para este día.'}</Vacio>
      ) : (
        <ul className="divide-y divide-border">
          {filas.map((s) => (
            <FilaVistaPrevia key={`${s.origen}-${s.n}`} servicio={s} casoId={s.numero_orden ? ids[s.numero_orden] : undefined} />
          ))}
        </ul>
      )}
    </Seccion>
  );
}

function FilaVistaPrevia({ servicio: s, casoId }: { servicio: ServicioTv; casoId?: string }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-xs">
      <span className="w-14 font-mono text-muted-foreground">{s.hora ?? '—'}</span>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-foreground">{s.cliente ?? 'Sin cliente'}</span>
          <Etiqueta className={s.origen === 'rptech' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}>
            {s.origen === 'rptech' ? (s.numero_orden ?? 'RP-TECH') : 'Manual'}
          </Etiqueta>
          <Etiqueta>{s.estado_texto}</Etiqueta>
          {s.proximo && s.fecha && <Etiqueta className="bg-sky-500/10 text-sky-700 dark:text-sky-400">{fechaCorta(s.fecha)}</Etiqueta>}
        </div>
        <p className="text-muted-foreground">
          {[s.servicio, s.maquina, s.tecnico, s.ubicacion].filter(Boolean).join(' · ') || '—'}
          {s.motivo_espera && ` · ${s.motivo_espera}`}
        </p>
      </div>
      {s.origen === 'rptech' && casoId && (
        <Link
          href={`/casos/${casoId}`}
          className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border px-2.5 text-[0.8rem] font-medium hover:bg-accent sm:min-h-7"
        >
          <ExternalLink className="size-3.5" /> Abrir caso
        </Link>
      )}
    </li>
  );
}

function ServiciosManuales({ catalogos, onCambio }: { catalogos: CatalogosTv | null; onCambio: () => void }) {
  const [lista, setLista] = useState<ServicioManual[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editando, setEditando] = useState<ServicioManual | null>(null);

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

  return (
    <Seccion
      titulo={`Servicios manuales${lista ? ` (${lista.length})` : ''}`}
      extra={
        <Button type="button" size="sm" className="min-h-11 sm:min-h-7" disabled={!catalogos} onClick={() => setEditando({ ...SERVICIO_VACIO, fecha: hoyLima() })}>
          <Plus className="size-3.5" /> Nuevo servicio
        </Button>
      }
    >
      <p className="border-b border-border px-3 py-2 text-[11px] text-muted-foreground">
        Solo los trabajos que no son casos de RP-TECH. Los casos se crean y se programan en Casos y salen en la TV solos.
      </p>
      <AvisoError texto={error} />
      {!lista ? (
        !error && <Vacio>Cargando…</Vacio>
      ) : lista.length === 0 ? (
        <Vacio>No hay servicios manuales pendientes.</Vacio>
      ) : (
        <ul className="divide-y divide-border">
          {lista.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-xs">
              <span className="w-24 text-muted-foreground">
                {s.fecha ? fechaCorta(s.fecha) : 'Sin fecha'} {s.hora ?? ''}
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold">{s.cliente_nombre ?? s.cliente_texto}</span>
                  <Etiqueta>{NOMBRE_ESTADO_MANUAL[s.estado]}</Etiqueta>
                  <Etiqueta className="bg-muted text-muted-foreground">{NOMBRE_PRIORIDAD[s.prioridad] ?? s.prioridad}</Etiqueta>
                  {s.posventa_pendiente && <Etiqueta className="bg-amber-500/15 text-amber-800 dark:text-amber-300">Por llamar</Etiqueta>}
                </div>
                <p className="text-muted-foreground">
                  {[nombreDe(catalogos?.tipos, s.tipo_servicio_id), nombreDe(catalogos?.personas, s.tecnico_id), nombreDe(catalogos?.ciudades, s.ciudad_id)].filter(Boolean).join(' · ') || '—'}
                </p>
              </div>
              <div className="flex gap-1">
                <Button type="button" size="icon" variant="ghost" className="size-11 sm:size-8" aria-label="Editar servicio" onClick={() => setEditando(s)}>
                  <Pencil className="size-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="size-11 text-muted-foreground hover:text-destructive sm:size-8"
                  aria-label="Borrar servicio"
                  onClick={async () => {
                    if (!s.id || !window.confirm('¿Borrar este servicio manual? Deja de salir en la TV.')) return;
                    const r = await borrarServicio(s.id);
                    if (!r.ok) setError(r.error);
                    else {
                      await cargar();
                      onCambio();
                    }
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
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
            await cargar();
            onCambio();
          }}
        />
      )}
    </Seccion>
  );
}
