'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import { actualizar_parametros, leerSesionEstable, parametros_actuales } from '@/lib/datos/actions';
import { Button } from '@/components/ui';
import { Switch } from '@/components/ui/switch';
import { FileImage, Hash, Mail, MessageSquareText, ShieldCheck } from 'lucide-react';
import { Chip, Esqueleto } from '@/components/panel';
import { claseCampo } from '../comun/clases';
import { MenuLateral, type OpcionMenu } from '../comun/MenuLateral';
import { CorreoAdmin } from './CorreoAdmin';

function unir(valores: string[]): string {
  return valores.join(', ');
}

function partir(texto: string): string[] {
  return texto
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

type Parametros = NonNullable<Awaited<ReturnType<typeof parametros_actuales>>>;

// Los valores del formulario como texto, para saber si hay cambios sin guardar.
function foto(d: Parametros): string {
  return JSON.stringify([
    d.formato_caso, d.formato_reporte, String(d.garantia_meses), String(d.plazo_misma_falla_horas), d.tarifa_no_cubierta,
    d.texto_conformidad, d.texto_legal, d.envio_correo, d.envio_whatsapp, d.pdf.logo, d.pdf.direccion,
    unir(d.pdf.telefonos), unir(d.pdf.correos), unir(d.pdf.redes), [d.pdf.marcas?.[0] ?? null, d.pdf.marcas?.[1] ?? null], d.pdf.color || '#8a3d8f',
  ]);
}

type SeccionParametros = 'reporte' | 'textos' | 'correo' | 'garantia' | 'numeracion';

const ICONOS: Record<SeccionParametros, ReactNode> = {
  reporte: <FileImage />,
  textos: <MessageSquareText />,
  correo: <Mail />,
  garantia: <ShieldCheck />,
  numeracion: <Hash />,
};

// Lo que más se usa arriba; la numeración casi nunca se toca.
const SECCIONES: (OpcionMenu<SeccionParametros> & { ayuda: string })[] = [
  { id: 'reporte', label: 'PDF del reporte', ayuda: 'Logo, marcas, color y datos de contacto del reporte que recibe el cliente.' },
  { id: 'textos', label: 'Textos y envío', ayuda: 'Textos al pie del reporte que firma el cliente y por dónde se le envía.' },
  { id: 'correo', label: 'Cuenta de correo', ayuda: '' },
  { id: 'garantia', label: 'Garantía y plazos', ayuda: 'Se usan para detectar visitas en garantía y la misma falla.' },
  { id: 'numeracion', label: 'Numeración', ayuda: 'Formato del número de caso y del número de reporte.', separar: true },
];

export function ParametrosAdmin() {
  const [seccion, setSeccion] = useState<SeccionParametros>('reporte');
  const [listo, setListo] = useState(false);
  const [guardadoComo, setGuardadoComo] = useState('');
  const [formatoCaso, setFormatoCaso] = useState('');
  const [formatoReporte, setFormatoReporte] = useState('');
  const [garantia, setGarantia] = useState('');
  const [plazo, setPlazo] = useState('');
  const [tarifa, setTarifa] = useState('');
  const [conformidad, setConformidad] = useState('');
  const [legal, setLegal] = useState('');
  const [correo, setCorreo] = useState(false);
  const [whatsapp, setWhatsapp] = useState(false);
  const [logo, setLogo] = useState<string | null>(null);
  const [direccion, setDireccion] = useState('');
  const [telefonos, setTelefonos] = useState('');
  const [correos, setCorreos] = useState('');
  const [redes, setRedes] = useState('');
  const [marcas, setMarcas] = useState<(string | null)[]>([null, null]);
  const [colorPdf, setColorPdf] = useState('#8a3d8f');

  const [original, setOriginal] = useState<Parametros | null>(null);

  const aplicar = (datos: Parametros) => {
      setFormatoCaso(datos.formato_caso);
      setFormatoReporte(datos.formato_reporte);
      setGarantia(String(datos.garantia_meses));
      setPlazo(String(datos.plazo_misma_falla_horas));
      setTarifa(datos.tarifa_no_cubierta);
      setConformidad(datos.texto_conformidad);
      setLegal(datos.texto_legal);
      setCorreo(datos.envio_correo);
      setWhatsapp(datos.envio_whatsapp);
      setLogo(datos.pdf.logo);
      setDireccion(datos.pdf.direccion);
      setTelefonos(unir(datos.pdf.telefonos));
      setCorreos(unir(datos.pdf.correos));
      setRedes(unir(datos.pdf.redes));
      setMarcas([datos.pdf.marcas?.[0] ?? null, datos.pdf.marcas?.[1] ?? null]);
      setColorPdf(datos.pdf.color || '#8a3d8f');
      setGuardadoComo(foto(datos));
      setOriginal(datos);
  };

  useEffect(() => {
    let vigente = true;
    parametros_actuales().then((datos) => {
      if (!vigente) return;
      if (datos) aplicar(datos);
      setListo(true);
    });
    return () => {
      vigente = false;
    };
  }, []);

  const leerImagen = (archivo: File | undefined, guardarEn: (valor: string) => void) => {
    if (!archivo) return;
    const lector = new FileReader();
    lector.onload = () => {
      if (typeof lector.result === 'string') guardarEn(lector.result);
    };
    lector.readAsDataURL(archivo);
  };
  const leerLogo = (archivo: File | undefined) => leerImagen(archivo, setLogo);
  const cambiarMarca = (indice: number, valor: string | null) =>
    setMarcas((actual) => actual.map((m, i) => (i === indice ? valor : m)));

  const guardar = async () => {
    const empresaId = leerSesionEstable()?.empresa.id;
    if (!empresaId) {
      toast.error('Inicia sesión para continuar.');
      return;
    }
    const meses = Number(garantia);
    const horas = Number(plazo);
    if (!Number.isFinite(meses) || meses < 0 || !Number.isFinite(horas) || horas < 0) {
      toast.error('Indica meses de garantía y plazo en horas.');
      return;
    }
    const resultado = await actualizar_parametros(empresaId, {
      formato_caso: formatoCaso.trim(),
      formato_reporte: formatoReporte.trim(),
      garantia_meses: meses,
      plazo_misma_falla_horas: horas,
      tarifa_no_cubierta: tarifa.trim(),
      texto_conformidad: conformidad.trim(),
      texto_legal: legal.trim(),
      envio_correo: correo,
      envio_whatsapp: whatsapp,
      pdf: {
        logo,
        direccion: direccion.trim(),
        telefonos: partir(telefonos),
        correos: partir(correos),
        redes: partir(redes),
        marcas,
        color: /^#[0-9a-f]{6}$/i.test(colorPdf) ? colorPdf : null,
      },
    });
    if (!resultado.ok) {
      toast.error(resultado.error);
      return;
    }
    toast.success('Parámetros guardados');
    const nuevos = await parametros_actuales();
    if (nuevos) aplicar(nuevos);
    else setGuardadoComo(actual);
  };

  const actual = JSON.stringify([
    formatoCaso, formatoReporte, garantia, plazo, tarifa, conformidad, legal, correo, whatsapp, logo, direccion,
    telefonos, correos, redes, marcas, colorPdf,
  ]);
  const cambios = listo && actual !== guardadoComo;

  if (!listo) return <Esqueleto filas={5} />;

  const colorValido = /^#[0-9a-f]{6}$/i.test(colorPdf) ? colorPdf : '#2563eb';
  const elegida = SECCIONES.find((x) => x.id === seccion) ?? SECCIONES[0];
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start">
      <MenuLateral titulo="Parámetros" opciones={SECCIONES} valor={seccion} onCambio={setSeccion} />
      {seccion === 'correo' ? (
        <CorreoAdmin />
      ) : (
        <form
          id="form-parametros"
          className="overflow-hidden rounded-xl border border-border bg-card shadow-sm"
          onSubmit={(e) => {
            e.preventDefault();
            void guardar();
          }}
        >
          <header className="flex items-start gap-2.5 border-b border-border px-4 py-3 sm:px-5">
            <span aria-hidden="true" className="mt-0.5 text-primary [&_svg]:size-[18px]">
              {ICONOS[elegida.id]}
            </span>
            <div>
              <h3 className="text-[15px] leading-tight font-bold">{elegida.label}</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">{elegida.ayuda}</p>
            </div>
          </header>

          <div className="divide-y divide-border">
            {seccion === 'reporte' && (
              <div className="grid grid-cols-1 gap-6 p-4 sm:p-5 xl:grid-cols-[minmax(0,1fr)_14rem]">
                <div className="divide-y divide-border">
                  <Fila etiqueta="Logo" ayuda="Va al centro del encabezado.">
                    <div className="flex items-center gap-3">
                      <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-muted">
                        {logo ? <Image src={logo} alt="Logo" width={48} height={48} className="size-12 object-contain" /> : <span className="text-[10px] text-muted-foreground">Sin logo</span>}
                      </div>
                      <label htmlFor="logo" className="cursor-pointer rounded-md px-2 py-1 text-sm font-semibold text-primary hover:bg-accent">
                        {logo ? 'Cambiar' : 'Elegir imagen'}
                        <input id="logo" type="file" accept="image/*" onChange={(e) => leerLogo(e.target.files?.[0])} className="sr-only" />
                      </label>
                      {logo && (
                        <button type="button" onClick={() => setLogo(null)} className="rounded-md px-2 py-1 text-sm text-muted-foreground hover:bg-muted">
                          Quitar
                        </button>
                      )}
                    </div>
                  </Fila>
                  {[0, 1].map((indice) => (
                    <Fila key={indice} etiqueta={`Marcas a la ${indice === 0 ? 'izquierda' : 'derecha'}`} ayuda="PNG o JPG, horizontal.">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-36 shrink-0 items-center overflow-hidden rounded-lg border border-border bg-muted px-2">
                          {marcas[indice] ? (
                            <Image src={marcas[indice] as string} alt="Marcas" width={128} height={40} className="h-9 w-auto object-contain object-left" />
                          ) : (
                            <span className="text-[10px] text-muted-foreground">Sin imagen</span>
                          )}
                        </div>
                        <label htmlFor={`marcas-${indice}`} className="cursor-pointer rounded-md px-2 py-1 text-sm font-semibold text-primary hover:bg-accent">
                          {marcas[indice] ? 'Cambiar' : 'Elegir'}
                          <input
                            id={`marcas-${indice}`}
                            type="file"
                            accept="image/png,image/jpeg"
                            onChange={(e) => leerImagen(e.target.files?.[0], (valor) => cambiarMarca(indice, valor))}
                            className="sr-only"
                          />
                        </label>
                        {marcas[indice] && (
                          <button type="button" onClick={() => cambiarMarca(indice, null)} className="rounded-md px-2 py-1 text-sm text-muted-foreground hover:bg-muted">
                            Quitar
                          </button>
                        )}
                      </div>
                    </Fila>
                  ))}
                  <Fila etiqueta="Color" ayuda="Franjas de arriba y abajo." htmlFor="color-pdf">
                    <span className="flex items-center gap-2">
                      <input id="color-pdf" type="color" value={colorValido} onChange={(e) => setColorPdf(e.target.value)} className="h-10 w-12 cursor-pointer rounded-md border border-input bg-card" />
                      <span className="font-mono text-xs text-muted-foreground">{colorPdf}</span>
                    </span>
                  </Fila>
                  <Fila etiqueta="Teléfonos" ayuda="Separados por coma." htmlFor="telefonos">
                    <input id="telefonos" value={telefonos} onChange={(e) => setTelefonos(e.target.value)} className={claseCampo} />
                  </Fila>
                  <Fila etiqueta="Correos" ayuda="Separados por coma." htmlFor="correos">
                    <input id="correos" value={correos} onChange={(e) => setCorreos(e.target.value)} className={claseCampo} />
                  </Fila>
                  <Fila etiqueta="Redes" ayuda="Separadas por coma." htmlFor="redes">
                    <input id="redes" value={redes} onChange={(e) => setRedes(e.target.value)} className={claseCampo} />
                  </Fila>
                  <Fila etiqueta="Dirección" htmlFor="direccion">
                    <input id="direccion" value={direccion} onChange={(e) => setDireccion(e.target.value)} className={claseCampo} />
                  </Fila>
                </div>
                <VistaPrevia logo={logo} marcas={marcas} color={colorValido} numero={formatoReporte} direccion={direccion} />
              </div>
            )}

            {seccion === 'textos' && (
              <div className="divide-y divide-border px-4 sm:px-5">
                <Fila etiqueta="Texto de conformidad" ayuda="Lo firma el cliente." htmlFor="conformidad">
                  <textarea id="conformidad" rows={2} value={conformidad} onChange={(e) => setConformidad(e.target.value)} className={`${claseCampo} h-auto py-2 md:h-auto`} />
                </Fila>
                <Fila etiqueta="Texto legal" ayuda="Opcional. Va al final del PDF." htmlFor="legal">
                  <textarea id="legal" rows={2} value={legal} onChange={(e) => setLegal(e.target.value)} className={`${claseCampo} h-auto py-2 md:h-auto`} />
                </Fila>
                <Fila etiqueta="Enviar por correo" ayuda="Al cerrar el reporte.">
                  <Switch checked={correo} onCheckedChange={setCorreo} aria-label="Enviar el reporte por correo" />
                </Fila>
                <Fila etiqueta="Enviar por WhatsApp" ayuda="Al cerrar el reporte.">
                  <Switch checked={whatsapp} onCheckedChange={setWhatsapp} aria-label="Enviar el reporte por WhatsApp" />
                </Fila>
              </div>
            )}

            {seccion === 'garantia' && (
              <div className="divide-y divide-border px-4 sm:px-5">
                <Fila etiqueta="Meses de garantía" htmlFor="garantia">
                  <input id="garantia" type="number" min={0} value={garantia} onChange={(e) => setGarantia(e.target.value)} className={`${claseCampo} max-w-32`} />
                </Fila>
                <Fila etiqueta="Plazo de misma falla" ayuda="Horas para considerar que volvió la misma falla." htmlFor="plazo">
                  <span className="flex items-center gap-2">
                    <input id="plazo" type="number" min={0} value={plazo} onChange={(e) => setPlazo(e.target.value)} className={`${claseCampo} max-w-32`} />
                    <span className="text-sm text-muted-foreground">horas</span>
                  </span>
                </Fila>
                <Fila etiqueta="Tarifa no cubierta" ayuda="Se muestra cuando la visita no está en garantía." htmlFor="tarifa">
                  <input id="tarifa" value={tarifa} onChange={(e) => setTarifa(e.target.value)} className={claseCampo} />
                </Fila>
              </div>
            )}

            {seccion === 'numeracion' && (
              <div className="divide-y divide-border px-4 sm:px-5">
                <Fila etiqueta="Formato de caso" ayuda="{AAAA}: año · {NNNNN}: correlativo." htmlFor="formato-caso">
                  <input id="formato-caso" value={formatoCaso} onChange={(e) => setFormatoCaso(e.target.value)} className={`${claseCampo} max-w-72 font-mono`} />
                </Fila>
                <Fila etiqueta="Formato de reporte" ayuda="{AAAA}: año · {NNNNN}: correlativo." htmlFor="formato-reporte">
                  <input id="formato-reporte" value={formatoReporte} onChange={(e) => setFormatoReporte(e.target.value)} className={`${claseCampo} max-w-72 font-mono`} />
                </Fila>
              </div>
            )}
          </div>

          <footer className="sticky bottom-0 flex items-center justify-end gap-3 border-t border-border bg-card/95 px-4 py-3 backdrop-blur sm:px-5">
            {cambios ? <Chip tono="alerta">Hay cambios sin guardar</Chip> : <span className="text-xs text-muted-foreground">Todo guardado</span>}
            {cambios && original && (
              <Button type="button" variant="outline" className="h-11 px-4 md:h-10" onClick={() => aplicar(original)}>
                Descartar
              </Button>
            )}
            <Button type="submit" className="h-11 px-5 md:h-10" disabled={!cambios}>
              Guardar
            </Button>
          </footer>
        </form>
      )}
    </div>
  );
}

// Una fila de ajuste: nombre y ayuda a la izquierda, el campo a la derecha.
function Fila({ etiqueta, ayuda, htmlFor, children }: { etiqueta: string; ayuda?: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-[13rem_minmax(0,1fr)] sm:items-center sm:gap-4">
      <div>
        <label htmlFor={htmlFor} className="text-sm font-medium text-foreground">
          {etiqueta}
        </label>
        {ayuda && <p className="text-xs text-muted-foreground">{ayuda}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function VistaPrevia({ logo, marcas, color, numero, direccion }: { logo: string | null; marcas: (string | null)[]; color: string; numero: string; direccion: string }) {
  return (
    <div className="space-y-2 xl:sticky xl:top-4 xl:self-start">
      <span className="text-sm text-muted-foreground">Vista previa</span>
      <div className="mx-auto flex aspect-[8.5/11] max-w-56 flex-col overflow-hidden rounded-lg border border-border bg-white text-neutral-800 shadow-md">
        <div className="h-2" style={{ background: '#3a3a47', borderBottom: `3px solid ${color}` }} />
        <div className="flex items-center justify-between gap-1 px-2 py-2">
          <div className="h-6 w-14">{marcas[0] && <Image src={marcas[0]} alt="" width={56} height={24} className="h-6 w-14 object-contain" />}</div>
          <div className="grid size-10 place-items-center overflow-hidden rounded-full bg-neutral-100">
            {logo && <Image src={logo} alt="" width={40} height={40} className="size-10 object-contain" />}
          </div>
          <div className="h-6 w-14">{marcas[1] && <Image src={marcas[1]} alt="" width={56} height={24} className="h-6 w-14 object-contain" />}</div>
        </div>
        <p className="text-center text-[8px] font-bold">
          REPORTE TÉCNICO <span className="text-red-600">N° {numero || 'RT-0001'}</span>
        </p>
        <div className="flex flex-col gap-1 px-2.5 py-1.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-2 rounded-sm border border-neutral-300" />
          ))}
          <div className="h-8 rounded border border-neutral-300" />
          <div className="h-3 rounded border border-neutral-300" />
        </div>
        <div className="mt-auto px-2 pb-1 text-center text-[6px] text-neutral-500">{direccion}</div>
        <div className="h-4" style={{ background: '#3a3a47', borderTop: `2px solid ${color}` }} />
      </div>
    </div>
  );
}
