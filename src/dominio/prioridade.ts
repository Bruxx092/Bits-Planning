import { diaDaSemanaLocal } from './datas';
import { tarefaEstaBloqueada } from './dependencias';
import {
  coletarTarefasSubarvore,
  contarDiasAtivosRestantes,
} from './hierarquia';
import type {
  DataLocal,
  NivelPrioridade,
  Objetivo,
  Tarefa,
} from './tipos';

export const PRIORIDADE_PADRAO: NivelPrioridade = 'media';

export const NIVEIS_PRIORIDADE: readonly NivelPrioridade[] = [
  'baixa',
  'media',
  'alta',
];

export type NivelUrgencia = 'baixa' | 'media' | 'alta' | 'critica';

const PESO_PRIORIDADE: Readonly<Record<NivelPrioridade, number>> = {
  baixa: 10,
  media: 30,
  alta: 50,
};

const ORDEM_PRIORIDADE: Readonly<Record<NivelPrioridade, number>> = {
  baixa: 0,
  media: 1,
  alta: 2,
};

const AJUSTE_PRIORIDADE_TAREFA: Readonly<Record<NivelPrioridade, number>> = {
  baixa: -15,
  media: 0,
  alta: 15,
};

const PESO_URGENCIA: Readonly<Record<NivelUrgencia, number>> = {
  baixa: 0,
  media: 10,
  alta: 20,
  critica: 30,
};

const ROTULO_PRIORIDADE_TEXTO: Readonly<Record<NivelPrioridade, string>> = {
  baixa: 'baixa',
  media: 'média',
  alta: 'alta',
};

export interface ParametrosUrgencia {
  readonly tarefasRestantes: number;
  readonly diasAtivosRestantes: number;
  readonly capacidadeDiaria: number;
  readonly prazoVencido?: boolean;
}

export function ehNivelPrioridade(valor: unknown): valor is NivelPrioridade {
  return valor === 'baixa' || valor === 'media' || valor === 'alta';
}

export function normalizarPrioridade(valor: unknown): NivelPrioridade {
  return ehNivelPrioridade(valor) ? valor : PRIORIDADE_PADRAO;
}

export function migrarImportanciaLegada(valor: unknown): NivelPrioridade {
  if (typeof valor !== 'number' || !Number.isInteger(valor)) {
    return PRIORIDADE_PADRAO;
  }

  if (valor === 1 || valor === 2) {
    return 'baixa';
  }
  if (valor === 3) {
    return 'media';
  }
  if (valor === 4 || valor === 5) {
    return 'alta';
  }

  return PRIORIDADE_PADRAO;
}

export function urgencia({
  tarefasRestantes,
  diasAtivosRestantes,
  capacidadeDiaria,
  prazoVencido = false,
}: ParametrosUrgencia): NivelUrgencia {
  if (tarefasRestantes <= 0) {
    return 'baixa';
  }

  if (prazoVencido || diasAtivosRestantes <= 0 || capacidadeDiaria <= 0) {
    return 'critica';
  }

  const ritmo = tarefasRestantes / diasAtivosRestantes;
  if (ritmo > capacidadeDiaria) {
    return 'critica';
  }

  const fracao = ritmo / capacidadeDiaria;
  if (fracao >= 0.5) {
    return 'alta';
  }

  if (fracao >= 0.25) {
    return 'media';
  }

  return 'baixa';
}

export interface ParametrosUrgenciaAgregada {
  readonly objetivo: Objetivo;
  readonly objetivos: readonly Objetivo[];
  readonly tarefas: readonly Tarefa[];
  readonly hoje: DataLocal;
  readonly capacidadeDiaria: number;
}

export function urgenciaAgregadaObjetivo({
  objetivo,
  objetivos,
  tarefas,
  hoje,
  capacidadeDiaria,
}: ParametrosUrgenciaAgregada): NivelUrgencia | null {
  if (objetivo.status !== 'ativo') {
    return null;
  }

  const tarefasSubarvore = coletarTarefasSubarvore(
    objetivo.id,
    objetivos,
    tarefas,
  );
  const tarefasRestantes = tarefasSubarvore.filter(
    (tarefa) => tarefa.status === 'pendente',
  ).length;
  if (tarefasRestantes <= 0) {
    return null;
  }

  const prazoVencido = objetivo.prazo < hoje;
  const diasAtivosRestantes = contarDiasAtivosRestantes(objetivo, hoje);
  const capacidadeNormalizada = Math.max(0, Math.floor(capacidadeDiaria));

  return urgencia({
    tarefasRestantes,
    diasAtivosRestantes,
    capacidadeDiaria: capacidadeNormalizada,
    prazoVencido,
  });
}

export function pontuar(
  prioridade: NivelPrioridade,
  nivelUrgencia: NivelUrgencia,
): number {
  return PESO_PRIORIDADE[prioridade] + PESO_URGENCIA[nivelUrgencia];
}

export function pontuarTarefaNoDia(
  pontuacaoObjetivo: number,
  prioridadeTarefa: NivelPrioridade,
): number {
  return pontuacaoObjetivo + AJUSTE_PRIORIDADE_TAREFA[prioridadeTarefa];
}

export interface ParametrosAlocacaoDia {
  readonly objetivos: readonly Objetivo[];
  readonly tarefas: readonly Tarefa[];
  readonly hoje: DataLocal;
  readonly capacidadeDiaria: number;
}

export interface ItemAlocacaoObjetivo {
  readonly objetivoId: string;
  readonly titulo: string;
  readonly prioridade: NivelPrioridade;
  readonly prazo: DataLocal;
  readonly tarefasRestantes: number;
  readonly diasAtivosRestantes: number;
  readonly prazoVencido: boolean;
  readonly ritmo: number | null;
  readonly urgencia: NivelUrgencia;
  readonly pontuacao: number;
  readonly motivo: string;
  readonly hojeEhDiaAtivo: boolean;
  readonly necessarioHoje: number;
  readonly alocadas: number;
  readonly adiadas: number;
}

export interface ResultadoAlocacaoDia {
  readonly capacidadeDiaria: number;
  readonly totalNecessarioHoje: number;
  readonly totalAlocadas: number;
  readonly sobrecarga: boolean;
  readonly itens: readonly ItemAlocacaoObjetivo[];
  readonly adiados: readonly ItemAlocacaoObjetivo[];
}

function formatarRitmoPorDia(ritmo: number): string {
  const arredondado = Math.round(ritmo * 10) / 10;
  const textoNumero = Number.isInteger(arredondado)
    ? String(arredondado)
    : arredondado.toFixed(1).replace('.', ',');
  const substantivo = arredondado === 1 ? 'tarefa' : 'tarefas';
  return `${textoNumero} ${substantivo} por dia`;
}

function montarMotivoPrioridade(params: {
  readonly prioridade: NivelPrioridade;
  readonly prazoVencido: boolean;
  readonly tarefasRestantes: number;
  readonly ritmo: number | null;
}): string {
  const { prioridade, prazoVencido, tarefasRestantes, ritmo } = params;
  const textoPrioridade = ROTULO_PRIORIDADE_TEXTO[prioridade];
  const sufixoTarefas =
    tarefasRestantes === 1
      ? '1 tarefa pendente'
      : `${tarefasRestantes} tarefas pendentes`;

  if (prazoVencido) {
    return `prioridade ${textoPrioridade}, prazo vencido com ${sufixoTarefas}`;
  }

  if (ritmo === null) {
    return `prioridade ${textoPrioridade}, sem dias ativos até o prazo (${sufixoTarefas})`;
  }

  return `prioridade ${textoPrioridade}, precisa de ${formatarRitmoPorDia(ritmo)}`;
}

interface CandidatoOrdenado {
  readonly objetivoId: string;
  readonly titulo: string;
  readonly prioridade: NivelPrioridade;
  readonly prazo: DataLocal;
  readonly tarefasRestantes: number;
  readonly diasAtivosRestantes: number;
  readonly prazoVencido: boolean;
  readonly ritmo: number | null;
  readonly urgencia: NivelUrgencia;
  readonly pontuacao: number;
  readonly motivo: string;
  readonly hojeEhDiaAtivo: boolean;
  readonly necessarioHoje: number;
  alocadas: number;
  adiadas: number;
}

export function alocarTarefasDoDia({
  objetivos,
  tarefas,
  hoje,
  capacidadeDiaria,
}: ParametrosAlocacaoDia): ResultadoAlocacaoDia {
  const capacidadeNormalizada = Math.max(0, Math.floor(capacidadeDiaria));
  const diaHoje = diaDaSemanaLocal(hoje);

  const pendentesPorObjetivo = new Map<string, number>();
  for (const tarefa of tarefas) {
    if (tarefa.status === 'pendente' && tarefa.objetivoId !== null) {
      pendentesPorObjetivo.set(
        tarefa.objetivoId,
        (pendentesPorObjetivo.get(tarefa.objetivoId) ?? 0) + 1,
      );
    }
  }

  const candidatos: CandidatoOrdenado[] = [];
  for (const objetivo of objetivos) {
    if (objetivo.status !== 'ativo') {
      continue;
    }

    const tarefasRestantes = pendentesPorObjetivo.get(objetivo.id) ?? 0;
    if (tarefasRestantes <= 0) {
      continue;
    }

    const prioridade = normalizarPrioridade(objetivo.prioridade);
    const prazoVencido = objetivo.prazo < hoje;
    const diasAtivosRestantes = contarDiasAtivosRestantes(objetivo, hoje);
    const ritmo =
      diasAtivosRestantes > 0 ? tarefasRestantes / diasAtivosRestantes : null;
    const nivelUrgencia = urgencia({
      tarefasRestantes,
      diasAtivosRestantes,
      capacidadeDiaria: capacidadeNormalizada,
      prazoVencido,
    });
    const pontuacao = pontuar(prioridade, nivelUrgencia);
    const hojeEhDiaAtivo = objetivo.diasAtivos.includes(diaHoje);
    const necessarioHoje = !hojeEhDiaAtivo
      ? 0
      : ritmo !== null
        ? Math.min(tarefasRestantes, Math.ceil(ritmo))
        : tarefasRestantes;

    candidatos.push({
      objetivoId: objetivo.id,
      titulo: objetivo.titulo,
      prioridade,
      prazo: objetivo.prazo,
      tarefasRestantes,
      diasAtivosRestantes,
      prazoVencido,
      ritmo,
      urgencia: nivelUrgencia,
      pontuacao,
      motivo: montarMotivoPrioridade({
        prioridade,
        prazoVencido,
        tarefasRestantes,
        ritmo,
      }),
      hojeEhDiaAtivo,
      necessarioHoje,
      alocadas: 0,
      adiadas: 0,
    });
  }

  candidatos.sort((a, b) => {
    if (b.pontuacao !== a.pontuacao) {
      return b.pontuacao - a.pontuacao;
    }
    if (a.prazo !== b.prazo) {
      return a.prazo.localeCompare(b.prazo);
    }
    if (a.tarefasRestantes !== b.tarefasRestantes) {
      return a.tarefasRestantes - b.tarefasRestantes;
    }
    return a.objetivoId.localeCompare(b.objetivoId);
  });

  let capacidadeRestante = capacidadeNormalizada;
  let totalNecessarioHoje = 0;

  for (const item of candidatos) {
    totalNecessarioHoje += item.necessarioHoje;
    if (item.necessarioHoje <= 0) {
      continue;
    }

    const alocadas = Math.min(item.necessarioHoje, capacidadeRestante);
    item.alocadas = alocadas;
    item.adiadas = item.necessarioHoje - alocadas;
    capacidadeRestante -= alocadas;
  }

  while (capacidadeRestante > 0) {
    const proximo = candidatos.find(
      (item) => item.hojeEhDiaAtivo && item.alocadas < item.tarefasRestantes,
    );
    if (!proximo) {
      break;
    }

    proximo.alocadas += 1;
    capacidadeRestante -= 1;
  }

  const itens: ItemAlocacaoObjetivo[] = candidatos.map((item) => ({
    ...item,
  }));
  const adiados = itens.filter((item) => item.adiadas > 0);
  const totalAlocadas = itens.reduce((soma, item) => soma + item.alocadas, 0);

  return {
    capacidadeDiaria: capacidadeNormalizada,
    totalNecessarioHoje,
    totalAlocadas,
    sobrecarga: adiados.length > 0,
    itens,
    adiados,
  };
}

export interface ProximaMelhorTarefa {
  readonly tarefa: Tarefa;
  readonly item: ItemAlocacaoObjetivo;
  readonly motivo: string;
}

interface EntradaTarefaOrdenada {
  readonly tarefa: Tarefa;
  readonly indiceOriginal: number;
  readonly pontuacaoCombinada: number;
  readonly posicaoObjetivo: number;
  readonly ordemPrioridadeTarefa: number;
}

function classificarTarefasComAlocacao(
  tarefas: readonly Tarefa[],
  alocacao: ResultadoAlocacaoDia,
): EntradaTarefaOrdenada[] {
  const itemPorObjetivo = new Map<
    string,
    { readonly item: ItemAlocacaoObjetivo; readonly posicao: number }
  >();
  alocacao.itens.forEach((item, indice) => {
    itemPorObjetivo.set(item.objetivoId, { item, posicao: indice });
  });

  const fim = alocacao.itens.length;

  return tarefas
    .map((tarefa, indiceOriginal) => {
      const entradaObj =
        tarefa.objetivoId !== null
          ? itemPorObjetivo.get(tarefa.objetivoId)
          : undefined;
      const prioridadeTarefa = normalizarPrioridade(tarefa.prioridade);
      const pontuacaoBase = entradaObj ? entradaObj.item.pontuacao : 0;

      return {
        tarefa,
        indiceOriginal,
        pontuacaoCombinada: pontuarTarefaNoDia(pontuacaoBase, prioridadeTarefa),
        posicaoObjetivo: entradaObj ? entradaObj.posicao : fim,
        ordemPrioridadeTarefa: ORDEM_PRIORIDADE[prioridadeTarefa],
      };
    })
    .sort((a, b) => {
      if (b.pontuacaoCombinada !== a.pontuacaoCombinada) {
        return b.pontuacaoCombinada - a.pontuacaoCombinada;
      }
      if (a.posicaoObjetivo !== b.posicaoObjetivo) {
        return a.posicaoObjetivo - b.posicaoObjetivo;
      }
      if (b.ordemPrioridadeTarefa !== a.ordemPrioridadeTarefa) {
        return b.ordemPrioridadeTarefa - a.ordemPrioridadeTarefa;
      }
      return a.indiceOriginal - b.indiceOriginal;
    });
}

export function ordenarTarefasDeHojePorPrioridade(
  tarefasDeHoje: readonly Tarefa[],
  alocacao: ResultadoAlocacaoDia,
): Tarefa[] {
  return classificarTarefasComAlocacao(tarefasDeHoje, alocacao).map(
    (entrada) => entrada.tarefa,
  );
}

function montarMotivoProximaMelhor(
  item: ItemAlocacaoObjetivo,
  tarefa: Tarefa,
): string {
  const prioridadeTarefa = normalizarPrioridade(tarefa.prioridade);
  const motivoObjetivo = `objetivo com ${item.motivo}`;
  if (prioridadeTarefa === 'alta') {
    return `tarefa de prioridade alta · ${motivoObjetivo}`;
  }
  if (prioridadeTarefa === 'baixa') {
    return `${motivoObjetivo} · tarefa de prioridade baixa`;
  }
  return motivoObjetivo;
}

export interface ContextoBloqueiosPrioridade {
  readonly objetivos: readonly Objetivo[];
  readonly tarefas: readonly Tarefa[];
}

export function escolherProximaMelhorTarefa(
  tarefasDeHoje: readonly Tarefa[],
  alocacao: ResultadoAlocacaoDia,
  contextoBloqueios?: ContextoBloqueiosPrioridade,
): ProximaMelhorTarefa | null {
  const itemPorObjetivo = new Map<string, ItemAlocacaoObjetivo>(
    alocacao.itens.map((item) => [item.objetivoId, item]),
  );

  const objetivosReferencia = contextoBloqueios?.objetivos ?? [];
  const tarefasReferencia = contextoBloqueios?.tarefas ?? tarefasDeHoje;

  const pendentes = tarefasDeHoje.filter(
    (tarefa) =>
      tarefa.status === 'pendente' &&
      tarefa.objetivoId !== null &&
      itemPorObjetivo.has(tarefa.objetivoId) &&
      !tarefaEstaBloqueada(tarefa.id, objetivosReferencia, tarefasReferencia),
  );
  if (pendentes.length === 0) {
    return null;
  }

  const pendentesAlocadas = pendentes.filter((tarefa) => {
    const item =
      tarefa.objetivoId !== null
        ? itemPorObjetivo.get(tarefa.objetivoId)
        : undefined;
    return item !== undefined && item.alocadas > 0;
  });

  const grupoElegivel =
    pendentesAlocadas.length > 0 ? pendentesAlocadas : pendentes;
  const melhor = classificarTarefasComAlocacao(grupoElegivel, alocacao)[0];
  if (!melhor || melhor.tarefa.objetivoId === null) {
    return null;
  }

  const item = itemPorObjetivo.get(melhor.tarefa.objetivoId);
  if (!item) {
    return null;
  }

  return {
    tarefa: melhor.tarefa,
    item,
    motivo: montarMotivoProximaMelhor(item, melhor.tarefa),
  };
}
