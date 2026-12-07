import { distribuirTarefas, type DistribuicaoDia } from './distribuicao';
import {
  verificarLimiteAoPlanejarDatas,
  type ViolacaoLimiteDiario,
} from './limiteDiario';
import { PRIORIDADE_PADRAO } from './prioridade';
import type { DataLocal, Objetivo, Tarefa } from './tipos';

function expandirDatas(distribuicao: readonly DistribuicaoDia[]): DataLocal[] {
  const datasExpandidas: DataLocal[] = [];
  for (const item of distribuicao) {
    for (let i = 0; i < item.quantidade; i += 1) {
      datasExpandidas.push(item.data);
    }
  }
  return datasExpandidas;
}

export function gerarTarefas(
  objetivo: Objetivo,
  dataInicio: DataLocal,
  criarId: () => string = () => crypto.randomUUID(),
): Tarefa[] {
  if (
    !Number.isSafeInteger(objetivo.tarefasPorUnidade) ||
    objetivo.tarefasPorUnidade < 1
  ) {
    throw new Error('TAREFAS_POR_UNIDADE_INVALIDO');
  }

  if (objetivo.primeiraUnidade === null && objetivo.ultimaUnidade === null) {
    return [];
  }

  if (
    objetivo.primeiraUnidade === null ||
    objetivo.ultimaUnidade === null ||
    !Number.isSafeInteger(objetivo.primeiraUnidade) ||
    !Number.isSafeInteger(objetivo.ultimaUnidade) ||
    objetivo.ultimaUnidade < objetivo.primeiraUnidade
  ) {
    throw new Error('INTERVALO_UNIDADES_INVALIDO');
  }

  const unidades = objetivo.ultimaUnidade - objetivo.primeiraUnidade + 1;
  const totalTarefas = unidades * objetivo.tarefasPorUnidade;

  const distribuicao = distribuirTarefas({
    tarefasRestantes: totalTarefas,
    dataInicio,
    prazo: objetivo.prazo,
    diasAtivos: objetivo.diasAtivos,
  });

  const datasExpandidas = expandirDatas(distribuicao);

  const nomeLimpo = objetivo.nomeUnidade?.trim() ?? '';
  const prefixo = nomeLimpo.length > 0 ? nomeLimpo : 'Tarefa';
  const tarefas: Tarefa[] = [];
  let indiceData = 0;

  for (
    let unidade = objetivo.primeiraUnidade;
    unidade <= objetivo.ultimaUnidade;
    unidade += 1
  ) {
    for (let parte = 1; parte <= objetivo.tarefasPorUnidade; parte += 1) {
      const titulo =
        objetivo.tarefasPorUnidade > 1
          ? `${prefixo} ${unidade} (parte ${parte}/${objetivo.tarefasPorUnidade})`
          : `${prefixo} ${unidade}`;

      tarefas.push({
        id: criarId(),
        objetivoId: objetivo.id,
        unidade,
        parte,
        titulo,
        dataPlanejada: datasExpandidas[indiceData] ?? null,
        prioridade: PRIORIDADE_PADRAO,
        link: null,
        iconeDataUrl: null,
        status: 'pendente',
        concluidaEm: null,
      });

      indiceData += 1;
    }
  }

  return tarefas;
}

export function listarTarefasDeHoje(
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
  hoje: DataLocal,
): Tarefa[] {
  const objetivosPorId = new Map(
    objetivos.map((objetivo) => [objetivo.id, objetivo]),
  );

  return tarefas.filter((tarefa) => {
    if (tarefa.dataPlanejada !== hoje || tarefa.objetivoId === null) {
      return false;
    }

    const objetivo = objetivosPorId.get(tarefa.objetivoId);
    return objetivo !== undefined && objetivo.status !== 'pausado';
  });
}

export function tarefaEstaAtrasada(tarefa: Tarefa, hoje: DataLocal): boolean {
  return (
    tarefa.status === 'pendente' &&
    tarefa.dataPlanejada !== null &&
    tarefa.dataPlanejada < hoje
  );
}

export function listarTarefasAtrasadas(
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
  hoje: DataLocal,
): Tarefa[] {
  const objetivosPorId = new Map(
    objetivos.map((objetivo) => [objetivo.id, objetivo]),
  );

  return tarefas.filter((tarefa) => {
    if (!tarefaEstaAtrasada(tarefa, hoje) || tarefa.objetivoId === null) {
      return false;
    }

    const objetivo = objetivosPorId.get(tarefa.objetivoId);
    return objetivo !== undefined && objetivo.status !== 'pausado';
  });
}

export type MotivoFalhaReplanejamento =
  | 'PRAZO_INVALIDO'
  | 'SEM_DIAS_DISPONIVEIS'
  | 'LIMITE_DIARIO_EXCEDIDO';

export interface FalhaReplanejamento {
  readonly objetivoId: string;
  readonly objetivoTitulo: string;
  readonly motivo: MotivoFalhaReplanejamento;
  readonly violacoesLimite?: readonly ViolacaoLimiteDiario[];
}

export interface ResultadoReplanejamentoLote {
  readonly tarefas: Tarefa[];
  readonly replanejados: string[];
  readonly falhas: FalhaReplanejamento[];
}

export function extrairMotivoFalhaReplanejamento(
  erro: unknown,
): MotivoFalhaReplanejamento | null {
  if (erro instanceof Error) {
    if (erro.message === 'PRAZO_INVALIDO') {
      return 'PRAZO_INVALIDO';
    }
    if (erro.message === 'SEM_DIAS_DISPONIVEIS') {
      return 'SEM_DIAS_DISPONIVEIS';
    }
  }
  return null;
}

export function replanejarAtrasadas(
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
  hoje: DataLocal,
  limiteDiario?: number,
): ResultadoReplanejamentoLote {
  const atrasadas = listarTarefasAtrasadas(objetivos, tarefas, hoje);
  const idsObjetivosComAtraso = new Set(
    atrasadas
      .map((tarefa) => tarefa.objetivoId)
      .filter((id): id is string => id !== null),
  );

  let tarefasAtuais: Tarefa[] = [...tarefas];
  const replanejados: string[] = [];
  const falhas: FalhaReplanejamento[] = [];

  for (const objetivo of objetivos) {
    if (!idsObjetivosComAtraso.has(objetivo.id)) {
      continue;
    }

    try {
      const proximasTarefas = replanejar(objetivo, tarefasAtuais, hoje);
      if (limiteDiario !== undefined) {
        const novasDatas = proximasTarefas
          .filter(
            (tarefa) =>
              tarefa.objetivoId === objetivo.id &&
              tarefa.status === 'pendente' &&
              tarefa.dataPlanejada !== null,
          )
          .map((tarefa) => tarefa.dataPlanejada as DataLocal);

        const verificacao = verificarLimiteAoPlanejarDatas({
          objetivos,
          tarefas: tarefasAtuais,
          novasDatas,
          limiteDiario,
          ignorarObjetivoId: objetivo.id,
        });

        if (!verificacao.ok) {
          falhas.push({
            objetivoId: objetivo.id,
            objetivoTitulo: objetivo.titulo,
            motivo: 'LIMITE_DIARIO_EXCEDIDO',
            violacoesLimite: verificacao.violacoes,
          });
          continue;
        }
      }

      tarefasAtuais = proximasTarefas;
      replanejados.push(objetivo.id);
    } catch (erro) {
      const motivo = extrairMotivoFalhaReplanejamento(erro);
      if (motivo === null) {
        throw erro;
      }
      falhas.push({
        objetivoId: objetivo.id,
        objetivoTitulo: objetivo.titulo,
        motivo,
      });
    }
  }

  return {
    tarefas: tarefasAtuais,
    replanejados,
    falhas,
  };
}

export function replanejar(
  objetivo: Objetivo,
  tarefas: readonly Tarefa[],
  hoje: DataLocal,
): Tarefa[] {
  const pendentesComData: Tarefa[] = [];
  const pendentesSemData: Tarefa[] = [];

  for (const tarefa of tarefas) {
    if (tarefa.objetivoId !== objetivo.id || tarefa.status !== 'pendente') {
      continue;
    }

    if (tarefa.dataPlanejada === null) {
      pendentesSemData.push(tarefa);
    } else {
      pendentesComData.push(tarefa);
    }
  }

  const filaPendentes = [...pendentesComData, ...pendentesSemData];
  const distribuicao = distribuirTarefas({
    tarefasRestantes: filaPendentes.length,
    dataInicio: hoje,
    prazo: objetivo.prazo,
    diasAtivos: objetivo.diasAtivos,
  });

  const datasExpandidas = expandirDatas(distribuicao);
  const novaDataPorId = new Map<string, DataLocal>();
  filaPendentes.forEach((tarefa, indice) => {
    const novaData = datasExpandidas[indice];
    if (novaData !== undefined) {
      novaDataPorId.set(tarefa.id, novaData);
    }
  });

  return tarefas.map((tarefa) => {
    const novaData = novaDataPorId.get(tarefa.id);
    if (novaData === undefined) {
      return tarefa;
    }

    return {
      ...tarefa,
      dataPlanejada: novaData,
    };
  });
}
