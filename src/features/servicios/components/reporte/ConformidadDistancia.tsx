'use client';

// RPT-S4-T11: en un servicio remoto el cliente no puede firmar en el celular
// del técnico. El técnico pide la conformidad a distancia: se crea un enlace
// (vence a las 48 h) que copia para WhatsApp o envía por correo. Cuando el
// cliente firma, el reporte se cierra solo y el PDF le llega al correo.

import { useState } from 'react';
import { Copy, Link2, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { crearConformidadRemota, enlaceConformidad, enviarEnlacePorCorreo } from '@/lib/datos/conformidad';

interface Props {
  reporteId: string;
  resultado: string;
  requerimiento: string;
  /** Lo que aún falta para cerrar: con faltas no se puede pedir la conformidad. */
  faltas: string[];
  bloqueado: boolean;
}

export function ConformidadDistancia({ reporteId, resultado, requerimiento, faltas, bloqueado }: Props) {
  const [enlace, setEnlace] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function crear() {
    setAviso(null);
    if ((resultado === 'pendiente' || resultado === 'parcial') && !requerimiento.trim()) {
      setAviso('Indica el requerimiento para dejar el reporte pendiente.');
      return;
    }
    setOcupado(true);
    const r = await crearConformidadRemota(reporteId, resultado, requerimiento.trim() || null);
    setOcupado(false);
    if (r.ok) setEnlace(enlaceConformidad(r.datos));
    else setAviso(r.error ?? 'No se pudo crear el enlace.');
  }

  async function copiar() {
    if (!enlace) return;
    try {
      await navigator.clipboard.writeText(enlace);
      setAviso('Enlace copiado. Pégalo en WhatsApp para el cliente.');
    } catch {
      setAviso('No se pudo copiar: selecciona el enlace y cópialo a mano.');
    }
  }

  async function enviarCorreo() {
    if (!enlace) return;
    setOcupado(true);
    const r = await enviarEnlacePorCorreo(reporteId, enlace);
    setOcupado(false);
    setAviso(r.ok ? `Enlace enviado a ${r.datos}.` : (r.error ?? 'No se pudo enviar el correo.'));
  }

  return (
    <div className="rounded-xl border border-border bg-card p-3 space-y-3 shadow-sm">
      <div>
        <p className="text-sm font-bold text-foreground">Conformidad a distancia</p>
        <p className="text-xs text-muted-foreground">
          Servicio remoto: el cliente firma desde un enlace. Al firmar, el reporte se cierra y el PDF le llega al correo.
        </p>
      </div>

      {!enlace ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => void crear()}
          disabled={bloqueado || ocupado || !resultado || faltas.length > 0}
          className="min-h-11 w-full gap-2 font-semibold"
        >
          <Link2 className="size-4" />
          Pedir conformidad a distancia
        </Button>
      ) : (
        <div className="space-y-2">
          <input
            readOnly
            value={enlace}
            onFocus={(e) => e.currentTarget.select()}
            aria-label="Enlace de conformidad"
            className="h-11 w-full rounded-lg border border-input bg-muted/40 px-3 font-mono text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" onClick={() => void copiar()} className="min-h-11 gap-2">
              <Copy className="size-4" />
              Copiar enlace
            </Button>
            <Button type="button" variant="outline" onClick={() => void enviarCorreo()} disabled={ocupado} className="min-h-11 gap-2">
              <Mail className="size-4" />
              Enviar por correo
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Vence en 48 horas. Si creas otro enlace, este deja de servir.</p>
        </div>
      )}

      {aviso && <p role="status" className="text-xs font-medium text-foreground">{aviso}</p>}
    </div>
  );
}
