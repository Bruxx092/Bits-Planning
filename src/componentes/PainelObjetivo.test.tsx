import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Progresso } from '../dominio/progresso';
import type { Objetivo } from '../dominio/tipos';
import { PainelObjetivo } from './PainelObjetivo';

function criarObjetivo(parcial: Partial<Objetivo> = {}): Objetivo {
  return {
    id: 'obj-1',
    titulo: 'Fundamentos de Arquitetura',
    paiId: null,
    bloqueadoPorIds: [],
    prioridade: 'media',
    cor: null,
    tagIds: [],
    recompensa: null,
    link: null,
    iconeDataUrl: null,
    nomeUnidade: 'Capítulo',
    primeiraUnidade: 4,
    ultimaUnidade: 27,
    tarefasPorUnidade: 1,
    prazo: '2026-12-10',
    diasAtivos: [1, 2, 3, 4, 5],
    status: 'ativo',
    criadoEm: '2026-11-28T10:00:00.000Z',
    ...parcial,
  };
}

const PROGRESSO_PADRAO: Progresso = {
  feitos: 6,
  total: 24,
  percentual: 25,
};

describe('PainelObjetivo (T08)', () => {
  it('preenche os campos com os dados atuais e exibe aviso discreto de Distribuir apenas quando prazo ou dias ativos mudam', async () => {
    const user = userEvent.setup();
    const aoSalvar = vi.fn();

    render(
      <PainelObjetivo
        objetivo={criarObjetivo()}
        progresso={PROGRESSO_PADRAO}
        aoSalvar={aoSalvar}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    const campoTitulo = screen.getByLabelText(/Título do objetivo/i);
    const campoPrazo = screen.getByLabelText(/Prazo/i);

    expect((campoTitulo as HTMLInputElement).value).toBe(
      'Fundamentos de Arquitetura',
    );
    expect((campoPrazo as HTMLInputElement).value).toBe('2026-12-10');
    expect(
      screen
        .getByRole('checkbox', { name: /Segunda-feira/i })
        .getAttribute('aria-checked'),
    ).toBe('true');
    expect(
      screen
        .getByRole('checkbox', { name: /Domingo/i })
        .getAttribute('aria-checked'),
    ).toBe('false');

    // Editar apenas o título não deve exibir sugestão de Distribuir
    await user.clear(campoTitulo);
    await user.type(campoTitulo, 'Arquitetura Limpa');
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));

    expect(aoSalvar).toHaveBeenCalledWith({
      titulo: 'Arquitetura Limpa',
      prioridade: 'media',
      cor: null,
      recompensa: null,
      link: null,
      iconeDataUrl: null,
      prazo: '2026-12-10',
      diasAtivos: [1, 2, 3, 4, 5],
    });
    expect(screen.queryByText(/Distribuir/i)).toBeNull();

    // Alterar prazo ou dias ativos exibe aviso discreto sugerindo Distribuir
    await user.clear(campoPrazo);
    await user.type(campoPrazo, '2026-12-20');
    await user.click(screen.getByRole('checkbox', { name: /Sábado/i }));
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));

    expect(aoSalvar).toHaveBeenLastCalledWith({
      titulo: 'Arquitetura Limpa',
      prioridade: 'media',
      cor: null,
      recompensa: null,
      link: null,
      iconeDataUrl: null,
      prazo: '2026-12-20',
      diasAtivos: [1, 2, 3, 4, 5, 6],
    });
    expect(screen.getByRole('status').textContent).toMatch(/Distribuir/i);
  });

  it('valida título vazio e ausência de dias ativos antes de salvar', async () => {
    const user = userEvent.setup();
    const aoSalvar = vi.fn();

    render(
      <PainelObjetivo
        objetivo={criarObjetivo({ diasAtivos: [1] })}
        progresso={PROGRESSO_PADRAO}
        aoSalvar={aoSalvar}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    const campoTitulo = screen.getByLabelText(/Título do objetivo/i);
    await user.clear(campoTitulo);
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));

    expect(screen.getByRole('alert').textContent).toMatch(/título/i);
    expect(aoSalvar).not.toHaveBeenCalled();

    await user.type(campoTitulo, 'Título válido');
    await user.click(screen.getByRole('checkbox', { name: /Segunda-feira/i }));
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));

    expect(screen.getByRole('alert').textContent).toMatch(/pelo menos um dia/i);
    expect(aoSalvar).not.toHaveBeenCalled();
  });

  it('exige confirmação explícita antes de excluir o objetivo e permite cancelar', async () => {
    const user = userEvent.setup();
    const aoExcluir = vi.fn();

    render(
      <PainelObjetivo
        objetivo={criarObjetivo()}
        progresso={PROGRESSO_PADRAO}
        aoSalvar={vi.fn()}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={aoExcluir}
        aoFechar={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Excluir objetivo/i }));
    expect(aoExcluir).not.toHaveBeenCalled();
    expect(screen.getByText(/24 tarefas vinculadas/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Cancelar exclusão/i }));
    expect(screen.queryByRole('button', { name: /Confirmar exclusão/i })).toBeNull();
    expect(aoExcluir).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /Excluir objetivo/i }));
    await user.click(screen.getByRole('button', { name: /Confirmar exclusão/i }));
    expect(aoExcluir).toHaveBeenCalledTimes(1);
    expect(aoExcluir).toHaveBeenCalledWith('obj-1');
  });

  it('aciona pausar, retomar e concluir conforme o status e fecha com Escape', async () => {
    const user = userEvent.setup();
    const aoPausar = vi.fn();
    const aoRetomar = vi.fn();
    const aoConcluir = vi.fn();
    const aoFechar = vi.fn();

    const { rerender } = render(
      <PainelObjetivo
        objetivo={criarObjetivo({ status: 'ativo' })}
        progresso={PROGRESSO_PADRAO}
        aoSalvar={vi.fn()}
        aoPausar={aoPausar}
        aoRetomar={aoRetomar}
        aoConcluir={aoConcluir}
        aoExcluir={vi.fn()}
        aoFechar={aoFechar}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Pausar objetivo/i }));
    expect(aoPausar).toHaveBeenCalledWith('obj-1');

    await user.click(screen.getByRole('button', { name: /Concluir objetivo/i }));
    expect(aoConcluir).toHaveBeenCalledWith('obj-1');

    rerender(
      <PainelObjetivo
        objetivo={criarObjetivo({ status: 'pausado' })}
        progresso={PROGRESSO_PADRAO}
        aoSalvar={vi.fn()}
        aoPausar={aoPausar}
        aoRetomar={aoRetomar}
        aoConcluir={aoConcluir}
        aoExcluir={vi.fn()}
        aoFechar={aoFechar}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Retomar objetivo/i }));
    expect(aoRetomar).toHaveBeenCalledWith('obj-1');

    // Quando concluído, mantém os 2 slots de status (Retomar + Objetivo concluído desabilitado) evitando pulo dos botões
    rerender(
      <PainelObjetivo
        objetivo={criarObjetivo({ status: 'concluido' })}
        progresso={{ feitos: 24, total: 24, percentual: 100 }}
        aoSalvar={vi.fn()}
        aoPausar={aoPausar}
        aoRetomar={aoRetomar}
        aoConcluir={aoConcluir}
        aoExcluir={vi.fn()}
        aoFechar={aoFechar}
      />,
    );

    const secaoStatus = screen.getByRole('region', {
      name: /Ações de status do objetivo/i,
    });
    const botoesStatus = Array.from(secaoStatus.querySelectorAll('button'));
    expect(botoesStatus).toHaveLength(2);
    expect(botoesStatus[0]?.textContent).toMatch(/Retomar objetivo/i);
    expect(botoesStatus[0]?.disabled).toBe(false);
    expect(botoesStatus[1]?.textContent).toMatch(/Objetivo concluído/i);
    expect(botoesStatus[1]?.disabled).toBe(true);

    await user.keyboard('{Escape}');
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it('move o foco para o painel ao abrir, alterna dias ativos com Enter sem submeter e mantém foco na confirmação de exclusão', async () => {
    const user = userEvent.setup();
    const aoSalvar = vi.fn();
    const aoFechar = vi.fn();

    render(
      <PainelObjetivo
        objetivo={criarObjetivo()}
        progresso={PROGRESSO_PADRAO}
        aoSalvar={aoSalvar}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={vi.fn()}
        aoFechar={aoFechar}
      />,
    );

    // Foco entra direto no campo de título ao abrir o painel
    const campoTitulo = screen.getByLabelText(/Título do objetivo/i);
    expect(document.activeElement).toBe(campoTitulo);

    // Alternar um dia da semana com Enter não dispara o submit do formulário
    const diaSabado = screen.getByRole('checkbox', { name: /Sábado/i });
    diaSabado.focus();
    await user.keyboard('{Enter}');
    expect(diaSabado.getAttribute('aria-checked')).toBe('true');
    expect(aoSalvar).not.toHaveBeenCalled();

    // Abrir confirmação de exclusão move o foco para Cancelar exclusão; Escape cancela e devolve foco para Excluir objetivo
    const botaoExcluir = screen.getByRole('button', {
      name: /Excluir objetivo/i,
    });
    botaoExcluir.focus();
    await user.keyboard('{Enter}');

    const botaoCancelar = screen.getByRole('button', {
      name: /Cancelar exclusão/i,
    });
    expect(document.activeElement).toBe(botaoCancelar);

    await user.keyboard('{Escape}');
    expect(aoFechar).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: /Excluir objetivo/i }),
    );
  });

  it('aciona Distribuir pelo painel e exibe feedback de sucesso ou erro de prazo vencido (T06)', async () => {
    const user = userEvent.setup();
    const aoDistribuir = vi
      .fn()
      .mockReturnValueOnce({ ok: false, motivo: 'PRAZO_INVALIDO' as const })
      .mockReturnValueOnce({ ok: true });

    render(
      <PainelObjetivo
        objetivo={criarObjetivo({ titulo: 'Estudar Sistemas' })}
        progresso={PROGRESSO_PADRAO}
        aoSalvar={vi.fn()}
        aoDistribuir={aoDistribuir}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    const botaoDistribuir = screen.getByRole('button', {
      name: /^Distribuir$/i,
    });
    await user.click(botaoDistribuir);

    expect(aoDistribuir).toHaveBeenCalledWith('obj-1');
    expect(screen.getByRole('alert').textContent).toMatch(
      /O prazo de Estudar Sistemas já passou/i,
    );

    await user.click(botaoDistribuir);
    expect(screen.getByRole('status').textContent).toMatch(
      /Tarefas distribuídas a partir de hoje/i,
    );
  });

  it('permite editar a prioridade do objetivo (Baixa/Média/Alta) e salvar sem pedir redistribuição (#10, #46)', async () => {
    const user = userEvent.setup();
    const aoSalvar = vi.fn();

    render(
      <PainelObjetivo
        objetivo={criarObjetivo({ prioridade: 'baixa' })}
        progresso={PROGRESSO_PADRAO}
        aoSalvar={aoSalvar}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    const baixa = screen.getByRole('radio', { name: /^Baixa$/i });
    expect((baixa as HTMLInputElement).checked).toBe(true);

    await user.click(screen.getByRole('radio', { name: /^Alta$/i }));
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));

    expect(aoSalvar).toHaveBeenCalledWith(
      expect.objectContaining({
        titulo: 'Fundamentos de Arquitetura',
        prioridade: 'alta',
        prazo: '2026-12-10',
        diasAtivos: [1, 2, 3, 4, 5],
      }),
    );
    expect(screen.getByRole('status').textContent).toMatch(/Alterações salvas/i);
  });

  it('exibe tarefas restantes, ritmo necessario e seletor de meta principal bloqueando ciclos (#11)', async () => {
    const user = userEvent.setup();
    const aoSalvar = vi.fn();

    const carreira = criarObjetivo({
      id: 'carreira',
      titulo: 'Carreira',
      paiId: null,
    });
    const objetivoA = criarObjetivo({
      id: 'A',
      titulo: 'Objetivo A',
      paiId: 'carreira',
    });
    const objetivoB = criarObjetivo({
      id: 'B',
      titulo: 'Objetivo B',
      paiId: null,
    });

    render(
      <PainelObjetivo
        objetivo={carreira}
        objetivos={[carreira, objetivoA, objetivoB]}
        progresso={{ feitos: 4, total: 16, percentual: 25 }}
        ritmo={{
          tarefasRestantes: 12,
          diasAtivosRestantes: 6,
          prazoVencido: false,
          ritmo: 2,
        }}
        aoSalvar={aoSalvar}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    expect(screen.getByText(/12 tarefas restantes/i)).toBeTruthy();
    expect(screen.getByText(/2 tarefas\/dia/i)).toBeTruthy();

    const selectMeta = screen.getByLabelText(/Meta principal/i);
    const opcoes = Array.from(
      (selectMeta as HTMLSelectElement).options,
    ).map((opt) => opt.value);

    // Nao pode escolher a si mesmo ('carreira') nem seu filho ('A'), mas pode escolher 'B' ou '' (nenhuma)
    expect(opcoes).toContain('');
    expect(opcoes).toContain('B');
    expect(opcoes).not.toContain('carreira');
    expect(opcoes).not.toContain('A');

    await user.selectOptions(selectMeta, 'B');
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));

    expect(aoSalvar).toHaveBeenCalledWith(
      expect.objectContaining({
        paiId: 'B',
      }),
    );
  });

  it('permite editar e salvar a recompensa opcional do objetivo (#12)', async () => {
    const user = userEvent.setup();
    const aoSalvar = vi.fn();

    render(
      <PainelObjetivo
        objetivo={criarObjetivo({ recompensa: 'Café especial' })}
        progresso={PROGRESSO_PADRAO}
        aoSalvar={aoSalvar}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    const campoRecompensa = screen.getByLabelText(/Recompensa/i);
    expect((campoRecompensa as HTMLInputElement).value).toBe('Café especial');

    await user.clear(campoRecompensa);
    await user.type(campoRecompensa, 'Passar o domingo descansando');
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));

    expect(aoSalvar).toHaveBeenCalledWith(
      expect.objectContaining({
        recompensa: 'Passar o domingo descansando',
      }),
    );
  });

  it('habilita organizar direção para uma Meta sem tarefas diretas mas com objetivos filhos', async () => {
    const user = userEvent.setup();
    const aoOrganizarTarefas = vi.fn();

    render(
      <PainelObjetivo
        objetivo={criarObjetivo({ id: 'meta-1', titulo: 'Meta Carreira' })}
        progresso={{ feitos: 0, total: 0, percentual: 0 }}
        temTarefasDiretas={false}
        quantidadeFilhos={2}
        aoSalvar={vi.fn()}
        aoOrganizarTarefas={aoOrganizarTarefas}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    const botaoOrganizar = screen.getByRole('button', {
      name: /Organizar objetivos/i,
    }) as HTMLButtonElement;
    expect(botaoOrganizar.disabled).toBe(false);

    await user.click(screen.getByRole('radio', { name: /Abaixo/i }));
    await user.click(botaoOrganizar);

    expect(aoOrganizarTarefas).toHaveBeenCalledWith('meta-1', 'abaixo');
    expect(screen.getByRole('status').textContent).toMatch(
      /Objetivos organizados \(Abaixo\)/i,
    );
  });

  it('exibe controle acessível com aria-expanded para recolher/mostrar itens no Mapa e oculta quando não há itens (#34)', async () => {
    const user = userEvent.setup();
    const aoAlternarRecolhimento = vi.fn();

    const { rerender } = render(
      <PainelObjetivo
        objetivo={criarObjetivo({ id: 'obj-1', titulo: 'Curso TS' })}
        progresso={{ feitos: 1, total: 3, percentual: 33 }}
        recolhido={false}
        quantidadeObjetivosDescendentes={0}
        quantidadeTarefasSubarvore={3}
        aoSalvar={vi.fn()}
        aoAlternarRecolhimento={aoAlternarRecolhimento}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    const botaoRecolher = screen.getByRole('button', {
      name: /Recolher tarefas no Mapa/i,
    });
    expect(botaoRecolher.getAttribute('aria-expanded')).toBe('true');

    botaoRecolher.focus();
    await user.keyboard('{Enter}');
    expect(aoAlternarRecolhimento).toHaveBeenCalledWith('obj-1');

    rerender(
      <PainelObjetivo
        objetivo={criarObjetivo({ id: 'obj-1', titulo: 'Curso TS' })}
        progresso={{ feitos: 1, total: 3, percentual: 33 }}
        recolhido={true}
        quantidadeObjetivosDescendentes={0}
        quantidadeTarefasSubarvore={3}
        aoSalvar={vi.fn()}
        aoAlternarRecolhimento={aoAlternarRecolhimento}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    const botaoMostrar = screen.getByRole('button', {
      name: /Mostrar 3 tarefas no Mapa/i,
    });
    expect(botaoMostrar.getAttribute('aria-expanded')).toBe('false');

    rerender(
      <PainelObjetivo
        objetivo={criarObjetivo({ id: 'obj-1', titulo: 'Vazio' })}
        progresso={{ feitos: 0, total: 0, percentual: 0 }}
        recolhido={false}
        quantidadeObjetivosDescendentes={0}
        quantidadeTarefasSubarvore={0}
        aoSalvar={vi.fn()}
        aoAlternarRecolhimento={aoAlternarRecolhimento}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    expect(
      screen.queryByRole('button', { name: /Recolher|Mostrar .* no Mapa/i }),
    ).toBeNull();
  });

  it('exibe link externo seguro, valida e salva edição de link e permite trocar ou remover ícone personalizado (#37)', async () => {
    const user = userEvent.setup();
    const aoSalvar = vi.fn();
    const pngInicial =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    render(
      <PainelObjetivo
        objetivo={criarObjetivo({
          titulo: 'Livro Arquitetura',
          link: 'https://martinfowler.com/architecture/',
          iconeDataUrl: pngInicial,
        })}
        progresso={PROGRESSO_PADRAO}
        aoSalvar={aoSalvar}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    const linkExterno = screen.getByRole('link', {
      name: /Abrir link de Livro Arquitetura em nova aba/i,
    });
    expect(linkExterno.getAttribute('href')).toBe(
      'https://martinfowler.com/architecture/',
    );
    expect(linkExterno.getAttribute('target')).toBe('_blank');
    expect(linkExterno.getAttribute('rel')).toBe('noopener noreferrer');

    const campoLink = screen.getByLabelText(/^Link \(opcional\)$/i);
    await user.clear(campoLink);
    await user.type(campoLink, 'file:///C:/segredo.txt');
    await user.click(
      screen.getByRole('button', { name: /Salvar alterações/i }),
    );
    expect(screen.getByRole('alert').textContent).toMatch(/https:\/\//i);
    expect(aoSalvar).not.toHaveBeenCalled();

    await user.clear(campoLink);
    await user.type(campoLink, 'https://react.dev/learn');
    await user.click(screen.getByRole('button', { name: /Remover imagem/i }));
    await user.click(
      screen.getByRole('button', { name: /Salvar alterações/i }),
    );

    expect(aoSalvar).toHaveBeenCalledWith(
      expect.objectContaining({
        link: 'https://react.dev/learn',
        iconeDataUrl: null,
      }),
    );
  });

  it('gerencia pré-requisitos de objetivo, desabilita concluir quando bloqueado e oferece Encadear/Limpar sequência (#57)', async () => {
    const user = userEvent.setup();
    const objBase = criarObjetivo({ id: 'obj-base', titulo: 'Fundamentos' });
    const objAtual = criarObjetivo({
      id: 'obj-atual',
      titulo: 'Projeto Final',
      bloqueadoPorIds: ['obj-base'],
    });
    const objDependente = criarObjetivo({
      id: 'obj-dep',
      titulo: 'Publicação',
      bloqueadoPorIds: ['obj-atual'],
    });
    const objLivre = criarObjetivo({ id: 'obj-livre', titulo: 'Revisão extra' });

    const tarefas = [
      {
        id: 't-1',
        objetivoId: 'obj-atual',
        bloqueadaPorIds: [],
        unidade: 1,
        parte: 1,
        titulo: 'Passo 1',
        dataPlanejada: '2026-12-08',
        prioridade: 'media' as const,
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'pendente' as const,
        concluidaEm: null,
      },
      {
        id: 't-2',
        objetivoId: 'obj-atual',
        bloqueadaPorIds: ['t-1'],
        unidade: 2,
        parte: 1,
        titulo: 'Passo 2',
        dataPlanejada: '2026-12-09',
        prioridade: 'media' as const,
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'pendente' as const,
        concluidaEm: null,
      },
    ];

    const aoAdicionarBloqueio = vi.fn().mockReturnValue({ ok: true as const });
    const aoRemoverBloqueio = vi.fn();
    const aoEncadearTarefas = vi.fn();
    const aoLimparEncadeamento = vi.fn();

    render(
      <PainelObjetivo
        objetivo={objAtual}
        objetivos={[objBase, objAtual, objDependente, objLivre]}
        tarefas={tarefas}
        progresso={{ feitos: 0, total: 2, percentual: 0 }}
        aoSalvar={vi.fn()}
        aoAdicionarBloqueio={aoAdicionarBloqueio}
        aoRemoverBloqueio={aoRemoverBloqueio}
        aoEncadearTarefas={aoEncadearTarefas}
        aoLimparEncadeamento={aoLimparEncadeamento}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    // Exibe selo/texto de bloqueio e desabilita concluir objetivo
    expect(screen.getByText(/Bloqueado por: Fundamentos/i)).toBeTruthy();
    const botaoConcluir = screen.getByRole('button', {
      name: /Concluir objetivo/i,
    }) as HTMLButtonElement;
    expect(botaoConcluir.disabled).toBe(true);

    // Seletor filtra obj-atual (auto), obj-base (já adicionado) e obj-dep (criaria ciclo)
    const selectPreReq = screen.getByLabelText(
      /Adicionar objetivo pré-requisito/i,
    ) as HTMLSelectElement;
    const opcoes = Array.from(selectPreReq.options).map((o) => o.value);
    expect(opcoes).toContain('obj-livre');
    expect(opcoes).not.toContain('obj-atual');
    expect(opcoes).not.toContain('obj-base');
    expect(opcoes).not.toContain('obj-dep');

    await user.selectOptions(selectPreReq, 'obj-livre');
    await user.click(
      screen.getByRole('button', { name: /Adicionar bloqueio/i }),
    );
    expect(aoAdicionarBloqueio).toHaveBeenCalledWith('obj-atual', 'obj-livre');

    await user.click(
      screen.getByRole('button', {
        name: /Remover pré-requisito Fundamentos/i,
      }),
    );
    expect(aoRemoverBloqueio).toHaveBeenCalledWith('obj-atual', 'obj-base');

    // Atalhos de encadeamento sequencial
    await user.click(
      screen.getByRole('button', { name: /Encadear em sequência/i }),
    );
    expect(aoEncadearTarefas).toHaveBeenCalledWith('obj-atual');

    await user.click(
      screen.getByRole('button', { name: /Limpar encadeamento/i }),
    );
    expect(aoLimparEncadeamento).toHaveBeenCalledWith('obj-atual');
  });

  it('mostra herança da cor do pai e permite sobrescrever ou voltar para herdar no PainelObjetivo (#72)', async () => {
    const user = userEvent.setup();
    const aoSalvar = vi.fn();
    const meta = criarObjetivo({
      id: 'meta-1',
      titulo: 'Projeto pessoal',
      cor: 'indigo',
    });
    const filho = criarObjetivo({
      id: 'filho-1',
      titulo: 'Validar protótipo',
      paiId: 'meta-1',
      cor: null,
    });

    const { rerender } = render(
      <PainelObjetivo
        objetivo={filho}
        objetivos={[meta, filho]}
        progresso={PROGRESSO_PADRAO}
        revisaoHistorico={0}
        aoSalvar={aoSalvar}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    expect(
      (screen.getByRole('radio', { name: /Herdar do pai/i }) as HTMLInputElement)
        .checked,
    ).toBe(true);
    expect(
      screen.getByText(/Herdando Índigo de Projeto pessoal/i),
    ).toBeTruthy();

    await user.click(screen.getByRole('radio', { name: /Coral/i }));
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));
    expect(aoSalvar).toHaveBeenLastCalledWith(
      expect.objectContaining({
        titulo: 'Validar protótipo',
        cor: 'coral',
      }),
    );

    // Sincroniza cor ao mudar revisaoHistorico (Desfazer/Refazer)
    rerender(
      <PainelObjetivo
        objetivo={filho}
        objetivos={[meta, filho]}
        progresso={PROGRESSO_PADRAO}
        revisaoHistorico={1}
        aoSalvar={aoSalvar}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );
    expect(
      (screen.getByRole('radio', { name: /Herdar do pai/i }) as HTMLInputElement)
        .checked,
    ).toBe(true);
  });

  it('recusa salvar troca de meta principal quando entra em conflito com pré-requisito existente (#85)', async () => {
    const user = userEvent.setup();
    const aoSalvar = vi.fn();
    const metaA = criarObjetivo({
      id: 'meta-a',
      titulo: 'Meta A',
    });
    const objetivoB = criarObjetivo({
      id: 'obj-b',
      titulo: 'Objetivo B',
      paiId: null,
      bloqueadoPorIds: [],
    });

    const { rerender } = render(
      <PainelObjetivo
        objetivo={objetivoB}
        objetivos={[metaA, objetivoB]}
        progresso={PROGRESSO_PADRAO}
        aoSalvar={aoSalvar}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    // Usuário seleciona Meta A no formulário (ainda não salvou)
    await user.selectOptions(
      screen.getByLabelText(/Meta principal/i),
      'meta-a',
    );

    // Antes de salvar, Meta A vira pré-requisito de Objetivo B (conflito hierarquia x bloqueio)
    const objetivoBBloqueado = { ...objetivoB, bloqueadoPorIds: ['meta-a'] };
    rerender(
      <PainelObjetivo
        objetivo={objetivoBBloqueado}
        objetivos={[metaA, objetivoBBloqueado]}
        progresso={PROGRESSO_PADRAO}
        aoSalvar={aoSalvar}
        aoPausar={vi.fn()}
        aoRetomar={vi.fn()}
        aoConcluir={vi.fn()}
        aoExcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));

    expect(aoSalvar).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(/conflito/i);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
