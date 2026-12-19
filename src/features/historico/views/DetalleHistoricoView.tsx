'use client';

// Detalle de un reporte en papel del histórico.
// Arriba, lo que identifica el reporte (talonario, fecha, cliente, archivo).
// Al centro, el informe del técnico en una sola tarjeta; al lado, solo los
// datos que el papel sí tiene (lo vacío se resume en una línea, no ocupa
// una fila con "—"). El escaneo y el texto sin formato quedan plegados.
// Con "Editar", el escaneo con zoom queda al lado del formulario completo.

import { Suspense, useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Archive, ArrowLeft, ChevronDown, ExternalLink, FileText, Pencil, TriangleAlert } from 'lucide-react';
import { firmar_escaneo, historico_detalle, leerSesionEstable, type HistoricoDetalle } from '@/lib/datos/actions';
import { leerVolver, type Volver } from '@/lib/navegacion/volver';
import { useRegistrarTitulo } from '@/components/layout/header/PageTitleContext';
import { Badge } from '@/components/ui';
import { cn } from '@/lib/utils';
import { VinculoHistorico } from '../components/VinculoHistorico';
import { VisorEscaneo } from '../components/VisorEscaneo';
import { EditarHistorico } from '../components/EditarHistorico';

const fechaCorta = (f: string | null) => (f ? f.split('-').reverse().join('/') : null);
const SI_NO = { si: 'Sí', no: 'No', sin_dato: null } as const;
const TIPO_REPUESTO = { venta: 'Venta', descarte: 'Descarte', garantia: 'Garantía' } as const;
const VALORES: Record<string, string> = {
  operativo: 'Operativo',
  inoperativo: 'Inoperativo',
  limpio: 'Limpio',
  sucio: 'Sucio',
  bueno: 'Bueno',
  regular: 'Regular',
  malo: 'Malo',
  estabilizador: 'Estabilizador',
  ups: 'UPS',
  otro: 'Otro',
  resuelto: 'Resuelto',
  pendiente: 'Pendiente',
};
// Claves de datos_originales que ya se muestran en otro lugar.
const YA_MOSTRADAS = new Set(['nombre_archivo']);

type Valor = string | number | null | undefined;
const hay = (v: Valor) => v !== null && v !== undefined && String(v).trim() !== '';

function Tarjeta({ titulo, accion, children, className }: { titulo?: string; accion?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-xl border border-border bg-card shadow-sm', className)}>
      {titulo ? (
        <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          <h3 className="text-sm font-semibold text-foreground">{titulo}</h3>
          {accion}
        </header>
      ) : null}
      <div className="p-4">{children}</div>
    </section>
  );
}

function Plegable({ titulo, detalle, children, onAbrir }: { titulo: string; detalle?: string; children: ReactNode; onAbrir?: () => void }) {
  return (
    <details className="group rounded-xl border border-border bg-card shadow-sm" onToggle={(e) => (e.currentTarget.open ? onAbrir?.() : undefined)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
        <span className="text-sm font-semibold text-foreground">
          {titulo}
          {detalle ? <span className="ml-2 font-normal text-muted-foreground">{detalle}</span> : null}
        </span>
        <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-border p-4">{children}</div>
    </details>
  );
}

function DetalleHistoricoContenido() {
  const { id } = useParams<{ id: string }>();
  const [reporte, setReporte] = useState<HistoricoDetalle | null>(null);
  const [cargando, setCargando] = useState(true);
  // A dónde vuelve el botón de arriba (lista con sus filtros o ficha del cliente).
  const [volver] = useState<Volver>(() => (typeof window === 'undefined' ? { url: '/historico', etiqueta: 'Histórico' } : leerVolver()));
  // El escaneo se firma y se carga solo cuando se pide (ahorra transferencia).
  // Contrato v2: una imagen por página; cada página se firma al mostrarla.
  const [enlaces, setEnlaces] = useState<Record<string, string>>({});
  const [verEscaneo, setVerEscaneo] = useState(false);
  const [editando, setEditando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const sesion = useSyncExternalStore(
    () => () => {},
    leerSesionEstable,
    () => null,
  );
  const roles = sesion?.rolesVigentes ?? [];
  // Vinculan y corrigen el Gerente y el Coordinador (la base vuelve a comprobarlo).
  const puedeVincular = roles.some((r) => r === 'superadmin' || r === 'gerente' || r === 'coordinador');
  useRegistrarTitulo(reporte ? `Talonario ${reporte.numero_talonario ?? 'sin N°'}` : 'Reporte en papel', 'Reporte histórico digitalizado por SIREP', Archive);

  const cargar = useCallback(async () => {
    const r = await historico_detalle(id);
    setReporte(r);
    setCargando(false);
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargar();
  }, [cargar]);

  const paginas = reporte ? (reporte.escaneo_paginas_rutas ?? [reporte.escaneo_ruta]) : [];

  // El enlace firmado se reutiliza mientras no vence (firmar_escaneo lo guarda).
  const firmar = useCallback(async (ruta: string) => {
    const url = await firmar_escaneo(ruta);
    if (url) setEnlaces((previos) => ({ ...previos, [ruta]: url }));
    return url;
  }, []);

  // Se abre la pestaña al instante (si no, el navegador la bloquea) y luego se le da el enlace.
  const abrirEscaneo = async () => {
    const ventana = window.open('', '_blank');
    const ruta = paginas[0];
    const url = ruta ? (enlaces[ruta] ?? (await firmar(ruta))) : null;
    if (ventana && url) ventana.location.href = url;
    else ventana?.close();
  };

  if (cargando) return <p className="text-sm text-muted-foreground">Cargando…</p>;
  if (!reporte) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">No se encontró el reporte o no tienes acceso.</p>
        <Link href={volver.url} className="text-sm font-semibold text-primary hover:underline">
          Volver
        </Link>
      </div>
    );
  }

  const r = reporte;
  // Campos que la lectura marcó con confianza baja o como ilegibles: revisar con el papel.
  const dudoso = (campo: string) => {
    const c = r.revision_campos[campo];
    return !!c && (c.confianza === 'baja' || c.estado === 'ilegible');
  };
  const opcion = (v: string | null) => (v ? (VALORES[v] ?? v) : null);

  // Un dato: valor, lo que decía el papel si se corrigió y aviso si la lectura es dudosa.
  const dato = (campo: string, valor: Valor) => {
    const original = r.datos_originales[campo];
    return (
      <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
        {hay(valor) ? valor : <span className="text-muted-foreground">—</span>}
        {typeof original === 'string' && original ? <span className="text-xs text-muted-foreground">(papel: «{original}»)</span> : null}
        {dudoso(campo) ? (
          <Badge variant="outline" className="gap-1 text-xs">
            <TriangleAlert className="size-3" />
            Revisar
          </Badge>
        ) : null}
      </span>
    );
  };

  // Filas de una lista: las vacías (y sin aviso) se juntan en "Sin dato: …".
  const lista = (filas: { etiqueta: string; campo: string; valor: Valor }[]) => {
    const llenas = filas.filter((f) => hay(f.valor) || dudoso(f.campo));
    const vacias = filas.filter((f) => !hay(f.valor) && !dudoso(f.campo)).map((f) => f.etiqueta.toLowerCase());
    return (
      <>
        {llenas.length > 0 ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            {llenas.map((f) => (
              <div key={f.campo} className="contents">
                <dt className="text-muted-foreground">{f.etiqueta}</dt>
                <dd className="min-w-0 font-medium break-words">{dato(f.campo, f.valor)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {vacias.length > 0 ? (
          <p className={cn('text-xs text-muted-foreground', llenas.length > 0 && 'mt-3 border-t border-border pt-2')}>
            Sin dato en el papel: {vacias.join(', ')}.
          </p>
        ) : null}
      </>
    );
  };

  const voltajes = [
    r.voltaje_ln === null ? null : `L+N ${r.voltaje_ln}`,
    r.voltaje_lt === null ? null : `L+T ${r.voltaje_lt}`,
    r.voltaje_nt === null ? null : `N+T ${r.voltaje_nt}`,
  ]
    .filter(Boolean)
    .join(' · ');
  const horario = [r.hora_llegada, r.hora_salida].some(hay) ? `${r.hora_llegada ?? '—'} – ${r.hora_salida ?? '—'}` : null;
  const firmas = [
    r.firma_operador_presente === null ? null : `operador ${r.firma_operador_presente ? 'sí' : 'no'}`,
    r.firma_cliente_presente === null ? null : `cliente ${r.firma_cliente_presente ? 'sí' : 'no'}`,
  ]
    .filter(Boolean)
    .join(' · ');
  const otros = Object.entries(r.datos_originales).filter(([k]) => !YA_MOSTRADAS.has(k));
  // Las páginas convertidas (contrato v2) son imágenes aunque el original fuera PDF.
  const esImagen = r.escaneo_tipo.startsWith('image/') || (r.escaneo_paginas_rutas?.length ?? 0) > 0;
  const tituloEscaneo = `Escaneo del talonario ${r.numero_talonario ?? 'sin N°'}`;

  if (editando) {
    return (
      <div className="space-y-4 pb-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Corregir reporte en papel</p>
            <h2 className="text-xl font-bold text-foreground">Talonario {r.numero_talonario ?? 'sin N°'}</h2>
          </div>
          <p className="text-sm text-muted-foreground">Compara con el papel y completa lo que falte.</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
          <VisorEscaneo
            paginas={paginas}
            esImagen={esImagen}
            titulo={tituloEscaneo}
            firmar={firmar}
            className="h-[70vh] lg:sticky lg:top-4 lg:h-[calc(100dvh-7rem)]"
          />
          <EditarHistorico
            reporte={r}
            onCancelar={() => setEditando(false)}
            onGuardado={() => {
              setEditando(false);
              setAviso('Cambios guardados.');
              void cargar();
            }}
          />
        </div>
      </div>
    );
  }
  const resultado = opcion(r.resultado);

  const informe = [
    { titulo: 'Motivo', campo: 'motivo', texto: r.motivo },
    { titulo: 'Procedimiento', campo: 'procedimiento', texto: r.procedimiento },
    { titulo: 'Conclusión', campo: 'conclusion', texto: r.conclusion },
    { titulo: 'Recomendaciones', campo: 'recomendaciones', texto: r.recomendaciones },
  ];

  return (
    <div className="space-y-4 pb-8">
      <Link href={volver.url} className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {volver.etiqueta}
      </Link>
      {aviso ? (
        <p role="status" className="rounded-lg border border-emerald-600/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-300">
          {aviso}
        </p>
      ) : null}

      {/* Cabecera: qué reporte es y de quién */}
      <section className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Reporte en papel</p>
            <h2 className="text-xl font-bold text-foreground">
              Talonario {r.numero_talonario ?? 'sin N°'}
              <span className="ml-2 text-base font-medium text-muted-foreground tabular-nums">{fechaCorta(r.fecha) ?? 'sin fecha'}</span>
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {resultado ? (
              <Badge
                variant="outline"
                className={
                  r.resultado === 'resuelto'
                    ? 'border-emerald-600/40 text-emerald-700 dark:text-emerald-400'
                    : 'border-amber-600/40 text-amber-700 dark:text-amber-400'
                }
              >
                {resultado}
              </Badge>
            ) : null}
            <Badge variant="outline">{r.vinculado ? 'Vinculado' : 'Sin vincular'}</Badge>
            {puedeVincular ? (
              <button
                type="button"
                onClick={() => {
                  setAviso(null);
                  setEditando(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <Pencil className="size-4" />
                Editar
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void abrirEscaneo()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-semibold text-primary hover:bg-muted"
            >
              <FileText className="size-4" />
              Ver escaneo
              <ExternalLink className="size-3.5" />
            </button>
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-border pt-4 text-sm lg:grid-cols-4">
          {[
            { etiqueta: 'Cliente', campo: 'cliente_texto', valor: r.cliente },
            { etiqueta: 'Archivo', campo: 'nombre_archivo', valor: r.nombre_archivo },
            { etiqueta: 'Equipo', campo: 'equipo_texto', valor: r.equipo },
            { etiqueta: 'Técnico', campo: 'tecnico_texto', valor: r.tecnico },
            { etiqueta: 'Dirección', campo: 'direccion_texto', valor: r.direccion_texto },
            { etiqueta: 'Sede vinculada', campo: 'sede_id', valor: r.sede },
            { etiqueta: 'Contacto', campo: 'contacto_texto', valor: r.contacto_texto },
            { etiqueta: 'Teléfono', campo: 'telefono_texto', valor: r.telefono_texto },
          ]
            .filter((f) => hay(f.valor) || dudoso(f.campo))
            .map((f) => (
              <div key={f.campo} className="min-w-0">
                <dt className="text-xs text-muted-foreground">{f.etiqueta}</dt>
                <dd className="font-medium break-words">
                  {f.campo === 'nombre_archivo' ? <span className="font-mono text-[13px]">{f.valor}</span> : dato(f.campo, f.valor)}
                </dd>
              </div>
            ))}
        </dl>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start 2xl:grid-cols-[minmax(0,1fr)_26rem]">
        {/* Informe del técnico */}
        <div className="space-y-4">
          <Tarjeta titulo="Informe del técnico">
            <div className="divide-y divide-border">
              {informe.map((s) => (
                <div key={s.campo} className="py-3 first:pt-0 last:pb-0">
                  <h4 className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{s.titulo}</h4>
                  {hay(s.texto) || dudoso(s.campo) ? (
                    <div className="text-[15px] leading-relaxed whitespace-pre-line text-foreground">{dato(s.campo, s.texto)}</div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Sin dato en el papel.</p>
                  )}
                </div>
              ))}
              {r.requerimiento ? (
                <div className="py-3 last:pb-0">
                  <h4 className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Requerimiento</h4>
                  <p className="text-[15px] whitespace-pre-line">{r.requerimiento}</p>
                </div>
              ) : null}
            </div>
          </Tarjeta>

          <Tarjeta titulo={`Repuestos${r.repuestos.length ? ` (${r.repuestos.length})` : ''}`}>
            {r.repuestos.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {otros.some(([k]) => k.startsWith('repuestos'))
                  ? 'Los repuestos del papel no se pudieron ordenar: están en "Texto leído sin formato".'
                  : 'Sin repuestos.'}
              </p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {r.repuestos.map((p) => (
                  <li key={p.orden} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                    <span className="min-w-0">
                      {p.codigo ? <span className="mr-2 font-mono text-[13px] text-muted-foreground">{p.codigo}</span> : null}
                      {p.descripcion}
                    </span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {p.cantidad} · {p.tipo ? TIPO_REPUESTO[p.tipo] : 'Sin marcar'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
        </div>

        {/* Datos del formulario: solo lo que hay */}
        <div className="space-y-4">
          <Tarjeta titulo="Revisión inicial">
            {lista([
              { etiqueta: 'Estado', campo: 'estado_equipo', valor: opcion(r.estado_equipo) },
              { etiqueta: 'Último mant.', campo: 'ultimo_mantenimiento', valor: fechaCorta(r.ultimo_mantenimiento) },
              { etiqueta: 'Limpieza', campo: 'limpieza', valor: opcion(r.limpieza) },
              { etiqueta: 'Cabezales', campo: 'estado_cabezales', valor: opcion(r.estado_cabezales) },
              {
                etiqueta: 'Protección',
                campo: 'sistema_proteccion',
                valor: [opcion(r.sistema_proteccion), r.sistema_proteccion_otro].filter(Boolean).join(': '),
              },
              { etiqueta: 'Tinta', campo: 'tinta', valor: r.tinta },
              { etiqueta: 'Voltajes', campo: 'voltaje_ln', valor: voltajes },
              { etiqueta: 'Operador', campo: 'operador', valor: r.operador },
            ])}
          </Tarjeta>
          <Tarjeta titulo="Labor">
            {lista([
              { etiqueta: 'Horario', campo: 'hora_llegada', valor: horario },
              { etiqueta: 'Horas', campo: 'horas', valor: r.horas },
              { etiqueta: 'Garantía', campo: 'garantia', valor: SI_NO[r.garantia] },
              { etiqueta: 'Facturado', campo: 'facturado', valor: SI_NO[r.facturado] },
              { etiqueta: 'Firmas', campo: 'firmas', valor: firmas },
            ])}
          </Tarjeta>
          <p className="px-1 text-xs text-muted-foreground">
            Revisado en SIREP{r.revisado_por ? ` por ${r.revisado_por}` : ''}.
            {r.editado_en
              ? ` Corregido en RP-TECH${r.editado_por_nombre ? ` por ${r.editado_por_nombre}` : ''} el ${new Date(r.editado_en).toLocaleDateString('es-PE', { timeZone: 'America/Lima' })} (${r.ediciones.length} ${r.ediciones.length === 1 ? 'cambio' : 'cambios'}).`
              : ''}
            {r.vinculado_en && r.vinculado_por_nombre ? ` Vinculado por ${r.vinculado_por_nombre}.` : ''}
          </p>
        </div>
      </div>

      {puedeVincular ? <VinculoHistorico reporte={r} onGuardado={cargar} /> : null}

      <Plegable titulo="Escaneo del papel" detalle="Se carga al abrirlo." onAbrir={() => setVerEscaneo(true)}>
        {verEscaneo ? <VisorEscaneo paginas={paginas} esImagen={esImagen} titulo={tituloEscaneo} firmar={firmar} className="h-[80vh]" /> : null}
      </Plegable>

      {otros.length > 0 ? (
        <Plegable titulo="Texto leído sin formato" detalle={`${otros.length} ${otros.length === 1 ? 'dato' : 'datos'} que no encajaron en el formulario`}>
          <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-[12rem_1fr]">
            {otros.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted-foreground">{k.replace(/_/g, ' ')}</dt>
                <dd className="whitespace-pre-line break-words">{typeof v === 'string' ? v : JSON.stringify(v)}</dd>
              </div>
            ))}
          </dl>
        </Plegable>
      ) : null}
    </div>
  );
}

export function DetalleHistoricoView() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando…</p>}>
      <DetalleHistoricoContenido />
    </Suspense>
  );
}
