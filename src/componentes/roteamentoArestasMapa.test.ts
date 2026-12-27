import { describe, expect, it } from 'vitest';
import { criarEstadoExemplo } from '../dominio/exemplo';
import {
  ALTURA_OBJETIVO_MAPA,
  ALTURA_TAREFA_MAPA,
  chaveNoObjetivo,
  chaveNoTarefa,
  LARGURA_OBJETIVO_MAPA,
  LARGURA_TAREFA_MAPA,
  organizarPorDia,
} from '../dominio/mapa';
import type {
  DirecaoLayoutMapa,
  Objetivo,
  PosicaoMapa,
  Tarefa,
} from '../dominio/tipos';
import {
  calcularPontosTrilho,
  construirPathOrtogonalArredondado,
  polilinhaInterceptaCaixa,
  pontoDoLadoCaixa,
  rotearArestasMapa,
  type ArestaParaRoteamento,
  type CaixaNoMapa,
  type RotaArestaMapa,
} from './roteamentoArestasMapa';

function criarObjetivo(id: string, paiId: string | null = null): Objetivo {
  return {
    id,
    titulo: `Objetivo ${id}`,
    paiId,
    bloqueadoPorIds: [],
    prioridade: 'media',
    cor: null,
    tagIds: [],
    recompensa: null,
    link: null,
    iconeDataUrl: null,
    nomeUnidade: 'Capítulo',
    primeiraUnidade: 1,
    ultimaUnidade: 4,
    tarefasPorUnidade: 1,
    prazo: '2026-12-20',
    diasAtivos: [0, 1, 2, 3, 4, 5, 6],
    status: 'ativo',
    criadoEm: '2026-12-01T10:00:00.000Z',
  };
}

function criarTarefa(
  id: string,
  objetivoId: string | null,
  dataPlanejada: string | null,
  bloqueadaPorIds: readonly string[] = [],
): Tarefa {
  return {
    id,
    objetivoId,
    bloqueadaPorIds,
    unidade: null,
    parte: null,
    titulo: `Tarefa ${id}`,
    dataPlanejada,
    prioridade: 'media',
    tagIds: [],
    link: null,
    iconeDataUrl: null,
    status: 'pendente',
    concluidaEm: null,
  };
}

function criarCaixas(
  posicoes: Readonly<Record<string, PosicaoMapa>>,
  sobrescritasAltura?: Readonly<Record<string, number>>,
): Map<string, CaixaNoMapa> {
  const mapa = new Map<string, CaixaNoMapa>();
  for (const [id, pos] of Object.entries(posicoes)) {
    const ehObjetivo = id.startsWith('obj:');
    mapa.set(id, {
      id,
      x: pos.x,
      y: pos.y,
      largura: ehObjetivo ? LARGURA_OBJETIVO_MAPA : LARGURA_TAREFA_MAPA,
      altura:
        sobrescritasAltura?.[id] ??
        (ehObjetivo ? ALTURA_OBJETIVO_MAPA : ALTURA_TAREFA_MAPA),
    });
  }
  return mapa;
}

function verificarRotaLivreDeObstaculos(
  aresta: ArestaParaRoteamento,
  rota: RotaArestaMapa,
  caixas: ReadonlyMap<string, CaixaNoMapa>,
): void {
  const origemCaixa = caixas.get(aresta.source);
  const destinoCaixa = caixas.get(aresta.target);
  expect(origemCaixa).toBeDefined();
  expect(destinoCaixa).toBeDefined();

  const pontoOrigem = pontoDoLadoCaixa(origemCaixa!, rota.ladoOrigem);
  const pontoDestino = pontoDoLadoCaixa(destinoCaixa!, rota.ladoDestino);

  const pontos =
    rota.modo === 'trilho' && rota.planoTrilho
      ? calcularPontosTrilho(
          pontoOrigem,
          pontoDestino,
          rota.planoTrilho,
          rota.ladoOrigem,
          rota.ladoDestino,
        )
      : [pontoOrigem, pontoDestino];

  for (const [id, caixa] of caixas) {
    if (id === aresta.source || id === aresta.target) {
      continue;
    }
    expect(
      polilinhaInterceptaCaixa(pontos, caixa, 2),
      `Aresta ${aresta.id} (${rota.modo}) atravessou o card ${id}`,
    ).toBe(false);
  }
}

describe('roteamentoArestasMapa (#86)', () => {
  it('mantém Bezier direta quando não há obstáculos (1 tarefa ou 1 tarefa por quadrante)', () => {
    const caixas = criarCaixas({
      'obj:o1': { x: 100, y: 200 },
      'tar:dir': { x: 420, y: 294 },
      'tar:abaixo': { x: 132, y: 536 },
      'tar:esq': { x: -160, y: 294 },
      'tar:acima': { x: 132, y: 52 },
    });
    const arestas: ArestaParaRoteamento[] = [
      { id: 'e-dir', tipo: 'hierarquia', source: 'obj:o1', target: 'tar:dir' },
      {
        id: 'e-abaixo',
        tipo: 'hierarquia',
        source: 'obj:o1',
        target: 'tar:abaixo',
      },
      { id: 'e-esq', tipo: 'hierarquia', source: 'obj:o1', target: 'tar:esq' },
      {
        id: 'e-acima',
        tipo: 'hierarquia',
        source: 'obj:o1',
        target: 'tar:acima',
      },
    ];

    const rotas = rotearArestasMapa(arestas, caixas);

    expect(rotas.get('e-dir')).toMatchObject({
      ladoOrigem: 'direita',
      ladoDestino: 'esquerda',
      modo: 'bezier',
    });
    expect(rotas.get('e-abaixo')).toMatchObject({
      ladoOrigem: 'baixo',
      ladoDestino: 'topo',
      modo: 'bezier',
    });
    expect(rotas.get('e-esq')).toMatchObject({
      ladoOrigem: 'esquerda',
      ladoDestino: 'direita',
      modo: 'bezier',
    });
    expect(rotas.get('e-acima')).toMatchObject({
      ladoOrigem: 'topo',
      ladoDestino: 'baixo',
      modo: 'bezier',
    });
  });

  it('usa barramento horizontal compartilhado acima da linha em direita e esquerda sem atravessar cards irmãos', () => {
    const objetivos = [criarObjetivo('o1')];
    const tarefas = [
      criarTarefa('t1', 'o1', '2026-12-01'),
      criarTarefa('t2', 'o1', '2026-12-02'),
      criarTarefa('t3', 'o1', '2026-12-03'),
      criarTarefa('t4', 'o1', '2026-12-04'),
    ];

    for (const direcao of ['direita', 'esquerda'] as const) {
      const posicoes = organizarPorDia({
        objetivos,
        tarefas,
        direcoes: { o1: direcao },
      });
      const caixas = criarCaixas(posicoes);
      const arestas: ArestaParaRoteamento[] = tarefas.map((t) => ({
        id: `aresta:obj:o1->tar:${t.id}`,
        tipo: 'hierarquia',
        source: 'obj:o1',
        target: chaveNoTarefa(t.id),
      }));

      const rotas = rotearArestasMapa(arestas, caixas);
      const trilhosY = new Set<number>();
      const troncosX = new Set<number>();

      for (const aresta of arestas) {
        const rota = rotas.get(aresta.id)!;
        expect(rota.modo).toBe('trilho');
        expect(rota.ladoOrigem).toBe(direcao);
        expect(rota.ladoDestino).toBe('topo');
        expect(rota.planoTrilho?.formato).toBe('barramento-horizontal');
        if (rota.planoTrilho?.formato === 'barramento-horizontal') {
          troncosX.add(rota.planoTrilho.trunkX);
          trilhosY.add(rota.planoTrilho.railY);
        }
        verificarRotaLivreDeObstaculos(aresta, rota, caixas);
      }

      // Todos os cards irmãos compartilham exatamente o mesmo tronco e barramento limpo
      expect(troncosX.size).toBe(1);
      expect(trilhosY.size).toBe(1);
    }
  });

  it('roteia grade 2x2 e 3x3 de tarefas e grade 2x2 de Meta -> Objetivos sem atravessar nenhum card', () => {
    for (const quantidade of [4, 9]) {
      const objetivos = [criarObjetivo('o1')];
      const tarefas = Array.from({ length: quantidade }, (_, i) =>
        criarTarefa(
          `t${i + 1}`,
          'o1',
          `2026-12-${String(i + 1).padStart(2, '0')}`,
        ),
      );
      const posicoes = organizarPorDia({
        objetivos,
        tarefas,
        direcoes: { o1: 'grade' },
      });
      const caixas = criarCaixas(posicoes);
      const arestas: ArestaParaRoteamento[] = tarefas.map((t) => ({
        id: `aresta:obj:o1->tar:${t.id}`,
        tipo: 'hierarquia',
        source: 'obj:o1',
        target: chaveNoTarefa(t.id),
      }));

      const rotas = rotearArestasMapa(arestas, caixas);
      for (const aresta of arestas) {
        const rota = rotas.get(aresta.id)!;
        expect(rota.modo).toBe('trilho');
        verificarRotaLivreDeObstaculos(aresta, rota, caixas);
      }

      // Na grade 2x2, linha superior entra pelo topo e linha inferior entra por baixo (simetria limpa)
      if (quantidade === 4) {
        expect(rotas.get('aresta:obj:o1->tar:t1')?.ladoDestino).toBe('topo');
        expect(rotas.get('aresta:obj:o1->tar:t2')?.ladoDestino).toBe('topo');
        expect(rotas.get('aresta:obj:o1->tar:t3')?.ladoDestino).toBe('baixo');
        expect(rotas.get('aresta:obj:o1->tar:t4')?.ladoDestino).toBe('baixo');
      }
    }

    // Meta -> 4 objetivos filhos em grade 2x2
    const objetivosMeta = [
      criarObjetivo('meta', null),
      criarObjetivo('f1', 'meta'),
      criarObjetivo('f2', 'meta'),
      criarObjetivo('f3', 'meta'),
      criarObjetivo('f4', 'meta'),
    ];
    const posMeta = organizarPorDia({
      objetivos: objetivosMeta,
      tarefas: [],
      direcoes: { meta: 'grade' },
    });
    const caixasMeta = criarCaixas(posMeta);
    const arestasMeta: ArestaParaRoteamento[] = ['f1', 'f2', 'f3', 'f4'].map(
      (id) => ({
        id: `aresta:obj:meta->obj:${id}`,
        tipo: 'hierarquia',
        source: 'obj:meta',
        target: chaveNoObjetivo(id),
      }),
    );

    const rotasMeta = rotearArestasMapa(arestasMeta, caixasMeta);
    for (const aresta of arestasMeta) {
      const rota = rotasMeta.get(aresta.id)!;
      expect(rota.modo).toBe('trilho');
      verificarRotaLivreDeObstaculos(aresta, rota, caixasMeta);
    }
  });

  it('usa barramento vertical lateral em abaixo e acima (coluna única e multi-linha 2x3) sem cruzar cards irmãos', () => {
    for (const direcao of ['abaixo', 'acima'] as DirecaoLayoutMapa[]) {
      // 1) Coluna única empilhada (4 dias com 1 tarefa cada)
      const objetivos = [criarObjetivo('o1')];
      const tarefasColuna = [
        criarTarefa('t1', 'o1', '2026-12-01'),
        criarTarefa('t2', 'o1', '2026-12-02'),
        criarTarefa('t3', 'o1', '2026-12-03'),
        criarTarefa('t4', 'o1', '2026-12-04'),
      ];
      const posColuna = organizarPorDia({
        objetivos,
        tarefas: tarefasColuna,
        direcoes: { o1: direcao },
      });
      const caixasColuna = criarCaixas(posColuna);
      const arestasColuna: ArestaParaRoteamento[] = tarefasColuna.map((t) => ({
        id: `aresta:obj:o1->tar:${t.id}`,
        tipo: 'hierarquia',
        source: 'obj:o1',
        target: chaveNoTarefa(t.id),
      }));

      const rotasColuna = rotearArestasMapa(arestasColuna, caixasColuna);
      const railsX = new Set<number>();
      for (const aresta of arestasColuna) {
        const rota = rotasColuna.get(aresta.id)!;
        expect(rota.modo).toBe('trilho');
        expect(rota.ladoDestino).toBe('esquerda');
        if (rota.planoTrilho?.formato === 'barramento-vertical') {
          railsX.add(rota.planoTrilho.railX);
        }
        verificarRotaLivreDeObstaculos(aresta, rota, caixasColuna);
      }
      expect(railsX.size).toBe(1);

      // 2) Multi-linha 2x3 (6 tarefas sem data)
      const tarefasMulti = Array.from({ length: 6 }, (_, i) =>
        criarTarefa(`m${i + 1}`, 'o1', null),
      );
      const posMulti = organizarPorDia({
        objetivos,
        tarefas: tarefasMulti,
        direcoes: { o1: direcao },
      });
      const caixasMulti = criarCaixas(posMulti);
      const arestasMulti: ArestaParaRoteamento[] = tarefasMulti.map((t) => ({
        id: `aresta:obj:o1->tar:${t.id}`,
        tipo: 'hierarquia',
        source: 'obj:o1',
        target: chaveNoTarefa(t.id),
      }));

      const rotasMulti = rotearArestasMapa(arestasMulti, caixasMulti);
      for (const aresta of arestasMulti) {
        const rota = rotasMulti.get(aresta.id)!;
        verificarRotaLivreDeObstaculos(aresta, rota, caixasMulti);
      }
    }

    // 3) Meta -> 6 objetivos em abaixo (2 fileiras x 3 colunas)
    const objetivosMeta = [
      criarObjetivo('meta', null),
      ...Array.from({ length: 6 }, (_, i) => criarObjetivo(`f${i + 1}`, 'meta')),
    ];
    const posMeta = organizarPorDia({
      objetivos: objetivosMeta,
      tarefas: [],
      direcoes: { meta: 'abaixo' },
    });
    const caixasMeta = criarCaixas(posMeta);
    const arestasMeta: ArestaParaRoteamento[] = Array.from(
      { length: 6 },
      (_, i) => ({
        id: `aresta:obj:meta->obj:f${i + 1}`,
        tipo: 'hierarquia',
        source: 'obj:meta',
        target: `obj:f${i + 1}`,
      }),
    );

    const rotasMeta = rotearArestasMapa(arestasMeta, caixasMeta);
    for (const aresta of arestasMeta) {
      const rota = rotasMeta.get(aresta.id)!;
      verificarRotaLivreDeObstaculos(aresta, rota, caixasMeta);
    }
  });

  it('lida com dias mistos (1, 1 e 3 tarefas na mesma linha) e cards mais altos sem cruzar nenhum nó', () => {
    const objetivos = [criarObjetivo('o1')];
    const tarefas = [
      criarTarefa('a1', 'o1', '2026-12-01'),
      criarTarefa('b1', 'o1', '2026-12-02'),
      criarTarefa('c1', 'o1', '2026-12-03'),
      criarTarefa('c2', 'o1', '2026-12-03'),
      criarTarefa('c3', 'o1', '2026-12-03'),
    ];
    const posicoes = organizarPorDia({
      objetivos,
      tarefas,
      direcoes: { o1: 'direita' },
    });
    // Simula cards mais altos com tags/bloqueio (altura medida = 104px)
    const caixas = criarCaixas(posicoes, {
      'tar:c1': 104,
      'tar:c2': 104,
      'tar:a1': 98,
    });
    const arestas: ArestaParaRoteamento[] = tarefas.map((t) => ({
      id: `aresta:obj:o1->tar:${t.id}`,
      tipo: 'hierarquia',
      source: 'obj:o1',
      target: chaveNoTarefa(t.id),
    }));

    const rotas = rotearArestasMapa(arestas, caixas);
    for (const aresta of arestas) {
      const rota = rotas.get(aresta.id)!;
      verificarRotaLivreDeObstaculos(aresta, rota, caixas);
    }
  });

  it('separa visualmente pertencimento de bloqueios: adjacentes ficam no corredor central e pulos contornam pelo lado oposto sem colisão', () => {
    const objetivos = [criarObjetivo('o1')];
    const tarefas = [
      criarTarefa('t1', 'o1', '2026-12-01'),
      criarTarefa('t2', 'o1', '2026-12-02', ['t1']),
      criarTarefa('t3', 'o1', '2026-12-03', ['t1', 't2']),
      criarTarefa('t4', 'o1', '2026-12-04', ['t1']),
    ];
    const posicoes = organizarPorDia({
      objetivos,
      tarefas,
      direcoes: { o1: 'direita' },
    });
    const caixas = criarCaixas(posicoes);
    const arestas: ArestaParaRoteamento[] = [
      ...tarefas.map((t) => ({
        id: `aresta:obj:o1->tar:${t.id}`,
        tipo: 'hierarquia' as const,
        source: 'obj:o1',
        target: chaveNoTarefa(t.id),
      })),
      { id: 'dep:t1->t2', tipo: 'dependencia', source: 'tar:t1', target: 'tar:t2' },
      { id: 'dep:t2->t3', tipo: 'dependencia', source: 'tar:t2', target: 'tar:t3' },
      { id: 'dep:t1->t3', tipo: 'dependencia', source: 'tar:t1', target: 'tar:t3' },
      { id: 'dep:t1->t4', tipo: 'dependencia', source: 'tar:t1', target: 'tar:t4' },
    ];

    const rotas = rotearArestasMapa(arestas, caixas);

    // Hierarquia entra pelo topo (trilho superior)
    expect(rotas.get('aresta:obj:o1->tar:t2')?.ladoDestino).toBe('topo');

    // Bloqueios adjacentes correm limpos no vão horizontal entre os cards (direita -> esquerda)
    expect(rotas.get('dep:t1->t2')).toMatchObject({
      ladoOrigem: 'direita',
      ladoDestino: 'esquerda',
      modo: 'bezier',
    });
    expect(rotas.get('dep:t2->t3')).toMatchObject({
      ladoOrigem: 'direita',
      ladoDestino: 'esquerda',
      modo: 'bezier',
    });

    // Bloqueios que pulam cards (t1 -> t3 e t1 -> t4) contornam por baixo (lado oposto à hierarquia)
    const rotaPulo1 = rotas.get('dep:t1->t3')!;
    const rotaPulo2 = rotas.get('dep:t1->t4')!;
    expect(rotaPulo1.modo).toBe('trilho');
    expect(rotaPulo1.ladoOrigem).toBe('baixo');
    expect(rotaPulo1.ladoDestino).toBe('baixo');
    expect(rotaPulo2.modo).toBe('trilho');
    expect(rotaPulo2.ladoOrigem).toBe('baixo');
    expect(rotaPulo2.ladoDestino).toBe('baixo');

    // Múltiplos desvios de dependência no mesmo lado recebem faixas escalonadas distintas
    expect(rotaPulo1.planoTrilho?.formato).toBe('arco-externo');
    expect(rotaPulo2.planoTrilho?.formato).toBe('arco-externo');
    if (
      rotaPulo1.planoTrilho?.formato === 'arco-externo' &&
      rotaPulo2.planoTrilho?.formato === 'arco-externo'
    ) {
      expect(rotaPulo1.planoTrilho.coordenadaTrilho).not.toBe(
        rotaPulo2.planoTrilho.coordenadaTrilho,
      );
    }

    for (const aresta of arestas) {
      verificarRotaLivreDeObstaculos(aresta, rotas.get(aresta.id)!, caixas);
    }
  });

  it('desvia de card arrastado manualmente colocado no caminho entre objetivo e tarefa', () => {
    const caixas = criarCaixas({
      'obj:o1': { x: 0, y: 0 },
      'tar:obstaculo': { x: 320, y: 94 }, // tarefa solta arrastada no meio do caminho
      'tar:alvo': { x: 640, y: 94 },
    });
    const arestas: ArestaParaRoteamento[] = [
      {
        id: 'aresta:obj:o1->tar:alvo',
        tipo: 'hierarquia',
        source: 'obj:o1',
        target: 'tar:alvo',
      },
    ];

    const rotas = rotearArestasMapa(arestas, caixas);
    const rota = rotas.get('aresta:obj:o1->tar:alvo')!;
    expect(rota.modo).toBe('trilho');
    verificarRotaLivreDeObstaculos(arestas[0], rota, caixas);
  });

  it('gera caminho SVG ortogonal suave com cantos arredondados e simplifica pontos colineares', () => {
    const pontos = calcularPontosTrilho(
      { x: 260, y: 130 },
      { x: 662, y: 94 },
      { formato: 'barramento-horizontal', trunkX: 290, railY: 70 },
      'direita',
      'topo',
    );
    expect(pontos).toEqual([
      { x: 260, y: 130 },
      { x: 290, y: 130 },
      { x: 290, y: 70 },
      { x: 662, y: 70 },
      { x: 662, y: 94 },
    ]);

    const path = construirPathOrtogonalArredondado(pontos, 10);
    expect(path.startsWith('M 260 130')).toBe(true);
    expect(path).toContain('Q 290 130');
    expect(path).toContain('Q 290 70');
    expect(path).toContain('Q 662 70');
    expect(path.endsWith('L 662 94')).toBe(true);

    // Simplificação de segmento colinear (quando sourceY === railY)
    const pontosColineares = calcularPontosTrilho(
      { x: 260, y: 70 },
      { x: 662, y: 94 },
      { formato: 'barramento-horizontal', trunkX: 290, railY: 70 },
      'direita',
      'topo',
    );
    expect(pontosColineares).toEqual([
      { x: 260, y: 70 },
      { x: 662, y: 70 },
      { x: 662, y: 94 },
    ]);

    // Salvaguarda de altura medida ao vivo: garante que trilho inferior nunca inverte para dentro do card
    const pontosCardAlto = calcularPontosTrilho(
      { x: 260, y: 130 },
      { x: 662, y: 210 },
      { formato: 'barramento-horizontal', trunkX: 290, railY: 190 },
      'direita',
      'baixo',
    );
    expect(pontosCardAlto[2]?.y).toBeGreaterThanOrEqual(224);
    expect(pontosCardAlto[3]?.y).toBeGreaterThanOrEqual(224);
  });

  it('roteia todo o estado do Modo Exemplo em todas as 5 direções sem nenhuma colisão entre arestas e cards', () => {
    const exemplo = criarEstadoExemplo('2026-12-08');

    for (const direcao of [
      'direita',
      'esquerda',
      'abaixo',
      'acima',
      'grade',
    ] as DirecaoLayoutMapa[]) {
      const direcoes: Record<string, DirecaoLayoutMapa> = {};
      for (const obj of exemplo.objetivos) {
        direcoes[obj.id] = direcao;
      }
      const posicoes = organizarPorDia({
        objetivos: exemplo.objetivos,
        tarefas: exemplo.tarefas,
        direcoes,
      });
      const caixas = criarCaixas(posicoes);
      const arestas: ArestaParaRoteamento[] = [];

      for (const obj of exemplo.objetivos) {
        if (obj.paiId !== null) {
          arestas.push({
            id: `aresta:obj:${obj.paiId}->obj:${obj.id}`,
            tipo: 'hierarquia',
            source: chaveNoObjetivo(obj.paiId),
            target: chaveNoObjetivo(obj.id),
          });
        }
        for (const preReqId of obj.bloqueadoPorIds) {
          arestas.push({
            id: `dep:obj:${preReqId}->obj:${obj.id}`,
            tipo: 'dependencia',
            source: chaveNoObjetivo(preReqId),
            target: chaveNoObjetivo(obj.id),
          });
        }
      }
      for (const tar of exemplo.tarefas) {
        if (tar.objetivoId !== null) {
          arestas.push({
            id: `aresta:obj:${tar.objetivoId}->tar:${tar.id}`,
            tipo: 'hierarquia',
            source: chaveNoObjetivo(tar.objetivoId),
            target: chaveNoTarefa(tar.id),
          });
        }
        for (const preReqId of tar.bloqueadaPorIds) {
          arestas.push({
            id: `dep:tar:${preReqId}->tar:${tar.id}`,
            tipo: 'dependencia',
            source: chaveNoTarefa(preReqId),
            target: chaveNoTarefa(tar.id),
          });
        }
      }

      const rotas = rotearArestasMapa(arestas, caixas);
      for (const aresta of arestas) {
        const rota = rotas.get(aresta.id);
        expect(rota).toBeDefined();
        verificarRotaLivreDeObstaculos(aresta, rota!, caixas);
      }
    }
  });

  it('contorna pelo lado direito (oposto ao trilho esquerdo) quando uma dependência pula card em coluna vertical abaixo', () => {
    const objetivos = [criarObjetivo('o1')];
    const tarefas = [
      criarTarefa('t1', 'o1', '2026-12-01'),
      criarTarefa('t2', 'o1', '2026-12-02', ['t1']),
      criarTarefa('t3', 'o1', '2026-12-03', ['t1']),
    ];
    const posicoes = organizarPorDia({
      objetivos,
      tarefas,
      direcoes: { o1: 'abaixo' },
    });
    const caixas = criarCaixas(posicoes);
    const arestas: ArestaParaRoteamento[] = [
      ...tarefas.map((t) => ({
        id: `aresta:obj:o1->tar:${t.id}`,
        tipo: 'hierarquia' as const,
        source: 'obj:o1',
        target: chaveNoTarefa(t.id),
      })),
      { id: 'dep:t1->t2', tipo: 'dependencia', source: 'tar:t1', target: 'tar:t2' },
      { id: 'dep:t1->t3', tipo: 'dependencia', source: 'tar:t1', target: 'tar:t3' },
    ];

    const rotas = rotearArestasMapa(arestas, caixas);
    expect(rotas.get('aresta:obj:o1->tar:t2')?.ladoDestino).toBe('esquerda');
    expect(rotas.get('dep:t1->t2')).toMatchObject({
      ladoOrigem: 'baixo',
      ladoDestino: 'topo',
      modo: 'bezier',
    });
    expect(rotas.get('dep:t1->t3')).toMatchObject({
      ladoOrigem: 'direita',
      ladoDestino: 'direita',
      modo: 'trilho',
    });
    for (const aresta of arestas) {
      verificarRotaLivreDeObstaculos(aresta, rotas.get(aresta.id)!, caixas);
    }
  });
});
