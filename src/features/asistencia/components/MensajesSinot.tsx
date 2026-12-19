'use client';

// Mensajes de WhatsApp (SINOT-WA-T05): todos los mensajes con su estado y lo
// que Meta informó (entregado, leído o no entregado). Las acciones están en
// la Bandeja del día; aquí solo se consulta.

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Segmentado } from '@/components/ui/segmentado';
import { MENSAJES_POR_PAGINA, listarMensajes, type FiltroMensajes, type MensajeSinot, type PaginaMensajes } from '@/lib/datos/sinot';
import { AvisoError, ESTADO_MENSAJE, ESTADO_META, Etiqueta, Seccion, TIPO_MENSAJE, Vacio, fechaHora } from './comun';

const FILTROS: Array<{ value: FiltroMensajes; label: string }> = [
  { value: 'todos', label: 'Todos' },
  { value: 'pendientes', label: 'Pendientes' },
  { value: 'enviados', label: 'Enviados' },
  { value: 'fallidos', label: 'Fallidos' },
  { value: 'anulados', label: 'Anulados' },
];

export function MensajesSinot() {
  const [filtro, setFiltro] = useState<FiltroMensajes>('todos');
  const [pagina, setPagina] = useState(0);
  const [datos, setDatos] = useState<PaginaMensajes | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    listarMensajes(filtro, pagina).then((r) => {
      if (!vigente) return;
      if (r.ok) {
        setDatos(r.datos);
        setError(null);
      } else {
        setError(r.error);
      }
    });
    return () => {
      vigente = false;
    };
  }, [filtro, pagina]);

  const paginas = datos ? Math.max(1, Math.ceil(datos.total / MENSAJES_POR_PAGINA)) : 1;

  return (
    <div className="space-y-3">
      <Segmentado
        ariaLabel="Filtrar mensajes"
        value={filtro}
        onChange={(v) => {
          setDatos(null);
          setPagina(0);
          setFiltro(v);
        }}
        opciones={FILTROS}
      />
      <AvisoError texto={error} />
      <Seccion titulo={`Mensajes${datos ? ` (${datos.total})` : ''}`}>
        {!datos ? (
          <Vacio>Cargando…</Vacio>
        ) : datos.mensajes.length === 0 ? (
          <Vacio>No hay mensajes con este filtro.</Vacio>
        ) : (
          <ul className="divide-y divide-border">
            {datos.mensajes.map((m) => (
              <FilaConsulta key={m.id} mensaje={m} />
            ))}
          </ul>
        )}
      </Seccion>
      {datos && paginas > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>
            Anterior
          </Button>
          <span className="text-muted-foreground">
            Página {pagina + 1} de {paginas}
          </span>
          <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" disabled={pagina + 1 >= paginas} onClick={() => setPagina(pagina + 1)}>
            Siguiente
          </Button>
        </div>
      )}
    </div>
  );
}

function FilaConsulta({ mensaje: m }: { mensaje: MensajeSinot }) {
  const motivoFallo = m.error_meta ?? m.error;
  return (
    <li className="space-y-1 px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-semibold text-foreground">{m.persona}</span>
        <Etiqueta>{TIPO_MENSAJE[m.tipo]}</Etiqueta>
        <Etiqueta className={m.estado === 'fallido' || m.estado === 'incierto' ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground'}>
          {ESTADO_MENSAJE[m.estado]}
        </Etiqueta>
        {m.estado_meta && (
          <Etiqueta className={m.estado_meta === 'fallido' ? 'bg-destructive/10 text-destructive' : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'}>
            {ESTADO_META[m.estado_meta]}
          </Etiqueta>
        )}
        <span className="text-muted-foreground">{m.proveedor === 'api_meta' ? 'API' : m.proveedor === 'manual' ? 'Manual' : ''}</span>
      </div>
      <p className="line-clamp-2 text-muted-foreground" title={m.texto}>
        {m.texto}
      </p>
      <p className="text-[11px] text-muted-foreground">
        Creado {fechaHora(m.creado_en)}
        {m.enviado_en && ` · Enviado ${fechaHora(m.enviado_en)}`}
        {m.entregado_en && ` · Entregado ${fechaHora(m.entregado_en)}`}
        {m.leido_en && ` · Leído ${fechaHora(m.leido_en)}`}
      </p>
      {(m.estado === 'fallido' || m.estado_meta === 'fallido') && motivoFallo && <p className="text-destructive">Motivo: {motivoFallo}</p>}
    </li>
  );
}
