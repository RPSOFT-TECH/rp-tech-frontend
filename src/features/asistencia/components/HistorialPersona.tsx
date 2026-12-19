'use client';

// Historial por persona (SINOT-S1-T12): tardanzas, mensajes y memorándums.

import { useEffect, useState } from 'react';
import { CustomSelect } from '@/components/ui/custom-select';
import { Label } from '@/components/ui/label';
import { hoyLima, sumarDias } from '@/lib/datos/actions';
import { historial, personas as leerPersonas, type HistorialSinot, type PersonaSinot } from '@/lib/datos/sinot';
import { AvisoError, ESTADO_MEMORANDUM, ESTADO_MENSAJE, Etiqueta, Seccion, TIPO_MENSAJE, Vacio, fechaHora } from './comun';
import { TablaTardanzas } from './BandejaDia';

const RANGOS = [
  { value: '31', label: 'Último mes' },
  { value: '92', label: 'Últimos 3 meses' },
  { value: '366', label: 'Último año' },
];

export function HistorialPersona() {
  const [lista, setLista] = useState<PersonaSinot[]>([]);
  const [personaId, setPersonaId] = useState('');
  const [dias, setDias] = useState('92');
  const [datos, setDatos] = useState<{
    clave: string;
    valor: HistorialSinot;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const clave = `${personaId}|${dias}`;

  useEffect(() => {
    let vigente = true;
    leerPersonas().then((filas) => {
      if (vigente) setLista(filas);
    });
    return () => {
      vigente = false;
    };
  }, []);

  useEffect(() => {
    if (!personaId) return;
    let vigente = true;
    historial(personaId, sumarDias(hoyLima(), -Number(dias))).then((r) => {
      if (!vigente) return;
      if (r.ok) {
        setDatos({ clave: `${personaId}|${dias}`, valor: r.datos });
        setError(null);
      } else {
        setError(r.error);
      }
    });
    return () => {
      vigente = false;
    };
  }, [personaId, dias]);

  const actual = datos?.clave === clave ? datos.valor : null;
  const persona = lista.find((p) => p.id === personaId);
  const cuentan = actual?.tardanzas.filter((t) => t.vez !== null && (t.estado === 'vigente' || t.estado === 'autorizada')).length ?? 0;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,22rem)_12rem]">
        <div className="space-y-1.5">
          <Label htmlFor="historial_persona">Persona</Label>
          <CustomSelect
            id="historial_persona"
            value={personaId}
            onChange={setPersonaId}
            placeholder="Elige a la persona"
            options={lista.map((p) => ({
              value: p.id,
              label: p.aplica_reglamento ? p.nombre : `${p.nombre} (no aplica reglamento)`,
            }))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="historial_rango">Desde</Label>
          <CustomSelect id="historial_rango" value={dias} onChange={setDias} options={RANGOS} />
        </div>
      </div>

      <AvisoError texto={error} />

      {!personaId ? (
        <div className="rounded-xl border border-dashed border-input p-8 text-center text-sm text-muted-foreground">
          Elige a una persona para ver sus tardanzas, mensajes y memorándums.
        </div>
      ) : !actual ? (
        <Vacio>Cargando…</Vacio>
      ) : (
        <>
          <p className="text-sm">
            <span className="font-semibold">{persona?.nombre}</span>
            {persona?.cargo && <span className="text-muted-foreground"> · {persona.cargo}</span>}
            <span className="text-muted-foreground">
              {' '}
              · {actual.tardanzas.length} tardanzas en el rango, {cuentan} cuentan ·{' '}
              {actual.memorandums.filter((m) => !['anulado', 'sin_efecto'].includes(m.estado)).length} memorándums acumulados
            </span>
          </p>
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_24rem]">
            <Seccion titulo="Tardanzas">
              {actual.tardanzas.length === 0 ? <Vacio>Sin tardanzas en este rango.</Vacio> : <TablaTardanzas filas={actual.tardanzas} conFecha />}
            </Seccion>
            <div className="space-y-3">
              <Seccion titulo="Memorándums">
                {actual.memorandums.length === 0 ? (
                  <Vacio>Sin memorándums.</Vacio>
                ) : (
                  <ul className="divide-y divide-border text-xs">
                    {actual.memorandums.map((m) => (
                      <li key={m.id} className="flex items-center justify-between gap-2 px-3 py-2">
                        <span>
                          <span className="font-mono font-semibold">{m.numero}</span>
                          <span className="text-muted-foreground"> · {m.periodo}</span>
                        </span>
                        <Etiqueta>{ESTADO_MEMORANDUM[m.estado]}</Etiqueta>
                      </li>
                    ))}
                  </ul>
                )}
              </Seccion>
              <Seccion titulo="Mensajes">
                {actual.mensajes.length === 0 ? (
                  <Vacio>Sin mensajes.</Vacio>
                ) : (
                  <ul className="divide-y divide-border text-xs">
                    {actual.mensajes.map((m) => (
                      <li key={m.id} className="flex items-center justify-between gap-2 px-3 py-2">
                        <span>
                          {TIPO_MENSAJE[m.tipo]}
                          <span className="text-muted-foreground"> · {fechaHora(m.enviado_en ?? m.creado_en)}</span>
                        </span>
                        <Etiqueta className="bg-muted text-muted-foreground">{ESTADO_MENSAJE[m.estado]}</Etiqueta>
                      </li>
                    ))}
                  </ul>
                )}
              </Seccion>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
