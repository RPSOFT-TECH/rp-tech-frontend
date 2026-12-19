'use client';

// Configuración de SIMON (simon_configuracion): fuente de los servicios,
// minutos de pausa, textos de la TV y la vista previa. La cambia gerencia;
// coordinación la ve. Mismo patrón de filas que Parámetros de Administración.

import { useEffect, useState, type ReactNode } from 'react';
import { ExternalLink, MonitorPlay, RefreshCw, Settings2, Type } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Segmentado } from '@/components/ui/segmentado';
import { AvisoError, Chip, Esqueleto, EstadoVacio, Panel } from '@/components/panel';
import { configuracionTv, guardarConfiguracionTv, type ConfiguracionTv as Config } from '@/lib/datos/simon';

export function ConfiguracionTv({ esGerencia }: { esGerencia: boolean }) {
  const [c, setC] = useState<Config | null | undefined>(undefined);
  const [original, setOriginal] = useState<Config | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);

  useEffect(() => {
    configuracionTv().then((r) => {
      if (r.ok) {
        setC(r.datos);
        setOriginal(r.datos);
      } else {
        setError(r.error);
      }
    });
  }, []);

  if (c === undefined) return error ? <AvisoError texto={error} /> : <Esqueleto filas={5} />;
  if (c === null)
    return <EstadoVacio icono={<Settings2 />} titulo="SIMON aún no tiene configuración" descripcion="Se crea sola cuando la empresa empieza a usar la TV." />;
  const cambiar = (x: Partial<Config>) => {
    setGuardado(false);
    setC({ ...c, ...x });
  };
  const sucio = JSON.stringify(c) !== JSON.stringify(original);

  return (
    <div className="space-y-4">
      {!esGerencia && <Chip tono="info">Solo lectura: la configuración la cambia gerencia.</Chip>}
      <Panel titulo="Servicios y pausa" icono={<Settings2 />} descripcion="De dónde salen los servicios y cuánto dura una pausa manual." sinRelleno>
        <Fila titulo="Fuente de los servicios" ayuda="Una TV puede pedir otra en su despliegue; esta es la de la empresa.">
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
        </Fila>
        <Fila titulo="Auto-reanudación" ayuda="Minutos que la TV queda en pausa antes de seguir sola (1 a 240).">
          <div className="flex items-center gap-2">
            <Input
              id="tv_pausa"
              aria-label="Minutos de pausa"
              type="number"
              inputMode="numeric"
              min={1}
              max={240}
              disabled={!esGerencia}
              value={Number.isFinite(c.minutos_pausa) ? c.minutos_pausa : ''}
              onChange={(e) => cambiar({ minutos_pausa: Number.parseInt(e.target.value, 10) })}
              className="min-h-11 w-24 sm:min-h-9"
            />
            <span className="text-sm text-muted-foreground">minutos</span>
          </div>
        </Fila>
      </Panel>
      <Panel titulo="Textos de la TV" icono={<Type />} sinRelleno>
        <Fila titulo="Texto de la meta" ayuda="Frase corta debajo de la meta del mes.">
          <Texto id="tv_meta" nombre="Texto de la meta" max={120} valor={c.meta_texto} activo={esGerencia} onCambiar={(v) => cambiar({ meta_texto: v })} />
        </Fila>
        <Fila titulo='Título de "disponible"' ayuda="Cuando un técnico queda libre.">
          <Texto
            id="tv_disp_titulo"
            nombre="Título de disponible"
            max={120}
            valor={c.disponible_titulo}
            activo={esGerencia}
            onCambiar={(v) => cambiar({ disponible_titulo: v })}
          />
        </Fila>
        <Fila titulo='Requisito de "disponible"' ayuda="Qué debe hacer el técnico antes de salir.">
          <Texto
            id="tv_disp_req"
            nombre="Requisito de disponible"
            max={200}
            valor={c.disponible_requisito}
            activo={esGerencia}
            onCambiar={(v) => cambiar({ disponible_requisito: v })}
          />
        </Fila>
        <Fila titulo="Dirección de la vista previa" ayuda="Enlace https de la TV para verla aquí abajo.">
          <Texto
            id="tv_url_previa"
            nombre="Dirección de la vista previa"
            max={500}
            valor={c.url_vista_previa}
            activo={esGerencia}
            onCambiar={(v) => cambiar({ url_vista_previa: v })}
            placeholder="https://…"
          />
        </Fila>
      </Panel>
      {esGerencia && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <AvisoError texto={error} />
          {guardado && !sucio && <span className="text-sm text-emerald-700 dark:text-emerald-400">Guardado.</span>}
          {sucio && (
            <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" onClick={() => original && setC(original)}>
              Descartar
            </Button>
          )}
          <Button
            type="button"
            className="min-h-11 sm:min-h-9"
            disabled={guardando || !sucio}
            onClick={async () => {
              setGuardando(true);
              const r = await guardarConfiguracionTv(c);
              setGuardando(false);
              if (r.ok) {
                setError(null);
                setGuardado(true);
                setOriginal(c);
              } else {
                setError(r.error);
              }
            }}
          >
            {guardando ? 'Guardando…' : 'Guardar configuración'}
          </Button>
        </div>
      )}
      <VistaPrevia url={original?.url_vista_previa ?? null} />
    </div>
  );
}

function Fila({ titulo, ayuda, children }: { titulo: string; ayuda: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-2 border-b border-border px-4 py-3 last:border-b-0 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:items-center md:gap-6">
      <div>
        <p className="text-sm font-semibold">{titulo}</p>
        <p className="text-xs text-muted-foreground">{ayuda}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Texto({
  id,
  nombre,
  max,
  valor,
  activo,
  onCambiar,
  placeholder,
}: {
  id: string;
  nombre: string;
  max: number;
  valor: string | null;
  activo: boolean;
  onCambiar: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <Input
      id={id}
      aria-label={nombre}
      value={valor ?? ''}
      maxLength={max}
      disabled={!activo}
      placeholder={placeholder}
      onChange={(e) => onCambiar(e.target.value)}
      className="min-h-11 sm:min-h-9"
    />
  );
}

function VistaPrevia({ url }: { url: string | null }) {
  const [recarga, setRecarga] = useState(0);
  return (
    <Panel
      titulo="Vista previa de la TV"
      icono={<MonitorPlay />}
      sinRelleno
      acciones={
        url ? (
          <>
            <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" onClick={() => setRecarga((n) => n + 1)}>
              <RefreshCw className="size-4" /> Recargar
            </Button>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors duration-150 hover:bg-primary/90 sm:min-h-9"
            >
              <ExternalLink className="size-4" /> Abrir TV en vivo
            </a>
          </>
        ) : null
      }
    >
      {url ? (
        <iframe
          key={`${url}-${recarga}`}
          title="Vista previa de la TV"
          src={url}
          className="aspect-video w-full bg-muted"
          loading="lazy"
          sandbox="allow-scripts allow-same-origin"
        />
      ) : (
        <EstadoVacio icono={<MonitorPlay />} titulo="Sin dirección de vista previa" descripcion="Gerencia la pone arriba, en Textos de la TV." />
      )}
    </Panel>
  );
}
