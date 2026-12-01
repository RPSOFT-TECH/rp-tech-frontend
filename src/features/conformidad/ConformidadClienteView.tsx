'use client';

// RPT-S4-T11: página pública que abre el cliente desde el enlace de
// conformidad. Sin cuenta: todo depende del token del enlace. Muestra el
// reporte con letra grande, pide nombre y firma, y al firmar el reporte se
// cierra en el sistema.

import { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LienzoFirma } from '@/features/servicios/components/reporte/LienzoFirma';
import { firmarConformidad, verConformidad, type ResumenConformidad } from '@/lib/datos/conformidad';

type Estado = 'cargando' | 'invalido' | 'listo' | 'firmado';

function Dato({ titulo, texto }: { titulo: string; texto: string | null | undefined }) {
  if (!texto) return null;
  return (
    <div>
      <p className="text-sm font-semibold text-muted-foreground">{titulo}</p>
      <p className="whitespace-pre-wrap text-lg leading-relaxed text-foreground">{texto}</p>
    </div>
  );
}

function ConformidadContenido() {
  const { token } = useParams<{ token: string }>();
  const [estado, setEstado] = useState<Estado>('cargando');
  const [resumen, setResumen] = useState<ResumenConformidad | null>(null);
  const [nombre, setNombre] = useState('');
  const [firma, setFirma] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vigente = true;
    verConformidad(token).then((r) => {
      if (!vigente) return;
      setResumen(r);
      setEstado(r ? 'listo' : 'invalido');
    });
    return () => {
      vigente = false;
    };
  }, [token]);

  async function firmar() {
    setError(null);
    if (!nombre.trim() || !firma) {
      setError('Escribe tu nombre, firma en el recuadro y pulsa "Guardar firma".');
      return;
    }
    setEnviando(true);
    const fallo = await firmarConformidad(token, nombre.trim(), firma);
    setEnviando(false);
    if (fallo) setError(fallo);
    else setEstado('firmado');
  }

  if (estado === 'cargando') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </main>
    );
  }

  if (estado === 'invalido') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-sm text-center space-y-2">
          <h1 className="text-2xl font-bold text-foreground">Enlace no válido</h1>
          <p className="text-muted-foreground">El enlace ya se usó, venció o no es correcto. Pide uno nuevo al técnico.</p>
        </div>
      </main>
    );
  }

  if (estado === 'firmado') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-sm text-center space-y-3">
          <CheckCircle2 className="mx-auto size-12 text-emerald-600" />
          <h1 className="text-2xl font-bold text-foreground">¡Gracias!</h1>
          <p className="text-muted-foreground">Registramos tu conformidad. Te enviaremos el reporte en PDF a tu correo.</p>
        </div>
      </main>
    );
  }

  const r = resumen!;
  return (
    <main className="min-h-screen bg-background px-4 py-6">
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="space-y-1">
          <p className="text-sm font-semibold text-muted-foreground">{r.empresa}</p>
          <h1 className="text-2xl font-extrabold text-foreground">Conformidad del servicio</h1>
          <p className="text-base text-muted-foreground">
            Caso {r.numero_caso}
            {r.numero_reporte ? ` · Reporte ${r.numero_reporte}` : ''}
          </p>
        </header>

        <section className="space-y-4 rounded-xl border border-border bg-card p-4">
          <Dato titulo="Cliente" texto={r.cliente} />
          <Dato titulo="Equipo" texto={r.equipo} />
          <Dato titulo="Lo que se reportó" texto={r.incidencia} />
          <Dato titulo="Procedimiento" texto={r.procedimiento} />
          <Dato titulo="Conclusión" texto={r.conclusion} />
          <Dato titulo="Recomendaciones" texto={r.recomendaciones} />
          {r.repuestos.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-muted-foreground">Repuestos</p>
              <ul className="text-lg text-foreground">
                {r.repuestos.map((rep, i) => (
                  <li key={i}>
                    {rep.cantidad} × {rep.descripcion} ({rep.tipo})
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Dato
            titulo="Resultado"
            texto={r.resultado === 'resuelto' ? 'Resuelto' : `Queda pendiente: ${r.requerimiento ?? ''}`}
          />
          <Dato titulo="Técnico" texto={r.tecnico} />
        </section>

        <section className="space-y-3">
          <LienzoFirma
            titulo="Tu firma"
            nombre={nombre}
            onNombre={setNombre}
            firma={firma}
            editable={!enviando}
            onFirma={setFirma}
            onBorrar={() => setFirma(null)}
          />
          {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
          <Button type="button" onClick={() => void firmar()} disabled={enviando} className="min-h-12 w-full text-base font-bold">
            {enviando ? 'Enviando...' : 'Firmar y dar conformidad'}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            El enlace vence el {new Date(r.vence_en).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' })}.
          </p>
        </section>
      </div>
    </main>
  );
}

// Next 16 (Cache Components): leer los parámetros de la URL en un componente de
// cliente obliga a envolverlo en Suspense, igual que las demás páginas dinámicas.
export function ConformidadClienteView() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-background">
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </main>
      }
    >
      <ConformidadContenido />
    </Suspense>
  );
}
