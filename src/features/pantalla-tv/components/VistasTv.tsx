'use client';

// Orden, segundos y vistas activas de la TV (simon_pantalla_vistas). Solo
// gerencia guarda; coordinación lo ve. Abajo, la vista previa de SIMON
// (simon_configuracion.url_vista_previa) dentro de un marco.

import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AvisoError, Seccion, Vacio } from '@/components/panel';
import {
  NOMBRE_VISTA,
  SEGUNDOS_MAX,
  SEGUNDOS_MIN,
  configuracionTv,
  guardarVistas,
  vistasPantalla,
  type PantallaTv,
  type VistaPantalla,
} from '@/lib/datos/simon';

export function VistasTv({ pantalla, esGerencia }: { pantalla: PantallaTv; esGerencia: boolean }) {
  const [lista, setLista] = useState<VistaPantalla[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);

  useEffect(() => {
    vistasPantalla(pantalla.id).then((r) => (r.ok ? setLista(r.datos) : setError(r.error)));
  }, [pantalla.id]);

  if (!lista) return error ? <AvisoError texto={error} /> : <Vacio>Cargando…</Vacio>;

  const cambiar = (nueva: VistaPantalla[]) => {
    setGuardado(false);
    setLista(nueva);
  };
  const mover = (i: number, paso: -1 | 1) => {
    const j = i + paso;
    if (j < 0 || j >= lista.length) return;
    const copia = [...lista];
    [copia[i], copia[j]] = [copia[j], copia[i]];
    cambiar(copia);
  };
  const editar = (i: number, c: Partial<VistaPantalla>) => cambiar(lista.map((v, k) => (k === i ? { ...v, ...c } : v)));

  return (
    <div className="space-y-3">
      {!esGerencia && <p className="text-xs text-muted-foreground">Solo gerencia cambia el orden y los tiempos de las vistas.</p>}
      <Seccion titulo="Vistas de la TV" extra={<span className="text-[11px] text-muted-foreground">Rotan en este orden</span>}>
        <ol className="divide-y divide-border">
          {lista.map((v, i) => (
            <li key={v.vista} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
              <span className="w-6 text-right text-xs text-muted-foreground">{i + 1}.</span>
              <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 sm:min-h-0">
                <input type="checkbox" className="size-4" checked={v.activa} disabled={!esGerencia} onChange={(e) => editar(i, { activa: e.target.checked })} />
                <span className={v.activa ? 'font-medium' : 'text-muted-foreground'}>{NOMBRE_VISTA[v.vista]}</span>
              </label>
              <div className="flex items-center gap-1">
                <Input
                  type="number"
                  inputMode="numeric"
                  aria-label={`Segundos de ${NOMBRE_VISTA[v.vista]}`}
                  min={SEGUNDOS_MIN}
                  max={SEGUNDOS_MAX}
                  value={Number.isFinite(v.segundos) ? v.segundos : ''}
                  disabled={!esGerencia}
                  onChange={(e) => editar(i, { segundos: Number.parseInt(e.target.value, 10) })}
                  className="min-h-11 w-20 sm:min-h-8"
                />
                <span className="text-xs text-muted-foreground">s</span>
              </div>
              {esGerencia && (
                <div className="flex gap-1">
                  <Button type="button" size="icon" variant="ghost" className="size-11 sm:size-8" aria-label={`Subir ${NOMBRE_VISTA[v.vista]}`} disabled={i === 0} onClick={() => mover(i, -1)}>
                    <ArrowUp className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-11 sm:size-8"
                    aria-label={`Bajar ${NOMBRE_VISTA[v.vista]}`}
                    disabled={i === lista.length - 1}
                    onClick={() => mover(i, 1)}
                  >
                    <ArrowDown className="size-4" />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ol>
      </Seccion>
      <AvisoError texto={error} />
      {esGerencia && (
        <div className="flex items-center gap-3">
          <Button
            type="button"
            className="min-h-11 sm:min-h-9"
            disabled={guardando}
            onClick={async () => {
              setGuardando(true);
              const r = await guardarVistas(pantalla.id, lista);
              setGuardando(false);
              if (r.ok) {
                setError(null);
                setGuardado(true);
                const recarga = await vistasPantalla(pantalla.id);
                if (recarga.ok) setLista(recarga.datos);
              } else {
                setError(r.error);
              }
            }}
          >
            {guardando ? 'Guardando…' : 'Guardar vistas'}
          </Button>
          {guardado && <span className="text-sm text-emerald-700 dark:text-emerald-400">Guardado. La TV lo toma en su siguiente vuelta.</span>}
        </div>
      )}
      <VistaPrevia />
    </div>
  );
}

function VistaPrevia() {
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  const [recarga, setRecarga] = useState(0);
  useEffect(() => {
    configuracionTv().then((r) => setUrl(r.ok ? (r.datos?.url_vista_previa ?? null) : null));
  }, []);
  if (url === undefined) return null;
  return (
    <Seccion
      titulo="Vista previa"
      extra={
        url ? (
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-7" onClick={() => setRecarga((n) => n + 1)}>
              <RefreshCw className="size-3.5" /> Recargar
            </Button>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1 rounded-md border border-border px-2.5 text-[0.8rem] font-medium hover:bg-accent sm:min-h-7"
            >
              <ExternalLink className="size-3.5" /> Abrir aparte
            </a>
          </div>
        ) : null
      }
    >
      {url ? (
        <iframe key={`${url}-${recarga}`} title="Vista previa de la TV" src={url} className="aspect-video w-full bg-muted" loading="lazy" sandbox="allow-scripts allow-same-origin" />
      ) : (
        <Vacio>Sin dirección de vista previa. Gerencia la configura en la pestaña Configuración.</Vacio>
      )}
    </Seccion>
  );
}
