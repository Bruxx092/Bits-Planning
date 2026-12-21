import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Objetivo, Tarefa } from '../dominio/tipos';
import { PainelTarefa } from './PainelTarefa';

function criarObjetivo(
  id: string,
  titulo: string,
  paiId: string | null = null,
): Objetivo {
  return {
    id,
    titulo,
    paiId,
    bloqueadoPorIds: [],
    prioridade: 'media',
    cor: null,
    tagIds: [],
    recompensa: null,
    link: null,
    iconeDataUrl: null,
    nomeUnidade: 'Tarefa',
    primeiraUnidade: 1,
    ultimaUnidade: 2,
    tarefasPorUnidade: 1,
    prazo: '2026-12-10',
    diasAtivos: [1, 2, 3, 4, 5],
    status: 'ativo',
    criadoEm: '2026-11-28T10:00:00.000Z',
  };
}

function criarTarefa(parcial: Partial<Tarefa> = {}): Tarefa {
  return {
    id: 'tar-1',
    objetivoId: null,
    bloqueadaPorIds: [],
    unidade: null,
    parte: null,
    titulo: 'Nova tarefa',
    dataPlanejada: null,
    prioridade: 'media',
    tagIds: [],
    link: null,
    iconeDataUrl: null,
    status: 'pendente',
    concluidaEm: null,
    ...parcial,
  };
}

describe('PainelTarefa (T26)', () => {
  it('foca o campo de título ao abrir, valida título vazio e salva título + vínculo pelo teclado', async () => {
    const user = userEvent.setup();
    const objetivos = [
      criarObjetivo('obj-a', 'Objetivo A'),
      criarObjetivo('obj-b', 'Objetivo B'),
    ];
    const aoEditarTitulo = vi.fn();
    const aoConectar = vi.fn().mockReturnValue({ ok: true as const });
    const aoFechar = vi.fn();

    render(
      <PainelTarefa
        tarefa={criarTarefa()}
        objetivo={null}
        objetivos={objetivos}
        aoEditarTitulo={aoEditarTitulo}
        aoConectar={aoConectar}
        aoDesconectar={vi.fn().mockReturnValue({ ok: true as const })}
        aoConcluir={vi.fn()}
        aoReabrir={vi.fn()}
        aoFechar={aoFechar}
      />,
    );

    const campoTitulo = screen.getByLabelText(/Título da tarefa/i);
    expect(document.activeElement).toBe(campoTitulo);

    await user.clear(campoTitulo);
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/título/i);
    expect(aoEditarTitulo).not.toHaveBeenCalled();

    await user.type(campoTitulo, 'Revisar contrato');
    await user.selectOptions(screen.getByLabelText(/^Objetivo$/i), 'obj-a');
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));

    expect(aoConectar).toHaveBeenCalledWith('tar-1', 'obj-a');
    expect(aoEditarTitulo).toHaveBeenCalledWith('tar-1', 'Revisar contrato');
    expect(screen.getByRole('status').textContent).toMatch(/Distribuir/i);

    await user.keyboard('{Escape}');
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it('exibe erro claro e restaura o seletor quando a tentativa de desligar ou trocar objetivo de tarefa concluída é recusada', async () => {
    const user = userEvent.setup();
    const objetivoA = criarObjetivo('obj-a', 'Objetivo A');
    const objetivoB = criarObjetivo('obj-b', 'Objetivo B');
    const aoConectar = vi
      .fn()
      .mockReturnValue({ ok: false as const, motivo: 'TAREFA_CONCLUIDA' as const });
    const aoDesconectar = vi
      .fn()
      .mockReturnValue({ ok: false as const, motivo: 'TAREFA_CONCLUIDA' as const });

    render(
      <PainelTarefa
        tarefa={criarTarefa({
          objetivoId: 'obj-a',
          status: 'feita',
          concluidaEm: '2026-11-30T10:00:00.000Z',
        })}
        objetivo={objetivoA}
        objetivos={[objetivoA, objetivoB]}
        aoEditarTitulo={vi.fn()}
        aoConectar={aoConectar}
        aoDesconectar={aoDesconectar}
        aoConcluir={vi.fn()}
        aoReabrir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    const selectObjetivo = screen.getByLabelText(
      /^Objetivo$/i,
    ) as HTMLSelectElement;

    // Tentar trocar para objetivo B via select
    await user.selectOptions(selectObjetivo, 'obj-b');
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));
    expect(aoConectar).toHaveBeenCalledWith('tar-1', 'obj-b');
    expect(screen.getByRole('alert').textContent).toMatch(
      /Reabra a tarefa antes de alterar ou desligar/i,
    );
    expect(selectObjetivo.value).toBe('obj-a');

    // Tentar desligar via select ("Solta")
    await user.selectOptions(selectObjetivo, '');
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));
    expect(aoDesconectar).toHaveBeenCalledWith('tar-1');
    expect(screen.getByRole('alert').textContent).toMatch(
      /Reabra a tarefa antes de alterar ou desligar/i,
    );
    expect(selectObjetivo.value).toBe('obj-a');
  });

  it('exibe quanto a tarefa contribui para o objetivo e para a meta principal (#11)', () => {
    const objetivoA = criarObjetivo('obj-a', 'Objetivo A', 'carreira');

    render(
      <PainelTarefa
        tarefa={criarTarefa({ objetivoId: 'obj-a', titulo: 'Capítulo 4' })}
        objetivo={objetivoA}
        contribuicoes={[
          {
            objetivoId: 'obj-a',
            titulo: 'Objetivo A',
            percentual: 4.2,
            totalTarefas: 24,
            nivel: 0,
          },
          {
            objetivoId: 'carreira',
            titulo: 'Carreira',
            percentual: 2.5,
            totalTarefas: 40,
            nivel: 1,
          },
        ]}
        aoConcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    expect(
      screen.getByText(
        /Esta tarefa vale 4,2% de Objetivo A e 2,5% da meta Carreira/i,
      ),
    ).toBeTruthy();
  });

  it('exige confirmação explícita para excluir tarefa, cancela com Escape devolvendo foco e chama aoExcluir ao confirmar (#32)', async () => {
    const user = userEvent.setup();
    const aoExcluir = vi.fn();
    const aoFechar = vi.fn();

    render(
      <PainelTarefa
        tarefa={criarTarefa({ id: 'tar-9', titulo: 'Revisar PR' })}
        objetivo={null}
        aoConcluir={vi.fn()}
        aoExcluir={aoExcluir}
        aoFechar={aoFechar}
      />,
    );

    const botaoExcluir = screen.getByRole('button', {
      name: /Excluir tarefa/i,
    });
    await user.click(botaoExcluir);

    const botaoCancelar = screen.getByRole('button', {
      name: /Cancelar exclusão/i,
    });
    expect(document.activeElement).toBe(botaoCancelar);

    // Escape cancela confirmação sem fechar o painel e devolve foco ao botão Excluir tarefa
    await user.keyboard('{Escape}');
    expect(aoFechar).not.toHaveBeenCalled();
    expect(aoExcluir).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: /Excluir tarefa/i }),
    );

    // Confirmar chama aoExcluir com o id da tarefa
    await user.click(screen.getByRole('button', { name: /Excluir tarefa/i }));
    await user.click(
      screen.getByRole('button', { name: /Confirmar exclusão/i }),
    );
    expect(aoExcluir).toHaveBeenCalledWith('tar-9');
  });

  it('permite alterar a prioridade da tarefa com salvamento imediato e por teclado (#46)', async () => {
    const user = userEvent.setup();
    const aoAlterarPrioridade = vi.fn();

    render(
      <PainelTarefa
        tarefa={criarTarefa({ id: 'tar-7', prioridade: 'media' })}
        objetivo={null}
        aoAlterarPrioridade={aoAlterarPrioridade}
        aoConcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    const media = screen.getByRole('radio', {
      name: /^Média$/i,
    }) as HTMLInputElement;
    expect(media.checked).toBe(true);

    const alta = screen.getByRole('radio', { name: /^Alta$/i });
    await user.click(alta);
    expect(aoAlterarPrioridade).toHaveBeenCalledWith('tar-7', 'alta');

    const baixa = screen.getByRole('radio', { name: /^Baixa$/i });
    baixa.focus();
    await user.keyboard(' ');
    expect(aoAlterarPrioridade).toHaveBeenCalledWith('tar-7', 'baixa');
  });

  it('exibe atalho seguro quando a tarefa tem link e permite editar, validar e limpar o link (#37)', async () => {
    const user = userEvent.setup();
    const aoEditarLink = vi.fn();

    render(
      <PainelTarefa
        tarefa={criarTarefa({
          id: 'tar-link',
          titulo: 'Assistir aula 3',
          link: 'https://example.com/aula-3',
        })}
        objetivo={null}
        aoEditarTitulo={vi.fn()}
        aoEditarLink={aoEditarLink}
        aoConcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    const linkExterno = screen.getByRole('link', {
      name: /Abrir link de Assistir aula 3 em nova aba/i,
    });
    expect(linkExterno.getAttribute('href')).toBe('https://example.com/aula-3');
    expect(linkExterno.getAttribute('target')).toBe('_blank');
    expect(linkExterno.getAttribute('rel')).toBe('noopener noreferrer');

    const campoLink = screen.getByLabelText(/^Link \(opcional\)$/i);
    await user.clear(campoLink);
    await user.type(campoLink, 'javascript:alert(1)');
    await user.click(
      screen.getByRole('button', { name: /Salvar alterações/i }),
    );
    expect(screen.getByRole('alert').textContent).toMatch(/https:\/\//i);
    expect(aoEditarLink).not.toHaveBeenCalled();

    await user.clear(campoLink);
    await user.type(campoLink, 'https://example.com/aula-4');
    await user.click(
      screen.getByRole('button', { name: /Salvar alterações/i }),
    );
    expect(aoEditarLink).toHaveBeenCalledWith(
      'tar-link',
      'https://example.com/aula-4',
    );
  });

  it('permite alterar e limpar a data planejada da tarefa pelo PainelTarefa', async () => {
    const user = userEvent.setup();
    const aoEditarDataPlanejada = vi.fn();

    render(
      <PainelTarefa
        tarefa={criarTarefa({
          id: 'tar-data',
          objetivoId: 'obj-a',
          titulo: 'Ler capítulo 5',
          dataPlanejada: '2026-12-08',
        })}
        objetivo={criarObjetivo('obj-a', 'Livro')}
        aoEditarTitulo={vi.fn()}
        aoEditarDataPlanejada={aoEditarDataPlanejada}
        aoConcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    const campoData = screen.getByLabelText(
      /Data planejada \(opcional\)/i,
    ) as HTMLInputElement;
    expect(campoData.value).toBe('2026-12-08');

    await user.clear(campoData);
    await user.type(campoData, '2026-12-15');
    await user.click(
      screen.getByRole('button', { name: /Salvar alterações/i }),
    );
    expect(aoEditarDataPlanejada).toHaveBeenCalledWith(
      'tar-data',
      '2026-12-15',
    );

    await user.click(screen.getByRole('button', { name: /Limpar data/i }));
    expect(campoData.value).toBe('');
    await user.click(
      screen.getByRole('button', { name: /Salvar alterações/i }),
    );
    expect(aoEditarDataPlanejada).toHaveBeenLastCalledWith('tar-data', null);
  });

  it('permite anexar e remover ícone personalizado da tarefa pelo PainelTarefa', async () => {
    const user = userEvent.setup();
    const aoEditarIcone = vi.fn();
    const pngValido =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const processarIcone = vi
      .fn()
      .mockResolvedValue({ ok: true as const, dataUrl: pngValido });

    const { rerender } = render(
      <PainelTarefa
        tarefa={criarTarefa({
          id: 'tar-icone',
          titulo: 'Estudar Docker',
        })}
        objetivo={null}
        aoEditarTitulo={vi.fn()}
        aoEditarIcone={aoEditarIcone}
        processarIcone={processarIcone}
        aoConcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    const inputArquivo = screen.getByLabelText(/Ícone da tarefa/i);
    const arquivo = new File(['png'], 'docker.png', { type: 'image/png' });
    await user.upload(inputArquivo, arquivo);

    expect(processarIcone).toHaveBeenCalledWith(arquivo);
    expect(
      screen.getByRole('button', { name: /Remover imagem/i }),
    ).toBeDefined();

    await user.click(
      screen.getByRole('button', { name: /Salvar alterações/i }),
    );
    expect(aoEditarIcone).toHaveBeenCalledWith('tar-icone', pngValido);

    rerender(
      <PainelTarefa
        tarefa={criarTarefa({
          id: 'tar-icone',
          titulo: 'Estudar Docker',
          iconeDataUrl: pngValido,
        })}
        objetivo={null}
        aoEditarTitulo={vi.fn()}
        aoEditarIcone={aoEditarIcone}
        processarIcone={processarIcone}
        aoConcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Remover imagem/i }));
    await user.click(
      screen.getByRole('button', { name: /Salvar alterações/i }),
    );
    expect(aoEditarIcone).toHaveBeenLastCalledWith('tar-icone', null);

    rerender(
      <PainelTarefa
        tarefa={criarTarefa({
          id: 'tar-icone',
          titulo: 'Estudar Docker',
          iconeDataUrl: null,
        })}
        objetivo={null}
        aoEditarTitulo={vi.fn()}
        aoEditarIcone={aoEditarIcone}
        processarIcone={processarIcone}
        aoConcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Sem ícone/i }));
    await user.click(
      screen.getByRole('button', { name: /Salvar alterações/i }),
    );
    expect(aoEditarIcone).toHaveBeenLastCalledWith('tar-icone', 'nenhum');
  });

  it('exibe alerta e impede salvar quando a data escolhida ultrapassa o limite diário (#55)', async () => {
    const user = userEvent.setup();
    const aoEditarTitulo = vi.fn();
    const aoEditarDataPlanejada = vi.fn().mockReturnValue({
      ok: false as const,
      motivo: 'LIMITE_DIARIO_EXCEDIDO' as const,
      violacoesLimite: [
        {
          data: '2026-12-10',
          existentes: 1,
          adicionadas: 1,
          totalResultante: 2,
          limite: 1,
        },
      ],
    });
    const obj = criarObjetivo('obj-1', 'Projeto Pitch');
    const tarefaAtual = criarTarefa({
      id: 'tar-2',
      objetivoId: 'obj-1',
      titulo: 'Ensaiar pitch',
      dataPlanejada: null,
    });
    const tarefaExistente = criarTarefa({
      id: 'tar-1',
      objetivoId: 'obj-1',
      titulo: 'Montar roteiro',
      dataPlanejada: '2026-12-10',
    });

    render(
      <PainelTarefa
        tarefa={tarefaAtual}
        objetivo={obj}
        objetivos={[obj]}
        tarefas={[tarefaExistente, tarefaAtual]}
        limiteDiario={1}
        aoEditarTitulo={aoEditarTitulo}
        aoEditarDataPlanejada={aoEditarDataPlanejada}
        aoConcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    const campoData = screen.getByLabelText(
      /Data planejada \(opcional\)/i,
    ) as HTMLInputElement;
    await user.type(campoData, '2026-12-10');

    // Alerta imediato ao selecionar dia cheio
    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toMatch(/10\/12\/2026/);
    expect(alerta.textContent).toMatch(/limite/i);

    await user.click(
      screen.getByRole('button', { name: /Salvar alterações/i }),
    );

    expect(aoEditarDataPlanejada).not.toHaveBeenCalled();
    expect(aoEditarTitulo).not.toHaveBeenCalled();
    expect(screen.queryByText(/Alterações salvas/i)).toBeNull();
  });

  it('gerencia pré-requisitos sem ciclos, exibe selo de bloqueio e desabilita concluir enquanto bloqueada (#57)', async () => {
    const user = userEvent.setup();
    const obj = criarObjetivo('obj-1', 'Projeto');
    const t1 = criarTarefa({
      id: 't-1',
      objetivoId: 'obj-1',
      titulo: 'Definir esquema',
      status: 'pendente',
    });
    const t2 = criarTarefa({
      id: 't-2',
      objetivoId: 'obj-1',
      titulo: 'Criar tela',
      bloqueadaPorIds: ['t-1'],
      status: 'pendente',
    });
    const t3 = criarTarefa({
      id: 't-3',
      objetivoId: 'obj-1',
      titulo: 'Revisar entrega',
      bloqueadaPorIds: ['t-2'],
      status: 'pendente',
    });
    const tLivre = criarTarefa({
      id: 't-4',
      objetivoId: null,
      titulo: 'Validar texto',
      status: 'pendente',
    });
    const aoAdicionarBloqueio = vi.fn().mockReturnValue({ ok: true as const });
    const aoRemoverBloqueio = vi.fn();
    const aoConcluir = vi.fn();

    render(
      <PainelTarefa
        tarefa={t2}
        objetivo={obj}
        objetivos={[obj]}
        tarefas={[t1, t2, t3, tLivre]}
        aoAdicionarBloqueio={aoAdicionarBloqueio}
        aoRemoverBloqueio={aoRemoverBloqueio}
        aoConcluir={aoConcluir}
        aoFechar={vi.fn()}
      />,
    );

    // Exibe selo e texto explicando o bloqueio, e desabilita concluir
    expect(screen.getByText(/Bloqueada por: Definir esquema/i)).toBeTruthy();
    const botaoConcluir = screen.getByRole('button', {
      name: /Concluir tarefa/i,
    }) as HTMLButtonElement;
    expect(botaoConcluir.disabled).toBe(true);

    // Seletor de pré-requisitos não oferece t-2 (auto), t-1 (já adicionada) nem t-3 (criaria ciclo)
    const selectPreReq = screen.getByLabelText(
      /Adicionar pré-requisito/i,
    ) as HTMLSelectElement;
    const valoresOpcoes = Array.from(selectPreReq.options).map((o) => o.value);
    expect(valoresOpcoes).toContain('t-4');
    expect(valoresOpcoes).not.toContain('t-2');
    expect(valoresOpcoes).not.toContain('t-1');
    expect(valoresOpcoes).not.toContain('t-3');

    await user.selectOptions(selectPreReq, 't-4');
    await user.click(
      screen.getByRole('button', { name: /Adicionar bloqueio/i }),
    );
    expect(aoAdicionarBloqueio).toHaveBeenCalledWith('t-2', 't-4');

    // Remover pré-requisito existente
    await user.click(
      screen.getByRole('button', {
        name: /Remover pré-requisito Definir esquema/i,
      }),
    );
    expect(aoRemoverBloqueio).toHaveBeenCalledWith('t-2', 't-1');
  });

  it('mostra objetivo de origem na lista de pré-requisitos, agrupa seletor por objetivo e permite focar pré-requisito (#57)', async () => {
    const user = userEvent.setup();
    const objA = criarObjetivo('obj-a', 'Objetivo A');
    const objB = criarObjetivo('obj-b', 'Objetivo B');
    const tPreReq = criarTarefa({
      id: 't-b-9',
      objetivoId: 'obj-b',
      titulo: 'Tarefa 9',
      status: 'pendente',
    });
    const tMesmoObj = criarTarefa({
      id: 't-a-9',
      objetivoId: 'obj-a',
      titulo: 'Tarefa 9',
      status: 'feita',
    });
    const tAtual = criarTarefa({
      id: 't-a-10',
      objetivoId: 'obj-a',
      titulo: 'Tarefa 10',
      bloqueadaPorIds: ['t-b-9'],
      status: 'pendente',
    });
    const tSolta = criarTarefa({
      id: 't-solta',
      objetivoId: null,
      titulo: 'Avulsa',
      status: 'pendente',
    });
    const aoFocarTarefa = vi.fn();

    render(
      <PainelTarefa
        tarefa={tAtual}
        objetivo={objA}
        objetivos={[objA, objB]}
        tarefas={[tPreReq, tMesmoObj, tAtual, tSolta]}
        aoAdicionarBloqueio={vi.fn().mockReturnValue({ ok: true as const })}
        aoRemoverBloqueio={vi.fn()}
        aoFocarTarefa={aoFocarTarefa}
        aoConcluir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    // Exibe origem do pré-requisito e texto desambiguado
    expect(
      screen.getByText(/Objetivo B · Pendente \(bloqueando\)/i),
    ).toBeTruthy();
    expect(
      screen.getByText(/Bloqueada por: Tarefa 9 \(Objetivo B\)/i),
    ).toBeTruthy();

    // Agrupa opções do seletor por objetivo (mesmo objetivo primeiro, soltas por último)
    const selectPreReq = screen.getByLabelText(
      /Adicionar pré-requisito/i,
    ) as HTMLSelectElement;
    const grupos = Array.from(selectPreReq.querySelectorAll('optgroup')).map(
      (g) => g.label,
    );
    expect(grupos).toEqual(['Objetivo A (este objetivo)', 'Tarefas soltas']);

    // Clicar no pré-requisito dispara foco na tarefa bloqueadora
    await user.click(
      screen.getByRole('button', { name: /Ir para pré-requisito Tarefa 9/i }),
    );
    expect(aoFocarTarefa).toHaveBeenCalledWith('t-b-9');
  });
});
