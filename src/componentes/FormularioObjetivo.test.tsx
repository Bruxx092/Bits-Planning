import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FormularioObjetivo } from './FormularioObjetivo';

describe('FormularioObjetivo (T04)', () => {
  it('permite criar objetivo por intervalo de unidades com 1 ou mais tarefas por unidade', async () => {
    const user = userEvent.setup();
    const aoCriar = vi.fn();

    render(<FormularioObjetivo aoCriar={aoCriar} aoFechar={vi.fn()} />);

    await user.type(
      screen.getByLabelText(/Título do objetivo/i),
      'Fundamentos de Arquitetura',
    );
    await user.click(screen.getByLabelText(/Por intervalo de unidades/i));

    const campoNome = screen.getByLabelText(/Nome da unidade/i);
    await user.clear(campoNome);
    await user.type(campoNome, 'Capítulo');

    const campoPrimeira = screen.getByLabelText(/Primeira unidade/i);
    await user.clear(campoPrimeira);
    await user.type(campoPrimeira, '4');

    const campoUltima = screen.getByLabelText(/Última unidade/i);
    await user.clear(campoUltima);
    await user.type(campoUltima, '27');

    const campoTarefasPorUnidade = screen.getByLabelText(/Tarefas por unidade/i);
    await user.clear(campoTarefasPorUnidade);
    await user.type(campoTarefasPorUnidade, '2');

    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    expect(aoCriar).toHaveBeenCalledTimes(1);
    expect(aoCriar).toHaveBeenCalledWith(
      expect.objectContaining({
        titulo: 'Fundamentos de Arquitetura',
        plano: {
          modo: 'unidades',
          nomeUnidade: 'Capítulo',
          primeiraUnidade: 4,
          ultimaUnidade: 27,
          tarefasPorUnidade: 2,
        },
      }),
    );
  });

  it('exibe erro claro e impede salvamento quando última unidade é menor que a primeira', async () => {
    const user = userEvent.setup();
    const aoCriar = vi.fn();

    render(<FormularioObjetivo aoCriar={aoCriar} aoFechar={vi.fn()} />);

    await user.type(screen.getByLabelText(/Título do objetivo/i), 'Livro');
    await user.click(screen.getByLabelText(/Por intervalo de unidades/i));

    const campoPrimeira = screen.getByLabelText(/Primeira unidade/i);
    await user.clear(campoPrimeira);
    await user.type(campoPrimeira, '10');

    const campoUltima = screen.getByLabelText(/Última unidade/i);
    await user.clear(campoUltima);
    await user.type(campoUltima, '4');

    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    expect(screen.getByRole('alert').textContent).toMatch(
      /última unidade deve ser maior ou igual/i,
    );
    expect(aoCriar).not.toHaveBeenCalled();
  });

  it('exibe erro claro e impede salvamento quando tarefas por unidade é menor que 1', async () => {
    const user = userEvent.setup();
    const aoCriar = vi.fn();

    render(<FormularioObjetivo aoCriar={aoCriar} aoFechar={vi.fn()} />);

    await user.type(screen.getByLabelText(/Título do objetivo/i), 'Livro');
    await user.click(screen.getByLabelText(/Por intervalo de unidades/i));

    const campoTarefasPorUnidade = screen.getByLabelText(/Tarefas por unidade/i);
    await user.clear(campoTarefasPorUnidade);
    await user.type(campoTarefasPorUnidade, '0');

    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    expect(screen.getByRole('alert').textContent).toMatch(
      /pelo menos 1 tarefa por unidade/i,
    );
    expect(aoCriar).not.toHaveBeenCalled();
  });

  it('permite criar objetivo no modo sem tarefas iniciais (livre)', async () => {
    const user = userEvent.setup();
    const aoCriar = vi.fn();

    render(<FormularioObjetivo aoCriar={aoCriar} aoFechar={vi.fn()} />);

    await user.type(
      screen.getByLabelText(/Título do objetivo/i),
      'Meta de Carreira',
    );
    await user.click(screen.getByLabelText(/Sem tarefas iniciais/i));

    expect(screen.queryByLabelText(/Quantidade de tarefas/i)).toBeNull();
    expect(screen.queryByLabelText(/Primeira unidade/i)).toBeNull();

    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    expect(aoCriar).toHaveBeenCalledTimes(1);
    expect(aoCriar).toHaveBeenCalledWith(
      expect.objectContaining({
        titulo: 'Meta de Carreira',
        plano: { modo: 'livre' },
      }),
    );
  });
});
