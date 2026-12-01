import type { MotivoFalhaConexaoTarefa } from '../dominio/mapa';
import type { MotivoFalhaHierarquiaObjetivo } from '../estado/contexto';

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

export function mensagemFalhaHierarquiaObjetivo(
  motivo: MotivoFalhaHierarquiaObjetivo,
): string {
  if (motivo === 'CICLO_HIERARQUIA') {
    return 'Não é possível definir esta meta principal porque criaria um ciclo na hierarquia.';
  }

  return 'Não foi possível localizar este objetivo.';
}
