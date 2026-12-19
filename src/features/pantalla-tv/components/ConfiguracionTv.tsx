'use client';

// Configuración de SIMON (simon_configuracion): fuente de los servicios,
// minutos de pausa, textos de la TV y dirección de la vista previa.
// La cambia gerencia; coordinación la ve.

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Segmentado } from '@/components/ui/segmentado';
import { AvisoError, Seccion, Vacio } from '@/components/panel';
import { configuracionTv, guardarConfiguracionTv, type ConfiguracionTv as Config } from '@/lib/datos/simon';

export function ConfiguracionTv({ esGerencia }: { esGerencia: boolean }) {
  const [c, setC] = useState<Config | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);

  useEffect(() => {
    configuracionTv().then((r) => (r.ok ? setC(r.datos) : setError(r.error)));
  }, []);

  if (c === undefined) return error ? <AvisoError texto={error} /> : <Vacio>Cargando…</Vacio>;
  if (c === null) return <Vacio>SIMON todavía no tiene configuración para esta empresa.</Vacio>;
  const cambiar = (x: Partial<Config>) => {
    setGuardado(false);
    setC({ ...c, ...x });
  };

  return (
    <div className="space-y-3">
      {!esGerencia && <p className="text-xs text-muted-foreground">Solo gerencia cambia la configuración de la TV.</p>}
      <Seccion titulo="Servicios y pausa">
        <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>De dónde salen los servicios</Label>
            <Segmentado
              ariaLabel="Fuente de los servicios"
              disabled={!esGerencia}
              value={c.fuente_servicios}
              onChange={(v) => cambiar({ fuente_servicios: v })}
              opciones={[
                { value: 'rptech', label: 'RP-TECH' },
                { value: 'ambas', label: 'Ambas' },
                { value: 'manual', label: 'Manuales' },
              ]}
            />
            <p className="text-[11px] text-muted-foreground">Una TV puede pedir otra fuente en su despliegue; esta es la de la empresa.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tv_pausa">Minutos de pausa antes de seguir rotando</Label>
            <Input
              id="tv_pausa"
              type="number"
              inputMode="numeric"
              min={1}
              max={240}
              disabled={!esGerencia}
              value={Number.isFinite(c.minutos_pausa) ? c.minutos_pausa : ''}
              onChange={(e) => cambiar({ minutos_pausa: Number.parseInt(e.target.value, 10) })}
              className="min-h-11 w-28"
            />
          </div>
        </div>
      </Seccion>
      <Seccion titulo="Textos de la TV">
        <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2">
          <Campo id="tv_meta" etiqueta="Texto de la meta" max={120} valor={c.meta_texto} activo={esGerencia} onCambiar={(v) => cambiar({ meta_texto: v })} />
          <Campo id="tv_disp_titulo" etiqueta='Título de "disponible"' max={120} valor={c.disponible_titulo} activo={esGerencia} onCambiar={(v) => cambiar({ disponible_titulo: v })} />
          <Campo
            id="tv_disp_req"
            etiqueta='Requisito de "disponible"'
            max={200}
            valor={c.disponible_requisito}
            activo={esGerencia}
            onCambiar={(v) => cambiar({ disponible_requisito: v })}
          />
          <Campo
            id="tv_url_previa"
            etiqueta="Dirección de la vista previa (https)"
            max={500}
            valor={c.url_vista_previa}
            activo={esGerencia}
            onCambiar={(v) => cambiar({ url_vista_previa: v })}
          />
        </div>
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
              const r = await guardarConfiguracionTv(c);
              setGuardando(false);
              if (r.ok) {
                setError(null);
                setGuardado(true);
              } else {
                setError(r.error);
              }
            }}
          >
            {guardando ? 'Guardando…' : 'Guardar configuración'}
          </Button>
          {guardado && <span className="text-sm text-emerald-700 dark:text-emerald-400">Guardado.</span>}
        </div>
      )}
    </div>
  );
}

function Campo({ id, etiqueta, max, valor, activo, onCambiar }: { id: string; etiqueta: string; max: number; valor: string | null; activo: boolean; onCambiar: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input id={id} value={valor ?? ''} maxLength={max} disabled={!activo} onChange={(e) => onCambiar(e.target.value)} className="min-h-11" />
    </div>
  );
}
