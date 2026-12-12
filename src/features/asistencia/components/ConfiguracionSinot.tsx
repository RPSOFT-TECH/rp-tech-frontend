'use client';

// Configuración de SINOT (SINOT-S1-T12): periodo de conteo, reglas por vez,
// hora y modo de envío, proveedor de WhatsApp, plantillas y numeración.
// La cambia gerencia; coordinación la ve.

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CustomSelect } from '@/components/ui/custom-select';
import { Segmentado } from '@/components/ui/segmentado';
import { ajustes, guardarAjustes, type AjustesSinot, type ConfiguracionSinot, type ReglaSinot } from '@/lib/datos/sinot';
import { AvisoError, Seccion, TIPO_MENSAJE, Vacio } from './comun';

const ACCIONES = [
  { value: 'aviso', label: 'Aviso' },
  { value: 'advertencia', label: 'Advertencia' },
  { value: 'memorandum', label: 'Memorándum' },
];

export function ConfiguracionSinot({ esGerencia }: { esGerencia: boolean }) {
  const [datos, setDatos] = useState<AjustesSinot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let vigente = true;
    ajustes().then((r) => {
      if (!vigente) return;
      if (r.ok) setDatos(r.datos);
      else setError(r.error);
    });
    return () => {
      vigente = false;
    };
  }, []);

  if (!datos) return error ? <AvisoError texto={error} /> : <Vacio>Cargando…</Vacio>;
  const cfg = datos.configuracion;
  const cambiar = (c: Partial<ConfiguracionSinot>) => {
    setGuardado(false);
    setDatos({ ...datos, configuracion: cfg ? { ...cfg, ...c } : cfg });
  };
  const cambiarRegla = (id: string, accion: ReglaSinot['accion']) => {
    setGuardado(false);
    setDatos({
      ...datos,
      reglas: datos.reglas.map((r) => (r.id === id ? { ...r, accion } : r)),
    });
  };

  return (
    <div className="space-y-3">
      {!esGerencia && <p className="text-xs text-muted-foreground">Solo gerencia cambia la configuración.</p>}
      {!cfg ? (
        <Vacio>La configuración se crea al procesar el primer día de asistencia.</Vacio>
      ) : (
        <Seccion titulo="Conteo y envío">
          <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Periodo de conteo</Label>
              <Segmentado
                ariaLabel="Periodo de conteo"
                disabled={!esGerencia}
                value={cfg.periodo_conteo}
                onChange={(v) => cambiar({ periodo_conteo: v })}
                opciones={[
                  { value: 'mes', label: 'Mes' },
                  { value: 'semana', label: 'Semana' },
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Modo de envío</Label>
              <Segmentado
                ariaLabel="Modo de envío"
                disabled={!esGerencia}
                value={cfg.modo_envio}
                onChange={(v) => cambiar({ modo_envio: v })}
                opciones={[
                  { value: 'revision', label: 'Revisión' },
                  { value: 'automatico', label: 'Automático' },
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sinot_hora_envio">Hora de envío</Label>
              <Input
                id="sinot_hora_envio"
                type="time"
                disabled={!esGerencia}
                value={cfg.hora_envio}
                onChange={(e) => cambiar({ hora_envio: e.target.value })}
                className="min-h-11 w-32"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Proveedor de WhatsApp</Label>
              <Segmentado
                ariaLabel="Proveedor de WhatsApp"
                disabled={!esGerencia}
                value={cfg.proveedor_whatsapp}
                onChange={(v) => cambiar({ proveedor_whatsapp: v })}
                opciones={[
                  { value: 'manual', label: 'Manual' },
                  { value: 'api_meta', label: 'API de Meta' },
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sinot_formato">Numeración del memorándum</Label>
              <Input
                id="sinot_formato"
                disabled={!esGerencia}
                value={cfg.formato_numeracion}
                maxLength={40}
                onChange={(e) => cambiar({ formato_numeracion: e.target.value })}
                className="min-h-11 w-56 font-mono"
              />
              <p className="text-[11px] text-muted-foreground">
                {'{AAAA}'} año, {'{NNNN}'} correlativo.
              </p>
            </div>
          </div>
        </Seccion>
      )}

      <Seccion titulo="Acción según la vez en el periodo">
        <div className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-4">
          {datos.reglas.map((r) => (
            <div key={r.id} className="space-y-1.5">
              <Label htmlFor={`regla_${r.vez}`}>{r.vez === 4 ? '4.ª o más' : `${r.vez}.ª vez`}</Label>
              <CustomSelect
                id={`regla_${r.vez}`}
                disabled={!esGerencia}
                value={r.accion}
                onChange={(v) => cambiarRegla(r.id, v as ReglaSinot['accion'])}
                options={ACCIONES}
              />
            </div>
          ))}
        </div>
      </Seccion>

      <Seccion titulo="Plantillas de mensaje">
        <div className="space-y-3 p-3">
          <p className="text-[11px] text-muted-foreground">
            Variables: {'{nombre}'}, {'{fecha}'}, {'{hora}'}, {'{minutos}'}, {'{tramo}'}, {'{vez}'}, {'{periodo}'}, {'{numero}'}; en la corrección, {'{motivo}'}{' '}
            y {'{conteo}'}.
          </p>
          {datos.plantillas.map((p) => (
            <div key={p.id} className="space-y-1.5">
              <Label htmlFor={`plantilla_${p.tipo}`}>{TIPO_MENSAJE[p.tipo]}</Label>
              <Textarea
                id={`plantilla_${p.tipo}`}
                disabled={!esGerencia}
                rows={3}
                value={p.texto_plantilla}
                onChange={(e) => {
                  setGuardado(false);
                  setDatos({
                    ...datos,
                    plantillas: datos.plantillas.map((x) => (x.id === p.id ? { ...x, texto_plantilla: e.target.value } : x)),
                  });
                }}
              />
            </div>
          ))}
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
              const r = await guardarAjustes(datos);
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
