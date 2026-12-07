import { formatarDataExibicao } from '../dominio/datas';
import type { ViolacaoLimiteDiario } from '../dominio/limiteDiario';

function formatarLimiteDiarioTexto(limite: number): string {
  return limite === 1 ? '1 tarefa/dia' : `${limite} tarefas/dia`;
}

function formatarQuantidadeTarefas(quantidade: number): string {
  return quantidade === 1 ? '1 tarefa' : `${quantidade} tarefas`;
}

export function mensagemLimiteAoAgendarTarefa(
  violacao: ViolacaoLimiteDiario,
): string {
  const data = formatarDataExibicao(violacao.data);
  const verbo = violacao.existentes === 1 ? 'já existe' : 'já existem';
  const existentesTexto =
    violacao.existentes === 1
      ? '1 tarefa pendente'
      : `${violacao.existentes} tarefas pendentes`;
  const limiteTexto =
    violacao.limite === 1 ? '1 por dia' : `${violacao.limite} por dia`;

  return `Limite diário atingido em ${data}: ${verbo} ${existentesTexto} (limite: ${limiteTexto}). Escolha outra data ou ajuste sua capacidade em Ajustes.`;
}

export function mensagemLimiteAoPlanejarObjetivo(
  violacoes: readonly ViolacaoLimiteDiario[],
  contexto: 'criar' | 'distribuir' | 'replanejar',
  tituloObjetivo?: string,
): string {
  const primeira = violacoes[0];
  if (!primeira) {
    return 'O plano ultrapassa o limite diário de tarefas. Ajuste o prazo, os dias ativos ou sua capacidade em Ajustes.';
  }

  const data = formatarDataExibicao(primeira.data);
  const outras = violacoes.length - 1;
  const sufixoOutros =
    outras === 1 ? ' (e mais 1 dia)' : outras > 1 ? ` (e mais ${outras} dias)` : '';
  const totalTexto = formatarQuantidadeTarefas(primeira.totalResultante);
  const limiteTexto = formatarLimiteDiarioTexto(primeira.limite);
  const alvo = tituloObjetivo ?? 'este objetivo';

  if (contexto === 'criar') {
    return `Este plano ultrapassa seu limite diário (${limiteTexto}): ${data} ficaria com ${totalTexto}${sufixoOutros}. Estenda o prazo, marque mais dias ativos, reduza as tarefas ou ajuste a capacidade em Ajustes.`;
  }

  if (contexto === 'distribuir') {
    return `Não foi possível distribuir ${alvo}: ${data} ficaria com ${totalTexto} (limite: ${limiteTexto})${sufixoOutros}. Estenda o prazo, marque mais dias ativos ou ajuste a capacidade em Ajustes.`;
  }

  return `Não foi possível replanejar ${alvo}: ${data} ficaria com ${totalTexto} (limite: ${limiteTexto})${sufixoOutros}. Atualize o prazo, os dias ativos ou ajuste a capacidade em Ajustes.`;
}
