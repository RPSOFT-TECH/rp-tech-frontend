'use client';

// Comparar fuentes (simon_comparar_fuentes): lo que trae RP-TECH contra lo
// cargado a mano para un día. Sirve para dejar de usar los manuales cuando
// todo ya está en RP-TECH.

import { useEffect, useState } from 'react';
import { SelectorFecha } from '@/components/ui/selector-fecha';
import { hoyLima } from '@/lib/datos/actions';
import { AvisoError, Etiqueta, Seccion, Vacio, fechaCorta } from '@/components/panel';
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
    <div className="space-y-3">
      <div className="w-44">
        <SelectorFecha id="fecha_comparar" label="Día" value={fecha} onChange={(v) => v && setFecha(v)} />
      </div>
      <AvisoError texto={error} />
      {!datos || !r ? (
        !error && <Vacio>Cargando…</Vacio>
      ) : (
        <>
          <p className="text-sm">
            {datos.iguales ? (
              <Etiqueta className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">Las dos fuentes coinciden</Etiqueta>
            ) : (
              <Etiqueta className="bg-amber-500/15 text-amber-800 dark:text-amber-300">Hay diferencias</Etiqueta>
            )}
            <span className="ml-2 text-muted-foreground">
              RP-TECH {r.rptech} · manuales {r.manuales} · coinciden {r.coinciden}
              {r.con_diferencias > 0 && ` (${r.con_diferencias} con datos distintos)`}
            </span>
          </p>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            <Lista titulo={`Faltan en RP-TECH (${r.faltan_en_rptech})`} ayuda="Cargados a mano que no tienen caso." items={datos.faltan_en_rptech} />
            <Lista titulo={`Solo en RP-TECH (${r.solo_en_rptech})`} ayuda="Casos que no tienen servicio manual." items={datos.solo_en_rptech} />
            <Lista titulo={`Coinciden (${r.coinciden})`} ayuda="Están en las dos; se marcan las diferencias." items={datos.coinciden} />
          </div>
        </>
      )}
    </div>
  );
}

function Lista({ titulo, ayuda, items }: { titulo: string; ayuda: string; items: ItemComparado[] }) {
  return (
    <Seccion titulo={titulo}>
      <p className="border-b border-border px-3 py-1.5 text-[11px] text-muted-foreground">{ayuda}</p>
      {items.length === 0 ? (
        <Vacio>Ninguno.</Vacio>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((it, i) => (
            <li key={`${it.cliente}-${it.numero_orden ?? i}`} className="space-y-0.5 px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold">{it.cliente ?? 'Sin cliente'}</span>
                {it.numero_orden && <Etiqueta className="bg-primary/10 text-primary">{it.numero_orden}</Etiqueta>}
              </div>
              <p className="text-muted-foreground">{[it.fecha ? fechaCorta(String(it.fecha)) : null, it.estado_texto].filter(Boolean).join(' · ')}</p>
              {it.diferencias && it.diferencias.length > 0 && <p className="text-amber-700 dark:text-amber-400">Distinto: {it.diferencias.join(', ')}</p>}
            </li>
          ))}
        </ul>
      )}
    </Seccion>
  );
}
