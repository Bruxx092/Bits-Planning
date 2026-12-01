import type { Objetivo, PosicaoMapa, Tarefa } from './tipos';

const X_OBJETIVO = 0;
const X_PASSO_META = 320;
const X_PRIMEIRA_COLUNA_TAREFAS = 320;
const LARGURA_COLUNA_TAREFAS = 220;
const ALTURA_LINHA_TAREFA = 90;
const ESPACAMENTO_FAIXAS = 60;

export function chaveNoObjetivo(id: string): string {
  return `obj:${id}`;
}

export function chaveNoTarefa(id: string): string {
  return `tar:${id}`;
}

export interface EntradaOrganizarPorDia {
  readonly objetivos: readonly Objetivo[];
  readonly tarefas: readonly Tarefa[];
}

function posicionarTarefasNaFaixa(
  tarefas: readonly Tarefa[],
  faixaY: number,
  posicoes: Record<string, PosicaoMapa>,
): number {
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
  const colunas: Tarefa[][] = datasOrdenadas.map(
    (data) => porData.get(data) ?? [],
  );
  if (semData.length > 0) {
    colunas.push(semData);
  }

  let maiorColuna = 0;
  colunas.forEach((coluna, indiceColuna) => {
    maiorColuna = Math.max(maiorColuna, coluna.length);
    const x = X_PRIMEIRA_COLUNA_TAREFAS + LARGURA_COLUNA_TAREFAS * indiceColuna;

    coluna.forEach((tarefa, indiceLinha) => {
      posicoes[chaveNoTarefa(tarefa.id)] = {
        x,
        y: faixaY + ALTURA_LINHA_TAREFA * indiceLinha,
      };
    });
  });

  return maiorColuna;
}

export function organizarPorDia({
  objetivos,
  tarefas,
}: EntradaOrganizarPorDia): Record<string, PosicaoMapa> {
  const posicoes: Record<string, PosicaoMapa> = {};
  const porId = new Map<string, Objetivo>(
    objetivos.map((objetivo) => [objetivo.id, objetivo]),
  );
  const filhosPorPai = new Map<string, Objetivo[]>();

  for (const objetivo of objetivos) {
    if (
      objetivo.paiId !== null &&
      objetivo.paiId !== objetivo.id &&
      porId.has(objetivo.paiId)
    ) {
      const lista = filhosPorPai.get(objetivo.paiId) ?? [];
      lista.push(objetivo);
      filhosPorPai.set(objetivo.paiId, lista);
    }
  }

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
    const inicioY = faixaY;

    if (filhos.length === 0) {
      posicoes[chaveNoObjetivo(objetivo.id)] = { x: X_OBJETIVO, y: inicioY };
      const maiorColuna = posicionarTarefasNaFaixa(
        tarefasDoObjetivo,
        inicioY,
        posicoes,
      );
      faixaY +=
        ALTURA_LINHA_TAREFA * Math.max(1, maiorColuna) + ESPACAMENTO_FAIXAS;
      return 0;
    }

    if (tarefasDoObjetivo.length > 0) {
      const maiorColuna = posicionarTarefasNaFaixa(
        tarefasDoObjetivo,
        inicioY,
        posicoes,
      );
      faixaY +=
        ALTURA_LINHA_TAREFA * Math.max(1, maiorColuna) + ESPACAMENTO_FAIXAS;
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

  const raizes = objetivos.filter(
    (objetivo) =>
      objetivo.paiId === null ||
      objetivo.paiId === objetivo.id ||
      !porId.has(objetivo.paiId),
  );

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
    posicionarTarefasNaFaixa(tarefasSoltas, faixaY, posicoes);
  }

  return posicoes;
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
