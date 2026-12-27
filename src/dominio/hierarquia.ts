import { diaDaSemanaLocal, listarDatasNoIntervalo } from './datas';
import { progressoDoObjetivo, type Progresso } from './progresso';
import type { DataLocal, DiaDaSemana, Objetivo, Tarefa } from './tipos';

export function podeSerFilho(
  objetivos: readonly Pick<Objetivo, 'id' | 'paiId'>[],
  filhoId: string,
  paiId: string | null,
): boolean {
  if (paiId === null) {
    return true;
  }

  if (filhoId === paiId) {
    return false;
  }

  const porId = new Map<string, Pick<Objetivo, 'id' | 'paiId'>>(
    objetivos.map((objetivo) => [objetivo.id, objetivo]),
  );

  if (!porId.has(paiId)) {
    return false;
  }

  const visitados = new Set<string>();
  let atualId: string | null = paiId;

  while (atualId !== null) {
    if (atualId === filhoId) {
      return false;
    }
    if (visitados.has(atualId)) {
      return false;
    }
    visitados.add(atualId);
    atualId = porId.get(atualId)?.paiId ?? null;
  }

  return true;
}

export interface IndiceHierarquiaObjetivos {
  readonly porId: Map<string, Objetivo>;
  readonly filhosPorPai: Map<string, Objetivo[]>;
  readonly raizes: Objetivo[];
}

export function indexarHierarquiaObjetivos(
  objetivos: readonly Objetivo[],
): IndiceHierarquiaObjetivos {
  const porId = new Map<string, Objetivo>(
    objetivos.map((objetivo) => [objetivo.id, objetivo]),
  );
  const filhosPorPai = new Map<string, Objetivo[]>();
  const raizes: Objetivo[] = [];

  for (const objetivo of objetivos) {
    if (
      objetivo.paiId !== null &&
      objetivo.paiId !== objetivo.id &&
      porId.has(objetivo.paiId)
    ) {
      const lista = filhosPorPai.get(objetivo.paiId) ?? [];
      lista.push(objetivo);
      filhosPorPai.set(objetivo.paiId, lista);
    } else {
      raizes.push(objetivo);
    }
  }

  return { porId, filhosPorPai, raizes };
}

export function coletarIdsSubarvore(
  raizId: string,
  objetivos: readonly Objetivo[],
): Set<string> {
  const { porId, filhosPorPai } = indexarHierarquiaObjetivos(objetivos);
  if (!porId.has(raizId)) {
    return new Set();
  }

  const ids = new Set<string>([raizId]);
  const fila: string[] = [raizId];

  while (fila.length > 0) {
    const atualId = fila.shift();
    if (atualId === undefined) {
      continue;
    }

    const filhos = filhosPorPai.get(atualId) ?? [];
    for (const filho of filhos) {
      if (filho.status === 'pausado' || ids.has(filho.id)) {
        continue;
      }
      ids.add(filho.id);
      fila.push(filho.id);
    }
  }

  return ids;
}

export function coletarTarefasSubarvore(
  objetivoId: string,
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
): Tarefa[] {
  const idsSubarvore = coletarIdsSubarvore(objetivoId, objetivos);
  if (idsSubarvore.size === 0) {
    return [];
  }

  return tarefas.filter(
    (tarefa) => tarefa.objetivoId !== null && idsSubarvore.has(tarefa.objetivoId),
  );
}

export function progressoAgregado(
  objetivoId: string,
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
): Progresso {
  const tarefasSubarvore = coletarTarefasSubarvore(
    objetivoId,
    objetivos,
    tarefas,
  );
  return progressoDoObjetivo(tarefasSubarvore);
}

export interface ContribuicaoAncestral {
  readonly objetivoId: string;
  readonly titulo: string;
  readonly percentual: number;
  readonly totalTarefas: number;
  readonly nivel: number;
}

function arredondarUmaCasa(valor: number): number {
  return Math.round(valor * 10) / 10;
}

export function contribuicaoDaTarefa(
  tarefaId: string,
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
): ContribuicaoAncestral[] {
  const tarefa = tarefas.find((item) => item.id === tarefaId);
  if (!tarefa || tarefa.objetivoId === null) {
    return [];
  }

  const porId = new Map<string, Objetivo>(
    objetivos.map((objetivo) => [objetivo.id, objetivo]),
  );

  const resultado: ContribuicaoAncestral[] = [];
  const visitados = new Set<string>();
  let atual: Objetivo | undefined = porId.get(tarefa.objetivoId);
  let nivel = 0;

  while (atual && !visitados.has(atual.id)) {
    visitados.add(atual.id);
    const { total } = progressoAgregado(atual.id, objetivos, tarefas);
    if (total > 0) {
      resultado.push({
        objetivoId: atual.id,
        titulo: atual.titulo,
        percentual: arredondarUmaCasa(100 / total),
        totalTarefas: total,
        nivel,
      });
    }

    if (atual.status === 'pausado' || atual.paiId === null) {
      break;
    }

    atual = porId.get(atual.paiId);
    nivel += 1;
  }

  return resultado;
}

export interface ParametrosRitmoNecessario {
  readonly tarefasRestantes: number;
  readonly prazo: DataLocal;
  readonly diasAtivos: readonly DiaDaSemana[];
  readonly hoje: DataLocal;
}

export interface ResultadoRitmoNecessario {
  readonly tarefasRestantes: number;
  readonly diasAtivosRestantes: number;
  readonly prazoVencido: boolean;
  readonly ritmo: number | null;
}

export function contarDiasAtivosRestantes(
  objetivo: Pick<Objetivo, 'prazo' | 'diasAtivos'>,
  hoje: DataLocal,
): number {
  if (objetivo.prazo < hoje) {
    return 0;
  }

  const conjuntoDias = new Set(objetivo.diasAtivos);
  return listarDatasNoIntervalo(hoje, objetivo.prazo).filter((data) =>
    conjuntoDias.has(diaDaSemanaLocal(data)),
  ).length;
}

export function ritmoNecessario({
  tarefasRestantes,
  prazo,
  diasAtivos,
  hoje,
}: ParametrosRitmoNecessario): ResultadoRitmoNecessario {
  const restantes = Math.max(0, tarefasRestantes);
  const prazoVencido = prazo < hoje;
  const diasAtivosRestantes = contarDiasAtivosRestantes(
    { prazo, diasAtivos },
    hoje,
  );

  if (restantes === 0) {
    return {
      tarefasRestantes: 0,
      diasAtivosRestantes,
      prazoVencido,
      ritmo: 0,
    };
  }

  if (prazoVencido || diasAtivosRestantes <= 0) {
    return {
      tarefasRestantes: restantes,
      diasAtivosRestantes,
      prazoVencido,
      ritmo: null,
    };
  }

  return {
    tarefasRestantes: restantes,
    diasAtivosRestantes,
    prazoVencido,
    ritmo: arredondarUmaCasa(restantes / diasAtivosRestantes),
  };
}

export interface ItemHierarquiaObjetivo {
  readonly objetivo: Objetivo;
  readonly profundidade: number;
  readonly temFilhos: boolean;
}

export function listarHierarquiaObjetivos(
  objetivos: readonly Objetivo[],
): ItemHierarquiaObjetivo[] {
  const { filhosPorPai, raizes } = indexarHierarquiaObjetivos(objetivos);

  const resultado: ItemHierarquiaObjetivo[] = [];
  const visitados = new Set<string>();

  function visitar(objetivo: Objetivo, profundidade: number) {
    if (visitados.has(objetivo.id)) {
      return;
    }
    visitados.add(objetivo.id);
    const filhos = (filhosPorPai.get(objetivo.id) ?? []).filter(
      (filho) => !visitados.has(filho.id),
    );
    resultado.push({
      objetivo,
      profundidade,
      temFilhos: filhos.length > 0,
    });
    for (const filho of filhos) {
      visitar(filho, profundidade + 1);
    }
  }

  for (const raiz of raizes) {
    visitar(raiz, 0);
  }

  // Fallback para qualquer objetivo preso em ciclo corrompido
  for (const objetivo of objetivos) {
    if (!visitados.has(objetivo.id)) {
      visitar(objetivo, 0);
    }
  }

  return resultado;
}

export function contarTarefasRestantesGlobal(
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
): number {
  const porId = new Map<string, Objetivo>(
    objetivos.map((objetivo) => [objetivo.id, objetivo]),
  );

  let total = 0;
  for (const tarefa of tarefas) {
    if (tarefa.status !== 'pendente') {
      continue;
    }
    if (tarefa.objetivoId === null) {
      total += 1;
      continue;
    }
    const objetivo = porId.get(tarefa.objetivoId);
    if (!objetivo || objetivo.status === 'ativo') {
      total += 1;
    }
  }

  return total;
}

export interface ImpactoExclusaoLote {
  readonly objetivoIdsRemovidos: ReadonlySet<string>;
  readonly tarefaIdsVinculadas: ReadonlySet<string>;
  readonly tarefaIdsAdicionais: ReadonlySet<string>;
  readonly tarefaIdsRemovidas: ReadonlySet<string>;
  readonly filhosSoltosIds: ReadonlySet<string>;
}

export function calcularImpactoExclusao(
  objetivos: readonly Pick<Objetivo, 'id' | 'paiId'>[],
  tarefas: readonly Pick<Tarefa, 'id' | 'objetivoId'>[],
  objetivoIds: readonly string[],
  tarefaIds: readonly string[],
): ImpactoExclusaoLote {
  const alvosObjetivo = new Set(objetivoIds);
  const objetivoIdsRemovidos = new Set<string>();

  for (const objetivo of objetivos) {
    if (alvosObjetivo.has(objetivo.id)) {
      objetivoIdsRemovidos.add(objetivo.id);
    }
  }

  const filhosSoltosIds = new Set<string>();
  if (objetivoIdsRemovidos.size > 0) {
    for (const objetivo of objetivos) {
      if (
        !objetivoIdsRemovidos.has(objetivo.id) &&
        objetivo.paiId !== null &&
        objetivoIdsRemovidos.has(objetivo.paiId)
      ) {
        filhosSoltosIds.add(objetivo.id);
      }
    }
  }

  const alvosTarefa = new Set(tarefaIds);
  const tarefaIdsVinculadas = new Set<string>();
  const tarefaIdsAdicionais = new Set<string>();
  const tarefaIdsRemovidas = new Set<string>();

  for (const tarefa of tarefas) {
    if (
      tarefa.objetivoId !== null &&
      objetivoIdsRemovidos.has(tarefa.objetivoId)
    ) {
      tarefaIdsVinculadas.add(tarefa.id);
      tarefaIdsRemovidas.add(tarefa.id);
    } else if (alvosTarefa.has(tarefa.id)) {
      tarefaIdsAdicionais.add(tarefa.id);
      tarefaIdsRemovidas.add(tarefa.id);
    }
  }

  return {
    objetivoIdsRemovidos,
    tarefaIdsVinculadas,
    tarefaIdsAdicionais,
    tarefaIdsRemovidas,
    filhosSoltosIds,
  };
}
