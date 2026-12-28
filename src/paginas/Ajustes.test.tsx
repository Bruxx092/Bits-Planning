import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { carregarEstado } from '../dados/armazenamento';
import { AppProvider } from '../estado/AppContext';
import { Ajustes } from './Ajustes';

describe('Ajustes — capacidade diária (#10)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.theme;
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

    // Editar o valor novamente limpa o aviso de sucesso obsoleto (#85)
    await user.clear(campo);
    await user.type(campo, '5');
    expect(screen.queryByRole('status')).toBeNull();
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

  it('permite alterar o tema entre Automático, Claro e Escuro, atualiza data-theme no html e persiste (#72)', async () => {
    const user = userEvent.setup();

    render(
      <AppProvider>
        <Ajustes />
      </AppProvider>,
    );

    const opcaoSistema = screen.getByRole('radio', { name: /Automático/i });
    const opcaoClaro = screen.getByRole('radio', { name: /^Claro/i });
    const opcaoEscuro = screen.getByRole('radio', { name: /^Escuro/i });

    expect((opcaoSistema as HTMLInputElement).checked).toBe(true);
    expect(document.documentElement.dataset.theme).toBeUndefined();

    await user.click(opcaoClaro);
    expect((opcaoClaro as HTMLInputElement).checked).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(carregarEstado().configuracoes.tema).toBe('claro');

    await user.click(opcaoEscuro);
    expect((opcaoEscuro as HTMLInputElement).checked).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(carregarEstado().configuracoes.tema).toBe('escuro');

    await user.click(opcaoSistema);
    expect((opcaoSistema as HTMLInputElement).checked).toBe(true);
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(carregarEstado().configuracoes.tema).toBe('sistema');
  });

  it('permite criar, editar e excluir tags compartilhadas entre todos os mapas em Ajustes (#92)', async () => {
    const user = userEvent.setup();

    render(
      <AppProvider>
        <Ajustes />
      </AppProvider>,
    );

    expect(screen.getByText(/somando todos os mapas/i)).toBeTruthy();

    await user.type(screen.getByLabelText(/Nova tag/i), 'Foco profundo');
    await user.click(screen.getByRole('button', { name: /Criar tag/i }));

    expect(carregarEstado().tags.map((tag) => tag.nome)).toEqual([
      'Foco profundo',
    ]);

    await user.click(
      screen.getByRole('button', { name: /Editar tag Foco profundo/i }),
    );
    const campoEditar = screen.getByLabelText(/Nome da tag/i);
    await user.clear(campoEditar);
    await user.type(campoEditar, 'Prioridade');
    await user.click(screen.getByRole('button', { name: /Salvar tag/i }));

    expect(carregarEstado().tags.map((tag) => tag.nome)).toEqual([
      'Prioridade',
    ]);

    await user.click(
      screen.getByRole('button', { name: /Excluir tag Prioridade/i }),
    );
    expect(carregarEstado().tags).toEqual([]);
  });
});
