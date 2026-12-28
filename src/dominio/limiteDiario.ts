import type { DataLocal, Objetivo, Tarefa } from './tipos';

export interface ViolacaoLimiteDiario {
  readonly data: DataLocal;
  readonly existentes: number;
  readonly adicionadas: number;
  readonly totalResultante: number;
  readonly limite: number;
}

export type ResultadoVerificacaoLimiteDiario =
  | { readonly ok: true; readonly violacoes: readonly [] }
  | { readonly ok: false; readonly violacoes: readonly ViolacaoLimiteDiario[] };

export interface EntradaContagemPorDia {
  readonly objetivos: readonly Pick<Objetivo, 'id' | 'status'>[];
  readonly tarefas: readonly Pick<
    Tarefa,
    'id' | 'objetivoId' | 'dataPlanejada' | 'status'
  >[];
  readonly ignorarTarefaIds?: ReadonlySet<string>;
  readonly ignorarObjetivoId?: string | null;
}

export interface MapaParaLimiteDiario {
  readonly id: string;
  readonly objetivos: readonly Pick<Objetivo, 'id' | 'status'>[];
  readonly tarefas: readonly Pick<
    Tarefa,
    'id' | 'objetivoId' | 'dataPlanejada' | 'status'
  >[];
}

export interface OpcoesContagemNosMapas {
  readonly ignorarMapaId?: string;
  readonly mapaAlvoId?: string;
  readonly ignorarTarefaIds?: ReadonlySet<string>;
  readonly ignorarObjetivoId?: string | null;
}

export interface EntradaVerificarAgendamentoTarefa {
  readonly objetivos: readonly Pick<Objetivo, 'id' | 'status'>[];
  readonly tarefas: readonly Pick<
    Tarefa,
    'id' | 'objetivoId' | 'dataPlanejada' | 'status'
  >[];
  readonly tarefaId: string;
  readonly novaData: DataLocal | null;
  readonly limiteDiario: number;
  readonly existentesExternosPorDia?: ReadonlyMap<DataLocal, number>;
}

export interface EntradaVerificarPlanejamentoDatas {
  readonly objetivos: readonly Pick<Objetivo, 'id' | 'status'>[];
  readonly tarefas: readonly Pick<
    Tarefa,
    'id' | 'objetivoId' | 'dataPlanejada' | 'status'
  >[];
  readonly novasDatas: readonly DataLocal[];
  readonly limiteDiario: number;
  readonly ignorarTarefaIds?: ReadonlySet<string>;
  readonly ignorarObjetivoId?: string | null;
  readonly existentesExternosPorDia?: ReadonlyMap<DataLocal, number>;
}

function normalizarLimite(limiteDiario: number): number {
  if (!Number.isFinite(limiteDiario) || limiteDiario < 1) {
    return 1;
  }
  return Math.floor(limiteDiario);
}

export function contarTarefasPendentesPorDia({
  objetivos,
  tarefas,
  ignorarTarefaIds,
  ignorarObjetivoId,
}: EntradaContagemPorDia): Map<DataLocal, number> {
  const statusPorObjetivo = new Map(
    objetivos.map((objetivo) => [objetivo.id, objetivo.status]),
  );
  const contagem = new Map<DataLocal, number>();

  for (const tarefa of tarefas) {
    if (tarefa.status !== 'pendente' || tarefa.dataPlanejada === null) {
      continue;
    }
    if (ignorarTarefaIds?.has(tarefa.id)) {
      continue;
    }
    if (
      ignorarObjetivoId !== undefined &&
      ignorarObjetivoId !== null &&
      tarefa.objetivoId === ignorarObjetivoId
    ) {
      continue;
    }
    if (tarefa.objetivoId !== null) {
      const statusObjetivo = statusPorObjetivo.get(tarefa.objetivoId);
      if (statusObjetivo !== undefined && statusObjetivo !== 'ativo') {
        continue;
      }
    }

    contagem.set(
      tarefa.dataPlanejada,
      (contagem.get(tarefa.dataPlanejada) ?? 0) + 1,
    );
  }

  return contagem;
}

export function contarTarefasPendentesPorDiaNosMapas(
  mapas: readonly MapaParaLimiteDiario[],
  opcoes?: OpcoesContagemNosMapas,
): Map<DataLocal, number> {
  const total = new Map<DataLocal, number>();

  for (const mapa of mapas) {
    if (opcoes?.ignorarMapaId !== undefined && mapa.id === opcoes.ignorarMapaId) {
      continue;
    }

    const aplicarFiltrosItem =
      opcoes?.mapaAlvoId === undefined || opcoes.mapaAlvoId === mapa.id;

    const parcial = contarTarefasPendentesPorDia({
      objetivos: mapa.objetivos,
      tarefas: mapa.tarefas,
      ignorarTarefaIds: aplicarFiltrosItem
        ? opcoes?.ignorarTarefaIds
        : undefined,
      ignorarObjetivoId: aplicarFiltrosItem
        ? opcoes?.ignorarObjetivoId
        : undefined,
    });

    for (const [data, quantidade] of parcial.entries()) {
      total.set(data, (total.get(data) ?? 0) + quantidade);
    }
  }

  return total;
}

export function extrairDatasPendentesDoObjetivo(
  tarefas: readonly Pick<Tarefa, 'objetivoId' | 'status' | 'dataPlanejada'>[],
  objetivoId: string,
): DataLocal[] {
  const datas: DataLocal[] = [];
  for (const tarefa of tarefas) {
    if (
      tarefa.objetivoId === objetivoId &&
      tarefa.status === 'pendente' &&
      tarefa.dataPlanejada !== null
    ) {
      datas.push(tarefa.dataPlanejada);
    }
  }
  return datas;
}

export function verificarLimiteAoPlanejarDatas({
  objetivos,
  tarefas,
  novasDatas,
  limiteDiario,
  ignorarTarefaIds,
  ignorarObjetivoId,
  existentesExternosPorDia,
}: EntradaVerificarPlanejamentoDatas): ResultadoVerificacaoLimiteDiario {
  if (novasDatas.length === 0) {
    return { ok: true, violacoes: [] };
  }

  const limite = normalizarLimite(limiteDiario);
  const existentesPorDia = contarTarefasPendentesPorDia({
    objetivos,
    tarefas,
    ignorarTarefaIds,
    ignorarObjetivoId,
  });

  const adicionadasPorDia = new Map<DataLocal, number>();
  for (const data of novasDatas) {
    adicionadasPorDia.set(data, (adicionadasPorDia.get(data) ?? 0) + 1);
  }

  const datasOrdenadas = Array.from(adicionadasPorDia.keys()).sort((a, b) =>
    a.localeCompare(b),
  );
  const violacoes: ViolacaoLimiteDiario[] = [];

  for (const data of datasOrdenadas) {
    const adicionadas = adicionadasPorDia.get(data) ?? 0;
    const existentes =
      (existentesPorDia.get(data) ?? 0) +
      (existentesExternosPorDia?.get(data) ?? 0);
    const totalResultante = existentes + adicionadas;

    if (totalResultante > limite) {
      violacoes.push({
        data,
        existentes,
        adicionadas,
        totalResultante,
        limite,
      });
    }
  }

  if (violacoes.length > 0) {
    return { ok: false, violacoes };
  }

  return { ok: true, violacoes: [] };
}

export function verificarLimiteAoAgendarTarefa({
  objetivos,
  tarefas,
  tarefaId,
  novaData,
  limiteDiario,
  existentesExternosPorDia,
}: EntradaVerificarAgendamentoTarefa): ResultadoVerificacaoLimiteDiario {
  if (novaData === null) {
    return { ok: true, violacoes: [] };
  }

  const alvo = tarefas.find((tarefa) => tarefa.id === tarefaId);
  if (!alvo || alvo.status !== 'pendente' || alvo.dataPlanejada === novaData) {
    return { ok: true, violacoes: [] };
  }

  return verificarLimiteAoPlanejarDatas({
    objetivos,
    tarefas,
    novasDatas: [novaData],
    limiteDiario,
    ignorarTarefaIds: new Set([tarefaId]),
    existentesExternosPorDia,
  });
}
