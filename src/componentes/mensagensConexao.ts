import type { MotivoFalhaConexaoTarefa } from '../dominio/mapa';

export function mensagemFalhaConexaoTarefa(
  motivo: MotivoFalhaConexaoTarefa,
): string {
  if (motivo === 'TAREFA_CONCLUIDA') {
    return 'Reabra a tarefa antes de alterar ou desligar o vínculo com o objetivo.';
  }

  return 'Não foi possível localizar esta tarefa.';
}

export function mensagemFalhaConexaoTarefasLote(
  motivo: MotivoFalhaConexaoTarefa,
): string {
  if (motivo === 'TAREFA_CONCLUIDA') {
    return 'Há tarefas concluídas na seleção. Reabra-as antes de alterar ou desligar o vínculo em lote.';
  }

  return 'Não foi possível localizar uma das tarefas selecionadas.';
}
