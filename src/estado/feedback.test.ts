import { describe, expect, it } from 'vitest';
import { criarEstadoInicial } from '../dados/armazenamento';
import { criarEstadoExemplo } from '../dominio/exemplo';
import { obterConteudoMapaAtivo } from '../dominio/mapas';
import {
  criarEstadoProvider,
  FEEDBACK_VAZIO,
  LIMITE_HISTORICO,
  providerReducer,
  type EstadoProvider,
} from './feedback';
import { estadoReducer } from './reducer';

function criarEstadoComMetaEFilho(): EstadoProvider {
  const base = criarEstadoInicial();
  return criarEstadoProvider({
    ...base,
    mapas: [
      {
        ...base.mapas[0],
        objetivos: [
          {
            id: 'meta-1',
            titulo: 'Carreira',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'alta',
            cor: null,
            tagIds: [],
            recompensa: 'Jantar especial',
            link: null,
            iconeDataUrl: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-1',
            titulo: 'Livro',
            paiId: 'meta-1',
            bloqueadoPorIds: [],
            prioridade: 'alta',
            cor: null,
            tagIds: [],
            recompensa: 'Café especial',
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Capítulo',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: '2026-12-10',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 't1',
            objetivoId: 'obj-1',
            bloqueadaPorIds: [],
            unidade: 1,
            parte: 1,
            titulo: 'Capítulo 1',
            dataPlanejada: '2026-12-02',
            prioridade: 'media',
            tagIds: [],
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't2',
            objetivoId: 'obj-1',
            bloqueadaPorIds: [],
            unidade: 2,
            parte: 1,
            titulo: 'Capítulo 2',
            dataPlanejada: '2026-12-02',
            prioridade: 'media',
            tagIds: [],
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
      },
    ],
  });
}

describe('providerReducer (feedback de transições)', () => {
  it('gera aviso de tarefa e marco com data explícita sem depender do relógio e celebra objetivo + meta ao concluir', () => {
    let seq = 0;
    let atual = criarEstadoComMetaEFilho();

    // Primeira tarefa: 0% -> 50% (marco 50% no filho e na meta)
    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-02',
      eventoId: 'ev-1',
      acao: {
        type: 'CONCLUIR_TAREFA',
        payload: {
          tarefaId: 't1',
          concluidaEm: '2026-12-02T12:00:00.000Z',
          hoje: '2026-12-02',
          criarIdConquista: () => `conq-${++seq}`,
        },
      },
    });

    expect(atual.feedback.avisoTarefa).toEqual({
      id: 'ev-1',
      quantidadeConcluida: 1,
      feitasHoje: 1,
      totalHoje: 2,
    });
    expect(atual.feedback.marcos.map((m) => [m.objetivoId, m.marco])).toEqual([
      ['obj-1', 50],
      ['meta-1', 50],
    ]);
    expect(atual.feedback.celebracoes).toHaveLength(0);

    // Segunda tarefa: 50% -> 100% (celebra filho e meta)
    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-02',
      eventoId: 'ev-2',
      acao: {
        type: 'CONCLUIR_TAREFA',
        payload: {
          tarefaId: 't2',
          concluidaEm: '2026-12-02T13:00:00.000Z',
          hoje: '2026-12-02',
          criarIdConquista: () => `conq-${++seq}`,
        },
      },
    });

    expect(atual.feedback.avisoTarefa).toEqual({
      id: 'ev-2',
      quantidadeConcluida: 1,
      feitasHoje: 2,
      totalHoje: 2,
    });
    expect(
      atual.feedback.celebracoes.map((c) => ({
        objetivoId: c.objetivoId,
        ehMeta: c.ehMeta,
        recompensa: c.recompensa,
      })),
    ).toEqual([
      { objetivoId: 'obj-1', ehMeta: false, recompensa: 'Café especial' },
      { objetivoId: 'meta-1', ehMeta: true, recompensa: 'Jantar especial' },
    ]);
  });

  it('limpa marcos e celebrações ao dispensar ou excluir o objetivo', () => {
    let seq = 0;
    let atual = criarEstadoComMetaEFilho();

    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-02',
      eventoId: 'ev-1',
      acao: {
        type: 'CONCLUIR_TAREFAS',
        payload: {
          tarefaIds: ['t1', 't2'],
          concluidaEm: '2026-12-02T14:00:00.000Z',
          hoje: '2026-12-02',
          criarIdConquista: () => `conq-${++seq}`,
        },
      },
    });

    expect(atual.feedback.avisoTarefa?.quantidadeConcluida).toBe(2);
    expect(atual.feedback.celebracoes).toHaveLength(2);

    // Excluir obj-1 remove apenas a celebração de obj-1
    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'EXCLUIR_OBJETIVO',
        payload: { objetivoId: 'obj-1' },
      },
    });
    expect(atual.feedback.celebracoes.map((c) => c.objetivoId)).toEqual([
      'meta-1',
    ]);

    atual = providerReducer(atual, { kind: 'DISPENSAR_AVISO_TAREFA' });
    atual = providerReducer(atual, { kind: 'DISPENSAR_CELEBRACAO' });
    expect(atual.feedback).toEqual(FEEDBACK_VAZIO);
  });

  it('gera celebrações do filho e da meta pai com resumo real das tarefas ao concluir objetivo filho em cascata (#40)', () => {
    let seq = 0;
    const criarIdConquista = () => `conq-${++seq}`;
    let atual = criarEstadoComMetaEFilho();

    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-03',
      eventoId: 'ev-concluir-obj',
      acao: {
        type: 'CONCLUIR_OBJETIVO',
        payload: {
          objetivoId: 'obj-1',
          concluidaEm: '2026-12-03T15:00:00.000Z',
          hoje: '2026-12-03',
          criarIdConquista,
        },
      },
    });

    expect(atual.feedback.avisoTarefa).toBeNull();
    expect(
      atual.feedback.celebracoes.map((c) => ({
        objetivoId: c.objetivoId,
        ehMeta: c.ehMeta,
        tarefasNoResumo: c.resumo.tarefas,
      })),
    ).toEqual([
      { objetivoId: 'obj-1', ehMeta: false, tarefasNoResumo: 2 },
      { objetivoId: 'meta-1', ehMeta: true, tarefasNoResumo: 2 },
    ]);

    // Retomar e concluir novamente a meta não duplica celebrações nem conquistas
    atual = providerReducer(atual, { kind: 'DISPENSAR_CELEBRACAO' });
    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-04',
      acao: {
        type: 'RETOMAR_OBJETIVO',
        payload: { objetivoId: 'meta-1' },
      },
    });
    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-04',
      acao: {
        type: 'CONCLUIR_OBJETIVO',
        payload: {
          objetivoId: 'meta-1',
          concluidaEm: '2026-12-04T15:00:00.000Z',
          hoje: '2026-12-04',
          criarIdConquista,
        },
      },
    });

    expect(atual.feedback.celebracoes).toHaveLength(0);
    expect(obterConteudoMapaAtivo(atual.estado).conquistas).toHaveLength(2);
  });

  it('isola edições no modo exemplo sem alterar estadoReal, permite resetar e restaura o estado real ao sair (#62)', () => {
    const inicial = criarEstadoComMetaEFilho();
    const estadoRealOriginal = inicial.estadoReal;
    const exemplo = criarEstadoExemplo('2026-12-08');

    // Entra no modo exemplo
    let atual = providerReducer(inicial, {
      kind: 'ENTRAR_MODO_EXEMPLO',
      estadoExemplo: exemplo,
    });
    expect(atual.modoExemplo).toBe(true);
    expect(atual.estado).toBe(exemplo);
    expect(atual.estadoReal).toBe(estadoRealOriginal);
    expect(atual.versaoSessao).toBe(1);
    expect(atual.feedback).toEqual(FEEDBACK_VAZIO);

    // Concluir tarefa e excluir objetivo dentro do modo exemplo não altera estadoReal
    const tarefaExemploHoje = obterConteudoMapaAtivo(atual.estado).tarefas.find(
      (t) => t.status === 'pendente' && t.dataPlanejada === '2026-12-08',
    )!;
    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-08',
      eventoId: 'ev-ex-1',
      acao: {
        type: 'CONCLUIR_TAREFA',
        payload: {
          tarefaId: tarefaExemploHoje.id,
          concluidaEm: '2026-12-08T12:00:00.000Z',
          hoje: '2026-12-08',
        },
      },
    });
    expect(atual.estadoReal).toBe(estadoRealOriginal);
    expect(atual.feedback.avisoTarefa).not.toBeNull();
    expect(
      obterConteudoMapaAtivo(atual.estado).tarefas.find(
        (t) => t.id === tarefaExemploHoje.id,
      )?.status,
    ).toBe('feita');

    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-08',
      acao: {
        type: 'EXCLUIR_OBJETIVO',
        payload: {
          objetivoId: obterConteudoMapaAtivo(atual.estado).objetivos[0].id,
        },
      },
    });
    expect(atual.estadoReal).toBe(estadoRealOriginal);
    expect(obterConteudoMapaAtivo(atual.estado).objetivos.length).toBeLessThan(
      obterConteudoMapaAtivo(exemplo).objetivos.length,
    );

    // Resetar exemplo recria o cenário inicial mantendo estadoReal intacto
    const exemploResetado = criarEstadoExemplo('2026-12-08');
    atual = providerReducer(atual, {
      kind: 'RESETAR_MODO_EXEMPLO',
      estadoExemplo: exemploResetado,
    });
    expect(atual.modoExemplo).toBe(true);
    expect(atual.estado).toBe(exemploResetado);
    expect(atual.estadoReal).toBe(estadoRealOriginal);
    expect(atual.versaoSessao).toBe(2);
    expect(atual.feedback).toEqual(FEEDBACK_VAZIO);

    // Sair do modo exemplo restaura exatamente o estado real anterior
    atual = providerReducer(atual, { kind: 'SAIR_MODO_EXEMPLO' });
    expect(atual.modoExemplo).toBe(false);
    expect(atual.estado).toBe(estadoRealOriginal);
    expect(atual.estadoReal).toBe(estadoRealOriginal);
    expect(atual.versaoSessao).toBe(3);
    expect(atual.feedback).toEqual(FEEDBACK_VAZIO);

    // Sair novamente quando já fora do modo exemplo é no-op
    expect(providerReducer(atual, { kind: 'SAIR_MODO_EXEMPLO' })).toBe(atual);
  });

  it('desfaz e refaz ações de estado, limpa avisos/celebrações obsoletos e sincroniza estadoReal (#69)', () => {
    let seq = 0;
    const inicial = criarEstadoComMetaEFilho();

    // Pilhas vazias: desfazer e refazer são no-op
    expect(inicial.historicoPassado).toHaveLength(0);
    expect(inicial.historicoFuturo).toHaveLength(0);
    expect(inicial.avisoHistorico).toBeNull();
    expect(providerReducer(inicial, { kind: 'DESFAZER' })).toBe(inicial);
    expect(providerReducer(inicial, { kind: 'REFAZER' })).toBe(inicial);

    // 1) Conclui t1 (gera avisoTarefa + marcos)
    const aposT1 = providerReducer(inicial, {
      kind: 'APP',
      hoje: '2026-12-02',
      eventoId: 'ev-1',
      acao: {
        type: 'CONCLUIR_TAREFA',
        payload: {
          tarefaId: 't1',
          concluidaEm: '2026-12-02T12:00:00.000Z',
          hoje: '2026-12-02',
          criarIdConquista: () => `conq-${++seq}`,
        },
      },
    });
    expect(aposT1.historicoPassado).toHaveLength(1);
    expect(aposT1.feedback.avisoTarefa).not.toBeNull();
    expect(aposT1.feedback.marcos).toHaveLength(2);

    // 2) Exclui objetivo filho
    const aposExcluir = providerReducer(aposT1, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'EXCLUIR_OBJETIVO',
        payload: { objetivoId: 'obj-1' },
      },
    });
    expect(aposExcluir.historicoPassado).toHaveLength(2);
    expect(
      obterConteudoMapaAtivo(aposExcluir.estado).objetivos.map((o) => o.id),
    ).toEqual(['meta-1']);

    // 3) Desfaz exclusão: restaura obj-1, limpa feedback obsoleto e cria avisoHistorico
    const aposDesfazer1 = providerReducer(aposExcluir, {
      kind: 'DESFAZER',
      eventoId: 'ev-undo-1',
    });
    expect(aposDesfazer1.estado).toBe(aposT1.estado);
    expect(aposDesfazer1.estadoReal).toBe(aposT1.estado);
    expect(aposDesfazer1.historicoPassado).toHaveLength(1);
    expect(aposDesfazer1.historicoFuturo).toHaveLength(1);
    expect(aposDesfazer1.feedback).toEqual(FEEDBACK_VAZIO);
    expect(aposDesfazer1.avisoHistorico).toEqual({
      id: 'ev-undo-1',
      tipo: 'desfazer',
      mensagem: 'Desfeito: excluir objetivo.',
    });

    // 4) Desfaz conclusão de t1: volta ao estado inicial
    const aposDesfazer2 = providerReducer(aposDesfazer1, {
      kind: 'DESFAZER',
      eventoId: 'ev-undo-2',
    });
    expect(aposDesfazer2.estado).toBe(inicial.estado);
    expect(aposDesfazer2.estadoReal).toBe(inicial.estado);
    expect(aposDesfazer2.historicoPassado).toHaveLength(0);
    expect(aposDesfazer2.historicoFuturo).toHaveLength(2);
    expect(aposDesfazer2.avisoHistorico?.tipo).toBe('desfazer');

    // 5) Refaz conclusão de t1 e depois exclusão
    const aposRefazer1 = providerReducer(aposDesfazer2, {
      kind: 'REFAZER',
      eventoId: 'ev-redo-1',
    });
    expect(aposRefazer1.estado).toBe(aposT1.estado);
    expect(aposRefazer1.estadoReal).toBe(aposT1.estado);
    expect(aposRefazer1.historicoPassado).toHaveLength(1);
    expect(aposRefazer1.historicoFuturo).toHaveLength(1);
    expect(aposRefazer1.feedback).toEqual(FEEDBACK_VAZIO);
    expect(aposRefazer1.avisoHistorico?.tipo).toBe('refazer');

    const aposRefazer2 = providerReducer(aposRefazer1, {
      kind: 'REFAZER',
      eventoId: 'ev-redo-2',
    });
    expect(aposRefazer2.estado).toBe(aposExcluir.estado);
    expect(aposRefazer2.historicoPassado).toHaveLength(2);
    expect(aposRefazer2.historicoFuturo).toHaveLength(0);
    expect(aposRefazer2.avisoHistorico).toEqual({
      id: 'ev-redo-2',
      tipo: 'refazer',
      mensagem: 'Refeito: excluir objetivo.',
    });

    // Dispensar avisoHistorico limpa apenas o aviso
    const aposDispensar = providerReducer(aposRefazer2, {
      kind: 'DISPENSAR_AVISO_HISTORICO',
    });
    expect(aposDispensar.avisoHistorico).toBeNull();
    expect(
      providerReducer(aposDispensar, { kind: 'DISPENSAR_AVISO_HISTORICO' }),
    ).toBe(aposDispensar);
  });

  it('limpa a pilha de refazer em nova alteração, ignora no-op e ignora EXPANDIR_OBJETIVOS (#69)', () => {
    let atual = criarEstadoComMetaEFilho();

    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'ALTERNAR_RECOLHIMENTO_OBJETIVO',
        payload: { objetivoId: 'obj-1' },
      },
    });
    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'MOVER_NOS',
        payload: { posicoes: { 'obj:obj-1': { x: 100, y: 200 } } },
      },
    });
    expect(atual.historicoPassado).toHaveLength(2);

    // Desfaz o mover nós
    const desfeito = providerReducer(atual, { kind: 'DESFAZER' });
    expect(desfeito.historicoPassado).toHaveLength(1);
    expect(desfeito.historicoFuturo).toHaveLength(1);

    // Ação no-op (reabrir tarefa já pendente) não muda histórico
    const aposNoOp = providerReducer(desfeito, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: { type: 'REABRIR_TAREFA', payload: { tarefaId: 't1' } },
    });
    expect(aposNoOp).toBe(desfeito);

    // EXPANDIR_OBJETIVOS (navegação automática) não entra no histórico nem limpa futuro
    const aposExpandir = providerReducer(desfeito, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: { type: 'EXPANDIR_OBJETIVOS', payload: { objetivoIds: ['obj-1'] } },
    });
    expect(
      obterConteudoMapaAtivo(aposExpandir.estado).mapa.recolhidos ?? [],
    ).not.toContain('obj-1');
    expect(aposExpandir.historicoPassado).toHaveLength(1);
    expect(aposExpandir.historicoFuturo).toHaveLength(1);

    // Nova alteração real limpa historicoFuturo e avisoHistorico
    const aposNovaAcao = providerReducer(aposExpandir, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'EDITAR_TITULO_TAREFA',
        payload: { tarefaId: 't1', titulo: 'Capítulo 1 revisado' },
      },
    });
    expect(aposNovaAcao.historicoPassado).toHaveLength(2);
    expect(aposNovaAcao.historicoFuturo).toHaveLength(0);
    expect(aposNovaAcao.avisoHistorico).toBeNull();
  });

  it('respeita o limite máximo da pilha de histórico descartando entradas mais antigas (#69)', () => {
    let atual = criarEstadoComMetaEFilho();
    const totalAcoes = LIMITE_HISTORICO + 5;

    for (let i = 1; i <= totalAcoes; i += 1) {
      atual = providerReducer(atual, {
        kind: 'APP',
        hoje: '2026-12-02',
        acao: {
          type: 'MOVER_NO',
          payload: { chaveNo: 'obj:obj-1', posicao: { x: i * 10, y: 0 } },
        },
      });
    }

    expect(atual.historicoPassado).toHaveLength(LIMITE_HISTORICO);
    expect(
      obterConteudoMapaAtivo(atual.estado).mapa.posicoes['obj:obj-1'],
    ).toEqual({
      x: totalAcoes * 10,
      y: 0,
    });

    // Desfazendo todas as entradas disponíveis chega ao estado logo após a 5ª ação (x = 50)
    for (let i = 0; i < LIMITE_HISTORICO; i += 1) {
      atual = providerReducer(atual, { kind: 'DESFAZER' });
    }
    expect(atual.historicoPassado).toHaveLength(0);
    expect(atual.historicoFuturo).toHaveLength(LIMITE_HISTORICO);
    expect(
      obterConteudoMapaAtivo(atual.estado).mapa.posicoes['obj:obj-1'],
    ).toEqual({ x: 50, y: 0 });
  });

  it('limpa o histórico ao entrar, resetar e sair do Modo Exemplo e nunca vaza estado entre sessões (#69)', () => {
    let atual = criarEstadoComMetaEFilho();
    const estadoRealOriginal = atual.estadoReal;

    // Faz uma alteração no estado real
    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-08',
      acao: {
        type: 'EDITAR_TITULO_TAREFA',
        payload: { tarefaId: 't1', titulo: 'Título alterado no real' },
      },
    });
    const estadoRealEditado = atual.estadoReal;
    expect(atual.historicoPassado).toHaveLength(1);
    expect(estadoRealEditado).not.toBe(estadoRealOriginal);

    // Entrar no Modo Exemplo limpa o histórico
    const exemplo = criarEstadoExemplo('2026-12-08');
    atual = providerReducer(atual, {
      kind: 'ENTRAR_MODO_EXEMPLO',
      estadoExemplo: exemplo,
    });
    expect(atual.historicoPassado).toHaveLength(0);
    expect(atual.historicoFuturo).toHaveLength(0);
    expect(atual.avisoHistorico).toBeNull();
    expect(providerReducer(atual, { kind: 'DESFAZER' })).toBe(atual);

    // Alteração dentro do Modo Exemplo pode ser desfeita e refeita sem afetar estadoReal
    const idObjExemplo = obterConteudoMapaAtivo(atual.estado).objetivos[0].id;
    const aposExcluirExemplo = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-08',
      acao: { type: 'EXCLUIR_OBJETIVO', payload: { objetivoId: idObjExemplo } },
    });
    expect(aposExcluirExemplo.historicoPassado).toHaveLength(1);
    expect(aposExcluirExemplo.estadoReal).toBe(estadoRealEditado);

    const aposDesfazerExemplo = providerReducer(aposExcluirExemplo, {
      kind: 'DESFAZER',
    });
    expect(aposDesfazerExemplo.estado).toBe(exemplo);
    expect(aposDesfazerExemplo.estadoReal).toBe(estadoRealEditado);
    expect(aposDesfazerExemplo.historicoFuturo).toHaveLength(1);

    // Resetar Modo Exemplo limpa histórico
    const exemploResetado = criarEstadoExemplo('2026-12-08');
    atual = providerReducer(aposDesfazerExemplo, {
      kind: 'RESETAR_MODO_EXEMPLO',
      estadoExemplo: exemploResetado,
    });
    expect(atual.historicoPassado).toHaveLength(0);
    expect(atual.historicoFuturo).toHaveLength(0);
    expect(atual.avisoHistorico).toBeNull();

    // Edita novamente no exemplo e depois sai -> histórico limpo, estadoReal intacto
    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-08',
      acao: {
        type: 'EXCLUIR_OBJETIVO',
        payload: {
          objetivoId: obterConteudoMapaAtivo(atual.estado).objetivos[0].id,
        },
      },
    });
    expect(atual.historicoPassado).toHaveLength(1);

    atual = providerReducer(atual, { kind: 'SAIR_MODO_EXEMPLO' });
    expect(atual.modoExemplo).toBe(false);
    expect(atual.estado).toBe(estadoRealEditado);
    expect(atual.estadoReal).toBe(estadoRealEditado);
    expect(atual.historicoPassado).toHaveLength(0);
    expect(atual.historicoFuturo).toHaveLength(0);
    expect(atual.avisoHistorico).toBeNull();
    expect(providerReducer(atual, { kind: 'DESFAZER' })).toBe(atual);
  });

  it('registra no histórico Desfazer/Refazer a criação, edição, aplicação e exclusão de tags (#71)', () => {
    let atual = criarEstadoComMetaEFilho();

    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'CRIAR_TAG',
        payload: { idTag: 'tag-1', nome: 'Produto', cor: 'indigo' },
      },
    });
    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'DEFINIR_TAGS_TAREFA',
        payload: { tarefaId: 't1', tagIds: ['tag-1'] },
      },
    });
    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'EXCLUIR_TAG',
        payload: { tagId: 'tag-1' },
      },
    });
    expect(atual.estado.tags).toHaveLength(0);
    expect(
      obterConteudoMapaAtivo(atual.estado).tarefas.find((t) => t.id === 't1')
        ?.tagIds,
    ).toEqual([]);

    // Desfaz exclusão -> restaura tag e vínculo na tarefa
    const aposDesfazer = providerReducer(atual, { kind: 'DESFAZER' });
    expect(aposDesfazer.estado.tags).toHaveLength(1);
    expect(
      obterConteudoMapaAtivo(aposDesfazer.estado).tarefas.find(
        (t) => t.id === 't1',
      )?.tagIds,
    ).toEqual(['tag-1']);
    expect(aposDesfazer.avisoHistorico?.mensagem).toBe('Desfeito: excluir tag.');

    // Refaz exclusão
    const aposRefazer = providerReducer(aposDesfazer, { kind: 'REFAZER' });
    expect(aposRefazer.estado.tags).toHaveLength(0);
    expect(aposRefazer.avisoHistorico?.mensagem).toBe('Refeito: excluir tag.');
  });

  it('registra criação, edição e exclusão de mapas no histórico sem poluir a pilha ao trocar de mapa (#90)', () => {
    let atual = criarEstadoComMetaEFilho();

    // Cria novo mapa -> entra no histórico
    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'CRIAR_MAPA',
        payload: {
          idMapa: 'mapa-estudos',
          titulo: 'Estudos',
          cor: 'esmeralda',
          criadoEm: '2026-12-02T10:00:00.000Z',
        },
      },
    });
    expect(atual.estado.mapas).toHaveLength(2);
    expect(atual.estado.mapaAtivoId).toBe('mapa-estudos');
    expect(atual.historicoPassado).toHaveLength(1);

    // Renomeia o mapa -> entra no histórico
    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'ATUALIZAR_MAPA',
        payload: {
          mapaId: 'mapa-estudos',
          titulo: 'Estudos 2026',
          cor: 'ciano',
          atualizadoEm: '2026-12-02T11:00:00.000Z',
        },
      },
    });
    expect(atual.historicoPassado).toHaveLength(2);

    // Trocar de mapa NÃO entra no histórico
    const mapaPrincipalId = atual.estado.mapas[0].id;
    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'SELECIONAR_MAPA',
        payload: { mapaId: mapaPrincipalId },
      },
    });
    expect(atual.estado.mapaAtivoId).toBe(mapaPrincipalId);
    expect(atual.historicoPassado).toHaveLength(2);

    // Exclui mapa -> entra no histórico e pode ser desfeito
    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'EXCLUIR_MAPA',
        payload: { mapaId: 'mapa-estudos' },
      },
    });
    expect(atual.estado.mapas).toHaveLength(1);
    expect(atual.historicoPassado).toHaveLength(3);

    const aposDesfazer = providerReducer(atual, { kind: 'DESFAZER' });
    expect(aposDesfazer.estado.mapas).toHaveLength(2);
    expect(aposDesfazer.avisoHistorico?.mensagem).toBe('Desfeito: excluir mapa.');
  });

  it('registra EXCLUIR_ITENS_EM_LOTE em um único passo no histórico, limpa celebrações/marcos e restaura tudo em um Ctrl+Z (#87)', () => {
    let seq = 0;
    const base = criarEstadoComMetaEFilho();
    let atual = providerReducer(base, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'CRIAR_TAREFA_LIVRE',
        payload: { idTarefa: 't-solta', titulo: 'Tarefa solta' },
      },
    });

    // Conclui t1 (50% -> marcos para obj-1 e meta-1) e depois t2 (100% -> celebrações)
    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-02',
      eventoId: 'ev-concluir-t1',
      acao: {
        type: 'CONCLUIR_TAREFA',
        payload: {
          tarefaId: 't1',
          concluidaEm: '2026-12-02T13:00:00.000Z',
          hoje: '2026-12-02',
          criarIdConquista: () => `conq-${++seq}`,
        },
      },
    });
    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-02',
      eventoId: 'ev-concluir-t2',
      acao: {
        type: 'CONCLUIR_TAREFA',
        payload: {
          tarefaId: 't2',
          concluidaEm: '2026-12-02T14:00:00.000Z',
          hoje: '2026-12-02',
          criarIdConquista: () => `conq-${++seq}`,
        },
      },
    });
    expect(atual.feedback.marcos.map((m) => m.objetivoId)).toEqual([
      'obj-1',
      'meta-1',
    ]);
    expect(atual.feedback.celebracoes.map((c) => c.objetivoId)).toEqual([
      'obj-1',
      'meta-1',
    ]);

    const estadoAntesExclusao = atual.estado;
    const historicoAntes = atual.historicoPassado.length;

    // Ação no-op não empilha histórico
    expect(
      providerReducer(atual, {
        kind: 'APP',
        hoje: '2026-12-02',
        acao: {
          type: 'EXCLUIR_ITENS_EM_LOTE',
          payload: { objetivoIds: ['nao-existe'], tarefaIds: [] },
        },
      }),
    ).toBe(atual);

    // Exclui obj-1 e t-solta juntos em um único lote
    const aposExcluir = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'EXCLUIR_ITENS_EM_LOTE',
        payload: { objetivoIds: ['obj-1'], tarefaIds: ['t-solta'] },
      },
    });

    expect(aposExcluir.historicoPassado).toHaveLength(historicoAntes + 1);
    expect(
      obterConteudoMapaAtivo(aposExcluir.estado).objetivos.map((o) => o.id),
    ).toEqual(['meta-1']);
    expect(obterConteudoMapaAtivo(aposExcluir.estado).tarefas).toHaveLength(0);
    // Marco e celebração de obj-1 removidos; meta-1 permanece
    expect(aposExcluir.feedback.marcos.map((m) => m.objetivoId)).toEqual([
      'meta-1',
    ]);
    expect(aposExcluir.feedback.celebracoes.map((c) => c.objetivoId)).toEqual([
      'meta-1',
    ]);

    // Um único DESFAZER restaura obj-1, t1, t2 e t-solta
    const aposDesfazer = providerReducer(aposExcluir, {
      kind: 'DESFAZER',
      eventoId: 'ev-undo-lote',
    });
    expect(aposDesfazer.estado).toBe(estadoAntesExclusao);
    expect(aposDesfazer.estadoReal).toBe(estadoAntesExclusao);
    expect(aposDesfazer.avisoHistorico?.mensagem).toBe(
      'Desfeito: excluir itens selecionados.',
    );

    // REFAZER reaplica toda a exclusão em lote
    const aposRefazer = providerReducer(aposDesfazer, {
      kind: 'REFAZER',
      eventoId: 'ev-redo-lote',
    });
    expect(
      obterConteudoMapaAtivo(aposRefazer.estado).objetivos.map((o) => o.id),
    ).toEqual(['meta-1']);
    expect(obterConteudoMapaAtivo(aposRefazer.estado).tarefas).toHaveLength(0);
    expect(aposRefazer.avisoHistorico?.mensagem).toBe(
      'Refeito: excluir itens selecionados.',
    );
  });

  it('usa descrição no plural ao excluir múltiplos objetivos em lote no histórico (#87)', () => {
    const atual = criarEstadoComMetaEFilho();
    const aposExcluir = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'EXCLUIR_ITENS_EM_LOTE',
        payload: { objetivoIds: ['meta-1', 'obj-1'], tarefaIds: [] },
      },
    });
    expect(obterConteudoMapaAtivo(aposExcluir.estado).objetivos).toHaveLength(
      0,
    );
    expect(obterConteudoMapaAtivo(aposExcluir.estado).tarefas).toHaveLength(0);

    const aposDesfazer = providerReducer(aposExcluir, { kind: 'DESFAZER' });
    expect(aposDesfazer.estado).toBe(atual.estado);
    expect(aposDesfazer.avisoHistorico?.mensagem).toBe(
      'Desfeito: excluir objetivos.',
    );
  });

  it('gera feedback, conquistas e desfazer (Ctrl+Z) corretamente ao concluir tarefa de mapa inativo (#92)', () => {
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-a',
        titulo: 'Entrega Trabalho',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-08',
        hoje: '2026-12-08',
        criadoEm: '2026-12-01T09:00:00.000Z',
        criarIdTarefa: () => 'tar-a1',
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_MAPA',
      payload: {
        idMapa: 'mapa-b',
        titulo: 'Faculdade',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-b',
        titulo: 'Estudar',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-08',
        hoje: '2026-12-08',
        criadoEm: '2026-12-01T10:05:00.000Z',
        criarIdTarefa: () => 'tar-b1',
      },
    });

    const inicial = criarEstadoProvider(estado);
    const aposConcluirA = providerReducer(inicial, {
      kind: 'APP',
      hoje: '2026-12-08',
      eventoId: 'ev-a1',
      acao: {
        type: 'CONCLUIR_TAREFA',
        payload: {
          tarefaId: 'tar-a1',
          concluidaEm: '2026-12-08T12:00:00.000Z',
          hoje: '2026-12-08',
          criarIdConquista: () => 'conq-a1',
        },
      },
    });

    expect(aposConcluirA.feedback.avisoTarefa).toEqual({
      id: 'ev-a1',
      quantidadeConcluida: 1,
      feitasHoje: 1,
      totalHoje: 2,
    });
    expect(aposConcluirA.feedback.celebracoes).toHaveLength(1);
    expect(aposConcluirA.feedback.celebracoes[0]?.objetivoId).toBe('obj-a');

    const aposDesfazer = providerReducer(aposConcluirA, { kind: 'DESFAZER' });
    expect(aposDesfazer.estado).toBe(inicial.estado);
  });

  it('suporta desfazer e refazer ao criar, linkar, remover link e excluir mapa referenciado (#91)', () => {
    const inicial = criarEstadoProvider(criarEstadoInicial());

    // Criar e linkar mapa em uma única ação
    const aposCriarELinkar = providerReducer(inicial, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'CRIAR_E_LINKAR_MAPA',
        payload: {
          idMapa: 'sub-api',
          idLink: 'lnk-api',
          mapaOrigemId: 'mapa-principal',
          titulo: 'API',
          criadoEm: '2026-12-02T10:00:00.000Z',
        },
      },
    });
    expect(aposCriarELinkar.estado.mapas).toHaveLength(2);
    expect(obterConteudoMapaAtivo(aposCriarELinkar.estado).linksMapas).toHaveLength(1);

    // Desfazer desfaz criação + link atomicamente
    const aposDesfazerCriar = providerReducer(aposCriarELinkar, {
      kind: 'DESFAZER',
    });
    expect(aposDesfazerCriar.estado.mapas).toHaveLength(1);
    expect(
      obterConteudoMapaAtivo(aposDesfazerCriar.estado).linksMapas,
    ).toHaveLength(0);
    expect(aposDesfazerCriar.avisoHistorico?.mensagem).toBe(
      'Desfeito: criar e linkar mapa.',
    );

    // Refazer restaura o submapa e o link
    const aposRefazerCriar = providerReducer(aposDesfazerCriar, {
      kind: 'REFAZER',
    });
    expect(aposRefazerCriar.estado.mapas).toHaveLength(2);
    expect(
      obterConteudoMapaAtivo(aposRefazerCriar.estado).linksMapas,
    ).toHaveLength(1);

    // Remover link e desfazer
    const aposRemoverLink = providerReducer(aposRefazerCriar, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'REMOVER_LINKS_MAPAS',
        payload: {
          mapaOrigemId: 'mapa-principal',
          linkIds: ['lnk-api'],
        },
      },
    });
    expect(
      obterConteudoMapaAtivo(aposRemoverLink.estado).linksMapas,
    ).toHaveLength(0);
    expect(aposRemoverLink.estado.mapas).toHaveLength(2);

    const aposDesfazerRemover = providerReducer(aposRemoverLink, {
      kind: 'DESFAZER',
    });
    expect(
      obterConteudoMapaAtivo(aposDesfazerRemover.estado).linksMapas,
    ).toHaveLength(1);
    expect(aposDesfazerRemover.avisoHistorico?.mensagem).toBe(
      'Desfeito: remover link de mapa.',
    );

    // Excluir mapa referenciado limpa link; desfazer restaura mapa e link
    const aposExcluirMapa = providerReducer(aposDesfazerRemover, {
      kind: 'APP',
      hoje: '2026-12-02',
      acao: {
        type: 'EXCLUIR_MAPA',
        payload: { mapaId: 'sub-api' },
      },
    });
    expect(aposExcluirMapa.estado.mapas).toHaveLength(1);
    expect(
      obterConteudoMapaAtivo(aposExcluirMapa.estado).linksMapas,
    ).toHaveLength(0);

    const aposDesfazerExclusao = providerReducer(aposExcluirMapa, {
      kind: 'DESFAZER',
    });
    expect(aposDesfazerExclusao.estado.mapas).toHaveLength(2);
    expect(
      obterConteudoMapaAtivo(aposDesfazerExclusao.estado).linksMapas,
    ).toHaveLength(1);
  });

  it('registra movimentos e reorganização do modo Grafo na pilha de Desfazer/Refazer sem alterar estadoReal (#75)', () => {
    const inicial = criarEstadoComMetaEFilho();
    const estadoRealOriginal = inicial.estadoReal;

    const aposMover = providerReducer(inicial, {
      kind: 'MOVER_NOS_GRAFO',
      mapaId: 'mapa-principal',
      posicoes: { 'obj:meta-1': { x: 320, y: -120 } },
    });
    expect(aposMover.estadoReal).toBe(estadoRealOriginal);
    expect(aposMover.posicoesGrafoPorMapa['mapa-principal']).toEqual({
      'obj:meta-1': { x: 320, y: -120 },
    });
    expect(aposMover.historicoPassado).toHaveLength(1);

    const aposReorganizar = providerReducer(aposMover, {
      kind: 'REORGANIZAR_GRAFO',
      mapaId: 'mapa-principal',
    });
    expect(aposReorganizar.estadoReal).toBe(estadoRealOriginal);
    expect(aposReorganizar.posicoesGrafoPorMapa['mapa-principal']).toBeUndefined();
    expect(aposReorganizar.historicoPassado).toHaveLength(2);

    // Desfazer 1: restaura posição movida antes do Reorganizar grafo
    const aposDesfazerReorg = providerReducer(aposReorganizar, {
      kind: 'DESFAZER',
    });
    expect(aposDesfazerReorg.avisoHistorico?.mensagem).toBe(
      'Desfeito: reorganizar grafo.',
    );
    expect(aposDesfazerReorg.posicoesGrafoPorMapa['mapa-principal']).toEqual({
      'obj:meta-1': { x: 320, y: -120 },
    });

    // Desfazer 2: restaura estado limpo anterior ao movimento no Grafo
    const aposDesfazerMover = providerReducer(aposDesfazerReorg, {
      kind: 'DESFAZER',
    });
    expect(aposDesfazerMover.avisoHistorico?.mensagem).toBe(
      'Desfeito: mover item no Grafo.',
    );
    expect(aposDesfazerMover.posicoesGrafoPorMapa).toEqual({});

    // Refazer: volta o movimento do nó no Grafo
    const aposRefazerMover = providerReducer(aposDesfazerMover, {
      kind: 'REFAZER',
    });
    expect(aposRefazerMover.avisoHistorico?.mensagem).toBe(
      'Refeito: mover item no Grafo.',
    );
    expect(aposRefazerMover.posicoesGrafoPorMapa['mapa-principal']).toEqual({
      'obj:meta-1': { x: 320, y: -120 },
    });
  });
});
