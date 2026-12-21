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

describe('FormularioObjetivo — dias ativos e erros de distribuição (T03)', () => {
  it('envia os dias da semana ativos escolhidos pelo usuário', async () => {
    const user = userEvent.setup();
    const aoCriar = vi.fn();

    render(
      <FormularioObjetivo
        hoje="2026-11-23"
        aoCriar={aoCriar}
        aoFechar={vi.fn()}
      />,
    );

    await user.type(
      screen.getByLabelText(/Título do objetivo/i),
      'Estudar Algoritmos',
    );

    // Todos os dias começam marcados; desmarca Dom, Seg, Qua, Sex e Sáb para deixar só Ter (2) e Qui (4)
    await user.click(screen.getByRole('checkbox', { name: /Domingo/i }));
    await user.click(screen.getByRole('checkbox', { name: /Segunda-feira/i }));
    await user.click(screen.getByRole('checkbox', { name: /Quarta-feira/i }));
    await user.click(screen.getByRole('checkbox', { name: /Sexta-feira/i }));
    await user.click(screen.getByRole('checkbox', { name: /Sábado/i }));

    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    expect(aoCriar).toHaveBeenCalledTimes(1);
    expect(aoCriar).toHaveBeenCalledWith(
      expect.objectContaining({
        titulo: 'Estudar Algoritmos',
        diasAtivos: [2, 4],
      }),
    );
  });

  it('exibe erro claro quando o prazo é anterior à data de início (PRAZO_INVALIDO)', async () => {
    const user = userEvent.setup();
    const aoCriar = vi.fn();

    render(
      <FormularioObjetivo
        hoje="2026-11-23"
        aoCriar={aoCriar}
        aoFechar={vi.fn()}
      />,
    );

    await user.type(
      screen.getByLabelText(/Título do objetivo/i),
      'Prazo Vencido',
    );

    const campoPrazo = screen.getByLabelText(/Prazo/i);
    await user.clear(campoPrazo);
    await user.type(campoPrazo, '2026-11-22');

    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    expect(screen.getByRole('alert').textContent).toMatch(
      /prazo igual ou posterior/i,
    );
    expect(aoCriar).not.toHaveBeenCalled();
  });

  it('exibe erro claro quando nenhum dia ativo está marcado (SEM_DIAS_DISPONIVEIS)', async () => {
    const user = userEvent.setup();
    const aoCriar = vi.fn();

    render(
      <FormularioObjetivo
        hoje="2026-11-23"
        aoCriar={aoCriar}
        aoFechar={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText(/Título do objetivo/i), 'Sem Dias');

    for (const checkbox of screen.getAllByRole('checkbox')) {
      await user.click(checkbox);
    }

    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    expect(screen.getByRole('alert').textContent).toMatch(
      /selecione pelo menos um dia/i,
    );
    expect(aoCriar).not.toHaveBeenCalled();
  });

  it('exibe erro claro quando nenhum dia ativo cai no intervalo até o prazo (SEM_DIAS_DISPONIVEIS)', async () => {
    const user = userEvent.setup();
    const aoCriar = vi.fn();

    render(
      <FormularioObjetivo
        hoje="2026-11-23"
        aoCriar={aoCriar}
        aoFechar={vi.fn()}
      />,
    );

    await user.type(
      screen.getByLabelText(/Título do objetivo/i),
      'Só Fim de Semana',
    );

    // Deixa apenas Sábado e Domingo marcados num intervalo de segunda (23/11) a sexta (27/11)
    await user.click(screen.getByRole('checkbox', { name: /Segunda-feira/i }));
    await user.click(screen.getByRole('checkbox', { name: /Terça-feira/i }));
    await user.click(screen.getByRole('checkbox', { name: /Quarta-feira/i }));
    await user.click(screen.getByRole('checkbox', { name: /Quinta-feira/i }));
    await user.click(screen.getByRole('checkbox', { name: /Sexta-feira/i }));

    const campoPrazo = screen.getByLabelText(/Prazo/i);
    await user.clear(campoPrazo);
    await user.type(campoPrazo, '2026-11-27');

    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    expect(screen.getByRole('alert').textContent).toMatch(
      /nenhum dia ativo/i,
    );
    expect(aoCriar).not.toHaveBeenCalled();
  });
});

describe('FormularioObjetivo — prioridade (#10, #46)', () => {
  it('inicia com prioridade Média e envia a prioridade escolhida ao criar o objetivo', async () => {
    const user = userEvent.setup();
    const aoCriar = vi.fn();

    render(
      <FormularioObjetivo
        hoje="2026-12-01"
        aoCriar={aoCriar}
        aoFechar={vi.fn()}
      />,
    );

    const media = screen.getByRole('radio', { name: /^Média$/i });
    expect((media as HTMLInputElement).checked).toBe(true);

    await user.type(
      screen.getByLabelText(/Título do objetivo/i),
      'TCC prioritário',
    );
    await user.click(screen.getByRole('radio', { name: /^Alta$/i }));
    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    expect(aoCriar).toHaveBeenCalledWith(
      expect.objectContaining({
        titulo: 'TCC prioritário',
        prioridade: 'alta',
      }),
    );
  });
});

describe('FormularioObjetivo — meta principal (#11)', () => {
  it('permite escolher uma meta principal existente ao criar objetivo', async () => {
    const user = userEvent.setup();
    const aoCriar = vi.fn();

    render(
      <FormularioObjetivo
        hoje="2026-12-01"
        objetivos={[
          {
            id: 'carreira',
            titulo: 'Carreira',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'alta',
            cor: null,
            tagIds: [],
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-30',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T08:00:00.000Z',
          },
        ]}
        aoCriar={aoCriar}
        aoFechar={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText(/Título do objetivo/i), 'Estudar SQL');
    await user.selectOptions(
      screen.getByLabelText(/Meta principal/i),
      'carreira',
    );
    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    expect(aoCriar).toHaveBeenCalledWith(
      expect.objectContaining({
        titulo: 'Estudar SQL',
        paiId: 'carreira',
      }),
    );
  });

  it('envia o texto opcional de recompensa ao criar objetivo (#12)', async () => {
    const user = userEvent.setup();
    const aoCriar = vi.fn();

    render(
      <FormularioObjetivo
        hoje="2026-12-01"
        aoCriar={aoCriar}
        aoFechar={vi.fn()}
      />,
    );

    await user.type(
      screen.getByLabelText(/Título do objetivo/i),
      'Terminar o livro',
    );
    await user.type(
      screen.getByLabelText(/Recompensa/i),
      'Ir ao cinema sem culpa',
    );
    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    expect(aoCriar).toHaveBeenCalledWith(
      expect.objectContaining({
        titulo: 'Terminar o livro',
        recompensa: 'Ir ao cinema sem culpa',
      }),
    );
  });

  it('valida link opcional, aceita URL https e permite anexar ou remover imagem personalizada (#37)', async () => {
    const user = userEvent.setup();
    const aoCriar = vi.fn();
    const pngValido =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const processarArquivo = vi
      .fn()
      .mockResolvedValue({ ok: true as const, dataUrl: pngValido });

    render(
      <FormularioObjetivo
        hoje="2026-12-01"
        aoCriar={aoCriar}
        aoFechar={vi.fn()}
        processarIcone={processarArquivo}
      />,
    );

    await user.type(
      screen.getByLabelText(/Título do objetivo/i),
      'Curso de TypeScript',
    );
    const campoLink = screen.getByLabelText(/Link/i);
    await user.type(campoLink, 'javascript:alert(1)');
    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    expect(screen.getByRole('alert').textContent).toMatch(/https:\/\//i);
    expect(aoCriar).not.toHaveBeenCalled();

    await user.clear(campoLink);
    await user.type(campoLink, 'https://www.typescriptlang.org/docs');

    const inputArquivo = screen.getByLabelText(/Ícone do objetivo/i);
    const arquivo = new File(['png'], 'ts.png', { type: 'image/png' });
    await user.upload(inputArquivo, arquivo);

    expect(processarArquivo).toHaveBeenCalledWith(arquivo);
    expect(
      screen.getByRole('button', { name: /Remover imagem/i }),
    ).toBeDefined();

    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));
    expect(aoCriar).toHaveBeenCalledWith(
      expect.objectContaining({
        titulo: 'Curso de TypeScript',
        link: 'https://www.typescriptlang.org/docs',
        iconeDataUrl: pngValido,
      }),
    );
  });

  it('exibe alerta claro quando aoCriar bloqueia por exceder o limite diário (#55)', async () => {
    const user = userEvent.setup();
    const aoCriar = vi.fn().mockReturnValue({
      ok: false as const,
      motivo: 'LIMITE_DIARIO_EXCEDIDO' as const,
      violacoesLimite: [
        {
          data: '2026-12-08',
          existentes: 1,
          adicionadas: 1,
          totalResultante: 2,
          limite: 1,
        },
      ],
    });

    render(
      <FormularioObjetivo
        hoje="2026-12-08"
        aoCriar={aoCriar}
        aoFechar={vi.fn()}
      />,
    );

    await user.type(
      screen.getByLabelText(/Título do objetivo/i),
      'Preparar pitch',
    );
    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toMatch(/08\/12\/2026/);
    expect(alerta.textContent).toMatch(/1 tarefa\/dia/i);
    expect(alerta.textContent).toMatch(/Ajustes/i);
  });

  it('sugere automaticamente a próxima cor da paleta para meta raiz, permite trocar para Neutro e alterna para Herdar ao escolher meta principal (#72)', async () => {
    const user = userEvent.setup();
    const aoCriar = vi.fn();

    render(
      <FormularioObjetivo
        hoje="2026-12-08"
        objetivos={[
          {
            id: 'meta-carreira',
            titulo: 'Carreira',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'alta',
            cor: 'indigo',
            tagIds: [],
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-30',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T08:00:00.000Z',
          },
        ]}
        aoCriar={aoCriar}
        aoFechar={vi.fn()}
      />,
    );

    // Como 'indigo' já está em uso, sugere 'violeta' automaticamente para nova meta raiz
    expect(
      (screen.getByRole('radio', { name: /Violeta/i }) as HTMLInputElement)
        .checked,
    ).toBe(true);

    // Ao escolher a meta principal, passa automaticamente para Herdar do pai (cor: null)
    await user.selectOptions(
      screen.getByLabelText(/Meta principal/i),
      'meta-carreira',
    );
    expect(
      (screen.getByRole('radio', { name: /Herdar do pai/i }) as HTMLInputElement)
        .checked,
    ).toBe(true);

    // Ao voltar para meta raiz sem ter clicado manualmente em cor, volta para a sugestão automática
    await user.selectOptions(screen.getByLabelText(/Meta principal/i), '');
    expect(
      (screen.getByRole('radio', { name: /Violeta/i }) as HTMLInputElement)
        .checked,
    ).toBe(true);

    // Permite escolher Neutro explicitamente
    await user.click(screen.getByRole('radio', { name: /Neutro/i }));
    await user.type(
      screen.getByLabelText(/Título do objetivo/i),
      'Objetivo neutro',
    );
    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    expect(aoCriar).toHaveBeenCalledWith(
      expect.objectContaining({
        titulo: 'Objetivo neutro',
        paiId: null,
        cor: null,
      }),
    );
  });
});
