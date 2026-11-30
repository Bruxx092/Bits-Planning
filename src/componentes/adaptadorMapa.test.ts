import { describe, expect, it } from 'vitest';
import { criarEstadoInicial } from '../dados/armazenamento';
import { estadoReducer } from '../estado/reducer';
import { construirElementosMapa } from './adaptadorMapa';

describe('construirElementosMapa', () => {
  it('deriva 25 nós (1 objetivo + 24 tarefas) e 24 arestas dos dados sem salvar nodes/edges no estado', () => {
    let sequencia = 0;
    const estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Fundamentos de Arquitetura',
        plano: { modo: 'quantidade', quantidadeTarefas: 24 },
        prazo: '2026-12-05',
        hoje: '2026-11-24',
        criadoEm: '2026-11-24T12:00:00.000Z',
        criarIdTarefa: () => `tar-${++sequencia}`,
      },
    });

    const { nodes, edges } = construirElementosMapa({
      estado,
      hoje: '2026-11-24',
      posicoesArrasto: {},
      objetivoSelecionadoId: null,
      tarefaSelecionadaId: null,
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    expect(nodes).toHaveLength(25);
    expect(edges).toHaveLength(24);
    expect(nodes[0]?.id).toBe('obj:obj-1');
    expect(edges[0]).toMatchObject({
      source: 'obj:obj-1',
      target: 'tar:tar-1',
    });
    expect(edges[23]).toMatchObject({
      source: 'obj:obj-1',
      target: 'tar:tar-24',
    });
  });

  it('marca tarefas pendentes anteriores a hoje como atrasadas sem marcar tarefas feitas ou de hoje', () => {
    let sequencia = 0;
    const criado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Livro',
        plano: { modo: 'quantidade', quantidadeTarefas: 3 },
        prazo: '2026-11-26',
        hoje: '2026-11-24',
        criadoEm: '2026-11-24T12:00:00.000Z',
        criarIdTarefa: () => `tar-${++sequencia}`,
      },
    });

    // tar-1 (24/11) feita, tar-2 (25/11) pendente, tar-3 (26/11) pendente
    const estado = estadoReducer(criado, {
      type: 'CONCLUIR_TAREFA',
      payload: { tarefaId: 'tar-1', concluidaEm: '2026-11-24T15:00:00.000Z' },
    });

    const { nodes } = construirElementosMapa({
      estado,
      hoje: '2026-11-26',
      posicoesArrasto: {},
      objetivoSelecionadoId: null,
      tarefaSelecionadaId: null,
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    const nosTarefa = nodes.filter((no) => no.type === 'tarefa');
    expect(nosTarefa.map((no) => [no.data.tarefa.id, no.data.atrasada])).toEqual(
      [
        ['tar-1', false],
        ['tar-2', true],
        ['tar-3', false],
      ],
    );
  });
});
