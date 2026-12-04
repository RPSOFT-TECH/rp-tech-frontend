'use client';

import { useEffect, useState } from 'react';
import { asignar_motivo, programar_visita, reprogramar_visita, tecnicos, type TecnicoLista } from '@/lib/datos/actions';
import { Button, CustomSelect, SelectorFecha } from '@/components/ui';
import type { FormAccionProps } from './tipos';

export function FormProgramarVisita({ caso, onEjecutar, onCerrar }: FormAccionProps) {
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [tecnico, setTecnico] = useState('');
  const [adjunto, setAdjunto] = useState('');
  const [acompanante, setAcompanante] = useState('');
  // El motivo propone lo que quedó pendiente en la visita anterior.
  const anterior = caso.visitas[caso.visitas.length - 1];
  const [motivo, setMotivo] = useState(anterior?.requerimiento ? `Se requiere: ${anterior.requerimiento}` : '');
  const [listaTecnicos, setListaTecnicos] = useState<TecnicoLista[]>([]);
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    tecnicos().then((datos) => {
      if (vigente) setListaTecnicos(datos);
    });
    return () => {
      vigente = false;
    };
  }, []);

  const adjuntosDisponibles = listaTecnicos.filter((t) => t.id !== tecnico);
  // El acompañante no puede ser el técnico ni el adjunto.
  const acompanantesDisponibles = listaTecnicos.filter((t) => t.id !== tecnico && t.id !== adjunto);

  const ejecutarProgramacion = () => {
    if (!fecha || !hora || !tecnico) {
      setMensaje('Debes seleccionar fecha, hora y técnico.');
      return;
    }
    setCargando(true);
    setMensaje(null);
    programar_visita(caso.id, tecnico, fecha, hora, adjunto || null, undefined, acompanante || null, anterior ? motivo : undefined).then((r) => {
      setCargando(false);
      if (r.ok) {
        onEjecutar(() => Promise.resolve({ ok: true }));
      } else {
        setMensaje(r.error || 'Error al programar.');
      }
    });
  };

  return (
    <div className="flex flex-col gap-1">
      <h3 className="mb-4 text-lg font-semibold text-foreground">Programar visita</h3>
      {mensaje && (
        <div className="mb-3 text-xs border border-destructive/40 bg-destructive/10 text-destructive rounded p-2">{mensaje}</div>
      )}
      {/* La visita 1 va por la incidencia del caso; desde la 2 se dice a qué va. */}
      {anterior ? (
        <div className="mb-4 flex flex-col gap-1">
          <label htmlFor="motivo_visita" className="text-sm font-medium text-foreground">Motivo de esta visita</label>
          <textarea
            id="motivo_visita"
            rows={2}
            maxLength={500}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ej.: Cambiar el cabezal que quedó pendiente"
            className="rounded-lg border border-input bg-card px-3 py-2 text-sm"
          />
          <p className="text-xs text-muted-foreground">
            {anterior.requerimiento
              ? `Propuesto con lo que quedó pendiente en la visita ${anterior.numero_visita}. Puedes cambiarlo.`
              : 'Si lo dejas vacío, se muestra la incidencia del caso.'}
          </p>
        </div>
      ) : null}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <div className="flex flex-col gap-1">
          <SelectorFecha label="Fecha" value={fecha} onChange={setFecha} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-foreground">Hora</label>
          <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} className="h-11 rounded-lg border border-input bg-card px-3 text-sm md:h-10" />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <div className="flex flex-col gap-1">
          <CustomSelect
            id="tecnico_visita"
            label="Técnico"
            value={tecnico}
            onChange={(val) => {
              setTecnico(val);
              if (adjunto === val) setAdjunto('');
              if (acompanante === val) setAcompanante('');
            }}
            placeholder="Selecciona un técnico..."
            options={listaTecnicos.map((t) => ({ value: t.id, label: t.nombre_completo }))}
          />
        </div>
        <div className="flex flex-col gap-1">
          <CustomSelect
            id="adjunto_visita"
            label="Técnico adjunto (opcional)"
            value={adjunto}
            onChange={(val) => {
              setAdjunto(val);
              if (acompanante === val) setAcompanante('');
            }}
            placeholder="Sin adjunto"
            options={[
              { value: '', label: 'Sin adjunto' },
              ...adjuntosDisponibles.map((t) => ({ value: t.id, label: t.nombre_completo })),
            ]}
          />
        </div>
        <div className="flex flex-col gap-1">
          <CustomSelect
            id="acompanante_visita"
            label="Acompañante en capacitación (opcional)"
            value={acompanante}
            onChange={setAcompanante}
            placeholder="Sin acompañante"
            options={[
              { value: '', label: 'Sin acompañante' },
              ...acompanantesDisponibles.map((t) => ({ value: t.id, label: t.nombre_completo })),
            ]}
          />
        </div>
      </div>
      <div className="flex gap-3">
        <Button
          onClick={ejecutarProgramacion}
          disabled={cargando}
          className="min-h-11"
        >
          {cargando ? 'Guardando...' : 'Programar'}
        </Button>
        <Button variant="outline" onClick={onCerrar} className="min-h-11">
          Cancelar
        </Button>
      </div>
    </div>
  );
}

export function FormReprogramarVisita({ caso, onEjecutar, onCerrar }: FormAccionProps) {
  const ultima = caso.visitas[caso.visitas.length - 1];
  const [fecha, setFecha] = useState(ultima?.fecha_programada || '');
  const [hora, setHora] = useState(ultima?.hora_programada || '');
  const [tecnico, setTecnico] = useState(ultima?.tecnico_id || '');
  const [adjunto, setAdjunto] = useState(ultima?.tecnico_adjunto_id || '');
  const [motivo, setMotivo] = useState(ultima?.motivo ?? '');
  const [listaTecnicos, setListaTecnicos] = useState<TecnicoLista[]>([]);
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    tecnicos().then((datos) => {
      if (vigente) setListaTecnicos(datos);
    });
    return () => {
      vigente = false;
    };
  }, []);

  const adjuntosDisponibles = listaTecnicos.filter((t) => t.id !== tecnico);
  const esPrimera = (ultima?.numero_visita ?? 1) === 1;

  const ejecutarReprogramacion = () => {
    if (!fecha || !hora || !tecnico) {
      setMensaje('Debes seleccionar fecha, hora y técnico.');
      return;
    }
    setCargando(true);
    setMensaje(null);
    reprogramar_visita(ultima!.id, tecnico, fecha, hora, adjunto || null).then(async (r) => {
      // El motivo solo se guarda si cambió (y nunca en la visita 1: va por la incidencia).
      if (r.ok && !esPrimera && motivo.trim() !== (ultima?.motivo ?? '')) {
        const m = await asignar_motivo(ultima!.id, motivo);
        if (!m.ok) {
          setCargando(false);
          setMensaje(`Se reprogramó, pero no se pudo guardar el motivo: ${m.error}`);
          return;
        }
      }
      setCargando(false);
      if (r.ok) {
        onEjecutar(() => Promise.resolve({ ok: true }));
      } else {
        setMensaje(r.error || 'Error al reprogramar.');
      }
    });
  };

  return (
    <div className="flex flex-col gap-1">
      <h3 className="mb-4 text-lg font-semibold text-foreground">Reprogramar visita</h3>
      {mensaje && (
        <div className="mb-3 text-xs border border-destructive/40 bg-destructive/10 text-destructive rounded p-2">{mensaje}</div>
      )}
      {!esPrimera && (
        <div className="mb-4 flex flex-col gap-1">
          <label htmlFor="motivo_reprogramar" className="text-sm font-medium text-foreground">Motivo de esta visita</label>
          <textarea
            id="motivo_reprogramar"
            rows={2}
            maxLength={500}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ej.: Cambiar el cabezal que quedó pendiente"
            className="rounded-lg border border-input bg-card px-3 py-2 text-sm"
          />
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <div className="flex flex-col gap-1">
          <SelectorFecha label="Fecha" value={fecha} onChange={setFecha} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-foreground">Hora</label>
          <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} className="h-11 rounded-lg border border-input bg-card px-3 text-sm md:h-10" />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <div className="flex flex-col gap-1">
          <CustomSelect
            id="reprogramar_tecnico"
            label="Técnico"
            value={tecnico}
            onChange={(val) => {
              setTecnico(val);
              if (adjunto === val) setAdjunto('');
            }}
            placeholder="Selecciona un técnico..."
            options={listaTecnicos.map((t) => ({ value: t.id, label: t.nombre_completo }))}
          />
        </div>
        <div className="flex flex-col gap-1">
          <CustomSelect
            id="reprogramar_adjunto"
            label="Técnico adjunto (opcional)"
            value={adjunto}
            onChange={setAdjunto}
            placeholder="Sin adjunto"
            options={[
              { value: '', label: 'Sin adjunto' },
              ...adjuntosDisponibles.map((t) => ({ value: t.id, label: t.nombre_completo })),
            ]}
          />
        </div>
      </div>
      <div className="flex gap-3">
        <Button
          onClick={ejecutarReprogramacion}
          disabled={cargando}
          className="min-h-11"
        >
          {cargando ? 'Guardando...' : 'Reprogramar'}
        </Button>
        <Button variant="outline" onClick={onCerrar} className="min-h-11">
          Cancelar
        </Button>
      </div>
    </div>
  );
}
