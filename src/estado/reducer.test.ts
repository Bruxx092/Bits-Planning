import { describe, expect, it } from 'vitest';
import { criarEstadoInicial } from '../dados/armazenamento';
import {
  criarMapaPadrao,
  ID_MAPA_PADRAO,
  obterConteudoMapaAtivo,
  obterMapaPorId,
} from '../dominio/mapas';
import type { ConteudoMapa, EstadoApp } from '../dominio/tipos';
import { estadoReducer } from './reducer';

const ativo = obterConteudoMapaAtivo;

function criarEstadoComConteudo(conteudo: Partial<ConteudoMapa>): EstadoApp {
  const base = criarEstadoInicial();
  return {
    ...base,
    mapas: [
      criarMapaPadrao({
        ...base.mapas[0],
        ...conteudo,
      }),
    ],
    mapaAtivoId: ID_MAPA_PADRAO,
  };
}

function criarEstadoComTarefaConcluida(
  statusObjetivo: 'ativo' | 'pausado' | 'concluido' = 'concluido',
): EstadoApp {
  return criarEstadoComConteudo({
    objetivos: [
      {
        id: 'obj-1',
        titulo: 'Aprender TypeScript',
        paiId: null,
        bloqueadoPorIds: [],
        prioridade: 'media',
        cor: null,
        tagIds: [],
        recompensa: null,
        link: null,
        iconeDataUrl: null,
        nomeUnidade: 'Tarefa',
        primeiraUnidade: 1,
        ultimaUnidade: 1,
        tarefasPorUnidade: 1,
        prazo: '2026-12-05',
        diasAtivos: [0, 1, 2, 3, 4, 5, 6],
        status: statusObjetivo,
        criadoEm: '2026-11-28T10:00:00.000Z',
      },
    ],
    tarefas: [
      {
        id: 'tar-1',
        objetivoId: 'obj-1',
        bloqueadaPorIds: [],
        unidade: 1,
        parte: 1,
        titulo: 'Tarefa 1',
        dataPlanejada: '2026-11-28',
        prioridade: 'media',
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'feita',
        concluidaEm: '2026-11-28T14:00:00.000Z',
      },
    ],
    mapa: {
      posicoes: {
        'obj:obj-1': { x: 0, y: 0 },
        'tar:tar-1': { x: 320, y: 0 },
      },
    },
  });
}

describe('estadoReducer — REABRIR_TAREFA', () => {
  it('reabre tarefa concluída, limpa concluidaEm e retorna objetivo concluído para ativo', () => {
    const inicial = criarEstadoComTarefaConcluida('concluido');

    const proximo = estadoReducer(inicial, {
      type: 'REABRIR_TAREFA',
      payload: { tarefaId: 'tar-1' },
    });

    expect(ativo(proximo).tarefas[0]).toMatchObject({
      id: 'tar-1',
      status: 'pendente',
      concluidaEm: null,
    });
    expect(ativo(proximo).objetivos[0].status).toBe('ativo');
  });

  it('mantém objetivo pausado ao reabrir uma tarefa concluída dele', () => {
    const inicial = criarEstadoComTarefaConcluida('pausado');

    const proximo = estadoReducer(inicial, {
      type: 'REABRIR_TAREFA',
      payload: { tarefaId: 'tar-1' },
    });

    expect(ativo(proximo).tarefas[0].status).toBe('pendente');
    expect(ativo(proximo).objetivos[0].status).toBe('pausado');
  });
});

describe('estadoReducer — CRIAR_OBJETIVO (T04)', () => {
  it('cria objetivo no modo por quantidade mantendo o comportamento do T02 sem campo totalTarefas', () => {
    let seq = 0;
    const proximo = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-qtd',
        titulo: 'Estudar TypeScript',
        plano: { modo: 'quantidade', quantidadeTarefas: 3 },
        prazo: '2026-11-30',
        hoje: '2026-11-28',
        criadoEm: '2026-11-28T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });

    expect(ativo(proximo).objetivos[0]).toEqual({
      id: 'obj-qtd',
      titulo: 'Estudar TypeScript',
      paiId: null,
      bloqueadoPorIds: [],
      prioridade: 'media',
      cor: null,
      tagIds: [],
      recompensa: null,
      link: null,
      iconeDataUrl: null,
      nomeUnidade: 'Tarefa',
      primeiraUnidade: 1,
      ultimaUnidade: 3,
      tarefasPorUnidade: 1,
      prazo: '2026-11-30',
      diasAtivos: [0, 1, 2, 3, 4, 5, 6],
      status: 'ativo',
      criadoEm: '2026-11-28T10:00:00.000Z',
    });
    expect('totalTarefas' in ativo(proximo).objetivos[0]).toBe(false);
    expect(ativo(proximo).tarefas.map((t) => t.titulo)).toEqual([
      'Tarefa 1',
      'Tarefa 2',
      'Tarefa 3',
    ]);
  });

  it('cria objetivo no modo por intervalo de unidades com 2 tarefas por unidade', () => {
    let seq = 0;
    const proximo = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-cap',
        titulo: 'Fundamentos de Arquitetura',
        plano: {
          modo: 'unidades',
          nomeUnidade: 'Capítulo',
          primeiraUnidade: 4,
          ultimaUnidade: 27,
          tarefasPorUnidade: 2,
        },
        prazo: '2026-12-09',
        hoje: '2026-11-28',
        criadoEm: '2026-11-28T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });

    expect(ativo(proximo).objetivos[0]).toMatchObject({
      nomeUnidade: 'Capítulo',
      primeiraUnidade: 4,
      ultimaUnidade: 27,
      tarefasPorUnidade: 2,
    });
    expect(ativo(proximo).tarefas).toHaveLength(48);
    expect(ativo(proximo).tarefas[0].titulo).toBe('Capítulo 4 (parte 1/2)');
    expect(ativo(proximo).tarefas[1].titulo).toBe('Capítulo 4 (parte 2/2)');
    expect(ativo(proximo).tarefas[47].titulo).toBe('Capítulo 27 (parte 2/2)');
  });

  it('cria objetivo no modo livre sem tarefas iniciais e posiciona o nó no Mapa', () => {
    const proximo = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-livre',
        titulo: 'Carreira 2027',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-11-28',
        criadoEm: '2026-11-28T10:00:00.000Z',
      },
    });

    expect(ativo(proximo).objetivos[0]).toMatchObject({
      id: 'obj-livre',
      titulo: 'Carreira 2027',
      nomeUnidade: null,
      primeiraUnidade: null,
      ultimaUnidade: null,
      tarefasPorUnidade: 1,
      status: 'ativo',
    });
    expect(ativo(proximo).tarefas).toEqual([]);
    expect(ativo(proximo).mapa.posicoes['obj:obj-livre']).toEqual({ x: 0, y: 0 });
  });
});

describe('estadoReducer — diasAtivos em CRIAR_OBJETIVO (T03)', () => {
  it('persiste diasAtivos normalizados e gera tarefas apenas nos dias escolhidos', () => {
    let seq = 0;
    const proximo = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-ter-qui',
        titulo: 'Inglês Técnico',
        plano: { modo: 'quantidade', quantidadeTarefas: 10 },
        prazo: '2026-12-06',
        diasAtivos: [4, 2, 2],
        hoje: '2026-11-23',
        criadoEm: '2026-11-23T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });

    expect(ativo(proximo).objetivos[0].diasAtivos).toEqual([2, 4]);
    expect(ativo(proximo).tarefas.map((t) => t.dataPlanejada)).toEqual([
      '2026-11-24',
      '2026-11-24',
      '2026-11-24',
      '2026-11-26',
      '2026-11-26',
      '2026-11-26',
      '2026-12-01',
      '2026-12-01',
      '2026-12-03',
      '2026-12-03',
    ]);
  });
});

describe('estadoReducer — gerenciar objetivos (T08)', () => {
  it('edita título, prazo e diasAtivos normalizados sem alterar dataPlanejada das tarefas existentes', () => {
    let seq = 0;
    const inicial = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Estudar React',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-11-30',
        diasAtivos: [1, 2, 3, 4, 5],
        hoje: '2026-11-28',
        criadoEm: '2026-11-28T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });
    const datasOriginais = ativo(inicial).tarefas.map((t) => t.dataPlanejada);

    const editado = estadoReducer(inicial, {
      type: 'EDITAR_OBJETIVO',
      payload: {
        objetivoId: 'obj-1',
        titulo: '  Arquitetura React  ',
        prazo: '2026-12-10',
        diasAtivos: [5, 1, 3, 1],
      },
    });

    expect(ativo(editado).objetivos[0]).toMatchObject({
      id: 'obj-1',
      titulo: 'Arquitetura React',
      prazo: '2026-12-10',
      diasAtivos: [1, 3, 5],
    });
    expect(ativo(editado).tarefas.map((t) => t.dataPlanejada)).toEqual(datasOriginais);
  });

  it('pausa, retoma e conclui um objetivo concluindo suas tarefas pendentes e preservando concluidaEm das já feitas', () => {
    let seq = 0;
    const inicial = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Estudar React',
        plano: { modo: 'quantidade', quantidadeTarefas: 4 },
        prazo: '2026-11-30',
        hoje: '2026-11-28',
        criadoEm: '2026-11-28T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });

    const comUmaFeita = estadoReducer(inicial, {
      type: 'CONCLUIR_TAREFA',
      payload: {
        tarefaId: 'tar-1',
        concluidaEm: '2026-11-28T11:00:00.000Z',
        hoje: '2026-11-28',
      },
    });

    const pausado = estadoReducer(comUmaFeita, {
      type: 'PAUSAR_OBJETIVO',
      payload: { objetivoId: 'obj-1' },
    });
    expect(ativo(pausado).objetivos[0].status).toBe('pausado');

    const retomado = estadoReducer(pausado, {
      type: 'RETOMAR_OBJETIVO',
      payload: { objetivoId: 'obj-1' },
    });
    expect(ativo(retomado).objetivos[0].status).toBe('ativo');

    const concluidaEmCascata = '2026-11-29T15:30:00.000Z';
    const concluido = estadoReducer(retomado, {
      type: 'CONCLUIR_OBJETIVO',
      payload: {
        objetivoId: 'obj-1',
        concluidaEm: concluidaEmCascata,
        hoje: '2026-11-29',
        criarIdConquista: () => 'conq-obj-1',
      },
    });

    expect(ativo(concluido).objetivos[0].status).toBe('concluido');
    expect(ativo(concluido).tarefas.map((t) => t.status)).toEqual([
      'feita',
      'feita',
      'feita',
      'feita',
    ]);
    expect(ativo(concluido).tarefas[0].concluidaEm).toBe('2026-11-28T11:00:00.000Z');
    expect(ativo(concluido).tarefas.slice(1).map((t) => t.concluidaEm)).toEqual([
      concluidaEmCascata,
      concluidaEmCascata,
      concluidaEmCascata,
    ]);
    expect(
      ativo(concluido).conquistas.some(
        (c) => c.objetivoId === 'obj-1' && c.tipo === 'objetivo' && c.marco === 100,
      ),
    ).toBe(true);

    // Chamar novamente quando já está concluído não altera o estado
    expect(
      estadoReducer(concluido, {
        type: 'CONCLUIR_OBJETIVO',
        payload: {
          objetivoId: 'obj-1',
          concluidaEm: '2026-11-30T10:00:00.000Z',
          hoje: '2026-11-30',
        },
      }),
    ).toBe(concluido);

    // Retomar volta o objetivo para ativo mantendo tarefas concluídas
    const retomadoAposConcluir = estadoReducer(concluido, {
      type: 'RETOMAR_OBJETIVO',
      payload: { objetivoId: 'obj-1' },
    });
    expect(ativo(retomadoAposConcluir).objetivos[0].status).toBe('ativo');
    expect(ativo(retomadoAposConcluir).tarefas.every((t) => t.status === 'feita')).toBe(
      true,
    );
  });

  it('CONCLUIR_OBJETIVO em Meta conclui subárvore ativa e suas tarefas pendentes preservando filhos pausados e seus descendentes', () => {
    let seq = 0;
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'meta-1',
        titulo: 'Carreira',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'filho-ativo',
        titulo: 'Livro',
        paiId: 'meta-1',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-12-10',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:01:00.000Z',
        criarIdTarefa: () => `ativo-${++seq}`,
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'neto-ativo',
        titulo: 'Exercícios',
        paiId: 'filho-ativo',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-10',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:02:00.000Z',
        criarIdTarefa: () => `neto-${++seq}`,
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'filho-pausado',
        titulo: 'Curso pausado',
        paiId: 'meta-1',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-12-15',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:03:00.000Z',
        criarIdTarefa: () => `pausado-${++seq}`,
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'neto-de-pausado',
        titulo: 'Módulo do curso pausado',
        paiId: 'filho-pausado',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-15',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:04:00.000Z',
        criarIdTarefa: () => `neto-pausado-${++seq}`,
      },
    });

    // Conclui uma tarefa do filho ativo antes para validar preservação de concluidaEm
    estado = estadoReducer(estado, {
      type: 'CONCLUIR_TAREFA',
      payload: {
        tarefaId: 'ativo-1',
        concluidaEm: '2026-12-01T12:00:00.000Z',
        hoje: '2026-12-01',
      },
    });
    estado = estadoReducer(estado, {
      type: 'PAUSAR_OBJETIVO',
      payload: { objetivoId: 'filho-pausado' },
    });

    const concluidaEm = '2026-12-02T18:00:00.000Z';
    let conqSeq = 0;
    const final = estadoReducer(estado, {
      type: 'CONCLUIR_OBJETIVO',
      payload: {
        objetivoId: 'meta-1',
        concluidaEm,
        hoje: '2026-12-02',
        criarIdConquista: () => `conq-${++conqSeq}`,
      },
    });

    const statusPorId = Object.fromEntries(
      ativo(final).objetivos.map((o) => [o.id, o.status]),
    );
    expect(statusPorId).toEqual({
      'meta-1': 'concluido',
      'filho-ativo': 'concluido',
      'neto-ativo': 'concluido',
      'filho-pausado': 'pausado',
      'neto-de-pausado': 'ativo',
    });

    const tarefasPorId = new Map(ativo(final).tarefas.map((t) => [t.id, t]));
    expect(tarefasPorId.get('ativo-1')?.status).toBe('feita');
    expect(tarefasPorId.get('ativo-1')?.concluidaEm).toBe(
      '2026-12-01T12:00:00.000Z',
    );
    expect(tarefasPorId.get('ativo-2')?.status).toBe('feita');
    expect(tarefasPorId.get('ativo-2')?.concluidaEm).toBe(concluidaEm);
    expect(tarefasPorId.get('neto-3')?.status).toBe('feita');
    expect(tarefasPorId.get('neto-3')?.concluidaEm).toBe(concluidaEm);

    // Tarefas do filho pausado e do neto sob o pausado seguem pendentes
    expect(tarefasPorId.get('pausado-4')?.status).toBe('pendente');
    expect(tarefasPorId.get('pausado-4')?.concluidaEm).toBeNull();
    expect(tarefasPorId.get('pausado-5')?.status).toBe('pendente');
    expect(tarefasPorId.get('pausado-5')?.concluidaEm).toBeNull();
    expect(tarefasPorId.get('neto-pausado-6')?.status).toBe('pendente');
    expect(tarefasPorId.get('neto-pausado-6')?.concluidaEm).toBeNull();
  });

  it('CONCLUIR_OBJETIVO em filho que fecha a Meta pai (100%) conclui a Meta pai e registra conquistas sem duplicar', () => {
    let seq = 0;
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'meta-1',
        titulo: 'Carreira',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'filho-1',
        titulo: 'Objetivo A',
        paiId: 'meta-1',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-10',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:01:00.000Z',
        criarIdTarefa: () => `t-${++seq}`,
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'filho-2',
        titulo: 'Objetivo B',
        paiId: 'meta-1',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-12-12',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:02:00.000Z',
        criarIdTarefa: () => `t-${++seq}`,
      },
    });

    let conqSeq = 0;
    const criarIdConquista = () => `conq-${++conqSeq}`;

    // Fecha filho-1 primeiro (meta vai a 33%, ainda ativa)
    estado = estadoReducer(estado, {
      type: 'CONCLUIR_OBJETIVO',
      payload: {
        objetivoId: 'filho-1',
        concluidaEm: '2026-12-02T10:00:00.000Z',
        hoje: '2026-12-02',
        criarIdConquista,
      },
    });
    expect(
      ativo(estado).objetivos.find((o) => o.id === 'filho-1')?.status,
    ).toBe('concluido');
    expect(
      ativo(estado).objetivos.find((o) => o.id === 'meta-1')?.status,
    ).toBe('ativo');

    // Fecha filho-2 -> completa 100% da meta-1
    estado = estadoReducer(estado, {
      type: 'CONCLUIR_OBJETIVO',
      payload: {
        objetivoId: 'filho-2',
        concluidaEm: '2026-12-03T10:00:00.000Z',
        hoje: '2026-12-03',
        criarIdConquista,
      },
    });
    expect(
      ativo(estado).objetivos.find((o) => o.id === 'filho-2')?.status,
    ).toBe('concluido');
    expect(
      ativo(estado).objetivos.find((o) => o.id === 'meta-1')?.status,
    ).toBe('concluido');

    const conquistas100 = ativo(estado).conquistas.filter((c) => c.marco === 100);
    expect(conquistas100.map((c) => c.objetivoId)).toEqual([
      'filho-1',
      'filho-2',
      'meta-1',
    ]);

    // Retomar e concluir novamente NÃO duplica conquistas
    const totalConquistasAntes = ativo(estado).conquistas.length;
    const retomado = estadoReducer(estado, {
      type: 'RETOMAR_OBJETIVO',
      payload: { objetivoId: 'meta-1' },
    });
    const reconcluido = estadoReducer(retomado, {
      type: 'CONCLUIR_OBJETIVO',
      payload: {
        objetivoId: 'meta-1',
        concluidaEm: '2026-12-04T10:00:00.000Z',
        hoje: '2026-12-04',
        criarIdConquista,
      },
    });
    expect(ativo(reconcluido).conquistas).toHaveLength(totalConquistasAntes);
  });

  it('marca o objetivo como concluído automaticamente quando todas as tarefas (>= 1) são concluídas', () => {
    let seq = 0;
    const inicial = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Livro de Arquitetura',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-11-30',
        hoje: '2026-11-28',
        criadoEm: '2026-11-28T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });

    const aposPrimeira = estadoReducer(inicial, {
      type: 'CONCLUIR_TAREFA',
      payload: { tarefaId: 'tar-1', concluidaEm: '2026-11-28T12:00:00.000Z' },
    });
    expect(ativo(aposPrimeira).objetivos[0].status).toBe('ativo');

    const aposSegunda = estadoReducer(aposPrimeira, {
      type: 'CONCLUIR_TAREFA',
      payload: { tarefaId: 'tar-2', concluidaEm: '2026-11-28T13:00:00.000Z' },
    });
    expect(ativo(aposSegunda).objetivos[0].status).toBe('concluido');
  });

  it('exclui objetivo removendo suas tarefas vinculadas e suas chaves obj:/tar: de mapa.posicoes sem afetar outros objetivos', () => {
    let seq = 0;
    const comPrimeiro = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Objetivo 1',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-11-30',
        hoje: '2026-11-28',
        criadoEm: '2026-11-28T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });
    const comDois = estadoReducer(comPrimeiro, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-2',
        titulo: 'Objetivo 2',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-11-30',
        hoje: '2026-11-28',
        criadoEm: '2026-11-28T10:05:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });

    const aposExclusao = estadoReducer(comDois, {
      type: 'EXCLUIR_OBJETIVO',
      payload: { objetivoId: 'obj-1' },
    });

    expect(ativo(aposExclusao).objetivos.map((o) => o.id)).toEqual(['obj-2']);
    expect(ativo(aposExclusao).tarefas.map((t) => t.id)).toEqual(['tar-3']);
    expect(Object.keys(ativo(aposExclusao).mapa.posicoes).sort()).toEqual([
      'obj:obj-2',
      'tar:tar-3',
    ]);
  });
});

describe('estadoReducer — DISTRIBUIR_OBJETIVO e REPLANEJAR_ATRASADAS (T06)', () => {
  it('DISTRIBUIR_OBJETIVO redistribui pendentes (incluindo sem data) mantendo feitas intactas e atualizando posições das tarefas do objetivo', () => {
    const inicial: EstadoApp = criarEstadoComConteudo({
      objetivos: [
        {
          id: 'obj-1',
          titulo: 'Arquitetura',
          paiId: null,
          bloqueadoPorIds: [],
          prioridade: 'media',
          cor: null,
          tagIds: [],
          recompensa: null,
          link: null,
          iconeDataUrl: null,
          nomeUnidade: 'Tarefa',
          primeiraUnidade: 1,
          ultimaUnidade: 4,
          tarefasPorUnidade: 1,
          prazo: '2026-12-01', // 30/11 e 01/12
          diasAtivos: [0, 1, 2, 3, 4, 5, 6],
          status: 'ativo',
          criadoEm: '2026-11-24T10:00:00.000Z',
        },
      ],
      tarefas: [
        {
          id: 'tar-1',
          objetivoId: 'obj-1',
          bloqueadaPorIds: [],
          unidade: 1,
          parte: 1,
          titulo: 'Tarefa 1',
          dataPlanejada: '2026-11-28',
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'feita',
          concluidaEm: '2026-11-28T10:00:00.000Z',
        },
        {
          id: 'tar-2',
          objetivoId: 'obj-1',
          bloqueadaPorIds: [],
          unidade: 2,
          parte: 1,
          titulo: 'Tarefa 2',
          dataPlanejada: '2026-11-29',
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
        {
          id: 'tar-3',
          objetivoId: 'obj-1',
          bloqueadaPorIds: [],
          unidade: 3,
          parte: 1,
          titulo: 'Tarefa 3',
          dataPlanejada: null,
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
      ],
      mapa: {
        posicoes: {
          'obj:obj-1': { x: 100, y: 50 },
          'tar:tar-1': { x: 420, y: 50 },
          'tar:tar-2': { x: 640, y: 50 },
          'tar:tar-3': { x: 860, y: 50 },
        },
      },
    });

    const proximo = estadoReducer(inicial, {
      type: 'DISTRIBUIR_OBJETIVO',
      payload: { objetivoId: 'obj-1', hoje: '2026-11-30' },
    });

    expect(ativo(proximo).tarefas.map((t) => [t.id, t.dataPlanejada, t.status])).toEqual(
      [
        ['tar-1', '2026-11-28', 'feita'],
        ['tar-2', '2026-11-30', 'pendente'],
        ['tar-3', '2026-12-01', 'pendente'],
      ],
    );
    // Posição manual do objetivo preservada
    expect(ativo(proximo).mapa.posicoes['obj:obj-1']).toEqual({ x: 100, y: 50 });
  });

  it('DISTRIBUIR_OBJETIVO preserva estado inalterado quando o prazo do objetivo já passou', () => {
    const inicial = criarEstadoComTarefaConcluida('ativo');
    const conteudoInicial = ativo(inicial);
    const comVencida: EstadoApp = criarEstadoComConteudo({
      ...conteudoInicial,
      objetivos: [{ ...conteudoInicial.objetivos[0], prazo: '2026-11-25' }],
      tarefas: [
        {
          ...conteudoInicial.tarefas[0],
          status: 'pendente',
          concluidaEm: null,
          dataPlanejada: '2026-11-24',
        },
      ],
    });

    const proximo = estadoReducer(comVencida, {
      type: 'DISTRIBUIR_OBJETIVO',
      payload: { objetivoId: 'obj-1', hoje: '2026-11-30' },
    });

    expect(proximo).toBe(comVencida);
  });

  it('REPLANEJAR_ATRASADAS replaneja objetivos válidos sem alterar objetivos vencidos', () => {
    const inicial: EstadoApp = criarEstadoComConteudo({
      objetivos: [
        {
          id: 'obj-valido',
          titulo: 'Válido',
          paiId: null,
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
          prazo: '2026-12-01',
          diasAtivos: [0, 1, 2, 3, 4, 5, 6],
          status: 'ativo',
          criadoEm: '2026-11-24T10:00:00.000Z',
        },
        {
          id: 'obj-vencido',
          titulo: 'Vencido',
          paiId: null,
          bloqueadoPorIds: [],
          prioridade: 'media',
          cor: null,
          tagIds: [],
          recompensa: null,
          link: null,
          iconeDataUrl: null,
          nomeUnidade: 'Tarefa',
          primeiraUnidade: 1,
          ultimaUnidade: 1,
          tarefasPorUnidade: 1,
          prazo: '2026-11-28',
          diasAtivos: [0, 1, 2, 3, 4, 5, 6],
          status: 'ativo',
          criadoEm: '2026-11-24T10:00:00.000Z',
        },
      ],
      tarefas: [
        {
          id: 'tar-1',
          objetivoId: 'obj-valido',
          bloqueadaPorIds: [],
          unidade: 1,
          parte: 1,
          titulo: 'Tarefa 1',
          dataPlanejada: '2026-11-27',
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
        {
          id: 'tar-2',
          objetivoId: 'obj-valido',
          bloqueadaPorIds: [],
          unidade: 2,
          parte: 1,
          titulo: 'Tarefa 2',
          dataPlanejada: '2026-11-28',
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
        {
          id: 'tar-vencida',
          objetivoId: 'obj-vencido',
          bloqueadaPorIds: [],
          unidade: 1,
          parte: 1,
          titulo: 'Tarefa Vencida',
          dataPlanejada: '2026-11-27',
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
      ],
    });

    const proximo = estadoReducer(inicial, {
      type: 'REPLANEJAR_ATRASADAS',
      payload: { hoje: '2026-11-30' },
    });

    expect(ativo(proximo).tarefas.map((t) => [t.id, t.dataPlanejada])).toEqual([
      ['tar-1', '2026-11-30'],
      ['tar-2', '2026-12-01'],
      ['tar-vencida', '2026-11-27'],
    ]);
  });
});

describe('estadoReducer — tarefas livres e conexões (T26)', () => {
  it('CRIAR_TAREFA_LIVRE cria tarefa solta na posição clicada ou na faixa de soltas sem mover nós existentes', () => {
    const comObjetivo = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Objetivo 1',
        plano: { modo: 'livre' },
        prazo: '2026-12-10',
        hoje: '2026-11-30',
        criadoEm: '2026-11-30T10:00:00.000Z',
      },
    });

    const comPosicao = estadoReducer(comObjetivo, {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: {
        idTarefa: 'tar-livre-1',
        titulo: '  Pesquisar referências  ',
        posicao: { x: 412.6, y: 184.2 },
      },
    });

    expect(ativo(comPosicao).tarefas).toEqual([
      {
        id: 'tar-livre-1',
        objetivoId: null,
        bloqueadaPorIds: [],
        unidade: null,
        parte: null,
        titulo: 'Pesquisar referências',
        dataPlanejada: null,
        prioridade: 'media',
        tagIds: [],
        link: null,
        iconeDataUrl: null,
        status: 'pendente',
        concluidaEm: null,
      },
    ]);
    expect(ativo(comPosicao).mapa.posicoes['tar:tar-livre-1']).toEqual({
      x: 413,
      y: 184,
    });
    expect(ativo(comPosicao).mapa.posicoes['obj:obj-1']).toEqual({ x: 0, y: 0 });

    const semPosicao = estadoReducer(comPosicao, {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: {
        idTarefa: 'tar-livre-2',
        titulo: '',
      },
    });

    expect(ativo(semPosicao).tarefas[1]?.titulo).toBe('Nova tarefa');
    expect(ativo(semPosicao).mapa.posicoes['tar:tar-livre-2']).toEqual({
      x: 320,
      y: 448,
    });
    expect(ativo(semPosicao).mapa.posicoes['tar:tar-livre-1']).toEqual({
      x: 413,
      y: 184,
    });
  });

  it('EDITAR_TITULO_TAREFA atualiza título com trim e ignora título vazio', () => {
    const comTarefa = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: { idTarefa: 'tar-1', titulo: 'Nova tarefa' },
    });

    const editada = estadoReducer(comTarefa, {
      type: 'EDITAR_TITULO_TAREFA',
      payload: { tarefaId: 'tar-1', titulo: '  Revisar arquitetura  ' },
    });
    expect(ativo(editada).tarefas[0]?.titulo).toBe('Revisar arquitetura');

    const vazia = estadoReducer(editada, {
      type: 'EDITAR_TITULO_TAREFA',
      payload: { tarefaId: 'tar-1', titulo: '   ' },
    });
    expect(vazia).toBe(editada);
  });

  it('CONECTAR_TAREFA vincula tarefa solta ao objetivo, reabre objetivo concluído e permite Distribuir atribuir datas', () => {
    const inicial = criarEstadoComTarefaConcluida('concluido');
    const comSolta = estadoReducer(inicial, {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: { idTarefa: 'tar-solta', titulo: 'Praticar generics' },
    });

    const conectada = estadoReducer(comSolta, {
      type: 'CONECTAR_TAREFA',
      payload: { tarefaId: 'tar-solta', objetivoId: 'obj-1' },
    });

    expect(ativo(conectada).tarefas.find((t) => t.id === 'tar-solta')).toMatchObject({
      objetivoId: 'obj-1',
      dataPlanejada: null,
    });
    expect(ativo(conectada).objetivos[0]?.status).toBe('ativo');

    const distribuida = estadoReducer(conectada, {
      type: 'DISTRIBUIR_OBJETIVO',
      payload: { objetivoId: 'obj-1', hoje: '2026-11-30' },
    });

    expect(
      ativo(distribuida).tarefas.find((t) => t.id === 'tar-solta')?.dataPlanejada,
    ).toBe('2026-11-30');
    expect(ativo(distribuida).tarefas.find((t) => t.id === 'tar-1')).toMatchObject({
      status: 'feita',
      dataPlanejada: '2026-11-28',
    });
  });

  it('DESCONECTAR_TAREFA devolve tarefa pendente para solta e mantém tarefa feita intacta', () => {
    const inicial = criarEstadoComTarefaConcluida('ativo');
    const comPendente: EstadoApp = criarEstadoComConteudo({
      ...ativo(inicial),
      tarefas: [
        ...ativo(inicial).tarefas,
        {
          id: 'tar-2',
          objetivoId: 'obj-1',
          bloqueadaPorIds: [],
          unidade: null,
          parte: null,
          titulo: 'Tarefa 2',
          dataPlanejada: '2026-12-01',
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
      ],
    });

    const aposDesconectarPendente = estadoReducer(comPendente, {
      type: 'DESCONECTAR_TAREFA',
      payload: { tarefaId: 'tar-2' },
    });
    expect(
      ativo(aposDesconectarPendente).tarefas.find((t) => t.id === 'tar-2'),
    ).toMatchObject({
      objetivoId: null,
      dataPlanejada: null,
    });

    const aposTentarFeita = estadoReducer(aposDesconectarPendente, {
      type: 'DESCONECTAR_TAREFA',
      payload: { tarefaId: 'tar-1' },
    });
    expect(aposTentarFeita).toBe(aposDesconectarPendente);
    expect(ativo(aposTentarFeita).tarefas.find((t) => t.id === 'tar-1')).toMatchObject(
      {
        objetivoId: 'obj-1',
        status: 'feita',
      },
    );
  });
});

describe('estadoReducer — ações em lote no Mapa (#29)', () => {
  it('MOVER_NOS salva várias novas posições de uma só vez preservando nós não movidos', () => {
    const inicial = criarEstadoComTarefaConcluida('ativo');

    const proximo = estadoReducer(inicial, {
      type: 'MOVER_NOS',
      payload: {
        posicoes: {
          'obj:obj-1': { x: 120, y: 80 },
          'tar:tar-1': { x: 440, y: 110 },
        },
      },
    });

    expect(ativo(proximo).mapa.posicoes).toEqual({
      'obj:obj-1': { x: 120, y: 80 },
      'tar:tar-1': { x: 440, y: 110 },
    });
  });

  it('CONECTAR_TAREFAS vincula múltiplas tarefas, reabre objetivo concluído e recusa atomicamente se alguma concluída trocar de objetivo', () => {
    const base = criarEstadoComTarefaConcluida('concluido');
    const comExtras: EstadoApp = criarEstadoComConteudo({
      ...ativo(base),
      objetivos: [
        ...ativo(base).objetivos,
        {
          ...ativo(base).objetivos[0],
          id: 'obj-2',
          titulo: 'Objetivo 2',
          status: 'ativo',
        },
      ],
      tarefas: [
        ...ativo(base).tarefas,
        {
          id: 'tar-solta',
          objetivoId: null,
          bloqueadaPorIds: [],
          unidade: null,
          parte: null,
          titulo: 'Solta',
          dataPlanejada: null,
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
        {
          id: 'tar-de-obj2',
          objetivoId: 'obj-2',
          bloqueadaPorIds: [],
          unidade: 1,
          parte: 1,
          titulo: 'De Obj 2',
          dataPlanejada: '2026-12-01',
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
      ],
    });

    const conectadas = estadoReducer(comExtras, {
      type: 'CONECTAR_TAREFAS',
      payload: {
        tarefaIds: ['tar-solta', 'tar-de-obj2'],
        objetivoId: 'obj-1',
      },
    });

    expect(ativo(conectadas).tarefas.find((t) => t.id === 'tar-solta')).toMatchObject({
      objetivoId: 'obj-1',
      dataPlanejada: null,
    });
    expect(
      ativo(conectadas).tarefas.find((t) => t.id === 'tar-de-obj2'),
    ).toMatchObject({
      objetivoId: 'obj-1',
      dataPlanejada: null,
    });
    expect(
      ativo(conectadas).objetivos.find((o) => o.id === 'obj-1')?.status,
    ).toBe('ativo');

    // Recusa atômica ao tentar mover tar-1 (feita em obj-1) junto com tar-solta para obj-2
    const recusado = estadoReducer(comExtras, {
      type: 'CONECTAR_TAREFAS',
      payload: {
        tarefaIds: ['tar-solta', 'tar-1'],
        objetivoId: 'obj-2',
      },
    });
    expect(recusado).toBe(comExtras);
  });

  it('DESCONECTAR_TAREFAS desliga várias tarefas pendentes e recusa atomicamente se alguma estiver feita', () => {
    const base = criarEstadoComTarefaConcluida('ativo');
    const inicial: EstadoApp = criarEstadoComConteudo({
      ...ativo(base),
      tarefas: [
        ...ativo(base).tarefas,
        {
          id: 'tar-p1',
          objetivoId: 'obj-1',
          bloqueadaPorIds: [],
          unidade: null,
          parte: null,
          titulo: 'P1',
          dataPlanejada: '2026-12-01',
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
        {
          id: 'tar-p2',
          objetivoId: 'obj-1',
          bloqueadaPorIds: [],
          unidade: null,
          parte: null,
          titulo: 'P2',
          dataPlanejada: '2026-12-02',
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
      ],
    });

    const desligadas = estadoReducer(inicial, {
      type: 'DESCONECTAR_TAREFAS',
      payload: { tarefaIds: ['tar-p1', 'tar-p2'] },
    });
    expect(ativo(desligadas).tarefas.find((t) => t.id === 'tar-p1')).toMatchObject({
      objetivoId: null,
      dataPlanejada: null,
    });
    expect(ativo(desligadas).tarefas.find((t) => t.id === 'tar-p2')).toMatchObject({
      objetivoId: null,
      dataPlanejada: null,
    });

    const recusado = estadoReducer(inicial, {
      type: 'DESCONECTAR_TAREFAS',
      payload: { tarefaIds: ['tar-p1', 'tar-1'] },
    });
    expect(recusado).toBe(inicial);
  });

  it('CONCLUIR_TAREFAS conclui tarefas pendentes em lote e marca objetivos completos como concluídos', () => {
    let seq = 0;
    const comObj1 = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Objetivo 1',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-12-05',
        hoje: '2026-11-30',
        criadoEm: '2026-11-30T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });
    const comObj2 = estadoReducer(comObj1, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-2',
        titulo: 'Objetivo 2',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-12-05',
        hoje: '2026-11-30',
        criadoEm: '2026-11-30T10:05:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });
    const comSolta = estadoReducer(comObj2, {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: { idTarefa: 'tar-solta', titulo: 'Avulsa' },
    });

    const proximo = estadoReducer(comSolta, {
      type: 'CONCLUIR_TAREFAS',
      payload: {
        tarefaIds: ['tar-1', 'tar-2', 'tar-3', 'tar-solta'],
        concluidaEm: '2026-11-30T18:00:00.000Z',
      },
    });

    expect(
      ativo(proximo).tarefas.map((t) => [t.id, t.status, t.concluidaEm !== null]),
    ).toEqual([
      ['tar-1', 'feita', true],
      ['tar-2', 'feita', true],
      ['tar-3', 'feita', true],
      ['tar-4', 'pendente', false],
      ['tar-solta', 'feita', true],
    ]);
    expect(ativo(proximo).objetivos.find((o) => o.id === 'obj-1')?.status).toBe(
      'concluido',
    );
    expect(ativo(proximo).objetivos.find((o) => o.id === 'obj-2')?.status).toBe(
      'ativo',
    );
  });

  it('EXCLUIR_TAREFAS remove tarefas e suas posições no mapa e atualiza objetivo para concluído se restarem só feitas', () => {
    const base = criarEstadoComTarefaConcluida('ativo');
    const inicial: EstadoApp = criarEstadoComConteudo({
      ...ativo(base),
      tarefas: [
        ...ativo(base).tarefas,
        {
          id: 'tar-pendente',
          objetivoId: 'obj-1',
          bloqueadaPorIds: [],
          unidade: 2,
          parte: 1,
          titulo: 'Pendente',
          dataPlanejada: '2026-12-01',
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
        {
          id: 'tar-solta',
          objetivoId: null,
          bloqueadaPorIds: [],
          unidade: null,
          parte: null,
          titulo: 'Solta',
          dataPlanejada: null,
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
      ],
      mapa: {
        posicoes: {
          ...ativo(base).mapa.posicoes,
          'tar:tar-pendente': { x: 540, y: 0 },
          'tar:tar-solta': { x: 320, y: 150 },
        },
      },
    });

    const proximo = estadoReducer(inicial, {
      type: 'EXCLUIR_TAREFAS',
      payload: { tarefaIds: ['tar-pendente', 'tar-solta'] },
    });

    expect(ativo(proximo).tarefas.map((t) => t.id)).toEqual(['tar-1']);
    expect(Object.keys(ativo(proximo).mapa.posicoes).sort()).toEqual([
      'obj:obj-1',
      'tar:tar-1',
    ]);
    expect(ativo(proximo).objetivos[0]?.status).toBe('concluido');
  });
});

describe('estadoReducer — prioridade unificada e capacidade diária (#10, #46)', () => {
  it('CRIAR_OBJETIVO usa prioridade padrão media quando omitida e salva o valor informado', () => {
    const comPadrao = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-padrao',
        titulo: 'Sem prioridade explícita',
        plano: { modo: 'livre' },
        prazo: '2026-12-10',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });
    expect(ativo(comPadrao).objetivos[0]?.prioridade).toBe('media');

    const comAlta = estadoReducer(comPadrao, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-alta',
        titulo: 'Muito importante',
        prioridade: 'alta',
        plano: { modo: 'livre' },
        prazo: '2026-12-10',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:05:00.000Z',
      },
    });
    expect(ativo(comAlta).objetivos[1]?.prioridade).toBe('alta');
  });

  it('EDITAR_OBJETIVO atualiza a prioridade do objetivo sem alterar tarefas', () => {
    const inicial = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Objetivo 1',
        prioridade: 'baixa',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-12-10',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });

    const editado = estadoReducer(inicial, {
      type: 'EDITAR_OBJETIVO',
      payload: {
        objetivoId: 'obj-1',
        titulo: 'Objetivo 1',
        prioridade: 'alta',
        prazo: '2026-12-10',
        diasAtivos: [0, 1, 2, 3, 4, 5, 6],
      },
    });

    expect(ativo(editado).objetivos[0]?.prioridade).toBe('alta');
    expect(ativo(editado).tarefas).toEqual(ativo(inicial).tarefas);
  });

  it('cria tarefas com prioridade padrão media e atualiza individualmente ou em lote via DEFINIR_PRIORIDADE_TAREFA(S) (#46)', () => {
    let seq = 0;
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Objetivo 1',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-12-10',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: { idTarefa: 'tar-livre', titulo: 'Ideia' },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_TAREFA_NO_OBJETIVO',
      payload: { idTarefa: 'tar-extra', objetivoId: 'obj-1', titulo: 'Extra' },
    });

    expect(ativo(estado).tarefas.every((t) => t.prioridade === 'media')).toBe(true);

    const aposIndividual = estadoReducer(estado, {
      type: 'DEFINIR_PRIORIDADE_TAREFA',
      payload: { tarefaId: 'tar-1', prioridade: 'alta' },
    });
    expect(
      ativo(aposIndividual).tarefas.find((t) => t.id === 'tar-1')?.prioridade,
    ).toBe('alta');
    expect(
      ativo(aposIndividual).tarefas.find((t) => t.id === 'tar-2')?.prioridade,
    ).toBe('media');

    // Repetir mesmo valor retorna mesma referência
    expect(
      estadoReducer(aposIndividual, {
        type: 'DEFINIR_PRIORIDADE_TAREFA',
        payload: { tarefaId: 'tar-1', prioridade: 'alta' },
      }),
    ).toBe(aposIndividual);

    const aposLote = estadoReducer(aposIndividual, {
      type: 'DEFINIR_PRIORIDADE_TAREFAS',
      payload: { tarefaIds: ['tar-2', 'tar-livre'], prioridade: 'baixa' },
    });
    expect(ativo(aposLote).tarefas.find((t) => t.id === 'tar-2')?.prioridade).toBe(
      'baixa',
    );
    expect(ativo(aposLote).tarefas.find((t) => t.id === 'tar-livre')?.prioridade).toBe(
      'baixa',
    );
    expect(ativo(aposLote).tarefas.find((t) => t.id === 'tar-1')?.prioridade).toBe(
      'alta',
    );
  });

  it('ATUALIZAR_LIMITE_DIARIO_TAREFAS atualiza para inteiro >= 1 e ignora valores inválidos', () => {
    const inicial = criarEstadoInicial(6);

    const atualizado = estadoReducer(inicial, {
      type: 'ATUALIZAR_LIMITE_DIARIO_TAREFAS',
      payload: { limiteDiarioTarefas: 4 },
    });
    expect(atualizado.configuracoes.limiteDiarioTarefas).toBe(4);

    expect(
      estadoReducer(atualizado, {
        type: 'ATUALIZAR_LIMITE_DIARIO_TAREFAS',
        payload: { limiteDiarioTarefas: 0 },
      }),
    ).toBe(atualizado);

    expect(
      estadoReducer(atualizado, {
        type: 'ATUALIZAR_LIMITE_DIARIO_TAREFAS',
        payload: { limiteDiarioTarefas: -3 },
      }),
    ).toBe(atualizado);

    expect(
      estadoReducer(atualizado, {
        type: 'ATUALIZAR_LIMITE_DIARIO_TAREFAS',
        payload: { limiteDiarioTarefas: 2.5 },
      }),
    ).toBe(atualizado);
  });
});

describe('estadoReducer — hierarquia de metas (#11)', () => {
  it('CRIAR_OBJETIVO define paiId null por padrao, aceita meta pai valida e posiciona hierarquia', () => {
    const comMeta = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'carreira',
        titulo: 'Carreira',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });
    expect(ativo(comMeta).objetivos[0]?.paiId).toBeNull();

    const comFilho = estadoReducer(comMeta, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-a',
        titulo: 'Objetivo A',
        paiId: 'carreira',
        plano: { modo: 'livre' },
        prazo: '2026-12-15',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:05:00.000Z',
      },
    });
    expect(ativo(comFilho).objetivos[1]?.paiId).toBe('carreira');

    const comPaiInexistente = estadoReducer(comFilho, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-b',
        titulo: 'Objetivo B',
        paiId: 'nao-existe',
        plano: { modo: 'livre' },
        prazo: '2026-12-15',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:10:00.000Z',
      },
    });
    expect(ativo(comPaiInexistente).objetivos[2]?.paiId).toBeNull();
  });

  it('DEFINIR_PAI_OBJETIVO e EDITAR_OBJETIVO atualizam paiId valido e bloqueiam ciclos e auto-referencia', () => {
    const comMeta = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'carreira',
        titulo: 'Carreira',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });
    const comA = estadoReducer(comMeta, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'A',
        titulo: 'Objetivo A',
        plano: { modo: 'livre' },
        prazo: '2026-12-15',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:05:00.000Z',
      },
    });

    const ligado = estadoReducer(comA, {
      type: 'DEFINIR_PAI_OBJETIVO',
      payload: { objetivoId: 'A', paiId: 'carreira' },
    });
    expect(ativo(ligado).objetivos.find((o) => o.id === 'A')?.paiId).toBe('carreira');

    // Recusa ciclo: Carreira sob A
    expect(
      estadoReducer(ligado, {
        type: 'DEFINIR_PAI_OBJETIVO',
        payload: { objetivoId: 'carreira', paiId: 'A' },
      }),
    ).toBe(ligado);

    // Recusa auto-referencia: A sob A
    expect(
      estadoReducer(ligado, {
        type: 'DEFINIR_PAI_OBJETIVO',
        payload: { objetivoId: 'A', paiId: 'A' },
      }),
    ).toBe(ligado);

    // Recusa ciclo via EDITAR_OBJETIVO
    expect(
      estadoReducer(ligado, {
        type: 'EDITAR_OBJETIVO',
        payload: {
          objetivoId: 'carreira',
          titulo: 'Carreira',
          paiId: 'A',
          prazo: '2026-12-20',
          diasAtivos: [0, 1, 2, 3, 4, 5, 6],
        },
      }),
    ).toBe(ligado);

    // Permite desvincular (paiId: null)
    const desligado = estadoReducer(ligado, {
      type: 'DEFINIR_PAI_OBJETIVO',
      payload: { objetivoId: 'A', paiId: null },
    });
    expect(ativo(desligado).objetivos.find((o) => o.id === 'A')?.paiId).toBeNull();
  });

  it('EXCLUIR_OBJETIVO solta os objetivos filhos (paiId volta para null)', () => {
    const comMeta = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'carreira',
        titulo: 'Carreira',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });
    const comA = estadoReducer(comMeta, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'A',
        titulo: 'Objetivo A',
        paiId: 'carreira',
        plano: { modo: 'livre' },
        prazo: '2026-12-15',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:05:00.000Z',
      },
    });

    const aposExcluir = estadoReducer(comA, {
      type: 'EXCLUIR_OBJETIVO',
      payload: { objetivoId: 'carreira' },
    });

    expect(ativo(aposExcluir).objetivos.map((o) => o.id)).toEqual(['A']);
    expect(ativo(aposExcluir).objetivos[0]?.paiId).toBeNull();
  });
});

describe('estadoReducer — Recompensas, conquistas e animações (T31)', () => {
  it('salva e edita recompensa opcional do objetivo e atualiza preferência de animações', () => {
    const criado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-rec',
        titulo: 'Concluir livro',
        recompensa: '  Jantar no restaurante favorito  ',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-12-02',
        criadoEm: '2026-12-02T10:00:00.000Z',
      },
    });

    expect(ativo(criado).objetivos[0]?.recompensa).toBe(
      'Jantar no restaurante favorito',
    );

    const editado = estadoReducer(criado, {
      type: 'EDITAR_OBJETIVO',
      payload: {
        objetivoId: 'obj-rec',
        titulo: 'Concluir livro',
        recompensa: 'Comprar fone novo',
        prazo: '2026-12-20',
        diasAtivos: [0, 1, 2, 3, 4, 5, 6],
      },
    });
    expect(ativo(editado).objetivos[0]?.recompensa).toBe('Comprar fone novo');

    const semAnimacao = estadoReducer(editado, {
      type: 'ATUALIZAR_ANIMACOES',
      payload: { animacoes: 'desligada' },
    });
    expect(semAnimacao.configuracoes.animacoes).toBe('desligada');
  });

  it('registra marcos e conclui filho + meta pai registrando ambas conquistas sem repetir após reabrir', () => {
    let seqTar = 0;
    let seqConq = 0;

    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'meta-carreira',
        titulo: 'Carreira',
        recompensa: 'Fim de semana de descanso',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-12-02',
        criadoEm: '2026-12-02T10:00:00.000Z',
      },
    });

    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-filho',
        titulo: 'Curso de Arquitetura',
        paiId: 'meta-carreira',
        recompensa: 'Café especial',
        plano: { modo: 'quantidade', quantidadeTarefas: 4 },
        prazo: '2026-12-05',
        hoje: '2026-12-02',
        criadoEm: '2026-12-02T10:01:00.000Z',
        criarIdTarefa: () => `tar-${++seqTar}`,
      },
    });

    // Conclui 1 de 4 (25%) -> marco 25 para filho e meta
    estado = estadoReducer(estado, {
      type: 'CONCLUIR_TAREFA',
      payload: {
        tarefaId: 'tar-1',
        concluidaEm: '2026-12-02T11:00:00.000Z',
        hoje: '2026-12-02',
        criarIdConquista: () => `conq-${++seqConq}`,
      },
    });
    expect(
      ativo(estado).conquistas.map((c) => ({
        objetivoId: c.objetivoId,
        tipo: c.tipo,
        marco: c.marco,
      })),
    ).toEqual([
      { objetivoId: 'obj-filho', tipo: 'marco', marco: 25 },
      { objetivoId: 'meta-carreira', tipo: 'marco', marco: 25 },
    ]);

    // Conclui as outras 3 -> 100% para filho e meta
    estado = estadoReducer(estado, {
      type: 'CONCLUIR_TAREFAS',
      payload: {
        tarefaIds: ['tar-2', 'tar-3', 'tar-4'],
        concluidaEm: '2026-12-02T15:00:00.000Z',
        hoje: '2026-12-02',
        criarIdConquista: () => `conq-${++seqConq}`,
      },
    });

    expect(
      ativo(estado).objetivos.find((o) => o.id === 'obj-filho')?.status,
    ).toBe('concluido');
    expect(
      ativo(estado).objetivos.find((o) => o.id === 'meta-carreira')?.status,
    ).toBe('concluido');

    const conquistas100 = ativo(estado).conquistas.filter((c) => c.marco === 100);
    expect(conquistas100.map((c) => c.objetivoId)).toEqual([
      'obj-filho',
      'meta-carreira',
    ]);

    // Salva reflexão na conquista da meta
    const conquistaMeta = conquistas100.find(
      (c) => c.objetivoId === 'meta-carreira',
    );
    estado = estadoReducer(estado, {
      type: 'SALVAR_REFLEXAO_CONQUISTA',
      payload: {
        conquistaId: conquistaMeta?.id ?? '',
        reflexao: 'Constância diária funcionou muito bem.',
      },
    });
    expect(
      ativo(estado).conquistas.find((c) => c.id === conquistaMeta?.id)?.reflexao,
    ).toBe('Constância diária funcionou muito bem.');

    // Reabrir tarefa reabre filho e meta, mas reconcluir NÃO duplica conquistas
    const totalConquistasAntes = ativo(estado).conquistas.length;
    estado = estadoReducer(estado, {
      type: 'REABRIR_TAREFA',
      payload: { tarefaId: 'tar-4' },
    });
    expect(
      ativo(estado).objetivos.find((o) => o.id === 'meta-carreira')?.status,
    ).toBe('ativo');

    estado = estadoReducer(estado, {
      type: 'CONCLUIR_TAREFA',
      payload: {
        tarefaId: 'tar-4',
        concluidaEm: '2026-12-02T16:00:00.000Z',
        hoje: '2026-12-02',
        criarIdConquista: () => `conq-${++seqConq}`,
      },
    });
    expect(ativo(estado).conquistas).toHaveLength(totalConquistasAntes);
  });

  it('propaga reabertura ao conectar tarefa pendente em filho concluído e conclusão ao excluir última tarefa pendente', () => {
    const base = criarEstadoInicial();
    let estado = estadoReducer(base, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'meta-1',
        titulo: 'Carreira',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });

    let seq = 0;
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'filho-1',
        titulo: 'Estudo',
        paiId: 'meta-1',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-10',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });

    // Concluir a única tarefa fecha filho e meta
    estado = estadoReducer(estado, {
      type: 'CONCLUIR_TAREFA',
      payload: {
        tarefaId: 'tar-1',
        concluidaEm: '2026-12-01T12:00:00.000Z',
        hoje: '2026-12-01',
      },
    });
    expect(ativo(estado).objetivos.find((o) => o.id === 'meta-1')?.status).toBe(
      'concluido',
    );

    // Conectar uma tarefa livre pendente ao filho reabre tanto o filho quanto a meta pai
    estado = estadoReducer(estado, {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: { idTarefa: 'tar-extra', titulo: 'Extra' },
    });
    estado = estadoReducer(estado, {
      type: 'CONECTAR_TAREFA',
      payload: { tarefaId: 'tar-extra', objetivoId: 'filho-1' },
    });
    expect(ativo(estado).objetivos.find((o) => o.id === 'filho-1')?.status).toBe(
      'ativo',
    );
    expect(ativo(estado).objetivos.find((o) => o.id === 'meta-1')?.status).toBe(
      'ativo',
    );

    // Excluir a tarefa extra pendente conclui novamente o filho e a meta pai
    estado = estadoReducer(estado, {
      type: 'EXCLUIR_TAREFAS',
      payload: { tarefaIds: ['tar-extra'] },
    });
    expect(ativo(estado).objetivos.find((o) => o.id === 'filho-1')?.status).toBe(
      'concluido',
    );
    expect(ativo(estado).objetivos.find((o) => o.id === 'meta-1')?.status).toBe(
      'concluido',
    );
  });

  it('CRIAR_TAREFA_NO_OBJETIVO cria tarefa já vinculada à direita da última e reabre objetivo/meta concluídos (#32)', () => {
    const base = criarEstadoInicial();
    let estado = estadoReducer(base, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'meta-1',
        titulo: 'Carreira',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Livro',
        paiId: 'meta-1',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-10',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
        criarIdTarefa: () => 'tar-1',
      },
    });
    estado = estadoReducer(estado, {
      type: 'CONCLUIR_TAREFA',
      payload: {
        tarefaId: 'tar-1',
        concluidaEm: '2026-12-01T12:00:00.000Z',
        hoje: '2026-12-01',
      },
    });

    expect(ativo(estado).objetivos.find((o) => o.id === 'obj-1')?.status).toBe(
      'concluido',
    );
    expect(ativo(estado).objetivos.find((o) => o.id === 'meta-1')?.status).toBe(
      'concluido',
    );

    const posTar1 = ativo(estado).mapa.posicoes['tar:tar-1'];
    expect(posTar1).toBeDefined();

    estado = estadoReducer(estado, {
      type: 'CRIAR_TAREFA_NO_OBJETIVO',
      payload: {
        idTarefa: 'tar-2',
        objetivoId: 'obj-1',
        titulo: 'Capítulo extra',
      },
    });

    const nova = ativo(estado).tarefas.find((t) => t.id === 'tar-2');
    expect(nova).toMatchObject({
      id: 'tar-2',
      objetivoId: 'obj-1',
      titulo: 'Capítulo extra',
      dataPlanejada: null,
      status: 'pendente',
    });
    expect(ativo(estado).mapa.posicoes['tar:tar-2']).toEqual({
      x: (posTar1?.x ?? 0) + 244,
      y: posTar1?.y ?? 0,
    });
    expect(ativo(estado).objetivos.find((o) => o.id === 'obj-1')?.status).toBe('ativo');
    expect(ativo(estado).objetivos.find((o) => o.id === 'meta-1')?.status).toBe(
      'ativo',
    );

    // Ignora objetivo inexistente sem mutar estado
    const semMudanca = estadoReducer(estado, {
      type: 'CRIAR_TAREFA_NO_OBJETIVO',
      payload: {
        idTarefa: 'tar-invalida',
        objetivoId: 'nao-existe',
        titulo: 'X',
      },
    });
    expect(semMudanca).toBe(estado);
  });

  it('ORGANIZAR_OBJETIVO organiza apenas o objetivo na direção escolhida, preserva direção em ações do mapa e limpa ao excluir (#33)', () => {
    const base = criarEstadoInicial();
    let seq = 0;
    const criarId = () => `tar-${++seq}`;

    let estado = estadoReducer(base, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-a',
        titulo: 'Objetivo A',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-12-02',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
        criarIdTarefa: criarId,
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-b',
        titulo: 'Objetivo B',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-02',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
        criarIdTarefa: criarId,
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: {
        idTarefa: 'solta-1',
        titulo: 'Solta',
        posicao: { x: 900, y: 700 },
      },
    });
    // Move obj-a e obj-b para posições customizadas
    estado = estadoReducer(estado, {
      type: 'MOVER_NOS',
      payload: {
        posicoes: {
          'obj:obj-a': { x: 150, y: 80 },
          'obj:obj-b': { x: 600, y: 400 },
          'tar:tar-3': { x: 920, y: 420 },
        },
      },
    });

    estado = estadoReducer(estado, {
      type: 'ORGANIZAR_OBJETIVO',
      payload: {
        objetivoId: 'obj-a',
        direcao: 'abaixo',
      },
    });

    expect(ativo(estado).mapa.direcoes).toEqual({ 'obj-a': 'abaixo' });
    expect(ativo(estado).mapa.posicoes['obj:obj-a']).toEqual({ x: 150, y: 80 });
    expect(ativo(estado).mapa.posicoes['tar:tar-1']).toEqual({ x: 182, y: 416 });
    expect(ativo(estado).mapa.posicoes['tar:tar-2']).toEqual({ x: 182, y: 528 });
    // Outros nós permanecem intactos
    expect(ativo(estado).mapa.posicoes['obj:obj-b']).toEqual({ x: 600, y: 400 });
    expect(ativo(estado).mapa.posicoes['tar:tar-3']).toEqual({ x: 920, y: 420 });
    expect(ativo(estado).mapa.posicoes['tar:solta-1']).toEqual({ x: 900, y: 700 });

    // MOVER_NO preserva mapa.direcoes
    estado = estadoReducer(estado, {
      type: 'MOVER_NO',
      payload: {
        chaveNo: 'obj:obj-a',
        posicao: { x: 200, y: 100 },
      },
    });
    expect(ativo(estado).mapa.direcoes).toEqual({ 'obj-a': 'abaixo' });

    // DISTRIBUIR_OBJETIVO mantém a direção salva do objetivo
    estado = estadoReducer(estado, {
      type: 'DISTRIBUIR_OBJETIVO',
      payload: {
        objetivoId: 'obj-a',
        hoje: '2026-12-01',
      },
    });
    expect(ativo(estado).mapa.direcoes).toEqual({ 'obj-a': 'abaixo' });
    expect(ativo(estado).mapa.posicoes['tar:tar-1']).toEqual({ x: 232, y: 436 });
    expect(ativo(estado).mapa.posicoes['tar:tar-2']).toEqual({ x: 232, y: 548 });

    // ORGANIZAR_POR_DIA respeita mapa.direcoes
    estado = estadoReducer(estado, { type: 'ORGANIZAR_POR_DIA' });
    expect(ativo(estado).mapa.direcoes).toEqual({ 'obj-a': 'abaixo' });
    expect(ativo(estado).mapa.posicoes['obj:obj-a']).toEqual({ x: 0, y: 0 });
    expect(ativo(estado).mapa.posicoes['tar:tar-1']).toEqual({ x: 32, y: 336 });
    expect(ativo(estado).mapa.posicoes['tar:tar-2']).toEqual({ x: 32, y: 448 });
    expect(ativo(estado).mapa.posicoes['obj:obj-b']).toEqual({ x: 0, y: 636 });

    // EXCLUIR_OBJETIVO limpa a entrada de direcoes do objetivo removido
    estado = estadoReducer(estado, {
      type: 'EXCLUIR_OBJETIVO',
      payload: { objetivoId: 'obj-a' },
    });
    expect(ativo(estado).mapa.direcoes).toBeUndefined();
  });

  it('ORGANIZAR_SELECAO organiza apenas os nós selecionados na direção escolhida e atualiza direção dos objetivos selecionados (#33)', () => {
    const base = criarEstadoInicial();
    let seq = 0;
    const criarId = () => `tar-${++seq}`;

    let estado = estadoReducer(base, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-a',
        titulo: 'Objetivo A',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-12-02',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
        criarIdTarefa: criarId,
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: {
        idTarefa: 'solta-1',
        titulo: 'Solta 1',
        posicao: { x: 100, y: 600 },
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: {
        idTarefa: 'solta-2',
        titulo: 'Solta 2',
        posicao: { x: 500, y: 600 },
      },
    });

    // Organiza só as duas tarefas soltas selecionadas em coluna abaixo sem tocar em obj-a
    const posTar1Antes = ativo(estado).mapa.posicoes['tar:tar-1'];
    estado = estadoReducer(estado, {
      type: 'ORGANIZAR_SELECAO',
      payload: {
        chavesSelecionadas: ['tar:solta-1', 'tar:solta-2'],
        direcao: 'abaixo',
      },
    });
    expect(ativo(estado).mapa.posicoes['tar:solta-1']).toEqual({ x: 300, y: 544 });
    expect(ativo(estado).mapa.posicoes['tar:solta-2']).toEqual({ x: 300, y: 656 });
    expect(ativo(estado).mapa.posicoes['tar:tar-1']).toEqual(posTar1Antes);

    // Organiza obj-a selecionado em grade e salva a direção dele
    estado = estadoReducer(estado, {
      type: 'ORGANIZAR_SELECAO',
      payload: {
        chavesSelecionadas: ['obj:obj-a'],
        direcao: 'grade',
      },
    });
    expect(ativo(estado).mapa.direcoes).toEqual({ 'obj-a': 'grade' });
    expect(ativo(estado).mapa.posicoes['tar:tar-1']).toEqual({ x: 320, y: 94 });
    expect(ativo(estado).mapa.posicoes['tar:tar-2']).toEqual({ x: 564, y: 94 });

    // Selecionar 2 objetivos independentes organiza os objetivos entre si sem sobrescrever direcoes internas de cada um
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-b',
        titulo: 'Objetivo B',
        plano: { modo: 'livre' },
        prazo: '2026-12-05',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:05:00.000Z',
      },
    });
    estado = estadoReducer(estado, {
      type: 'ORGANIZAR_SELECAO',
      payload: {
        chavesSelecionadas: ['obj:obj-a', 'obj:obj-b'],
        direcao: 'direita',
      },
    });
    expect(ativo(estado).mapa.direcoes).toEqual({ 'obj-a': 'grade' });
    expect(ativo(estado).mapa.posicoes['obj:obj-a'].y).toBe(
      ativo(estado).mapa.posicoes['obj:obj-b'].y,
    );
    expect(ativo(estado).mapa.posicoes['obj:obj-b'].x).toBeGreaterThan(
      ativo(estado).mapa.posicoes['obj:obj-a'].x,
    );
  });

  it('ALTERNAR_RECOLHIMENTO_OBJETIVO persiste, preserva em ações do mapa, expande ao criar tarefa no objetivo e limpa ao excluir (#34)', () => {
    let seq = 0;
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'meta-1',
        titulo: 'Carreira',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Livro',
        paiId: 'meta-1',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-12-10',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:01:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });

    const tarefasAntes = ativo(estado).tarefas;
    const posicoesAntes = ativo(estado).mapa.posicoes;

    // Recolhe obj-1 sem alterar tarefas nem posições
    estado = estadoReducer(estado, {
      type: 'ALTERNAR_RECOLHIMENTO_OBJETIVO',
      payload: { objetivoId: 'obj-1' },
    });
    expect(ativo(estado).mapa.recolhidos).toEqual(['obj-1']);
    expect(ativo(estado).tarefas).toBe(tarefasAntes);
    expect(ativo(estado).mapa.posicoes).toEqual(posicoesAntes);

    // Recolhe meta-1 e preserva ambos após MOVER_NO
    estado = estadoReducer(estado, {
      type: 'ALTERNAR_RECOLHIMENTO_OBJETIVO',
      payload: { objetivoId: 'meta-1' },
    });
    expect(ativo(estado).mapa.recolhidos).toEqual(['obj-1', 'meta-1']);

    estado = estadoReducer(estado, {
      type: 'MOVER_NO',
      payload: { chaveNo: 'obj:meta-1', posicao: { x: 40, y: 80 } },
    });
    expect(ativo(estado).mapa.recolhidos).toEqual(['obj-1', 'meta-1']);

    // EXPANDIR_OBJETIVOS expande apenas os IDs pedidos
    estado = estadoReducer(estado, {
      type: 'EXPANDIR_OBJETIVOS',
      payload: { objetivoIds: ['meta-1'] },
    });
    expect(ativo(estado).mapa.recolhidos).toEqual(['obj-1']);

    // CRIAR_TAREFA_NO_OBJETIVO expande automaticamente o objetivo alvo para revelar a nova tarefa
    estado = estadoReducer(estado, {
      type: 'CRIAR_TAREFA_NO_OBJETIVO',
      payload: {
        idTarefa: 'tar-nova',
        objetivoId: 'obj-1',
        titulo: 'Nova tarefa',
      },
    });
    expect(ativo(estado).mapa.recolhidos).toBeUndefined();

    // Recolhe de novo e exclui objetivo: limpa mapa.recolhidos
    estado = estadoReducer(estado, {
      type: 'ALTERNAR_RECOLHIMENTO_OBJETIVO',
      payload: { objetivoId: 'obj-1' },
    });
    expect(ativo(estado).mapa.recolhidos).toEqual(['obj-1']);

    estado = estadoReducer(estado, {
      type: 'EXCLUIR_OBJETIVO',
      payload: { objetivoId: 'obj-1' },
    });
    expect(ativo(estado).mapa.recolhidos).toBeUndefined();

    // Alternar objetivo inexistente não muta o estado
    const semMudanca = estadoReducer(estado, {
      type: 'ALTERNAR_RECOLHIMENTO_OBJETIVO',
      payload: { objetivoId: 'nao-existe' },
    });
    expect(semMudanca).toBe(estado);
  });
});

describe('estadoReducer — links e ícone personalizado (#37)', () => {
  const pngValido =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

  it('CRIAR_OBJETIVO e EDITAR_OBJETIVO salvam, atualizam e limpam link e iconeDataUrl com sanitização', () => {
    let seq = 0;
    const criado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Curso React',
        link: '  https://react.dev/learn  ',
        iconeDataUrl: pngValido,
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-20',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });

    expect(ativo(criado).objetivos[0]).toMatchObject({
      link: 'https://react.dev/learn',
      iconeDataUrl: pngValido,
    });
    expect(ativo(criado).tarefas[0]?.link).toBeNull();

    const editado = estadoReducer(criado, {
      type: 'EDITAR_OBJETIVO',
      payload: {
        objetivoId: 'obj-1',
        titulo: 'Curso React',
        link: 'https://beta.react.dev',
        iconeDataUrl: null,
        prazo: '2026-12-20',
        diasAtivos: [0, 1, 2, 3, 4, 5, 6],
      },
    });

    expect(ativo(editado).objetivos[0]).toMatchObject({
      link: 'https://beta.react.dev/',
      iconeDataUrl: null,
    });

    // Preserva link e ícone quando omitidos no payload de edição
    const preservado = estadoReducer(criado, {
      type: 'EDITAR_OBJETIVO',
      payload: {
        objetivoId: 'obj-1',
        titulo: 'Curso React Avançado',
        prazo: '2026-12-20',
        diasAtivos: [0, 1, 2, 3, 4, 5, 6],
      },
    });
    expect(ativo(preservado).objetivos[0]).toMatchObject({
      link: 'https://react.dev/learn',
      iconeDataUrl: pngValido,
    });

    // Rejeita/sanitiza protocolos inseguros e SVG
    const sanitizado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-2',
        titulo: 'Inseguro',
        link: 'javascript:alert(1)',
        iconeDataUrl: 'data:image/svg+xml;base64,PHN2Zy8+',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });
    expect(ativo(sanitizado).objetivos[0]).toMatchObject({
      link: null,
      iconeDataUrl: null,
    });
  });

  it('DEFINIR_LINK_TAREFA define, normaliza, limpa e ignora URLs inválidas ou inseguras', () => {
    const comTarefa = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: { idTarefa: 'tar-1', titulo: 'Ler documentação' },
    });
    expect(ativo(comTarefa).tarefas[0]?.link).toBeNull();

    const comLink = estadoReducer(comTarefa, {
      type: 'DEFINIR_LINK_TAREFA',
      payload: {
        tarefaId: 'tar-1',
        link: '  https://vitest.dev/guide/  ',
      },
    });
    expect(ativo(comLink).tarefas[0]?.link).toBe('https://vitest.dev/guide/');

    const recusado = estadoReducer(comLink, {
      type: 'DEFINIR_LINK_TAREFA',
      payload: {
        tarefaId: 'tar-1',
        link: 'javascript:alert(1)',
      },
    });
    expect(recusado).toBe(comLink);

    const limpo = estadoReducer(comLink, {
      type: 'DEFINIR_LINK_TAREFA',
      payload: {
        tarefaId: 'tar-1',
        link: '   ',
      },
    });
    expect(ativo(limpo).tarefas[0]?.link).toBeNull();
  });

  it('DEFINIR_DATA_PLANEJADA_TAREFA atualiza data válida, permite limpar para null e ignora datas inválidas', () => {
    const comTarefa = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: { idTarefa: 'tar-1', titulo: 'Revisar PR' },
    });
    expect(ativo(comTarefa).tarefas[0]?.dataPlanejada).toBeNull();

    const agendada = estadoReducer(comTarefa, {
      type: 'DEFINIR_DATA_PLANEJADA_TAREFA',
      payload: { tarefaId: 'tar-1', dataPlanejada: '2026-12-10' },
    });
    expect(ativo(agendada).tarefas[0]?.dataPlanejada).toBe('2026-12-10');

    const recusada = estadoReducer(agendada, {
      type: 'DEFINIR_DATA_PLANEJADA_TAREFA',
      payload: { tarefaId: 'tar-1', dataPlanejada: '2026-02-30' },
    });
    expect(recusada).toBe(agendada);

    const limpa = estadoReducer(agendada, {
      type: 'DEFINIR_DATA_PLANEJADA_TAREFA',
      payload: { tarefaId: 'tar-1', dataPlanejada: null },
    });
    expect(ativo(limpa).tarefas[0]?.dataPlanejada).toBeNull();
  });

  it('DEFINIR_ICONE_TAREFA define imagem raster válida, rejeita SVG/inválida e permite remover', () => {
    const comTarefa = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: { idTarefa: 'tar-1', titulo: 'Assistir aula' },
    });
    expect(ativo(comTarefa).tarefas[0]?.iconeDataUrl).toBeNull();

    const comIcone = estadoReducer(comTarefa, {
      type: 'DEFINIR_ICONE_TAREFA',
      payload: { tarefaId: 'tar-1', iconeDataUrl: pngValido },
    });
    expect(ativo(comIcone).tarefas[0]?.iconeDataUrl).toBe(pngValido);

    const recusado = estadoReducer(comIcone, {
      type: 'DEFINIR_ICONE_TAREFA',
      payload: {
        tarefaId: 'tar-1',
        iconeDataUrl: 'data:image/svg+xml;base64,PHN2Zy8+',
      },
    });
    expect(recusado).toBe(comIcone);

    const removido = estadoReducer(comIcone, {
      type: 'DEFINIR_ICONE_TAREFA',
      payload: { tarefaId: 'tar-1', iconeDataUrl: null },
    });
    expect(ativo(removido).tarefas[0]?.iconeDataUrl).toBeNull();

    const semIcone = estadoReducer(removido, {
      type: 'DEFINIR_ICONE_TAREFA',
      payload: { tarefaId: 'tar-1', iconeDataUrl: 'nenhum' },
    });
    expect(ativo(semIcone).tarefas[0]?.iconeDataUrl).toBe('nenhum');
  });
});

describe('estadoReducer — Verificador de limite diário de tarefas (#55)', () => {
  it('bloqueia DEFINIR_DATA_PLANEJADA_TAREFA, CRIAR_OBJETIVO, DISTRIBUIR_OBJETIVO e REPLANEJAR_ATRASADAS acima do limiteDiarioTarefas', () => {
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'ATUALIZAR_LIMITE_DIARIO_TAREFAS',
      payload: { limiteDiarioTarefas: 1 },
    });

    // Cria objetivo A com 1 tarefa em 2026-12-08 (cabe no limite 1)
    let seq = 0;
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-a',
        titulo: 'Objetivo A',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-08',
        hoje: '2026-12-08',
        criadoEm: '2026-12-08T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });
    expect(ativo(estado).objetivos).toHaveLength(1);
    expect(ativo(estado).tarefas[0]?.dataPlanejada).toBe('2026-12-08');

    // Recusa CRIAR_OBJETIVO que colocaria tarefa em 2026-12-08 (excederia limite 1)
    const criacaoBloqueada = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-bloqueado',
        titulo: 'Objetivo Bloqueado',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-08',
        hoje: '2026-12-08',
        criadoEm: '2026-12-08T10:05:00.000Z',
        criarIdTarefa: () => 'tar-bloq',
      },
    });
    expect(criacaoBloqueada).toBe(estado);

    // Cria tarefa livre sem data e tenta agendar no dia cheio (recusado) vs dia vago (aceito)
    estado = estadoReducer(estado, {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: { idTarefa: 'tar-livre', titulo: 'Tarefa Livre' },
    });

    const agendamentoBloqueado = estadoReducer(estado, {
      type: 'DEFINIR_DATA_PLANEJADA_TAREFA',
      payload: { tarefaId: 'tar-livre', dataPlanejada: '2026-12-08' },
    });
    expect(agendamentoBloqueado).toBe(estado);

    const agendamentoPermitido = estadoReducer(estado, {
      type: 'DEFINIR_DATA_PLANEJADA_TAREFA',
      payload: { tarefaId: 'tar-livre', dataPlanejada: '2026-12-09' },
    });
    expect(
      ativo(agendamentoPermitido).tarefas.find((t) => t.id === 'tar-livre')
        ?.dataPlanejada,
    ).toBe('2026-12-09');

    // Cria objetivo livre B com 2 tarefas sem data e prazo de 1 dia (2026-12-09 já ocupado) -> DISTRIBUIR_OBJETIVO recusado
    let comObjB = estadoReducer(agendamentoPermitido, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-b',
        titulo: 'Objetivo B',
        plano: { modo: 'livre' },
        prazo: '2026-12-09',
        hoje: '2026-12-08',
        criadoEm: '2026-12-08T10:10:00.000Z',
      },
    });
    comObjB = estadoReducer(comObjB, {
      type: 'CRIAR_TAREFA_NO_OBJETIVO',
      payload: {
        idTarefa: 'tar-b1',
        objetivoId: 'obj-b',
        titulo: 'Tarefa B1',
      },
    });
    const distribuicaoBloqueada = estadoReducer(comObjB, {
      type: 'DISTRIBUIR_OBJETIVO',
      payload: { objetivoId: 'obj-b', hoje: '2026-12-08' },
    });
    expect(distribuicaoBloqueada).toBe(comObjB);

    // REPLANEJAR_ATRASADAS respeita limiteDiarioTarefas (obj-a atrasado em 2026-12-08, hoje=2026-12-09 já ocupado por tar-livre)
    const comObjAAtrasado: typeof comObjB = {
      ...agendamentoPermitido,
      mapas: agendamentoPermitido.mapas.map((mapa) =>
        mapa.id === agendamentoPermitido.mapaAtivoId
          ? {
              ...mapa,
              objetivos: mapa.objetivos.map((o) =>
                o.id === 'obj-a' ? { ...o, prazo: '2026-12-09' } : o,
              ),
            }
          : mapa,
      ),
    };
    const replanejamentoBloqueado = estadoReducer(comObjAAtrasado, {
      type: 'REPLANEJAR_ATRASADAS',
      payload: { hoje: '2026-12-09' },
    });
    expect(replanejamentoBloqueado).toBe(comObjAAtrasado);
  });
});

describe('estadoReducer — Foco da semana (#56)', () => {
  it('salva, atualiza e limpa focosSemanais por chave da semana e limpa referências ao excluir objetivo', () => {
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Projeto Semanal',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-12-07',
        criadoEm: '2026-12-07T09:00:00.000Z',
      },
    });

    // Salva foco normalizando data de quarta para a segunda da semana
    estado = estadoReducer(estado, {
      type: 'DEFINIR_FOCO_SEMANAL',
      payload: {
        inicioSemana: '2026-12-09',
        objetivoId: 'obj-1',
        texto: '  Finalizar quadro semanal  ',
      },
    });
    expect(estado.focosSemanais).toEqual({
      '2026-12-07': {
        objetivoId: 'obj-1',
        texto: 'Finalizar quadro semanal',
      },
    });

    // Salva outro foco apenas com objetivo na semana seguinte
    estado = estadoReducer(estado, {
      type: 'DEFINIR_FOCO_SEMANAL',
      payload: {
        inicioSemana: '2026-12-14',
        objetivoId: 'obj-1',
        texto: null,
      },
    });
    expect(estado.focosSemanais['2026-12-14']).toEqual({
      objetivoId: 'obj-1',
      texto: null,
    });

    // Excluir o objetivo mantém o texto na semana 07/12 (com objetivoId null) e remove a semana 14/12 que só tinha o objetivo
    const aposExcluir = estadoReducer(estado, {
      type: 'EXCLUIR_OBJETIVO',
      payload: { objetivoId: 'obj-1' },
    });
    expect(aposExcluir.focosSemanais).toEqual({
      '2026-12-07': {
        objetivoId: null,
        texto: 'Finalizar quadro semanal',
      },
    });

    // Limpar foco da semana remove a chave
    const aposLimpar = estadoReducer(aposExcluir, {
      type: 'LIMPAR_FOCO_SEMANAL',
      payload: { inicioSemana: '2026-12-10' },
    });
    expect(aposLimpar.focosSemanais).toEqual({});
  });
});

describe('estadoReducer — Bloqueios e encadeamento (#57)', () => {
  it('aplica trava rígida em tarefas (individual e lote), recusa ciclos e destrava automaticamente ao concluir o pré-requisito', () => {
    let seq = 0;
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Projeto',
        plano: { modo: 'quantidade', quantidadeTarefas: 3 },
        prazo: '2026-12-20',
        hoje: '2026-12-07',
        criadoEm: '2026-12-07T09:00:00.000Z',
        criarIdTarefa: () => `t-${++seq}`,
      },
    });

    // t-2 depende de t-1; t-3 depende de t-2
    estado = estadoReducer(estado, {
      type: 'ADICIONAR_BLOQUEIO_TAREFA',
      payload: { tarefaId: 't-2', preRequisitoId: 't-1' },
    });
    estado = estadoReducer(estado, {
      type: 'ADICIONAR_BLOQUEIO_TAREFA',
      payload: { tarefaId: 't-3', preRequisitoId: 't-2' },
    });
    expect(
      ativo(estado).tarefas.find((t) => t.id === 't-2')?.bloqueadaPorIds,
    ).toEqual(['t-1']);

    // Ciclo indireto t-1 <- t-3 é recusado
    const tentativaCiclo = estadoReducer(estado, {
      type: 'ADICIONAR_BLOQUEIO_TAREFA',
      payload: { tarefaId: 't-1', preRequisitoId: 't-3' },
    });
    expect(tentativaCiclo).toBe(estado);

    // Trava rígida individual: tentar concluir t-2 bloqueada é recusado
    const tentativaConcluirBloqueada = estadoReducer(estado, {
      type: 'CONCLUIR_TAREFA',
      payload: {
        tarefaId: 't-2',
        concluidaEm: '2026-12-07T10:00:00.000Z',
        hoje: '2026-12-07',
      },
    });
    expect(tentativaConcluirBloqueada).toBe(estado);

    // Trava rígida em lote: [t-1, t-2] conclui só t-1 (t-2 estava bloqueada)
    estado = estadoReducer(estado, {
      type: 'CONCLUIR_TAREFAS',
      payload: {
        tarefaIds: ['t-1', 't-2'],
        concluidaEm: '2026-12-07T10:05:00.000Z',
        hoje: '2026-12-07',
      },
    });
    expect(ativo(estado).tarefas.find((t) => t.id === 't-1')?.status).toBe('feita');
    expect(ativo(estado).tarefas.find((t) => t.id === 't-2')?.status).toBe('pendente');

    // Agora t-2 destravou automaticamente e pode ser concluída
    estado = estadoReducer(estado, {
      type: 'CONCLUIR_TAREFA',
      payload: {
        tarefaId: 't-2',
        concluidaEm: '2026-12-07T10:10:00.000Z',
        hoje: '2026-12-07',
      },
    });
    expect(ativo(estado).tarefas.find((t) => t.id === 't-2')?.status).toBe('feita');

    // Remover bloqueio manualmente funciona
    estado = estadoReducer(estado, {
      type: 'REMOVER_BLOQUEIO_TAREFA',
      payload: { tarefaId: 't-3', preRequisitoId: 't-2' },
    });
    expect(
      ativo(estado).tarefas.find((t) => t.id === 't-3')?.bloqueadaPorIds,
    ).toEqual([]);
  });

  it('aplica trava rígida herdada de objetivo/meta bloqueado e destrava quando o objetivo pré-requisito é concluído', () => {
    let seq = 0;
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-a',
        titulo: 'Base',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-20',
        hoje: '2026-12-07',
        criadoEm: '2026-12-07T09:00:00.000Z',
        criarIdTarefa: () => `t-${++seq}`,
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'meta-b',
        titulo: 'Fase 2',
        plano: { modo: 'livre' },
        prazo: '2026-12-25',
        hoje: '2026-12-07',
        criadoEm: '2026-12-07T09:01:00.000Z',
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'filho-b',
        titulo: 'Entrega 2',
        paiId: 'meta-b',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-24',
        hoje: '2026-12-07',
        criadoEm: '2026-12-07T09:02:00.000Z',
        criarIdTarefa: () => `t-${++seq}`,
      },
    });

    // meta-b depende de obj-a -> filho-b e t-2 herdam o bloqueio
    estado = estadoReducer(estado, {
      type: 'ADICIONAR_BLOQUEIO_OBJETIVO',
      payload: { objetivoId: 'meta-b', preRequisitoId: 'obj-a' },
    });
    expect(
      ativo(estado).objetivos.find((o) => o.id === 'meta-b')?.bloqueadoPorIds,
    ).toEqual(['obj-a']);

    // Recusa concluir tarefa de filho-b e recusa concluir filho-b e meta-b
    expect(
      estadoReducer(estado, {
        type: 'CONCLUIR_TAREFA',
        payload: {
          tarefaId: 't-2',
          concluidaEm: '2026-12-07T10:00:00.000Z',
          hoje: '2026-12-07',
        },
      }),
    ).toBe(estado);
    expect(
      estadoReducer(estado, {
        type: 'CONCLUIR_OBJETIVO',
        payload: {
          objetivoId: 'filho-b',
          concluidaEm: '2026-12-07T10:00:00.000Z',
          hoje: '2026-12-07',
        },
      }),
    ).toBe(estado);

    // Concluir t-1 fecha obj-a e destrava t-2 e filho-b automaticamente
    estado = estadoReducer(estado, {
      type: 'CONCLUIR_TAREFA',
      payload: {
        tarefaId: 't-1',
        concluidaEm: '2026-12-07T10:05:00.000Z',
        hoje: '2026-12-07',
      },
    });
    expect(ativo(estado).objetivos.find((o) => o.id === 'obj-a')?.status).toBe(
      'concluido',
    );

    estado = estadoReducer(estado, {
      type: 'CONCLUIR_TAREFA',
      payload: {
        tarefaId: 't-2',
        concluidaEm: '2026-12-07T10:10:00.000Z',
        hoje: '2026-12-07',
      },
    });
    expect(ativo(estado).tarefas.find((t) => t.id === 't-2')?.status).toBe('feita');
    expect(ativo(estado).objetivos.find((o) => o.id === 'filho-b')?.status).toBe(
      'concluido',
    );
  });

  it('encadeia e limpa sequência no objetivo, permite concluir cascata interna e limpa referências órfãs ao excluir', () => {
    let seq = 0;
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Curso',
        plano: { modo: 'quantidade', quantidadeTarefas: 3 },
        prazo: '2026-12-20',
        hoje: '2026-12-07',
        criadoEm: '2026-12-07T09:00:00.000Z',
        criarIdTarefa: () => `t-${++seq}`,
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-2',
        titulo: 'Aplicação',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-25',
        hoje: '2026-12-07',
        criadoEm: '2026-12-07T09:01:00.000Z',
        criarIdTarefa: () => `t-${++seq}`,
      },
    });

    // Encadear em sequência em obj-1
    estado = estadoReducer(estado, {
      type: 'ENCADEAR_TAREFAS_OBJETIVO',
      payload: { objetivoId: 'obj-1' },
    });
    expect(ativo(estado).tarefas.find((t) => t.id === 't-1')?.bloqueadaPorIds).toEqual(
      [],
    );
    expect(ativo(estado).tarefas.find((t) => t.id === 't-2')?.bloqueadaPorIds).toEqual(
      ['t-1'],
    );
    expect(ativo(estado).tarefas.find((t) => t.id === 't-3')?.bloqueadaPorIds).toEqual(
      ['t-2'],
    );

    // Concluir objetivo em cascata funciona com encadeamento apenas interno
    const aposCascata = estadoReducer(estado, {
      type: 'CONCLUIR_OBJETIVO',
      payload: {
        objetivoId: 'obj-1',
        concluidaEm: '2026-12-07T11:00:00.000Z',
        hoje: '2026-12-07',
      },
    });
    expect(ativo(aposCascata).objetivos.find((o) => o.id === 'obj-1')?.status).toBe(
      'concluido',
    );
    expect(
      ativo(aposCascata).tarefas
        .filter((t) => t.objetivoId === 'obj-1')
        .every((t) => t.status === 'feita'),
    ).toBe(true);

    // Limpar encadeamento remove ligações internas
    const aposLimpar = estadoReducer(estado, {
      type: 'LIMPAR_ENCADEAMENTO_OBJETIVO',
      payload: { objetivoId: 'obj-1' },
    });
    expect(
      ativo(aposLimpar).tarefas.find((t) => t.id === 't-2')?.bloqueadaPorIds,
    ).toEqual([]);
    expect(
      ativo(aposLimpar).tarefas.find((t) => t.id === 't-3')?.bloqueadaPorIds,
    ).toEqual([]);

    // Excluir tarefa limpa referências órfãs nas dependentes
    const aposExcluirT1 = estadoReducer(estado, {
      type: 'EXCLUIR_TAREFAS',
      payload: { tarefaIds: ['t-1'] },
    });
    expect(
      ativo(aposExcluirT1).tarefas.find((t) => t.id === 't-2')?.bloqueadaPorIds,
    ).toEqual([]);

    // Excluir objetivo limpa bloqueadoPorIds em outros objetivos e bloqueadaPorIds nas tarefas restantes
    let comBloqueioCruzado = estadoReducer(estado, {
      type: 'ADICIONAR_BLOQUEIO_OBJETIVO',
      payload: { objetivoId: 'obj-2', preRequisitoId: 'obj-1' },
    });
    comBloqueioCruzado = estadoReducer(comBloqueioCruzado, {
      type: 'ADICIONAR_BLOQUEIO_TAREFA',
      payload: { tarefaId: 't-4', preRequisitoId: 't-3' },
    });
    const aposExcluirObj1 = estadoReducer(comBloqueioCruzado, {
      type: 'EXCLUIR_OBJETIVO',
      payload: { objetivoId: 'obj-1' },
    });
    expect(
      ativo(aposExcluirObj1).objetivos.find((o) => o.id === 'obj-2')?.bloqueadoPorIds,
    ).toEqual([]);
    expect(
      ativo(aposExcluirObj1).tarefas.find((t) => t.id === 't-4')?.bloqueadaPorIds,
    ).toEqual([]);
  });

  it('retorna a mesma referência de estado em MOVER_NO, MOVER_NOS e ORGANIZAR_POR_DIA quando as posições não mudam (#69)', () => {
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Objetivo estável',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-20',
        hoje: '2026-12-10',
        criadoEm: '2026-12-10T10:00:00.000Z',
        criarIdTarefa: () => 't-1',
      },
    });

    estado = estadoReducer(estado, {
      type: 'MOVER_NO',
      payload: { chaveNo: 'obj:obj-1', posicao: { x: 100, y: 50 } },
    });
    expect(
      estadoReducer(estado, {
        type: 'MOVER_NO',
        payload: { chaveNo: 'obj:obj-1', posicao: { x: 100, y: 50 } },
      }),
    ).toBe(estado);

    expect(
      estadoReducer(estado, {
        type: 'MOVER_NOS',
        payload: { posicoes: { 'obj:obj-1': { x: 100, y: 50 } } },
      }),
    ).toBe(estado);

    const organizado = estadoReducer(estado, { type: 'ORGANIZAR_POR_DIA' });
    expect(estadoReducer(organizado, { type: 'ORGANIZAR_POR_DIA' })).toBe(
      organizado,
    );

    // EDITAR_OBJETIVO sem alterações retorna a mesma referência
    const objAtual = ativo(organizado).objetivos[0];
    expect(
      estadoReducer(organizado, {
        type: 'EDITAR_OBJETIVO',
        payload: {
          objetivoId: objAtual.id,
          titulo: objAtual.titulo,
          paiId: objAtual.paiId,
          prioridade: objAtual.prioridade,
          recompensa: objAtual.recompensa,
          link: objAtual.link,
          iconeDataUrl: objAtual.iconeDataUrl,
          prazo: objAtual.prazo,
          diasAtivos: objAtual.diasAtivos,
        },
      }),
    ).toBe(organizado);

    // ORGANIZAR_OBJETIVO repetido com mesma direção e posições retorna a mesma referência
    const objOrganizado = estadoReducer(organizado, {
      type: 'ORGANIZAR_OBJETIVO',
      payload: { objetivoId: objAtual.id, direcao: 'direita' },
    });
    expect(
      estadoReducer(objOrganizado, {
        type: 'ORGANIZAR_OBJETIVO',
        payload: { objetivoId: objAtual.id, direcao: 'direita' },
      }),
    ).toBe(objOrganizado);

    // ORGANIZAR_SELECAO repetido sem alterações retorna a mesma referência
    const selecaoOrganizada = estadoReducer(objOrganizado, {
      type: 'ORGANIZAR_SELECAO',
      payload: {
        chavesSelecionadas: ['obj:obj-1', 'tar:t-1'],
        direcao: 'direita',
      },
    });
    expect(
      estadoReducer(selecaoOrganizada, {
        type: 'ORGANIZAR_SELECAO',
        payload: {
          chavesSelecionadas: ['obj:obj-1', 'tar:t-1'],
          direcao: 'direita',
        },
      }),
    ).toBe(selecaoOrganizada);

    // DISTRIBUIR_OBJETIVO quando datas e posições não mudam retorna a mesma referência
    const distribuido = estadoReducer(selecaoOrganizada, {
      type: 'DISTRIBUIR_OBJETIVO',
      payload: { objetivoId: objAtual.id, hoje: '2026-12-10' },
    });
    expect(
      estadoReducer(distribuido, {
        type: 'DISTRIBUIR_OBJETIVO',
        payload: { objetivoId: objAtual.id, hoje: '2026-12-10' },
      }),
    ).toBe(distribuido);
  });
});

describe('estadoReducer — cor de categoria em objetivos (#72)', () => {
  it('persiste cor válida em CRIAR_OBJETIVO, assume null quando omitida e sanitiza valores inválidos', () => {
    const comCor = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-indigo',
        titulo: 'Projeto pessoal',
        cor: 'indigo',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-12-10',
        criadoEm: '2026-12-10T10:00:00.000Z',
      },
    });
    expect(ativo(comCor).objetivos[0].cor).toBe('indigo');

    const semCor = estadoReducer(comCor, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-filho',
        titulo: 'Etapa 1',
        paiId: 'obj-indigo',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-12-10',
        criadoEm: '2026-12-10T10:00:00.000Z',
      },
    });
    expect(ativo(semCor).objetivos[1].cor).toBeNull();
  });

  it('permite alterar e limpar cor em EDITAR_OBJETIVO preservando identidade quando nada muda', () => {
    const inicial = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Saúde',
        cor: 'esmeralda',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        diasAtivos: [0, 1, 2, 3, 4, 5, 6],
        hoje: '2026-12-10',
        criadoEm: '2026-12-10T10:00:00.000Z',
      },
    });

    const semMudanca = estadoReducer(inicial, {
      type: 'EDITAR_OBJETIVO',
      payload: {
        objetivoId: 'obj-1',
        titulo: 'Saúde',
        cor: 'esmeralda',
        prazo: '2026-12-20',
        diasAtivos: [0, 1, 2, 3, 4, 5, 6],
      },
    });
    expect(semMudanca).toBe(inicial);

    const trocouCor = estadoReducer(inicial, {
      type: 'EDITAR_OBJETIVO',
      payload: {
        objetivoId: 'obj-1',
        titulo: 'Saúde',
        cor: 'coral',
        prazo: '2026-12-20',
        diasAtivos: [0, 1, 2, 3, 4, 5, 6],
      },
    });
    expect(ativo(trocouCor).objetivos[0].cor).toBe('coral');

    const voltouNeutro = estadoReducer(trocouCor, {
      type: 'EDITAR_OBJETIVO',
      payload: {
        objetivoId: 'obj-1',
        titulo: 'Saúde',
        cor: null,
        prazo: '2026-12-20',
        diasAtivos: [0, 1, 2, 3, 4, 5, 6],
      },
    });
    expect(ativo(voltouNeutro).objetivos[0].cor).toBeNull();
  });

  it('atualiza preferencia de tema em ATUALIZAR_TEMA preservando referência quando igual (#72)', () => {
    const inicial = criarEstadoInicial();
    expect(inicial.configuracoes.tema).toBe('sistema');

    const semMudanca = estadoReducer(inicial, {
      type: 'ATUALIZAR_TEMA',
      payload: { tema: 'sistema' },
    });
    expect(semMudanca).toBe(inicial);

    const claro = estadoReducer(inicial, {
      type: 'ATUALIZAR_TEMA',
      payload: { tema: 'claro' },
    });
    expect(claro.configuracoes.tema).toBe('claro');

    const escuro = estadoReducer(claro, {
      type: 'ATUALIZAR_TEMA',
      payload: { tema: 'escuro' },
    });
    expect(escuro.configuracoes.tema).toBe('escuro');
  });
});

describe('estadoReducer — Sistema de tags (#71)', () => {
  it('cria, atualiza e exclui tags no catálogo evitando duplicatas e limpando referências em objetivos e tarefas', () => {
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_TAG',
      payload: { idTag: 'tag-1', nome: '  Produto  ', cor: 'indigo' },
    });
    expect(estado.tags).toEqual([
      { id: 'tag-1', nome: 'Produto', cor: 'indigo' },
    ]);

    // Ignora duplicata ignorando caixa/acentos
    const dup = estadoReducer(estado, {
      type: 'CRIAR_TAG',
      payload: { idTag: 'tag-2', nome: 'produto', cor: 'rosa' },
    });
    expect(dup).toBe(estado);

    estado = estadoReducer(estado, {
      type: 'CRIAR_TAG',
      payload: { idTag: 'tag-2', nome: 'Saúde', cor: null },
    });
    expect(estado.tags).toHaveLength(2);

    // Aplica tags ao criar objetivo e em tarefa
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Projeto',
        tagIds: ['tag-1', 'tag-fantasma', 'tag-1'],
        plano: { modo: 'livre' },
        prazo: '2026-12-30',
        hoje: '2026-12-21',
        criadoEm: '2026-12-21T10:00:00.000Z',
      },
    });
    expect(ativo(estado).objetivos[0]?.tagIds).toEqual(['tag-1']);

    estado = estadoReducer(estado, {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: { idTarefa: 'tar-1', titulo: 'Tarefa solta' },
    });
    estado = estadoReducer(estado, {
      type: 'DEFINIR_TAGS_TAREFA',
      payload: { tarefaId: 'tar-1', tagIds: ['tag-1', 'tag-2', 'inexistente'] },
    });
    expect(ativo(estado).tarefas[0]?.tagIds).toEqual(['tag-1', 'tag-2']);

    // Atualizar tag reflete nome e cor, bloqueando colisão com outra tag
    const conflito = estadoReducer(estado, {
      type: 'ATUALIZAR_TAG',
      payload: { tagId: 'tag-2', nome: 'PRODUTO', cor: 'esmeralda' },
    });
    expect(conflito).toBe(estado);

    estado = estadoReducer(estado, {
      type: 'ATUALIZAR_TAG',
      payload: { tagId: 'tag-2', nome: 'Bem-estar', cor: 'esmeralda' },
    });
    expect(estado.tags[1]).toEqual({
      id: 'tag-2',
      nome: 'Bem-estar',
      cor: 'esmeralda',
    });

    // EDITAR_OBJETIVO atualiza tagIds e preserva identidade quando igual
    estado = estadoReducer(estado, {
      type: 'EDITAR_OBJETIVO',
      payload: {
        objetivoId: 'obj-1',
        titulo: 'Projeto',
        tagIds: ['tag-1', 'tag-2'],
        prazo: '2026-12-30',
        diasAtivos: [0, 1, 2, 3, 4, 5, 6],
      },
    });
    expect(ativo(estado).objetivos[0]?.tagIds).toEqual(['tag-1', 'tag-2']);

    // Excluir tag limpa de objetivos e tarefas
    estado = estadoReducer(estado, {
      type: 'EXCLUIR_TAG',
      payload: { tagId: 'tag-1' },
    });
    expect(estado.tags.map((t) => t.id)).toEqual(['tag-2']);
    expect(ativo(estado).objetivos[0]?.tagIds).toEqual(['tag-2']);
    expect(ativo(estado).tarefas[0]?.tagIds).toEqual(['tag-2']);
  });
});

describe('estadoReducer — múltiplos mapas (#90)', () => {
  it('isola objetivos, tarefas, layout (posicoes, direcoes, recolhidos) e focos entre mapas e limpa tags globalmente em todos os mapas', () => {
    let estado = criarEstadoInicial();

    // Cria tag global e objetivo no Mapa principal
    estado = estadoReducer(estado, {
      type: 'CRIAR_TAG',
      payload: { idTag: 'tag-global', nome: 'Urgente', cor: 'coral' },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-principal',
        titulo: 'Objetivo no principal',
        tagIds: ['tag-global'],
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-10',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
        criarIdTarefa: () => 'tar-principal',
      },
    });
    estado = estadoReducer(estado, {
      type: 'MOVER_NO',
      payload: { chaveNo: 'obj:obj-principal', posicao: { x: 150, y: 200 } },
    });
    estado = estadoReducer(estado, {
      type: 'ORGANIZAR_OBJETIVO',
      payload: { objetivoId: 'obj-principal', direcao: 'abaixo' },
    });
    estado = estadoReducer(estado, {
      type: 'ALTERNAR_RECOLHIMENTO_OBJETIVO',
      payload: { objetivoId: 'obj-principal' },
    });
    estado = estadoReducer(estado, {
      type: 'DEFINIR_FOCO_SEMANAL',
      payload: {
        inicioSemana: '2026-12-07',
        objetivoId: 'obj-principal',
        texto: 'Foco do mapa principal',
      },
    });
    estado = estadoReducer(estado, {
      type: 'CONCLUIR_TAREFA',
      payload: {
        tarefaId: 'tar-principal',
        concluidaEm: '2026-12-01T10:30:00.000Z',
        hoje: '2026-12-01',
        criarIdConquista: () => 'conq-principal',
      },
    });

    // Cria segundo mapa (Estudos) já ativando-o
    estado = estadoReducer(estado, {
      type: 'CRIAR_MAPA',
      payload: {
        idMapa: 'mapa-estudos',
        titulo: 'Estudos',
        descricao: 'Livros e cursos',
        cor: 'esmeralda',
        criadoEm: '2026-12-01T11:00:00.000Z',
      },
    });
    expect(estado.mapaAtivoId).toBe('mapa-estudos');
    expect(ativo(estado).objetivos).toEqual([]);
    expect(ativo(estado).tarefas).toEqual([]);
    expect(ativo(estado).mapa).toEqual({ posicoes: {} });
    expect(ativo(estado).conquistas).toEqual([]);
    expect(estado.focosSemanais['2026-12-07']).toEqual({
      objetivoId: 'obj-principal',
      texto: 'Foco do mapa principal',
    });

    // Cria objetivo no mapa Estudos usando a mesma tag global e atualiza o foco semanal global para apontar para ele
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-estudos',
        titulo: 'Ler livro',
        tagIds: ['tag-global'],
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T11:05:00.000Z',
      },
    });
    estado = estadoReducer(estado, {
      type: 'DEFINIR_FOCO_SEMANAL',
      payload: {
        inicioSemana: '2026-12-07',
        objetivoId: 'obj-estudos',
        texto: 'Foco de estudos',
      },
    });

    // Mapa principal preservou 100% do seu conteúdo, layout e conquistas; foco semanal é global
    const principal = obterMapaPorId(estado.mapas, ID_MAPA_PADRAO)!;
    const estudos = obterMapaPorId(estado.mapas, 'mapa-estudos')!;
    expect(principal.objetivos.map((o) => o.id)).toEqual(['obj-principal']);
    expect(principal.mapa.posicoes['obj:obj-principal']).toEqual({
      x: 150,
      y: 200,
    });
    expect(principal.mapa.direcoes).toEqual({ 'obj-principal': 'abaixo' });
    expect(principal.mapa.recolhidos).toEqual(['obj-principal']);
    expect(principal.conquistas.map((c) => c.id)).toContain('conq-principal');
    expect(estudos.objetivos.map((o) => o.id)).toEqual(['obj-estudos']);
    expect(estudos.mapa.recolhidos).toBeUndefined();
    expect(estudos.conquistas).toEqual([]);
    expect(estado.focosSemanais['2026-12-07']).toEqual({
      objetivoId: 'obj-estudos',
      texto: 'Foco de estudos',
    });

    // Excluir tag global limpa referências em TODOS os mapas (inclusive no inativo!)
    estado = estadoReducer(estado, {
      type: 'EXCLUIR_TAG',
      payload: { tagId: 'tag-global' },
    });
    expect(estado.tags).toEqual([]);
    expect(
      obterMapaPorId(estado.mapas, ID_MAPA_PADRAO)?.objetivos[0]?.tagIds,
    ).toEqual([]);
    expect(
      obterMapaPorId(estado.mapas, 'mapa-estudos')?.objetivos[0]?.tagIds,
    ).toEqual([]);

    // Renomear e selecionar de volta
    estado = estadoReducer(estado, {
      type: 'ATUALIZAR_MAPA',
      payload: {
        mapaId: 'mapa-estudos',
        titulo: 'Estudos 2026',
        cor: 'indigo',
        atualizadoEm: '2026-12-02T10:00:00.000Z',
      },
    });
    expect(obterMapaPorId(estado.mapas, 'mapa-estudos')).toMatchObject({
      titulo: 'Estudos 2026',
      cor: 'indigo',
    });

    estado = estadoReducer(estado, {
      type: 'SELECIONAR_MAPA',
      payload: { mapaId: ID_MAPA_PADRAO },
    });
    expect(estado.mapaAtivoId).toBe(ID_MAPA_PADRAO);
    expect(ativo(estado).objetivos.map((o) => o.id)).toEqual(['obj-principal']);

    // Excluir todos os mapas não quebra o reducer: ações de conteúdo viram no-op seguro
    estado = estadoReducer(estado, {
      type: 'EXCLUIR_MAPA',
      payload: { mapaId: 'mapa-estudos' },
    });
    estado = estadoReducer(estado, {
      type: 'EXCLUIR_MAPA',
      payload: { mapaId: ID_MAPA_PADRAO },
    });
    expect(estado.mapas).toEqual([]);
    expect(estado.mapaAtivoId).toBeNull();

    const aposNoOp = estadoReducer(estado, {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: { idTarefa: 't-fantasma', titulo: 'Sem mapa' },
    });
    expect(aposNoOp).toBe(estado);
  });
});

describe('estadoReducer — EXCLUIR_ITENS_EM_LOTE (#87)', () => {
  it('exclui objetivos e tarefas em uma única transição atômica preservando todas as invariantes', () => {
    const inicial = criarEstadoComConteudo({
      objetivos: [
        {
          id: 'meta-1',
          titulo: 'Meta Principal',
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
          criadoEm: '2026-12-01T10:00:00.000Z',
        },
        {
          id: 'obj-apagar',
          titulo: 'Objetivo Apagar',
          paiId: 'meta-1',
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
          prazo: '2026-12-20',
          diasAtivos: [0, 1, 2, 3, 4, 5, 6],
          status: 'ativo',
          criadoEm: '2026-12-01T10:01:00.000Z',
        },
        {
          id: 'obj-filho-mantido',
          titulo: 'Filho Mantido',
          paiId: 'meta-1',
          bloqueadoPorIds: ['obj-apagar'],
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
          prazo: '2026-12-25',
          diasAtivos: [0, 1, 2, 3, 4, 5, 6],
          status: 'ativo',
          criadoEm: '2026-12-01T10:02:00.000Z',
        },
      ],
      tarefas: [
        {
          id: 't-do-apagar-1',
          objetivoId: 'obj-apagar',
          bloqueadaPorIds: [],
          unidade: 1,
          parte: 1,
          titulo: 'Tarefa 1 de Apagar',
          dataPlanejada: '2026-12-10',
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
        {
          id: 't-do-apagar-2',
          objetivoId: 'obj-apagar',
          bloqueadaPorIds: ['t-do-apagar-1'],
          unidade: 2,
          parte: 1,
          titulo: 'Tarefa 2 de Apagar',
          dataPlanejada: '2026-12-11',
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
        {
          id: 't-mantida-feita',
          objetivoId: 'obj-filho-mantido',
          bloqueadaPorIds: ['t-do-apagar-1'],
          unidade: 1,
          parte: 1,
          titulo: 'Feita Mantida',
          dataPlanejada: '2026-12-10',
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'feita',
          concluidaEm: '2026-12-10T12:00:00.000Z',
        },
        {
          id: 't-mantida-pendente',
          objetivoId: 'obj-filho-mantido',
          bloqueadaPorIds: ['t-solta'],
          unidade: 2,
          parte: 1,
          titulo: 'Pendente Selecionada',
          dataPlanejada: '2026-12-12',
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
        {
          id: 't-solta',
          objetivoId: null,
          bloqueadaPorIds: [],
          unidade: null,
          parte: null,
          titulo: 'Tarefa Solta',
          dataPlanejada: null,
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
      ],
      conquistas: [
        {
          id: 'conq-meta',
          tipo: 'marco',
          objetivoId: 'meta-1',
          marco: 25,
          em: '2026-12-10',
          reflexao: null,
        },
        {
          id: 'conq-mantido',
          tipo: 'marco',
          objetivoId: 'obj-filho-mantido',
          marco: 50,
          em: '2026-12-10',
          reflexao: null,
        },
      ],
      mapa: {
        posicoes: {
          'obj:meta-1': { x: 0, y: 0 },
          'obj:obj-apagar': { x: 200, y: 0 },
          'obj:obj-filho-mantido': { x: 200, y: 200 },
          'tar:t-do-apagar-1': { x: 400, y: 0 },
          'tar:t-do-apagar-2': { x: 600, y: 0 },
          'tar:t-mantida-feita': { x: 400, y: 200 },
          'tar:t-mantida-pendente': { x: 600, y: 200 },
          'tar:t-solta': { x: 0, y: 400 },
        },
        direcoes: {
          'meta-1': 'abaixo',
          'obj-apagar': 'esquerda',
          'obj-filho-mantido': 'grade',
        },
        recolhidos: ['meta-1', 'obj-apagar', 'obj-filho-mantido'],
      },
    });

    // Seleciona meta-1, obj-apagar, uma tarefa já vinculada a obj-apagar (sobreposição),
    // a única tarefa pendente de obj-filho-mantido e a tarefa solta
    const inicialComFocos: EstadoApp = {
      ...inicial,
      focosSemanais: {
        '2026-12-07': { objetivoId: 'meta-1', texto: 'Manter texto' },
        '2026-12-14': { objetivoId: 'obj-apagar', texto: null },
        '2026-12-21': { objetivoId: 'obj-filho-mantido', texto: 'Foco vivo' },
      },
    };
    const proximo = estadoReducer(inicialComFocos, {
      type: 'EXCLUIR_ITENS_EM_LOTE',
      payload: {
        objetivoIds: ['meta-1', 'obj-apagar'],
        tarefaIds: ['t-do-apagar-1', 't-mantida-pendente', 't-solta'],
      },
    });

    // Sobra apenas obj-filho-mantido, solto (paiId: null), sem bloqueios órfãos e concluído (só restou t-mantida-feita)
    const conteudoProximo = ativo(proximo);
    expect(conteudoProximo.objetivos).toHaveLength(1);
    expect(conteudoProximo.objetivos[0]).toMatchObject({
      id: 'obj-filho-mantido',
      paiId: null,
      bloqueadoPorIds: [],
      status: 'concluido',
    });

    // Sobra apenas t-mantida-feita sem bloqueio órfão
    expect(conteudoProximo.tarefas.map((t) => t.id)).toEqual([
      't-mantida-feita',
    ]);
    expect(conteudoProximo.tarefas[0]?.bloqueadaPorIds).toEqual([]);

    // Posições, direções e recolhidos limpos
    expect(Object.keys(conteudoProximo.mapa.posicoes).sort()).toEqual([
      'obj:obj-filho-mantido',
      'tar:t-mantida-feita',
    ]);
    expect(conteudoProximo.mapa.direcoes).toEqual({
      'obj-filho-mantido': 'grade',
    });
    expect(conteudoProximo.mapa.recolhidos).toEqual(['obj-filho-mantido']);

    // Focos semanais e conquistas limpos
    expect(proximo.focosSemanais).toEqual({
      '2026-12-07': { objetivoId: null, texto: 'Manter texto' },
      '2026-12-21': { objetivoId: 'obj-filho-mantido', texto: 'Foco vivo' },
    });
    expect(conteudoProximo.conquistas.map((c) => c.id)).toEqual([
      'conq-mantido',
    ]);
  });

  it('retorna a mesma referência de estado quando não há nenhum item válido para excluir', () => {
    const base = criarEstadoInicial();
    expect(
      estadoReducer(base, {
        type: 'EXCLUIR_ITENS_EM_LOTE',
        payload: { objetivoIds: [], tarefaIds: [] },
      }),
    ).toBe(base);
    expect(
      estadoReducer(base, {
        type: 'EXCLUIR_ITENS_EM_LOTE',
        payload: { objetivoIds: ['nao-existe'], tarefaIds: ['tampouco'] },
      }),
    ).toBe(base);
  });

  it('atualiza meta pai restante para concluída quando objetivo filho pendente é excluído em lote', () => {
    const inicial = criarEstadoComConteudo({
      objetivos: [
        {
          id: 'meta-1',
          titulo: 'Meta',
          paiId: null,
          bloqueadoPorIds: [],
          prioridade: 'media',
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
          criadoEm: '2026-12-01T10:00:00.000Z',
        },
        {
          id: 'filho-feito',
          titulo: 'Filho Feito',
          paiId: 'meta-1',
          bloqueadoPorIds: [],
          prioridade: 'media',
          cor: null,
          tagIds: [],
          recompensa: null,
          link: null,
          iconeDataUrl: null,
          nomeUnidade: 'Tarefa',
          primeiraUnidade: 1,
          ultimaUnidade: 1,
          tarefasPorUnidade: 1,
          prazo: '2026-12-20',
          diasAtivos: [0, 1, 2, 3, 4, 5, 6],
          status: 'concluido',
          criadoEm: '2026-12-01T10:01:00.000Z',
        },
        {
          id: 'filho-pendente',
          titulo: 'Filho Pendente',
          paiId: 'meta-1',
          bloqueadoPorIds: [],
          prioridade: 'media',
          cor: null,
          tagIds: [],
          recompensa: null,
          link: null,
          iconeDataUrl: null,
          nomeUnidade: 'Tarefa',
          primeiraUnidade: 1,
          ultimaUnidade: 1,
          tarefasPorUnidade: 1,
          prazo: '2026-12-20',
          diasAtivos: [0, 1, 2, 3, 4, 5, 6],
          status: 'ativo',
          criadoEm: '2026-12-01T10:02:00.000Z',
        },
      ],
      tarefas: [
        {
          id: 't-feita',
          objetivoId: 'filho-feito',
          bloqueadaPorIds: [],
          unidade: 1,
          parte: 1,
          titulo: 'Feita',
          dataPlanejada: '2026-12-10',
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'feita',
          concluidaEm: '2026-12-10T10:00:00.000Z',
        },
        {
          id: 't-pend',
          objetivoId: 'filho-pendente',
          bloqueadaPorIds: [],
          unidade: 1,
          parte: 1,
          titulo: 'Pendente',
          dataPlanejada: '2026-12-11',
          prioridade: 'media',
          tagIds: [],
          link: null,
          iconeDataUrl: null,
          status: 'pendente',
          concluidaEm: null,
        },
      ],
    });

    const proximo = estadoReducer(inicial, {
      type: 'EXCLUIR_ITENS_EM_LOTE',
      payload: { objetivoIds: ['filho-pendente'], tarefaIds: [] },
    });

    expect(ativo(proximo).objetivos.find((o) => o.id === 'meta-1')?.status).toBe(
      'concluido',
    );
  });

  describe('links entre mapas (#91)', () => {
    it('adiciona, atualiza e remove link de mapa respeitando DAG sem excluir mapa alvo', () => {
      let estado = estadoReducer(criarEstadoInicial(), {
        type: 'CRIAR_MAPA',
        payload: {
          idMapa: 'mapa-backend',
          titulo: 'Backend',
          criadoEm: '2026-12-01T10:00:00.000Z',
          ativar: false,
        },
      });
      estado = estadoReducer(estado, {
        type: 'CRIAR_OBJETIVO',
        payload: {
          idObjetivo: 'obj-infra',
          titulo: 'Infra',
          plano: { modo: 'livre' },
          prazo: '2026-12-30',
          hoje: '2026-12-01',
          criadoEm: '2026-12-01T10:00:00.000Z',
        },
      });

      // Impede auto-link
      expect(
        estadoReducer(estado, {
          type: 'ADICIONAR_LINK_MAPA',
          payload: {
            idLink: 'lnk-self',
            mapaOrigemId: ID_MAPA_PADRAO,
            mapaDestinoId: ID_MAPA_PADRAO,
          },
        }),
      ).toBe(estado);

      // Adiciona link conectado ao objetivo
      const comLink = estadoReducer(estado, {
        type: 'ADICIONAR_LINK_MAPA',
        payload: {
          idLink: 'lnk-1',
          mapaOrigemId: ID_MAPA_PADRAO,
          mapaDestinoId: 'mapa-backend',
          objetivoId: 'obj-infra',
          rotulo: '  Serviços Backend  ',
          posicao: { x: 420, y: 120 },
        },
      });

      expect(ativo(comLink).linksMapas).toEqual([
        {
          id: 'lnk-1',
          mapaDestinoId: 'mapa-backend',
          objetivoId: 'obj-infra',
          rotulo: 'Serviços Backend',
        },
      ]);
      expect(ativo(comLink).mapa.posicoes['lnk:lnk-1']).toEqual({
        x: 420,
        y: 120,
      });

      // Impede ciclo reverso (mapa-backend → mapa-principal)
      expect(
        estadoReducer(comLink, {
          type: 'ADICIONAR_LINK_MAPA',
          payload: {
            idLink: 'lnk-ciclo',
            mapaOrigemId: 'mapa-backend',
            mapaDestinoId: ID_MAPA_PADRAO,
          },
        }),
      ).toBe(comLink);

      // Atualiza rótulo e desvincula do objetivo
      const atualizado = estadoReducer(comLink, {
        type: 'ATUALIZAR_LINK_MAPA',
        payload: {
          mapaOrigemId: ID_MAPA_PADRAO,
          linkId: 'lnk-1',
          objetivoId: null,
          rotulo: null,
        },
      });
      expect(ativo(atualizado).linksMapas[0]).toEqual({
        id: 'lnk-1',
        mapaDestinoId: 'mapa-backend',
        objetivoId: null,
        rotulo: null,
      });

      // Remove o link sem excluir o mapa destino
      const semLink = estadoReducer(atualizado, {
        type: 'REMOVER_LINKS_MAPAS',
        payload: {
          mapaOrigemId: ID_MAPA_PADRAO,
          linkIds: ['lnk-1'],
        },
      });
      expect(ativo(semLink).linksMapas).toEqual([]);
      expect(ativo(semLink).mapa.posicoes['lnk:lnk-1']).toBeUndefined();
      expect(semLink.mapas.some((m) => m.id === 'mapa-backend')).toBe(true);
    });

    it('cria novo mapa já linkado em uma única ação mantendo o mapa de origem ativo', () => {
      const inicial = criarEstadoInicial();
      const proximo = estadoReducer(inicial, {
        type: 'CRIAR_E_LINKAR_MAPA',
        payload: {
          idMapa: 'sub-estudos',
          idLink: 'lnk-estudos',
          mapaOrigemId: ID_MAPA_PADRAO,
          titulo: 'Estudos',
          cor: 'ciano',
          icone: 'estudos',
          criadoEm: '2026-12-01T10:00:00.000Z',
        },
      });

      expect(proximo.mapaAtivoId).toBe(ID_MAPA_PADRAO);
      expect(proximo.mapas.map((m) => m.id)).toEqual([
        ID_MAPA_PADRAO,
        'sub-estudos',
      ]);
      expect(ativo(proximo).linksMapas).toEqual([
        {
          id: 'lnk-estudos',
          mapaDestinoId: 'sub-estudos',
          objetivoId: null,
          rotulo: null,
        },
      ]);
      expect(ativo(proximo).mapa.posicoes['lnk:lnk-estudos']).toBeDefined();
    });

    it('desvincula objetivoId do link ao excluir o objetivo sem remover o portal do mapa', () => {
      let estado = estadoReducer(criarEstadoInicial(), {
        type: 'CRIAR_MAPA',
        payload: {
          idMapa: 'sub-1',
          titulo: 'Submapa',
          criadoEm: '2026-12-01T10:00:00.000Z',
          ativar: false,
        },
      });
      estado = estadoReducer(estado, {
        type: 'CRIAR_OBJETIVO',
        payload: {
          idObjetivo: 'obj-1',
          titulo: 'Meta',
          plano: { modo: 'livre' },
          prazo: '2026-12-30',
          hoje: '2026-12-01',
          criadoEm: '2026-12-01T10:00:00.000Z',
        },
      });
      estado = estadoReducer(estado, {
        type: 'ADICIONAR_LINK_MAPA',
        payload: {
          idLink: 'lnk-1',
          mapaOrigemId: ID_MAPA_PADRAO,
          mapaDestinoId: 'sub-1',
          objetivoId: 'obj-1',
        },
      });

      const aposExcluirObj = estadoReducer(estado, {
        type: 'EXCLUIR_OBJETIVO',
        payload: { objetivoId: 'obj-1' },
      });

      expect(ativo(aposExcluirObj).linksMapas).toEqual([
        {
          id: 'lnk-1',
          mapaDestinoId: 'sub-1',
          objetivoId: null,
          rotulo: null,
        },
      ]);
    });
  });
});

describe('estadoReducer — operações multimapa e limite diário global (#92)', () => {
  it('atualiza tarefa de um mapa inativo (concluir, reabrir, reagendar), limpa foco ao excluir mapa e aplica limite diário entre mapas', () => {
    let estado = criarEstadoInicial(2);

    // Mapa principal com 1 tarefa em 2026-12-08
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-principal',
        titulo: 'Objetivo Trabalho',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-08',
        hoje: '2026-12-08',
        criadoEm: '2026-12-01T09:00:00.000Z',
        criarIdTarefa: () => 'tar-principal-1',
      },
    });

    // Cria segundo mapa (fica ativo) com 1 tarefa em 2026-12-08 e 1 em 2026-12-09
    estado = estadoReducer(estado, {
      type: 'CRIAR_MAPA',
      payload: {
        idMapa: 'mapa-estudos',
        titulo: 'Estudos',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-estudos',
        titulo: 'Objetivo Estudos',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-12-09',
        hoje: '2026-12-08',
        criadoEm: '2026-12-01T10:05:00.000Z',
        criarIdTarefa: (() => {
          let i = 0;
          return () => `tar-estudos-${++i}`;
        })(),
      },
    });

    // Agora 2026-12-08 tem 2 tarefas (1 em Trabalho + 1 em Estudos) == limite 2.
    // Tentar mover tar-estudos-2 para 2026-12-08 deve ser bloqueado pelo limite global!
    const bloqueado = estadoReducer(estado, {
      type: 'DEFINIR_DATA_PLANEJADA_TAREFA',
      payload: {
        tarefaId: 'tar-estudos-2',
        dataPlanejada: '2026-12-08',
      },
    });
    expect(bloqueado).toBe(estado);

    // Concluir tar-principal-1 (que está no mapa INATIVO!) atualiza o mapa principal sem trocar mapaAtivoId
    const aposConcluirInativo = estadoReducer(estado, {
      type: 'CONCLUIR_TAREFA',
      payload: {
        tarefaId: 'tar-principal-1',
        concluidaEm: '2026-12-08T12:00:00.000Z',
        hoje: '2026-12-08',
      },
    });
    expect(aposConcluirInativo.mapaAtivoId).toBe('mapa-estudos');
    expect(
      obterMapaPorId(aposConcluirInativo.mapas, ID_MAPA_PADRAO)?.tarefas[0]
        ?.status,
    ).toBe('feita');

    // Agora que tar-principal-1 foi concluída, 2026-12-08 tem só 1 pendente -> mover tar-estudos-2 para 2026-12-08 passa!
    const aposReagendar = estadoReducer(aposConcluirInativo, {
      type: 'DEFINIR_DATA_PLANEJADA_TAREFA',
      payload: {
        tarefaId: 'tar-estudos-2',
        dataPlanejada: '2026-12-08',
      },
    });
    expect(
      obterMapaPorId(aposReagendar.mapas, 'mapa-estudos')?.tarefas.find(
        (t) => t.id === 'tar-estudos-2',
      )?.dataPlanejada,
    ).toBe('2026-12-08');

    // Reabrir tar-principal-1 no mapa inativo também funciona
    const aposReabrir = estadoReducer(aposReagendar, {
      type: 'REABRIR_TAREFA',
      payload: { tarefaId: 'tar-principal-1' },
    });
    expect(
      obterMapaPorId(aposReabrir.mapas, ID_MAPA_PADRAO)?.tarefas[0]?.status,
    ).toBe('pendente');

    // Foco semanal global pode apontar para objetivo do mapa inativo e limpa ao excluir esse mapa
    const comFocoGlobal = estadoReducer(aposReabrir, {
      type: 'DEFINIR_FOCO_SEMANAL',
      payload: {
        inicioSemana: '2026-12-07',
        objetivoId: 'obj-principal',
        texto: 'Foco global no Trabalho',
      },
    });
    expect(comFocoGlobal.focosSemanais['2026-12-07']).toEqual({
      objetivoId: 'obj-principal',
      texto: 'Foco global no Trabalho',
    });

    const aposExcluirMapa = estadoReducer(comFocoGlobal, {
      type: 'EXCLUIR_MAPA',
      payload: { mapaId: ID_MAPA_PADRAO },
    });
    expect(aposExcluirMapa.focosSemanais['2026-12-07']).toEqual({
      objetivoId: null,
      texto: 'Foco global no Trabalho',
    });
  });

  it('replaneja atrasadas em todos os mapas (ou em um mapa filtrado) respeitando o limite diário global (#92)', () => {
    let estado = criarEstadoInicial(1);
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-a',
        titulo: 'Obj A',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-08',
        hoje: '2026-12-06',
        criadoEm: '2026-12-01T09:00:00.000Z',
        criarIdTarefa: () => 't-a',
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_MAPA',
      payload: {
        idMapa: 'mapa-b',
        titulo: 'Mapa B',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-b',
        titulo: 'Obj B',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-08',
        hoje: '2026-12-07',
        criadoEm: '2026-12-01T10:05:00.000Z',
        criarIdTarefa: () => 't-b',
      },
    });

    // Com limite 1 e escopo unificado (null), apenas o primeiro mapa consegue ocupar 2026-12-08
    const replanejado = estadoReducer(estado, {
      type: 'REPLANEJAR_ATRASADAS',
      payload: { hoje: '2026-12-08', escopoMapaId: null },
    });
    expect(
      obterMapaPorId(replanejado.mapas, ID_MAPA_PADRAO)?.tarefas[0]
        ?.dataPlanejada,
    ).toBe('2026-12-08');
    expect(
      obterMapaPorId(replanejado.mapas, 'mapa-b')?.tarefas[0]?.dataPlanejada,
    ).toBe('2026-12-07');
  });
});
