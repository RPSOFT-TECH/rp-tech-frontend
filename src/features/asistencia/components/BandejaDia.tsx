'use client';

// Bandeja del día (SINOT-S1-T12): tardanzas del día, fuera de hora por
// decidir, mensajes por aprobar o enviar y acceso rápido a una novedad.

import { useCallback, useEffect, useState } from 'react';
import { MessageCircle, Plus, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { SelectorFecha } from '@/components/ui/selector-fecha';
import { hoyLima } from '@/lib/datos/actions';
import { bandeja, cambiarMensaje, decidir, enlaceWhatsApp, reprocesar, type BandejaSinot, type MensajeSinot, type TardanzaSinot } from '@/lib/datos/sinot';
import { ACCION, AvisoError, ESTADO_MENSAJE, ESTADO_TARDANZA, Etiqueta, EtiquetaTramo, Seccion, TIPO_MENSAJE, Vacio, fechaCorta } from './comun';
import { ModalNovedad } from './ModalNovedad';

export function BandejaDia() {
  const [fecha, setFecha] = useState(hoyLima());
  const [datos, setDatos] = useState<BandejaSinot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [decision, setDecision] = useState<{
    tardanza: TardanzaSinot;
    autorizado: boolean;
  } | null>(null);
  const [novedad, setNovedad] = useState(false);

  const cargar = useCallback(async (dia: string) => {
    const r = await bandeja(dia);
    if (r.ok) {
      setDatos(r.datos);
      setError(null);
    } else {
      setError(r.error);
    }
  }, []);

  useEffect(() => {
    let vigente = true;
    bandeja(fecha).then((r) => {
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
  }, [fecha]);

  const ejecutar = async (accion: () => Promise<{ ok: boolean; error?: string }>) => {
    setOcupado(true);
    const r = await accion();
    setOcupado(false);
    if (!r.ok) {
      setError(r.error ?? 'No se pudo completar la acción.');
      return false;
    }
    await cargar(fecha);
    return true;
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="w-44">
          <SelectorFecha id="fecha_bandeja" value={fecha} onChange={(v) => v && setFecha(v)} label="Día" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" disabled={ocupado} onClick={() => void ejecutar(() => reprocesar(fecha))}>
            <RefreshCw className="size-4" />
            Recalcular el día
          </Button>
          <Button type="button" className="min-h-11 sm:min-h-9" onClick={() => setNovedad(true)}>
            <Plus className="size-4" />
            Registrar novedad
          </Button>
        </div>
      </div>

      <AvisoError texto={error} />

      {datos && datos.porDecidir.length > 0 && (
        <Seccion titulo={`Fuera de hora, por decidir (${datos.porDecidir.length})`}>
          <ul className="divide-y divide-border">
            {datos.porDecidir.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="font-semibold">{t.persona}</span>
                  <span className="text-muted-foreground">
                    {' '}
                    · {fechaCorta(t.fecha)} · ingreso {t.hora_ingreso} · +{t.minutos} min
                  </span>
                </span>
                <span className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="min-h-11 sm:min-h-8"
                    onClick={() => setDecision({ tardanza: t, autorizado: true })}
                  >
                    Autorizado
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="min-h-11 sm:min-h-8"
                    onClick={() => setDecision({ tardanza: t, autorizado: false })}
                  >
                    No autorizado
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </Seccion>
      )}

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <Seccion titulo={`Tardanzas del ${fechaCorta(fecha, true)}${datos ? ` (${datos.tardanzas.length})` : ''}`}>
          {!datos ? (
            <Vacio>Cargando…</Vacio>
          ) : datos.tardanzas.length === 0 ? (
            <Vacio>No hay tardanzas registradas este día.</Vacio>
          ) : (
            <TablaTardanzas filas={datos.tardanzas} />
          )}
        </Seccion>

        <Seccion
          titulo={`Mensajes${datos ? ` (${datos.mensajes.length})` : ''}`}
          extra={datos ? <span className="text-[11px] text-muted-foreground">Modo {datos.modoEnvio === 'revision' ? 'revisión' : 'automático'}</span> : null}
        >
          {!datos ? (
            <Vacio>Cargando…</Vacio>
          ) : datos.mensajes.length === 0 ? (
            <Vacio>No hay mensajes por aprobar ni por enviar.</Vacio>
          ) : (
            <ul className="max-h-[28rem] divide-y divide-border overflow-y-auto">
              {datos.mensajes.map((m) => (
                <FilaMensaje key={m.id} mensaje={m} ocupado={ocupado} onCambiar={(estado) => void ejecutar(() => cambiarMensaje(m.id, estado))} />
              ))}
            </ul>
          )}
        </Seccion>
      </div>

      {decision && (
        <ModalDecision
          tardanza={decision.tardanza}
          autorizado={decision.autorizado}
          onCerrar={() => setDecision(null)}
          onConfirmar={async (motivo) => {
            const listo = await ejecutar(() => decidir(decision.tardanza.id, decision.autorizado, motivo));
            if (listo) setDecision(null);
          }}
        />
      )}

      {novedad && (
        <ModalNovedad
          fecha={fecha}
          onCerrar={() => setNovedad(false)}
          onGuardado={async () => {
            setNovedad(false);
            await cargar(fecha);
          }}
        />
      )}
    </div>
  );
}

export function TablaTardanzas({ filas, conFecha = false }: { filas: TardanzaSinot[]; conFecha?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-muted/50 text-[11px] text-muted-foreground uppercase">
          <tr>
            {conFecha ? <th className="px-3 py-1.5 font-semibold">Fecha</th> : <th className="px-3 py-1.5 font-semibold">Trabajador</th>}
            <th className="px-2 py-1.5 font-semibold">Ingreso</th>
            <th className="px-2 py-1.5 text-right font-semibold">Min</th>
            <th className="px-2 py-1.5 font-semibold">Tramo</th>
            <th className="px-2 py-1.5 text-center font-semibold">Vez</th>
            <th className="px-2 py-1.5 font-semibold">Acción</th>
            <th className="px-3 py-1.5 font-semibold">Estado</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {filas.map((t) => (
            <tr key={t.id}>
              <td className="px-3 py-1.5">
                {conFecha ? (
                  fechaCorta(t.fecha, true)
                ) : (
                  <>
                    <span className="font-semibold text-foreground">{t.persona}</span>
                    {t.cargo && <span className="block text-[11px] text-muted-foreground">{t.cargo}</span>}
                  </>
                )}
              </td>
              <td className="px-2 py-1.5 tabular-nums">
                {t.hora_ingreso ?? '—'}
                {t.en_cliente && <span className="block text-[10px] text-muted-foreground">en cliente</span>}
              </td>
              <td className="px-2 py-1.5 text-right font-semibold tabular-nums">+{t.minutos}</td>
              <td className="px-2 py-1.5">
                <EtiquetaTramo tramo={t.tramo} />
              </td>
              <td className="px-2 py-1.5 text-center tabular-nums">{t.vez ? `${t.vez}.ª` : '—'}</td>
              <td className="px-2 py-1.5">{ACCION[t.accion ?? 'ninguna'] ?? t.accion}</td>
              <td className="px-3 py-1.5">
                {ESTADO_TARDANZA[t.estado]}
                {t.motivo && (
                  <span className="block max-w-48 truncate text-[10px] text-muted-foreground" title={t.motivo}>
                    {t.motivo}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FilaMensaje({
  mensaje,
  ocupado,
  onCambiar,
}: {
  mensaje: MensajeSinot;
  ocupado: boolean;
  onCambiar: (estado: 'por_enviar' | 'enviado' | 'anulado') => void;
}) {
  const enlace = enlaceWhatsApp(mensaje.telefono, mensaje.texto);
  return (
    <li className="space-y-1.5 px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-semibold text-foreground">{mensaje.persona}</span>
        <Etiqueta>{TIPO_MENSAJE[mensaje.tipo]}</Etiqueta>
        <Etiqueta className="bg-muted text-muted-foreground">{ESTADO_MENSAJE[mensaje.estado]}</Etiqueta>
        {!enlace && <Etiqueta className="bg-destructive/10 text-destructive">Sin teléfono</Etiqueta>}
      </div>
      <p className="line-clamp-3 text-muted-foreground" title={mensaje.texto}>
        {mensaje.texto}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {mensaje.estado === 'por_aprobar' && (
          <Button type="button" size="sm" className="min-h-11 sm:min-h-7" disabled={ocupado} onClick={() => onCambiar('por_enviar')}>
            Aprobar
          </Button>
        )}
        {mensaje.estado === 'por_enviar' && enlace && (
          <a
            href={enlace}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-[0.8rem] font-medium text-white hover:bg-emerald-700 sm:min-h-7"
          >
            <MessageCircle className="size-3.5" />
            WhatsApp
          </a>
        )}
        {mensaje.estado === 'por_enviar' && (
          <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-7" disabled={ocupado} onClick={() => onCambiar('enviado')}>
            Marcar enviado
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="min-h-11 text-muted-foreground sm:min-h-7"
          disabled={ocupado}
          onClick={() => onCambiar('anulado')}
        >
          Anular
        </Button>
      </div>
    </li>
  );
}

function ModalDecision({
  tardanza,
  autorizado,
  onCerrar,
  onConfirmar,
}: {
  tardanza: TardanzaSinot;
  autorizado: boolean;
  onCerrar: () => void;
  onConfirmar: (motivo: string) => Promise<void>;
}) {
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  return (
    <Modal
      abierto
      onCerrar={onCerrar}
      titulo={autorizado ? 'Autorizar ingreso fuera de hora' : 'No autorizar ingreso fuera de hora'}
      descripcion={`${tardanza.persona}, ${fechaCorta(tardanza.fecha, true)} a las ${tardanza.hora_ingreso}. ${
        autorizado ? 'Se contará como tardanza muy grave.' : 'Quedará registrado como inasistencia.'
      }`}
    >
      <div className="space-y-1.5">
        <Label htmlFor="motivo_decision">Motivo (opcional)</Label>
        <Textarea id="motivo_decision" value={motivo} maxLength={300} rows={2} onChange={(e) => setMotivo(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="min-h-11" onClick={onCerrar}>
          Cancelar
        </Button>
        <Button
          type="button"
          className="min-h-11"
          disabled={enviando}
          onClick={async () => {
            setEnviando(true);
            await onConfirmar(motivo);
            setEnviando(false);
          }}
        >
          {enviando ? 'Guardando…' : autorizado ? 'Autorizar' : 'No autorizar'}
        </Button>
      </div>
    </Modal>
  );
}
