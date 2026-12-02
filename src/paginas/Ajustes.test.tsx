import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { carregarEstado } from '../dados/armazenamento';
import { AppProvider } from '../estado/AppContext';
import { Ajustes } from './Ajustes';

describe('Ajustes — capacidade diária (#10)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('exibe a capacidade diária padrão, permite atualizar e persiste no armazenamento', async () => {
    const user = userEvent.setup();

    render(
      <AppProvider>
        <Ajustes />
      </AppProvider>,
    );

    const campo = screen.getByRole('spinbutton', { name: /Capacidade diária/i });
    expect((campo as HTMLInputElement).value).toBe('6');

    await user.clear(campo);
    await user.type(campo, '4');
    await user.click(screen.getByRole('button', { name: /Salvar capacidade/i }));

    expect(screen.getByRole('status').textContent).toMatch(
      /Capacidade diária atualizada para 4 tarefas/i,
    );
    expect(carregarEstado().configuracoes.limiteDiarioTarefas).toBe(4);
  });

  it('valida valor inválido e impede salvar capacidade menor que 1', async () => {
    const user = userEvent.setup();

    render(
      <AppProvider>
        <Ajustes />
      </AppProvider>,
    );

    const campo = screen.getByRole('spinbutton', { name: /Capacidade diária/i });
    await user.clear(campo);
    await user.type(campo, '0');
    await user.click(screen.getByRole('button', { name: /Salvar capacidade/i }));

    expect(screen.getByRole('alert').textContent).toMatch(
      /pelo menos 1 tarefa/i,
    );
    expect(carregarEstado().configuracoes.limiteDiarioTarefas).toBe(6);
  });

  it('permite alterar a preferência de animações entre normal, reduzida e desligada e persiste', async () => {
    const user = userEvent.setup();

    render(
      <AppProvider>
        <Ajustes />
      </AppProvider>,
    );

    const opcaoNormal = screen.getByRole('radio', { name: /Normal/i });
    const opcaoReduzida = screen.getByRole('radio', { name: /Reduzida/i });
    const opcaoDesligada = screen.getByRole('radio', { name: /Desligada/i });

    expect((opcaoNormal as HTMLInputElement).checked).toBe(true);

    await user.click(opcaoReduzida);
    expect((opcaoReduzida as HTMLInputElement).checked).toBe(true);
    expect(carregarEstado().configuracoes.animacoes).toBe('reduzida');

    await user.click(opcaoDesligada);
    expect((opcaoDesligada as HTMLInputElement).checked).toBe(true);
    expect(carregarEstado().configuracoes.animacoes).toBe('desligada');
    expect(screen.getByRole('status').textContent).toMatch(/Animações/i);
  });
});
