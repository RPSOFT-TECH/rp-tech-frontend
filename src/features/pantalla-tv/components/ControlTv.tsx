'use client';

// Control en vivo de la TV: lo que muestra ahora, pausa, anterior/siguiente,
// ir a una vista, tema y música. Cada botón es una orden (simon_orden) o un
// ajuste (simon_ajustar_pantalla); la TV la toma en su siguiente lectura.

import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Moon, Music, Pause, Play, SkipForward, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AvisoError, Etiqueta, Seccion, Vacio, fechaHora } from '@/components/panel';
import {
  NOMBRE_VISTA,
  ajustarTv,
  estadoTv,
  ordenTv,
  pausaVigente,
  vistasPantalla,
  type AccionTv,
  type AjustesTv,
  type EstadoTv,
  type PantallaTv,
  type VistaTv,
} from '@/lib/datos/simon';

const REFRESCO_MS = 5000;
const BOTON = 'min-h-11 sm:min-h-9';

export function ControlTv({ pantalla }: { pantalla: PantallaTv }) {
  const [estado, setEstado] = useState<EstadoTv | null | undefined>(undefined);
  const [activas, setActivas] = useState<VistaTv[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    const [e, v] = await Promise.all([estadoTv(pantalla.id), vistasPantalla(pantalla.id)]);
    if (e.ok) setEstado(e.datos);
    else setError(e.error);
    if (v.ok) setActivas(v.datos.filter((x) => x.activa && x.guardada).map((x) => x.vista));
  }, [pantalla.id]);

  useEffect(() => {
    let vigente = true;
    const leer = () => {
      if (vigente && document.visibilityState === 'visible') void cargar();
    };
    leer();
    const temporizador = window.setInterval(leer, REFRESCO_MS);
    return () => {
      vigente = false;
      window.clearInterval(temporizador);
    };
  }, [cargar]);

  const ejecutar = async (accion: () => Promise<{ ok: boolean; error?: string }>) => {
    setOcupado(true);
    const r = await accion();
    setOcupado(false);
    if (!r.ok) setError(r.error ?? 'No se pudo completar la acción.');
    else setError(null);
    await cargar();
  };
  const orden = (accion: AccionTv, vista: VistaTv | null = null) => void ejecutar(() => ordenTv(pantalla.codigo, accion, vista));
  const ajuste = (a: AjustesTv) => void ejecutar(() => ajustarTv(pantalla.codigo, a));

  if (estado === undefined) return error ? <AvisoError texto={error} /> : <Vacio>Cargando…</Vacio>;
  const enPausa = pausaVigente(estado);

  return (
    <div className="space-y-3">
      <AvisoError texto={error} />
      {!pantalla.activa && <p className="text-xs text-muted-foreground">Esta pantalla está marcada como inactiva.</p>}
      <Seccion
        titulo={`${pantalla.codigo} · ${pantalla.nombre}`}
        extra={
          <Etiqueta className={enPausa ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300' : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'}>
            {enPausa ? `En pausa hasta ${fechaHora(estado?.pausa_hasta)}` : 'Rotando'}
          </Etiqueta>
        }
      >
        <div className="space-y-3 p-3">
          <p className="text-sm">
            Mostrando ahora: <span className="font-semibold">{estado?.vista_actual ? NOMBRE_VISTA[estado.vista_actual] : 'todavía sin datos'}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" className={BOTON} disabled={ocupado} onClick={() => orden('anterior')}>
              <ChevronLeft className="size-4" /> Anterior
            </Button>
            {enPausa ? (
              <Button type="button" className={BOTON} disabled={ocupado} onClick={() => orden('play')}>
                <Play className="size-4" /> Reanudar
              </Button>
            ) : (
              <Button type="button" className={BOTON} disabled={ocupado} onClick={() => orden('pausa')}>
                <Pause className="size-4" /> Pausar
              </Button>
            )}
            <Button type="button" variant="outline" className={BOTON} disabled={ocupado} onClick={() => orden('siguiente')}>
              Siguiente <ChevronRight className="size-4" />
            </Button>
          </div>
          {activas.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">Ir a una vista</p>
              <div className="flex flex-wrap gap-1.5">
                {activas.map((v) => (
                  <Button
                    key={v}
                    type="button"
                    size="sm"
                    variant={estado?.vista_actual === v ? 'default' : 'outline'}
                    aria-pressed={estado?.vista_actual === v}
                    className="min-h-11 sm:min-h-8"
                    disabled={ocupado}
                    onClick={() => orden('ir_a', v)}
                  >
                    {NOMBRE_VISTA[v]}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">La TV no tiene vistas activas. Actívalas en la pestaña Vistas.</p>
          )}
        </div>
      </Seccion>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Seccion titulo="Tema">
          <div className="flex flex-wrap gap-2 p-3">
            <Button
              type="button"
              variant={estado?.tema !== 'oscuro' ? 'default' : 'outline'}
              aria-pressed={estado?.tema !== 'oscuro'}
              className={BOTON}
              disabled={ocupado || !estado}
              onClick={() => ajuste({ tema: 'claro' })}
            >
              <Sun className="size-4" /> Claro
            </Button>
            <Button
              type="button"
              variant={estado?.tema === 'oscuro' ? 'default' : 'outline'}
              aria-pressed={estado?.tema === 'oscuro'}
              className={BOTON}
              disabled={ocupado || !estado}
              onClick={() => ajuste({ tema: 'oscuro' })}
            >
              <Moon className="size-4" /> Oscuro
            </Button>
          </div>
        </Seccion>
        <Musica estado={estado} ocupado={ocupado} onAjuste={ajuste} />
      </div>
      {!estado && <p className="text-xs text-muted-foreground">El tema y la música se activan después de la primera orden a la TV (por ejemplo, Pausar o Siguiente).</p>}
    </div>
  );
}

function Musica({ estado, ocupado, onAjuste }: { estado: EstadoTv | null; ocupado: boolean; onAjuste: (a: AjustesTv) => void }) {
  const [lista, setLista] = useState(estado?.musica_lista ?? '');
  const sonando = !!estado?.musica_sonando;
  return (
    <Seccion titulo="Música" extra={<Etiqueta>{sonando ? 'Sonando' : 'Detenida'}</Etiqueta>}>
      <div className="space-y-2 p-3">
        <Label htmlFor="musica_lista">Lista de reproducción (enlace)</Label>
        <div className="flex flex-wrap gap-2">
          <Input
            id="musica_lista"
            value={lista}
            maxLength={200}
            placeholder="https://…"
            onChange={(e) => setLista(e.target.value)}
            className="min-h-11 min-w-0 flex-1 sm:min-h-9"
            disabled={!estado}
          />
          <Button type="button" variant="outline" className={BOTON} disabled={ocupado || !estado} onClick={() => onAjuste({ musica_lista: lista.trim() || null })}>
            Guardar lista
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" className={BOTON} disabled={ocupado || !estado} onClick={() => onAjuste({ musica_sonando: !sonando })}>
            <Music className="size-4" /> {sonando ? 'Detener' : 'Reproducir'}
          </Button>
          <Button type="button" variant="outline" className={BOTON} disabled={ocupado || !estado || !sonando} onClick={() => onAjuste({ saltar: true })}>
            <SkipForward className="size-4" /> Siguiente canción
          </Button>
        </div>
      </div>
    </Seccion>
  );
}
