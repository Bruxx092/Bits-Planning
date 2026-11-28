import { distribuirTarefas } from './distribuicao';
import type { DataLocal, Objetivo, Tarefa } from './tipos';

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

  const datasExpandidas: DataLocal[] = [];
  for (const item of distribuicao) {
    for (let i = 0; i < item.quantidade; i += 1) {
      datasExpandidas.push(item.data);
    }
  }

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
