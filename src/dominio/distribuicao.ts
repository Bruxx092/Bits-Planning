import {
  diaDaSemanaLocal,
  listarDatasNoIntervalo,
  TODOS_OS_DIAS,
} from './datas';
import type { DataLocal, DiaDaSemana } from './tipos';

export interface ParametrosDistribuicao {
  readonly tarefasRestantes: number;
  readonly dataInicio: DataLocal;
  readonly prazo: DataLocal;
  readonly diasAtivos?: readonly DiaDaSemana[];
}

export interface DistribuicaoDia {
  readonly data: DataLocal;
  readonly quantidade: number;
}

export function distribuirTarefas({
  tarefasRestantes,
  dataInicio,
  prazo,
  diasAtivos = TODOS_OS_DIAS,
}: ParametrosDistribuicao): DistribuicaoDia[] {
  if (prazo < dataInicio) {
    throw new Error('PRAZO_INVALIDO');
  }

  if (tarefasRestantes <= 0) {
    return [];
  }

  const conjuntoDiasAtivos = new Set(diasAtivos);
  const datas = listarDatasNoIntervalo(dataInicio, prazo).filter((data) =>
    conjuntoDiasAtivos.has(diaDaSemanaLocal(data)),
  );
  if (datas.length === 0) {
    throw new Error('SEM_DIAS_DISPONIVEIS');
  }

  const base = Math.floor(tarefasRestantes / datas.length);
  const resto = tarefasRestantes % datas.length;

  return datas
    .map((data, indice) => ({
      data,
      quantidade: indice < resto ? base + 1 : base,
    }))
    .filter((item) => item.quantidade > 0);
}

export function expandirDistribuicao(
  distribuicao: readonly DistribuicaoDia[],
): DataLocal[] {
  const datasExpandidas: DataLocal[] = [];
  for (const item of distribuicao) {
    for (let i = 0; i < item.quantidade; i += 1) {
      datasExpandidas.push(item.data);
    }
  }
  return datasExpandidas;
}
