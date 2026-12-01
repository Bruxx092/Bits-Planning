import { diaDaSemanaLocal, listarDatasNoIntervalo } from './datas';
import type {
  DataLocal,
  ImportanciaObjetivo,
  Objetivo,
  Tarefa,
} from './tipos';

export const IMPORTANCIA_PADRAO: ImportanciaObjetivo = 3;

export type NivelUrgencia = 'baixa' | 'media' | 'alta' | 'critica';

const PESO_URGENCIA: Readonly<Record<NivelUrgencia, number>> = {
  baixa: 0,
  media: 10,
  alta: 20,
  critica: 30,
};

export interface ParametrosUrgencia {
  readonly tarefasRestantes: number;
  readonly diasAtivosRestantes: number;
  readonly capacidadeDiaria: number;
  readonly prazoVencido?: boolean;
}

export function normalizarImportancia(valor: unknown): ImportanciaObjetivo {
  if (
    typeof valor === 'number' &&
    Number.isInteger(valor) &&
    valor >= 1 &&
    valor <= 5
  ) {
    return valor as ImportanciaObjetivo;
  }

  return IMPORTANCIA_PADRAO;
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

export function pontuar(
  importancia: ImportanciaObjetivo,
  nivelUrgencia: NivelUrgencia,
): number {
  return importancia * 10 + PESO_URGENCIA[nivelUrgencia];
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
  readonly importancia: ImportanciaObjetivo;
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

function contarDiasAtivosRestantes(
  objetivo: Objetivo,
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

function formatarRitmoPorDia(ritmo: number): string {
  const arredondado = Math.round(ritmo * 10) / 10;
  const textoNumero = Number.isInteger(arredondado)
    ? String(arredondado)
    : arredondado.toFixed(1).replace('.', ',');
  const substantivo = arredondado === 1 ? 'tarefa' : 'tarefas';
  return `${textoNumero} ${substantivo} por dia`;
}

function montarMotivoPrioridade(params: {
  readonly importancia: ImportanciaObjetivo;
  readonly prazoVencido: boolean;
  readonly tarefasRestantes: number;
  readonly ritmo: number | null;
}): string {
  const { importancia, prazoVencido, tarefasRestantes, ritmo } = params;
  const sufixoTarefas =
    tarefasRestantes === 1
      ? '1 tarefa pendente'
      : `${tarefasRestantes} tarefas pendentes`;

  if (prazoVencido) {
    return `importância ${importancia}, prazo vencido com ${sufixoTarefas}`;
  }

  if (ritmo === null) {
    return `importância ${importancia}, sem dias ativos até o prazo (${sufixoTarefas})`;
  }

  return `importância ${importancia}, precisa de ${formatarRitmoPorDia(ritmo)}`;
}

interface CandidatoOrdenado {
  readonly objetivoId: string;
  readonly titulo: string;
  readonly importancia: ImportanciaObjetivo;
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

    const importancia = normalizarImportancia(objetivo.importancia);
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
    const pontuacao = pontuar(importancia, nivelUrgencia);
    const hojeEhDiaAtivo = objetivo.diasAtivos.includes(diaHoje);
    const necessarioHoje = !hojeEhDiaAtivo
      ? 0
      : ritmo !== null
        ? Math.min(tarefasRestantes, Math.ceil(ritmo))
        : tarefasRestantes;

    candidatos.push({
      objetivoId: objetivo.id,
      titulo: objetivo.titulo,
      importancia,
      prazo: objetivo.prazo,
      tarefasRestantes,
      diasAtivosRestantes,
      prazoVencido,
      ritmo,
      urgencia: nivelUrgencia,
      pontuacao,
      motivo: montarMotivoPrioridade({
        importancia,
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
}

export function ordenarTarefasDeHojePorPrioridade(
  tarefasDeHoje: readonly Tarefa[],
  alocacao: ResultadoAlocacaoDia,
): Tarefa[] {
  const posicaoPorObjetivo = new Map<string, number>();
  alocacao.itens.forEach((item, indice) => {
    posicaoPorObjetivo.set(item.objetivoId, indice);
  });

  const fim = alocacao.itens.length;

  return tarefasDeHoje
    .map((tarefa, indiceOriginal) => ({
      tarefa,
      indiceOriginal,
      posicao:
        tarefa.objetivoId !== null
          ? (posicaoPorObjetivo.get(tarefa.objetivoId) ?? fim)
          : fim,
    }))
    .sort((a, b) => {
      if (a.posicao !== b.posicao) {
        return a.posicao - b.posicao;
      }
      return a.indiceOriginal - b.indiceOriginal;
    })
    .map((entrada) => entrada.tarefa);
}

export function escolherProximaMelhorTarefa(
  tarefasDeHoje: readonly Tarefa[],
  alocacao: ResultadoAlocacaoDia,
): ProximaMelhorTarefa | null {
  const pendentes = tarefasDeHoje.filter(
    (tarefa) => tarefa.status === 'pendente' && tarefa.objetivoId !== null,
  );
  if (pendentes.length === 0) {
    return null;
  }

  for (const item of alocacao.itens) {
    if (item.alocadas <= 0) {
      continue;
    }
    const tarefa = pendentes.find((t) => t.objetivoId === item.objetivoId);
    if (tarefa) {
      return { tarefa, item };
    }
  }

  for (const item of alocacao.itens) {
    const tarefa = pendentes.find((t) => t.objetivoId === item.objetivoId);
    if (tarefa) {
      return { tarefa, item };
    }
  }

  return null;
}
