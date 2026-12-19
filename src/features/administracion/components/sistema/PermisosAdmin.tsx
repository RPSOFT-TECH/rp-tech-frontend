'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Building2, ClipboardList, Eye, FileText } from 'lucide-react';
import { toast } from 'sonner';
import {
  definir_permisos_consulta,
  empresas_permisos,
  type EmpresaPermisos,
  type PermisosConsulta,
} from '@/lib/datos/actions';
import { Switch } from '@/components/ui';
import { cn } from '@/lib/utils';
import { Chip, EstadoVacio, Panel } from '@/components/panel';

const CAMPOS: { clave: keyof PermisosConsulta; label: string }[] = [
  { clave: 'casos', label: 'Casos' },
  { clave: 'reportes', label: 'Reportes' },
  { clave: 'clientes', label: 'Clientes' },
];

export function PermisosAdmin() {
  const [filas, setFilas] = useState<EmpresaPermisos[]>([]);
  const [marca, setMarca] = useState(0);

  useEffect(() => {
    let vigente = true;
    empresas_permisos().then((datos) => {
      if (vigente) setFilas(datos);
    });
    return () => {
      vigente = false;
    };
  }, [marca]);

  const [guardando, setGuardando] = useState<string | null>(null);

  const cambiar = async (empresa: EmpresaPermisos, campo: keyof PermisosConsulta, valor: boolean) => {
    setGuardando(`${empresa.id}-${campo}`);
    const resultado = await definir_permisos_consulta(empresa.id, {
      ...empresa.permisos_consulta,
      [campo]: valor,
    });
    setGuardando(null);
    if (!resultado.ok) {
      toast.error(resultado.error);
      return;
    }
    toast.success('Permisos actualizados');
    setMarca((actual) => actual + 1);
  };

  const ICONO: Record<keyof PermisosConsulta, ReactNode> = { casos: <ClipboardList />, reportes: <FileText />, clientes: <Building2 /> };

  return (
    <div className="max-w-4xl">
      <Panel
        titulo="Qué ve el rol Consulta"
        icono={<Eye />}
        descripcion="Solo lectura. Elige por empresa qué secciones puede ver. Cada cambio se guarda al instante."
        sinRelleno
      >
        {filas.length === 0 ? (
          <EstadoVacio icono={<Building2 />} titulo="No hay empresas para configurar" />
        ) : (
          <ul>
            {filas.map((fila) => {
              const visibles = CAMPOS.filter((c) => fila.permisos_consulta[c.clave]).length;
              return (
                <li key={fila.id} className="space-y-3 border-b border-border px-4 py-4 last:border-b-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{fila.nombre}</p>
                    <Chip tono={visibles === 0 ? 'neutro' : 'primario'}>
                      {visibles === 0 ? 'No ve nada' : `Ve ${visibles} de ${CAMPOS.length}`}
                    </Chip>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {CAMPOS.map((campo) => {
                      const puede = fila.permisos_consulta[campo.clave];
                      const clave = `${fila.id}-${campo.clave}`;
                      return (
                        <label
                          key={campo.clave}
                          className={cn(
                            'flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 transition-colors duration-150',
                            puede ? 'border-primary/30 bg-primary/5' : 'border-border bg-card hover:bg-muted/40',
                          )}
                        >
                          <span aria-hidden="true" className={cn('[&_svg]:size-[18px]', puede ? 'text-primary' : 'text-muted-foreground')}>
                            {ICONO[campo.clave]}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold">{campo.label}</span>
                            <span className={cn('block text-xs', puede ? 'text-primary' : 'text-muted-foreground')}>{puede ? 'Puede ver' : 'Oculto'}</span>
                          </span>
                          <Switch
                            checked={puede}
                            disabled={guardando === clave}
                            aria-label={`${campo.label} para Consulta en ${fila.nombre}`}
                            onCheckedChange={(checked) => void cambiar(fila, campo.clave, checked)}
                          />
                        </label>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
