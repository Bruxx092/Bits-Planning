import type { Edge, Node } from '@xyflow/react';
import {
  chaveNoObjetivo,
  chaveNoTarefa,
  organizarPorDia,
} from '../dominio/mapa';
import {
  alocarTarefasDoDia,
  type NivelUrgencia,
  type ResultadoAlocacaoDia,
} from '../dominio/prioridade';
import { progressoDoObjetivo, type Progresso } from '../dominio/progresso';
import { tarefaEstaAtrasada } from '../dominio/tarefas';
import type {
  DataLocal,
  EstadoApp,
  Objetivo,
  PosicaoMapa,
  Tarefa,
} from '../dominio/tipos';

export interface DadosNoObjetivo extends Record<string, unknown> {
  readonly objetivo: Objetivo;
  readonly progresso: Progresso;
  readonly urgencia: NivelUrgencia | null;
  readonly temPendentes: boolean;
  readonly selecionado: boolean;
  readonly modoSelecaoMultipla: boolean;
  readonly aoSelecionar: (
    objetivoId: string,
    alternarMultiplo: boolean,
  ) => void;
  readonly aoDistribuir: (objetivoId: string) => void;
}

export interface DadosNoTarefa extends Record<string, unknown> {
  readonly tarefa: Tarefa;
  readonly atrasada: boolean;
  readonly selecionada: boolean;
  readonly modoSelecaoMultipla: boolean;
  readonly aoSelecionar: (
    tarefaId: string,
    alternarMultiplo: boolean,
  ) => void;
}

export type NoObjetivoFlow = Node<DadosNoObjetivo, 'objetivo'>;
export type NoTarefaFlow = Node<DadosNoTarefa, 'tarefa'>;
export type NoMapa = NoObjetivoFlow | NoTarefaFlow;

export interface ConexaoTarefaObjetivo {
  readonly objetivoId: string;
  readonly tarefaId: string;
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

export function extrairTarefaIdDaAresta(
  aresta: Pick<Edge, 'source' | 'target'>,
): string | null {
  const conexao = interpretarConexaoTarefaObjetivo(
    aresta.source,
    aresta.target,
  );
  return conexao?.tarefaId ?? null;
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
  readonly aoSelecionarObjetivo: (
    objetivoId: string,
    alternarMultiplo: boolean,
  ) => void;
  readonly aoSelecionarTarefa: (
    tarefaId: string,
    alternarMultiplo: boolean,
  ) => void;
  readonly aoDistribuirObjetivo: (objetivoId: string) => void;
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
  aoSelecionarObjetivo,
  aoSelecionarTarefa,
  aoDistribuirObjetivo,
}: EntradaElementosMapa): ElementosMapa {
  const posicoesFallback = organizarPorDia({
    objetivos: estado.objetivos,
    tarefas: estado.tarefas,
  });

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

  const nodes: NoMapa[] = [];
  const edges: Edge[] = [];

  for (const objetivo of estado.objetivos) {
    const chave = chaveNoObjetivo(objetivo.id);
    const tarefasDoObjetivo = estado.tarefas.filter(
      (tarefa) => tarefa.objetivoId === objetivo.id,
    );
    const progresso = progressoDoObjetivo(tarefasDoObjetivo);
    const position =
      posicoesArrasto[chave] ??
      estado.mapa.posicoes[chave] ??
      posicoesFallback[chave] ?? { x: 0, y: 0 };
    const selecionado = nosSelecionados.has(chave);

    nodes.push({
      id: chave,
      type: 'objetivo',
      position,
      selected: selecionado,
      initialWidth: 260,
      initialHeight: 192,
      data: {
        objetivo,
        progresso,
        urgencia: urgenciaPorObjetivo.get(objetivo.id) ?? null,
        temPendentes: progresso.total > progresso.feitos,
        selecionado,
        modoSelecaoMultipla,
        aoSelecionar: aoSelecionarObjetivo,
        aoDistribuir: aoDistribuirObjetivo,
      },
    });
  }

  for (const tarefa of estado.tarefas) {
    const chave = chaveNoTarefa(tarefa.id);
    const position =
      posicoesArrasto[chave] ??
      estado.mapa.posicoes[chave] ??
      posicoesFallback[chave] ?? { x: 320, y: 0 };

    const selecionada = nosSelecionados.has(chave);

    nodes.push({
      id: chave,
      type: 'tarefa',
      position,
      selected: selecionada,
      initialWidth: 196,
      initialHeight: 72,
      data: {
        tarefa,
        atrasada: tarefaEstaAtrasada(tarefa, hoje),
        selecionada,
        modoSelecaoMultipla,
        aoSelecionar: aoSelecionarTarefa,
      },
    });

    if (tarefa.objetivoId !== null) {
      const origem = chaveNoObjetivo(tarefa.objetivoId);
      const idAresta = `aresta:${origem}->${chave}`;
      const selecionadaAresta = idAresta === arestaSelecionadaId;
      edges.push({
        id: idAresta,
        source: origem,
        target: chave,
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
