import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ReactNode } from 'react';
import { App } from '@/App';
import { BandejaDiaPage } from '@/pages/BandejaDiaPage';
import { ConfiguracionPage } from '@/pages/ConfiguracionPage';
import { MemorandumsPage } from '@/pages/MemorandumsPage';
import { SesionProvider } from '@/contexts/SesionContext';
import { cambiarUsuarioMock, obtenerSesionActual, reiniciarMocks } from '@/services/sinotService';

async function renderAs(userId: string, page: ReactNode) {
  await cambiarUsuarioMock(userId);
  const usuario = await obtenerSesionActual();
  return render(<SesionProvider usuarioInicial={usuario}>{page}</SesionProvider>);
}

describe('Módulo Asistencia', () => {
  beforeEach(() => {
    reiniciarMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('protege las rutas del módulo para roles sin acceso', async () => {
    await cambiarUsuarioMock('u-tecnico');
    const usuario = await obtenerSesionActual();
    render(
      <SesionProvider usuarioInicial={usuario}>
        <App />
      </SesionProvider>,
    );

    expect(await screen.findByText('Acceso no disponible')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Menú Asistencia' })).not.toBeInTheDocument();
  });

  it('muestra la Bandeja con las marcaciones ficticias y decide una tardanza', async () => {
    const user = userEvent.setup();
    await renderAs('u-coordinador', <BandejaDiaPage />);

    expect(await screen.findAllByText(/Persona Demo 01/)).not.toHaveLength(0);
    expect(await screen.findAllByText('08:51:00')).not.toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Autorizado' }));

    const dialog = screen.getByRole('dialog', { name: 'Autorizar tardanza' });
    await user.selectOptions(within(dialog).getByLabelText('Motivo'), 'mot-dec-1');
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar decisión' }));

    expect(await screen.findByText('La decisión quedó registrada.')).toBeInTheDocument();
    expect(await screen.findAllByText('Autorizado')).not.toHaveLength(0);
  });

  it('permite validar un memorándum Por validar', async () => {
    const user = userEvent.setup();
    await renderAs('u-gerente', <MemorandumsPage />);

    expect(await screen.findAllByText('MEM-2026-0007')).not.toHaveLength(0);
    await user.click(await screen.findByRole('button', { name: 'Validar' }));
    const dialog = screen.getByRole('dialog', { name: 'Validar memorándum' });
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar' }));

    expect(
      await screen.findByText('Memorándum validado. Ya puede imprimirse.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Por imprimir' }));
    expect(await screen.findAllByText('MEM-2026-0007')).not.toHaveLength(0);
  });

  it('exige testigo si la persona se negó a firmar la entrega', async () => {
    const user = userEvent.setup();
    await renderAs('u-coordinador', <MemorandumsPage />);
    await screen.findAllByText('MEM-2026-0007');
    await user.click(screen.getByRole('tab', { name: 'Impresos' }));
    await user.click(await screen.findByRole('button', { name: /MEM-2026-0005/ }));
    await user.click(screen.getByRole('button', { name: 'Registrar entrega' }));
    await user.click(screen.getByRole('checkbox', { name: 'El trabajador se negó a firmar' }));
    await user.click(screen.getByRole('button', { name: 'Guardar entrega' }));

    expect(
      await screen.findAllByText(
        'Si el trabajador se negó a firmar, indica el nombre del testigo.',
      ),
    ).not.toHaveLength(0);
    await user.type(screen.getByLabelText('Testigo (obligatorio)'), 'Testigo Demo');
    await user.click(screen.getByRole('button', { name: 'Guardar entrega' }));

    expect(await screen.findByText('Entrega registrada.')).toBeInTheDocument();
  });

  it('confirma los cambios del formulario de Configuración', async () => {
    const user = userEvent.setup();
    await renderAs('u-gerente', <ConfiguracionPage />);

    const segundaVez = await screen.findByLabelText('Acción para 2.ª');
    await user.selectOptions(segundaVez, 'aviso');
    await user.click(screen.getByRole('button', { name: 'Guardar configuración' }));
    const dialog = screen.getByRole('dialog', { name: 'Confirmar cambios de configuración' });
    await user.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByText('Configuración guardada.')).toBeInTheDocument();
  });
});
