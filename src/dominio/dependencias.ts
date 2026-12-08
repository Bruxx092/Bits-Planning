import { coletarIdsSubarvore } from './hierarquia';
import type { Objetivo, Tarefa } from './tipos';

type TarefaMinimaDependencia = Pick<Tarefa, 'id' | 'bloqueadaPorIds'>;
type ObjetivoMinimoDependencia = Pick<
  Objetivo,
  'id' | 'paiId' | 'bloqueadoPorIds'
>;

export function podeBloquearTarefa(
  tarefas: readonly TarefaMinimaDependencia[],
  tarefaId: string,
  preRequisitoId: string,
): boolean {
  if (tarefaId === preRequisitoId) {
    return false;
  }

  const porId = new Map<string, TarefaMinimaDependencia>(
    tarefas.map((tarefa) => [tarefa.id, tarefa]),
  );
  if (!porId.has(tarefaId) || !porId.has(preRequisitoId)) {
    return false;
  }

  const visitados = new Set<string>();
  const pilha: string[] = [preRequisitoId];

  while (pilha.length > 0) {
    const atualId = pilha.pop();
    if (atualId === undefined || visitados.has(atualId)) {
      continue;
    }
    if (atualId === tarefaId) {
      return false;
    }
    visitados.add(atualId);

    const atual = porId.get(atualId);
    if (!atual) {
      continue;
    }

    for (const depId of atual.bloqueadaPorIds) {
      if (!visitados.has(depId)) {
        pilha.push(depId);
      }
    }
  }

  return true;
}

function coletarTodosDescendentes(
  raizId: string,
  filhosPorPai: ReadonlyMap<string, readonly string[]>,
): Set<string> {
  const resultado = new Set<string>([raizId]);
  const pilha: string[] = [raizId];

  while (pilha.length > 0) {
    const atualId = pilha.pop();
    if (atualId === undefined) {
      continue;
    }
    for (const filhoId of filhosPorPai.get(atualId) ?? []) {
      if (!resultado.has(filhoId)) {
        resultado.add(filhoId);
        pilha.push(filhoId);
      }
    }
  }

  return resultado;
}

export function podeBloquearObjetivo(
  objetivos: readonly ObjetivoMinimoDependencia[],
  objetivoId: string,
  preRequisitoId: string,
): boolean {
  if (objetivoId === preRequisitoId) {
    return false;
  }

  const porId = new Map<string, ObjetivoMinimoDependencia>(
    objetivos.map((objetivo) => [objetivo.id, objetivo]),
  );
  if (!porId.has(objetivoId) || !porId.has(preRequisitoId)) {
    return false;
  }

  const filhosPorPai = new Map<string, string[]>();
  for (const objetivo of objetivos) {
    if (
      objetivo.paiId !== null &&
      objetivo.paiId !== objetivo.id &&
      porId.has(objetivo.paiId)
    ) {
      const lista = filhosPorPai.get(objetivo.paiId) ?? [];
      lista.push(objetivo.id);
      filhosPorPai.set(objetivo.paiId, lista);
    }
  }

  // Todo descendente de objetivoId herda seus bloqueios; se preRequisitoId
  // puder alcançar objetivoId ou qualquer descendente dele, haveria ciclo ou deadlock.
  const alvosProibidos = coletarTodosDescendentes(objetivoId, filhosPorPai);
  if (alvosProibidos.has(preRequisitoId)) {
    return false;
  }

  const visitados = new Set<string>();
  const pilha: string[] = [preRequisitoId];

  while (pilha.length > 0) {
    const atualId = pilha.pop();
    if (atualId === undefined || visitados.has(atualId)) {
      continue;
    }
    if (alvosProibidos.has(atualId)) {
      return false;
    }
    visitados.add(atualId);

    const atual = porId.get(atualId);
    if (!atual) {
      continue;
    }

    // 1. Pré-requisitos explícitos
    for (const depId of atual.bloqueadoPorIds) {
      if (!visitados.has(depId)) {
        pilha.push(depId);
      }
    }

    // 2. Pré-requisitos herdados de metas ancestrais
    const ancestraisVisitados = new Set<string>([atualId]);
    let paiId = atual.paiId;
    while (paiId !== null && !ancestraisVisitados.has(paiId)) {
      ancestraisVisitados.add(paiId);
      const ancestral = porId.get(paiId);
      if (!ancestral) {
        break;
      }
      for (const depId of ancestral.bloqueadoPorIds) {
        if (!visitados.has(depId)) {
          pilha.push(depId);
        }
      }
      paiId = ancestral.paiId;
    }

    // 3. Filhos na hierarquia (uma meta depende de seus filhos para fechar)
    for (const filhoId of filhosPorPai.get(atualId) ?? []) {
      if (!visitados.has(filhoId)) {
        pilha.push(filhoId);
      }
    }
  }

  return true;
}

export interface BloqueadorObjetivo {
  readonly tipo: 'objetivo';
  readonly id: string;
  readonly titulo: string;
  readonly origem: 'direto' | 'ancestral';
  readonly ancestralTitulo?: string;
}

export interface BloqueadorTarefa {
  readonly tipo: 'tarefa' | 'objetivo';
  readonly id: string;
  readonly titulo: string;
  readonly origem: 'direto' | 'objetivo' | 'ancestral';
  readonly origemTitulo?: string;
}

export function obterBloqueadoresObjetivo(
  objetivoId: string,
  objetivos: readonly Objetivo[],
): BloqueadorObjetivo[] {
  const porId = new Map<string, Objetivo>(
    objetivos.map((objetivo) => [objetivo.id, objetivo]),
  );
  const alvo = porId.get(objetivoId);
  if (!alvo) {
    return [];
  }

  const bloqueadores: BloqueadorObjetivo[] = [];
  const adicionados = new Set<string>();
  const ancestraisVisitados = new Set<string>();

  let atual: Objetivo | undefined = alvo;
  let ehAncestral = false;

  while (atual && !ancestraisVisitados.has(atual.id)) {
    ancestraisVisitados.add(atual.id);

    for (const preReqId of atual.bloqueadoPorIds) {
      if (preReqId === objetivoId || adicionados.has(preReqId)) {
        continue;
      }
      const preReq = porId.get(preReqId);
      if (!preReq || preReq.status === 'concluido') {
        continue;
      }
      adicionados.add(preReq.id);
      bloqueadores.push(
        ehAncestral
          ? {
              tipo: 'objetivo',
              id: preReq.id,
              titulo: preReq.titulo,
              origem: 'ancestral',
              ancestralTitulo: atual.titulo,
            }
          : {
              tipo: 'objetivo',
              id: preReq.id,
              titulo: preReq.titulo,
              origem: 'direto',
            },
      );
    }

    atual = atual.paiId !== null ? porId.get(atual.paiId) : undefined;
    ehAncestral = true;
  }

  return bloqueadores;
}

export function objetivoEstaBloqueado(
  objetivoId: string,
  objetivos: readonly Objetivo[],
): boolean {
  return obterBloqueadoresObjetivo(objetivoId, objetivos).length > 0;
}

export function obterBloqueadoresTarefa(
  tarefaId: string,
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
): BloqueadorTarefa[] {
  const tarefaPorId = new Map<string, Tarefa>(
    tarefas.map((tarefa) => [tarefa.id, tarefa]),
  );
  const alvo = tarefaPorId.get(tarefaId);
  if (!alvo) {
    return [];
  }

  const objetivosPorId = new Map<string, Objetivo>(
    objetivos.map((objetivo) => [objetivo.id, objetivo]),
  );
  const contagemTitulos = new Map<string, number>();
  for (const tarefa of tarefas) {
    const chave = tarefa.titulo.trim().toLocaleLowerCase('pt-BR');
    contagemTitulos.set(chave, (contagemTitulos.get(chave) ?? 0) + 1);
  }

  const bloqueadores: BloqueadorTarefa[] = [];
  const tarefasAdicionadas = new Set<string>();

  for (const preReqId of alvo.bloqueadaPorIds) {
    if (preReqId === tarefaId || tarefasAdicionadas.has(preReqId)) {
      continue;
    }
    const preReq = tarefaPorId.get(preReqId);
    if (!preReq || preReq.status === 'feita') {
      continue;
    }
    tarefasAdicionadas.add(preReq.id);
    const chaveTitulo = preReq.titulo.trim().toLocaleLowerCase('pt-BR');
    const temHomonimo = (contagemTitulos.get(chaveTitulo) ?? 0) > 1;
    if (temHomonimo) {
      const origemTitulo =
        preReq.objetivoId !== null
          ? (objetivosPorId.get(preReq.objetivoId)?.titulo ?? 'Solta')
          : 'Solta';
      bloqueadores.push({
        tipo: 'tarefa',
        id: preReq.id,
        titulo: `${preReq.titulo} (${origemTitulo})`,
        origem: 'direto',
        origemTitulo,
      });
    } else {
      bloqueadores.push({
        tipo: 'tarefa',
        id: preReq.id,
        titulo: preReq.titulo,
        origem: 'direto',
      });
    }
  }

  if (alvo.objetivoId !== null) {
    const objetivoAlvo = objetivosPorId.get(alvo.objetivoId);
    const bloqueadoresObj = obterBloqueadoresObjetivo(
      alvo.objetivoId,
      objetivos,
    );
    for (const bloq of bloqueadoresObj) {
      bloqueadores.push(
        bloq.origem === 'ancestral'
          ? {
              tipo: 'objetivo',
              id: bloq.id,
              titulo: bloq.titulo,
              origem: 'ancestral',
              origemTitulo: bloq.ancestralTitulo,
            }
          : {
              tipo: 'objetivo',
              id: bloq.id,
              titulo: bloq.titulo,
              origem: 'objetivo',
              origemTitulo: objetivoAlvo?.titulo,
            },
      );
    }
  }

  return bloqueadores;
}

export function tarefaEstaBloqueada(
  tarefaId: string,
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
): boolean {
  return obterBloqueadoresTarefa(tarefaId, objetivos, tarefas).length > 0;
}

export function encadearTarefasDoObjetivo(
  objetivoId: string,
  tarefas: readonly Tarefa[],
): Tarefa[] {
  const tarefasDoObjetivo = tarefas.filter(
    (tarefa) => tarefa.objetivoId === objetivoId,
  );
  if (tarefasDoObjetivo.length < 2) {
    return [...tarefas];
  }

  const idsDoObjetivo = new Set(tarefasDoObjetivo.map((tarefa) => tarefa.id));

  // Primeiro remove pré-requisitos internos antigos para reconstruir a cadeia limpa,
  // preservando pré-requisitos externos.
  let resultado: Tarefa[] = tarefas.map((tarefa) => {
    if (!idsDoObjetivo.has(tarefa.id)) {
      return tarefa;
    }
    const externas = tarefa.bloqueadaPorIds.filter(
      (depId) => !idsDoObjetivo.has(depId),
    );
    return externas.length === tarefa.bloqueadaPorIds.length
      ? tarefa
      : { ...tarefa, bloqueadaPorIds: externas };
  });

  for (let indice = 1; indice < tarefasDoObjetivo.length; indice += 1) {
    const anteriorId = tarefasDoObjetivo[indice - 1].id;
    const atualId = tarefasDoObjetivo[indice].id;

    if (!podeBloquearTarefa(resultado, atualId, anteriorId)) {
      continue;
    }

    resultado = resultado.map((tarefa) => {
      if (tarefa.id !== atualId) {
        return tarefa;
      }
      if (tarefa.bloqueadaPorIds.includes(anteriorId)) {
        return tarefa;
      }
      return {
        ...tarefa,
        bloqueadaPorIds: [...tarefa.bloqueadaPorIds, anteriorId],
      };
    });
  }

  return resultado;
}

export function limparEncadeamentoDoObjetivo(
  objetivoId: string,
  tarefas: readonly Tarefa[],
): Tarefa[] {
  const idsDoObjetivo = new Set(
    tarefas
      .filter((tarefa) => tarefa.objetivoId === objetivoId)
      .map((tarefa) => tarefa.id),
  );
  if (idsDoObjetivo.size === 0) {
    return [...tarefas];
  }

  return tarefas.map((tarefa) => {
    if (!idsDoObjetivo.has(tarefa.id)) {
      return tarefa;
    }
    const filtradas = tarefa.bloqueadaPorIds.filter(
      (depId) => !idsDoObjetivo.has(depId),
    );
    return filtradas.length === tarefa.bloqueadaPorIds.length
      ? tarefa
      : { ...tarefa, bloqueadaPorIds: filtradas };
  });
}

export function temEncadeamentoInternoNoObjetivo(
  objetivoId: string,
  tarefas: readonly Tarefa[],
): boolean {
  const idsDoObjetivo = new Set(
    tarefas
      .filter((tarefa) => tarefa.objetivoId === objetivoId)
      .map((tarefa) => tarefa.id),
  );
  if (idsDoObjetivo.size < 2) {
    return false;
  }

  return tarefas.some(
    (tarefa) =>
      idsDoObjetivo.has(tarefa.id) &&
      tarefa.bloqueadaPorIds.some((depId) => idsDoObjetivo.has(depId)),
  );
}

export function limparReferenciasOrfas(
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
): {
  readonly objetivos: Objetivo[];
  readonly tarefas: Tarefa[];
} {
  const idsObjetivosValidos = new Set(objetivos.map((objetivo) => objetivo.id));
  const idsTarefasValidas = new Set(tarefas.map((tarefa) => tarefa.id));

  const objetivosLimpos = objetivos.map((objetivo) => {
    const vistos = new Set<string>();
    const filtrados: string[] = [];
    for (const depId of objetivo.bloqueadoPorIds) {
      if (
        depId !== objetivo.id &&
        idsObjetivosValidos.has(depId) &&
        !vistos.has(depId)
      ) {
        vistos.add(depId);
        filtrados.push(depId);
      }
    }
    return filtrados.length === objetivo.bloqueadoPorIds.length
      ? objetivo
      : { ...objetivo, bloqueadoPorIds: filtrados };
  });

  const tarefasLimpas = tarefas.map((tarefa) => {
    const vistos = new Set<string>();
    const filtrados: string[] = [];
    for (const depId of tarefa.bloqueadaPorIds) {
      if (
        depId !== tarefa.id &&
        idsTarefasValidas.has(depId) &&
        !vistos.has(depId)
      ) {
        vistos.add(depId);
        filtrados.push(depId);
      }
    }
    return filtrados.length === tarefa.bloqueadaPorIds.length
      ? tarefa
      : { ...tarefa, bloqueadaPorIds: filtrados };
  });

  return {
    objetivos: objetivosLimpos,
    tarefas: tarefasLimpas,
  };
}

export function obterBloqueadoresCascataObjetivo(
  objetivoId: string,
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
): BloqueadorTarefa[] {
  const idsSubarvore = coletarIdsSubarvore(objetivoId, objetivos);
  if (idsSubarvore.size === 0) {
    return [];
  }

  const tarefaPorId = new Map(tarefas.map((tarefa) => [tarefa.id, tarefa]));
  const idsTarefasSubarvore = new Set(
    tarefas
      .filter(
        (tarefa) =>
          tarefa.objetivoId !== null && idsSubarvore.has(tarefa.objetivoId),
      )
      .map((tarefa) => tarefa.id),
  );

  const bloqueadores: BloqueadorTarefa[] = [];
  const chavesAdicionadas = new Set<string>();

  for (const idObj of idsSubarvore) {
    const bloqueadoresObj = obterBloqueadoresObjetivo(idObj, objetivos);
    for (const bloq of bloqueadoresObj) {
      if (idsSubarvore.has(bloq.id)) {
        continue;
      }
      const chave = `obj:${bloq.id}`;
      if (!chavesAdicionadas.has(chave)) {
        chavesAdicionadas.add(chave);
        bloqueadores.push({
          tipo: 'objetivo',
          id: bloq.id,
          titulo: bloq.titulo,
          origem: bloq.origem === 'ancestral' ? 'ancestral' : 'objetivo',
          origemTitulo: bloq.ancestralTitulo,
        });
      }
    }
  }

  for (const tarefa of tarefas) {
    if (!idsTarefasSubarvore.has(tarefa.id) || tarefa.status === 'feita') {
      continue;
    }
    for (const preReqId of tarefa.bloqueadaPorIds) {
      if (idsTarefasSubarvore.has(preReqId)) {
        continue;
      }
      const preReq = tarefaPorId.get(preReqId);
      if (!preReq || preReq.status === 'feita') {
        continue;
      }
      const chave = `tar:${preReq.id}`;
      if (!chavesAdicionadas.has(chave)) {
        chavesAdicionadas.add(chave);
        bloqueadores.push({
          tipo: 'tarefa',
          id: preReq.id,
          titulo: preReq.titulo,
          origem: 'direto',
        });
      }
    }
  }

  return bloqueadores;
}

export function objetivoPodeConcluirEmCascata(
  objetivoId: string,
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
): boolean {
  return (
    obterBloqueadoresCascataObjetivo(objetivoId, objetivos, tarefas).length ===
    0
  );
}

export function dependenciasValidasComNovoPai(
  objetivos: readonly ObjetivoMinimoDependencia[],
  objetivoId: string,
  novoPaiId: string | null,
): boolean {
  const temAlgumaDependencia = objetivos.some(
    (item) => item.bloqueadoPorIds.length > 0,
  );
  if (!temAlgumaDependencia) {
    return true;
  }

  const simulados = objetivos.map((item) =>
    item.id === objetivoId ? { ...item, paiId: novoPaiId } : item,
  );

  for (const objetivo of simulados) {
    for (const depId of objetivo.bloqueadoPorIds) {
      const semEstaDep = simulados.map((item) =>
        item.id === objetivo.id
          ? {
              ...item,
              bloqueadoPorIds: item.bloqueadoPorIds.filter(
                (id) => id !== depId,
              ),
            }
          : item,
      );
      if (!podeBloquearObjetivo(semEstaDep, objetivo.id, depId)) {
        return false;
      }
    }
  }

  return true;
}
