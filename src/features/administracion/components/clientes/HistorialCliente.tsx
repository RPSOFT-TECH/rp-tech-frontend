'use client';

// Historial de un cliente, en dos pestañas:
// - Servicios: los casos del sistema con sus visitas.
// - Reportes en papel: el histórico digitalizado por SIREP y vinculado al cliente.
// Cada una con buscador (por número o texto) y paginado.

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, FileText, Wrench } from 'lucide-react';
import {
  casos_lista,
  historial_unificado,
  reportes_lista,
  type CasoLista,
  type HistorialFila,
  type ReporteLista,
} from '@/lib/datos/actions';
import { EstadoDelCasoBadge } from '@/features/casos';
import { SearchInput } from '@/components/ui';
import { recordarVolver } from '@/lib/navegacion/volver';
import { cn } from '@/lib/utils';

const POR_PAGINA = 8;
const fechaCorta = (f: string | null | undefined) => (f ? f.slice(0, 10).split('-').reverse().join('/') : '—');
const normal = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Lista con buscador y paginado; el filtro se hace en memoria (son pocas filas por cliente).
function ListaPaginada<T>({
  filas,
  textoDe,
  clave,
  fila,
  placeholder,
  vacio,
  cargando,
  pie,
}: {
  filas: T[];
  textoDe: (f: T) => (string | null | undefined)[];
  clave: (f: T) => string;
  fila: (f: T) => ReactNode;
  placeholder: string;
  vacio: string;
  cargando: boolean;
  pie?: ReactNode;
}) {
  const [busqueda, setBusqueda] = useState('');
  const [pagina, setPagina] = useState(1);

  const visibles = useMemo(() => {
    const b = normal(busqueda.trim());
    return b ? filas.filter((f) => textoDe(f).some((t) => t && normal(t).includes(b))) : filas;
  }, [filas, busqueda, textoDe]);
  const paginas = Math.max(1, Math.ceil(visibles.length / POR_PAGINA));
  const actual = Math.min(pagina, paginas);
  const desde = (actual - 1) * POR_PAGINA;
  const tramo = visibles.slice(desde, desde + POR_PAGINA);

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex flex-col gap-2 border-b border-border p-3 sm:flex-row sm:items-center">
        <SearchInput
          value={busqueda}
          onChange={(e) => {
            setBusqueda(e.target.value);
            setPagina(1);
          }}
          onClear={() => {
            setBusqueda('');
            setPagina(1);
          }}
          placeholder={placeholder}
          contenedorClassName="flex-1"
        />
        {pie}
      </div>
      {cargando ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">Cargando…</p>
      ) : tramo.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">{busqueda ? 'No hay resultados con esa búsqueda.' : vacio}</p>
      ) : (
        <ul className="divide-y divide-border">
          {tramo.map((f) => (
            <li key={clave(f)}>{fila(f)}</li>
          ))}
        </ul>
      )}
      {visibles.length > 0 ? (
        <footer className="flex items-center justify-between gap-3 border-t border-border px-4 py-2 text-xs text-muted-foreground">
          <span>
            Mostrando <b className="text-foreground">{desde + 1}–{Math.min(desde + POR_PAGINA, visibles.length)}</b> de{' '}
            <b className="text-foreground">{visibles.length}</b>
          </span>
          {paginas > 1 ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Página anterior"
                disabled={actual === 1}
                onClick={() => setPagina(actual - 1)}
                className="grid size-8 place-items-center rounded-md hover:bg-muted disabled:opacity-40"
              >
                <ChevronLeft className="size-4" />
              </button>
              <span className="px-2 tabular-nums">
                {actual} / {paginas}
              </span>
              <button
                type="button"
                aria-label="Página siguiente"
                disabled={actual === paginas}
                onClick={() => setPagina(actual + 1)}
                className="grid size-8 place-items-center rounded-md hover:bg-muted disabled:opacity-40"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          ) : null}
        </footer>
      ) : null}
    </section>
  );
}

const claseFila = 'grid w-full gap-x-4 gap-y-1 px-4 py-3 text-left transition-colors hover:bg-muted/60';

const TEXTO_CASO = (c: CasoLista) => [c.numero, c.incidencia, c.equipo_serie, c.equipo_modelo, c.tecnico_nombre, ...(c.reportes_numeros ?? [])];
const TEXTO_PAPEL = (h: HistorialFila) => [h.numero, h.motivo, h.equipo, h.tecnico, fechaCorta(h.fecha)];

export function HistorialCliente({ clienteId, nombre }: { clienteId: string; nombre?: string }) {
  const router = useRouter();
  const [pestana, setPestana] = useState<'servicios' | 'papel'>('servicios');
  const [casos, setCasos] = useState<CasoLista[]>([]);
  const [papel, setPapel] = useState<HistorialFila[]>([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let vigente = true;
    Promise.all([casos_lista({ cliente_id: clienteId }), historial_unificado({ cliente_id: clienteId })]).then(([lista, historial]) => {
      if (!vigente) return;
      setCasos(lista);
      setPapel(historial.filter((f) => f.origen === 'historico'));
      setCargando(false);
      // Si no hay servicios pero sí papel, se abre directo el papel.
      if (lista.length === 0 && historial.some((f) => f.origen === 'historico')) setPestana('papel');
    });
    return () => {
      vigente = false;
    };
  }, [clienteId]);

  const abrirPapel = (id: string) => {
    recordarVolver(`/administracion?seccion=clientes&cliente=${clienteId}`, nombre ?? 'Cliente');
    router.push(`/historico/${id}`);
  };

  const PESTANAS = [
    { id: 'servicios' as const, label: 'Servicios', icono: Wrench, total: casos.length },
    { id: 'papel' as const, label: 'Reportes en papel', icono: FileText, total: papel.length },
  ];

  return (
    <div className="space-y-3">
      <div role="tablist" className="inline-flex rounded-lg border border-border bg-muted/40 p-1">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={pestana === p.id}
            onClick={() => setPestana(p.id)}
            className={cn(
              'inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors',
              pestana === p.id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <p.icono className="size-4" />
            {p.label}
            <span className="rounded-full bg-muted px-1.5 text-xs leading-5 tabular-nums">{cargando ? '…' : p.total}</span>
          </button>
        ))}
      </div>

      {pestana === 'servicios' ? (
        <ListaPaginada
          filas={casos}
          textoDe={TEXTO_CASO}
          clave={(c) => c.id}
          cargando={cargando}
          placeholder="Buscar N° de caso, N° de reporte o incidencia"
          vacio="Este cliente aún no tiene servicios registrados."
          fila={(c) => (
            <Link href={`/casos/${c.id}`} className={cn(claseFila, 'sm:grid-cols-[9.5rem_6.5rem_minmax(0,1fr)_auto] sm:items-center')}>
              <span className="font-mono text-[13px] font-semibold">{c.numero}</span>
              <span className="text-sm text-muted-foreground tabular-nums">{fechaCorta(c.creado_en)}</span>
              <span className="min-w-0">
                <span className="line-clamp-1 text-sm">{c.incidencia}</span>
                <span className="block text-xs text-muted-foreground">
                  {[c.equipo_modelo, c.equipo_serie].filter(Boolean).join(' · ')}
                  {c.reportes_numeros?.length ? ` · ${c.reportes_numeros.join(', ')}` : ''}
                </span>
              </span>
              <span className="justify-self-start sm:justify-self-end">
                <EstadoDelCasoBadge caso={c} />
              </span>
            </Link>
          )}
        />
      ) : (
        <ListaPaginada
          filas={papel}
          textoDe={TEXTO_PAPEL}
          clave={(h) => h.id}
          cargando={cargando}
          placeholder="Buscar N° de talonario, motivo, equipo o técnico"
          vacio="Este cliente no tiene reportes en papel vinculados."
          pie={
            <Link href={`/historico?cliente_id=${clienteId}`} className="shrink-0 px-1 text-sm font-semibold text-primary hover:underline">
              Abrir en Histórico
            </Link>
          }
          fila={(h) => (
            <button type="button" onClick={() => abrirPapel(h.id)} className={cn(claseFila, 'sm:grid-cols-[7rem_6.5rem_minmax(0,1fr)_auto] sm:items-center')}>
              <span className="font-mono text-[13px] font-semibold">{h.numero ?? 'Sin N°'}</span>
              <span className="text-sm text-muted-foreground tabular-nums">{fechaCorta(h.fecha)}</span>
              <span className="min-w-0">
                <span className="line-clamp-1 text-sm">{h.motivo || 'Sin motivo'}</span>
                <span className="block text-xs text-muted-foreground">{[h.equipo, h.tecnico].filter(Boolean).join(' · ') || '—'}</span>
              </span>
              {h.resultado ? (
                <span
                  className={cn(
                    'inline-flex h-6 items-center justify-self-start rounded-full px-2.5 text-xs font-semibold sm:justify-self-end',
                    h.resultado === 'resuelto' ? 'bg-estado-ok text-estado-ok-fg' : 'bg-estado-esp text-estado-esp-fg',
                  )}
                >
                  {h.resultado === 'resuelto' ? 'Resuelto' : 'Pendiente'}
                </span>
              ) : (
                <span />
              )}
            </button>
          )}
        />
      )}
    </div>
  );
}

// Historial de un equipo (se abre desde la pestaña Equipos).
export function HistorialEquipo({ equipoId, abierto }: { equipoId: string; abierto: boolean }) {
  const router = useRouter();
  const [reportes, setReportes] = useState<ReporteLista[]>([]);
  const [papel, setPapel] = useState<HistorialFila[]>([]);

  useEffect(() => {
    if (!abierto) return;
    let vigente = true;
    Promise.all([reportes_lista({ equipo_id: equipoId }), historial_unificado({ equipo_id: equipoId })]).then(([visitas, historial]) => {
      if (!vigente) return;
      setReportes(visitas);
      setPapel(historial.filter((f) => f.origen === 'historico'));
    });
    return () => {
      vigente = false;
    };
  }, [equipoId, abierto]);

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1 text-sm font-semibold">Servicios ({reportes.length})</p>
        {reportes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin reportes del sistema para este equipo.</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {reportes.map((r) => (
              <li key={r.id} className="py-1.5">
                <span className="font-mono text-[13px]">{r.numero_caso}</span> · visita {r.numero_visita}
                {r.fecha_programada ? ` · ${fechaCorta(r.fecha_programada)}` : ''}
              </li>
            ))}
          </ul>
        )}
      </div>
      {papel.length > 0 ? (
        <div>
          <p className="mb-1 text-sm font-semibold">Reportes en papel ({papel.length})</p>
          <ul className="divide-y divide-border text-sm">
            {papel.slice(0, 20).map((h) => (
              <li key={h.id}>
                <button
                  type="button"
                  className="w-full py-1.5 text-left hover:underline"
                  onClick={() => {
                    recordarVolver(window.location.pathname + window.location.search, 'Volver');
                    router.push(`/historico/${h.id}`);
                  }}
                >
                  <span className="font-mono text-[13px]">{h.numero ?? 'Sin N°'}</span> · {fechaCorta(h.fecha)}
                  {h.motivo ? ` · ${h.motivo}` : ''}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
