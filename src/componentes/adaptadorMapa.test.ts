import { describe, expect, it } from 'vitest';
import { criarEstadoInicial } from '../dados/armazenamento';
import { estadoReducer } from '../estado/reducer';
import {
  classificarNosSelecionados,
  construirElementosMapa,
  extrairDependenciaDaAresta,
  extrairFilhoIdDaArestaHierarquia,
  extrairLinkMapaIdDaAresta,
  extrairTarefaIdDaAresta,
  HANDLE_LINK_ENTRADA_ESQUERDA,
  HANDLE_META_ENTRADA,
  HANDLE_META_ENTRADA_BAIXO,
  HANDLE_META_ENTRADA_DIREITA,
  HANDLE_META_ENTRADA_TOPO,
  HANDLE_OBJETIVO_SAIDA,
  HANDLE_OBJETIVO_SAIDA_ABAIXO,
  HANDLE_OBJETIVO_SAIDA_ACIMA,
  HANDLE_OBJETIVO_SAIDA_ESQUERDA,
  HANDLE_TAREFA_ENTRADA_BAIXO,
  HANDLE_TAREFA_ENTRADA_DIREITA,
  HANDLE_TAREFA_ENTRADA_ESQUERDA,
  HANDLE_TAREFA_ENTRADA_TOPO,
  HANDLE_TAREFA_SAIDA_BAIXO,
  HANDLE_TAREFA_SAIDA_DIREITA,
  interpretarConexaoHierarquia,
  interpretarConexaoLinkMapaObjetivo,
  interpretarConexaoTarefaObjetivo,
  ordenarChavesPorDistanciaDaOrigem,
} from './adaptadorMapa';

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
      nosSelecionados: new Set(),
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
      nosSelecionados: new Set(),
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

  it('renderiza tarefas soltas sem arestas e destaca a aresta selecionada', () => {
    const comObjetivo = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Livro',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-01',
        hoje: '2026-11-30',
        criadoEm: '2026-11-30T10:00:00.000Z',
        criarIdTarefa: () => 'tar-ligada',
      },
    });
    const comSolta = estadoReducer(comObjetivo, {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: {
        idTarefa: 'tar-solta',
        titulo: 'Ideia avulsa',
        posicao: { x: 450, y: 210 },
      },
    });

    const { nodes, edges } = construirElementosMapa({
      estado: comSolta,
      hoje: '2026-11-30',
      posicoesArrasto: {},
      nosSelecionados: new Set(),
      arestaSelecionadaId: 'aresta:obj:obj-1->tar:tar-ligada',
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    expect(nodes).toHaveLength(3);
    expect(nodes.find((no) => no.id === 'tar:tar-solta')?.position).toEqual({
      x: 450,
      y: 210,
    });
    expect(edges).toHaveLength(1);
    expect(edges[0]).toMatchObject({
      id: 'aresta:obj:obj-1->tar:tar-ligada',
      selected: true,
      style: {
        stroke: 'var(--focus)',
      },
    });
  });

  it('destaca múltiplos objetivos e tarefas simultaneamente quando informados em nosSelecionados', () => {
    let seq = 0;
    const comObjetivo = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Objetivo 1',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-12-02',
        hoje: '2026-11-30',
        criadoEm: '2026-11-30T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });

    const { nodes } = construirElementosMapa({
      estado: comObjetivo,
      hoje: '2026-11-30',
      posicoesArrasto: {},
      nosSelecionados: new Set(['obj:obj-1', 'tar:tar-2']),
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    const selecionados = nodes
      .filter((no) => no.selected)
      .map((no) => no.id)
      .sort();
    expect(selecionados).toEqual(['obj:obj-1', 'tar:tar-2']);

    const noObj = nodes.find((no) => no.id === 'obj:obj-1');
    const noTar1 = nodes.find((no) => no.id === 'tar:tar-1');
    const noTar2 = nodes.find((no) => no.id === 'tar:tar-2');
    expect(noObj?.type === 'objetivo' && noObj.data.selecionado).toBe(true);
    expect(noTar1?.type === 'tarefa' && noTar1.data.selecionada).toBe(false);
    expect(noTar2?.type === 'tarefa' && noTar2.data.selecionada).toBe(true);
  });

  it('deriva a urgencia de cada objetivo ativo e urgencia agregada em Meta pai sem tarefas diretas (#10, #46)', () => {
    let seq = 0;
    let estado = estadoReducer(criarEstadoInicial(6), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'meta-carreira',
        titulo: 'Carreira',
        prioridade: 'alta',
        plano: { modo: 'livre' },
        prazo: '2026-12-03',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T09:50:00.000Z',
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-alta',
        titulo: 'Objetivo Alta',
        paiId: 'meta-carreira',
        prioridade: 'alta',
        plano: { modo: 'quantidade', quantidadeTarefas: 9 },
        prazo: '2026-12-03',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });

    const { nodes } = construirElementosMapa({
      estado,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      nosSelecionados: new Set(),
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    const noMeta = nodes.find((no) => no.id === 'obj:meta-carreira');
    const noObj = nodes.find((no) => no.id === 'obj:obj-alta');
    expect(noMeta?.type === 'objetivo' && noMeta.data.urgencia).toBe('alta');
    expect(noObj?.type === 'objetivo' && noObj.data.urgencia).toBe('alta');
  });

  it('deriva aresta meta -> objetivo, progresso agregado, tarefas restantes e ritmo necessario (#11)', () => {
    let seq = 0;
    const comMeta = estadoReducer(criarEstadoInicial(6), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'carreira',
        titulo: 'Carreira',
        plano: { modo: 'livre' },
        prazo: '2026-12-06',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T09:00:00.000Z',
      },
    });
    const comA = estadoReducer(comMeta, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'A',
        titulo: 'Objetivo A',
        paiId: 'carreira',
        plano: { modo: 'quantidade', quantidadeTarefas: 12 },
        prazo: '2026-12-06',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T09:05:00.000Z',
        criarIdTarefa: () => `tar-a-${++seq}`,
      },
    });
    const comB = estadoReducer(comA, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'B',
        titulo: 'Objetivo B',
        paiId: 'carreira',
        plano: { modo: 'quantidade', quantidadeTarefas: 4 },
        prazo: '2026-12-06',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T09:10:00.000Z',
        criarIdTarefa: () => `tar-b-${++seq}`,
      },
    });
    const comFeitas = estadoReducer(comB, {
      type: 'CONCLUIR_TAREFAS',
      payload: {
        tarefaIds: ['tar-b-13', 'tar-b-14', 'tar-b-15', 'tar-b-16'],
        concluidaEm: '2026-12-01T11:00:00.000Z',
      },
    });

    const { nodes, edges } = construirElementosMapa({
      estado: comFeitas,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      nosSelecionados: new Set(),
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    const noCarreira = nodes.find((no) => no.id === 'obj:carreira');
    const noA = nodes.find((no) => no.id === 'obj:A');
    expect(noCarreira?.type === 'objetivo' && noCarreira.data.progresso).toEqual(
      { feitos: 4, total: 16, percentual: 25 },
    );
    expect(
      noCarreira?.type === 'objetivo' && noCarreira.data.tarefasRestantes,
    ).toBe(12);
    expect(noCarreira?.type === 'objetivo' && noCarreira.data.ritmo.ritmo).toBe(
      2,
    );
    expect(
      noCarreira?.type === 'objetivo' && noCarreira.data.quantidadeFilhos,
    ).toBe(2);
    expect(noA?.type === 'objetivo' && noA.data.ritmo.ritmo).toBe(2);

    const arestasHierarquia = edges.filter(
      (aresta) =>
        aresta.source === 'obj:carreira' &&
        (aresta.target === 'obj:A' || aresta.target === 'obj:B'),
    );
    expect(arestasHierarquia).toHaveLength(2);
  });

  it('roteia arestas objetivo -> tarefa pelos 4 lados conforme a posição relativa real dos nós (#33)', () => {
    let seq = 0;
    const base = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Objetivo 1',
        plano: { modo: 'quantidade', quantidadeTarefas: 4 },
        prazo: '2026-12-04',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
        criarIdTarefa: () => `t${++seq}`,
      },
    });
    const estado = estadoReducer(base, {
      type: 'MOVER_NOS',
      payload: {
        posicoes: {
          'obj:obj-1': { x: 100, y: 200 },
          'tar:t1': { x: 420, y: 294 }, // direita
          'tar:t2': { x: 132, y: 520 }, // abaixo
          'tar:t3': { x: -160, y: 294 }, // esquerda
          'tar:t4': { x: 132, y: 68 }, // acima
        },
      },
    });

    const { edges } = construirElementosMapa({
      estado,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      nosSelecionados: new Set(),
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    const porAlvo = new Map(edges.map((e) => [e.target, e]));
    expect(porAlvo.get('tar:t1')).toMatchObject({
      sourceHandle: HANDLE_OBJETIVO_SAIDA,
      targetHandle: HANDLE_TAREFA_ENTRADA_ESQUERDA,
    });
    expect(porAlvo.get('tar:t2')).toMatchObject({
      sourceHandle: HANDLE_OBJETIVO_SAIDA_ABAIXO,
      targetHandle: HANDLE_TAREFA_ENTRADA_TOPO,
    });
    expect(porAlvo.get('tar:t3')).toMatchObject({
      sourceHandle: HANDLE_OBJETIVO_SAIDA_ESQUERDA,
      targetHandle: HANDLE_TAREFA_ENTRADA_DIREITA,
    });
    expect(porAlvo.get('tar:t4')).toMatchObject({
      sourceHandle: HANDLE_OBJETIVO_SAIDA_ACIMA,
      targetHandle: HANDLE_TAREFA_ENTRADA_BAIXO,
    });
  });

  it('roteia arestas meta -> objetivo filho pelos 4 lados conforme a posição relativa real dos nós', () => {
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'meta',
        titulo: 'Meta',
        plano: { modo: 'livre' },
        prazo: '2026-12-10',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });
    for (const id of ['f-dir', 'f-abaixo', 'f-esq', 'f-acima']) {
      estado = estadoReducer(estado, {
        type: 'CRIAR_OBJETIVO',
        payload: {
          idObjetivo: id,
          titulo: id,
          paiId: 'meta',
          plano: { modo: 'livre' },
          prazo: '2026-12-10',
          hoje: '2026-12-01',
          criadoEm: '2026-12-01T10:01:00.000Z',
        },
      });
    }
    estado = estadoReducer(estado, {
      type: 'MOVER_NOS',
      payload: {
        posicoes: {
          'obj:meta': { x: 100, y: 200 },
          'obj:f-dir': { x: 420, y: 200 },
          'obj:f-abaixo': { x: 100, y: 520 },
          'obj:f-esq': { x: -220, y: 200 },
          'obj:f-acima': { x: 100, y: -120 },
        },
      },
    });

    const { edges } = construirElementosMapa({
      estado,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      nosSelecionados: new Set(),
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    const porAlvo = new Map(edges.map((e) => [e.target, e]));
    expect(porAlvo.get('obj:f-dir')).toMatchObject({
      sourceHandle: HANDLE_OBJETIVO_SAIDA,
      targetHandle: HANDLE_META_ENTRADA,
    });
    expect(porAlvo.get('obj:f-abaixo')).toMatchObject({
      sourceHandle: HANDLE_OBJETIVO_SAIDA_ABAIXO,
      targetHandle: HANDLE_META_ENTRADA_TOPO,
    });
    expect(porAlvo.get('obj:f-esq')).toMatchObject({
      sourceHandle: HANDLE_OBJETIVO_SAIDA_ESQUERDA,
      targetHandle: HANDLE_META_ENTRADA_DIREITA,
    });
    expect(porAlvo.get('obj:f-acima')).toMatchObject({
      sourceHandle: HANDLE_OBJETIVO_SAIDA_ACIMA,
      targetHandle: HANDLE_META_ENTRADA_BAIXO,
    });
  });

  it('oculta tarefas e arestas do objetivo recolhido preservando demais objetivos, tarefas soltas e posições salvas ao expandir (#34)', () => {
    let seq = 0;
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-a',
        titulo: 'Objetivo A',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-12-03',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-b',
        titulo: 'Objetivo B',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-03',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:01:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: {
        idTarefa: 'solta-1',
        titulo: 'Tarefa solta',
        posicao: { x: 720, y: 180 },
      },
    });
    estado = estadoReducer(estado, {
      type: 'MOVER_NOS',
      payload: {
        posicoes: {
          'tar:tar-1': { x: 510, y: 42 },
          'tar:tar-2': { x: 750, y: 128 },
        },
      },
    });

    const recolhido = estadoReducer(estado, {
      type: 'ALTERNAR_RECOLHIMENTO_OBJETIVO',
      payload: { objetivoId: 'obj-a' },
    });

    const elementosRecolhido = construirElementosMapa({
      estado: recolhido,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      nosSelecionados: new Set(),
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    expect(elementosRecolhido.nodes.map((n) => n.id).sort()).toEqual([
      'obj:obj-a',
      'obj:obj-b',
      'tar:solta-1',
      'tar:tar-3',
    ]);
    expect(elementosRecolhido.edges.map((e) => e.id)).toEqual([
      'aresta:obj:obj-b->tar:tar-3',
    ]);

    const noObjA = elementosRecolhido.nodes.find((n) => n.id === 'obj:obj-a');
    expect(noObjA?.type === 'objetivo' && noObjA.data.recolhido).toBe(true);
    expect(
      noObjA?.type === 'objetivo' && noObjA.data.quantidadeTarefasSubarvore,
    ).toBe(2);

    const expandido = estadoReducer(recolhido, {
      type: 'ALTERNAR_RECOLHIMENTO_OBJETIVO',
      payload: { objetivoId: 'obj-a' },
    });

    const elementosExpandido = construirElementosMapa({
      estado: expandido,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      nosSelecionados: new Set(),
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    expect(elementosExpandido.nodes).toHaveLength(6);
    expect(elementosExpandido.edges).toHaveLength(3);
    expect(
      elementosExpandido.nodes.find((n) => n.id === 'tar:tar-1')?.position,
    ).toEqual({ x: 510, y: 42 });
    expect(
      elementosExpandido.nodes.find((n) => n.id === 'tar:tar-2')?.position,
    ).toEqual({ x: 750, y: 128 });
  });

  it('oculta toda a subárvore de uma Meta pai recolhida e restaura estado individual dos filhos ao expandir (#34)', () => {
    let seq = 0;
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'meta',
        titulo: 'Carreira',
        plano: { modo: 'livre' },
        prazo: '2026-12-10',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'f1',
        titulo: 'Objetivo 1',
        paiId: 'meta',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-12-10',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:01:00.000Z',
        criarIdTarefa: () => `t-${++seq}`,
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'f2',
        titulo: 'Objetivo 2',
        paiId: 'meta',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-10',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:02:00.000Z',
        criarIdTarefa: () => `t-${++seq}`,
      },
    });

    // Recolhe f1, depois recolhe meta
    estado = estadoReducer(estado, {
      type: 'ALTERNAR_RECOLHIMENTO_OBJETIVO',
      payload: { objetivoId: 'f1' },
    });
    estado = estadoReducer(estado, {
      type: 'ALTERNAR_RECOLHIMENTO_OBJETIVO',
      payload: { objetivoId: 'meta' },
    });

    const comMetaRecolhida = construirElementosMapa({
      estado,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      nosSelecionados: new Set(),
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    expect(comMetaRecolhida.nodes.map((n) => n.id)).toEqual(['obj:meta']);
    expect(comMetaRecolhida.edges).toEqual([]);
    const noMeta = comMetaRecolhida.nodes[0];
    expect(
      noMeta?.type === 'objetivo' && {
        recolhido: noMeta.data.recolhido,
        objetivos: noMeta.data.quantidadeObjetivosDescendentes,
        tarefas: noMeta.data.quantidadeTarefasSubarvore,
      },
    ).toEqual({ recolhido: true, objetivos: 2, tarefas: 3 });

    // Expande meta: f1 continua recolhido, f2 aparece com sua tarefa t-3
    const comMetaExpandida = estadoReducer(estado, {
      type: 'ALTERNAR_RECOLHIMENTO_OBJETIVO',
      payload: { objetivoId: 'meta' },
    });
    const elementosExpandida = construirElementosMapa({
      estado: comMetaExpandida,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      nosSelecionados: new Set(),
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    expect(elementosExpandida.nodes.map((n) => n.id).sort()).toEqual([
      'obj:f1',
      'obj:f2',
      'obj:meta',
      'tar:t-3',
    ]);
    expect(elementosExpandida.edges.map((e) => e.id).sort()).toEqual([
      'aresta:obj:f2->tar:t-3',
      'aresta:obj:meta->obj:f1',
      'aresta:obj:meta->obj:f2',
    ]);
  });

  it('aplica metadados de animação direcional ao recolher (saindo) e expandir (entrando) nós e arestas (#34)', () => {
    let seq = 0;
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-1',
        titulo: 'Objetivo 1',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-03',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
        criarIdTarefa: () => `tar-${++seq}`,
      },
    });
    estado = estadoReducer(estado, {
      type: 'MOVER_NOS',
      payload: {
        posicoes: {
          'obj:obj-1': { x: 100, y: 200 },
          'tar:tar-1': { x: 420, y: 200 },
        },
      },
    });

    // Saindo: objetivo já está recolhido no estado, mas tarefa permanece em saída animada para esquerda (em direção ao objetivo)
    const recolhido = estadoReducer(estado, {
      type: 'ALTERNAR_RECOLHIMENTO_OBJETIVO',
      payload: { objetivoId: 'obj-1' },
    });
    const saindo = construirElementosMapa({
      estado: recolhido,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      nosSelecionados: new Set(),
      transicoesRecolhimento: new Map([
        ['tar:tar-1', { tipo: 'saindo', origemId: 'obj-1', atrasoMs: 12 }],
      ]),
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    const noSaindo = saindo.nodes.find((n) => n.id === 'tar:tar-1');
    expect(noSaindo?.draggable).toBe(false);
    expect(noSaindo?.selectable).toBe(false);
    expect(
      noSaindo?.type === 'tarefa' && noSaindo.data.transicaoRecolhimento,
    ).toEqual({
      tipo: 'saindo',
      deslocamentoX: -186,
      deslocamentoY: 0,
      atrasoMs: 12,
    });
    expect(saindo.edges[0]?.className).toBe('animacao-recolher-aresta-mapa');
    expect(saindo.edges[0]?.style?.animationDelay).toBe('0ms');

    // Entrando: objetivo expandido recebe animação de entrada vindo do objetivo
    const entrando = construirElementosMapa({
      estado,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      nosSelecionados: new Set(),
      transicoesRecolhimento: new Map([
        ['tar:tar-1', { tipo: 'entrando', origemId: 'obj-1', atrasoMs: 18 }],
      ]),
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    const noEntrando = entrando.nodes.find((n) => n.id === 'tar:tar-1');
    expect(
      noEntrando?.type === 'tarefa' && noEntrando.data.transicaoRecolhimento,
    ).toEqual({
      tipo: 'entrando',
      deslocamentoX: -186,
      deslocamentoY: 0,
      atrasoMs: 18,
    });
    expect(entrando.edges[0]?.className).toBe('animacao-expandir-aresta-mapa');
    expect(entrando.edges[0]?.style?.animationDelay).toBe('238ms');
  });

  it('ordena chaves em cascata por distância do objetivo (perto -> longe ao expandir, longe -> perto ao recolher) (#34)', () => {
    const posicoes = {
      'obj:obj-1': { x: 0, y: 0 },
      'tar:longe': { x: 760, y: 0 },
      'tar:perto': { x: 320, y: 0 },
      'tar:medio': { x: 540, y: 0 },
    };

    expect(
      ordenarChavesPorDistanciaDaOrigem(
        ['tar:longe', 'tar:perto', 'tar:medio'],
        'obj-1',
        posicoes,
        'mais-perto-primeiro',
      ),
    ).toEqual(['tar:perto', 'tar:medio', 'tar:longe']);

    expect(
      ordenarChavesPorDistanciaDaOrigem(
        ['tar:perto', 'tar:medio', 'tar:longe'],
        'obj-1',
        posicoes,
        'mais-longe-primeiro',
      ),
    ).toEqual(['tar:longe', 'tar:medio', 'tar:perto']);
  });
});

describe('interpretarConexaoHierarquia e extrairFilhoIdDaArestaHierarquia', () => {
  it('interpreta direcao objetivo -> meta e meta -> objetivo pelos handles e extrai filho da aresta', () => {
    expect(
      interpretarConexaoHierarquia(
        'obj:A',
        'obj:carreira',
        HANDLE_META_ENTRADA,
        HANDLE_OBJETIVO_SAIDA,
      ),
    ).toEqual({ filhoId: 'A', paiId: 'carreira' });

    expect(
      interpretarConexaoHierarquia(
        'obj:carreira',
        'obj:A',
        HANDLE_OBJETIVO_SAIDA,
        HANDLE_META_ENTRADA,
      ),
    ).toEqual({ filhoId: 'A', paiId: 'carreira' });

    expect(interpretarConexaoHierarquia('obj:A', 'obj:carreira')).toEqual({
      filhoId: 'A',
      paiId: 'carreira',
    });

    expect(
      interpretarConexaoHierarquia(
        'obj:A',
        'obj:carreira',
        HANDLE_OBJETIVO_SAIDA,
        HANDLE_OBJETIVO_SAIDA,
      ),
    ).toBeNull();
    expect(
      interpretarConexaoHierarquia(
        'obj:A',
        'obj:carreira',
        HANDLE_META_ENTRADA,
        HANDLE_META_ENTRADA,
      ),
    ).toBeNull();

    expect(interpretarConexaoHierarquia('obj:A', 'tar:1')).toBeNull();
    expect(
      extrairFilhoIdDaArestaHierarquia({
        source: 'obj:carreira',
        target: 'obj:A',
      }),
    ).toBe('A');
    expect(
      extrairFilhoIdDaArestaHierarquia({
        source: 'obj:A',
        target: 'tar:1',
      }),
    ).toBeNull();
  });
});

describe('interpretarConexaoTarefaObjetivo e extrairTarefaIdDaAresta', () => {
  it('normaliza conexões em ambas as direções entre objetivo e tarefa', () => {
    expect(interpretarConexaoTarefaObjetivo('obj:A', 'tar:1')).toEqual({
      objetivoId: 'A',
      tarefaId: '1',
    });
    expect(interpretarConexaoTarefaObjetivo('tar:1', 'obj:A')).toEqual({
      objetivoId: 'A',
      tarefaId: '1',
    });
  });

  it('rejeita conexões entre objetivo-objetivo, tarefa-tarefa ou chaves inválidas', () => {
    expect(interpretarConexaoTarefaObjetivo('obj:A', 'obj:B')).toBeNull();
    expect(interpretarConexaoTarefaObjetivo('tar:1', 'tar:2')).toBeNull();
    expect(interpretarConexaoTarefaObjetivo('obj:', 'tar:1')).toBeNull();
    expect(interpretarConexaoTarefaObjetivo(null, 'tar:1')).toBeNull();
  });

  it('extrai o tarefaId a partir de uma aresta do canvas', () => {
    expect(
      extrairTarefaIdDaAresta({ source: 'obj:A', target: 'tar:42' }),
    ).toBe('42');
    expect(
      extrairTarefaIdDaAresta({ source: 'tar:42', target: 'obj:A' }),
    ).toBe('42');
    expect(
      extrairTarefaIdDaAresta({ source: 'obj:A', target: 'obj:B' }),
    ).toBeNull();
  });
});

describe('dependências no adaptador do Mapa (#57)', () => {
  it('deriva arestas tracejadas distintas para bloqueios entre tarefas e entre objetivos sem confundir com hierarquia', () => {
    let seq = 0;
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-a',
        titulo: 'Base',
        plano: { modo: 'quantidade', quantidadeTarefas: 2 },
        prazo: '2026-12-20',
        hoje: '2026-12-07',
        criadoEm: '2026-12-07T09:00:00.000Z',
        criarIdTarefa: () => `t-${++seq}`,
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-b',
        titulo: 'Entrega',
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-25',
        hoje: '2026-12-07',
        criadoEm: '2026-12-07T09:01:00.000Z',
        criarIdTarefa: () => `t-${++seq}`,
      },
    });
    estado = estadoReducer(estado, {
      type: 'ADICIONAR_BLOQUEIO_TAREFA',
      payload: { tarefaId: 't-2', preRequisitoId: 't-1' },
    });
    estado = estadoReducer(estado, {
      type: 'ADICIONAR_BLOQUEIO_OBJETIVO',
      payload: { objetivoId: 'obj-b', preRequisitoId: 'obj-a' },
    });

    const { nodes, edges } = construirElementosMapa({
      estado,
      hoje: '2026-12-07',
      posicoesArrasto: {},
      nosSelecionados: new Set(),
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    const arestaDepTarefa = edges.find((e) => e.id === 'dep:tar:t-1->tar:t-2');
    const arestaDepObj = edges.find(
      (e) => e.id === 'dep:obj:obj-a->obj:obj-b',
    );
    expect(arestaDepTarefa).toBeDefined();
    expect(arestaDepTarefa?.style?.strokeDasharray).toBeTruthy();
    expect(arestaDepTarefa?.zIndex).toBe(1);
    expect(arestaDepObj).toBeDefined();
    expect(arestaDepObj?.style?.strokeDasharray).toBeTruthy();
    expect(arestaDepObj?.zIndex).toBe(1);

    // Aresta de dependência entre objetivos NÃO pode ser confundida com aresta de hierarquia
    expect(extrairFilhoIdDaArestaHierarquia(arestaDepObj!)).toBeNull();
    expect(extrairDependenciaDaAresta(arestaDepObj!)).toEqual({
      tipo: 'objetivo',
      preRequisitoId: 'obj-a',
      dependenteId: 'obj-b',
    });
    expect(extrairDependenciaDaAresta(arestaDepTarefa!)).toEqual({
      tipo: 'tarefa',
      preRequisitoId: 't-1',
      dependenteId: 't-2',
    });

    // Nós recebem bloqueadores derivados
    const noT2 = nodes.find((n) => n.id === 'tar:t-2');
    const noObjB = nodes.find((n) => n.id === 'obj:obj-b');
    const noT3 = nodes.find((n) => n.id === 'tar:t-3');
    expect(noT2?.type === 'tarefa' ? noT2.data.bloqueadores : []).toHaveLength(
      1,
    );
    expect(
      noObjB?.type === 'objetivo' ? noObjB.data.bloqueadores : [],
    ).toHaveLength(1);
    expect(noT3?.type === 'tarefa' ? noT3.data.bloqueadores : []).toHaveLength(
      1,
    );
  });

  it('propaga corEfetiva com herança nos nós e tinge apenas arestas de hierarquia preservando bloqueios (#72)', () => {
    let seq = 0;
    const comMeta = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'meta-cor',
        titulo: 'Carreira',
        cor: 'indigo',
        plano: { modo: 'livre' },
        prazo: '2026-12-20',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });
    const comFilhoA = estadoReducer(comMeta, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'filho-a',
        titulo: 'Etapa A',
        paiId: 'meta-cor',
        cor: null,
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-10',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:05:00.000Z',
        criarIdTarefa: () => `t-${++seq}`,
      },
    });
    const comFilhoB = estadoReducer(comFilhoA, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'filho-b',
        titulo: 'Etapa B',
        paiId: 'meta-cor',
        cor: 'coral',
        plano: { modo: 'livre' },
        prazo: '2026-12-15',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:10:00.000Z',
      },
    });
    const comBloqueio = estadoReducer(comFilhoB, {
      type: 'ADICIONAR_BLOQUEIO_OBJETIVO',
      payload: {
        objetivoId: 'filho-b',
        preRequisitoId: 'filho-a',
      },
    });
    const comSolta = estadoReducer(comBloqueio, {
      type: 'CRIAR_TAREFA_LIVRE',
      payload: { idTarefa: 't-solta', titulo: 'Tarefa solta' },
    });

    const { nodes, edges } = construirElementosMapa({
      estado: comSolta,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      nosSelecionados: new Set(),
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    const noMeta = nodes.find((n) => n.id === 'obj:meta-cor');
    const noFilhoA = nodes.find((n) => n.id === 'obj:filho-a');
    const noFilhoB = nodes.find((n) => n.id === 'obj:filho-b');
    const noTarefaA = nodes.find((n) => n.id === 'tar:t-1');
    const noSolta = nodes.find((n) => n.id === 'tar:t-solta');

    expect(noMeta?.type === 'objetivo' ? noMeta.data.corEfetiva : null).toBe(
      'indigo',
    );
    expect(
      noFilhoA?.type === 'objetivo' ? noFilhoA.data.corEfetiva : null,
    ).toBe('indigo');
    expect(
      noFilhoB?.type === 'objetivo' ? noFilhoB.data.corEfetiva : null,
    ).toBe('coral');
    expect(
      noTarefaA?.type === 'tarefa' ? noTarefaA.data.corEfetiva : null,
    ).toBe('indigo');
    expect(
      noSolta?.type === 'tarefa' ? noSolta.data.corEfetiva : undefined,
    ).toBeNull();

    const arestaMetaFilhoA = edges.find(
      (e) => e.id === 'aresta:obj:meta-cor->obj:filho-a',
    );
    const arestaMetaFilhoB = edges.find(
      (e) => e.id === 'aresta:obj:meta-cor->obj:filho-b',
    );
    const arestaTarefaA = edges.find(
      (e) => e.id === 'aresta:obj:filho-a->tar:t-1',
    );
    const arestaBloqueio = edges.find(
      (e) => e.id === 'dep:obj:filho-a->obj:filho-b',
    );

    expect(String(arestaMetaFilhoA?.style?.stroke)).toContain(
      'var(--cat-indigo-icon)',
    );
    expect(String(arestaMetaFilhoB?.style?.stroke)).toContain(
      'var(--cat-coral-icon)',
    );
    expect(String(arestaTarefaA?.style?.stroke)).toContain(
      'var(--cat-indigo-icon)',
    );
    expect(arestaBloqueio?.style?.stroke).toBe('var(--priority-icon)');
  });
});

describe('sistema de tags e filtro no adaptador do Mapa (#71)', () => {
  it('esmaece nós e arestas fora do filtro OU, propaga herança às tarefas e destaca objetivo recolhido com descendente correspondente', () => {
    let seq = 0;
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_TAG',
      payload: { idTag: 'tag-prod', nome: 'Produto', cor: 'indigo' },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_TAG',
      payload: { idTag: 'tag-leitura', nome: 'Leitura', cor: 'esmeralda' },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-prod',
        titulo: 'Lançar App',
        tagIds: ['tag-prod'],
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-20',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
        criarIdTarefa: () => `t-${++seq}`,
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-outro',
        titulo: 'Estudos',
        tagIds: [],
        plano: { modo: 'quantidade', quantidadeTarefas: 1 },
        prazo: '2026-12-20',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:01:00.000Z',
        criarIdTarefa: () => `t-${++seq}`,
      },
    });
    estado = estadoReducer(estado, {
      type: 'DEFINIR_TAGS_TAREFA',
      payload: { tarefaId: 't-2', tagIds: ['tag-leitura'] },
    });

    // Filtra apenas por Produto -> obj-prod e t-1 (herdada) ficam destacados; obj-outro e t-2 esmaecidos
    const filtradoProd = construirElementosMapa({
      estado,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      nosSelecionados: new Set(),
      filtroTagIds: ['tag-prod'],
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    const noObjProd = filtradoProd.nodes.find((n) => n.id === 'obj:obj-prod');
    const noT1 = filtradoProd.nodes.find((n) => n.id === 'tar:t-1');
    const noObjOutro = filtradoProd.nodes.find((n) => n.id === 'obj:obj-outro');
    const noT2 = filtradoProd.nodes.find((n) => n.id === 'tar:t-2');

    expect(noObjProd?.data.esmaecidoPorFiltro).toBe(false);
    expect(noT1?.data.esmaecidoPorFiltro).toBe(false);
    expect(noObjOutro?.data.esmaecidoPorFiltro).toBe(true);
    expect(noT2?.data.esmaecidoPorFiltro).toBe(true);

    const arestaOutro = filtradoProd.edges.find(
      (e) => e.id === 'aresta:obj:obj-outro->tar:t-2',
    );
    expect(arestaOutro?.style?.opacity).toBe(0.22);

    // Quando obj-outro está recolhido e filtramos por Leitura (tag só da tarefa t-2 oculta),
    // obj-outro permanece destacado para não esconder correspondência dentro da subárvore recolhida
    const recolhido = estadoReducer(estado, {
      type: 'ALTERNAR_RECOLHIMENTO_OBJETIVO',
      payload: { objetivoId: 'obj-outro' },
    });
    const filtradoRecolhido = construirElementosMapa({
      estado: recolhido,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      nosSelecionados: new Set(),
      filtroTagIds: ['tag-leitura'],
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    const noObjOutroRecolhido = filtradoRecolhido.nodes.find(
      (n) => n.id === 'obj:obj-outro',
    );
    expect(noObjOutroRecolhido?.data.esmaecidoPorFiltro).toBe(false);
    expect(noObjOutroRecolhido?.data.correspondeFiltro).toBe(true);
  });
});

describe('roteamento visual de arestas no adaptador do Mapa (#86)', () => {
  it('agrupa tarefas na mesma linha em barramento superior limpo, separa bloqueios adjacentes e desvia pulos por baixo', () => {
    let seq = 0;
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-livro',
        titulo: 'Ler livro',
        cor: 'esmeralda',
        plano: { modo: 'quantidade', quantidadeTarefas: 4 },
        prazo: '2026-12-04',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
        criarIdTarefa: () => `cap-${++seq}`,
      },
    });
    estado = estadoReducer(estado, {
      type: 'ADICIONAR_BLOQUEIO_TAREFA',
      payload: { tarefaId: 'cap-2', preRequisitoId: 'cap-1' },
    });
    estado = estadoReducer(estado, {
      type: 'ADICIONAR_BLOQUEIO_TAREFA',
      payload: { tarefaId: 'cap-3', preRequisitoId: 'cap-1' },
    });

    const { edges } = construirElementosMapa({
      estado,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      nosSelecionados: new Set(),
      arestaSelecionadaId: 'aresta:obj:obj-livro->tar:cap-3',
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    const arestasHierarquia = edges.filter((e) =>
      e.id.startsWith('aresta:obj:obj-livro->'),
    );
    expect(arestasHierarquia).toHaveLength(4);

    const trilhosY = new Set<number>();
    for (const aresta of arestasHierarquia) {
      expect(aresta.type).toBe('roteada');
      expect(aresta.sourceHandle).toBe(HANDLE_OBJETIVO_SAIDA);
      expect(aresta.targetHandle).toBe(HANDLE_TAREFA_ENTRADA_TOPO);
      expect(aresta.data?.tipoRelacao).toBe('hierarquia');
      expect(aresta.data?.modoRota).toBe('trilho');
      if (aresta.data?.planoTrilho?.formato === 'barramento-horizontal') {
        trilhosY.add(aresta.data.planoTrilho.railY);
      }
    }
    expect(trilhosY.size).toBe(1);

    // Aresta selecionada sobe em zIndex e recebe --focus, enquanto irmãs mantêm --cat-esmeralda-icon
    const selecionada = edges.find(
      (e) => e.id === 'aresta:obj:obj-livro->tar:cap-3',
    );
    const irma = edges.find((e) => e.id === 'aresta:obj:obj-livro->tar:cap-2');
    expect(selecionada?.zIndex).toBe(10);
    expect(selecionada?.style?.stroke).toBe('var(--focus)');
    expect(selecionada?.style?.strokeWidth).toBe(2);
    expect(String(irma?.style?.stroke)).toContain('var(--cat-esmeralda-icon)');

    // Bloqueio adjacente (cap-1 -> cap-2) corre livre entre os cards (direita -> esquerda)
    const depAdjacente = edges.find(
      (e) => e.id === 'dep:tar:cap-1->tar:cap-2',
    );
    expect(depAdjacente).toMatchObject({
      type: 'roteada',
      sourceHandle: HANDLE_TAREFA_SAIDA_DIREITA,
      targetHandle: HANDLE_TAREFA_ENTRADA_ESQUERDA,
      zIndex: 1,
    });
    expect(depAdjacente?.data?.tipoRelacao).toBe('dependencia');
    expect(depAdjacente?.data?.modoRota).toBe('bezier');

    // Bloqueio que pula cap-2 (cap-1 -> cap-3) contorna por baixo (baixo -> baixo)
    const depPulo = edges.find((e) => e.id === 'dep:tar:cap-1->tar:cap-3');
    expect(depPulo).toMatchObject({
      type: 'roteada',
      sourceHandle: HANDLE_TAREFA_SAIDA_BAIXO,
      targetHandle: HANDLE_TAREFA_ENTRADA_BAIXO,
      zIndex: 1,
    });
    expect(depPulo?.data?.modoRota).toBe('trilho');
    expect(depPulo?.data?.planoTrilho?.formato).toBe('arco-externo');
  });

  it('usa dimensoesNos medidas ao vivo para calcular trilhos abaixo de cards mais altos', () => {
    let seq = 0;
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-grade',
        titulo: 'Grade',
        plano: { modo: 'quantidade', quantidadeTarefas: 4 },
        prazo: '2026-12-04',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
        criarIdTarefa: () => `g-${++seq}`,
      },
    });
    estado = estadoReducer(estado, {
      type: 'ORGANIZAR_OBJETIVO',
      payload: { objetivoId: 'obj-grade', direcao: 'grade' },
    });

    const { edges: padrao } = construirElementosMapa({
      estado,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      nosSelecionados: new Set(),
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    const { edges: comCardAlto } = construirElementosMapa({
      estado,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      dimensoesNos: {
        'tar:g-3': { largura: 196, altura: 118 },
      },
      nosSelecionados: new Set(),
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    const g3Padrao = padrao.find((e) => e.id === 'aresta:obj:obj-grade->tar:g-3');
    const g3Alto = comCardAlto.find(
      (e) => e.id === 'aresta:obj:obj-grade->tar:g-3',
    );
    expect(g3Padrao?.targetHandle).toBe(HANDLE_TAREFA_ENTRADA_BAIXO);
    expect(g3Alto?.targetHandle).toBe(HANDLE_TAREFA_ENTRADA_BAIXO);
    if (
      g3Padrao?.data?.planoTrilho?.formato === 'barramento-horizontal' &&
      g3Alto?.data?.planoTrilho?.formato === 'barramento-horizontal'
    ) {
      expect(g3Alto.data.planoTrilho.railY).toBeGreaterThan(
        g3Padrao.data.planoTrilho.railY + 30,
      );
    } else {
      throw new Error('Esperado barramento-horizontal na grade 2x2');
    }

    // Preserva `measured` nos nós controlados para evitar que @xyflow/react v13 descarte handleBounds e suma com as arestas
    const { nodes: nosMedidos } = construirElementosMapa({
      estado,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      dimensoesNos: {
        'obj:obj-grade': { largura: 260, altura: 292 },
        'tar:g-3': { largura: 196, altura: 118 },
      },
      nosSelecionados: new Set(),
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });
    expect(
      nosMedidos.find((n) => n.id === 'obj:obj-grade')?.measured,
    ).toEqual({ width: 260, height: 292 });
    expect(nosMedidos.find((n) => n.id === 'tar:g-3')?.measured).toEqual({
      width: 196,
      height: 118,
    });
    expect(nosMedidos.find((n) => n.id === 'tar:g-1')?.measured).toBeUndefined();
  });

  it('constrói nós e arestas de links entre mapas com resumo derivado e classificação de seleção (#91)', () => {
    let estado = estadoReducer(criarEstadoInicial(), {
      type: 'CRIAR_MAPA',
      payload: {
        idMapa: 'sub-backend',
        titulo: 'Backend',
        cor: 'ciano',
        icone: 'codigo',
        criadoEm: '2026-12-01T10:00:00.000Z',
        ativar: false,
      },
    });
    estado = estadoReducer(estado, {
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: 'obj-macro',
        titulo: 'Arquitetura',
        plano: { modo: 'livre' },
        prazo: '2026-12-30',
        hoje: '2026-12-01',
        criadoEm: '2026-12-01T10:00:00.000Z',
      },
    });
    estado = estadoReducer(estado, {
      type: 'ADICIONAR_LINK_MAPA',
      payload: {
        idLink: 'lnk-back',
        mapaOrigemId: 'mapa-principal',
        mapaDestinoId: 'sub-backend',
        objetivoId: 'obj-macro',
        rotulo: 'Serviços',
        posicao: { x: 420, y: 0 },
      },
    });

    const { nodes, edges } = construirElementosMapa({
      estado,
      hoje: '2026-12-01',
      posicoesArrasto: {},
      nosSelecionados: new Set(['lnk:lnk-back']),
      aoSelecionarObjetivo: () => {},
      aoSelecionarTarefa: () => {},
      aoDistribuirObjetivo: () => {},
    });

    const noLink = nodes.find((n) => n.id === 'lnk:lnk-back');
    expect(noLink?.type).toBe('linkMapa');
    expect(noLink?.selected).toBe(true);
    if (noLink?.type === 'linkMapa') {
      expect(noLink.data.mapaDestino.titulo).toBe('Backend');
      expect(noLink.data.link.rotulo).toBe('Serviços');
      expect(noLink.data.resumo.percentual).toBe(0);
    }

    const arestaLink = edges.find(
      (e) => e.id === 'aresta:obj:obj-macro->lnk:lnk-back',
    );
    expect(arestaLink).toBeDefined();
    expect(arestaLink?.targetHandle).toBe(HANDLE_LINK_ENTRADA_ESQUERDA);

    expect(
      interpretarConexaoLinkMapaObjetivo('obj:obj-macro', 'lnk:lnk-back'),
    ).toEqual({
      objetivoId: 'obj-macro',
      linkId: 'lnk-back',
    });
    expect(
      extrairLinkMapaIdDaAresta({
        source: 'obj:obj-macro',
        target: 'lnk:lnk-back',
      }),
    ).toBe('lnk-back');
    expect(
      classificarNosSelecionados(new Set(['obj:1', 'tar:2', 'lnk:lnk-back'])),
    ).toEqual({
      objetivoIds: ['1'],
      tarefaIds: ['2'],
      linkMapaIds: ['lnk-back'],
    });
  });
});
