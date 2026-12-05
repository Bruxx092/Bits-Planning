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
    return `Esta tarefa vale ${formatarPercentualUmaCasa(objetivoDireto.percentual)} de ${objetivoDireto.titulo} e ${formatarPercentualUmaCasa(metaPrincipal.percentual)} da meta ${metaPrincipal.titulo}`;
  }

  return `Esta tarefa vale ${formatarPercentualUmaCasa(objetivoDireto.percentual)} de ${objetivoDireto.titulo}`;
}

export function formatarItensSubarvore(
  objetivosDescendentes: number,
  tarefasSubarvore: number,
): string {
  const partes: string[] = [];

  if (objetivosDescendentes > 0) {
    partes.push(
      objetivosDescendentes === 1
        ? '1 objetivo'
        : `${objetivosDescendentes} objetivos`,
    );
  }

  if (tarefasSubarvore > 0) {
    partes.push(
      tarefasSubarvore === 1 ? '1 tarefa' : `${tarefasSubarvore} tarefas`,
    );
  }

  return partes.join(' e ');
}

export function formatarRotuloRecolher(
  objetivosDescendentes: number,
  tarefasSubarvore: number,
): string {
  if (objetivosDescendentes > 0 && tarefasSubarvore > 0) {
    return 'objetivos e tarefas';
  }
  if (objetivosDescendentes > 0) {
    return 'objetivos';
  }
  return 'tarefas';
}

export function formatarIndicadorOcultos(
  objetivosDescendentes: number,
  tarefasSubarvore: number,
): string {
  if (objetivosDescendentes === 0 && tarefasSubarvore > 0) {
    return tarefasSubarvore === 1
      ? '1 tarefa oculta'
      : `${tarefasSubarvore} tarefas ocultas`;
  }

  if (objetivosDescendentes > 0 && tarefasSubarvore === 0) {
    return objetivosDescendentes === 1
      ? '1 objetivo oculto'
      : `${objetivosDescendentes} objetivos ocultos`;
  }

  if (objetivosDescendentes > 0 && tarefasSubarvore > 0) {
    return `${formatarItensSubarvore(objetivosDescendentes, tarefasSubarvore)} ocultos`;
  }

  return '';
}
