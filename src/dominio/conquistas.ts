import { formatarDataLocal } from './datas';
import { coletarTarefasSubarvore, progressoAgregado } from './hierarquia';
import type {
  Conquista,
  DataLocal,
  MarcoConquista,
  Objetivo,
  PreferenciaAnimacoes,
  Tarefa,
} from './tipos';

export const MARCOS_CONQUISTA: readonly MarcoConquista[] = [25, 50, 75, 100];

export const PREFERENCIAS_ANIMACOES: readonly PreferenciaAnimacoes[] = [
  'normal',
  'reduzida',
  'desligada',
];

export interface ResumoConquista {
  readonly tarefas: number;
  readonly dias: number;
  readonly ritmoMedio: number;
}

export function marcosAtingidos(
  antes: number,
  depois: number,
): MarcoConquista[] {
  if (depois <= antes) {
    return [];
  }

  return MARCOS_CONQUISTA.filter((marco) => antes < marco && depois >= marco);
}

function extrairDataLocalDeConclusao(tarefa: Tarefa): DataLocal | null {
  if (tarefa.concluidaEm !== null) {
    const texto = tarefa.concluidaEm.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
      return texto;
    }

    const data = new Date(texto);
    if (!Number.isNaN(data.getTime())) {
      return formatarDataLocal(data);
    }
  }

  return tarefa.dataPlanejada;
}

function arredondarUmaCasa(valor: number): number {
  return Math.round(valor * 10) / 10;
}

export function resumoDaConquista(tarefas: readonly Tarefa[]): ResumoConquista {
  const feitas = tarefas.filter((tarefa) => tarefa.status === 'feita');
  if (feitas.length === 0) {
    return { tarefas: 0, dias: 0, ritmoMedio: 0 };
  }

  const datasDistintas = new Set<DataLocal>();
  for (const tarefa of feitas) {
    const dataLocal = extrairDataLocalDeConclusao(tarefa);
    if (dataLocal !== null) {
      datasDistintas.add(dataLocal);
    }
  }

  const dias = datasDistintas.size;
  const ritmoMedio = dias > 0 ? arredondarUmaCasa(feitas.length / dias) : 0;

  return {
    tarefas: feitas.length,
    dias,
    ritmoMedio,
  };
}

export function resumoDaConquistaDoObjetivo(
  objetivoId: string,
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
): ResumoConquista {
  const tarefasSubarvore = coletarTarefasSubarvore(
    objetivoId,
    objetivos,
    tarefas,
  );
  return resumoDaConquista(tarefasSubarvore);
}

export function contarTarefasConcluidas(tarefas: readonly Tarefa[]): number {
  let total = 0;
  for (const tarefa of tarefas) {
    if (tarefa.status === 'feita') {
      total += 1;
    }
  }
  return total;
}

export function normalizarPreferenciaAnimacoes(
  valor: unknown,
  fallback: PreferenciaAnimacoes = 'normal',
): PreferenciaAnimacoes {
  if (valor === 'normal' || valor === 'reduzida' || valor === 'desligada') {
    return valor;
  }
  return fallback;
}

export function resolverModoAnimacao(
  preferencia: PreferenciaAnimacoes,
  prefereMovimentoReduzido: boolean,
): PreferenciaAnimacoes {
  if (preferencia === 'desligada') {
    return 'desligada';
  }
  if (preferencia === 'reduzida' || prefereMovimentoReduzido) {
    return 'reduzida';
  }
  return 'normal';
}

export interface ParametrosDetectarConquistas {
  readonly objetivosAntes: readonly Objetivo[];
  readonly tarefasAntes: readonly Tarefa[];
  readonly objetivosDepois: readonly Objetivo[];
  readonly tarefasDepois: readonly Tarefa[];
  readonly conquistasExistentes: readonly Conquista[];
  readonly hoje: DataLocal;
  readonly criarId: () => string;
}

function profundidadeDoObjetivo(
  objetivoId: string,
  porId: ReadonlyMap<string, Objetivo>,
): number {
  let profundidade = 0;
  const visitados = new Set<string>([objetivoId]);
  let atual = porId.get(objetivoId)?.paiId ?? null;

  while (atual !== null && !visitados.has(atual)) {
    visitados.add(atual);
    const pai = porId.get(atual);
    if (!pai) {
      break;
    }
    profundidade += 1;
    atual = pai.paiId;
  }

  return profundidade;
}

export function detectarNovasConquistas({
  objetivosAntes,
  tarefasAntes,
  objetivosDepois,
  tarefasDepois,
  conquistasExistentes,
  hoje,
  criarId,
}: ParametrosDetectarConquistas): Conquista[] {
  const antesPorId = new Map<string, Objetivo>(
    objetivosAntes.map((objetivo) => [objetivo.id, objetivo]),
  );
  const depoisPorId = new Map<string, Objetivo>(
    objetivosDepois.map((objetivo) => [objetivo.id, objetivo]),
  );

  const maiorMarcoPorObjetivo = new Map<string, number>();
  for (const conquista of conquistasExistentes) {
    const atual = maiorMarcoPorObjetivo.get(conquista.objetivoId) ?? 0;
    if (conquista.marco > atual) {
      maiorMarcoPorObjetivo.set(conquista.objetivoId, conquista.marco);
    }
  }

  // Avalia filhos mais profundos antes das metas ancestrais
  const ordenados = [...objetivosDepois].sort(
    (a, b) =>
      profundidadeDoObjetivo(b.id, depoisPorId) -
      profundidadeDoObjetivo(a.id, depoisPorId),
  );

  const novas: Conquista[] = [];

  for (const objetivoDepois of ordenados) {
    if (objetivoDepois.status === 'pausado') {
      continue;
    }

    const objetivoAntes = antesPorId.get(objetivoDepois.id);
    if (!objetivoAntes) {
      continue;
    }

    const maiorJaRegistrado = maiorMarcoPorObjetivo.get(objetivoDepois.id) ?? 0;

    const progressoAntes = progressoAgregado(
      objetivoDepois.id,
      objetivosAntes,
      tarefasAntes,
    );
    const progressoDepois = progressoAgregado(
      objetivoDepois.id,
      objetivosDepois,
      tarefasDepois,
    );

    const concluiuManualmente =
      objetivoAntes.status !== 'concluido' &&
      objetivoDepois.status === 'concluido';

    const cruzados = marcosAtingidos(
      progressoAntes.percentual,
      progressoDepois.percentual,
    );

    const atingiuCem =
      (progressoDepois.total > 0 && cruzados.includes(100)) ||
      concluiuManualmente;

    if (atingiuCem) {
      if (maiorJaRegistrado < 100) {
        novas.push({
          id: criarId(),
          tipo: 'objetivo',
          objetivoId: objetivoDepois.id,
          marco: 100,
          em: hoje,
          reflexao: null,
        });
        maiorMarcoPorObjetivo.set(objetivoDepois.id, 100);
      }
      continue;
    }

    const marcosIntermediariosNovos = cruzados.filter(
      (marco): marco is 25 | 50 | 75 =>
        marco < 100 && marco > maiorJaRegistrado,
    );

    if (marcosIntermediariosNovos.length > 0) {
      const maiorMarcoCruzado =
        marcosIntermediariosNovos[marcosIntermediariosNovos.length - 1];
      novas.push({
        id: criarId(),
        tipo: 'marco',
        objetivoId: objetivoDepois.id,
        marco: maiorMarcoCruzado,
        em: hoje,
        reflexao: null,
      });
      maiorMarcoPorObjetivo.set(objetivoDepois.id, maiorMarcoCruzado);
    }
  }

  return novas;
}
