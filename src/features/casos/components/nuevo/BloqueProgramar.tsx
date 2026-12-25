'use client';

import { useEffect, useState } from 'react';
import { agenda_tecnico, tecnicos, type TecnicoLista, type VisitaAgenda } from '@/lib/datos/actions';
import { CustomSelect } from '@/components/ui/custom-select';
import { SelectorFecha } from '@/components/ui/selector-fecha';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Calendar, Clock } from 'lucide-react';
import { avisoDeCruce } from './cruce-horario';

export interface ProgramacionVisita {
  tecnicoId: string;
  adjuntoId: string;
  fecha: string;
  hora: string;
}

// Al crear el caso solo se programa la visita: técnico, fecha y hora.
// Lo que pasó en la visita (desarrollo, horas, adjuntos, estado) lo llena
// el técnico en su reporte.

interface BloqueProgramarProps {
  valor: ProgramacionVisita;
  onChange: (valor: ProgramacionVisita) => void;
  excluirReporteId?: string;
  /**
   * RPT-S7-T03: la programación es una sección opcional. Con el interruptor
   * apagado, el caso se crea sin técnico, sin fecha y sin hora y queda
   * Abierto por programar.
   */
  activo: boolean;
  onActivoChange: (activo: boolean) => void;
}

export function BloqueProgramar({ valor, onChange, excluirReporteId, activo, onActivoChange }: BloqueProgramarProps) {
  const [lista, setLista] = useState<TecnicoLista[]>([]);
  const [consulta, setConsulta] = useState<{ tecnicoId: string; fecha: string; visitas: VisitaAgenda[] } | null>(null);

  useEffect(() => {
    let vigente = true;
    tecnicos().then((datos) => {
      if (vigente) setLista(datos);
    });
    return () => {
      vigente = false;
    };
  }, []);

  useEffect(() => {
    if (!activo || !valor.tecnicoId || !valor.fecha) return;
    const tecnicoId = valor.tecnicoId;
    const fecha = valor.fecha;
    let vigente = true;
    agenda_tecnico(tecnicoId, fecha).then((visitas) => {
      if (vigente) setConsulta({ tecnicoId, fecha, visitas });
    });
    return () => {
      vigente = false;
    };
  }, [activo, valor.tecnicoId, valor.fecha]);

  const visitas =
    consulta && consulta.tecnicoId === valor.tecnicoId && consulta.fecha === valor.fecha ? consulta.visitas : [];
  const aviso = avisoDeCruce(visitas, valor.hora, excluirReporteId);

  const cambiarTecnico = (tecnicoId: string) => {
    onChange({
      ...valor,
      tecnicoId,
      adjuntoId: valor.adjuntoId === tecnicoId ? '' : valor.adjuntoId,
    });
  };

  return (
    <>
      <hr className="border-border md:col-span-12 my-1" />

      {/* RPT-S7-T03: la programación es opcional. Con el interruptor apagado
          el caso queda Abierto por programar. */}
      <div className="flex items-center gap-3 md:col-span-12">
        <Switch
          id="programar_visita"
          checked={activo}
          onCheckedChange={(v) => onActivoChange(v)}
          aria-label="Programar la visita ahora"
        />
        <Label htmlFor="programar_visita" className="cursor-pointer">
          Programar la visita ahora
        </Label>
        {!activo && (
          <p className="text-xs text-muted-foreground">
            El caso queda Abierto por programar. Puedes agendarla más adelante.
          </p>
        )}
      </div>

      {activo && (
        <>
          {/* ── Técnico, fecha y hora de la primera visita ── */}
          <div className="space-y-1.5 md:col-span-5 lg:col-span-5">
            <Label htmlFor="tecnico_visita">Técnico</Label>
            <CustomSelect
              id="tecnico_visita"
              value={valor.tecnicoId}
              onChange={cambiarTecnico}
              placeholder="Seleccionar técnico..."
              options={lista.map((tecnico) => ({ value: tecnico.id, label: tecnico.nombre_completo }))}
            />
          </div>

          <div className="space-y-1.5 md:col-span-4 lg:col-span-4">
            <Label htmlFor="fecha_visita" className="flex items-center gap-1.5">
              <Calendar className="size-3.5 text-muted-foreground" /> Fecha
            </Label>
            <SelectorFecha id="fecha_visita" value={valor.fecha} onChange={(fecha) => onChange({ ...valor, fecha })} />
          </div>

          <div className="space-y-1.5 md:col-span-3 lg:col-span-3">
            <Label htmlFor="hora_visita" className="flex items-center gap-1.5">
              <Clock className="size-3.5 text-muted-foreground" /> Hora
            </Label>
            <Input
              id="hora_visita"
              type="time"
              value={valor.hora}
              onChange={(e) => onChange({ ...valor, hora: e.target.value })}
            />
          </div>

          {valor.tecnicoId && valor.fecha && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs md:col-span-12 -mt-2 mb-1">
              {aviso ? (
                <span className="rounded-md bg-amber-50 px-2 py-1 font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                  {aviso}
                </span>
              ) : valor.hora ? (
                <span className="rounded-md bg-emerald-50 px-2 py-1 font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                  Sin cruces a esa hora
                </span>
              ) : null}
              <span className="text-muted-foreground">
                {visitas.length === 0
                  ? 'No tiene otras visitas ese día.'
                  : `Ese día: ${visitas
                      .map(
                        (v) =>
                          `${v.hora_programada?.slice(0, 5) || '—'} ${v.numero_caso}${
                            v.como === 'adjunto' ? ' (adjunto)' : ''
                          }`,
                      )
                      .join(' · ')}`}
              </span>
            </div>
          )}
        </>
      )}
    </>
  );
}
