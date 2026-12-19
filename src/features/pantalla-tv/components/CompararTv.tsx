'use client';

// Comparar fuentes (simon_comparar_fuentes): lo que trae RP-TECH contra lo
// cargado a mano para un día. Sirve para dejar de usar los manuales cuando
// todo ya está en RP-TECH.

import { useEffect, useState } from 'react';
import { SelectorFecha } from '@/components/ui/selector-fecha';
import { hoyLima } from '@/lib/datos/actions';
import { AlertTriangle, CheckCircle2, Database, Hand } from 'lucide-react';
import { AvisoError, Chip, Esqueleto, FranjaEstado, Panel, fechaCorta, type Tono } from '@/components/panel';
import { compararFuentes, type Comparacion, type ItemComparado, type PantallaTv } from '@/lib/datos/simon';

export function CompararTv({ pantalla }: { pantalla: PantallaTv }) {
  const [fecha, setFecha] = useState(hoyLima());
  const [datos, setDatos] = useState<Comparacion | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    compararFuentes(pantalla.codigo, fecha).then((r) => {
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
  }, [pantalla.codigo, fecha]);

  const r = datos?.resumen;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-44">
          <SelectorFecha id="fecha_comparar" label="Día a comparar" value={fecha} onChange={(v) => v && setFecha(v)} />
        </div>
        {datos && (
          <Chip
            tono={datos.iguales ? 'exito' : 'alerta'}
            icono={datos.iguales ? <CheckCircle2 className="size-3.5" /> : <AlertTriangle className="size-3.5" />}
          >
            {datos.iguales ? 'Las dos fuentes coinciden' : 'Hay diferencias entre las fuentes'}
          </Chip>
        )}
      </div>
      <AvisoError texto={error} />
      {!datos || !r ? (
        !error && <Esqueleto filas={4} />
      ) : (
        <>
          <FranjaEstado
            titulo={
              <>
                <Database />
                <span>Comparar fuentes</span>
              </>
            }
            datos={[
              {
                etiqueta: 'En RP-TECH',
                valor: r.rptech,
                detalle: 'Casos del día',
                icono: <Database />,
              },
              {
                etiqueta: 'Manuales',
                valor: r.manuales,
                detalle: 'Cargados a mano',
                icono: <Hand />,
              },
              {
                etiqueta: 'Coinciden',
                valor: r.coinciden,
                detalle: `${r.con_diferencias} con datos distintos`,
                icono: <CheckCircle2 />,
                tono: 'exito',
              },
              {
                etiqueta: 'Sin pareja',
                valor: r.faltan_en_rptech + r.solo_en_rptech,
                detalle: `${r.faltan_en_rptech} faltan en RP-TECH`,
                icono: <AlertTriangle />,
                tono: r.faltan_en_rptech + r.solo_en_rptech > 0 ? 'alerta' : 'neutro',
              },
            ]}
          />
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
            <Lista titulo="Faltan en RP-TECH" ayuda="Cargados a mano que no tienen caso. Créalos en Casos." items={datos.faltan_en_rptech} tono="alerta" />
            <Lista
              titulo="Solo en RP-TECH"
              ayuda="Casos sin servicio manual. Es lo esperado si ya no usan manuales."
              items={datos.solo_en_rptech}
              tono="info"
            />
            <Lista titulo="Coinciden" ayuda="Están en las dos fuentes; se marca lo que difiere." items={datos.coinciden} tono="exito" />
          </div>
        </>
      )}
    </div>
  );
}

function Lista({ titulo, ayuda, items, tono }: { titulo: string; ayuda: string; items: ItemComparado[]; tono: Tono }) {
  return (
    <Panel titulo={titulo} descripcion={ayuda} acciones={<Chip tono={tono}>{items.length}</Chip>} sinRelleno>
      {items.length === 0 ? (
        <p className="px-4 py-5 text-center text-xs text-muted-foreground">Ninguno.</p>
      ) : (
        <ul>
          {items.map((it, i) => (
            <li key={`${it.cliente}-${it.numero_orden ?? i}`} className="space-y-1 border-b border-border px-4 py-2.5 text-sm last:border-b-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold">{it.cliente ?? 'Sin cliente'}</span>
                {it.numero_orden && <Chip tono="primario">{it.numero_orden}</Chip>}
              </div>
              <p className="text-xs text-muted-foreground">
                {[it.fecha ? fechaCorta(String(it.fecha)) : null, it.estado_texto].filter(Boolean).join(' · ') || '—'}
              </p>
              {it.diferencias && it.diferencias.length > 0 && <Chip tono="alerta">Distinto: {it.diferencias.join(', ')}</Chip>}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
