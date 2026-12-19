'use client';

// Formulario para corregir lo que se leyó del papel. Muestra TODOS los
// campos del talonario, también los vacíos (dirección, teléfono, voltajes…),
// en el mismo orden que el papel. Solo se envía lo que cambió; la base
// guarda cada cambio con quién y cuándo (editar_historico).

import { useMemo, useState, type ReactNode } from 'react';
import { Button, CustomSelect, Input, Textarea } from '@/components/ui';
import { cn } from '@/lib/utils';
import { editar_historico, editar_historico_repuestos, type CambiosHistorico, type CampoEditable, type HistoricoDetalle } from '@/lib/datos/actions';
import { RepuestosEditables, normalizarFila, type FilaRepuesto } from './RepuestosEditables';

type Tipo = 'texto' | 'largo' | 'fecha' | 'hora' | 'numero' | 'opcion' | 'sino';
interface Campo {
  campo: CampoEditable;
  etiqueta: string;
  tipo: Tipo;
  opciones?: { value: string; label: string }[];
  /** Ocupa toda la fila. */
  ancho?: boolean;
}

const SI_NO = [
  { value: 'si', label: 'Sí' },
  { value: 'no', label: 'No' },
];

const GRUPOS: { titulo: string; campos: Campo[] }[] = [
  {
    titulo: 'Datos del reporte',
    campos: [
      { campo: 'numero_talonario', etiqueta: 'N° de talonario', tipo: 'texto' },
      { campo: 'fecha', etiqueta: 'Fecha', tipo: 'fecha' },
      { campo: 'tecnico_texto', etiqueta: 'Técnico', tipo: 'texto' },
      { campo: 'cliente_texto', etiqueta: 'Empresa (cliente)', tipo: 'texto' },
      { campo: 'direccion_texto', etiqueta: 'Dirección', tipo: 'texto', ancho: true },
      { campo: 'telefono_texto', etiqueta: 'Teléfono', tipo: 'texto' },
      { campo: 'contacto_texto', etiqueta: 'Contacto', tipo: 'texto' },
      { campo: 'equipo_texto', etiqueta: 'Equipo', tipo: 'texto' },
      { campo: 'motivo', etiqueta: 'Motivo', tipo: 'texto' },
    ],
  },
  {
    titulo: 'Revisión inicial',
    campos: [
      {
        campo: 'estado_equipo',
        etiqueta: 'Estado del equipo',
        tipo: 'opcion',
        opciones: [
          { value: 'operativo', label: 'Operativo' },
          { value: 'inoperativo', label: 'Inoperativo' },
        ],
      },
      { campo: 'ultimo_mantenimiento', etiqueta: 'Último mantenimiento', tipo: 'fecha' },
      {
        campo: 'limpieza',
        etiqueta: 'Limpieza del equipo',
        tipo: 'opcion',
        opciones: [
          { value: 'limpio', label: 'Limpio' },
          { value: 'sucio', label: 'Sucio' },
        ],
      },
      {
        campo: 'estado_cabezales',
        etiqueta: 'Cabezales',
        tipo: 'opcion',
        opciones: [
          { value: 'bueno', label: 'Bueno' },
          { value: 'regular', label: 'Regular' },
          { value: 'malo', label: 'Malo' },
        ],
      },
      {
        campo: 'sistema_proteccion',
        etiqueta: 'Sistema de protección',
        tipo: 'opcion',
        opciones: [
          { value: 'estabilizador', label: 'Estabilizador' },
          { value: 'ups', label: 'UPS' },
          { value: 'otro', label: 'Otro' },
        ],
      },
      { campo: 'sistema_proteccion_otro', etiqueta: 'Protección (otro)', tipo: 'texto' },
      { campo: 'tinta', etiqueta: 'Tinta', tipo: 'texto' },
      { campo: 'operador', etiqueta: 'Operador', tipo: 'texto' },
      { campo: 'voltaje_ln', etiqueta: 'Voltaje L+N', tipo: 'numero' },
      { campo: 'voltaje_lt', etiqueta: 'Voltaje L+T', tipo: 'numero' },
      { campo: 'voltaje_nt', etiqueta: 'Voltaje N+T', tipo: 'numero' },
    ],
  },
  {
    titulo: 'Informe del técnico',
    campos: [
      { campo: 'procedimiento', etiqueta: 'Procedimiento', tipo: 'largo', ancho: true },
      { campo: 'conclusion', etiqueta: 'Conclusión', tipo: 'largo', ancho: true },
      { campo: 'recomendaciones', etiqueta: 'Recomendaciones', tipo: 'largo', ancho: true },
      {
        campo: 'resultado',
        etiqueta: 'Resultado',
        tipo: 'opcion',
        opciones: [
          { value: 'resuelto', label: 'Resuelto' },
          { value: 'pendiente', label: 'Pendiente' },
        ],
      },
      { campo: 'requerimiento', etiqueta: 'Requerimiento', tipo: 'texto' },
    ],
  },
  {
    titulo: 'Labor',
    campos: [
      { campo: 'hora_llegada', etiqueta: 'Hora de llegada', tipo: 'hora' },
      { campo: 'hora_salida', etiqueta: 'Hora de salida', tipo: 'hora' },
      { campo: 'horas', etiqueta: 'Horas', tipo: 'numero' },
      { campo: 'garantia', etiqueta: 'Garantía', tipo: 'sino' },
      { campo: 'facturado', etiqueta: 'Facturado', tipo: 'sino' },
      { campo: 'firma_operador_presente', etiqueta: 'Firma del operador', tipo: 'sino' },
      { campo: 'firma_cliente_presente', etiqueta: 'Firma del cliente', tipo: 'sino' },
    ],
  },
];

const TODOS = GRUPOS.flatMap((g) => g.campos);

/** Valor del reporte como texto del formulario ('' = sin dato). */
function aTexto(r: HistoricoDetalle, c: Campo): string {
  const v = (r as unknown as Record<string, unknown>)[c.campo];
  if (v === null || v === undefined || v === 'sin_dato') return '';
  if (typeof v === 'boolean') return v ? 'si' : 'no';
  return String(v);
}

/** Texto del formulario al tipo que espera la base. */
function aValor(c: Campo, texto: string): string | number | boolean | null {
  const t = texto.trim();
  if (c.tipo === 'sino' && (c.campo === 'garantia' || c.campo === 'facturado')) return t || 'sin_dato';
  if (!t) return null;
  if (c.tipo === 'numero') return Number(t.replace(',', '.'));
  if (c.tipo === 'sino') return t === 'si';
  return t;
}

function validar(valores: Record<string, string>): string | null {
  for (const c of TODOS) {
    const t = valores[c.campo]?.trim();
    if (!t || c.tipo !== 'numero') continue;
    const n = Number(t.replace(',', '.'));
    if (!Number.isFinite(n) || n < 0) return `${c.etiqueta}: escribe un número válido.`;
    if (c.campo.startsWith('voltaje') && n > 1000) return `${c.etiqueta}: máximo 1000.`;
  }
  return null;
}

function validarRepuestos(filas: FilaRepuesto[]): string | null {
  for (const [i, f] of filas.entries()) {
    if (!f.descripcion.trim()) return `Repuesto ${i + 1}: escribe la descripción o quita la fila.`;
    const n = Number(f.cantidad.replace(',', '.'));
    if (!Number.isFinite(n) || n <= 0) return `Repuesto ${i + 1}: la cantidad debe ser mayor que cero.`;
  }
  return null;
}

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="rounded-xl border border-border p-4">
      <legend className="px-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{titulo}</legend>
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export function EditarHistorico({ reporte, onCancelar, onGuardado }: { reporte: HistoricoDetalle; onCancelar: () => void; onGuardado: () => void }) {
  const original = useMemo(() => Object.fromEntries(TODOS.map((c) => [c.campo, aTexto(reporte, c)])), [reporte]);
  const [valores, setValores] = useState<Record<string, string>>(original);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const repuestosOriginales = useMemo<FilaRepuesto[]>(
    () =>
      reporte.repuestos.map((r) => ({
        clave: `o${r.orden}`,
        codigo: r.codigo ?? '',
        descripcion: r.descripcion,
        cantidad: String(r.cantidad),
        tipo: r.tipo ?? '',
      })),
    [reporte],
  );
  const [repuestos, setRepuestos] = useState<FilaRepuesto[]>(repuestosOriginales);

  const cambiados = TODOS.filter((c) => valores[c.campo].trim() !== original[c.campo].trim());
  const repuestosCambiaron = JSON.stringify(repuestos.map(normalizarFila)) !== JSON.stringify(repuestosOriginales.map(normalizarFila));
  const totalCambios = cambiados.length + (repuestosCambiaron ? 1 : 0);
  // Cualquier cambio quita el aviso anterior: ya no describe lo que se ve.
  const poner = (campo: string, texto: string) => {
    setError(null);
    setValores((v) => ({ ...v, [campo]: texto }));
  };
  const cambiarRepuestos = (filas: FilaRepuesto[]) => {
    setError(null);
    setRepuestos(filas);
  };

  const guardar = async () => {
    const problema = validar(valores) ?? validarRepuestos(repuestos);
    if (problema) return setError(problema);
    const cambios: CambiosHistorico = Object.fromEntries(cambiados.map((c) => [c.campo, aValor(c, valores[c.campo])]));
    setGuardando(true);
    const r = await editar_historico(reporte.id, cambios);
    const rr = r.ok && repuestosCambiaron ? await editar_historico_repuestos(reporte.id, repuestos.map(normalizarFila)) : r;
    setGuardando(false);
    if (!r.ok) return setError(r.error);
    if (!rr.ok) return setError(`Los datos se guardaron, pero los repuestos no: ${rr.error}`);
    setError(null);
    onGuardado();
  };

  const control = (c: Campo) => {
    const id = `hist_${c.campo}`;
    const valor = valores[c.campo];
    const editado = valor.trim() !== original[c.campo].trim();
    const comun = { id, 'aria-label': c.etiqueta };
    let entrada: ReactNode;
    if (c.tipo === 'largo') {
      entrada = <Textarea {...comun} value={valor} rows={4} onChange={(e) => poner(c.campo, e.target.value)} className="min-h-24" />;
    } else if (c.tipo === 'opcion' || c.tipo === 'sino') {
      entrada = (
        <CustomSelect
          id={id}
          value={valor}
          onChange={(v) => poner(c.campo, v)}
          options={[{ value: '', label: 'Sin dato' }, ...(c.opciones ?? SI_NO)]}
          placeholder="Sin dato"
        />
      );
    } else {
      const tipo = c.tipo === 'fecha' ? 'date' : c.tipo === 'hora' ? 'time' : 'text';
      entrada = (
        <Input
          {...comun}
          type={tipo}
          inputMode={c.tipo === 'numero' ? 'decimal' : undefined}
          value={valor}
          placeholder={c.tipo === 'texto' || c.tipo === 'numero' ? 'Sin dato' : undefined}
          onChange={(e) => poner(c.campo, e.target.value)}
          className="min-h-11 sm:min-h-9"
        />
      );
    }
    return (
      <div key={c.campo} className={cn('min-w-0 space-y-1', c.ancho && 'sm:col-span-2')}>
        <label htmlFor={id} className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          {c.etiqueta}
          {editado && <span className="rounded-full bg-primary/10 px-1.5 text-[10px] font-semibold text-primary">cambiado</span>}
        </label>
        {entrada}
      </div>
    );
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void guardar();
      }}
    >
      {GRUPOS.map((g) => (
        <Grupo key={g.titulo} titulo={g.titulo}>
          {g.campos.map(control)}
        </Grupo>
      ))}
      <Grupo titulo={`Repuestos requeridos${repuestosCambiaron ? ' · cambiado' : ''}`}>
        <RepuestosEditables filas={repuestos} onCambiar={cambiarRepuestos} />
      </Grupo>
      <p className="text-xs text-muted-foreground">Lo que envió SIREP no se borra: queda guardado, y cada corrección se registra con quién y cuándo.</p>
      <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-card/95 py-3 backdrop-blur-sm">
        {error ? (
          <p role="alert" className="mr-auto text-sm text-destructive">
            {error}
          </p>
        ) : (
          <p className="mr-auto text-sm text-muted-foreground">
            {totalCambios === 0 ? 'Sin cambios.' : `${totalCambios} ${totalCambios === 1 ? 'cambio' : 'cambios'} sin guardar.`}
          </p>
        )}
        <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" disabled={guardando} onClick={onCancelar}>
          Cancelar
        </Button>
        <Button type="submit" className="min-h-11 sm:min-h-9" disabled={guardando || totalCambios === 0}>
          {guardando ? 'Guardando…' : 'Guardar cambios'}
        </Button>
      </div>
    </form>
  );
}
