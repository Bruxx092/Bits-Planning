export type LadoHandleMapa = 'esquerda' | 'direita' | 'topo' | 'baixo';

export interface CaixaNoMapa {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly largura: number;
  readonly altura: number;
}

export interface PontoMapa {
  readonly x: number;
  readonly y: number;
}

export interface ArestaParaRoteamento {
  readonly id: string;
  readonly tipo: 'hierarquia' | 'dependencia';
  readonly source: string;
  readonly target: string;
  readonly tipoDestino?: 'objetivo' | 'tarefa' | 'linkMapa';
}

export type PlanoTrilhoAresta =
  | {
      readonly formato: 'barramento-horizontal';
      readonly trunkX: number;
      readonly railY: number;
    }
  | {
      readonly formato: 'barramento-vertical';
      readonly trunkY: number;
      readonly railX: number;
    }
  | {
      readonly formato: 'desvio-horizontal';
      readonly trunkX: number;
      readonly railY: number;
      readonly entradaX: number;
    }
  | {
      readonly formato: 'desvio-vertical';
      readonly trunkY: number;
      readonly outerX: number;
      readonly railY: number;
    }
  | {
      readonly formato: 'arco-externo';
      readonly eixo: 'horizontal' | 'vertical';
      readonly coordenadaTrilho: number;
    };

export interface RotaArestaMapa {
  readonly ladoOrigem: LadoHandleMapa;
  readonly ladoDestino: LadoHandleMapa;
  readonly modo: 'bezier' | 'trilho';
  readonly planoTrilho?: PlanoTrilhoAresta;
}

const FOLGA_TRILHO = 24;
const FOLGA_DEPENDENCIA = 26;
const PASSO_FAIXA_DEPENDENCIA = 12;
const MARGEM_COLISAO = 4;
const MARGEM_MINIMA_ENTRADA = 14;
const RAIO_CANTO_PADRAO = 12;
const LIMIAR_QUADRANTE = 20;
const TOLERANCIA_BANDA = 28;
const MAX_TENTATIVAS_DESVIO = 6;

interface FaixaDependenciaUsada {
  readonly eixo: 'horizontal' | 'vertical';
  readonly lado: LadoHandleMapa;
  readonly coordenada: number;
  readonly inicio: number;
  readonly fim: number;
}

function arredondar2(valor: number): number {
  return Math.round(valor * 100) / 100;
}

function pontoDoLadoCaixa(
  caixa: CaixaNoMapa,
  lado: LadoHandleMapa,
): PontoMapa {
  switch (lado) {
    case 'esquerda':
      return { x: caixa.x, y: caixa.y + caixa.altura / 2 };
    case 'direita':
      return { x: caixa.x + caixa.largura, y: caixa.y + caixa.altura / 2 };
    case 'topo':
      return { x: caixa.x + caixa.largura / 2, y: caixa.y };
    case 'baixo':
      return { x: caixa.x + caixa.largura / 2, y: caixa.y + caixa.altura };
  }
}

function ladoOposto(lado: LadoHandleMapa): LadoHandleMapa {
  switch (lado) {
    case 'direita':
      return 'esquerda';
    case 'esquerda':
      return 'direita';
    case 'baixo':
      return 'topo';
    case 'topo':
      return 'baixo';
  }
}

function escolherQuadranteHierarquiaIndividual(
  pai: CaixaNoMapa,
  filho: CaixaNoMapa,
): LadoHandleMapa {
  const estritamenteAbaixo = filho.y >= pai.y + pai.altura - LIMIAR_QUADRANTE;
  const estritamenteAcima = filho.y + filho.altura <= pai.y + LIMIAR_QUADRANTE;
  const estritamenteADireita = filho.x >= pai.x + pai.largura - LIMIAR_QUADRANTE;
  const estritamenteAEsquerda =
    filho.x + filho.largura <= pai.x + LIMIAR_QUADRANTE;

  const eixoVertical = estritamenteAbaixo || estritamenteAcima;
  const eixoHorizontal = estritamenteADireita || estritamenteAEsquerda;

  if (eixoVertical && !eixoHorizontal) {
    return estritamenteAbaixo ? 'baixo' : 'topo';
  }
  if (eixoHorizontal && !eixoVertical) {
    return estritamenteADireita ? 'direita' : 'esquerda';
  }
  if (eixoVertical && eixoHorizontal) {
    const vaoHorizontal = estritamenteADireita
      ? filho.x - (pai.x + pai.largura)
      : pai.x - (filho.x + filho.largura);
    const vaoVertical = estritamenteAbaixo
      ? filho.y - (pai.y + pai.altura)
      : pai.y - (filho.y + filho.altura);
    if (vaoVertical > vaoHorizontal) {
      return estritamenteAbaixo ? 'baixo' : 'topo';
    }
    return estritamenteADireita ? 'direita' : 'esquerda';
  }

  return 'direita';
}

function classificarQuadrantesGrupoHierarquia(
  pai: CaixaNoMapa,
  itens: readonly ItemGrupoHierarquia[],
): Record<LadoHandleMapa, ItemGrupoHierarquia[]> {
  const porQuadrante: Record<LadoHandleMapa, ItemGrupoHierarquia[]> = {
    direita: [],
    esquerda: [],
    baixo: [],
    topo: [],
  };

  if (itens.length === 0) {
    return porQuadrante;
  }

  const todosADireita = itens.every(
    (item) => item.caixa.x >= pai.x + pai.largura - LIMIAR_QUADRANTE,
  );
  const todosAEsquerda = itens.every(
    (item) => item.caixa.x + item.caixa.largura <= pai.x + LIMIAR_QUADRANTE,
  );
  const todosAbaixo = itens.every(
    (item) => item.caixa.y >= pai.y + pai.altura - LIMIAR_QUADRANTE,
  );
  const todosAcima = itens.every(
    (item) => item.caixa.y + item.caixa.altura <= pai.y + LIMIAR_QUADRANTE,
  );

  // Separação unificada de grupo: evita fragmentar layouts horizontais (grade 4x4, 4+ tarefas/dia, Meta -> 3+ filhos)
  // ou verticais largos (abaixo/acima multi-coluna) em múltiplos quadrantes.
  if (todosADireita && !todosAbaixo && !todosAcima) {
    porQuadrante.direita.push(...itens);
    return porQuadrante;
  }
  if (todosAEsquerda && !todosAbaixo && !todosAcima) {
    porQuadrante.esquerda.push(...itens);
    return porQuadrante;
  }
  if (todosAbaixo && !todosADireita && !todosAEsquerda) {
    porQuadrante.baixo.push(...itens);
    return porQuadrante;
  }
  if (todosAcima && !todosADireita && !todosAEsquerda) {
    porQuadrante.topo.push(...itens);
    return porQuadrante;
  }

  for (const item of itens) {
    const quadrante = escolherQuadranteHierarquiaIndividual(pai, item.caixa);
    porQuadrante[quadrante].push(item);
  }
  return porQuadrante;
}

function escolherLadosDiretosDependencia(
  origem: CaixaNoMapa,
  destino: CaixaNoMapa,
): { readonly ladoOrigem: LadoHandleMapa; readonly ladoDestino: LadoHandleMapa } {
  const dx =
    destino.x + destino.largura / 2 - (origem.x + origem.largura / 2);
  const dy =
    destino.y + destino.altura / 2 - (origem.y + origem.altura / 2);

  if (Math.abs(dy) > Math.abs(dx)) {
    return dy >= 0
      ? { ladoOrigem: 'baixo', ladoDestino: 'topo' }
      : { ladoOrigem: 'topo', ladoDestino: 'baixo' };
  }

  return dx < 0
    ? { ladoOrigem: 'esquerda', ladoDestino: 'direita' }
    : { ladoOrigem: 'direita', ladoDestino: 'esquerda' };
}

function segmentoInterceptaCaixa(
  a: PontoMapa,
  b: PontoMapa,
  caixa: CaixaNoMapa,
  margem: number,
): boolean {
  const minX = caixa.x - margem;
  const maxX = caixa.x + caixa.largura + margem;
  const minY = caixa.y - margem;
  const maxY = caixa.y + caixa.altura + margem;

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-6) {
    if (a.x < minX || a.x > maxX) {
      return false;
    }
  } else {
    const invDx = 1 / dx;
    let t1 = (minX - a.x) * invDx;
    let t2 = (maxX - a.x) * invDx;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) {
      return false;
    }
  }

  if (Math.abs(dy) < 1e-6) {
    if (a.y < minY || a.y > maxY) {
      return false;
    }
  } else {
    const invDy = 1 / dy;
    let t1 = (minY - a.y) * invDy;
    let t2 = (maxY - a.y) * invDy;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) {
      return false;
    }
  }

  return tMin <= tMax;
}

function polilinhaInterceptaCaixa(
  pontos: readonly PontoMapa[],
  caixa: CaixaNoMapa,
  margem = MARGEM_COLISAO,
): boolean {
  for (let i = 0; i < pontos.length - 1; i += 1) {
    if (segmentoInterceptaCaixa(pontos[i], pontos[i + 1], caixa, margem)) {
      return true;
    }
  }
  return false;
}

function encontrarPrimeiroObstaculo(
  pontos: readonly PontoMapa[],
  obstaculos: readonly CaixaNoMapa[],
  margem = MARGEM_COLISAO,
): CaixaNoMapa | null {
  for (const caixa of obstaculos) {
    if (polilinhaInterceptaCaixa(pontos, caixa, margem)) {
      return caixa;
    }
  }
  return null;
}

function pontoControleBezier(
  ponto: PontoMapa,
  lado: LadoHandleMapa,
  distancia: number,
): PontoMapa {
  const deslocamento = Math.max(25, Math.abs(distancia) * 0.25);
  switch (lado) {
    case 'direita':
      return { x: ponto.x + deslocamento, y: ponto.y };
    case 'esquerda':
      return { x: ponto.x - deslocamento, y: ponto.y };
    case 'baixo':
      return { x: ponto.x, y: ponto.y + deslocamento };
    case 'topo':
      return { x: ponto.x, y: ponto.y - deslocamento };
  }
}

function amostrarBezierCubica(
  p0: PontoMapa,
  ladoOrigem: LadoHandleMapa,
  p3: PontoMapa,
  ladoDestino: LadoHandleMapa,
  passos = 16,
): PontoMapa[] {
  const distX = p3.x - p0.x;
  const distY = p3.y - p0.y;
  const distOrigem =
    ladoOrigem === 'esquerda' || ladoOrigem === 'direita' ? distX : distY;
  const distDestino =
    ladoDestino === 'esquerda' || ladoDestino === 'direita' ? distX : distY;

  const p1 = pontoControleBezier(p0, ladoOrigem, distOrigem);
  const p2 = pontoControleBezier(p3, ladoDestino, distDestino);

  const pontos: PontoMapa[] = [];
  for (let i = 0; i <= passos; i += 1) {
    const t = i / passos;
    const u = 1 - t;
    const x =
      u * u * u * p0.x +
      3 * u * u * t * p1.x +
      3 * u * t * t * p2.x +
      t * t * t * p3.x;
    const y =
      u * u * u * p0.y +
      3 * u * u * t * p1.y +
      3 * u * t * t * p2.y +
      t * t * t * p3.y;
    pontos.push({ x, y });
  }
  return pontos;
}

function bezierLivreDeObstaculos(
  origem: CaixaNoMapa,
  ladoOrigem: LadoHandleMapa,
  destino: CaixaNoMapa,
  ladoDestino: LadoHandleMapa,
  obstaculos: readonly CaixaNoMapa[],
): boolean {
  if (obstaculos.length === 0) {
    return true;
  }
  const pontos = amostrarBezierCubica(
    pontoDoLadoCaixa(origem, ladoOrigem),
    ladoOrigem,
    pontoDoLadoCaixa(destino, ladoDestino),
    ladoDestino,
  );
  return encontrarPrimeiroObstaculo(pontos, obstaculos, MARGEM_COLISAO) === null;
}

function simplificarPontosOrtogonais(pontos: readonly PontoMapa[]): PontoMapa[] {
  const semDuplicados: PontoMapa[] = [];
  for (const ponto of pontos) {
    const anterior = semDuplicados[semDuplicados.length - 1];
    if (
      !anterior ||
      Math.hypot(ponto.x - anterior.x, ponto.y - anterior.y) >= 0.5
    ) {
      semDuplicados.push({ x: arredondar2(ponto.x), y: arredondar2(ponto.y) });
    }
  }

  if (semDuplicados.length <= 2) {
    return semDuplicados;
  }

  const resultado: PontoMapa[] = [semDuplicados[0]];
  for (let i = 1; i < semDuplicados.length - 1; i += 1) {
    const anterior = resultado[resultado.length - 1];
    const atual = semDuplicados[i];
    const proximo = semDuplicados[i + 1];

    const dx1 = atual.x - anterior.x;
    const dy1 = atual.y - anterior.y;
    const dx2 = proximo.x - atual.x;
    const dy2 = proximo.y - atual.y;

    const mesmoX = Math.abs(dx1) < 0.5 && Math.abs(dx2) < 0.5;
    const mesmoY = Math.abs(dy1) < 0.5 && Math.abs(dy2) < 0.5;
    const mesmaDirecao = dx1 * dx2 + dy1 * dy2 >= 0;

    if ((mesmoX || mesmoY) && mesmaDirecao) {
      continue;
    }
    resultado.push(atual);
  }
  resultado.push(semDuplicados[semDuplicados.length - 1]);
  return resultado;
}

function ajustarSaidaNoEixo(
  coordenada: number,
  referencia: number,
  lado: LadoHandleMapa | undefined,
  positivo: LadoHandleMapa,
  negativo: LadoHandleMapa,
  margemMinima = MARGEM_MINIMA_ENTRADA,
): number {
  if (lado === positivo) {
    return Math.max(coordenada, referencia + margemMinima);
  }
  if (lado === negativo) {
    return Math.min(coordenada, referencia - margemMinima);
  }
  return coordenada;
}

function ajustarSaidaConservadora(
  coordenada: number,
  referencia: number,
  lado: LadoHandleMapa | undefined,
  positivo: LadoHandleMapa,
  negativo: LadoHandleMapa,
): number {
  // Se o plano já aponta para o lado de saída (ex.: vão estreito com card de Objetivo alto),
  // preserva a coordenada no vão sem empurrá-la contra o card vizinho.
  if (lado === positivo) {
    return coordenada > referencia + 2
      ? coordenada
      : Math.max(coordenada, referencia + MARGEM_MINIMA_ENTRADA);
  }
  if (lado === negativo) {
    return coordenada < referencia - 2
      ? coordenada
      : Math.min(coordenada, referencia - MARGEM_MINIMA_ENTRADA);
  }
  return coordenada;
}

export function calcularPontosTrilho(
  origem: PontoMapa,
  destino: PontoMapa,
  plano: PlanoTrilhoAresta,
  ladoOrigem?: LadoHandleMapa,
  ladoDestino?: LadoHandleMapa,
): PontoMapa[] {
  let brutos: PontoMapa[];

  switch (plano.formato) {
    case 'barramento-horizontal': {
      const trunkX = ajustarSaidaConservadora(
        plano.trunkX,
        origem.x,
        ladoOrigem,
        'direita',
        'esquerda',
      );
      const railY = ajustarSaidaNoEixo(
        plano.railY,
        destino.y,
        ladoDestino,
        'baixo',
        'topo',
      );
      brutos = [
        origem,
        { x: trunkX, y: origem.y },
        { x: trunkX, y: railY },
        { x: destino.x, y: railY },
        destino,
      ];
      break;
    }
    case 'barramento-vertical': {
      const trunkY = ajustarSaidaConservadora(
        plano.trunkY,
        origem.y,
        ladoOrigem,
        'baixo',
        'topo',
      );
      const railX = ajustarSaidaNoEixo(
        plano.railX,
        destino.x,
        ladoDestino,
        'direita',
        'esquerda',
      );
      brutos = [
        origem,
        { x: origem.x, y: trunkY },
        { x: railX, y: trunkY },
        { x: railX, y: destino.y },
        destino,
      ];
      break;
    }
    case 'desvio-horizontal': {
      const trunkX = ajustarSaidaConservadora(
        plano.trunkX,
        origem.x,
        ladoOrigem,
        'direita',
        'esquerda',
      );
      const entradaX = ajustarSaidaNoEixo(
        plano.entradaX,
        destino.x,
        ladoDestino,
        'direita',
        'esquerda',
      );
      brutos = [
        origem,
        { x: trunkX, y: origem.y },
        { x: trunkX, y: plano.railY },
        { x: entradaX, y: plano.railY },
        { x: entradaX, y: destino.y },
        destino,
      ];
      break;
    }
    case 'desvio-vertical': {
      const ladosOpostosVerticais =
        (ladoOrigem === 'baixo' &&
          ladoDestino === 'topo' &&
          destino.y > origem.y) ||
        (ladoOrigem === 'topo' &&
          ladoDestino === 'baixo' &&
          origem.y > destino.y);

      if (ladosOpostosVerticais && plano.trunkY === plano.railY) {
        const espaco = Math.abs(destino.y - origem.y);
        const margem = Math.min(MARGEM_MINIMA_ENTRADA, espaco / 2);
        const minY = Math.min(origem.y, destino.y) + margem;
        const maxY = Math.max(origem.y, destino.y) - margem;
        const yMeio = Math.max(minY, Math.min(maxY, plano.trunkY));
        brutos = [
          origem,
          { x: origem.x, y: yMeio },
          { x: destino.x, y: yMeio },
          destino,
        ];
        break;
      }

      const trunkY = ajustarSaidaConservadora(
        plano.trunkY,
        origem.y,
        ladoOrigem,
        'baixo',
        'topo',
      );
      const railY = ajustarSaidaConservadora(
        plano.railY,
        destino.y,
        ladoDestino,
        'baixo',
        'topo',
      );
      brutos = [
        origem,
        { x: origem.x, y: trunkY },
        { x: plano.outerX, y: trunkY },
        { x: plano.outerX, y: railY },
        { x: destino.x, y: railY },
        destino,
      ];
      break;
    }
    case 'arco-externo': {
      if (plano.eixo === 'horizontal') {
        let railY = plano.coordenadaTrilho;
        if (ladoOrigem === 'baixo' && ladoDestino === 'baixo') {
          railY = Math.max(
            railY,
            origem.y + MARGEM_MINIMA_ENTRADA,
            destino.y + MARGEM_MINIMA_ENTRADA,
          );
        } else if (ladoOrigem === 'topo' && ladoDestino === 'topo') {
          railY = Math.min(
            railY,
            origem.y - MARGEM_MINIMA_ENTRADA,
            destino.y - MARGEM_MINIMA_ENTRADA,
          );
        } else if (
          (ladoOrigem === 'baixo' &&
            ladoDestino === 'topo' &&
            destino.y > origem.y) ||
          (ladoOrigem === 'topo' &&
            ladoDestino === 'baixo' &&
            origem.y > destino.y)
        ) {
          const espaco = Math.abs(destino.y - origem.y);
          const margem = Math.min(MARGEM_MINIMA_ENTRADA, espaco / 2);
          const minY = Math.min(origem.y, destino.y) + margem;
          const maxY = Math.max(origem.y, destino.y) - margem;
          railY = Math.max(minY, Math.min(maxY, railY));
        }
        brutos = [
          origem,
          { x: origem.x, y: railY },
          { x: destino.x, y: railY },
          destino,
        ];
      } else {
        let railX = plano.coordenadaTrilho;
        if (ladoOrigem === 'direita' && ladoDestino === 'direita') {
          railX = Math.max(
            railX,
            origem.x + MARGEM_MINIMA_ENTRADA,
            destino.x + MARGEM_MINIMA_ENTRADA,
          );
        } else if (ladoOrigem === 'esquerda' && ladoDestino === 'esquerda') {
          railX = Math.min(
            railX,
            origem.x - MARGEM_MINIMA_ENTRADA,
            destino.x - MARGEM_MINIMA_ENTRADA,
          );
        } else if (
          (ladoOrigem === 'direita' &&
            ladoDestino === 'esquerda' &&
            destino.x > origem.x) ||
          (ladoOrigem === 'esquerda' &&
            ladoDestino === 'direita' &&
            origem.x > destino.x)
        ) {
          const espaco = Math.abs(destino.x - origem.x);
          const margem = Math.min(MARGEM_MINIMA_ENTRADA, espaco / 2);
          const minX = Math.min(origem.x, destino.x) + margem;
          const maxX = Math.max(origem.x, destino.x) - margem;
          railX = Math.max(minX, Math.min(maxX, railX));
        }
        brutos = [
          origem,
          { x: railX, y: origem.y },
          { x: railX, y: destino.y },
          destino,
        ];
      }
      break;
    }
  }

  return simplificarPontosOrtogonais(brutos);
}

export function construirPathOrtogonalArredondado(
  pontos: readonly PontoMapa[],
  raio = RAIO_CANTO_PADRAO,
): string {
  const limpos = simplificarPontosOrtogonais(pontos);
  if (limpos.length === 0) {
    return '';
  }
  if (limpos.length === 1) {
    return `M ${limpos[0].x} ${limpos[0].y}`;
  }
  if (limpos.length === 2) {
    return `M ${limpos[0].x} ${limpos[0].y} L ${limpos[1].x} ${limpos[1].y}`;
  }

  const segmentos: string[] = [`M ${limpos[0].x} ${limpos[0].y}`];

  for (let i = 1; i < limpos.length - 1; i += 1) {
    const anterior = limpos[i - 1];
    const atual = limpos[i];
    const proximo = limpos[i + 1];

    const vAntesX = anterior.x - atual.x;
    const vAntesY = anterior.y - atual.y;
    const vDepoisX = proximo.x - atual.x;
    const vDepoisY = proximo.y - atual.y;

    const compAntes = Math.hypot(vAntesX, vAntesY);
    const compDepois = Math.hypot(vDepoisX, vDepoisY);
    const r = Math.min(raio, compAntes / 2, compDepois / 2);

    if (r < 0.5) {
      segmentos.push(`L ${atual.x} ${atual.y}`);
      continue;
    }

    const inicioCurvaX = arredondar2(atual.x + (vAntesX / compAntes) * r);
    const inicioCurvaY = arredondar2(atual.y + (vAntesY / compAntes) * r);
    const fimCurvaX = arredondar2(atual.x + (vDepoisX / compDepois) * r);
    const fimCurvaY = arredondar2(atual.y + (vDepoisY / compDepois) * r);

    segmentos.push(
      `L ${inicioCurvaX} ${inicioCurvaY} Q ${atual.x} ${atual.y} ${fimCurvaX} ${fimCurvaY}`,
    );
  }

  const ultimo = limpos[limpos.length - 1];
  segmentos.push(`L ${ultimo.x} ${ultimo.y}`);
  return segmentos.join(' ');
}

function comprimentoPolilinha(pontos: readonly PontoMapa[]): number {
  let total = 0;
  for (let i = 0; i < pontos.length - 1; i += 1) {
    total += Math.hypot(
      pontos[i + 1].x - pontos[i].x,
      pontos[i + 1].y - pontos[i].y,
    );
  }
  return total;
}

function coletarObstaculos(
  todasCaixas: readonly CaixaNoMapa[],
  sourceId: string,
  targetId: string,
): CaixaNoMapa[] {
  return todasCaixas.filter(
    (caixa) => caixa.id !== sourceId && caixa.id !== targetId,
  );
}

function temReversao180(pontos: readonly PontoMapa[]): boolean {
  for (let i = 1; i < pontos.length - 1; i += 1) {
    const v1x = pontos[i].x - pontos[i - 1].x;
    const v1y = pontos[i].y - pontos[i - 1].y;
    const v2x = pontos[i + 1].x - pontos[i].x;
    const v2y = pontos[i + 1].y - pontos[i].y;
    const c1 = Math.hypot(v1x, v1y);
    const c2 = Math.hypot(v2x, v2y);
    if (c1 < 0.5 || c2 < 0.5) {
      continue;
    }
    const cosseno = (v1x * v2x + v1y * v2y) / (c1 * c2);
    if (cosseno < -0.99) {
      return true;
    }
  }
  return false;
}

function pontoEstritamenteDentroDaCaixa(
  ponto: PontoMapa,
  caixa: CaixaNoMapa,
): boolean {
  return (
    ponto.x > caixa.x + 0.5 &&
    ponto.x < caixa.x + caixa.largura - 0.5 &&
    ponto.y > caixa.y + 0.5 &&
    ponto.y < caixa.y + caixa.altura - 0.5
  );
}

function polilinhaAtravessaExtremidades(
  pontos: readonly PontoMapa[],
  origemCaixa: CaixaNoMapa,
  destinoCaixa: CaixaNoMapa,
): boolean {
  if (pontos.length < 2) {
    return false;
  }

  // Verifica se o primeiro segmento entra para dentro da origem ou o último sai de dentro do destino
  const meioInicio: PontoMapa = {
    x: (pontos[0].x + pontos[1].x) / 2,
    y: (pontos[0].y + pontos[1].y) / 2,
  };
  if (pontoEstritamenteDentroDaCaixa(meioInicio, origemCaixa)) {
    return true;
  }

  const ultimoIdx = pontos.length - 1;
  const meioFim: PontoMapa = {
    x: (pontos[ultimoIdx - 1].x + pontos[ultimoIdx].x) / 2,
    y: (pontos[ultimoIdx - 1].y + pontos[ultimoIdx].y) / 2,
  };
  if (pontoEstritamenteDentroDaCaixa(meioFim, destinoCaixa)) {
    return true;
  }

  // Segmentos intermediários não podem cortar o interior da origem nem do destino
  for (let i = 1; i < pontos.length - 2; i += 1) {
    if (
      segmentoInterceptaCaixa(pontos[i], pontos[i + 1], origemCaixa, -0.5) ||
      segmentoInterceptaCaixa(pontos[i], pontos[i + 1], destinoCaixa, -0.5)
    ) {
      return true;
    }
  }

  return false;
}

function testarPlano(
  origemCaixa: CaixaNoMapa,
  destinoCaixa: CaixaNoMapa,
  ladoOrigem: LadoHandleMapa,
  ladoDestino: LadoHandleMapa,
  plano: PlanoTrilhoAresta,
  obstaculos: readonly CaixaNoMapa[],
): { readonly livre: boolean; readonly primeiroObstaculo: CaixaNoMapa | null; readonly pontos: PontoMapa[] } {
  const pontos = calcularPontosTrilho(
    pontoDoLadoCaixa(origemCaixa, ladoOrigem),
    pontoDoLadoCaixa(destinoCaixa, ladoDestino),
    plano,
    ladoOrigem,
    ladoDestino,
  );
  if (
    temReversao180(pontos) ||
    polilinhaAtravessaExtremidades(pontos, origemCaixa, destinoCaixa)
  ) {
    return { livre: false, primeiroObstaculo: null, pontos };
  }
  const primeiroObstaculo = encontrarPrimeiroObstaculo(
    pontos,
    obstaculos,
    MARGEM_COLISAO,
  );
  return { livre: primeiroObstaculo === null, primeiroObstaculo, pontos };
}

function tentarBarramentoHorizontalComAjuste(
  origemCaixa: CaixaNoMapa,
  destinoCaixa: CaixaNoMapa,
  ladoOrigem: 'direita' | 'esquerda',
  ladoDestino: 'topo' | 'baixo',
  trunkX: number,
  railYInicial: number,
  obstaculos: readonly CaixaNoMapa[],
): RotaArestaMapa | null {
  let railY = Math.round(railYInicial);

  for (let tentativa = 0; tentativa < MAX_TENTATIVAS_DESVIO; tentativa += 1) {
    const plano: PlanoTrilhoAresta = {
      formato: 'barramento-horizontal',
      trunkX,
      railY,
    };
    const teste = testarPlano(
      origemCaixa,
      destinoCaixa,
      ladoOrigem,
      ladoDestino,
      plano,
      obstaculos,
    );
    if (teste.livre) {
      return { ladoOrigem, ladoDestino, modo: 'trilho', planoTrilho: plano };
    }

    const obs = teste.primeiroObstaculo;
    if (!obs) {
      break;
    }

    // Se o obstáculo bloqueia diretamente a entrada vertical do card alvo, não dá para entrar por este lado
    const alvoCentroX = destinoCaixa.x + destinoCaixa.largura / 2;
    const bloqueiaEntradaVertical =
      alvoCentroX >= obs.x - MARGEM_COLISAO &&
      alvoCentroX <= obs.x + obs.largura + MARGEM_COLISAO &&
      (ladoDestino === 'topo'
        ? obs.y + obs.altura <= destinoCaixa.y + 4
        : obs.y >= destinoCaixa.y + destinoCaixa.altura - 4);
    if (bloqueiaEntradaVertical) {
      return null;
    }

    const proximoRailY =
      ladoDestino === 'topo'
        ? Math.round(obs.y - FOLGA_TRILHO)
        : Math.round(obs.y + obs.altura + FOLGA_TRILHO);
    if (proximoRailY === railY) {
      break;
    }
    railY = proximoRailY;
  }

  return null;
}

function tentarDesvioHorizontalComAjuste(
  origemCaixa: CaixaNoMapa,
  destinoCaixa: CaixaNoMapa,
  ladoOrigem: 'direita' | 'esquerda',
  trunkX: number,
  railYInicial: number,
  sentido: 'acima' | 'abaixo',
  obstaculos: readonly CaixaNoMapa[],
): RotaArestaMapa | null {
  const ladoDestino: 'esquerda' | 'direita' =
    ladoOrigem === 'direita' ? 'esquerda' : 'direita';
  const entradaX =
    ladoDestino === 'esquerda'
      ? Math.round(destinoCaixa.x - FOLGA_TRILHO)
      : Math.round(destinoCaixa.x + destinoCaixa.largura + FOLGA_TRILHO);
  let railY = Math.round(railYInicial);

  for (let tentativa = 0; tentativa < MAX_TENTATIVAS_DESVIO; tentativa += 1) {
    const plano: PlanoTrilhoAresta = {
      formato: 'desvio-horizontal',
      trunkX,
      railY,
      entradaX,
    };
    const teste = testarPlano(
      origemCaixa,
      destinoCaixa,
      ladoOrigem,
      ladoDestino,
      plano,
      obstaculos,
    );
    if (teste.livre) {
      return { ladoOrigem, ladoDestino, modo: 'trilho', planoTrilho: plano };
    }

    const obs = teste.primeiroObstaculo;
    if (!obs) {
      break;
    }
    const proximoRailY =
      sentido === 'acima'
        ? Math.round(obs.y - FOLGA_TRILHO)
        : Math.round(obs.y + obs.altura + FOLGA_TRILHO);
    if (proximoRailY === railY) {
      break;
    }
    railY = proximoRailY;
  }

  return null;
}

function calcularTrunkXHorizontal(
  pai: CaixaNoMapa,
  grupo: readonly { readonly caixa: CaixaNoMapa }[],
  direcao: 'direita' | 'esquerda',
  todasCaixas: readonly CaixaNoMapa[],
): number {
  const paiMinY = pai.y - 40;
  const paiMaxY = pai.y + pai.altura + 40;

  if (direcao === 'direita') {
    const bordaPai = pai.x + pai.largura;
    let limiteFrente = Math.min(...grupo.map((item) => item.caixa.x));
    for (const caixa of todasCaixas) {
      if (
        caixa.id !== pai.id &&
        caixa.x > bordaPai + 12 &&
        caixa.x < limiteFrente &&
        caixa.y < paiMaxY &&
        caixa.y + caixa.altura > paiMinY
      ) {
        limiteFrente = caixa.x;
      }
    }
    const vao = limiteFrente - bordaPai;
    return vao > 0 ? Math.round(bordaPai + vao / 2) : Math.round(bordaPai + 18);
  }

  const bordaPai = pai.x;
  let limiteFrente = Math.max(
    ...grupo.map((item) => item.caixa.x + item.caixa.largura),
  );
  for (const caixa of todasCaixas) {
    const direita = caixa.x + caixa.largura;
    if (
      caixa.id !== pai.id &&
      direita < bordaPai - 12 &&
      direita > limiteFrente &&
      caixa.y < paiMaxY &&
      caixa.y + caixa.altura > paiMinY
    ) {
      limiteFrente = direita;
    }
  }
  const vao = bordaPai - limiteFrente;
  return vao > 0 ? Math.round(bordaPai - vao / 2) : Math.round(bordaPai - 18);
}

interface ItemGrupoHierarquia {
  readonly aresta: ArestaParaRoteamento;
  readonly caixa: CaixaNoMapa;
}

function agruparEmBandasPorY(
  itens: readonly ItemGrupoHierarquia[],
  ascendente: boolean,
): ItemGrupoHierarquia[][] {
  const ordenados = [...itens].sort((a, b) =>
    ascendente ? a.caixa.y - b.caixa.y : b.caixa.y - a.caixa.y,
  );
  const bandas: ItemGrupoHierarquia[][] = [];

  for (const item of ordenados) {
    const ultima = bandas[bandas.length - 1];
    if (
      ultima &&
      Math.abs(item.caixa.y - ultima[0].caixa.y) <= TOLERANCIA_BANDA
    ) {
      ultima.push(item);
    } else {
      bandas.push([item]);
    }
  }

  return bandas;
}

function rotearQuadranteHorizontal(
  pai: CaixaNoMapa,
  grupo: readonly ItemGrupoHierarquia[],
  direcao: 'direita' | 'esquerda',
  todasCaixas: readonly CaixaNoMapa[],
  resultado: Map<string, RotaArestaMapa>,
): void {
  const trunkX = calcularTrunkXHorizontal(pai, grupo, direcao, todasCaixas);
  const bandas = agruparEmBandasPorY(grupo, true);
  const globalMinTop = Math.min(...grupo.map((item) => item.caixa.y));
  const globalMaxBottom = Math.max(
    ...grupo.map((item) => item.caixa.y + item.caixa.altura),
  );

  const resumoBandas = bandas.map((banda) => ({
    itens: banda,
    minTop: Math.min(...banda.map((item) => item.caixa.y)),
    maxBottom: Math.max(...banda.map((item) => item.caixa.y + item.caixa.altura)),
  }));

  resumoBandas.forEach((banda, idxBanda) => {
    const ehPrimeira = idxBanda === 0;
    const ehUltima = idxBanda === resumoBandas.length - 1;
    const preferirBaixo = resumoBandas.length >= 2 && ehUltima;

    const prevMaxBottom = ehPrimeira
      ? Number.NEGATIVE_INFINITY
      : resumoBandas[idxBanda - 1].maxBottom;
    const nextMinTop = ehUltima
      ? Number.POSITIVE_INFINITY
      : resumoBandas[idxBanda + 1].minTop;

    const vaoAcima = banda.minTop - prevMaxBottom;
    const railTopoInicial = ehPrimeira
      ? banda.minTop - FOLGA_TRILHO
      : vaoAcima >= 18
        ? (prevMaxBottom + banda.minTop) / 2
        : globalMinTop - FOLGA_TRILHO;

    const vaoAbaixo = nextMinTop - banda.maxBottom;
    const railBaixoInicial = ehUltima
      ? banda.maxBottom + FOLGA_TRILHO
      : vaoAbaixo >= 18
        ? (banda.maxBottom + nextMinTop) / 2
        : globalMaxBottom + FOLGA_TRILHO;

    for (const item of banda.itens) {
      const obstaculos = coletarObstaculos(
        todasCaixas,
        pai.id,
        item.caixa.id,
      );

      const tentarTopo = () =>
        tentarBarramentoHorizontalComAjuste(
          pai,
          item.caixa,
          direcao,
          'topo',
          trunkX,
          railTopoInicial,
          obstaculos,
        ) ??
        tentarBarramentoHorizontalComAjuste(
          pai,
          item.caixa,
          direcao,
          'topo',
          trunkX,
          globalMinTop - FOLGA_TRILHO,
          obstaculos,
        );

      const tentarBaixo = () =>
        tentarBarramentoHorizontalComAjuste(
          pai,
          item.caixa,
          direcao,
          'baixo',
          trunkX,
          railBaixoInicial,
          obstaculos,
        ) ??
        tentarBarramentoHorizontalComAjuste(
          pai,
          item.caixa,
          direcao,
          'baixo',
          trunkX,
          globalMaxBottom + FOLGA_TRILHO,
          obstaculos,
        );

      let rota: RotaArestaMapa | null = preferirBaixo
        ? (tentarBaixo() ?? tentarTopo())
        : (tentarTopo() ?? tentarBaixo());

      if (!rota) {
        rota =
          (preferirBaixo
            ? tentarDesvioHorizontalComAjuste(
                pai,
                item.caixa,
                direcao,
                trunkX,
                globalMaxBottom + FOLGA_TRILHO,
                'abaixo',
                obstaculos,
              ) ??
              tentarDesvioHorizontalComAjuste(
                pai,
                item.caixa,
                direcao,
                trunkX,
                globalMinTop - FOLGA_TRILHO,
                'acima',
                obstaculos,
              )
            : tentarDesvioHorizontalComAjuste(
                pai,
                item.caixa,
                direcao,
                trunkX,
                globalMinTop - FOLGA_TRILHO,
                'acima',
                obstaculos,
              ) ??
              tentarDesvioHorizontalComAjuste(
                pai,
                item.caixa,
                direcao,
                trunkX,
                globalMaxBottom + FOLGA_TRILHO,
                'abaixo',
                obstaculos,
              ));
      }

      if (!rota) {
        const ladoOpostoDirecao = ladoOposto(direcao);
        rota = {
          ladoOrigem: direcao,
          ladoDestino: ladoOpostoDirecao,
          modo: 'bezier',
        };
      }

      resultado.set(item.aresta.id, rota);
    }
  });
}

function calcularTrunkYVertical(
  pai: CaixaNoMapa,
  grupo: readonly ItemGrupoHierarquia[],
  direcao: 'baixo' | 'topo',
  todasCaixas: readonly CaixaNoMapa[],
): number {
  const paiMinX = pai.x - 40;
  const paiMaxX = pai.x + pai.largura + 40;

  if (direcao === 'baixo') {
    const bordaPai = pai.y + pai.altura;
    let limiteFrente = Math.min(...grupo.map((item) => item.caixa.y));
    for (const caixa of todasCaixas) {
      if (
        caixa.id !== pai.id &&
        caixa.y > bordaPai + 12 &&
        caixa.y < limiteFrente &&
        caixa.x < paiMaxX &&
        caixa.x + caixa.largura > paiMinX
      ) {
        limiteFrente = caixa.y;
      }
    }
    const vao = limiteFrente - bordaPai;
    return vao > 0 ? Math.round(bordaPai + vao / 2) : Math.round(bordaPai + 18);
  }

  const bordaPai = pai.y;
  let limiteFrente = Math.max(
    ...grupo.map((item) => item.caixa.y + item.caixa.altura),
  );
  for (const caixa of todasCaixas) {
    const base = caixa.y + caixa.altura;
    if (
      caixa.id !== pai.id &&
      base < bordaPai - 12 &&
      base > limiteFrente &&
      caixa.x < paiMaxX &&
      caixa.x + caixa.largura > paiMinX
    ) {
      limiteFrente = base;
    }
  }
  const vao = bordaPai - limiteFrente;
  return vao > 0 ? Math.round(bordaPai - vao / 2) : Math.round(bordaPai - 18);
}

function tentarBarramentoVerticalComAjuste(
  origemCaixa: CaixaNoMapa,
  destinoCaixa: CaixaNoMapa,
  ladoOrigem: 'baixo' | 'topo',
  ladoDestino: 'esquerda' | 'direita',
  trunkY: number,
  railXInicial: number,
  obstaculos: readonly CaixaNoMapa[],
): RotaArestaMapa | null {
  let railX = Math.round(railXInicial);

  for (let tentativa = 0; tentativa < MAX_TENTATIVAS_DESVIO; tentativa += 1) {
    const plano: PlanoTrilhoAresta = {
      formato: 'barramento-vertical',
      trunkY,
      railX,
    };
    const teste = testarPlano(
      origemCaixa,
      destinoCaixa,
      ladoOrigem,
      ladoDestino,
      plano,
      obstaculos,
    );
    if (teste.livre) {
      return { ladoOrigem, ladoDestino, modo: 'trilho', planoTrilho: plano };
    }

    const obs = teste.primeiroObstaculo;
    if (!obs) {
      break;
    }
    const proximoRailX =
      ladoDestino === 'esquerda'
        ? Math.round(obs.x - FOLGA_TRILHO)
        : Math.round(obs.x + obs.largura + FOLGA_TRILHO);
    if (proximoRailX === railX) {
      break;
    }
    railX = proximoRailX;
  }

  return null;
}

function tentarDesvioVerticalComAjuste(
  origemCaixa: CaixaNoMapa,
  destinoCaixa: CaixaNoMapa,
  ladoOrigem: 'baixo' | 'topo',
  ladoDestino: 'topo' | 'baixo',
  trunkY: number,
  outerXInicial: number,
  railY: number,
  sentidoLateral: 'esquerda' | 'direita',
  obstaculos: readonly CaixaNoMapa[],
): RotaArestaMapa | null {
  let outerX = Math.round(outerXInicial);

  for (let tentativa = 0; tentativa < MAX_TENTATIVAS_DESVIO; tentativa += 1) {
    const plano: PlanoTrilhoAresta = {
      formato: 'desvio-vertical',
      trunkY,
      outerX,
      railY: Math.round(railY),
    };
    const teste = testarPlano(
      origemCaixa,
      destinoCaixa,
      ladoOrigem,
      ladoDestino,
      plano,
      obstaculos,
    );
    if (teste.livre) {
      return { ladoOrigem, ladoDestino, modo: 'trilho', planoTrilho: plano };
    }

    const obs = teste.primeiroObstaculo;
    if (!obs) {
      break;
    }
    const proximoOuterX =
      sentidoLateral === 'esquerda'
        ? Math.round(obs.x - FOLGA_TRILHO)
        : Math.round(obs.x + obs.largura + FOLGA_TRILHO);
    if (proximoOuterX === outerX) {
      break;
    }
    outerX = proximoOuterX;
  }

  return null;
}

function tentarSaidaLateralParaVertical(
  origemCaixa: CaixaNoMapa,
  destinoCaixa: CaixaNoMapa,
  railXEsquerda: number,
  railXDireita: number,
  obstaculos: readonly CaixaNoMapa[],
): RotaArestaMapa | null {
  const planoEsq: PlanoTrilhoAresta = {
    formato: 'arco-externo',
    eixo: 'vertical',
    coordenadaTrilho: Math.round(Math.min(railXEsquerda, origemCaixa.x - FOLGA_TRILHO)),
  };
  if (
    testarPlano(
      origemCaixa,
      destinoCaixa,
      'esquerda',
      'esquerda',
      planoEsq,
      obstaculos,
    ).livre
  ) {
    return {
      ladoOrigem: 'esquerda',
      ladoDestino: 'esquerda',
      modo: 'trilho',
      planoTrilho: planoEsq,
    };
  }

  const planoDir: PlanoTrilhoAresta = {
    formato: 'arco-externo',
    eixo: 'vertical',
    coordenadaTrilho: Math.round(
      Math.max(railXDireita, origemCaixa.x + origemCaixa.largura + FOLGA_TRILHO),
    ),
  };
  if (
    testarPlano(
      origemCaixa,
      destinoCaixa,
      'direita',
      'direita',
      planoDir,
      obstaculos,
    ).livre
  ) {
    return {
      ladoOrigem: 'direita',
      ladoDestino: 'direita',
      modo: 'trilho',
      planoTrilho: planoDir,
    };
  }

  return null;
}

function rotearQuadranteVertical(
  pai: CaixaNoMapa,
  grupo: readonly ItemGrupoHierarquia[],
  direcao: 'baixo' | 'topo',
  todasCaixas: readonly CaixaNoMapa[],
  resultado: Map<string, RotaArestaMapa>,
): void {
  const trunkY = calcularTrunkYVertical(pai, grupo, direcao, todasCaixas);
  const linhas = agruparEmBandasPorY(grupo, direcao === 'baixo');
  const minXGrupo = Math.min(...grupo.map((item) => item.caixa.x));
  const maxXGrupo = Math.max(...grupo.map((item) => item.caixa.x));
  const maxDireitaGrupo = Math.max(
    ...grupo.map((item) => item.caixa.x + item.caixa.largura),
  );
  const ladoFrente: 'topo' | 'baixo' = direcao === 'baixo' ? 'topo' : 'baixo';

  const colunaUnica =
    linhas.every((linha) => linha.length === 1) && maxXGrupo - minXGrupo <= 40;

  if (colunaUnica) {
    const railEsquerda = minXGrupo - FOLGA_TRILHO;
    const railDireita = maxDireitaGrupo + FOLGA_TRILHO;

    for (const item of grupo) {
      const obstaculos = coletarObstaculos(todasCaixas, pai.id, item.caixa.id);
      const rota =
        tentarBarramentoVerticalComAjuste(
          pai,
          item.caixa,
          direcao,
          'esquerda',
          trunkY,
          railEsquerda,
          obstaculos,
        ) ??
        tentarBarramentoVerticalComAjuste(
          pai,
          item.caixa,
          direcao,
          'direita',
          trunkY,
          railDireita,
          obstaculos,
        ) ??
        tentarSaidaLateralParaVertical(
          pai,
          item.caixa,
          railEsquerda,
          railDireita,
          obstaculos,
        ) ?? {
          ladoOrigem: direcao,
          ladoDestino: ladoFrente,
          modo: 'bezier' as const,
        };
      resultado.set(item.aresta.id, rota);
    }
    return;
  }

  // Multi-linha em abaixo/acima: fileira 0 sai direto de trunkY; fileiras seguintes contornam pela lateral externa
  const resumoLinhas = linhas.map((linha) => ({
    itens: linha,
    minTop: Math.min(...linha.map((item) => item.caixa.y)),
    maxBottom: Math.max(...linha.map((item) => item.caixa.y + item.caixa.altura)),
  }));

  const globalMinTop = Math.min(...grupo.map((item) => item.caixa.y));
  const globalMaxBottom = Math.max(
    ...grupo.map((item) => item.caixa.y + item.caixa.altura),
  );

  // Calcula outerLeftX/outerRightX considerando todos os obstáculos na faixa vertical do grupo
  let outerLeftX = minXGrupo - FOLGA_TRILHO;
  let outerRightX = maxDireitaGrupo + FOLGA_TRILHO;
  for (const caixa of todasCaixas) {
    if (caixa.id === pai.id) {
      continue;
    }
    const naFaixaVertical =
      caixa.y + caixa.altura > Math.min(trunkY, globalMinTop) - MARGEM_COLISAO &&
      caixa.y < Math.max(trunkY, globalMaxBottom) + MARGEM_COLISAO;
    if (naFaixaVertical) {
      if (caixa.x < outerLeftX + MARGEM_COLISAO && caixa.x + caixa.largura > minXGrupo - 40) {
        outerLeftX = Math.min(outerLeftX, caixa.x - FOLGA_TRILHO);
      }
      if (
        caixa.x + caixa.largura > outerRightX - MARGEM_COLISAO &&
        caixa.x < maxDireitaGrupo + 40
      ) {
        outerRightX = Math.max(
          outerRightX,
          caixa.x + caixa.largura + FOLGA_TRILHO,
        );
      }
    }
  }

  resumoLinhas.forEach((linha, idxLinha) => {
    for (const item of linha.itens) {
      const obstaculos = coletarObstaculos(todasCaixas, pai.id, item.caixa.id);

      if (idxLinha === 0) {
        const planoDireto: PlanoTrilhoAresta = {
          formato: 'desvio-vertical',
          trunkY,
          outerX: Math.round(pai.x + pai.largura / 2),
          railY: trunkY,
        };
        if (
          testarPlano(
            pai,
            item.caixa,
            direcao,
            ladoFrente,
            planoDireto,
            obstaculos,
          ).livre
        ) {
          resultado.set(item.aresta.id, {
            ladoOrigem: direcao,
            ladoDestino: ladoFrente,
            modo: 'trilho',
            planoTrilho: planoDireto,
          });
          continue;
        }
      }

      const linhaAnterior = idxLinha > 0 ? resumoLinhas[idxLinha - 1] : null;
      const corredorY = linhaAnterior
        ? direcao === 'baixo'
          ? (linhaAnterior.maxBottom + linha.minTop) / 2
          : (linha.maxBottom + linhaAnterior.minTop) / 2
        : trunkY;

      const ladoOpostoFrente: 'topo' | 'baixo' =
        ladoFrente === 'topo' ? 'baixo' : 'topo';
      const railExternoY =
        direcao === 'baixo'
          ? globalMaxBottom + FOLGA_TRILHO
          : globalMinTop - FOLGA_TRILHO;

      const rota =
        tentarDesvioVerticalComAjuste(
          pai,
          item.caixa,
          direcao,
          ladoFrente,
          trunkY,
          outerLeftX,
          corredorY,
          'esquerda',
          obstaculos,
        ) ??
        tentarDesvioVerticalComAjuste(
          pai,
          item.caixa,
          direcao,
          ladoFrente,
          trunkY,
          outerRightX,
          corredorY,
          'direita',
          obstaculos,
        ) ??
        tentarBarramentoVerticalComAjuste(
          pai,
          item.caixa,
          direcao,
          'esquerda',
          trunkY,
          item.caixa.x - FOLGA_TRILHO,
          obstaculos,
        ) ??
        tentarBarramentoVerticalComAjuste(
          pai,
          item.caixa,
          direcao,
          'direita',
          trunkY,
          item.caixa.x + item.caixa.largura + FOLGA_TRILHO,
          obstaculos,
        ) ??
        tentarBarramentoVerticalComAjuste(
          pai,
          item.caixa,
          direcao,
          'esquerda',
          trunkY,
          outerLeftX,
          obstaculos,
        ) ??
        tentarDesvioVerticalComAjuste(
          pai,
          item.caixa,
          direcao,
          ladoOpostoFrente,
          trunkY,
          outerLeftX,
          railExternoY,
          'esquerda',
          obstaculos,
        ) ??
        tentarSaidaLateralParaVertical(
          pai,
          item.caixa,
          outerLeftX,
          outerRightX,
          obstaculos,
        ) ?? {
          ladoOrigem: direcao,
          ladoDestino: ladoFrente,
          modo: 'bezier' as const,
        };

      resultado.set(item.aresta.id, rota);
    }
  });
}

function ajustarCoordenadaSemConflitoDeFaixa(
  coordenadaBase: number,
  sentido: 1 | -1,
  eixo: 'horizontal' | 'vertical',
  lado: LadoHandleMapa,
  inicio: number,
  fim: number,
  faixasUsadas: readonly FaixaDependenciaUsada[],
): number {
  let coordenada = Math.round(coordenadaBase);
  for (let tentativa = 0; tentativa < 8; tentativa += 1) {
    const conflito = faixasUsadas.some(
      (faixa) =>
        faixa.eixo === eixo &&
        faixa.lado === lado &&
        Math.abs(faixa.coordenada - coordenada) < PASSO_FAIXA_DEPENDENCIA - 1 &&
        Math.min(fim, faixa.fim) > Math.max(inicio, faixa.inicio),
    );
    if (!conflito) {
      return coordenada;
    }
    coordenada += sentido * PASSO_FAIXA_DEPENDENCIA;
  }
  return coordenada;
}

function tentarArcoExternoDependencia(
  origem: CaixaNoMapa,
  destino: CaixaNoMapa,
  lado: LadoHandleMapa,
  coordenadaInicial: number,
  obstaculos: readonly CaixaNoMapa[],
  faixasUsadas: readonly FaixaDependenciaUsada[],
): { readonly rota: RotaArestaMapa; readonly faixa: FaixaDependenciaUsada; readonly comprimento: number } | null {
  const eixo: 'horizontal' | 'vertical' =
    lado === 'topo' || lado === 'baixo' ? 'horizontal' : 'vertical';
  const sentido: 1 | -1 = lado === 'baixo' || lado === 'direita' ? 1 : -1;

  const pontoOrigem = pontoDoLadoCaixa(origem, lado);
  const pontoDestino = pontoDoLadoCaixa(destino, lado);
  const inicio =
    eixo === 'horizontal'
      ? Math.min(pontoOrigem.x, pontoDestino.x)
      : Math.min(pontoOrigem.y, pontoDestino.y);
  const fim =
    eixo === 'horizontal'
      ? Math.max(pontoOrigem.x, pontoDestino.x)
      : Math.max(pontoOrigem.y, pontoDestino.y);

  let coordenada = ajustarCoordenadaSemConflitoDeFaixa(
    coordenadaInicial,
    sentido,
    eixo,
    lado,
    inicio,
    fim,
    faixasUsadas,
  );

  for (let tentativa = 0; tentativa < MAX_TENTATIVAS_DESVIO; tentativa += 1) {
    const plano: PlanoTrilhoAresta = {
      formato: 'arco-externo',
      eixo,
      coordenadaTrilho: coordenada,
    };
    const teste = testarPlano(origem, destino, lado, lado, plano, obstaculos);
    if (teste.livre) {
      return {
        rota: {
          ladoOrigem: lado,
          ladoDestino: lado,
          modo: 'trilho',
          planoTrilho: plano,
        },
        faixa: { eixo, lado, coordenada, inicio, fim },
        comprimento: comprimentoPolilinha(teste.pontos),
      };
    }

    const obs = teste.primeiroObstaculo;
    if (!obs) {
      break;
    }

    const baseProxima =
      eixo === 'horizontal'
        ? sentido === 1
          ? obs.y + obs.altura + FOLGA_DEPENDENCIA
          : obs.y - FOLGA_DEPENDENCIA
        : sentido === 1
          ? obs.x + obs.largura + FOLGA_DEPENDENCIA
          : obs.x - FOLGA_DEPENDENCIA;

    const proxima = ajustarCoordenadaSemConflitoDeFaixa(
      baseProxima,
      sentido,
      eixo,
      lado,
      inicio,
      fim,
      faixasUsadas,
    );
    if (proxima === coordenada) {
      break;
    }
    coordenada = proxima;
  }

  return null;
}

function tentarCorredorZDependencia(
  origem: CaixaNoMapa,
  destino: CaixaNoMapa,
  obstaculos: readonly CaixaNoMapa[],
  faixasUsadas: readonly FaixaDependenciaUsada[],
): { readonly rota: RotaArestaMapa; readonly faixa: FaixaDependenciaUsada; readonly comprimento: number } | null {
  // Quebra de linha para baixo (ex.: fim da fileira 0 -> início da fileira 1 em grade/abaixo)
  if (destino.y >= origem.y + origem.altura + 8) {
    const inicioX = Math.min(
      origem.x + origem.largura / 2,
      destino.x + destino.largura / 2,
    );
    const fimX = Math.max(
      origem.x + origem.largura / 2,
      destino.x + destino.largura / 2,
    );
    const espacoVertical = destino.y - (origem.y + origem.altura);
    const meioY =
      espacoVertical >= 30
        ? (origem.y + origem.altura + destino.y) / 2 + 6
        : (origem.y + origem.altura + destino.y) / 2;
    const coordenada = ajustarCoordenadaSemConflitoDeFaixa(
      meioY,
      1,
      'horizontal',
      'baixo',
      inicioX,
      fimX,
      faixasUsadas,
    );
    const plano: PlanoTrilhoAresta = {
      formato: 'arco-externo',
      eixo: 'horizontal',
      coordenadaTrilho: coordenada,
    };
    const teste = testarPlano(
      origem,
      destino,
      'baixo',
      'topo',
      plano,
      obstaculos,
    );
    if (teste.livre) {
      return {
        rota: {
          ladoOrigem: 'baixo',
          ladoDestino: 'topo',
          modo: 'trilho',
          planoTrilho: plano,
        },
        faixa: {
          eixo: 'horizontal',
          lado: 'baixo',
          coordenada,
          inicio: inicioX,
          fim: fimX,
        },
        comprimento: comprimentoPolilinha(teste.pontos),
      };
    }
  }

  // Quebra de linha para cima (ex.: acima multi-linha)
  if (origem.y >= destino.y + destino.altura + 8) {
    const inicioX = Math.min(
      origem.x + origem.largura / 2,
      destino.x + destino.largura / 2,
    );
    const fimX = Math.max(
      origem.x + origem.largura / 2,
      destino.x + destino.largura / 2,
    );
    const meioY = (destino.y + destino.altura + origem.y) / 2;
    const coordenada = ajustarCoordenadaSemConflitoDeFaixa(
      meioY,
      -1,
      'horizontal',
      'topo',
      inicioX,
      fimX,
      faixasUsadas,
    );
    const plano: PlanoTrilhoAresta = {
      formato: 'arco-externo',
      eixo: 'horizontal',
      coordenadaTrilho: coordenada,
    };
    const teste = testarPlano(
      origem,
      destino,
      'topo',
      'baixo',
      plano,
      obstaculos,
    );
    if (teste.livre) {
      return {
        rota: {
          ladoOrigem: 'topo',
          ladoDestino: 'baixo',
          modo: 'trilho',
          planoTrilho: plano,
        },
        faixa: {
          eixo: 'horizontal',
          lado: 'topo',
          coordenada,
          inicio: inicioX,
          fim: fimX,
        },
        comprimento: comprimentoPolilinha(teste.pontos),
      };
    }
  }

  // Quebra de coluna horizontal para a direita (ex.: fim da coluna 0 -> início da coluna 1)
  if (destino.x >= origem.x + origem.largura + 8) {
    const inicioY = Math.min(
      origem.y + origem.altura / 2,
      destino.y + destino.altura / 2,
    );
    const fimY = Math.max(
      origem.y + origem.altura / 2,
      destino.y + destino.altura / 2,
    );
    const meioX = (origem.x + origem.largura + destino.x) / 2;
    const coordenada = ajustarCoordenadaSemConflitoDeFaixa(
      meioX,
      1,
      'vertical',
      'direita',
      inicioY,
      fimY,
      faixasUsadas,
    );
    const plano: PlanoTrilhoAresta = {
      formato: 'arco-externo',
      eixo: 'vertical',
      coordenadaTrilho: coordenada,
    };
    const teste = testarPlano(
      origem,
      destino,
      'direita',
      'esquerda',
      plano,
      obstaculos,
    );
    if (teste.livre) {
      return {
        rota: {
          ladoOrigem: 'direita',
          ladoDestino: 'esquerda',
          modo: 'trilho',
          planoTrilho: plano,
        },
        faixa: {
          eixo: 'vertical',
          lado: 'direita',
          coordenada,
          inicio: inicioY,
          fim: fimY,
        },
        comprimento: comprimentoPolilinha(teste.pontos),
      };
    }
  }

  // Quebra de coluna horizontal para a esquerda (ex.: direção esquerda multi-coluna)
  if (origem.x >= destino.x + destino.largura + 8) {
    const inicioY = Math.min(
      origem.y + origem.altura / 2,
      destino.y + destino.altura / 2,
    );
    const fimY = Math.max(
      origem.y + origem.altura / 2,
      destino.y + destino.altura / 2,
    );
    const meioX = (destino.x + destino.largura + origem.x) / 2;
    const coordenada = ajustarCoordenadaSemConflitoDeFaixa(
      meioX,
      -1,
      'vertical',
      'esquerda',
      inicioY,
      fimY,
      faixasUsadas,
    );
    const plano: PlanoTrilhoAresta = {
      formato: 'arco-externo',
      eixo: 'vertical',
      coordenadaTrilho: coordenada,
    };
    const teste = testarPlano(
      origem,
      destino,
      'esquerda',
      'direita',
      plano,
      obstaculos,
    );
    if (teste.livre) {
      return {
        rota: {
          ladoOrigem: 'esquerda',
          ladoDestino: 'direita',
          modo: 'trilho',
          planoTrilho: plano,
        },
        faixa: {
          eixo: 'vertical',
          lado: 'esquerda',
          coordenada,
          inicio: inicioY,
          fim: fimY,
        },
        comprimento: comprimentoPolilinha(teste.pontos),
      };
    }
  }

  return null;
}

function rotearDependencias(
  arestas: readonly ArestaParaRoteamento[],
  caixasPorId: ReadonlyMap<string, CaixaNoMapa>,
  todasCaixas: readonly CaixaNoMapa[],
  resultado: Map<string, RotaArestaMapa>,
): void {
  const faixasUsadas: FaixaDependenciaUsada[] = [];

  for (const aresta of arestas) {
    const origem = caixasPorId.get(aresta.source);
    const destino = caixasPorId.get(aresta.target);
    if (!origem || !destino) {
      resultado.set(aresta.id, {
        ladoOrigem: 'direita',
        ladoDestino: 'esquerda',
        modo: 'bezier',
      });
      continue;
    }

    const diretos = escolherLadosDiretosDependencia(origem, destino);
    const obstaculos = coletarObstaculos(todasCaixas, origem.id, destino.id);

    if (
      bezierLivreDeObstaculos(
        origem,
        diretos.ladoOrigem,
        destino,
        diretos.ladoDestino,
        obstaculos,
      )
    ) {
      resultado.set(aresta.id, {
        ladoOrigem: diretos.ladoOrigem,
        ladoDestino: diretos.ladoDestino,
        modo: 'bezier',
      });
      continue;
    }

    // Há obstáculos no caminho: desvia preferencialmente pelo lado oposto ao barramento de hierarquia
    const eixoHorizontal =
      diretos.ladoOrigem === 'direita' || diretos.ladoOrigem === 'esquerda';

    const minX = Math.min(origem.x, destino.x);
    const maxX = Math.max(origem.x + origem.largura, destino.x + destino.largura);
    const minY = Math.min(origem.y, destino.y);
    const maxY = Math.max(origem.y + origem.altura, destino.y + destino.altura);

    let spanMinTop = minY;
    let spanMaxBottom = maxY;
    let spanMinLeft = minX;
    let spanMaxRight = maxX;

    for (const obs of obstaculos) {
      if (obs.x + obs.largura > minX && obs.x < maxX) {
        spanMinTop = Math.min(spanMinTop, obs.y);
        spanMaxBottom = Math.max(spanMaxBottom, obs.y + obs.altura);
      }
      if (obs.y + obs.altura > minY && obs.y < maxY) {
        spanMinLeft = Math.min(spanMinLeft, obs.x);
        spanMaxRight = Math.max(spanMaxRight, obs.x + obs.largura);
      }
    }

    // Hierarquia prefere topo (horizontal) e esquerda (vertical), então dependência prefere baixo e direita
    const candidatos: readonly { readonly lado: LadoHandleMapa; readonly base: number }[] =
      eixoHorizontal
        ? [
            { lado: 'baixo', base: spanMaxBottom + FOLGA_DEPENDENCIA },
            { lado: 'topo', base: spanMinTop - FOLGA_DEPENDENCIA - 12 },
            { lado: 'direita', base: spanMaxRight + FOLGA_DEPENDENCIA },
            { lado: 'esquerda', base: spanMinLeft - FOLGA_DEPENDENCIA - 12 },
          ]
        : [
            { lado: 'direita', base: spanMaxRight + FOLGA_DEPENDENCIA },
            { lado: 'esquerda', base: spanMinLeft - FOLGA_DEPENDENCIA - 12 },
            { lado: 'baixo', base: spanMaxBottom + FOLGA_DEPENDENCIA },
            { lado: 'topo', base: spanMinTop - FOLGA_DEPENDENCIA - 12 },
          ];

    let escolhido: {
      readonly rota: RotaArestaMapa;
      readonly faixa: FaixaDependenciaUsada;
      readonly comprimento: number;
    } | null = null;

    const tentativasValidas: {
      readonly rota: RotaArestaMapa;
      readonly faixa: FaixaDependenciaUsada;
      readonly comprimento: number;
    }[] = [];

    for (const candidato of candidatos) {
      const tentativa = tentarArcoExternoDependencia(
        origem,
        destino,
        candidato.lado,
        candidato.base,
        obstaculos,
        faixasUsadas,
      );
      if (tentativa) {
        tentativasValidas.push(tentativa);
        if (tentativasValidas.length === 2) {
          break;
        }
      }
    }

    if (tentativasValidas.length === 1) {
      escolhido = tentativasValidas[0];
    } else if (tentativasValidas.length >= 2) {
      const [preferido, alternativo] = tentativasValidas;
      escolhido =
        alternativo.comprimento < preferido.comprimento * 0.65
          ? alternativo
          : preferido;
    }

    if (!escolhido) {
      escolhido = tentarCorredorZDependencia(
        origem,
        destino,
        obstaculos,
        faixasUsadas,
      );
    }

    if (escolhido) {
      faixasUsadas.push(escolhido.faixa);
      resultado.set(aresta.id, escolhido.rota);
    } else {
      resultado.set(aresta.id, {
        ladoOrigem: diretos.ladoOrigem,
        ladoDestino: diretos.ladoDestino,
        modo: 'bezier',
      });
    }
  }
}

export function rotearArestasMapa(
  arestas: readonly ArestaParaRoteamento[],
  caixasPorId: ReadonlyMap<string, CaixaNoMapa>,
): Map<string, RotaArestaMapa> {
  const resultado = new Map<string, RotaArestaMapa>();
  const todasCaixas = Array.from(caixasPorId.values());

  const hierarquiaPorGrupo = new Map<string, ArestaParaRoteamento[]>();
  const dependencias: ArestaParaRoteamento[] = [];

  for (const aresta of arestas) {
    if (aresta.tipo === 'dependencia') {
      dependencias.push(aresta);
      continue;
    }

    const grupoDestino =
      aresta.tipoDestino ??
      (aresta.target.startsWith('obj:')
        ? 'objetivo'
        : aresta.target.startsWith('lnk:')
          ? 'linkMapa'
          : 'tarefa');
    const chaveGrupo = `${aresta.source}|${grupoDestino}`;
    const lista = hierarquiaPorGrupo.get(chaveGrupo) ?? [];
    lista.push(aresta);
    hierarquiaPorGrupo.set(chaveGrupo, lista);
  }

  for (const grupoArestas of hierarquiaPorGrupo.values()) {
    const paiId = grupoArestas[0]?.source;
    const pai = paiId ? caixasPorId.get(paiId) : undefined;
    if (!pai) {
      for (const aresta of grupoArestas) {
        resultado.set(aresta.id, {
          ladoOrigem: 'direita',
          ladoDestino: 'esquerda',
          modo: 'bezier',
        });
      }
      continue;
    }

    const itensValidos: ItemGrupoHierarquia[] = [];
    for (const aresta of grupoArestas) {
      const caixa = caixasPorId.get(aresta.target);
      if (!caixa) {
        resultado.set(aresta.id, {
          ladoOrigem: 'direita',
          ladoDestino: 'esquerda',
          modo: 'bezier',
        });
        continue;
      }
      itensValidos.push({ aresta, caixa });
    }

    const porQuadrante = classificarQuadrantesGrupoHierarquia(
      pai,
      itensValidos,
    );

    for (const quadrante of ['direita', 'esquerda', 'baixo', 'topo'] as const) {
      const itens = porQuadrante[quadrante];
      if (itens.length === 0) {
        continue;
      }

      const ladoDestinoDireto = ladoOposto(quadrante);
      const algumObstruido = itens.some((item) => {
        const obstaculos = coletarObstaculos(
          todasCaixas,
          pai.id,
          item.caixa.id,
        );
        return !bezierLivreDeObstaculos(
          pai,
          quadrante,
          item.caixa,
          ladoDestinoDireto,
          obstaculos,
        );
      });

      if (!algumObstruido) {
        for (const item of itens) {
          resultado.set(item.aresta.id, {
            ladoOrigem: quadrante,
            ladoDestino: ladoDestinoDireto,
            modo: 'bezier',
          });
        }
        continue;
      }

      if (quadrante === 'direita' || quadrante === 'esquerda') {
        rotearQuadranteHorizontal(pai, itens, quadrante, todasCaixas, resultado);
      } else {
        rotearQuadranteVertical(pai, itens, quadrante, todasCaixas, resultado);
      }
    }
  }

  rotearDependencias(dependencias, caixasPorId, todasCaixas, resultado);
  return resultado;
}
