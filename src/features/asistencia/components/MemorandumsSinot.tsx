'use client';

// Memorándums (SINOT-S1-T12): por validar, por imprimir, impresos, por
// entregar, con plazo vencido y cerrados. Cada acción la valida la base.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FileCheck, FileText, HandHelping, Printer, TimerOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui';
import {
  anularMemorandum,
  datosMemorandum,
  enlaceDocumento,
  entregarMemorandum,
  explicacionMemorandum,
  memorandums,
  registrarImpresionManual,
  resultadoMemorandum,
  validarMemorandum,
  type DatosMemorandum,
  type MemorandumSinot,
} from '@/lib/datos/sinot';
import { AvisoError, ESTADO_MEMORANDUM, Etiqueta, Seccion, Vacio, fechaHora } from './comun';
import { FranjaEstado } from '@/components/panel';

type Filtro = 'por_validar' | 'por_imprimir' | 'impreso' | 'entregado' | 'plazo_vencido' | 'cerrados' | 'todos';

const FILTROS: { id: Filtro; label: string }[] = [
  { id: 'por_validar', label: 'Por validar' },
  { id: 'por_imprimir', label: 'Por imprimir' },
  { id: 'impreso', label: 'Por entregar' },
  { id: 'entregado', label: 'Entregados' },
  { id: 'plazo_vencido', label: 'Plazo vencido' },
  { id: 'cerrados', label: 'Firmes, sin efecto y anulados' },
  { id: 'todos', label: 'Todos' },
];

/** El trabajador explica hasta el final de su siguiente día de trabajo (lunes a sábado). */
function plazoVencido(m: MemorandumSinot, ahora = new Date()): boolean {
  if (m.estado !== 'entregado' || m.explicacion || !m.entregado_en) return false;
  const limite = new Date(m.entregado_en);
  limite.setDate(limite.getDate() + (limite.getDay() === 6 ? 2 : 1));
  limite.setHours(23, 59, 59);
  return ahora > limite;
}

function coincide(m: MemorandumSinot, filtro: Filtro): boolean {
  if (filtro === 'todos') return true;
  if (filtro === 'plazo_vencido') return plazoVencido(m);
  if (filtro === 'cerrados') return ['firme', 'sin_efecto', 'anulado'].includes(m.estado);
  return m.estado === filtro;
}

export function MemorandumsSinot({ esGerencia }: { esGerencia: boolean }) {
  const [lista, setLista] = useState<MemorandumSinot[] | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('por_validar');
  const [abierto, setAbierto] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const r = await memorandums();
    if (r.ok) setLista(r.datos);
    else setError(r.error);
  }, []);

  useEffect(() => {
    let vigente = true;
    memorandums().then((r) => {
      if (!vigente) return;
      if (r.ok) setLista(r.datos);
      else setError(r.error);
    });
    return () => {
      vigente = false;
    };
  }, []);

  const filas = useMemo(() => (lista ?? []).filter((m) => coincide(m, filtro)), [lista, filtro]);
  const detalleRef = useRef<HTMLDivElement>(null);
  // En el celular el detalle queda debajo de la lista: se lleva a la vista al elegir.
  const abrir = (id: string) => {
    setAbierto(id);
    if (window.matchMedia('(max-width: 1023px)').matches) {
      requestAnimationFrame(() =>
        detalleRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        }),
      );
    }
  };
  const seleccionado = lista?.find((m) => m.id === abierto) ?? null;

  const cuenta = (f: Filtro) => (lista ?? []).filter((m) => coincide(m, f)).length;

  return (
    <div className="space-y-3">
      {lista && (
        <FranjaEstado
          datos={[
            { etiqueta: 'Por validar', valor: cuenta('por_validar'), detalle: 'Los valida el Gerente Técnico', icono: <FileCheck />, tono: cuenta('por_validar') > 0 ? 'alerta' : 'neutro' },
            { etiqueta: 'Por imprimir', valor: cuenta('por_imprimir'), detalle: 'En recepción', icono: <Printer /> },
            { etiqueta: 'Por entregar', valor: cuenta('impreso'), detalle: 'Impresos sin cargo', icono: <HandHelping /> },
            { etiqueta: 'Plazo vencido', valor: cuenta('plazo_vencido'), detalle: 'Sin descargo a tiempo', icono: <TimerOff />, tono: cuenta('plazo_vencido') > 0 ? 'peligro' : 'neutro' },
          ]}
        />
      )}
      <div role="tablist" className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {FILTROS.map((f) => {
          const cuenta = (lista ?? []).filter((m) => coincide(m, f.id)).length;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filtro === f.id}
              onClick={() => setFiltro(f.id)}
              className={`min-h-11 shrink-0 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap sm:min-h-8 ${
                filtro === f.id ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card text-muted-foreground hover:text-foreground'
              }`}
            >
              {f.label} {lista ? `(${cuenta})` : ''}
            </button>
          );
        })}
      </div>

      <AvisoError texto={error} />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Seccion titulo="Memorándums">
          {!lista ? (
            <Vacio>Cargando…</Vacio>
          ) : filas.length === 0 ? (
            <Vacio>No hay memorándums en este grupo.</Vacio>
          ) : (
            <ul className="divide-y divide-border">
              {filas.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => abrir(m.id)}
                    className={`flex min-h-11 w-full flex-wrap items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-muted/50 ${
                      abierto === m.id ? 'bg-muted/60' : ''
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="font-mono text-xs font-semibold">{m.numero}</span>
                      <span className="ml-2 font-semibold">{m.persona}</span>
                      <span className="block text-[11px] text-muted-foreground">
                        Periodo {m.periodo} · memorándum n.º {m.numero_acumulado} del trabajador
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      {plazoVencido(m) && <Etiqueta className="bg-destructive/10 text-destructive">Plazo vencido</Etiqueta>}
                      <Etiqueta>{ESTADO_MEMORANDUM[m.estado]}</Etiqueta>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Seccion>

        <div ref={detalleRef} className="scroll-mt-4">
          {seleccionado ? (
            <DetalleMemorandum
              key={seleccionado.id}
              memorandum={seleccionado}
              esGerencia={esGerencia}
              onCambio={async () => {
                await cargar();
              }}
            />
          ) : (
            <div className="hidden rounded-xl border border-dashed border-input p-8 text-center text-sm text-muted-foreground lg:block">
              Elige un memorándum para ver sus tardanzas y registrar su avance.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DetalleMemorandum({ memorandum: m, esGerencia, onCambio }: { memorandum: MemorandumSinot; esGerencia: boolean; onCambio: () => Promise<void> }) {
  const [datos, setDatos] = useState<DatosMemorandum | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [modal, setModal] = useState<'anular' | 'entregar' | 'explicacion' | null>(null);

  useEffect(() => {
    let vigente = true;
    datosMemorandum(m.id).then((r) => {
      if (!vigente) return;
      if (r.ok) setDatos(r.datos);
      else setError(r.error);
    });
    return () => {
      vigente = false;
    };
  }, [m.id, m.estado]);

  const ejecutar = async (accion: () => Promise<{ ok: boolean; error?: string }>) => {
    setOcupado(true);
    setError(null);
    const r = await accion();
    setOcupado(false);
    if (!r.ok) {
      setError(r.error ?? 'No se pudo completar la acción.');
      return false;
    }
    setModal(null);
    await onCambio();
    return true;
  };

  const abrirDocumento = async (ruta: string) => {
    const ventana = window.open('', '_blank');
    const url = await enlaceDocumento(ruta);
    if (ventana && url) ventana.location.href = url;
    else {
      ventana?.close();
      setError('No se pudo abrir el documento.');
    }
  };

  return (
    <Seccion titulo={`${m.numero} · ${m.persona}`} extra={<Etiqueta>{ESTADO_MEMORANDUM[m.estado]}</Etiqueta>}>
      <div className="space-y-3 p-3 text-sm">
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs sm:grid-cols-3">
          <Dato titulo="Cargo" valor={datos?.persona.cargo ?? m.cargo ?? '—'} />
          <Dato titulo="Periodo" valor={m.periodo} />
          <Dato titulo="Acumulado" valor={`n.º ${datos?.numero_acumulado ?? m.numero_acumulado}`} />
          <Dato
            titulo="Validado"
            valor={m.validado_en ? `${fechaHora(m.validado_en)}${datos?.validado_por_nombre ? ` · ${datos.validado_por_nombre}` : ''}` : '—'}
          />
          <Dato titulo="Impreso" valor={fechaHora(m.impreso_en)} />
          <Dato titulo="Entregado" valor={m.entregado_en ? `${fechaHora(m.entregado_en)}${m.testigo ? ` · testigo: ${m.testigo}` : ''}` : '—'} />
        </dl>

        <div>
          <h3 className="mb-1 text-xs font-bold text-muted-foreground uppercase">Tardanzas</h3>
          {!datos ? (
            <p className="text-xs text-muted-foreground">Cargando…</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] text-muted-foreground">
                <tr>
                  <th className="py-1 pr-2 font-semibold">Fecha</th>
                  <th className="px-2 py-1 font-semibold">Ingreso</th>
                  <th className="px-2 py-1 text-right font-semibold">Min</th>
                  <th className="py-1 pl-3 font-semibold">Tramo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {datos.tardanzas.map((t, i) => (
                  <tr key={`${t.fecha}-${i}`}>
                    <td className="py-1 pr-2 tabular-nums">{t.fecha}</td>
                    <td className="px-2 py-1 tabular-nums">{t.hora_ingreso}</td>
                    <td className="px-2 py-1 text-right tabular-nums">+{t.minutos}</td>
                    <td className="py-1 pl-3">{t.tramo.replace('_', ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {m.explicacion && (
          <div>
            <h3 className="mb-1 text-xs font-bold text-muted-foreground uppercase">Explicación del trabajador</h3>
            <p className="text-xs whitespace-pre-wrap">{m.explicacion}</p>
          </div>
        )}

        <AvisoError texto={error} />

        <div className="flex flex-wrap gap-2">
          {m.pdf_ruta && (
            <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" onClick={() => void abrirDocumento(m.pdf_ruta!)}>
              <FileText className="size-4" />
              Ver PDF
            </Button>
          )}
          {m.foto_cargo_ruta && (
            <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" onClick={() => void abrirDocumento(m.foto_cargo_ruta!)}>
              Ver cargo firmado
            </Button>
          )}
          {m.estado === 'por_validar' && esGerencia && (
            <Button type="button" className="min-h-11 sm:min-h-9" disabled={ocupado} onClick={() => void ejecutar(() => validarMemorandum(m.id))}>
              {ocupado ? 'Generando PDF…' : 'Validar y generar PDF'}
            </Button>
          )}
          {m.estado === 'por_validar' && !esGerencia && <p className="text-xs text-muted-foreground">Lo valida el Gerente Técnico.</p>}
          {['por_validar', 'por_imprimir'].includes(m.estado) && esGerencia && (
            <Button type="button" variant="outline" className="min-h-11 text-destructive sm:min-h-9" onClick={() => setModal('anular')}>
              Anular
            </Button>
          )}
          {m.estado === 'por_imprimir' && (
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Se imprime solo en recepción.</p>
              {esGerencia && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 sm:min-h-9"
                  disabled={ocupado}
                  onClick={() => void ejecutar(() => registrarImpresionManual(m.id))}
                >
                  Registrar impresión manual
                </Button>
              )}
            </div>
          )}
          {m.estado === 'impreso' && (
            <Button type="button" className="min-h-11 sm:min-h-9" onClick={() => setModal('entregar')}>
              Registrar entrega
            </Button>
          )}
          {m.estado === 'entregado' && (
            <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" onClick={() => setModal('explicacion')}>
              {m.explicacion ? 'Cambiar explicación' : 'Registrar explicación'}
            </Button>
          )}
          {m.estado === 'entregado' && esGerencia && (
            <>
              <Button type="button" className="min-h-11 sm:min-h-9" disabled={ocupado} onClick={() => void ejecutar(() => resultadoMemorandum(m.id, 'firme'))}>
                Firme
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 sm:min-h-9"
                disabled={ocupado}
                onClick={() => void ejecutar(() => resultadoMemorandum(m.id, 'sin_efecto'))}
              >
                Sin efecto
              </Button>
            </>
          )}
        </div>
      </div>

      {modal === 'anular' && (
        <ModalTexto
          titulo={`Anular ${m.numero}`}
          descripcion="Por un error del registro. La tardanza se anula y el conteo se recalcula."
          etiqueta="Motivo"
          obligatorio
          boton="Anular"
          onCerrar={() => setModal(null)}
          onConfirmar={(texto) => ejecutar(() => anularMemorandum(m.id, texto))}
        />
      )}
      {modal === 'explicacion' && (
        <ModalTexto
          titulo="Explicación del trabajador"
          descripcion="Lo que presentó por escrito o por mensaje. También puedes adjuntar una foto."
          etiqueta="Explicación"
          inicial={m.explicacion ?? ''}
          conArchivo
          boton="Guardar"
          onCerrar={() => setModal(null)}
          onConfirmar={(texto, archivo) => ejecutar(() => explicacionMemorandum(m.id, texto, archivo))}
        />
      )}
      {modal === 'entregar' && (
        <ModalEntrega onCerrar={() => setModal(null)} onConfirmar={(foto, testigo) => ejecutar(() => entregarMemorandum(m.id, foto, testigo))} />
      )}
    </Seccion>
  );
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-muted-foreground">{titulo}</dt>
      <dd className="truncate font-medium" title={valor}>
        {valor}
      </dd>
    </div>
  );
}

function ModalTexto({
  titulo,
  descripcion,
  etiqueta,
  inicial = '',
  obligatorio = false,
  conArchivo = false,
  boton,
  onCerrar,
  onConfirmar,
}: {
  titulo: string;
  descripcion: string;
  etiqueta: string;
  inicial?: string;
  obligatorio?: boolean;
  conArchivo?: boolean;
  boton: string;
  onCerrar: () => void;
  onConfirmar: (texto: string, archivo: File | null) => Promise<boolean>;
}) {
  const [texto, setTexto] = useState(inicial);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [enviando, setEnviando] = useState(false);
  const listo = obligatorio ? texto.trim().length > 0 : texto.trim().length > 0 || !!archivo;
  return (
    <Modal abierto onCerrar={onCerrar} titulo={titulo} descripcion={descripcion}>
      <div className="space-y-1.5">
        <Label htmlFor="sinot_texto">{etiqueta}</Label>
        <Textarea id="sinot_texto" value={texto} rows={3} maxLength={2000} onChange={(e) => setTexto(e.target.value)} />
      </div>
      {conArchivo && (
        <div className="space-y-1.5">
          <Label htmlFor="sinot_archivo">Foto o PDF (opcional)</Label>
          <Input
            id="sinot_archivo"
            type="file"
            accept="image/*,application/pdf"
            onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
            className="min-h-11"
          />
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="min-h-11" onClick={onCerrar}>
          Cancelar
        </Button>
        <Button
          type="button"
          className="min-h-11"
          disabled={!listo || enviando}
          onClick={async () => {
            setEnviando(true);
            await onConfirmar(texto, archivo);
            setEnviando(false);
          }}
        >
          {enviando ? 'Guardando…' : boton}
        </Button>
      </div>
    </Modal>
  );
}

function ModalEntrega({ onCerrar, onConfirmar }: { onCerrar: () => void; onConfirmar: (foto: File | null, testigo: string) => Promise<boolean> }) {
  const [foto, setFoto] = useState<File | null>(null);
  const [testigo, setTestigo] = useState('');
  const [enviando, setEnviando] = useState(false);
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Registrar entrega" descripcion="Foto del cargo firmado. Si se negó a firmar, escribe el nombre del testigo.">
      <div className="space-y-1.5">
        <Label htmlFor="sinot_cargo">Foto del cargo firmado</Label>
        <Input
          id="sinot_cargo"
          type="file"
          accept="image/*,application/pdf"
          capture="environment"
          onChange={(e) => setFoto(e.target.files?.[0] ?? null)}
          className="min-h-11"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="sinot_testigo">Testigo (si se negó a firmar)</Label>
        <Input id="sinot_testigo" value={testigo} maxLength={120} onChange={(e) => setTestigo(e.target.value)} className="min-h-11" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="min-h-11" onClick={onCerrar}>
          Cancelar
        </Button>
        <Button
          type="button"
          className="min-h-11"
          disabled={(!foto && !testigo.trim()) || enviando}
          onClick={async () => {
            setEnviando(true);
            await onConfirmar(foto, testigo);
            setEnviando(false);
          }}
        >
          {enviando ? 'Guardando…' : 'Registrar'}
        </Button>
      </div>
    </Modal>
  );
}
