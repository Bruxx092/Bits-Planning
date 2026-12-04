import type { Edge, Node } from '@xyflow/react';
import {
  progressoAgregado,
  ritmoNecessario,
  type ResultadoRitmoNecessario,
} from '../dominio/hierarquia';
import {
  ALTURA_OBJETIVO_MAPA,
  ALTURA_TAREFA_MAPA,
  calcularVisibilidadeMapa,
  chaveNoObjetivo,
  chaveNoTarefa,
  encontrarUltimaTarefaPorObjetivo,
  LARGURA_OBJETIVO_MAPA,
  LARGURA_TAREFA_MAPA,
  organizarPorDia,
} from '../dominio/mapa';
import {
  alocarTarefasDoDia,
  type NivelUrgencia,
  type ResultadoAlocacaoDia,
} from '../dominio/prioridade';
import type { Progresso } from '../dominio/progresso';
import { tarefaEstaAtrasada } from '../dominio/tarefas';
import type {
  DataLocal,
  EstadoApp,
  Objetivo,
  PosicaoMapa,
  PreferenciaAnimacoes,
  Tarefa,
} from '../dominio/tipos';

export const HANDLE_META_ENTRADA = 'entrada-meta';
export const HANDLE_META_ENTRADA_DIREITA = 'entrada-meta-direita';
export const HANDLE_META_ENTRADA_TOPO = 'entrada-meta-topo';
export const HANDLE_META_ENTRADA_BAIXO = 'entrada-meta-baixo';
export const HANDLE_OBJETIVO_SAIDA = 'saida-filhos';
export const HANDLE_OBJETIVO_SAIDA_ABAIXO = 'saida-abaixo';
export const HANDLE_OBJETIVO_SAIDA_ACIMA = 'saida-acima';
export const HANDLE_OBJETIVO_SAIDA_ESQUERDA = 'saida-esquerda';

export const HANDLE_TAREFA_ENTRADA_ESQUERDA = 'entrada-esquerda';
export const HANDLE_TAREFA_ENTRADA_DIREITA = 'entrada-direita';
export const HANDLE_TAREFA_ENTRADA_TOPO = 'entrada-topo';
export const HANDLE_TAREFA_ENTRADA_BAIXO = 'entrada-baixo';

function escolherHandlesArestaHierarquia(
  posPai: PosicaoMapa,
  posFilho: PosicaoMapa,
): { readonly sourceHandle: string; readonly targetHandle: string } {
  if (posFilho.y >= posPai.y + ALTURA_OBJETIVO_MAPA - 20) {
    return {
      sourceHandle: HANDLE_OBJETIVO_SAIDA_ABAIXO,
      targetHandle: HANDLE_META_ENTRADA_TOPO,
    };
  }

  if (posFilho.y + ALTURA_OBJETIVO_MAPA <= posPai.y + 20) {
    return {
      sourceHandle: HANDLE_OBJETIVO_SAIDA_ACIMA,
      targetHandle: HANDLE_META_ENTRADA_BAIXO,
    };
  }

  if (posFilho.x + LARGURA_OBJETIVO_MAPA <= posPai.x + 20) {
    return {
      sourceHandle: HANDLE_OBJETIVO_SAIDA_ESQUERDA,
      targetHandle: HANDLE_META_ENTRADA_DIREITA,
    };
  }

  return {
    sourceHandle: HANDLE_OBJETIVO_SAIDA,
    targetHandle: HANDLE_META_ENTRADA,
  };
}

function escolherHandlesArestaTarefa(
  posObjetivo: PosicaoMapa,
  posTarefa: PosicaoMapa,
): { readonly sourceHandle: string; readonly targetHandle: string } {
  if (posTarefa.y >= posObjetivo.y + ALTURA_OBJETIVO_MAPA - 20) {
    return {
      sourceHandle: HANDLE_OBJETIVO_SAIDA_ABAIXO,
      targetHandle: HANDLE_TAREFA_ENTRADA_TOPO,
    };
  }

  if (posTarefa.y + ALTURA_TAREFA_MAPA <= posObjetivo.y + 20) {
    return {
      sourceHandle: HANDLE_OBJETIVO_SAIDA_ACIMA,
      targetHandle: HANDLE_TAREFA_ENTRADA_BAIXO,
    };
  }

  if (posTarefa.x + LARGURA_TAREFA_MAPA <= posObjetivo.x + 20) {
    return {
      sourceHandle: HANDLE_OBJETIVO_SAIDA_ESQUERDA,
      targetHandle: HANDLE_TAREFA_ENTRADA_DIREITA,
    };
  }

  return {
    sourceHandle: HANDLE_OBJETIVO_SAIDA,
    targetHandle: HANDLE_TAREFA_ENTRADA_ESQUERDA,
  };
}

export interface DadosNoObjetivo extends Record<string, unknown> {
  readonly objetivo: Objetivo;
  readonly progresso: Progresso;
  readonly tarefasRestantes: number;
  readonly ritmo: ResultadoRitmoNecessario;
  readonly quantidadeFilhos: number;
  readonly urgencia: NivelUrgencia | null;
  readonly temPendentes: boolean;
  readonly temTarefasDiretas: boolean;
  readonly recolhido: boolean;
  readonly quantidadeObjetivosDescendentes: number;
  readonly quantidadeTarefasSubarvore: number;
  readonly selecionado: boolean;
  readonly modoSelecaoMultipla: boolean;
  readonly marcoRecente: boolean;
  readonly modoAnimacao: PreferenciaAnimacoes;
  readonly aoSelecionar: (
    objetivoId: string,
    alternarMultiplo: boolean,
  ) => void;
  readonly aoDistribuir: (objetivoId: string) => void;
  readonly aoAdicionarTarefa?: (objetivoId: string) => void;
  readonly aoAlternarRecolhimento?: (objetivoId: string) => void;
}

export interface DadosNoTarefa extends Record<string, unknown> {
  readonly tarefa: Tarefa;
  readonly atrasada: boolean;
  readonly selecionada: boolean;
  readonly modoSelecaoMultipla: boolean;
  readonly ehUltimaDoObjetivo: boolean;
  readonly tituloObjetivo: string | null;
  readonly aoSelecionar: (
    tarefaId: string,
    alternarMultiplo: boolean,
  ) => void;
  readonly aoAdicionarTarefaNoObjetivo?: (objetivoId: string) => void;
}

export type NoObjetivoFlow = Node<DadosNoObjetivo, 'objetivo'>;
export type NoTarefaFlow = Node<DadosNoTarefa, 'tarefa'>;
export type NoMapa = NoObjetivoFlow | NoTarefaFlow;

export interface ConexaoTarefaObjetivo {
  readonly objetivoId: string;
  readonly tarefaId: string;
}

export interface ConexaoHierarquiaObjetivo {
  readonly filhoId: string;
  readonly paiId: string;
}

const PREFIXO_OBJETIVO = 'obj:';
const PREFIXO_TAREFA = 'tar:';

function extrairIdComPrefixo(
  chave: string | null | undefined,
  prefixo: string,
): string | null {
  if (!chave || !chave.startsWith(prefixo)) {
    return null;
  }
  const id = chave.slice(prefixo.length);
  return id.length > 0 ? id : null;
}

export function interpretarConexaoTarefaObjetivo(
  origem: string | null | undefined,
  destino: string | null | undefined,
): ConexaoTarefaObjetivo | null {
  const objetivoDaOrigem = extrairIdComPrefixo(origem, PREFIXO_OBJETIVO);
  const tarefaDoDestino = extrairIdComPrefixo(destino, PREFIXO_TAREFA);
  if (objetivoDaOrigem && tarefaDoDestino) {
    return { objetivoId: objetivoDaOrigem, tarefaId: tarefaDoDestino };
  }

  const tarefaDaOrigem = extrairIdComPrefixo(origem, PREFIXO_TAREFA);
  const objetivoDoDestino = extrairIdComPrefixo(destino, PREFIXO_OBJETIVO);
  if (tarefaDaOrigem && objetivoDoDestino) {
    return { objetivoId: objetivoDoDestino, tarefaId: tarefaDaOrigem };
  }

  return null;
}

export function interpretarConexaoHierarquia(
  origem: string | null | undefined,
  destino: string | null | undefined,
  handleOrigem?: string | null,
  handleDestino?: string | null,
): ConexaoHierarquiaObjetivo | null {
  const origemId = extrairIdComPrefixo(origem, PREFIXO_OBJETIVO);
  const destinoId = extrairIdComPrefixo(destino, PREFIXO_OBJETIVO);
  if (!origemId || !destinoId) {
    return null;
  }

  if (
    handleOrigem === HANDLE_OBJETIVO_SAIDA &&
    handleDestino === HANDLE_META_ENTRADA
  ) {
    return { filhoId: destinoId, paiId: origemId };
  }

  if (
    handleOrigem === HANDLE_META_ENTRADA &&
    handleDestino === HANDLE_OBJETIVO_SAIDA
  ) {
    return { filhoId: origemId, paiId: destinoId };
  }

  return { filhoId: origemId, paiId: destinoId };
}

export function extrairTarefaIdDaAresta(
  aresta: Pick<Edge, 'source' | 'target'>,
): string | null {
  const conexao = interpretarConexaoTarefaObjetivo(
    aresta.source,
    aresta.target,
  );
  return conexao?.tarefaId ?? null;
}

export function extrairFilhoIdDaArestaHierarquia(
  aresta: Pick<Edge, 'source' | 'target'>,
): string | null {
  const paiId = extrairIdComPrefixo(aresta.source, PREFIXO_OBJETIVO);
  const filhoId = extrairIdComPrefixo(aresta.target, PREFIXO_OBJETIVO);
  if (!paiId || !filhoId) {
    return null;
  }
  return filhoId;
}

export interface SelecaoClassificadaMapa {
  readonly objetivoIds: readonly string[];
  readonly tarefaIds: readonly string[];
}

export function classificarNosSelecionados(
  nosSelecionados: ReadonlySet<string>,
): SelecaoClassificadaMapa {
  const objetivoIds: string[] = [];
  const tarefaIds: string[] = [];

  for (const chave of nosSelecionados) {
    const objetivoId = extrairIdComPrefixo(chave, PREFIXO_OBJETIVO);
    if (objetivoId) {
      objetivoIds.push(objetivoId);
      continue;
    }

    const tarefaId = extrairIdComPrefixo(chave, PREFIXO_TAREFA);
    if (tarefaId) {
      tarefaIds.push(tarefaId);
    }
  }

  return { objetivoIds, tarefaIds };
}

export interface EntradaElementosMapa {
  readonly estado: EstadoApp;
  readonly hoje: DataLocal;
  readonly alocacao?: ResultadoAlocacaoDia;
  readonly posicoesArrasto: Readonly<Record<string, PosicaoMapa>>;
  readonly nosSelecionados: ReadonlySet<string>;
  readonly modoSelecaoMultipla?: boolean;
  readonly arestaSelecionadaId?: string | null;
  readonly marcosRecentesIds?: ReadonlySet<string>;
  readonly modoAnimacao?: PreferenciaAnimacoes;
  readonly aoSelecionarObjetivo: (
    objetivoId: string,
    alternarMultiplo: boolean,
  ) => void;
  readonly aoSelecionarTarefa: (
    tarefaId: string,
    alternarMultiplo: boolean,
  ) => void;
  readonly aoDistribuirObjetivo: (objetivoId: string) => void;
  readonly aoAdicionarTarefaNoObjetivo?: (objetivoId: string) => void;
  readonly aoAlternarRecolhimentoObjetivo?: (objetivoId: string) => void;
}

export interface ElementosMapa {
  readonly nodes: NoMapa[];
  readonly edges: Edge[];
}

export function construirElementosMapa({
  estado,
  hoje,
  alocacao: alocacaoInformada,
  posicoesArrasto,
  nosSelecionados,
  modoSelecaoMultipla = false,
  arestaSelecionadaId = null,
  marcosRecentesIds,
  modoAnimacao = 'normal',
  aoSelecionarObjetivo,
  aoSelecionarTarefa,
  aoDistribuirObjetivo,
  aoAdicionarTarefaNoObjetivo,
  aoAlternarRecolhimentoObjetivo,
}: EntradaElementosMapa): ElementosMapa {
  const posicoesFallback = organizarPorDia({
    objetivos: estado.objetivos,
    tarefas: estado.tarefas,
    direcoes: estado.mapa.direcoes,
  });
  const posicoesEfetivas: Record<string, PosicaoMapa> = {
    ...estado.mapa.posicoes,
    ...posicoesArrasto,
  };
  const ultimaTarefaPorObjetivo = encontrarUltimaTarefaPorObjetivo(
    estado.objetivos,
    estado.tarefas,
    posicoesEfetivas,
  );
  const tituloObjetivoPorId = new Map<string, string>(
    estado.objetivos.map((objetivo) => [objetivo.id, objetivo.titulo]),
  );

  const alocacao =
    alocacaoInformada ??
    alocarTarefasDoDia({
      objetivos: estado.objetivos,
      tarefas: estado.tarefas,
      hoje,
      capacidadeDiaria: estado.configuracoes.limiteDiarioTarefas,
    });
  const urgenciaPorObjetivo = new Map<string, NivelUrgencia>(
    alocacao.itens.map((item) => [item.objetivoId, item.urgencia]),
  );

  const idsObjetivos = new Set(estado.objetivos.map((objetivo) => objetivo.id));
  const quantidadeFilhosPorPai = new Map<string, number>();
  for (const objetivo of estado.objetivos) {
    if (objetivo.paiId !== null && idsObjetivos.has(objetivo.paiId)) {
      quantidadeFilhosPorPai.set(
        objetivo.paiId,
        (quantidadeFilhosPorPai.get(objetivo.paiId) ?? 0) + 1,
      );
    }
  }

  const recolhidosSet = new Set(estado.mapa.recolhidos ?? []);
  const {
    objetivosOcultos,
    tarefasOcultas,
    contagemSubarvorePorObjetivo,
  } = calcularVisibilidadeMapa({
    objetivos: estado.objetivos,
    tarefas: estado.tarefas,
    recolhidos: estado.mapa.recolhidos,
  });

  const nodes: NoMapa[] = [];
  const edges: Edge[] = [];

  for (const objetivo of estado.objetivos) {
    if (objetivosOcultos.has(objetivo.id)) {
      continue;
    }

    const chave = chaveNoObjetivo(objetivo.id);
    const temPendentesDiretas = estado.tarefas.some(
      (tarefa) =>
        tarefa.objetivoId === objetivo.id && tarefa.status === 'pendente',
    );
    const progresso = progressoAgregado(
      objetivo.id,
      estado.objetivos,
      estado.tarefas,
    );
    const tarefasRestantes = Math.max(0, progresso.total - progresso.feitos);
    const ritmo = ritmoNecessario({
      tarefasRestantes,
      prazo: objetivo.prazo,
      diasAtivos: objetivo.diasAtivos,
      hoje,
    });
    const position =
      posicoesArrasto[chave] ??
      estado.mapa.posicoes[chave] ??
      posicoesFallback[chave] ?? { x: 0, y: 0 };
    const selecionado = nosSelecionados.has(chave);
    const resumoSubarvore = contagemSubarvorePorObjetivo.get(objetivo.id) ?? {
      objetivosDescendentes: 0,
      tarefasSubarvore: 0,
    };

    nodes.push({
      id: chave,
      type: 'objetivo',
      position,
      selected: selecionado,
      initialWidth: LARGURA_OBJETIVO_MAPA,
      initialHeight: ALTURA_OBJETIVO_MAPA,
      data: {
        objetivo,
        progresso,
        tarefasRestantes,
        ritmo,
        quantidadeFilhos: quantidadeFilhosPorPai.get(objetivo.id) ?? 0,
        urgencia: urgenciaPorObjetivo.get(objetivo.id) ?? null,
        temPendentes: temPendentesDiretas,
        temTarefasDiretas: ultimaTarefaPorObjetivo.has(objetivo.id),
        recolhido: recolhidosSet.has(objetivo.id),
        quantidadeObjetivosDescendentes: resumoSubarvore.objetivosDescendentes,
        quantidadeTarefasSubarvore: resumoSubarvore.tarefasSubarvore,
        selecionado,
        modoSelecaoMultipla,
        marcoRecente: marcosRecentesIds?.has(objetivo.id) ?? false,
        modoAnimacao,
        aoSelecionar: aoSelecionarObjetivo,
        aoDistribuir: aoDistribuirObjetivo,
        aoAdicionarTarefa: aoAdicionarTarefaNoObjetivo,
        aoAlternarRecolhimento: aoAlternarRecolhimentoObjetivo,
      },
    });

    if (
      objetivo.paiId !== null &&
      idsObjetivos.has(objetivo.paiId) &&
      !objetivosOcultos.has(objetivo.paiId)
    ) {
      const origem = chaveNoObjetivo(objetivo.paiId);
      const posOrigem =
        posicoesArrasto[origem] ??
        estado.mapa.posicoes[origem] ??
        posicoesFallback[origem] ?? { x: 0, y: 0 };
      const { sourceHandle, targetHandle } = escolherHandlesArestaHierarquia(
        posOrigem,
        position,
      );
      const idAresta = `aresta:${origem}->${chave}`;
      const selecionadaAresta = idAresta === arestaSelecionadaId;
      edges.push({
        id: idAresta,
        source: origem,
        sourceHandle,
        target: chave,
        targetHandle,
        selected: selecionadaAresta,
        interactionWidth: 20,
        style: {
          stroke: selecionadaAresta ? 'var(--focus)' : 'var(--border)',
          strokeWidth: selecionadaAresta ? 2 : 1.5,
        },
      });
    }
  }

  for (const tarefa of estado.tarefas) {
    if (tarefasOcultas.has(tarefa.id)) {
      continue;
    }

    const chave = chaveNoTarefa(tarefa.id);
    const position =
      posicoesArrasto[chave] ??
      estado.mapa.posicoes[chave] ??
      posicoesFallback[chave] ?? { x: 320, y: 0 };

    const selecionada = nosSelecionados.has(chave);
    const ehUltimaDoObjetivo =
      tarefa.objetivoId !== null &&
      ultimaTarefaPorObjetivo.get(tarefa.objetivoId) === tarefa.id;
    const tituloObjetivo =
      tarefa.objetivoId !== null
        ? (tituloObjetivoPorId.get(tarefa.objetivoId) ?? null)
        : null;

    nodes.push({
      id: chave,
      type: 'tarefa',
      position,
      selected: selecionada,
      initialWidth: LARGURA_TAREFA_MAPA,
      initialHeight: ALTURA_TAREFA_MAPA,
      data: {
        tarefa,
        atrasada: tarefaEstaAtrasada(tarefa, hoje),
        selecionada,
        modoSelecaoMultipla,
        ehUltimaDoObjetivo,
        tituloObjetivo,
        aoSelecionar: aoSelecionarTarefa,
        aoAdicionarTarefaNoObjetivo,
      },
    });

    if (tarefa.objetivoId !== null) {
      const origem = chaveNoObjetivo(tarefa.objetivoId);
      const posOrigem =
        posicoesArrasto[origem] ??
        estado.mapa.posicoes[origem] ??
        posicoesFallback[origem] ?? { x: 0, y: 0 };
      const { sourceHandle, targetHandle } = escolherHandlesArestaTarefa(
        posOrigem,
        position,
      );
      const idAresta = `aresta:${origem}->${chave}`;
      const selecionadaAresta = idAresta === arestaSelecionadaId;
      edges.push({
        id: idAresta,
        source: origem,
        sourceHandle,
        target: chave,
        targetHandle,
        selected: selecionadaAresta,
        interactionWidth: 20,
        style: {
          stroke: selecionadaAresta ? 'var(--focus)' : 'var(--border)',
          strokeWidth: selecionadaAresta ? 2 : 1.5,
        },
      });
    }
  }

  return { nodes, edges };
}
