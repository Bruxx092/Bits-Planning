import type { MotivoFalhaReplanejamento } from '../dominio/tarefas';

export function mensagemFalhaReplanejamento(
  tituloObjetivo: string,
  motivo: MotivoFalhaReplanejamento,
): string {
  if (motivo === 'PRAZO_INVALIDO') {
    return `O prazo de ${tituloObjetivo} já passou — atualize o prazo para replanejar.`;
  }

  return `Não há dias ativos disponíveis até o prazo de ${tituloObjetivo} — atualize o prazo ou os dias ativos para replanejar.`;
}
