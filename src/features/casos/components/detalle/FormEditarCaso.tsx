'use client';

// RPT-S6-T06: editar el caso mientras no esté cerrado. Cada cambio queda en el
// historial con quién, cuándo y por qué (motivo obligatorio). Técnico, fecha,
// hora y acompañante se cambian con "Reprogramar visita".

import { useEffect, useState } from 'react';
import { editar_caso, obtener_catalogos, obtener_contactos, obtener_equipos } from '@/lib/datos/actions';
import { Button, CustomSelect } from '@/components/ui';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Segmentado } from '@/components/ui/segmentado';
import { Textarea } from '@/components/ui/textarea';
import { NIVELES_PRIORIDAD, nivelPrioridad, type NivelPrioridad } from '@/lib/prioridad';
import type { FormAccionProps } from './tipos';

type Opcion = { value: string; label: string };

export function FormEditarCaso({ caso, onEjecutar, onCerrar }: FormAccionProps) {
  const [contactos, setContactos] = useState<Opcion[]>([]);
  const [equipos, setEquipos] = useState<Opcion[]>([]);
  const [servicios, setServicios] = useState<Opcion[]>([]);
  const [contactoId, setContactoId] = useState(caso.contacto_id);
  const [telefono, setTelefono] = useState(caso.telefono);
  const [incidencia, setIncidencia] = useState(caso.incidencia);
  const [prioridad, setPrioridad] = useState<NivelPrioridad>(nivelPrioridad(caso.prioridad));
  const [equipoId, setEquipoId] = useState(caso.equipo_id);
  const [servicioId, setServicioId] = useState(caso.tipo_servicio_id);
  const [motivo, setMotivo] = useState('');
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  useEffect(() => {
    obtener_contactos(caso.cliente_id).then((l) => setContactos(l.map((c) => ({ value: c.id, label: c.nombre }))));
    obtener_equipos(caso.cliente_id).then((l) =>
      setEquipos(l.map((e) => ({ value: e.id, label: [e.numero_serie, e.modelo].filter(Boolean).join(' · ') }))),
    );
    obtener_catalogos().then((c) => setServicios(c.tipos_servicio.map((t) => ({ value: t.id, label: t.nombre }))));
  }, [caso.cliente_id]);

  const cambios = {
    ...(contactoId !== caso.contacto_id ? { contacto_id: contactoId } : {}),
    ...(telefono.trim() !== caso.telefono ? { telefono: telefono.trim() } : {}),
    ...(incidencia.trim() !== caso.incidencia ? { incidencia: incidencia.trim() } : {}),
    ...(prioridad !== nivelPrioridad(caso.prioridad) ? { prioridad } : {}),
    ...(equipoId !== caso.equipo_id ? { equipo_id: equipoId } : {}),
    ...(servicioId !== caso.tipo_servicio_id ? { tipo_servicio_id: servicioId } : {}),
  };
  const hayCambios = Object.keys(cambios).length > 0;

  const guardar = async () => {
    setMensaje(null);
    if (!hayCambios) return setMensaje('No cambiaste ningún dato.');
    if (motivo.trim().length < 5) return setMensaje('Indica el motivo del cambio.');
    setCargando(true);
    const r = await editar_caso(caso.id, cambios, motivo);
    setCargando(false);
    if (r.ok) onEjecutar(() => Promise.resolve({ ok: true }));
    else setMensaje(r.error || 'No se pudo guardar.');
  };

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-lg font-semibold text-foreground">Editar caso</h3>
      {mensaje && <div className="rounded border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">{mensaje}</div>}
      <CustomSelect label="Contacto" value={contactoId} onChange={setContactoId} options={contactos} />
      <div className="space-y-1.5">
        <Label htmlFor="editar_telefono">Teléfono</Label>
        <Input id="editar_telefono" value={telefono} onChange={(e) => setTelefono(e.target.value)} inputMode="tel" className="max-w-56" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="editar_incidencia">Incidencia</Label>
        <Textarea id="editar_incidencia" value={incidencia} onChange={(e) => setIncidencia(e.target.value)} rows={3} />
      </div>
      <div className="space-y-1.5">
        <Label>Prioridad</Label>
        <Segmentado
          ariaLabel="Prioridad del caso"
          value={prioridad}
          onChange={setPrioridad}
          opciones={NIVELES_PRIORIDAD.map((n) => ({ value: n.value, label: n.label, tono: n.tono }))}
        />
      </div>
      <CustomSelect label="Equipo" value={equipoId} onChange={setEquipoId} options={equipos} />
      <CustomSelect label="Servicio" value={servicioId} onChange={setServicioId} options={servicios} />
      <div className="space-y-1.5">
        <Label htmlFor="editar_motivo">
          Motivo del cambio<span aria-hidden className="text-destructive">*</span>
        </Label>
        <Textarea
          id="editar_motivo"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          rows={2}
          placeholder="Por qué se cambia (queda en el historial)"
        />
      </div>
      <p className="text-xs text-muted-foreground">Técnico, fecha, hora y acompañante se cambian con Reprogramar visita.</p>
      <div className="flex gap-3">
        <Button onClick={() => void guardar()} disabled={cargando || !hayCambios} className="min-h-10">
          {cargando ? 'Guardando...' : 'Guardar cambios'}
        </Button>
        <Button variant="outline" onClick={onCerrar} className="min-h-10">
          Cancelar
        </Button>
      </div>
    </div>
  );
}
