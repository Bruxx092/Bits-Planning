import { describe, expect, it } from 'vitest';
import { criarEstadoInicial } from '../dados/armazenamento';
import { criarEstadoExemplo } from '../dominio/exemplo';
import {
  criarEstadoProvider,
  FEEDBACK_VAZIO,
  providerReducer,
  type EstadoProvider,
} from './feedback';

function criarEstadoComMetaEFilho(): EstadoProvider {
  const base = criarEstadoInicial();
  return criarEstadoProvider({
    ...base,
    objetivos: [
      {
        id: 'meta-1',
        titulo: 'Carreira',
        paiId: null,
        bloqueadoPorIds: [],
        prioridade: 'alta',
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
        link: null,
        iconeDataUrl: null,
        status: 'pendente',
        concluidaEm: null,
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
    expect(atual.estado.conquistas).toHaveLength(2);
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
    const tarefaExemploHoje = atual.estado.tarefas.find(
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
      atual.estado.tarefas.find((t) => t.id === tarefaExemploHoje.id)?.status,
    ).toBe('feita');

    atual = providerReducer(atual, {
      kind: 'APP',
      hoje: '2026-12-08',
      acao: {
        type: 'EXCLUIR_OBJETIVO',
        payload: { objetivoId: atual.estado.objetivos[0].id },
      },
    });
    expect(atual.estadoReal).toBe(estadoRealOriginal);
    expect(atual.estado.objetivos.length).toBeLessThan(exemplo.objetivos.length);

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
});
