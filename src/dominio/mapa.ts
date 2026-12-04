import { indexarHierarquiaObjetivos } from './hierarquia';
import type {
  DirecaoLayoutMapa,
  Objetivo,
  PosicaoMapa,
  Tarefa,
} from './tipos';

const X_OBJETIVO = 0;
const X_PASSO_META = 320;
const X_PRIMEIRA_COLUNA_TAREFAS = 320;
const X_ESQUERDA_PRIMEIRA_COLUNA = 260;
const LARGURA_COLUNA_TAREFAS = 220;
const ALTURA_LINHA_TAREFA = 90;
const Y_ABAIXO_OBJETIVO = 300;
const Y_ACIMA_OBJETIVO = 130;
const ESPACAMENTO_FAIXAS = 60;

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

function deslocamentoTopoParaDirecao(
  grupos: readonly (readonly Tarefa[])[],
  direcao: DirecaoLayoutMapa,
): number {
  if (direcao !== 'acima' || grupos.length === 0) {
    return 0;
  }
  return Y_ACIMA_OBJETIVO + ALTURA_LINHA_TAREFA * (grupos.length - 1);
}

function posicionarTarefasNaDirecao(
  grupos: readonly (readonly Tarefa[])[],
  ancora: PosicaoMapa,
  direcao: DirecaoLayoutMapa,
  posicoes: Record<string, PosicaoMapa>,
): number {
  if (direcao === 'grade') {
    const todas = grupos.flat();
    if (todas.length === 0) {
      return ALTURA_LINHA_TAREFA + ESPACAMENTO_FAIXAS;
    }

    const colunas = Math.max(1, Math.ceil(Math.sqrt(todas.length)));
    todas.forEach((tarefa, indice) => {
      const coluna = indice % colunas;
      const linha = Math.floor(indice / colunas);
      posicoes[chaveNoTarefa(tarefa.id)] = {
        x: ancora.x + X_PRIMEIRA_COLUNA_TAREFAS + LARGURA_COLUNA_TAREFAS * coluna,
        y: ancora.y + ALTURA_LINHA_TAREFA * linha,
      };
    });

    const linhas = Math.ceil(todas.length / colunas);
    return ALTURA_LINHA_TAREFA * linhas + ESPACAMENTO_FAIXAS;
  }

  if (direcao === 'abaixo') {
    grupos.forEach((grupo, indiceDia) => {
      const y = ancora.y + Y_ABAIXO_OBJETIVO + ALTURA_LINHA_TAREFA * indiceDia;
      grupo.forEach((tarefa, indiceItem) => {
        posicoes[chaveNoTarefa(tarefa.id)] = {
          x: ancora.x + LARGURA_COLUNA_TAREFAS * indiceItem,
          y,
        };
      });
    });

    if (grupos.length === 0) {
      return ALTURA_LINHA_TAREFA + ESPACAMENTO_FAIXAS;
    }
    return Y_ABAIXO_OBJETIVO + ALTURA_LINHA_TAREFA * grupos.length + ESPACAMENTO_FAIXAS;
  }

  if (direcao === 'acima') {
    grupos.forEach((grupo, indiceDia) => {
      const y = ancora.y - Y_ACIMA_OBJETIVO - ALTURA_LINHA_TAREFA * indiceDia;
      grupo.forEach((tarefa, indiceItem) => {
        posicoes[chaveNoTarefa(tarefa.id)] = {
          x: ancora.x + LARGURA_COLUNA_TAREFAS * indiceItem,
          y,
        };
      });
    });

    if (grupos.length === 0) {
      return ALTURA_LINHA_TAREFA + ESPACAMENTO_FAIXAS;
    }
    return Y_ABAIXO_OBJETIVO;
  }

  let maiorColuna = 0;
  grupos.forEach((coluna, indiceColuna) => {
    maiorColuna = Math.max(maiorColuna, coluna.length);
    const x =
      direcao === 'esquerda'
        ? ancora.x - X_ESQUERDA_PRIMEIRA_COLUNA - LARGURA_COLUNA_TAREFAS * indiceColuna
        : ancora.x + X_PRIMEIRA_COLUNA_TAREFAS + LARGURA_COLUNA_TAREFAS * indiceColuna;

    coluna.forEach((tarefa, indiceLinha) => {
      posicoes[chaveNoTarefa(tarefa.id)] = {
        x,
        y: ancora.y + ALTURA_LINHA_TAREFA * indiceLinha,
      };
    });
  });

  return ALTURA_LINHA_TAREFA * Math.max(1, maiorColuna) + ESPACAMENTO_FAIXAS;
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

    if (tarefasDoObjetivo.length > 0) {
      const ancoraY = inicioY + deslocamentoTopoParaDirecao(grupos, direcao);
      const alturaAbaixo = posicionarTarefasNaDirecao(
        grupos,
        { x: X_OBJETIVO, y: ancoraY },
        direcao,
        posicoes,
      );
      faixaY = ancoraY + alturaAbaixo;
    }

    let maiorAlturaFilho = 0;
    for (const filho of filhos) {
      if (visitados.has(filho.id)) {
        continue;
      }
      const alturaFilho = posicionarSubarvore(filho);
      maiorAlturaFilho = Math.max(maiorAlturaFilho, alturaFilho);
    }

    const altura = maiorAlturaFilho + 1;
    posicoes[chaveNoObjetivo(objetivo.id)] = {
      x: X_OBJETIVO - X_PASSO_META * altura,
      y: inicioY,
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
    posicionarTarefasNaDirecao(
      agruparTarefasPorDia(tarefasSoltas),
      { x: X_OBJETIVO, y: faixaY },
      DIRECAO_LAYOUT_PADRAO,
      posicoes,
    );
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
