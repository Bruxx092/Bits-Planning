import type {
  ContribuicaoAncestral,
  ResultadoRitmoNecessario,
} from '../dominio/hierarquia';

export function formatarNumeroUmaCasa(valor: number): string {
  const arredondado = Math.round(valor * 10) / 10;
  return Number.isInteger(arredondado)
    ? String(arredondado)
    : arredondado.toFixed(1).replace('.', ',');
}

export function formatarPercentualUmaCasa(valor: number): string {
  return `${formatarNumeroUmaCasa(valor)}%`;
}

export function formatarTarefasRestantes(quantidade: number): string {
  if (quantidade === 1) {
    return '1 tarefa restante';
  }
  return `${quantidade} tarefas restantes`;
}

export function formatarRitmoNecessario(
  resultado: ResultadoRitmoNecessario,
): string {
  if (resultado.tarefasRestantes <= 0) {
    return 'Sem pendências';
  }
  if (resultado.prazoVencido) {
    return 'Prazo vencido';
  }
  if (resultado.ritmo === null) {
    return 'Sem dias ativos';
  }

  const numero = formatarNumeroUmaCasa(resultado.ritmo);
  const substantivo = resultado.ritmo === 1 ? 'tarefa' : 'tarefas';
  return `${numero} ${substantivo}/dia`;
}

export function formatarFraseContribuicao(
  contribuicoes: readonly ContribuicaoAncestral[],
): string | null {
  const objetivoDireto = contribuicoes[0];
  if (!objetivoDireto) {
    return null;
  }

  const metaPrincipal =
    contribuicoes.length > 1 ? contribuicoes[contribuicoes.length - 1] : null;

  if (metaPrincipal) {
    return `Esta tarefa vale ${formatarPercentualUmaCasa(objetivoDireto.percentual)} do objetivo e ${formatarPercentualUmaCasa(metaPrincipal.percentual)} da meta`;
  }

  return `Esta tarefa vale ${formatarPercentualUmaCasa(objetivoDireto.percentual)} do objetivo`;
}
