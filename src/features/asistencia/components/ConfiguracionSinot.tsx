'use client';

// Configuración de SINOT (SINOT-S1-T12): periodo de conteo, reglas por vez,
// hora y modo de envío, proveedor de WhatsApp, números de prueba, plantillas
// (con su nombre en Meta) y numeración.
// La cambia gerencia; coordinación la ve.

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CustomSelect } from '@/components/ui/custom-select';
import { Segmentado } from '@/components/ui/segmentado';
import {
  MAX_DESTINOS_PRUEBA,
  ajustes,
  guardarAjustes,
  normalizarTelefono,
  type AjustesSinot,
  type ConfiguracionSinot,
  type PlantillaSinot,
  type ReglaSinot,
} from '@/lib/datos/sinot';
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
  const [nuevoDestino, setNuevoDestino] = useState('');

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
  const cambiarPlantilla = (id: string, c: Partial<PlantillaSinot>) => {
    setGuardado(false);
    setDatos({ ...datos, plantillas: datos.plantillas.map((x) => (x.id === id ? { ...x, ...c } : x)) });
  };
  const agregarDestino = () => {
    if (!cfg) return;
    const telefono = normalizarTelefono(nuevoDestino);
    if (!telefono) {
      setError('Escribe el número con código de país, por ejemplo 51987654321.');
      return;
    }
    if (cfg.whatsapp_destinos_prueba.includes(telefono)) {
      setNuevoDestino('');
      return;
    }
    setError(null);
    setNuevoDestino('');
    cambiar({ whatsapp_destinos_prueba: [...cfg.whatsapp_destinos_prueba, telefono] });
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

      {cfg && (
        <Seccion titulo="WhatsApp">
          <div className="space-y-3 p-3 text-sm">
            <label className="flex min-h-11 items-center gap-2 sm:min-h-0">
              <input
                type="checkbox"
                className="size-4"
                disabled={!esGerencia}
                checked={cfg.whatsapp_modo_prueba}
                onChange={(e) => cambiar({ whatsapp_modo_prueba: e.target.checked })}
              />
              Usar el número de prueba de Meta (solo envía a los números de abajo)
            </label>
            <div className="space-y-1.5">
              <Label htmlFor="sinot_destino">
                Números de prueba ({cfg.whatsapp_destinos_prueba.length} de {MAX_DESTINOS_PRUEBA})
              </Label>
              <ul className="flex flex-wrap gap-1.5">
                {cfg.whatsapp_destinos_prueba.map((t) => (
                  <li key={t} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 font-mono text-xs">
                    {t}
                    {esGerencia && (
                      <button
                        type="button"
                        className="min-h-6 px-1 text-muted-foreground hover:text-destructive"
                        aria-label={`Quitar ${t}`}
                        onClick={() => cambiar({ whatsapp_destinos_prueba: cfg.whatsapp_destinos_prueba.filter((x) => x !== t) })}
                      >
                        ×
                      </button>
                    )}
                  </li>
                ))}
                {cfg.whatsapp_destinos_prueba.length === 0 && <li className="text-xs text-muted-foreground">Ninguno.</li>}
              </ul>
              {esGerencia && cfg.whatsapp_destinos_prueba.length < MAX_DESTINOS_PRUEBA && (
                <div className="flex flex-wrap gap-2">
                  <Input
                    id="sinot_destino"
                    inputMode="tel"
                    placeholder="51987654321"
                    value={nuevoDestino}
                    maxLength={20}
                    onChange={(e) => setNuevoDestino(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        agregarDestino();
                      }
                    }}
                    className="min-h-11 w-44 font-mono"
                  />
                  <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" onClick={agregarDestino}>
                    Agregar
                  </Button>
                </div>
              )}
              <p className="text-[11px] text-muted-foreground">
                Deben ser los mismos números registrados en Meta. Las claves de la API se guardan en Supabase, no aquí.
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
                onChange={(e) => cambiarPlantilla(p.id, { texto_plantilla: e.target.value })}
              />
              <div className="flex flex-wrap items-end gap-2">
                <div className="space-y-1">
                  <Label htmlFor={`meta_${p.tipo}`} className="text-[11px] text-muted-foreground">
                    Nombre en Meta
                  </Label>
                  <Input
                    id={`meta_${p.tipo}`}
                    disabled={!esGerencia}
                    placeholder={`sinot_${p.tipo}`}
                    value={p.plantilla_meta_nombre ?? ''}
                    maxLength={120}
                    onChange={(e) => cambiarPlantilla(p.id, { plantilla_meta_nombre: e.target.value })}
                    className="min-h-11 w-56 font-mono sm:min-h-9"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`idioma_${p.tipo}`} className="text-[11px] text-muted-foreground">
                    Idioma
                  </Label>
                  <Input
                    id={`idioma_${p.tipo}`}
                    disabled={!esGerencia}
                    placeholder="es_PE"
                    value={p.plantilla_meta_idioma ?? ''}
                    maxLength={10}
                    onChange={(e) => cambiarPlantilla(p.id, { plantilla_meta_idioma: e.target.value })}
                    className="min-h-11 w-24 font-mono sm:min-h-9"
                  />
                </div>
              </div>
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
