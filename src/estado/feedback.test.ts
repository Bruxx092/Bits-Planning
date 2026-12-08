import { describe, expect, it } from 'vitest';
import { criarEstadoInicial } from '../dados/armazenamento';
import { FEEDBACK_VAZIO, providerReducer, type EstadoProvider } from './feedback';

function criarEstadoComMetaEFilho(): EstadoProvider {
  const base = criarEstadoInicial();
  return {
    estado: {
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
    },
    feedback: FEEDBACK_VAZIO,
  };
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
});
