import type { ViolacaoLimiteDiario } from '../dominio/limiteDiario';
import type { MotivoFalhaReplanejamento } from '../dominio/tarefas';
import { mensagemLimiteAoPlanejarObjetivo } from './mensagensLimiteDiario';

export function mensagemFalhaReplanejamento(
  tituloObjetivo: string,
  motivo: MotivoFalhaReplanejamento,
  violacoesLimite?: readonly ViolacaoLimiteDiario[],
  contexto: 'distribuir' | 'replanejar' = 'replanejar',
): string {
  if (motivo === 'PRAZO_INVALIDO') {
    return `O prazo de ${tituloObjetivo} já passou — atualize o prazo para replanejar.`;
  }

  if (motivo === 'LIMITE_DIARIO_EXCEDIDO') {
    return mensagemLimiteAoPlanejarObjetivo(
      violacoesLimite ?? [],
      contexto,
      tituloObjetivo,
    );
  }

  return `Não há dias ativos disponíveis até o prazo de ${tituloObjetivo} — atualize o prazo ou os dias ativos para replanejar.`;
}
