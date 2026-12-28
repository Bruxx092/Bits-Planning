import {
  TAMANHO_MAXIMO_ROTULO_LINK_MAPA,
} from '../dominio/linksMapas';
import type { MotivoFalhaConexaoTarefa } from '../dominio/mapa';
import {
  TAMANHO_MAXIMO_DESCRICAO_MAPA,
  TAMANHO_MAXIMO_TITULO_MAPA,
} from '../dominio/mapas';
import type {
  MotivoErroLinkMapa,
  MotivoFalhaHierarquiaObjetivo,
} from '../estado/contexto';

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

export function mensagemFalhaLinkMapa(
  motivo:
    | MotivoErroLinkMapa
    | 'LINK_NAO_ENCONTRADO'
    | 'VAZIO'
    | 'MUITO_LONGA',
): string {
  switch (motivo) {
    case 'AUTO_LINK':
      return 'Um mapa não pode apontar para si mesmo.';
    case 'CICLO_MAPAS':
      return 'Este link criaria um ciclo entre mapas. Remova o vínculo inverso primeiro ou escolha outro mapa.';
    case 'DUPLICADO':
      return 'Este mapa já está linkado no canvas atual.';
    case 'OBJETIVO_NAO_ENCONTRADO':
      return 'Não foi possível localizar o objetivo selecionado.';
    case 'MAPA_DESTINO_NAO_ENCONTRADO':
      return 'O mapa de destino não foi encontrado.';
    case 'MAPA_ORIGEM_NAO_ENCONTRADO':
      return 'O mapa atual não foi encontrado.';
    case 'LINK_NAO_ENCONTRADO':
      return 'Este link de mapa não existe mais.';
    case 'VAZIO':
      return 'Informe um nome para o novo mapa.';
    case 'MUITO_LONGA':
      return `Use no máximo ${TAMANHO_MAXIMO_DESCRICAO_MAPA} caracteres na descrição.`;
    case 'MUITO_LONGO':
      return `Use no máximo ${Math.min(TAMANHO_MAXIMO_ROTULO_LINK_MAPA, TAMANHO_MAXIMO_TITULO_MAPA)} caracteres neste campo.`;
  }
}
