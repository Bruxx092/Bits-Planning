import { indexarHierarquiaObjetivos } from './hierarquia';
import type {
  DirecaoLayoutMapa,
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
const LARGURA_COLUNA_TAREFAS = 220;
const ALTURA_LINHA_TAREFA = 90;
const Y_ABAIXO_OBJETIVO = 320;
const Y_ACIMA_OBJETIVO = 132;
const ESPACAMENTO_FAIXAS = 60;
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
  readonly direcoes?: Readonly<Record<string, DirecaoLayoutMapa>>;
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

  const novasPosicoes: Record<string, PosicaoMapa> = { ...posicoes };
  const chaveObj = chaveNoObjetivo(objetivoId);
  const ancora =
    posicoes[chaveObj] ??
    organizarPorDia({ objetivos, tarefas })[chaveObj] ?? {
      x: X_OBJETIVO,
      y: 0,
    };

  if (!(chaveObj in novasPosicoes)) {
    novasPosicoes[chaveObj] = ancora;
  }

  const tarefasDoObjetivo = tarefas.filter(
    (tarefa) => tarefa.objetivoId === objetivoId,
  );
  posicionarTarefasNaDirecao(
    agruparTarefasPorDia(tarefasDoObjetivo),
    ancora,
    normalizarDirecaoLayout(direcao),
    novasPosicoes,
  );

  return novasPosicoes;
}

export interface EntradaOrganizarSelecao {
  readonly chavesSelecionadas: readonly string[];
  readonly objetivos: readonly Objetivo[];
  readonly tarefas: readonly Tarefa[];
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
  for (const objetivo of objetivosSelecionados) {
    novasPosicoes = organizarTarefasDoObjetivo({
      objetivoId: objetivo.id,
      objetivos,
      tarefas,
      posicoes: novasPosicoes,
      direcao: direcaoFinal,
    });
  }

  const tarefasRestantes = tarefas.filter(
    (tarefa) =>
      chavesSet.has(chaveNoTarefa(tarefa.id)) &&
      (tarefa.objetivoId === null || !idsObjetivosSelecionados.has(tarefa.objetivoId)),
  );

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
