import { indexarHierarquiaObjetivos } from './hierarquia';
import {
  ALTURA_LINK_MAPA,
  chaveNoLinkMapa,
  LARGURA_LINK_MAPA,
} from './linksMapas';
import type {
  DirecaoLayoutMapa,
  LinkMapa,
  Objetivo,
  PosicaoMapa,
  Tarefa,
} from './tipos';

export const LARGURA_OBJETIVO_MAPA = 260;
export const ALTURA_OBJETIVO_MAPA = 260;
export const LARGURA_TAREFA_MAPA = 196;
export const ALTURA_TAREFA_MAPA = 72;

const X_OBJETIVO = 0;
const X_PASSO_META = 320;
const X_PRIMEIRA_COLUNA_TAREFAS = 320;
const X_ESQUERDA_PRIMEIRA_COLUNA = 260;
const LARGURA_COLUNA_TAREFAS = 244;
const ALTURA_LINHA_TAREFA = 112;
const Y_ABAIXO_OBJETIVO = 336;
const Y_ACIMA_OBJETIVO = 148;
const ESPACAMENTO_FAIXAS = 76;
const MAX_ITENS_POR_LINHA_VERTICAL = 4;

export const DIRECAO_LAYOUT_PADRAO: DirecaoLayoutMapa = 'direita';

export const DIRECOES_LAYOUT_MAPA: readonly DirecaoLayoutMapa[] = [
  'direita',
  'abaixo',
  'esquerda',
  'acima',
  'grade',
];

export function ehDirecaoLayoutMapa(valor: unknown): valor is DirecaoLayoutMapa {
  return (
    valor === 'direita' ||
    valor === 'abaixo' ||
    valor === 'esquerda' ||
    valor === 'acima' ||
    valor === 'grade'
  );
}

export function normalizarDirecaoLayout(
  valor: unknown,
  padrao: DirecaoLayoutMapa = DIRECAO_LAYOUT_PADRAO,
): DirecaoLayoutMapa {
  return ehDirecaoLayoutMapa(valor) ? valor : padrao;
}

export function chaveNoObjetivo(id: string): string {
  return `obj:${id}`;
}

export function chaveNoTarefa(id: string): string {
  return `tar:${id}`;
}

export interface EntradaOrganizarPorDia {
  readonly objetivos: readonly Objetivo[];
  readonly tarefas: readonly Tarefa[];
  readonly linksMapas?: readonly LinkMapa[];
  readonly direcoes?: Readonly<Record<string, DirecaoLayoutMapa>>;
}

interface CaixaMapa {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly largura: number;
  readonly altura: number;
}

interface ItemSubarvoreLayout {
  readonly objetivoId: string;
  readonly chaves: readonly string[];
  readonly posAtual: PosicaoMapa;
  readonly caixa: CaixaMapa;
  readonly offsetMinX: number;
  readonly offsetMinY: number;
}

function dimensoesDaChave(chave: string): {
  readonly largura: number;
  readonly altura: number;
} {
  if (chave.startsWith('obj:')) {
    return { largura: LARGURA_OBJETIVO_MAPA, altura: ALTURA_OBJETIVO_MAPA };
  }
  if (chave.startsWith('lnk:')) {
    return { largura: LARGURA_LINK_MAPA, altura: ALTURA_LINK_MAPA };
  }
  return { largura: LARGURA_TAREFA_MAPA, altura: ALTURA_TAREFA_MAPA };
}

function calcularCaixaChaves(
  chaves: readonly string[],
  posicoes: Readonly<Record<string, PosicaoMapa>>,
  posicoesFallback: Readonly<Record<string, PosicaoMapa>>,
): CaixaMapa {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const chave of chaves) {
    const pos = posicoes[chave] ?? posicoesFallback[chave] ?? { x: 0, y: 0 };
    const { largura, altura } = dimensoesDaChave(chave);
    minX = Math.min(minX, pos.x);
    maxX = Math.max(maxX, pos.x + largura);
    minY = Math.min(minY, pos.y);
    maxY = Math.max(maxY, pos.y + altura);
  }

  if (!Number.isFinite(minX)) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0, largura: 0, altura: 0 };
  }

  return {
    minX,
    maxX,
    minY,
    maxY,
    largura: maxX - minX,
    altura: maxY - minY,
  };
}

function coletarChavesSubarvoreLayout(
  raizId: string,
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
): string[] {
  const { porId, filhosPorPai } = indexarHierarquiaObjetivos(objetivos);
  if (!porId.has(raizId)) {
    return [];
  }

  const idsObjetivos = new Set<string>([raizId]);
  const fila: string[] = [raizId];

  while (fila.length > 0) {
    const atualId = fila.shift();
    if (atualId === undefined) {
      continue;
    }
    const filhos = filhosPorPai.get(atualId) ?? [];
    for (const filho of filhos) {
      if (!idsObjetivos.has(filho.id)) {
        idsObjetivos.add(filho.id);
        fila.push(filho.id);
      }
    }
  }

  const chaves: string[] = [];
  for (const id of idsObjetivos) {
    chaves.push(chaveNoObjetivo(id));
  }
  for (const tarefa of tarefas) {
    if (tarefa.objetivoId !== null && idsObjetivos.has(tarefa.objetivoId)) {
      chaves.push(chaveNoTarefa(tarefa.id));
    }
  }
  return chaves;
}

function medirSubarvoreObjetivo(
  objetivoId: string,
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
  posicoes: Readonly<Record<string, PosicaoMapa>>,
  posicoesFallback: Readonly<Record<string, PosicaoMapa>>,
): ItemSubarvoreLayout {
  const chaves = coletarChavesSubarvoreLayout(objetivoId, objetivos, tarefas);
  const chaveRaiz = chaveNoObjetivo(objetivoId);
  const posAtual = posicoes[chaveRaiz] ??
    posicoesFallback[chaveRaiz] ?? { x: X_OBJETIVO, y: 0 };
  const caixa = calcularCaixaChaves(chaves, posicoes, posicoesFallback);

  return {
    objetivoId,
    chaves,
    posAtual,
    caixa,
    offsetMinX: caixa.minX - posAtual.x,
    offsetMinY: caixa.minY - posAtual.y,
  };
}

function posicionarItemSubarvore(
  item: ItemSubarvoreLayout,
  caixaX: number,
  caixaY: number,
  posicoesAtuais: Readonly<Record<string, PosicaoMapa>>,
  posicoesFallback: Readonly<Record<string, PosicaoMapa>>,
  destino: Record<string, PosicaoMapa>,
): void {
  const novoX = Math.round(caixaX - item.offsetMinX);
  const novoY = Math.round(caixaY - item.offsetMinY);
  const dx = novoX - item.posAtual.x;
  const dy = novoY - item.posAtual.y;

  for (const chave of item.chaves) {
    const pos =
      posicoesAtuais[chave] ?? posicoesFallback[chave] ?? { x: 0, y: 0 };
    destino[chave] = {
      x: Math.round(pos.x + dx),
      y: Math.round(pos.y + dy),
    };
  }
}

function dividirItensEmLinhasBalanceadas<T>(itens: readonly T[]): T[][] {
  if (itens.length === 0) {
    return [];
  }
  if (itens.length <= MAX_ITENS_POR_LINHA_VERTICAL) {
    return [[...itens]];
  }

  const qtdLinhas = Math.ceil(itens.length / MAX_ITENS_POR_LINHA_VERTICAL);
  const itensPorLinha = Math.ceil(itens.length / qtdLinhas);
  const linhas: T[][] = [];
  for (let inicio = 0; inicio < itens.length; inicio += itensPorLinha) {
    linhas.push(itens.slice(inicio, inicio + itensPorLinha));
  }
  return linhas;
}

function posicionarFilhosSubarvoresNaDirecao(
  itens: readonly ItemSubarvoreLayout[],
  caixaBase: CaixaMapa,
  ancora: PosicaoMapa,
  direcao: DirecaoLayoutMapa,
  posicoesAtuais: Readonly<Record<string, PosicaoMapa>>,
  posicoesFallback: Readonly<Record<string, PosicaoMapa>>,
  destino: Record<string, PosicaoMapa>,
): void {
  if (itens.length === 0) {
    return;
  }

  const centroX = ancora.x + LARGURA_OBJETIVO_MAPA / 2;
  const centroY = ancora.y + ALTURA_OBJETIVO_MAPA / 2;

  if (direcao === 'grade') {
    const colunas = Math.max(1, Math.ceil(Math.sqrt(itens.length)));
    const linhas = Math.ceil(itens.length / colunas);
    const largurasColuna = Array<number>(colunas).fill(0);
    const alturasLinha = Array<number>(linhas).fill(0);

    itens.forEach((item, indice) => {
      const col = indice % colunas;
      const lin = Math.floor(indice / colunas);
      largurasColuna[col] = Math.max(largurasColuna[col], item.caixa.largura);
      alturasLinha[lin] = Math.max(alturasLinha[lin], item.caixa.altura);
    });

    const alturaTotal =
      alturasLinha.reduce((soma, h) => soma + h, 0) +
      (linhas - 1) * ESPACAMENTO_FAIXAS;
    const xBase = caixaBase.maxX + ESPACAMENTO_FAIXAS;
    const yBase = Math.round(centroY - alturaTotal / 2);

    const xPorColuna: number[] = [];
    let xAcumulado = xBase;
    for (let col = 0; col < colunas; col += 1) {
      xPorColuna.push(xAcumulado);
      xAcumulado += largurasColuna[col] + ESPACAMENTO_FAIXAS;
    }

    const yPorLinha: number[] = [];
    let yAcumulado = yBase;
    for (let lin = 0; lin < linhas; lin += 1) {
      yPorLinha.push(yAcumulado);
      yAcumulado += alturasLinha[lin] + ESPACAMENTO_FAIXAS;
    }

    itens.forEach((item, indice) => {
      const col = indice % colunas;
      const lin = Math.floor(indice / colunas);
      const yCell =
        yPorLinha[lin] + Math.round((alturasLinha[lin] - item.caixa.altura) / 2);
      posicionarItemSubarvore(
        item,
        xPorColuna[col],
        yCell,
        posicoesAtuais,
        posicoesFallback,
        destino,
      );
    });
    return;
  }

  if (direcao === 'abaixo') {
    const linhas = dividirItensEmLinhasBalanceadas(itens);
    let yCursor = caixaBase.maxY + ESPACAMENTO_FAIXAS;
    for (const linha of linhas) {
      const larguraLinha =
        linha.reduce((soma, item) => soma + item.caixa.largura, 0) +
        (linha.length - 1) * ESPACAMENTO_FAIXAS;
      const alturaLinha = Math.max(...linha.map((item) => item.caixa.altura));
      let xCursor = Math.round(centroX - larguraLinha / 2);

      for (const item of linha) {
        posicionarItemSubarvore(
          item,
          xCursor,
          yCursor,
          posicoesAtuais,
          posicoesFallback,
          destino,
        );
        xCursor += item.caixa.largura + ESPACAMENTO_FAIXAS;
      }
      yCursor += alturaLinha + ESPACAMENTO_FAIXAS;
    }
    return;
  }

  if (direcao === 'acima') {
    const linhas = dividirItensEmLinhasBalanceadas(itens);
    let yBaseLinha = caixaBase.minY - ESPACAMENTO_FAIXAS;
    for (const linha of linhas) {
      const larguraLinha =
        linha.reduce((soma, item) => soma + item.caixa.largura, 0) +
        (linha.length - 1) * ESPACAMENTO_FAIXAS;
      const alturaLinha = Math.max(...linha.map((item) => item.caixa.altura));
      const yTopoLinha = yBaseLinha - alturaLinha;
      let xCursor = Math.round(centroX - larguraLinha / 2);

      for (const item of linha) {
        posicionarItemSubarvore(
          item,
          xCursor,
          yTopoLinha,
          posicoesAtuais,
          posicoesFallback,
          destino,
        );
        xCursor += item.caixa.largura + ESPACAMENTO_FAIXAS;
      }
      yBaseLinha = yTopoLinha - ESPACAMENTO_FAIXAS;
    }
    return;
  }

  const alturaTotal =
    itens.reduce((soma, item) => soma + item.caixa.altura, 0) +
    (itens.length - 1) * ESPACAMENTO_FAIXAS;
  let yCursor = Math.round(centroY - alturaTotal / 2);

  if (direcao === 'esquerda') {
    const xLimiteDir = caixaBase.minX - ESPACAMENTO_FAIXAS;
    for (const item of itens) {
      posicionarItemSubarvore(
        item,
        xLimiteDir - item.caixa.largura,
        yCursor,
        posicoesAtuais,
        posicoesFallback,
        destino,
      );
      yCursor += item.caixa.altura + ESPACAMENTO_FAIXAS;
    }
    return;
  }

  const xBase = caixaBase.maxX + ESPACAMENTO_FAIXAS;
  for (const item of itens) {
    posicionarItemSubarvore(
      item,
      xBase,
      yCursor,
      posicoesAtuais,
      posicoesFallback,
      destino,
    );
    yCursor += item.caixa.altura + ESPACAMENTO_FAIXAS;
  }
}

function posicionarGrupoObjetivosLivre(
  itens: readonly ItemSubarvoreLayout[],
  direcao: DirecaoLayoutMapa,
  posicoesAtuais: Readonly<Record<string, PosicaoMapa>>,
  posicoesFallback: Readonly<Record<string, PosicaoMapa>>,
  destino: Record<string, PosicaoMapa>,
): void {
  if (itens.length === 0) {
    return;
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const item of itens) {
    minX = Math.min(minX, item.caixa.minX);
    maxX = Math.max(maxX, item.caixa.maxX);
    minY = Math.min(minY, item.caixa.minY);
    maxY = Math.max(maxY, item.caixa.maxY);
  }

  const centroX = Math.round((minX + maxX) / 2);
  const centroY = Math.round((minY + maxY) / 2);

  if (direcao === 'grade') {
    const colunas = Math.max(1, Math.ceil(Math.sqrt(itens.length)));
    const linhas = Math.ceil(itens.length / colunas);
    const largurasColuna = Array<number>(colunas).fill(0);
    const alturasLinha = Array<number>(linhas).fill(0);

    itens.forEach((item, indice) => {
      const col = indice % colunas;
      const lin = Math.floor(indice / colunas);
      largurasColuna[col] = Math.max(largurasColuna[col], item.caixa.largura);
      alturasLinha[lin] = Math.max(alturasLinha[lin], item.caixa.altura);
    });

    const larguraTotal =
      largurasColuna.reduce((soma, w) => soma + w, 0) +
      (colunas - 1) * ESPACAMENTO_FAIXAS;
    const alturaTotal =
      alturasLinha.reduce((soma, h) => soma + h, 0) +
      (linhas - 1) * ESPACAMENTO_FAIXAS;

    const xPorColuna: number[] = [];
    let xAcumulado = Math.round(centroX - larguraTotal / 2);
    for (let col = 0; col < colunas; col += 1) {
      xPorColuna.push(xAcumulado);
      xAcumulado += largurasColuna[col] + ESPACAMENTO_FAIXAS;
    }

    const yPorLinha: number[] = [];
    let yAcumulado = Math.round(centroY - alturaTotal / 2);
    for (let lin = 0; lin < linhas; lin += 1) {
      yPorLinha.push(yAcumulado);
      yAcumulado += alturasLinha[lin] + ESPACAMENTO_FAIXAS;
    }

    itens.forEach((item, indice) => {
      const col = indice % colunas;
      const lin = Math.floor(indice / colunas);
      const yCell =
        yPorLinha[lin] + Math.round((alturasLinha[lin] - item.caixa.altura) / 2);
      posicionarItemSubarvore(
        item,
        xPorColuna[col],
        yCell,
        posicoesAtuais,
        posicoesFallback,
        destino,
      );
    });
    return;
  }

  if (direcao === 'abaixo' || direcao === 'acima') {
    const ordenados = direcao === 'acima' ? [...itens].reverse() : itens;
    const alturaTotal =
      ordenados.reduce((soma, item) => soma + item.caixa.altura, 0) +
      (ordenados.length - 1) * ESPACAMENTO_FAIXAS;
    let yCursor = Math.round(centroY - alturaTotal / 2);

    for (const item of ordenados) {
      const x = Math.round(centroX - item.caixa.largura / 2);
      posicionarItemSubarvore(
        item,
        x,
        yCursor,
        posicoesAtuais,
        posicoesFallback,
        destino,
      );
      yCursor += item.caixa.altura + ESPACAMENTO_FAIXAS;
    }
    return;
  }

  const ordenados = direcao === 'esquerda' ? [...itens].reverse() : itens;
  const larguraTotal =
    ordenados.reduce((soma, item) => soma + item.caixa.largura, 0) +
    (ordenados.length - 1) * ESPACAMENTO_FAIXAS;
  let xCursor = Math.round(centroX - larguraTotal / 2);

  for (const item of ordenados) {
    const y = Math.round(centroY - item.caixa.altura / 2);
    posicionarItemSubarvore(
      item,
      xCursor,
      y,
      posicoesAtuais,
      posicoesFallback,
      destino,
    );
    xCursor += item.caixa.largura + ESPACAMENTO_FAIXAS;
  }
}

function agruparTarefasPorDia(tarefas: readonly Tarefa[]): Tarefa[][] {
  const porData = new Map<string, Tarefa[]>();
  const semData: Tarefa[] = [];

  for (const tarefa of tarefas) {
    if (tarefa.dataPlanejada === null) {
      semData.push(tarefa);
      continue;
    }

    const lista = porData.get(tarefa.dataPlanejada) ?? [];
    lista.push(tarefa);
    porData.set(tarefa.dataPlanejada, lista);
  }

  const datasOrdenadas = [...porData.keys()].sort();
  const grupos: Tarefa[][] = datasOrdenadas.map(
    (data) => porData.get(data) ?? [],
  );
  if (semData.length > 0) {
    grupos.push(semData);
  }

  return grupos;
}

function offsetYCentralizado(quantidadeLinhas: number): number {
  const alturaBloco =
    (Math.max(1, quantidadeLinhas) - 1) * ALTURA_LINHA_TAREFA + ALTURA_TAREFA_MAPA;
  return Math.round((ALTURA_OBJETIVO_MAPA - alturaBloco) / 2);
}

function offsetXCentralizado(quantidadeItens: number): number {
  const larguraBloco =
    (Math.max(1, quantidadeItens) - 1) * LARGURA_COLUNA_TAREFAS +
    LARGURA_TAREFA_MAPA;
  return Math.round((LARGURA_OBJETIVO_MAPA - larguraBloco) / 2);
}

function dividirEmLinhasBalanceadas(
  grupos: readonly (readonly Tarefa[])[],
): Tarefa[][] {
  const linhas: Tarefa[][] = [];

  for (const grupo of grupos) {
    if (grupo.length <= MAX_ITENS_POR_LINHA_VERTICAL) {
      linhas.push([...grupo]);
      continue;
    }

    const qtdLinhas = Math.ceil(grupo.length / MAX_ITENS_POR_LINHA_VERTICAL);
    const itensPorLinha = Math.ceil(grupo.length / qtdLinhas);
    for (let inicio = 0; inicio < grupo.length; inicio += itensPorLinha) {
      linhas.push(grupo.slice(inicio, inicio + itensPorLinha));
    }
  }

  return linhas;
}

function deslocamentoTopoParaDirecao(
  grupos: readonly (readonly Tarefa[])[],
  direcao: DirecaoLayoutMapa,
): number {
  if (grupos.length === 0) {
    return 0;
  }

  if (direcao === 'acima') {
    const linhas = dividirEmLinhasBalanceadas(grupos);
    return Y_ACIMA_OBJETIVO + ALTURA_LINHA_TAREFA * (linhas.length - 1);
  }

  if (direcao === 'abaixo') {
    return 0;
  }

  if (direcao === 'grade') {
    const total = grupos.reduce((soma, grupo) => soma + grupo.length, 0);
    const colunas = Math.max(1, Math.ceil(Math.sqrt(total)));
    const linhas = Math.ceil(total / colunas);
    return Math.max(0, -offsetYCentralizado(linhas));
  }

  const maiorColuna = Math.max(...grupos.map((grupo) => grupo.length));
  return Math.max(0, -offsetYCentralizado(maiorColuna));
}

function posicionarTarefasNaDirecao(
  grupos: readonly (readonly Tarefa[])[],
  ancora: PosicaoMapa,
  direcao: DirecaoLayoutMapa,
  posicoes: Record<string, PosicaoMapa>,
): number {
  const alturaMinimaObjetivo = ALTURA_OBJETIVO_MAPA + ESPACAMENTO_FAIXAS;

  if (direcao === 'grade') {
    const todas = grupos.flat();
    if (todas.length === 0) {
      return alturaMinimaObjetivo;
    }

    const colunas = Math.max(1, Math.ceil(Math.sqrt(todas.length)));
    const linhas = Math.ceil(todas.length / colunas);
    const yInicio = ancora.y + offsetYCentralizado(linhas);

    todas.forEach((tarefa, indice) => {
      const coluna = indice % colunas;
      const linha = Math.floor(indice / colunas);
      posicoes[chaveNoTarefa(tarefa.id)] = {
        x: ancora.x + X_PRIMEIRA_COLUNA_TAREFAS + LARGURA_COLUNA_TAREFAS * coluna,
        y: yInicio + ALTURA_LINHA_TAREFA * linha,
      };
    });

    const baseTarefas =
      offsetYCentralizado(linhas) +
      (linhas - 1) * ALTURA_LINHA_TAREFA +
      ALTURA_TAREFA_MAPA;
    return Math.max(ALTURA_OBJETIVO_MAPA, baseTarefas) + ESPACAMENTO_FAIXAS;
  }

  if (direcao === 'abaixo') {
    const linhas = dividirEmLinhasBalanceadas(grupos);
    if (linhas.length === 0) {
      return alturaMinimaObjetivo;
    }

    linhas.forEach((linha, indiceLinha) => {
      const y = ancora.y + Y_ABAIXO_OBJETIVO + ALTURA_LINHA_TAREFA * indiceLinha;
      const xInicio = ancora.x + offsetXCentralizado(linha.length);
      linha.forEach((tarefa, indiceItem) => {
        posicoes[chaveNoTarefa(tarefa.id)] = {
          x: xInicio + LARGURA_COLUNA_TAREFAS * indiceItem,
          y,
        };
      });
    });

    return Y_ABAIXO_OBJETIVO + ALTURA_LINHA_TAREFA * linhas.length + ESPACAMENTO_FAIXAS;
  }

  if (direcao === 'acima') {
    const linhas = dividirEmLinhasBalanceadas(grupos);
    linhas.forEach((linha, indiceLinha) => {
      const y = ancora.y - Y_ACIMA_OBJETIVO - ALTURA_LINHA_TAREFA * indiceLinha;
      const xInicio = ancora.x + offsetXCentralizado(linha.length);
      linha.forEach((tarefa, indiceItem) => {
        posicoes[chaveNoTarefa(tarefa.id)] = {
          x: xInicio + LARGURA_COLUNA_TAREFAS * indiceItem,
          y,
        };
      });
    });

    return alturaMinimaObjetivo;
  }

  let maiorBase = ALTURA_OBJETIVO_MAPA;
  grupos.forEach((coluna, indiceColuna) => {
    const x =
      direcao === 'esquerda'
        ? ancora.x - X_ESQUERDA_PRIMEIRA_COLUNA - LARGURA_COLUNA_TAREFAS * indiceColuna
        : ancora.x + X_PRIMEIRA_COLUNA_TAREFAS + LARGURA_COLUNA_TAREFAS * indiceColuna;
    const offsetY = offsetYCentralizado(coluna.length);
    const yInicio = ancora.y + offsetY;
    const baseColuna =
      offsetY + (coluna.length - 1) * ALTURA_LINHA_TAREFA + ALTURA_TAREFA_MAPA;
    maiorBase = Math.max(maiorBase, baseColuna);

    coluna.forEach((tarefa, indiceLinha) => {
      posicoes[chaveNoTarefa(tarefa.id)] = {
        x,
        y: yInicio + ALTURA_LINHA_TAREFA * indiceLinha,
      };
    });
  });

  return maiorBase + ESPACAMENTO_FAIXAS;
}

function posicionarTarefasSoltasNaFaixa(
  tarefas: readonly Tarefa[],
  faixaY: number,
  posicoes: Record<string, PosicaoMapa>,
): void {
  const grupos = agruparTarefasPorDia(tarefas);
  grupos.forEach((coluna, indiceColuna) => {
    const x = X_PRIMEIRA_COLUNA_TAREFAS + LARGURA_COLUNA_TAREFAS * indiceColuna;
    coluna.forEach((tarefa, indiceLinha) => {
      posicoes[chaveNoTarefa(tarefa.id)] = {
        x,
        y: faixaY + ALTURA_LINHA_TAREFA * indiceLinha,
      };
    });
  });
}

export function organizarPorDia({
  objetivos,
  tarefas,
  linksMapas = [],
  direcoes,
}: EntradaOrganizarPorDia): Record<string, PosicaoMapa> {
  const posicoes: Record<string, PosicaoMapa> = {};
  const { porId, filhosPorPai, raizes } = indexarHierarquiaObjetivos(objetivos);

  const tarefasPorObjetivo = new Map<string, Tarefa[]>();
  const tarefasSoltas: Tarefa[] = [];
  for (const tarefa of tarefas) {
    if (tarefa.objetivoId === null || !porId.has(tarefa.objetivoId)) {
      tarefasSoltas.push(tarefa);
      continue;
    }
    const lista = tarefasPorObjetivo.get(tarefa.objetivoId) ?? [];
    lista.push(tarefa);
    tarefasPorObjetivo.set(tarefa.objetivoId, lista);
  }

  const visitados = new Set<string>();
  let faixaY = 0;

  function posicionarSubarvore(objetivo: Objetivo): number {
    visitados.add(objetivo.id);
    const filhos = (filhosPorPai.get(objetivo.id) ?? []).filter(
      (filho) => !visitados.has(filho.id),
    );
    const tarefasDoObjetivo = tarefasPorObjetivo.get(objetivo.id) ?? [];
    const direcao = normalizarDirecaoLayout(direcoes?.[objetivo.id]);
    const grupos = agruparTarefasPorDia(tarefasDoObjetivo);
    const inicioY = faixaY;

    if (filhos.length === 0) {
      const ancoraY = inicioY + deslocamentoTopoParaDirecao(grupos, direcao);
      const ancora = { x: X_OBJETIVO, y: ancoraY };
      posicoes[chaveNoObjetivo(objetivo.id)] = ancora;
      const alturaAbaixo = posicionarTarefasNaDirecao(
        grupos,
        ancora,
        direcao,
        posicoes,
      );
      faixaY = ancoraY + alturaAbaixo;
      return 0;
    }

    if (direcao !== 'direita') {
      let maiorAlturaFilho = 0;
      const filhosPosicionados: Objetivo[] = [];
      for (const filho of filhos) {
        if (visitados.has(filho.id)) {
          continue;
        }
        const alturaFilho = posicionarSubarvore(filho);
        maiorAlturaFilho = Math.max(maiorAlturaFilho, alturaFilho);
        filhosPosicionados.push(filho);
      }

      const ancoraTemp = { x: X_OBJETIVO, y: inicioY };
      const chaveObj = chaveNoObjetivo(objetivo.id);
      posicoes[chaveObj] = ancoraTemp;

      const chavesBase: string[] = [chaveObj];
      if (tarefasDoObjetivo.length > 0) {
        posicionarTarefasNaDirecao(grupos, ancoraTemp, direcao, posicoes);
        for (const tarefa of tarefasDoObjetivo) {
          chavesBase.push(chaveNoTarefa(tarefa.id));
        }
      }

      const caixaBase = calcularCaixaChaves(chavesBase, posicoes, posicoes);
      const itensFilhos = filhosPosicionados.map((filho) =>
        medirSubarvoreObjetivo(
          filho.id,
          objetivos,
          tarefas,
          posicoes,
          posicoes,
        ),
      );
      posicionarFilhosSubarvoresNaDirecao(
        itensFilhos,
        caixaBase,
        ancoraTemp,
        direcao,
        posicoes,
        posicoes,
        posicoes,
      );

      const chavesSubarvore = coletarChavesSubarvoreLayout(
        objetivo.id,
        objetivos,
        tarefas,
      );
      const caixaTotal = calcularCaixaChaves(chavesSubarvore, posicoes, posicoes);
      const dyAjuste = inicioY - caixaTotal.minY;
      if (dyAjuste !== 0) {
        for (const chave of chavesSubarvore) {
          const pos = posicoes[chave];
          if (pos) {
            posicoes[chave] = { x: pos.x, y: pos.y + dyAjuste };
          }
        }
      }

      faixaY = inicioY + caixaTotal.altura + ESPACAMENTO_FAIXAS;
      return maiorAlturaFilho + 1;
    }

    let yMinimoSubarvore: number | null = null;
    let yMaximoSubarvore: number | null = null;

    if (tarefasDoObjetivo.length > 0) {
      const ancoraY = inicioY + deslocamentoTopoParaDirecao(grupos, direcao);
      const alturaAbaixo = posicionarTarefasNaDirecao(
        grupos,
        { x: X_OBJETIVO, y: ancoraY },
        direcao,
        posicoes,
      );
      yMinimoSubarvore = ancoraY;
      yMaximoSubarvore = ancoraY;
      faixaY = ancoraY + alturaAbaixo;
    }

    let maiorAlturaFilho = 0;
    for (const filho of filhos) {
      if (visitados.has(filho.id)) {
        continue;
      }
      const alturaFilho = posicionarSubarvore(filho);
      maiorAlturaFilho = Math.max(maiorAlturaFilho, alturaFilho);
      const posFilho = posicoes[chaveNoObjetivo(filho.id)];
      if (posFilho) {
        yMinimoSubarvore =
          yMinimoSubarvore === null
            ? posFilho.y
            : Math.min(yMinimoSubarvore, posFilho.y);
        yMaximoSubarvore =
          yMaximoSubarvore === null
            ? posFilho.y
            : Math.max(yMaximoSubarvore, posFilho.y);
      }
    }

    const altura = maiorAlturaFilho + 1;
    const yMeta =
      yMinimoSubarvore !== null && yMaximoSubarvore !== null
        ? Math.round((yMinimoSubarvore + yMaximoSubarvore) / 2)
        : inicioY;
    posicoes[chaveNoObjetivo(objetivo.id)] = {
      x: X_OBJETIVO - X_PASSO_META * altura,
      y: yMeta,
    };
    return altura;
  }

  for (const raiz of raizes) {
    if (!visitados.has(raiz.id)) {
      posicionarSubarvore(raiz);
    }
  }

  for (const objetivo of objetivos) {
    if (!visitados.has(objetivo.id)) {
      posicionarSubarvore(objetivo);
    }
  }

  if (tarefasSoltas.length > 0) {
    posicionarTarefasSoltasNaFaixa(tarefasSoltas, faixaY, posicoes);
    const gruposSoltas = agruparTarefasPorDia(tarefasSoltas);
    const maiorColunaSoltas = Math.max(
      1,
      ...gruposSoltas.map((grupo) => grupo.length),
    );
    faixaY +=
      (maiorColunaSoltas - 1) * ALTURA_LINHA_TAREFA +
      ALTURA_TAREFA_MAPA +
      ESPACAMENTO_FAIXAS;
  }

  if (linksMapas.length > 0) {
    const linksPorObjetivo = new Map<string, LinkMapa[]>();
    const linksSoltos: LinkMapa[] = [];

    for (const link of linksMapas) {
      if (link.objetivoId !== null && porId.has(link.objetivoId)) {
        const lista = linksPorObjetivo.get(link.objetivoId) ?? [];
        lista.push(link);
        linksPorObjetivo.set(link.objetivoId, lista);
      } else {
        linksSoltos.push(link);
      }
    }

    const passoLinkX = LARGURA_LINK_MAPA + 44;
    const passoLinkY = ALTURA_LINK_MAPA + 36;

    for (const [objetivoId, linksObj] of linksPorObjetivo) {
      const posObj = posicoes[chaveNoObjetivo(objetivoId)] ?? {
        x: X_OBJETIVO,
        y: faixaY,
      };
      const tarefasObj = tarefasPorObjetivo.get(objetivoId) ?? [];
      let maiorX = posObj.x + LARGURA_OBJETIVO_MAPA;
      let maiorY = posObj.y;
      for (const tarefa of tarefasObj) {
        const posTar = posicoes[chaveNoTarefa(tarefa.id)];
        if (posTar) {
          maiorX = Math.max(maiorX, posTar.x + LARGURA_TAREFA_MAPA);
          maiorY = Math.max(maiorY, posTar.y);
        }
      }

      linksObj.forEach((link, indice) => {
        posicoes[chaveNoLinkMapa(link.id)] = {
          x: Math.round(maiorX + 64),
          y: Math.round(posObj.y + indice * passoLinkY),
        };
      });
      faixaY = Math.max(
        faixaY,
        posObj.y + linksObj.length * passoLinkY + ESPACAMENTO_FAIXAS,
        maiorY + ALTURA_TAREFA_MAPA + ESPACAMENTO_FAIXAS,
      );
    }

    if (linksSoltos.length > 0) {
      const porLinha = 3;
      linksSoltos.forEach((link, indice) => {
        const col = indice % porLinha;
        const lin = Math.floor(indice / porLinha);
        posicoes[chaveNoLinkMapa(link.id)] = {
          x: X_OBJETIVO + col * passoLinkX,
          y: faixaY + lin * passoLinkY,
        };
      });
    }
  }

  return posicoes;
}

export interface EntradaOrganizarObjetivo {
  readonly objetivoId: string;
  readonly objetivos: readonly Objetivo[];
  readonly tarefas: readonly Tarefa[];
  readonly posicoes: Readonly<Record<string, PosicaoMapa>>;
  readonly direcao?: DirecaoLayoutMapa;
}

export function organizarTarefasDoObjetivo({
  objetivoId,
  objetivos,
  tarefas,
  posicoes,
  direcao = DIRECAO_LAYOUT_PADRAO,
}: EntradaOrganizarObjetivo): Record<string, PosicaoMapa> {
  const existe = objetivos.some((objetivo) => objetivo.id === objetivoId);
  if (!existe) {
    return { ...posicoes };
  }

  const direcaoFinal = normalizarDirecaoLayout(direcao);
  const novasPosicoes: Record<string, PosicaoMapa> = { ...posicoes };
  const chaveObj = chaveNoObjetivo(objetivoId);
  const filhosDiretos = objetivos.filter(
    (objetivo) => objetivo.paiId === objetivoId && objetivo.id !== objetivoId,
  );
  const precisaFallback =
    !(chaveObj in novasPosicoes) || filhosDiretos.length > 0;
  const posicoesFallback = precisaFallback
    ? organizarPorDia({ objetivos, tarefas })
    : {};

  const ancora = posicoes[chaveObj] ??
    posicoesFallback[chaveObj] ?? {
      x: X_OBJETIVO,
      y: 0,
    };

  if (!(chaveObj in novasPosicoes)) {
    novasPosicoes[chaveObj] = ancora;
  }

  const tarefasDoObjetivo = tarefas.filter(
    (tarefa) => tarefa.objetivoId === objetivoId,
  );
  if (tarefasDoObjetivo.length > 0) {
    posicionarTarefasNaDirecao(
      agruparTarefasPorDia(tarefasDoObjetivo),
      ancora,
      direcaoFinal,
      novasPosicoes,
    );
  }

  if (filhosDiretos.length > 0) {
    const chavesBase = [
      chaveObj,
      ...tarefasDoObjetivo.map((tarefa) => chaveNoTarefa(tarefa.id)),
    ];
    const caixaBase = calcularCaixaChaves(
      chavesBase,
      novasPosicoes,
      posicoesFallback,
    );
    const itensFilhos = filhosDiretos.map((filho) =>
      medirSubarvoreObjetivo(
        filho.id,
        objetivos,
        tarefas,
        novasPosicoes,
        posicoesFallback,
      ),
    );
    posicionarFilhosSubarvoresNaDirecao(
      itensFilhos,
      caixaBase,
      ancora,
      direcaoFinal,
      novasPosicoes,
      posicoesFallback,
      novasPosicoes,
    );
  }

  return novasPosicoes;
}

export interface EntradaOrganizarSelecao {
  readonly chavesSelecionadas: readonly string[];
  readonly objetivos: readonly Objetivo[];
  readonly tarefas: readonly Tarefa[];
  readonly linksMapas?: readonly LinkMapa[];
  readonly posicoes: Readonly<Record<string, PosicaoMapa>>;
  readonly direcao?: DirecaoLayoutMapa;
}

function posicionarGrupoTarefasLivre(
  tarefas: readonly Tarefa[],
  posicoesAtuais: Readonly<Record<string, PosicaoMapa>>,
  posicoesFallback: Readonly<Record<string, PosicaoMapa>>,
  direcao: DirecaoLayoutMapa,
  destino: Record<string, PosicaoMapa>,
): void {
  if (tarefas.length === 0) {
    return;
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const tarefa of tarefas) {
    const chave = chaveNoTarefa(tarefa.id);
    const pos = posicoesAtuais[chave] ?? posicoesFallback[chave] ?? { x: 0, y: 0 };
    minX = Math.min(minX, pos.x);
    maxX = Math.max(maxX, pos.x);
    minY = Math.min(minY, pos.y);
    maxY = Math.max(maxY, pos.y);
  }

  const centroX = Math.round((minX + maxX) / 2);
  const centroY = Math.round((minY + maxY) / 2);
  const ordenadas = agruparTarefasPorDia(tarefas).flat();

  if (direcao === 'grade') {
    const colunas = Math.max(1, Math.ceil(Math.sqrt(ordenadas.length)));
    const linhas = Math.ceil(ordenadas.length / colunas);
    const xInicio = Math.round(
      centroX - ((colunas - 1) * LARGURA_COLUNA_TAREFAS) / 2,
    );
    const yInicio = Math.round(
      centroY - ((linhas - 1) * ALTURA_LINHA_TAREFA) / 2,
    );

    ordenadas.forEach((tarefa, indice) => {
      const coluna = indice % colunas;
      const linha = Math.floor(indice / colunas);
      destino[chaveNoTarefa(tarefa.id)] = {
        x: xInicio + LARGURA_COLUNA_TAREFAS * coluna,
        y: yInicio + ALTURA_LINHA_TAREFA * linha,
      };
    });
    return;
  }

  if (direcao === 'abaixo' || direcao === 'acima') {
    const passo = direcao === 'abaixo' ? ALTURA_LINHA_TAREFA : -ALTURA_LINHA_TAREFA;
    const yInicio = Math.round(
      centroY - ((ordenadas.length - 1) * passo) / 2,
    );
    ordenadas.forEach((tarefa, indice) => {
      destino[chaveNoTarefa(tarefa.id)] = {
        x: centroX,
        y: yInicio + passo * indice,
      };
    });
    return;
  }

  const passo =
    direcao === 'esquerda' ? -LARGURA_COLUNA_TAREFAS : LARGURA_COLUNA_TAREFAS;
  const xInicio = Math.round(
    centroX - ((ordenadas.length - 1) * passo) / 2,
  );
  ordenadas.forEach((tarefa, indice) => {
    destino[chaveNoTarefa(tarefa.id)] = {
      x: xInicio + passo * indice,
      y: centroY,
    };
  });
}

export function organizarSelecaoNoMapa({
  chavesSelecionadas,
  objetivos,
  tarefas,
  linksMapas = [],
  posicoes,
  direcao = DIRECAO_LAYOUT_PADRAO,
}: EntradaOrganizarSelecao): Record<string, PosicaoMapa> {
  if (chavesSelecionadas.length === 0) {
    return { ...posicoes };
  }

  const direcaoFinal = normalizarDirecaoLayout(direcao);
  const chavesSet = new Set(chavesSelecionadas);
  const objetivosSelecionados = objetivos.filter((objetivo) =>
    chavesSet.has(chaveNoObjetivo(objetivo.id)),
  );
  const idsObjetivosSelecionados = new Set(
    objetivosSelecionados.map((objetivo) => objetivo.id),
  );

  let novasPosicoes: Record<string, PosicaoMapa> = { ...posicoes };
  const raizesSelecionadas = objetivosSelecionados.filter(
    (objetivo) =>
      objetivo.paiId === null || !idsObjetivosSelecionados.has(objetivo.paiId),
  );

  if (raizesSelecionadas.length === 1 && objetivosSelecionados.length === 1) {
    novasPosicoes = organizarTarefasDoObjetivo({
      objetivoId: raizesSelecionadas[0].id,
      objetivos,
      tarefas,
      posicoes: novasPosicoes,
      direcao: direcaoFinal,
    });
  } else if (raizesSelecionadas.length === 1) {
    const raiz = raizesSelecionadas[0];
    const posicoesFallback = organizarPorDia({ objetivos, tarefas });
    const chaveRaiz = chaveNoObjetivo(raiz.id);
    const ancora = novasPosicoes[chaveRaiz] ??
      posicoesFallback[chaveRaiz] ?? { x: X_OBJETIVO, y: 0 };
    if (!(chaveRaiz in novasPosicoes)) {
      novasPosicoes[chaveRaiz] = ancora;
    }

    const tarefasRaizSelecionadas = tarefas.filter(
      (tarefa) =>
        tarefa.objetivoId === raiz.id && chavesSet.has(chaveNoTarefa(tarefa.id)),
    );
    if (tarefasRaizSelecionadas.length > 0) {
      posicionarTarefasNaDirecao(
        agruparTarefasPorDia(tarefasRaizSelecionadas),
        ancora,
        direcaoFinal,
        novasPosicoes,
      );
    }

    const filhosSelecionados = objetivosSelecionados.filter(
      (objetivo) => objetivo.paiId === raiz.id,
    );
    if (filhosSelecionados.length > 0) {
      const chavesBase = [
        chaveRaiz,
        ...tarefasRaizSelecionadas.map((tarefa) => chaveNoTarefa(tarefa.id)),
      ];
      const caixaBase = calcularCaixaChaves(
        chavesBase,
        novasPosicoes,
        posicoesFallback,
      );
      const itensFilhos = filhosSelecionados.map((filho) =>
        medirSubarvoreObjetivo(
          filho.id,
          objetivos,
          tarefas,
          novasPosicoes,
          posicoesFallback,
        ),
      );
      posicionarFilhosSubarvoresNaDirecao(
        itensFilhos,
        caixaBase,
        ancora,
        direcaoFinal,
        novasPosicoes,
        posicoesFallback,
        novasPosicoes,
      );
    }
  } else if (raizesSelecionadas.length >= 2) {
    const posicoesFallback = organizarPorDia({ objetivos, tarefas });
    const itensRaizes = raizesSelecionadas.map((objetivo) =>
      medirSubarvoreObjetivo(
        objetivo.id,
        objetivos,
        tarefas,
        novasPosicoes,
        posicoesFallback,
      ),
    );
    posicionarGrupoObjetivosLivre(
      itensRaizes,
      direcaoFinal,
      novasPosicoes,
      posicoesFallback,
      novasPosicoes,
    );
  }

  const tarefasRestantes = tarefas.filter(
    (tarefa) =>
      chavesSet.has(chaveNoTarefa(tarefa.id)) &&
      (tarefa.objetivoId === null || !idsObjetivosSelecionados.has(tarefa.objetivoId)),
  );

  const linksSelecionados = linksMapas.filter((link) =>
    chavesSet.has(chaveNoLinkMapa(link.id)),
  );

  if (linksSelecionados.length > 0) {
    const posicoesFallbackLinks = organizarPorDia({
      objetivos,
      tarefas,
      linksMapas,
    });
    const passoX = LARGURA_LINK_MAPA + 44;
    const passoY = ALTURA_LINK_MAPA + 36;

    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const link of linksSelecionados) {
      const chave = chaveNoLinkMapa(link.id);
      const pos =
        novasPosicoes[chave] ?? posicoesFallbackLinks[chave] ?? { x: 0, y: 0 };
      minX = Math.min(minX, pos.x);
      maxX = Math.max(maxX, pos.x);
      minY = Math.min(minY, pos.y);
      maxY = Math.max(maxY, pos.y);
    }

    const centroX = Math.round((minX + maxX) / 2);
    const centroY = Math.round((minY + maxY) / 2);

    if (direcaoFinal === 'grade') {
      const colunas = Math.max(1, Math.ceil(Math.sqrt(linksSelecionados.length)));
      const linhas = Math.ceil(linksSelecionados.length / colunas);
      const xInicio = Math.round(centroX - ((colunas - 1) * passoX) / 2);
      const yInicio = Math.round(centroY - ((linhas - 1) * passoY) / 2);
      linksSelecionados.forEach((link, indice) => {
        novasPosicoes[chaveNoLinkMapa(link.id)] = {
          x: xInicio + passoX * (indice % colunas),
          y: yInicio + passoY * Math.floor(indice / colunas),
        };
      });
    } else if (direcaoFinal === 'abaixo' || direcaoFinal === 'acima') {
      const passo = direcaoFinal === 'abaixo' ? passoY : -passoY;
      const yInicio = Math.round(
        centroY - ((linksSelecionados.length - 1) * passo) / 2,
      );
      linksSelecionados.forEach((link, indice) => {
        novasPosicoes[chaveNoLinkMapa(link.id)] = {
          x: centroX,
          y: yInicio + passo * indice,
        };
      });
    } else {
      const passo = direcaoFinal === 'esquerda' ? -passoX : passoX;
      const xInicio = Math.round(
        centroX - ((linksSelecionados.length - 1) * passo) / 2,
      );
      linksSelecionados.forEach((link, indice) => {
        novasPosicoes[chaveNoLinkMapa(link.id)] = {
          x: xInicio + passo * indice,
          y: centroY,
        };
      });
    }
  }

  if (tarefasRestantes.length === 0) {
    return novasPosicoes;
  }

  const idsObjetivosDasTarefas = new Set(
    tarefasRestantes
      .map((tarefa) => tarefa.objetivoId)
      .filter((id): id is string => id !== null),
  );
  const todasNoMesmoObjetivo =
    objetivosSelecionados.length === 0 &&
    idsObjetivosDasTarefas.size === 1 &&
    tarefasRestantes.every((tarefa) => tarefa.objetivoId !== null);

  if (todasNoMesmoObjetivo) {
    const unicoObjetivoId = tarefasRestantes[0]?.objetivoId;
    const objetivoAlvo = objetivos.find(
      (objetivo) => objetivo.id === unicoObjetivoId,
    );
    if (objetivoAlvo) {
      const chaveObj = chaveNoObjetivo(objetivoAlvo.id);
      const ancora =
        novasPosicoes[chaveObj] ??
        organizarPorDia({ objetivos, tarefas })[chaveObj] ?? {
          x: X_OBJETIVO,
          y: 0,
        };
      if (!(chaveObj in novasPosicoes)) {
        novasPosicoes[chaveObj] = ancora;
      }
      posicionarTarefasNaDirecao(
        agruparTarefasPorDia(tarefasRestantes),
        ancora,
        direcaoFinal,
        novasPosicoes,
      );
      return novasPosicoes;
    }
  }

  const posicoesFallback = organizarPorDia({ objetivos, tarefas });
  posicionarGrupoTarefasLivre(
    tarefasRestantes,
    novasPosicoes,
    posicoesFallback,
    direcaoFinal,
    novasPosicoes,
  );
  return novasPosicoes;
}

export type MotivoFalhaConexaoTarefa =
  | 'TAREFA_CONCLUIDA'
  | 'TAREFA_NAO_ENCONTRADA';

export function extrairMotivoFalhaConexaoTarefa(
  erro: unknown,
): MotivoFalhaConexaoTarefa | null {
  if (!(erro instanceof Error)) {
    return null;
  }
  if (
    erro.message === 'TAREFA_CONCLUIDA' ||
    erro.message === 'TAREFA_NAO_ENCONTRADA'
  ) {
    return erro.message;
  }
  return null;
}

export function conectarTarefa(
  tarefas: readonly Tarefa[],
  tarefaId: string,
  objetivoId: string,
): Tarefa[] {
  const alvo = tarefas.find((tarefa) => tarefa.id === tarefaId);
  if (!alvo) {
    throw new Error('TAREFA_NAO_ENCONTRADA');
  }
  if (alvo.objetivoId === objetivoId) {
    return [...tarefas];
  }
  if (alvo.status === 'feita') {
    throw new Error('TAREFA_CONCLUIDA');
  }

  return tarefas.map((tarefa) =>
    tarefa.id === tarefaId
      ? {
          ...tarefa,
          objetivoId,
          dataPlanejada: null,
        }
      : tarefa,
  );
}

export function desconectarTarefa(
  tarefas: readonly Tarefa[],
  tarefaId: string,
): Tarefa[] {
  const alvo = tarefas.find((tarefa) => tarefa.id === tarefaId);
  if (!alvo) {
    throw new Error('TAREFA_NAO_ENCONTRADA');
  }
  if (alvo.status === 'feita') {
    throw new Error('TAREFA_CONCLUIDA');
  }
  if (alvo.objetivoId === null && alvo.dataPlanejada === null) {
    return [...tarefas];
  }

  return tarefas.map((tarefa) =>
    tarefa.id === tarefaId
      ? {
          ...tarefa,
          objetivoId: null,
          dataPlanejada: null,
        }
      : tarefa,
  );
}

export function conectarTarefas(
  tarefas: readonly Tarefa[],
  tarefaIds: readonly string[],
  objetivoId: string,
): Tarefa[] {
  let resultado: Tarefa[] = [...tarefas];
  for (const tarefaId of new Set(tarefaIds)) {
    resultado = conectarTarefa(resultado, tarefaId, objetivoId);
  }
  return resultado;
}

export function desconectarTarefas(
  tarefas: readonly Tarefa[],
  tarefaIds: readonly string[],
): Tarefa[] {
  let resultado: Tarefa[] = [...tarefas];
  for (const tarefaId of new Set(tarefaIds)) {
    resultado = desconectarTarefa(resultado, tarefaId);
  }
  return resultado;
}

export function encontrarUltimaTarefaPorObjetivo(
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
  posicoes: Readonly<Record<string, PosicaoMapa>>,
): Map<string, string> {
  const posicoesFallback = organizarPorDia({ objetivos, tarefas });
  const melhorPorObjetivo = new Map<
    string,
    { readonly tarefaId: string; readonly x: number; readonly y: number }
  >();

  for (const tarefa of tarefas) {
    if (tarefa.objetivoId === null) {
      continue;
    }

    const chave = chaveNoTarefa(tarefa.id);
    const pos = posicoes[chave] ?? posicoesFallback[chave] ?? { x: 0, y: 0 };
    const atual = melhorPorObjetivo.get(tarefa.objetivoId);

    if (
      !atual ||
      pos.x > atual.x ||
      (pos.x === atual.x && pos.y >= atual.y)
    ) {
      melhorPorObjetivo.set(tarefa.objetivoId, {
        tarefaId: tarefa.id,
        x: pos.x,
        y: pos.y,
      });
    }
  }

  const resultado = new Map<string, string>();
  for (const [objetivoId, item] of melhorPorObjetivo) {
    resultado.set(objetivoId, item.tarefaId);
  }
  return resultado;
}

export interface EntradaPosicaoNovaTarefa {
  readonly objetivos: readonly Objetivo[];
  readonly tarefas: readonly Tarefa[];
  readonly posicoes: Readonly<Record<string, PosicaoMapa>>;
}

export function calcularPosicaoNovaTarefaNoObjetivo(
  objetivoId: string,
  { objetivos, tarefas, posicoes }: EntradaPosicaoNovaTarefa,
): PosicaoMapa {
  const posicoesFallback = organizarPorDia({ objetivos, tarefas });
  const ultimas = encontrarUltimaTarefaPorObjetivo(
    objetivos,
    tarefas,
    posicoes,
  );
  const ultimaTarefaId = ultimas.get(objetivoId);

  if (ultimaTarefaId) {
    const chaveUltima = chaveNoTarefa(ultimaTarefaId);
    const posUltima =
      posicoes[chaveUltima] ??
      posicoesFallback[chaveUltima] ?? { x: X_PRIMEIRA_COLUNA_TAREFAS, y: 0 };
    return {
      x: Math.round(posUltima.x + LARGURA_COLUNA_TAREFAS),
      y: Math.round(posUltima.y),
    };
  }

  const chaveObj = chaveNoObjetivo(objetivoId);
  const posObj = posicoes[chaveObj] ?? posicoesFallback[chaveObj] ?? {
    x: X_OBJETIVO,
    y: 0,
  };
  return {
    x: Math.round(posObj.x + X_PRIMEIRA_COLUNA_TAREFAS),
    y: Math.round(posObj.y),
  };
}

export interface EntradaVisibilidadeMapa {
  readonly objetivos: readonly Objetivo[];
  readonly tarefas: readonly Tarefa[];
  readonly linksMapas?: readonly LinkMapa[];
  readonly recolhidos?: readonly string[];
}

export interface ResumoSubarvoreMapa {
  readonly objetivosDescendentes: number;
  readonly tarefasSubarvore: number;
}

export interface VisibilidadeMapa {
  readonly objetivosOcultos: ReadonlySet<string>;
  readonly tarefasOcultas: ReadonlySet<string>;
  readonly linksMapasOcultos: ReadonlySet<string>;
  readonly contagemSubarvorePorObjetivo: ReadonlyMap<
    string,
    ResumoSubarvoreMapa
  >;
}

export function calcularVisibilidadeMapa({
  objetivos,
  tarefas,
  linksMapas = [],
  recolhidos,
}: EntradaVisibilidadeMapa): VisibilidadeMapa {
  const { porId, filhosPorPai } = indexarHierarquiaObjetivos(objetivos);
  const tarefasDiretasPorObjetivo = new Map<string, number>();

  for (const tarefa of tarefas) {
    if (tarefa.objetivoId !== null && porId.has(tarefa.objetivoId)) {
      tarefasDiretasPorObjetivo.set(
        tarefa.objetivoId,
        (tarefasDiretasPorObjetivo.get(tarefa.objetivoId) ?? 0) + 1,
      );
    }
  }

  const contagemSubarvorePorObjetivo = new Map<string, ResumoSubarvoreMapa>();

  function calcularResumoSubarvore(
    objetivoId: string,
    caminho: Set<string>,
  ): ResumoSubarvoreMapa {
    const cache = contagemSubarvorePorObjetivo.get(objetivoId);
    if (cache) {
      return cache;
    }

    caminho.add(objetivoId);
    let objetivosDescendentes = 0;
    let tarefasSubarvore = tarefasDiretasPorObjetivo.get(objetivoId) ?? 0;

    for (const filho of filhosPorPai.get(objetivoId) ?? []) {
      if (caminho.has(filho.id)) {
        continue;
      }
      const resumoFilho = calcularResumoSubarvore(filho.id, caminho);
      objetivosDescendentes += 1 + resumoFilho.objetivosDescendentes;
      tarefasSubarvore += resumoFilho.tarefasSubarvore;
    }

    caminho.delete(objetivoId);
    const resumo: ResumoSubarvoreMapa = {
      objetivosDescendentes,
      tarefasSubarvore,
    };
    contagemSubarvorePorObjetivo.set(objetivoId, resumo);
    return resumo;
  }

  for (const objetivo of objetivos) {
    calcularResumoSubarvore(objetivo.id, new Set());
  }

  const recolhidosValidos = new Set<string>();
  for (const id of recolhidos ?? []) {
    if (porId.has(id)) {
      recolhidosValidos.add(id);
    }
  }

  const objetivosOcultos = new Set<string>();
  for (const raizId of recolhidosValidos) {
    const fila = [...(filhosPorPai.get(raizId) ?? [])];
    while (fila.length > 0) {
      const atual = fila.shift();
      if (!atual || objetivosOcultos.has(atual.id)) {
        continue;
      }
      objetivosOcultos.add(atual.id);
      for (const filho of filhosPorPai.get(atual.id) ?? []) {
        if (!objetivosOcultos.has(filho.id)) {
          fila.push(filho);
        }
      }
    }
  }

  const tarefasOcultas = new Set<string>();
  for (const tarefa of tarefas) {
    if (
      tarefa.objetivoId !== null &&
      (recolhidosValidos.has(tarefa.objetivoId) ||
        objetivosOcultos.has(tarefa.objetivoId))
    ) {
      tarefasOcultas.add(tarefa.id);
    }
  }

  const linksMapasOcultos = new Set<string>();
  for (const link of linksMapas) {
    if (
      link.objetivoId !== null &&
      (recolhidosValidos.has(link.objetivoId) ||
        objetivosOcultos.has(link.objetivoId))
    ) {
      linksMapasOcultos.add(link.id);
    }
  }

  return {
    objetivosOcultos,
    tarefasOcultas,
    linksMapasOcultos,
    contagemSubarvorePorObjetivo,
  };
}
