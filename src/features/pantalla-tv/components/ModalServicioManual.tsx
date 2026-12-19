'use client';

// Alta y edición de un servicio manual de la TV (simon_servicios_manuales).
// El cliente se busca entre los de RP-TECH o se escribe a mano si no existe.

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Modal } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CustomSelect } from '@/components/ui/custom-select';
import { SelectorFecha } from '@/components/ui/selector-fecha';
import { buscar_clientes } from '@/lib/datos/actions';
import { AvisoError } from '@/components/panel';
import { ESTADOS_MANUAL, PRIORIDADES, guardarServicio, type CatalogosTv, type EstadoManual, type Opcion, type ServicioManual } from '@/lib/datos/simon';

export const NOMBRE_ESTADO_MANUAL: Record<EstadoManual, string> = {
  programado: 'Programado',
  atendiendo: 'Atendiendo',
  en_espera: 'En espera',
  terminado: 'Terminado',
};

export const NOMBRE_PRIORIDAD: Record<string, string> = {
  critica: 'Crítica',
  alta: 'Alta',
  media: 'Media',
  programada: 'Programada',
  urgente: 'Urgente',
  normal: 'Normal',
};

const NINGUNO = '';
const opciones = (lista: Opcion[], vacio = 'Sin elegir') => [{ value: NINGUNO, label: vacio }, ...lista.map((o) => ({ value: o.id, label: o.nombre }))];

export function ModalServicioManual({
  inicial,
  catalogos,
  onCerrar,
  onGuardado,
}: {
  inicial: ServicioManual;
  catalogos: CatalogosTv;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [s, setS] = useState<ServicioManual>(inicial);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (c: Partial<ServicioManual>) => setS((actual) => ({ ...actual, ...c }));
  const elegir = (id: string) => (id === NINGUNO ? null : id);

  return (
    <Modal
      abierto
      tamano="xl"
      onCerrar={onCerrar}
      titulo={s.id ? 'Editar servicio manual' : 'Nuevo servicio manual'}
      descripcion="Sale en la TV con la fuente manual o ambas."
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <CampoCliente valor={s} onCambiar={cambiar} />
        </div>
        <SelectorFecha
          id="servicio_fecha"
          label="Fecha (vacía = por agendar)"
          value={s.fecha ?? ''}
          onChange={(v) => cambiar({ fecha: v || null, hora: v ? s.hora : null })}
        />
        <div className="space-y-1.5">
          <Label htmlFor="servicio_hora">Hora</Label>
          <Input
            id="servicio_hora"
            type="time"
            value={s.hora ?? ''}
            disabled={!s.fecha}
            onChange={(e) => cambiar({ hora: e.target.value || null })}
            className="min-h-11 w-32"
          />
        </div>
        <CustomSelect
          id="servicio_tipo"
          label="Tipo de servicio"
          value={s.tipo_servicio_id ?? NINGUNO}
          onChange={(v) => cambiar({ tipo_servicio_id: elegir(v) })}
          options={opciones(catalogos.tipos)}
        />
        <CustomSelect
          id="servicio_linea"
          label="Máquina"
          value={s.linea_id ?? NINGUNO}
          onChange={(v) => cambiar({ linea_id: elegir(v) })}
          options={opciones(catalogos.lineas)}
        />
        <CustomSelect
          id="servicio_modalidad"
          label="Modalidad"
          value={s.modalidad_id ?? NINGUNO}
          onChange={(v) => cambiar({ modalidad_id: elegir(v) })}
          options={opciones(catalogos.modalidades)}
        />
        <CustomSelect
          id="servicio_ciudad"
          label="Ciudad"
          value={s.ciudad_id ?? NINGUNO}
          onChange={(v) => cambiar({ ciudad_id: elegir(v) })}
          options={opciones(catalogos.ciudades, 'La del cliente')}
        />
        <CustomSelect
          id="servicio_tecnico"
          label="Técnico"
          value={s.tecnico_id ?? NINGUNO}
          onChange={(v) => cambiar({ tecnico_id: elegir(v) })}
          options={opciones(catalogos.personas, 'Sin técnico')}
        />
        <CustomSelect
          id="servicio_acompanante"
          label="Acompañante"
          value={s.acompanante_id ?? NINGUNO}
          onChange={(v) => cambiar({ acompanante_id: elegir(v) })}
          options={opciones(
            catalogos.personas.filter((p) => p.id !== s.tecnico_id),
            'Sin acompañante',
          )}
        />
        <CustomSelect
          id="servicio_prioridad"
          label="Prioridad"
          value={s.prioridad}
          onChange={(v) => cambiar({ prioridad: v })}
          options={PRIORIDADES.map((p) => ({
            value: p,
            label: NOMBRE_PRIORIDAD[p],
          }))}
        />
        <CustomSelect
          id="servicio_estado"
          label="Estado"
          value={s.estado}
          onChange={(v) =>
            cambiar({
              estado: v as EstadoManual,
              motivo_espera_id: v === 'en_espera' ? s.motivo_espera_id : null,
            })
          }
          options={ESTADOS_MANUAL.map((e) => ({
            value: e,
            label: NOMBRE_ESTADO_MANUAL[e],
          }))}
        />
        {s.estado === 'en_espera' && (
          <CustomSelect
            id="servicio_motivo"
            label="Motivo de la espera"
            value={s.motivo_espera_id ?? NINGUNO}
            onChange={(v) => cambiar({ motivo_espera_id: elegir(v) })}
            options={opciones(catalogos.motivos, 'Elegir motivo')}
          />
        )}
        <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" className="size-4" checked={s.posventa_pendiente} onChange={(e) => cambiar({ posventa_pendiente: e.target.checked })} />
          Pendiente de llamada de posventa (cuenta en &ldquo;Por llamar&rdquo;)
        </label>
      </div>
      <div className="mt-3 space-y-3">
        <AvisoError texto={error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" onClick={onCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button
            type="button"
            className="min-h-11 sm:min-h-9"
            disabled={guardando}
            onClick={async () => {
              setGuardando(true);
              const r = await guardarServicio(s);
              setGuardando(false);
              if (r.ok) onGuardado();
              else setError(r.error);
            }}
          >
            {guardando ? 'Guardando…' : 'Guardar'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function CampoCliente({ valor, onCambiar }: { valor: ServicioManual; onCambiar: (c: Partial<ServicioManual>) => void }) {
  const [texto, setTexto] = useState(valor.cliente_nombre ?? valor.cliente_texto ?? '');
  const [sugerencias, setSugerencias] = useState<{ id: string; razon_social: string }[]>([]);
  const elegido = !!valor.cliente_id;

  useEffect(() => {
    if (elegido || texto.trim().length < 2) return;
    let vigente = true;
    const espera = window.setTimeout(() => {
      buscar_clientes(texto).then((r) => vigente && setSugerencias(r.map((c) => ({ id: c.id, razon_social: c.razon_social }))));
    }, 250);
    return () => {
      vigente = false;
      window.clearTimeout(espera);
    };
  }, [texto, elegido]);

  return (
    <div className="relative space-y-1.5">
      <Label htmlFor="servicio_cliente">Cliente</Label>
      {elegido ? (
        <div className="flex min-h-11 items-center justify-between gap-2 rounded-md border border-border px-3 text-sm">
          <span className="truncate font-medium">{valor.cliente_nombre}</span>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-9"
            aria-label="Quitar cliente"
            onClick={() => {
              onCambiar({
                cliente_id: null,
                cliente_nombre: null,
                cliente_texto: null,
              });
              setTexto('');
            }}
          >
            <X className="size-4" />
          </Button>
        </div>
      ) : (
        <>
          <Input
            id="servicio_cliente"
            value={texto}
            maxLength={120}
            autoComplete="off"
            placeholder="Busca un cliente de RP-TECH o escribe el nombre"
            onChange={(e) => {
              setTexto(e.target.value);
              if (e.target.value.trim().length < 2) setSugerencias([]);
              onCambiar({ cliente_texto: e.target.value });
            }}
            className="min-h-11"
          />
          {sugerencias.length > 0 && (
            <ul role="listbox" className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-border bg-popover text-sm shadow-md">
              {sugerencias.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={false}
                    className="min-h-11 w-full px-3 py-2 text-left hover:bg-accent"
                    onClick={() => {
                      onCambiar({
                        cliente_id: c.id,
                        cliente_nombre: c.razon_social,
                        cliente_texto: null,
                      });
                      setSugerencias([]);
                    }}
                  >
                    {c.razon_social}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="text-[11px] text-muted-foreground">Si no está en RP-TECH, deja el nombre escrito: se guarda tal cual.</p>
        </>
      )}
    </div>
  );
}
