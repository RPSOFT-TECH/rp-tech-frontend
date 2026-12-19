'use client';

// Registrar una novedad (permiso, ingreso en cliente…) desde la bandeja.
// Se guarda en asistencia_novedades y se recalculan los días que toca.

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CustomSelect } from '@/components/ui/custom-select';
import { SelectorFecha } from '@/components/ui/selector-fecha';
import { personas as leerPersonas, registrarNovedad, type PersonaSinot, type TipoNovedad } from '@/lib/datos/sinot';
import { AvisoError } from './comun';

const TIPOS: { value: TipoNovedad; label: string }[] = [
  { value: 'ingreso_en_cliente', label: 'Ingreso en cliente' },
  { value: 'permiso', label: 'Permiso' },
  { value: 'vacaciones', label: 'Vacaciones' },
  { value: 'licencia', label: 'Licencia' },
  { value: 'falta', label: 'Falta' },
  { value: 'feriado', label: 'Feriado (todos)' },
];

export function ModalNovedad({ fecha, onCerrar, onGuardado }: { fecha: string; onCerrar: () => void; onGuardado: () => Promise<void> }) {
  const [lista, setLista] = useState<PersonaSinot[]>([]);
  const [personaId, setPersonaId] = useState('');
  const [tipo, setTipo] = useState<TipoNovedad>('ingreso_en_cliente');
  const [desde, setDesde] = useState(fecha);
  const [hasta, setHasta] = useState(fecha);
  const [llegada, setLlegada] = useState('');
  const [limite, setLimite] = useState('');
  const [detalle, setDetalle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let vigente = true;
    leerPersonas().then((filas) => {
      if (vigente) setLista(filas);
    });
    return () => {
      vigente = false;
    };
  }, []);

  const enCliente = tipo === 'ingreso_en_cliente';
  const conPersona = tipo !== 'feriado';

  const guardar = async () => {
    if (conPersona && !personaId) return setError('Elige a la persona.');
    if (enCliente && !llegada) return setError('Escribe la hora de llegada al cliente.');
    if (hasta < desde) return setError('La fecha final no puede ser anterior a la inicial.');
    setGuardando(true);
    const r = await registrarNovedad({
      persona_id: conPersona ? personaId : null,
      tipo,
      desde,
      hasta,
      hora_llegada: llegada || null,
      hora_limite: limite || null,
      detalle,
    });
    setGuardando(false);
    if (!r.ok) return setError(r.error);
    await onGuardado();
  };

  return (
    <Modal abierto onCerrar={onCerrar} titulo="Registrar novedad" descripcion="Al guardar se recalculan las tardanzas de esos días.">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="novedad_tipo">Tipo</Label>
          <CustomSelect id="novedad_tipo" value={tipo} onChange={(v) => setTipo(v as TipoNovedad)} options={TIPOS} />
        </div>
        {conPersona && (
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="novedad_persona">Persona</Label>
            <CustomSelect
              id="novedad_persona"
              value={personaId}
              onChange={setPersonaId}
              placeholder="Elige a la persona"
              options={lista.map((p) => ({
                value: p.id,
                label: p.cargo ? `${p.nombre} · ${p.cargo}` : p.nombre,
              }))}
            />
          </div>
        )}
        <SelectorFecha id="novedad_desde" label="Desde" value={desde} onChange={(v) => v && setDesde(v)} />
        <SelectorFecha id="novedad_hasta" label="Hasta" value={hasta} onChange={(v) => v && setHasta(v)} />
        {enCliente && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="novedad_llegada">Llegó al cliente</Label>
              <Input id="novedad_llegada" type="time" value={llegada} onChange={(e) => setLlegada(e.target.value)} className="min-h-11" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="novedad_limite">Hora límite (vacío: la de la configuración)</Label>
              <Input id="novedad_limite" type="time" value={limite} onChange={(e) => setLimite(e.target.value)} className="min-h-11" />
            </div>
          </>
        )}
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="novedad_detalle">Detalle (opcional)</Label>
          <Textarea id="novedad_detalle" value={detalle} maxLength={200} rows={2} onChange={(e) => setDetalle(e.target.value)} />
        </div>
      </div>
      <AvisoError texto={error} />
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="min-h-11" onClick={onCerrar}>
          Cancelar
        </Button>
        <Button type="button" className="min-h-11" disabled={guardando} onClick={() => void guardar()}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>
    </Modal>
  );
}
