'use client';

// Bandeja del día (SINOT-S1-T12): tardanzas del día, fuera de hora por
// decidir, mensajes de WhatsApp pendientes y acceso rápido a una novedad.

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Clock, MessageCircle, Plus, RefreshCw, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { SelectorFecha } from '@/components/ui/selector-fecha';
import { hoyLima } from '@/lib/datos/actions';
import {
  anularMensaje,
  aprobarMensaje,
  bandeja,
  confirmarEnvioManual,
  decidir,
  enviarPorApi,
  prepararEnvioManual,
  reintentarMensaje,
  reprocesar,
  resolverIncierto,
  type BandejaSinot,
  type MensajeSinot,
  type ProveedorWhatsApp,
  type TardanzaSinot,
} from '@/lib/datos/sinot';
import { ACCION, AvisoError, ESTADO_MENSAJE, ESTADO_META, ESTADO_TARDANZA, Etiqueta, EtiquetaTramo, Seccion, TIPO_MENSAJE, Vacio, fechaCorta } from './comun';
import { ModalNovedad } from './ModalNovedad';
import { FranjaEstado } from '@/components/panel';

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
  const [conMotivo, setConMotivo] = useState<{
    mensaje: MensajeSinot;
    accion: 'anular' | 'salio' | 'no_salio';
  } | null>(null);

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

      {datos && (
        <FranjaEstado
          datos={[
            { etiqueta: 'Tardanzas del día', valor: datos.tardanzas.length, detalle: fechaCorta(fecha, true), icono: <Clock /> },
            {
              etiqueta: 'Fuera de hora',
              valor: datos.porDecidir.length,
              detalle: datos.porDecidir.length > 0 ? 'Esperan tu decisión' : 'Nada por decidir',
              icono: <AlertTriangle />,
              tono: datos.porDecidir.length > 0 ? 'alerta' : 'neutro',
            },
            {
              etiqueta: 'Mensajes pendientes',
              valor: datos.mensajes.length,
              detalle: `${datos.mensajes.filter((m) => m.estado === 'por_aprobar').length} por aprobar`,
              icono: <MessageCircle />,
              tono: datos.mensajes.some((m) => m.estado === 'fallido' || m.estado === 'incierto') ? 'peligro' : 'neutro',
            },
            {
              etiqueta: 'Envío',
              valor: datos.modoEnvio === 'revision' ? 'Con revisión' : 'Automático',
              detalle: datos.proveedor === 'api_meta' ? 'WhatsApp API' : 'WhatsApp manual',
              icono: <Send />,
            },
          ]}
        />
      )}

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
          extra={
            datos ? (
              <span className="text-[11px] text-muted-foreground">
                Modo {datos.modoEnvio === 'revision' ? 'revisión' : 'automático'} · {datos.proveedor === 'api_meta' ? 'WhatsApp API' : 'WhatsApp manual'}
              </span>
            ) : null
          }
        >
          {!datos ? (
            <Vacio>Cargando…</Vacio>
          ) : datos.mensajes.length === 0 ? (
            <Vacio>No hay mensajes pendientes.</Vacio>
          ) : (
            <ul className="max-h-[28rem] divide-y divide-border overflow-y-auto">
              {datos.mensajes.map((m) => (
                <FilaMensaje
                  key={m.id}
                  mensaje={m}
                  proveedor={datos.proveedor}
                  ocupado={ocupado}
                  onAccion={(accion) => void ejecutar(accion)}
                  onConMotivo={(accion) => setConMotivo({ mensaje: m, accion })}
                  onError={setError}
                />
              ))}
            </ul>
          )}
        </Seccion>
      </div>

      {conMotivo && (
        <ModalMotivoMensaje
          mensaje={conMotivo.mensaje}
          accion={conMotivo.accion}
          onCerrar={() => setConMotivo(null)}
          onConfirmar={async (motivo) => {
            const { mensaje: m, accion } = conMotivo;
            const listo = await ejecutar(() =>
              accion === 'anular' ? anularMensaje(m.id, motivo) : resolverIncierto(m.id, accion === 'salio' ? 'enviado' : 'fallido', motivo),
            );
            if (listo) setConMotivo(null);
          }}
        />
      )}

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

const BOTON = 'min-h-11 sm:min-h-7';

function FilaMensaje({
  mensaje,
  proveedor,
  ocupado,
  onAccion,
  onConMotivo,
  onError,
}: {
  mensaje: MensajeSinot;
  proveedor: ProveedorWhatsApp;
  ocupado: boolean;
  onAccion: (accion: () => Promise<{ ok: boolean; error?: string }>) => void;
  onConMotivo: (accion: 'anular' | 'salio' | 'no_salio') => void;
  onError: (texto: string) => void;
}) {
  const sinTelefono = !(mensaje.telefono ?? '').replace(/\D/g, '');
  const motivoFallo = mensaje.error_meta ?? mensaje.error;
  const anulable = ['por_aprobar', 'por_enviar', 'fallido'].includes(mensaje.estado) && !mensaje.id_externo;

  // La ventana se abre antes de esperar a la base: si se abre después, el
  // navegador la trata como ventana emergente y la bloquea. Sin 'noopener'
  // en window.open (con él devuelve null); se corta el opener a mano.
  const abrirWhatsApp = async () => {
    const ventana = window.open('', '_blank');
    if (ventana) ventana.opener = null;
    const r = await prepararEnvioManual(mensaje.id);
    if (r.ok) {
      if (ventana) ventana.location.href = r.datos;
      else window.location.href = r.datos;
    } else {
      ventana?.close();
      onError(r.error);
    }
  };

  return (
    <li className="space-y-1.5 px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-semibold text-foreground">{mensaje.persona}</span>
        <Etiqueta>{TIPO_MENSAJE[mensaje.tipo]}</Etiqueta>
        <Etiqueta className={mensaje.estado === 'fallido' || mensaje.estado === 'incierto' ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground'}>
          {ESTADO_MENSAJE[mensaje.estado]}
        </Etiqueta>
        {mensaje.estado_meta && <Etiqueta className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">{ESTADO_META[mensaje.estado_meta]}</Etiqueta>}
        {sinTelefono && <Etiqueta className="bg-destructive/10 text-destructive">Sin teléfono</Etiqueta>}
      </div>
      <p className="line-clamp-3 text-muted-foreground" title={mensaje.texto}>
        {mensaje.texto}
      </p>
      {mensaje.estado === 'fallido' && motivoFallo && <p className="text-destructive">Motivo: {motivoFallo}</p>}
      {mensaje.estado === 'incierto' && (
        <p className="text-destructive">No se sabe si el mensaje salió. Revisa con la persona o en Meta y registra lo que pasó.</p>
      )}
      <div className="flex flex-wrap gap-1.5">
        {mensaje.estado === 'por_aprobar' && (
          <Button type="button" size="sm" className={BOTON} disabled={ocupado} onClick={() => onAccion(() => aprobarMensaje(mensaje.id))}>
            Aprobar
          </Button>
        )}
        {mensaje.estado === 'por_enviar' && proveedor === 'manual' && !sinTelefono && (
          <>
            <Button type="button" size="sm" className={`${BOTON} bg-emerald-600 text-white hover:bg-emerald-700`} disabled={ocupado} onClick={() => void abrirWhatsApp()}>
              <MessageCircle className="size-3.5" />
              Abrir WhatsApp
            </Button>
            <Button type="button" size="sm" variant="outline" className={BOTON} disabled={ocupado} onClick={() => onAccion(() => confirmarEnvioManual(mensaje.id))}>
              Ya lo envié
            </Button>
          </>
        )}
        {mensaje.estado === 'por_enviar' && proveedor === 'api_meta' && !sinTelefono && (
          <Button type="button" size="sm" className={`${BOTON} bg-emerald-600 text-white hover:bg-emerald-700`} disabled={ocupado} onClick={() => onAccion(() => enviarPorApi(mensaje.id))}>
            <Send className="size-3.5" />
            Enviar por WhatsApp
          </Button>
        )}
        {mensaje.estado === 'fallido' && mensaje.intentos < 2 && (
          <Button type="button" size="sm" variant="outline" className={BOTON} disabled={ocupado} onClick={() => onAccion(() => reintentarMensaje(mensaje.id))}>
            Reintentar
          </Button>
        )}
        {mensaje.estado === 'incierto' && (
          <>
            <Button type="button" size="sm" variant="outline" className={BOTON} disabled={ocupado} onClick={() => onConMotivo('salio')}>
              Sí salió
            </Button>
            <Button type="button" size="sm" variant="outline" className={BOTON} disabled={ocupado} onClick={() => onConMotivo('no_salio')}>
              No salió
            </Button>
          </>
        )}
        {anulable && (
          <Button type="button" size="sm" variant="ghost" className={`${BOTON} text-muted-foreground`} disabled={ocupado} onClick={() => onConMotivo('anular')}>
            Anular
          </Button>
        )}
      </div>
    </li>
  );
}

const TEXTO_MOTIVO: Record<'anular' | 'salio' | 'no_salio', { titulo: string; ayuda: string; boton: string }> = {
  anular: { titulo: 'Anular mensaje', ayuda: 'Por qué no se enviará (opcional).', boton: 'Anular' },
  salio: { titulo: 'El mensaje sí salió', ayuda: 'Cómo lo comprobaste (obligatorio).', boton: 'Marcar enviado' },
  no_salio: { titulo: 'El mensaje no salió', ayuda: 'Cómo lo comprobaste (obligatorio).', boton: 'Marcar fallido' },
};

function ModalMotivoMensaje({
  mensaje,
  accion,
  onCerrar,
  onConfirmar,
}: {
  mensaje: MensajeSinot;
  accion: 'anular' | 'salio' | 'no_salio';
  onCerrar: () => void;
  onConfirmar: (motivo: string) => Promise<void>;
}) {
  const [motivo, setMotivo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const texto = TEXTO_MOTIVO[accion];
  const obligatorio = accion !== 'anular';
  return (
    <Modal abierto onCerrar={onCerrar} titulo={texto.titulo} descripcion={`${TIPO_MENSAJE[mensaje.tipo]} para ${mensaje.persona}.`}>
      <div className="space-y-3 text-sm">
        <div className="space-y-1">
          <Label htmlFor="motivo_mensaje">{texto.ayuda}</Label>
          <Textarea id="motivo_mensaje" value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} maxLength={300} />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={guardando || (obligatorio && !motivo.trim())}
            onClick={async () => {
              setGuardando(true);
              await onConfirmar(motivo);
              setGuardando(false);
            }}
          >
            {texto.boton}
          </Button>
        </div>
      </div>
    </Modal>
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
