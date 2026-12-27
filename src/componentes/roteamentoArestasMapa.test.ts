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
  rotearArestasMapa,
  type ArestaParaRoteamento,
  type CaixaNoMapa,
  type LadoHandleMapa,
  type PontoMapa,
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

// Oráculo geométrico independente (não reutiliza helpers internos do módulo sob teste)
function ancoragemNoLado(caixa: CaixaNoMapa, lado: LadoHandleMapa): PontoMapa {
  if (lado === 'esquerda') {
    return { x: caixa.x, y: caixa.y + caixa.altura / 2 };
  }
  if (lado === 'direita') {
    return { x: caixa.x + caixa.largura, y: caixa.y + caixa.altura / 2 };
  }
  if (lado === 'topo') {
    return { x: caixa.x + caixa.largura / 2, y: caixa.y };
  }
  return { x: caixa.x + caixa.largura / 2, y: caixa.y + caixa.altura };
}

function amostrarCurvaBezierOraculo(
  p0: PontoMapa,
  ladoOrigem: LadoHandleMapa,
  p3: PontoMapa,
  ladoDestino: LadoHandleMapa,
): PontoMapa[] {
  const dx = Math.abs(p3.x - p0.x);
  const dy = Math.abs(p3.y - p0.y);
  const desloc = (p: PontoMapa, lado: LadoHandleMapa): PontoMapa => {
    const dist =
      lado === 'esquerda' || lado === 'direita'
        ? Math.max(25, dx * 0.25)
        : Math.max(25, dy * 0.25);
    if (lado === 'direita') return { x: p.x + dist, y: p.y };
    if (lado === 'esquerda') return { x: p.x - dist, y: p.y };
    if (lado === 'baixo') return { x: p.x, y: p.y + dist };
    return { x: p.x, y: p.y - dist };
  };
  const p1 = desloc(p0, ladoOrigem);
  const p2 = desloc(p3, ladoDestino);

  const amostras: PontoMapa[] = [];
  const passos = 20;
  for (let i = 0; i <= passos; i += 1) {
    const t = i / passos;
    const u = 1 - t;
    amostras.push({
      x:
        u * u * u * p0.x +
        3 * u * u * t * p1.x +
        3 * u * t * t * p2.x +
        t * t * t * p3.x,
      y:
        u * u * u * p0.y +
        3 * u * u * t * p1.y +
        3 * u * t * t * p2.y +
        t * t * t * p3.y,
    });
  }
  return amostras;
}

function segmentoCruzaRetangulo(
  a: PontoMapa,
  b: PontoMapa,
  caixa: CaixaNoMapa,
  margem: number,
): boolean {
  const minX = caixa.x - margem;
  const maxX = caixa.x + caixa.largura + margem;
  const minY = caixa.y - margem;
  const maxY = caixa.y + caixa.altura + margem;

  // Amostragem densa independente ao longo do segmento + extremidades
  const passos = Math.max(8, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4));
  for (let i = 0; i <= passos; i += 1) {
    const t = i / passos;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    if (x > minX && x < maxX && y > minY && y < maxY) {
      return true;
    }
  }
  return false;
}

function verificarRotaValidaELivre(
  aresta: ArestaParaRoteamento,
  rota: RotaArestaMapa,
  caixas: ReadonlyMap<string, CaixaNoMapa>,
): void {
  const origemCaixa = caixas.get(aresta.source);
  const destinoCaixa = caixas.get(aresta.target);
  expect(origemCaixa).toBeDefined();
  expect(destinoCaixa).toBeDefined();

  const pontoOrigem = ancoragemNoLado(origemCaixa!, rota.ladoOrigem);
  const pontoDestino = ancoragemNoLado(destinoCaixa!, rota.ladoDestino);

  const pontos =
    rota.modo === 'trilho' && rota.planoTrilho
      ? calcularPontosTrilho(
          pontoOrigem,
          pontoDestino,
          rota.planoTrilho,
          rota.ladoOrigem,
          rota.ladoDestino,
        )
      : amostrarCurvaBezierOraculo(
          pontoOrigem,
          rota.ladoOrigem,
          pontoDestino,
          rota.ladoDestino,
        );

  // 1) Sem reversões de 180° (hairpins)
  for (let i = 1; i < pontos.length - 1; i += 1) {
    const v1x = pontos[i].x - pontos[i - 1].x;
    const v1y = pontos[i].y - pontos[i - 1].y;
    const v2x = pontos[i + 1].x - pontos[i].x;
    const v2y = pontos[i + 1].y - pontos[i].y;
    const c1 = Math.hypot(v1x, v1y);
    const c2 = Math.hypot(v2x, v2y);
    if (c1 >= 0.5 && c2 >= 0.5) {
      const cos = (v1x * v2x + v1y * v2y) / (c1 * c2);
      expect(
        cos,
        `Aresta ${aresta.id} apresentou reversão 180° (hairpin) em (${pontos[i].x}, ${pontos[i].y})`,
      ).toBeGreaterThan(-0.95);
    }
  }

  // 2) Não atravessa o interior do próprio card de origem nem do card de destino
  if (rota.modo === 'trilho' && pontos.length >= 2) {
    const meioInicio = {
      x: (pontos[0].x + pontos[1].x) / 2,
      y: (pontos[0].y + pontos[1].y) / 2,
    };
    const dentroOrigem =
      meioInicio.x > origemCaixa!.x + 1 &&
      meioInicio.x < origemCaixa!.x + origemCaixa!.largura - 1 &&
      meioInicio.y > origemCaixa!.y + 1 &&
      meioInicio.y < origemCaixa!.y + origemCaixa!.altura - 1;
    expect(
      dentroOrigem,
      `Aresta ${aresta.id} saiu para dentro do próprio card de origem`,
    ).toBe(false);

    const fim = pontos.length - 1;
    const meioFim = {
      x: (pontos[fim - 1].x + pontos[fim].x) / 2,
      y: (pontos[fim - 1].y + pontos[fim].y) / 2,
    };
    const dentroDestino =
      meioFim.x > destinoCaixa!.x + 1 &&
      meioFim.x < destinoCaixa!.x + destinoCaixa!.largura - 1 &&
      meioFim.y > destinoCaixa!.y + 1 &&
      meioFim.y < destinoCaixa!.y + destinoCaixa!.altura - 1;
    expect(
      dentroDestino,
      `Aresta ${aresta.id} entrou por dentro do card de destino`,
    ).toBe(false);

    for (let i = 1; i < pontos.length - 2; i += 1) {
      expect(
        segmentoCruzaRetangulo(pontos[i], pontos[i + 1], origemCaixa!, -1),
        `Aresta ${aresta.id} cortou o interior da origem ${aresta.source}`,
      ).toBe(false);
      expect(
        segmentoCruzaRetangulo(pontos[i], pontos[i + 1], destinoCaixa!, -1),
        `Aresta ${aresta.id} cortou o interior do destino ${aresta.target}`,
      ).toBe(false);
    }
  }

  // 3) Não atravessa nenhum outro card do canvas
  for (const [id, caixa] of caixas) {
    if (id === aresta.source || id === aresta.target) {
      continue;
    }
    for (let i = 0; i < pontos.length - 1; i += 1) {
      expect(
        segmentoCruzaRetangulo(pontos[i], pontos[i + 1], caixa, 1),
        `Aresta ${aresta.id} (${rota.modo}) atravessou o card ${id}`,
      ).toBe(false);
    }
  }
}

describe('roteamentoArestasMapa (#86)', () => {
  it('mantém Bezier direta quando não há obstáculos (1 tarefa por quadrante)', () => {
    const caixas = criarCaixas({
      'obj:o1': { x: 100, y: 200 },
      'tar:dir': { x: 420, y: 294 },
      'tar:abaixo': { x: 132, y: 536 },
      'tar:esq': { x: -160, y: 294 },
      'tar:acima': { x: 132, y: 52 },
    });
    const arestas: ArestaParaRoteamento[] = [
      {
        id: 'e-dir',
        tipo: 'hierarquia',
        source: 'obj:o1',
        target: 'tar:dir',
        tipoDestino: 'tarefa',
      },
      {
        id: 'e-abaixo',
        tipo: 'hierarquia',
        source: 'obj:o1',
        target: 'tar:abaixo',
        tipoDestino: 'tarefa',
      },
      {
        id: 'e-esq',
        tipo: 'hierarquia',
        source: 'obj:o1',
        target: 'tar:esq',
        tipoDestino: 'tarefa',
      },
      {
        id: 'e-acima',
        tipo: 'hierarquia',
        source: 'obj:o1',
        target: 'tar:acima',
        tipoDestino: 'tarefa',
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
        tipoDestino: 'tarefa',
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
        verificarRotaValidaELivre(aresta, rota, caixas);
      }

      expect(troncosX.size).toBe(1);
      expect(trilhosY.size).toBe(1);
    }
  });

  it('roteia grade 2x2, 3x3 e 4x4 (16 tarefas), direita/esquerda com 4 tarefas por dia e Meta -> 4 filhos sem hairpin nem colisão', () => {
    for (const quantidade of [4, 9, 16]) {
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
        tipoDestino: 'tarefa',
      }));

      const rotas = rotearArestasMapa(arestas, caixas);
      for (const aresta of arestas) {
        const rota = rotas.get(aresta.id)!;
        expect(rota.modo).toBe('trilho');
        expect(rota.ladoOrigem).toBe('direita');
        verificarRotaValidaELivre(aresta, rota, caixas);
      }

      if (quantidade === 4) {
        expect(rotas.get('aresta:obj:o1->tar:t1')?.ladoDestino).toBe('topo');
        expect(rotas.get('aresta:obj:o1->tar:t2')?.ladoDestino).toBe('topo');
        expect(rotas.get('aresta:obj:o1->tar:t3')?.ladoDestino).toBe('baixo');
        expect(rotas.get('aresta:obj:o1->tar:t4')?.ladoDestino).toBe('baixo');
      }
    }

    // 2 dias x 4 tarefas em direita e esquerda (estende acima e abaixo do card Objetivo)
    for (const direcao of ['direita', 'esquerda'] as const) {
      const objetivos = [criarObjetivo('o1')];
      const tarefas = [
        ...Array.from({ length: 4 }, (_, i) =>
          criarTarefa(`d1-${i + 1}`, 'o1', '2026-12-01'),
        ),
        ...Array.from({ length: 4 }, (_, i) =>
          criarTarefa(`d2-${i + 1}`, 'o1', '2026-12-02'),
        ),
      ];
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
        tipoDestino: 'tarefa',
      }));

      const rotas = rotearArestasMapa(arestas, caixas);
      for (const aresta of arestas) {
        const rota = rotas.get(aresta.id)!;
        expect(rota.ladoOrigem).toBe(direcao);
        verificarRotaValidaELivre(aresta, rota, caixas);
      }
    }

    // Meta -> 4 objetivos filhos em grade, direita e esquerda (saída unificada pela lateral)
    const objetivosMeta = [
      criarObjetivo('meta', null),
      criarObjetivo('f1', 'meta'),
      criarObjetivo('f2', 'meta'),
      criarObjetivo('f3', 'meta'),
      criarObjetivo('f4', 'meta'),
    ];
    for (const direcao of ['grade', 'direita', 'esquerda'] as const) {
      const posMeta = organizarPorDia({
        objetivos: objetivosMeta,
        tarefas: [],
        direcoes: { meta: direcao },
      });
      const caixasMeta = criarCaixas(posMeta);
      const arestasMeta: ArestaParaRoteamento[] = ['f1', 'f2', 'f3', 'f4'].map(
        (id) => ({
          id: `aresta:obj:meta->obj:${id}`,
          tipo: 'hierarquia',
          source: 'obj:meta',
          target: chaveNoObjetivo(id),
          tipoDestino: 'objetivo',
        }),
      );

      const rotasMeta = rotearArestasMapa(arestasMeta, caixasMeta);
      const ladoEsperado = direcao === 'esquerda' ? 'esquerda' : 'direita';
      for (const aresta of arestasMeta) {
        const rota = rotasMeta.get(aresta.id)!;
        expect(rota.ladoOrigem).toBe(ladoEsperado);
        verificarRotaValidaELivre(aresta, rota, caixasMeta);
      }
    }
  });

  it('usa barramento vertical lateral em abaixo e acima (coluna única, multi-linha 2x3, Objetivo alto >= 310px e tarefas altas 104px)', () => {
    for (const direcao of ['abaixo', 'acima'] as DirecaoLayoutMapa[]) {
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
        tipoDestino: 'tarefa',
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
        verificarRotaValidaELivre(aresta, rota, caixasColuna);
      }
      expect(railsX.size).toBe(1);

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
        tipoDestino: 'tarefa',
      }));

      const rotasMulti = rotearArestasMapa(arestasMulti, caixasMulti);
      for (const aresta of arestasMulti) {
        const rota = rotasMulti.get(aresta.id)!;
        verificarRotaValidaELivre(aresta, rota, caixasMulti);
      }
    }

    // Abaixo com card de Objetivo alto medido ao vivo (310px e 325px) — coluna única e multi-linha 2x3
    for (const alturaObj of [310, 325]) {
      const objetivos = [criarObjetivo('o1')];
      const tarefasCol = [
        criarTarefa('c1', 'o1', '2026-12-01'),
        criarTarefa('c2', 'o1', '2026-12-02'),
        criarTarefa('c3', 'o1', '2026-12-03'),
      ];
      const posCol = organizarPorDia({
        objetivos,
        tarefas: tarefasCol,
        direcoes: { o1: 'abaixo' },
      });
      const caixasCol = criarCaixas(posCol, { 'obj:o1': alturaObj });
      const arestasCol: ArestaParaRoteamento[] = tarefasCol.map((t) => ({
        id: `aresta:obj:o1->tar:${t.id}`,
        tipo: 'hierarquia',
        source: 'obj:o1',
        target: chaveNoTarefa(t.id),
        tipoDestino: 'tarefa',
      }));
      const rotasCol = rotearArestasMapa(arestasCol, caixasCol);
      for (const aresta of arestasCol) {
        verificarRotaValidaELivre(aresta, rotasCol.get(aresta.id)!, caixasCol);
      }

      const tarefas2x3 = Array.from({ length: 6 }, (_, i) =>
        criarTarefa(`g${i + 1}`, 'o1', null),
      );
      const pos2x3 = organizarPorDia({
        objetivos,
        tarefas: tarefas2x3,
        direcoes: { o1: 'abaixo' },
      });
      const caixas2x3 = criarCaixas(pos2x3, { 'obj:o1': alturaObj });
      const arestas2x3: ArestaParaRoteamento[] = tarefas2x3.map((t) => ({
        id: `aresta:obj:o1->tar:${t.id}`,
        tipo: 'hierarquia',
        source: 'obj:o1',
        target: chaveNoTarefa(t.id),
        tipoDestino: 'tarefa',
      }));
      const rotas2x3 = rotearArestasMapa(arestas2x3, caixas2x3);
      for (const aresta of arestas2x3) {
        verificarRotaValidaELivre(aresta, rotas2x3.get(aresta.id)!, caixas2x3);
      }
    }

    // Abaixo 3x3 com tarefas muito altas (104px) — fileira do meio usa corredor entre colunas sem cruzar cards
    const obj3x3 = [criarObjetivo('o1')];
    const tar3x3 = Array.from({ length: 9 }, (_, i) =>
      criarTarefa(`a${i + 1}`, 'o1', null),
    );
    const pos3x3 = organizarPorDia({
      objetivos: obj3x3,
      tarefas: tar3x3,
      direcoes: { o1: 'abaixo' },
    });
    const alturasAltas: Record<string, number> = {};
    for (const t of tar3x3) {
      alturasAltas[chaveNoTarefa(t.id)] = 104;
    }
    const caixas3x3 = criarCaixas(pos3x3, alturasAltas);
    const arestas3x3: ArestaParaRoteamento[] = tar3x3.map((t) => ({
      id: `aresta:obj:o1->tar:${t.id}`,
      tipo: 'hierarquia',
      source: 'obj:o1',
      target: chaveNoTarefa(t.id),
      tipoDestino: 'tarefa',
    }));
    const rotas3x3 = rotearArestasMapa(arestas3x3, caixas3x3);
    for (const aresta of arestas3x3) {
      verificarRotaValidaELivre(aresta, rotas3x3.get(aresta.id)!, caixas3x3);
    }

    // Meta -> 6 objetivos em abaixo (2 fileiras x 3 colunas)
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
        tipoDestino: 'objetivo',
      }),
    );

    const rotasMeta = rotearArestasMapa(arestasMeta, caixasMeta);
    for (const aresta of arestasMeta) {
      verificarRotaValidaELivre(aresta, rotasMeta.get(aresta.id)!, caixasMeta);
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
      tipoDestino: 'tarefa',
    }));

    const rotas = rotearArestasMapa(arestas, caixas);
    for (const aresta of arestas) {
      verificarRotaValidaELivre(aresta, rotas.get(aresta.id)!, caixas);
    }
  });

  it('separa visualmente pertencimento de bloqueios: adjacentes ficam no corredor central, pulos contornam pelo lado oposto e encadeamento multi-linha usa corredor em Z', () => {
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
        tipoDestino: 'tarefa' as const,
      })),
      { id: 'dep:t1->t2', tipo: 'dependencia', source: 'tar:t1', target: 'tar:t2' },
      { id: 'dep:t2->t3', tipo: 'dependencia', source: 'tar:t2', target: 'tar:t3' },
      { id: 'dep:t1->t3', tipo: 'dependencia', source: 'tar:t1', target: 'tar:t3' },
      { id: 'dep:t1->t4', tipo: 'dependencia', source: 'tar:t1', target: 'tar:t4' },
    ];

    const rotas = rotearArestasMapa(arestas, caixas);

    expect(rotas.get('aresta:obj:o1->tar:t2')?.ladoDestino).toBe('topo');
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

    const rotaPulo1 = rotas.get('dep:t1->t3')!;
    const rotaPulo2 = rotas.get('dep:t1->t4')!;
    expect(rotaPulo1.modo).toBe('trilho');
    expect(rotaPulo1.ladoOrigem).toBe('baixo');
    expect(rotaPulo1.ladoDestino).toBe('baixo');
    expect(rotaPulo2.modo).toBe('trilho');
    expect(rotaPulo2.ladoOrigem).toBe('baixo');
    expect(rotaPulo2.ladoDestino).toBe('baixo');

    if (
      rotaPulo1.planoTrilho?.formato === 'arco-externo' &&
      rotaPulo2.planoTrilho?.formato === 'arco-externo'
    ) {
      expect(rotaPulo1.planoTrilho.coordenadaTrilho).not.toBe(
        rotaPulo2.planoTrilho.coordenadaTrilho,
      );
    }

    for (const aresta of arestas) {
      verificarRotaValidaELivre(aresta, rotas.get(aresta.id)!, caixas);
    }

    // Encadeamento sequencial em layouts multi-linha (grade 3x3 e abaixo 2x3: t3 -> t4, t6 -> t7)
    for (const direcao of ['grade', 'abaixo', 'acima'] as const) {
      const qtd = direcao === 'grade' ? 9 : 6;
      const tarefasEncadeadas = Array.from({ length: qtd }, (_, i) =>
        criarTarefa(
          `e${i + 1}`,
          'o1',
          direcao === 'grade'
            ? `2026-12-${String(i + 1).padStart(2, '0')}`
            : null,
          i > 0 ? [`e${i}`] : [],
        ),
      );
      const posEnc = organizarPorDia({
        objetivos,
        tarefas: tarefasEncadeadas,
        direcoes: { o1: direcao },
      });
      const caixasEnc = criarCaixas(posEnc);
      const arestasEnc: ArestaParaRoteamento[] = [
        ...tarefasEncadeadas.map((t) => ({
          id: `aresta:obj:o1->tar:${t.id}`,
          tipo: 'hierarquia' as const,
          source: 'obj:o1',
          target: chaveNoTarefa(t.id),
          tipoDestino: 'tarefa' as const,
        })),
        ...tarefasEncadeadas.slice(1).map((t, idx) => ({
          id: `dep:tar:e${idx + 1}->tar:${t.id}`,
          tipo: 'dependencia' as const,
          source: chaveNoTarefa(`e${idx + 1}`),
          target: chaveNoTarefa(t.id),
        })),
      ];
      const rotasEnc = rotearArestasMapa(arestasEnc, caixasEnc);
      for (const aresta of arestasEnc) {
        verificarRotaValidaELivre(aresta, rotasEnc.get(aresta.id)!, caixasEnc);
      }
    }
  });

  it('desvia de card arrastado manualmente colocado no caminho entre objetivo e tarefa', () => {
    const caixas = criarCaixas({
      'obj:o1': { x: 0, y: 0 },
      'tar:obstaculo': { x: 320, y: 94 },
      'tar:alvo': { x: 640, y: 94 },
    });
    const arestas: ArestaParaRoteamento[] = [
      {
        id: 'aresta:obj:o1->tar:alvo',
        tipo: 'hierarquia',
        source: 'obj:o1',
        target: 'tar:alvo',
        tipoDestino: 'tarefa',
      },
    ];

    const rotas = rotearArestasMapa(arestas, caixas);
    const rota = rotas.get('aresta:obj:o1->tar:alvo')!;
    expect(rota.modo).toBe('trilho');
    verificarRotaValidaELivre(arestas[0], rota, caixas);
  });

  it('gera caminho SVG ortogonal suave com cantos arredondados, simplifica colineares e protege contra card alto ao vivo', () => {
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

  it('roteia todo o estado do Modo Exemplo em todas as 5 direções sem nenhuma colisão ou hairpin', () => {
    const exemplo = criarEstadoExemplo('2026-12-08').mapas[0];
    expect(exemplo).toBeDefined();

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
            tipoDestino: 'objetivo',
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
            tipoDestino: 'tarefa',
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
        verificarRotaValidaELivre(aresta, rota!, caixas);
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
        tipoDestino: 'tarefa' as const,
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
      verificarRotaValidaELivre(aresta, rotas.get(aresta.id)!, caixas);
    }
  });

  it('usa corredor Z horizontal para a esquerda em encadeamento multi-coluna na direção esquerda', () => {
    const objetivos = [criarObjetivo('o1')];
    const tarefas = [
      criarTarefa('t1', 'o1', '2026-12-01'),
      criarTarefa('t2', 'o1', '2026-12-01', ['t1']),
      criarTarefa('t3', 'o1', '2026-12-02', ['t2']),
      criarTarefa('t4', 'o1', '2026-12-02', ['t3']),
    ];
    const posicoes = organizarPorDia({
      objetivos,
      tarefas,
      direcoes: { o1: 'esquerda' },
    });
    const caixas = criarCaixas(posicoes);
    const arestas: ArestaParaRoteamento[] = [
      ...tarefas.map((t) => ({
        id: `aresta:obj:o1->tar:${t.id}`,
        tipo: 'hierarquia' as const,
        source: 'obj:o1',
        target: chaveNoTarefa(t.id),
        tipoDestino: 'tarefa' as const,
      })),
      { id: 'dep:t1->t2', tipo: 'dependencia', source: 'tar:t1', target: 'tar:t2' },
      { id: 'dep:t2->t3', tipo: 'dependencia', source: 'tar:t2', target: 'tar:t3' },
      { id: 'dep:t3->t4', tipo: 'dependencia', source: 'tar:t3', target: 'tar:t4' },
    ];

    const rotas = rotearArestasMapa(arestas, caixas);
    const rotaQuebra = rotas.get('dep:t2->t3');
    expect(rotaQuebra).toBeDefined();
    expect(rotaQuebra?.ladoOrigem).toBe('esquerda');
    expect(rotaQuebra?.ladoDestino).toBe('direita');
    for (const aresta of arestas) {
      verificarRotaValidaELivre(aresta, rotas.get(aresta.id)!, caixas);
    }
  });
});
