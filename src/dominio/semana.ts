import {
  adicionarDiasLocal,
  diaDaSemanaLocal,
} from './datas';
import { contarTarefasPendentesPorDia } from './limiteDiario';
import {
  alocarTarefasDoDia,
  ordenarTarefasDeHojePorPrioridade,
} from './prioridade';
import type {
  DataLocal,
  DiaDaSemana,
  FocoSemanal,
  Objetivo,
  Tarefa,
} from './tipos';

const ROTULOS_DIA: Readonly<
  Record<DiaDaSemana, { readonly curto: string; readonly completo: string }>
> = {
  0: { curto: 'Dom', completo: 'Domingo' },
  1: { curto: 'Seg', completo: 'Segunda-feira' },
  2: { curto: 'Ter', completo: 'Terça-feira' },
  3: { curto: 'Qua', completo: 'Quarta-feira' },
  4: { curto: 'Qui', completo: 'Quinta-feira' },
  5: { curto: 'Sex', completo: 'Sexta-feira' },
  6: { curto: 'Sáb', completo: 'Sábado' },
};

export interface ColunaDiaSemana {
  readonly data: DataLocal;
  readonly diaSemana: DiaDaSemana;
  readonly rotuloCurto: string;
  readonly rotuloCompleto: string;
  readonly dataCurta: string;
  readonly ehHoje: boolean;
  readonly tarefas: readonly Tarefa[];
  readonly pendentesNoEscopo: number;
  readonly pendentesNoLimite: number;
  readonly limiteDiario: number;
  readonly atingiuLimite: boolean;
  readonly acimaDoLimite: boolean;
}

export interface QuadroSemanal {
  readonly inicioSemana: DataLocal;
  readonly fimSemana: DataLocal;
  readonly colunas: readonly ColunaDiaSemana[];
}

export interface EntradaQuadroSemanal {
  readonly objetivos: readonly Objetivo[];
  readonly tarefas: readonly Tarefa[];
  readonly dataReferencia: DataLocal;
  readonly hoje: DataLocal;
  readonly limiteDiario: number;
  readonly contagemGlobalPorDia?: ReadonlyMap<DataLocal, number>;
}

function normalizarLimite(limiteDiario: number): number {
  if (!Number.isFinite(limiteDiario) || limiteDiario < 1) {
    return 1;
  }
  return Math.floor(limiteDiario);
}

function formatarDiaMes(data: DataLocal): string {
  const [, mes, dia] = data.split('-');
  return `${dia}/${mes}`;
}

export function inicioDaSemana(data: DataLocal): DataLocal {
  const diaSemana = diaDaSemanaLocal(data);
  const deslocamentoAteSegunda = diaSemana === 0 ? -6 : 1 - diaSemana;
  return adicionarDiasLocal(data, deslocamentoAteSegunda);
}

export function deslocarSemana(
  dataReferencia: DataLocal,
  deltaSemanas: number,
): DataLocal {
  const segunda = inicioDaSemana(dataReferencia);
  const semanas = Number.isFinite(deltaSemanas) ? Math.trunc(deltaSemanas) : 0;
  return adicionarDiasLocal(segunda, semanas * 7);
}

export function formatarIntervaloSemana(dataReferencia: DataLocal): string {
  const inicio = inicioDaSemana(dataReferencia);
  const fim = adicionarDiasLocal(inicio, 6);
  const [anoInicio, mesInicio, diaInicio] = inicio.split('-');
  const [anoFim, mesFim, diaFim] = fim.split('-');

  if (anoInicio === anoFim) {
    return `${diaInicio}/${mesInicio} – ${diaFim}/${mesFim}/${anoFim}`;
  }

  return `${diaInicio}/${mesInicio}/${anoInicio} – ${diaFim}/${mesFim}/${anoFim}`;
}

export function montarQuadroSemanal({
  objetivos,
  tarefas,
  dataReferencia,
  hoje,
  limiteDiario,
  contagemGlobalPorDia,
}: EntradaQuadroSemanal): QuadroSemanal {
  const inicioSemana = inicioDaSemana(dataReferencia);
  const fimSemana = adicionarDiasLocal(inicioSemana, 6);
  const limite = normalizarLimite(limiteDiario);

  const contagemPorDia = contarTarefasPendentesPorDia({
    objetivos,
    tarefas,
  });

  const alocacao = alocarTarefasDoDia({
    objetivos,
    tarefas,
    hoje,
    capacidadeDiaria: limite,
  });

  const statusPorObjetivo = new Map(
    objetivos.map((objetivo) => [objetivo.id, objetivo.status]),
  );

  const tarefasPorData = new Map<DataLocal, Tarefa[]>();
  for (const tarefa of tarefas) {
    if (
      tarefa.dataPlanejada === null ||
      tarefa.dataPlanejada < inicioSemana ||
      tarefa.dataPlanejada > fimSemana
    ) {
      continue;
    }

    if (
      tarefa.objetivoId !== null &&
      statusPorObjetivo.get(tarefa.objetivoId) === 'pausado'
    ) {
      continue;
    }

    const lista = tarefasPorData.get(tarefa.dataPlanejada) ?? [];
    lista.push(tarefa);
    tarefasPorData.set(tarefa.dataPlanejada, lista);
  }

  const colunas: ColunaDiaSemana[] = [];
  for (let indice = 0; indice < 7; indice += 1) {
    const data = adicionarDiasLocal(inicioSemana, indice);
    const diaSemana = diaDaSemanaLocal(data);
    const rotulos = ROTULOS_DIA[diaSemana];
    const brutas = tarefasPorData.get(data) ?? [];
    const pendentes = ordenarTarefasDeHojePorPrioridade(
      brutas.filter((tarefa) => tarefa.status === 'pendente'),
      alocacao,
    );
    const feitas = ordenarTarefasDeHojePorPrioridade(
      brutas.filter((tarefa) => tarefa.status === 'feita'),
      alocacao,
    );
    const pendentesNoEscopo = contagemPorDia.get(data) ?? 0;
    const pendentesNoLimite = contagemGlobalPorDia
      ? (contagemGlobalPorDia.get(data) ?? 0)
      : pendentesNoEscopo;

    colunas.push({
      data,
      diaSemana,
      rotuloCurto: rotulos.curto,
      rotuloCompleto: rotulos.completo,
      dataCurta: formatarDiaMes(data),
      ehHoje: data === hoje,
      tarefas: [...pendentes, ...feitas],
      pendentesNoEscopo,
      pendentesNoLimite,
      limiteDiario: limite,
      atingiuLimite: pendentesNoLimite >= limite,
      acimaDoLimite: pendentesNoLimite > limite,
    });
  }

  return {
    inicioSemana,
    fimSemana,
    colunas,
  };
}

export interface EntradaResolverFocoSemanal {
  readonly objetivos: readonly Objetivo[];
  readonly tarefas: readonly Tarefa[];
  readonly focosSemanais: Readonly<Record<DataLocal, FocoSemanal>>;
  readonly dataReferencia: DataLocal;
  readonly hoje: DataLocal;
  readonly capacidadeDiaria: number;
  readonly objetivosReferenciaManual?: readonly Objetivo[];
}

export type FocoSemanalResolvido =
  | {
      readonly modo: 'manual';
      readonly inicioSemana: DataLocal;
      readonly objetivo: Objetivo | null;
      readonly texto: string | null;
    }
  | {
      readonly modo: 'automatico';
      readonly inicioSemana: DataLocal;
      readonly objetivo: Objetivo;
      readonly motivo: string;
      readonly tarefasNaSemana: number;
      readonly pendentesNaSemana: number;
    }
  | {
      readonly modo: 'vazio';
      readonly inicioSemana: DataLocal;
    };

export function resolverFocoSemanal({
  objetivos,
  tarefas,
  focosSemanais,
  dataReferencia,
  hoje,
  capacidadeDiaria,
  objetivosReferenciaManual,
}: EntradaResolverFocoSemanal): FocoSemanalResolvido {
  const inicioSemana = inicioDaSemana(dataReferencia);
  const fimSemana = adicionarDiasLocal(inicioSemana, 6);
  const objetivosPorId = new Map(
    objetivos.map((objetivo) => [objetivo.id, objetivo]),
  );
  const objetivosManuaisPorId = objetivosReferenciaManual
    ? new Map(
        objetivosReferenciaManual.map((objetivo) => [objetivo.id, objetivo]),
      )
    : objetivosPorId;

  const manual = focosSemanais[inicioSemana];
  if (manual) {
    const objetivoManual =
      manual.objetivoId !== null
        ? (objetivosManuaisPorId.get(manual.objetivoId) ?? null)
        : null;
    const textoLimpo = manual.texto?.trim() ?? '';
    const textoManual = textoLimpo.length > 0 ? textoLimpo : null;

    if (objetivoManual !== null || textoManual !== null) {
      return {
        modo: 'manual',
        inicioSemana,
        objetivo: objetivoManual,
        texto: textoManual,
      };
    }
  }

  const contagemSemanaPorObjetivo = new Map<
    string,
    { total: number; pendentes: number }
  >();
  for (const tarefa of tarefas) {
    if (
      tarefa.objetivoId === null ||
      tarefa.dataPlanejada === null ||
      tarefa.dataPlanejada < inicioSemana ||
      tarefa.dataPlanejada > fimSemana
    ) {
      continue;
    }

    const atual = contagemSemanaPorObjetivo.get(tarefa.objetivoId) ?? {
      total: 0,
      pendentes: 0,
    };
    atual.total += 1;
    if (tarefa.status === 'pendente') {
      atual.pendentes += 1;
    }
    contagemSemanaPorObjetivo.set(tarefa.objetivoId, atual);
  }

  if (contagemSemanaPorObjetivo.size === 0) {
    return { modo: 'vazio', inicioSemana };
  }

  const alocacao = alocarTarefasDoDia({
    objetivos,
    tarefas,
    hoje,
    capacidadeDiaria: normalizarLimite(capacidadeDiaria),
  });

  const candidatosComPendencia = alocacao.itens.filter((item) => {
    const contagem = contagemSemanaPorObjetivo.get(item.objetivoId);
    return contagem !== undefined && contagem.pendentes > 0;
  });
  const candidatos =
    candidatosComPendencia.length > 0
      ? candidatosComPendencia
      : alocacao.itens.filter((item) =>
          contagemSemanaPorObjetivo.has(item.objetivoId),
        );

  const escolhido = candidatos[0];
  if (!escolhido) {
    return { modo: 'vazio', inicioSemana };
  }

  const objetivoEscolhido = objetivosPorId.get(escolhido.objetivoId);
  const contagemEscolhida = contagemSemanaPorObjetivo.get(escolhido.objetivoId);
  if (!objetivoEscolhido || !contagemEscolhida) {
    return { modo: 'vazio', inicioSemana };
  }

  return {
    modo: 'automatico',
    inicioSemana,
    objetivo: objetivoEscolhido,
    motivo: escolhido.motivo,
    tarefasNaSemana: contagemEscolhida.total,
    pendentesNaSemana: contagemEscolhida.pendentes,
  };
}
