import type { CSSProperties } from 'react';
import { MarkerType, type Edge, type Node } from '@xyflow/react';
import { mapearCoresEfetivasObjetivos } from '../dominio/cores';
import {
  obterBloqueadoresObjetivo,
  obterBloqueadoresTarefa,
  type BloqueadorObjetivo,
  type BloqueadorTarefa,
} from '../dominio/dependencias';
import {
  progressoAgregado,
  ritmoNecessario,
  type ResultadoRitmoNecessario,
} from '../dominio/hierarquia';
import {
  ALTURA_LINK_MAPA,
  calcularResumoSeguroMapa,
  chaveNoLinkMapa,
  LARGURA_LINK_MAPA,
  PREFIXO_NO_LINK_MAPA,
  type ResumoSeguroMapa,
} from '../dominio/linksMapas';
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
import { obterConteudoMapaAtivo } from '../dominio/mapas';
import {
  urgenciaAgregadaObjetivo,
  type NivelUrgencia,
  type ResultadoAlocacaoDia,
} from '../dominio/prioridade';
import type { Progresso } from '../dominio/progresso';
import { calcularCorrespondenciaMapaPorTags } from '../dominio/tags';
import { tarefaEstaAtrasada } from '../dominio/tarefas';
import type {
  CorCategoria,
  DataLocal,
  EstadoApp,
  LinkMapa,
  MapaPlanejamento,
  Objetivo,
  PosicaoMapa,
  PreferenciaAnimacoes,
  Tag,
  Tarefa,
} from '../dominio/tipos';
import { corArestaHierarquia } from './estiloCorCategoria';
import {
  TIPO_ARESTA_MAPA,
  type ArestaMapaFlow,
} from './ArestaMapa';
import {
  rotearArestasMapa,
  type ArestaParaRoteamento,
  type CaixaNoMapa,
  type LadoHandleMapa,
} from './roteamentoArestasMapa';

export type { ArestaMapaFlow, DadosArestaMapa } from './ArestaMapa';

export interface DimensaoNoMapa {
  readonly largura: number;
  readonly altura: number;
}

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
export const HANDLE_TAREFA_SAIDA_DIREITA = 'saida-tarefa-direita';
export const HANDLE_TAREFA_SAIDA_ESQUERDA = 'saida-tarefa-esquerda';
export const HANDLE_TAREFA_SAIDA_TOPO = 'saida-tarefa-topo';
export const HANDLE_TAREFA_SAIDA_BAIXO = 'saida-tarefa-baixo';

export const HANDLE_LINK_ENTRADA_ESQUERDA = 'entrada-link-esquerda';
export const HANDLE_LINK_ENTRADA_DIREITA = 'entrada-link-direita';
export const HANDLE_LINK_ENTRADA_TOPO = 'entrada-link-topo';
export const HANDLE_LINK_ENTRADA_BAIXO = 'entrada-link-baixo';

function handleSaidaObjetivoPorLado(lado: LadoHandleMapa): string {
  switch (lado) {
    case 'baixo':
      return HANDLE_OBJETIVO_SAIDA_ABAIXO;
    case 'topo':
      return HANDLE_OBJETIVO_SAIDA_ACIMA;
    case 'esquerda':
      return HANDLE_OBJETIVO_SAIDA_ESQUERDA;
    case 'direita':
      return HANDLE_OBJETIVO_SAIDA;
  }
}

function handleEntradaObjetivoPorLado(lado: LadoHandleMapa): string {
  switch (lado) {
    case 'topo':
      return HANDLE_META_ENTRADA_TOPO;
    case 'baixo':
      return HANDLE_META_ENTRADA_BAIXO;
    case 'direita':
      return HANDLE_META_ENTRADA_DIREITA;
    case 'esquerda':
      return HANDLE_META_ENTRADA;
  }
}

function handleEntradaTarefaPorLado(lado: LadoHandleMapa): string {
  switch (lado) {
    case 'topo':
      return HANDLE_TAREFA_ENTRADA_TOPO;
    case 'baixo':
      return HANDLE_TAREFA_ENTRADA_BAIXO;
    case 'direita':
      return HANDLE_TAREFA_ENTRADA_DIREITA;
    case 'esquerda':
      return HANDLE_TAREFA_ENTRADA_ESQUERDA;
  }
}

function handleSaidaTarefaPorLado(lado: LadoHandleMapa): string {
  switch (lado) {
    case 'topo':
      return HANDLE_TAREFA_SAIDA_TOPO;
    case 'baixo':
      return HANDLE_TAREFA_SAIDA_BAIXO;
    case 'esquerda':
      return HANDLE_TAREFA_SAIDA_ESQUERDA;
    case 'direita':
      return HANDLE_TAREFA_SAIDA_DIREITA;
  }
}

function handleEntradaLinkMapaPorLado(lado: LadoHandleMapa): string {
  switch (lado) {
    case 'topo':
      return HANDLE_LINK_ENTRADA_TOPO;
    case 'baixo':
      return HANDLE_LINK_ENTRADA_BAIXO;
    case 'direita':
      return HANDLE_LINK_ENTRADA_DIREITA;
    case 'esquerda':
      return HANDLE_LINK_ENTRADA_ESQUERDA;
  }
}

interface ArestaBrutaMapa {
  readonly id: string;
  readonly tipo: 'hierarquia' | 'dependencia';
  readonly source: string;
  readonly target: string;
  readonly tipoOrigem: 'objetivo' | 'tarefa';
  readonly tipoDestino: 'objetivo' | 'tarefa' | 'linkMapa';
  readonly selected: boolean;
  readonly className?: string;
  readonly zIndex?: number;
  readonly markerEnd?: ArestaMapaFlow['markerEnd'];
  readonly style: CSSProperties;
}

export interface TransicaoRecolhimentoNo {
  readonly tipo: 'entrando' | 'saindo';
  readonly origemId: string;
  readonly atrasoMs: number;
}

export interface AnimacaoRecolhimentoNo {
  readonly tipo: 'entrando' | 'saindo';
  readonly deslocamentoX: number;
  readonly deslocamentoY: number;
  readonly atrasoMs: number;
}

const MAX_DESLOCAMENTO_ANIMACAO_X = 220;
const MAX_DESLOCAMENTO_ANIMACAO_Y = 160;
const FATOR_DESLOCAMENTO_ANIMACAO = 0.58;

function limitarIntervalo(valor: number, minimo: number, maximo: number): number {
  return Math.max(minimo, Math.min(maximo, valor));
}

export function ordenarChavesPorDistanciaDaOrigem(
  chaves: readonly string[],
  origemId: string,
  posicoes: Readonly<Record<string, PosicaoMapa>>,
  ordem: 'mais-perto-primeiro' | 'mais-longe-primeiro',
): string[] {
  const posOrigem = posicoes[chaveNoObjetivo(origemId)] ?? { x: 0, y: 0 };

  function distanciaQuadrada(chave: string): number {
    const pos = posicoes[chave];
    if (!pos) {
      return Number.POSITIVE_INFINITY;
    }
    const dx = pos.x - posOrigem.x;
    const dy = pos.y - posOrigem.y;
    return dx * dx + dy * dy;
  }

  return [...chaves].sort((a, b) => {
    const diff = distanciaQuadrada(a) - distanciaQuadrada(b);
    return ordem === 'mais-perto-primeiro' ? diff : -diff;
  });
}

function calcularAnimacaoRecolhimento(
  transicao: TransicaoRecolhimentoNo | undefined,
  posNo: PosicaoMapa,
  posOrigem: PosicaoMapa,
): AnimacaoRecolhimentoNo | undefined {
  if (!transicao) {
    return undefined;
  }

  return {
    tipo: transicao.tipo,
    deslocamentoX: limitarIntervalo(
      Math.round((posOrigem.x - posNo.x) * FATOR_DESLOCAMENTO_ANIMACAO),
      -MAX_DESLOCAMENTO_ANIMACAO_X,
      MAX_DESLOCAMENTO_ANIMACAO_X,
    ),
    deslocamentoY: limitarIntervalo(
      Math.round((posOrigem.y - posNo.y) * FATOR_DESLOCAMENTO_ANIMACAO),
      -MAX_DESLOCAMENTO_ANIMACAO_Y,
      MAX_DESLOCAMENTO_ANIMACAO_Y,
    ),
    atrasoMs: transicao.atrasoMs,
  };
}

export const ATRASO_ENTRADA_ARESTA_MS = 220;

function classeArestaParaTransicao(
  transicao: TransicaoRecolhimentoNo | undefined,
): string | undefined {
  if (!transicao) {
    return undefined;
  }
  return transicao.tipo === 'saindo'
    ? 'animacao-recolher-aresta-mapa'
    : 'animacao-expandir-aresta-mapa';
}

function atrasoArestaParaTransicao(
  transicao: TransicaoRecolhimentoNo | undefined,
): string | undefined {
  if (!transicao) {
    return undefined;
  }
  return transicao.tipo === 'saindo'
    ? '0ms'
    : `${transicao.atrasoMs + ATRASO_ENTRADA_ARESTA_MS}ms`;
}

export interface DadosNoObjetivo extends Record<string, unknown> {
  readonly objetivo: Objetivo;
  readonly corEfetiva: CorCategoria | null;
  readonly tagsProprias: readonly Tag[];
  readonly esmaecidoPorFiltro: boolean;
  readonly correspondeFiltro: boolean;
  readonly progresso: Progresso;
  readonly tarefasRestantes: number;
  readonly ritmo: ResultadoRitmoNecessario;
  readonly quantidadeFilhos: number;
  readonly urgencia: NivelUrgencia | null;
  readonly bloqueadores: readonly BloqueadorObjetivo[];
  readonly temPendentes: boolean;
  readonly temTarefasDiretas: boolean;
  readonly recolhido: boolean;
  readonly quantidadeObjetivosDescendentes: number;
  readonly quantidadeTarefasSubarvore: number;
  readonly transicaoRecolhimento?: AnimacaoRecolhimentoNo;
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
  readonly corEfetiva: CorCategoria | null;
  readonly tagsProprias: readonly Tag[];
  readonly esmaecidoPorFiltro: boolean;
  readonly correspondeFiltro: boolean;
  readonly atrasada: boolean;
  readonly bloqueadores: readonly BloqueadorTarefa[];
  readonly selecionada: boolean;
  readonly modoSelecaoMultipla: boolean;
  readonly ehUltimaDoObjetivo: boolean;
  readonly tituloObjetivo: string | null;
  readonly transicaoRecolhimento?: AnimacaoRecolhimentoNo;
  readonly aoSelecionar: (
    tarefaId: string,
    alternarMultiplo: boolean,
  ) => void;
  readonly aoAdicionarTarefaNoObjetivo?: (objetivoId: string) => void;
}

export interface DadosNoLinkMapa extends Record<string, unknown> {
  readonly link: LinkMapa;
  readonly mapaDestino: MapaPlanejamento;
  readonly resumo: ResumoSeguroMapa;
  readonly esmaecidoPorFiltro: boolean;
  readonly correspondeFiltro: boolean;
  readonly selecionado: boolean;
  readonly modoSelecaoMultipla: boolean;
  readonly modoAnimacao: PreferenciaAnimacoes;
  readonly transicaoRecolhimento?: AnimacaoRecolhimentoNo;
  readonly aoSelecionar: (
    linkId: string,
    alternarMultiplo: boolean,
  ) => void;
  readonly aoAbrirMapa: (mapaDestinoId: string) => void;
}

export type NoObjetivoFlow = Node<DadosNoObjetivo, 'objetivo'>;
export type NoTarefaFlow = Node<DadosNoTarefa, 'tarefa'>;
export type NoLinkMapaFlow = Node<DadosNoLinkMapa, 'linkMapa'>;
export type NoMapa = NoObjetivoFlow | NoTarefaFlow | NoLinkMapaFlow;

export interface ConexaoTarefaObjetivo {
  readonly objetivoId: string;
  readonly tarefaId: string;
}

export interface ConexaoLinkMapaObjetivo {
  readonly objetivoId: string;
  readonly linkId: string;
}

export interface ConexaoHierarquiaObjetivo {
  readonly filhoId: string;
  readonly paiId: string;
}

export interface ConexaoDependenciaMapa {
  readonly tipo: 'tarefa' | 'objetivo';
  readonly preRequisitoId: string;
  readonly dependenteId: string;
}

const PREFIXO_OBJETIVO = 'obj:';
const PREFIXO_TAREFA = 'tar:';
const PREFIXO_ARESTA_DEPENDENCIA = 'dep:';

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

export function interpretarConexaoLinkMapaObjetivo(
  origem: string | null | undefined,
  destino: string | null | undefined,
): ConexaoLinkMapaObjetivo | null {
  const objetivoDaOrigem = extrairIdComPrefixo(origem, PREFIXO_OBJETIVO);
  const linkDoDestino = extrairIdComPrefixo(destino, PREFIXO_NO_LINK_MAPA);
  if (objetivoDaOrigem && linkDoDestino) {
    return { objetivoId: objetivoDaOrigem, linkId: linkDoDestino };
  }

  const linkDaOrigem = extrairIdComPrefixo(origem, PREFIXO_NO_LINK_MAPA);
  const objetivoDoDestino = extrairIdComPrefixo(destino, PREFIXO_OBJETIVO);
  if (linkDaOrigem && objetivoDoDestino) {
    return { objetivoId: objetivoDoDestino, linkId: linkDaOrigem };
  }

  return null;
}

export function extrairLinkMapaIdDaAresta(
  aresta: Pick<Edge, 'source' | 'target'>,
): string | null {
  const conexao = interpretarConexaoLinkMapaObjetivo(
    aresta.source,
    aresta.target,
  );
  return conexao?.linkId ?? null;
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
    handleOrigem &&
    handleDestino &&
    handleOrigem === handleDestino
  ) {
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

export function extrairDependenciaDaAresta(
  aresta: Pick<Edge, 'id' | 'source' | 'target'>,
): ConexaoDependenciaMapa | null {
  if (!aresta.id.startsWith(PREFIXO_ARESTA_DEPENDENCIA)) {
    return null;
  }

  const tarefaOrigem = extrairIdComPrefixo(aresta.source, PREFIXO_TAREFA);
  const tarefaDestino = extrairIdComPrefixo(aresta.target, PREFIXO_TAREFA);
  if (tarefaOrigem && tarefaDestino) {
    return {
      tipo: 'tarefa',
      preRequisitoId: tarefaOrigem,
      dependenteId: tarefaDestino,
    };
  }

  const objOrigem = extrairIdComPrefixo(aresta.source, PREFIXO_OBJETIVO);
  const objDestino = extrairIdComPrefixo(aresta.target, PREFIXO_OBJETIVO);
  if (objOrigem && objDestino) {
    return {
      tipo: 'objetivo',
      preRequisitoId: objOrigem,
      dependenteId: objDestino,
    };
  }

  return null;
}

export function extrairFilhoIdDaArestaHierarquia(
  aresta: Pick<Edge, 'source' | 'target'> & { readonly id?: string },
): string | null {
  if (aresta.id?.startsWith(PREFIXO_ARESTA_DEPENDENCIA)) {
    return null;
  }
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
  readonly linkMapaIds: readonly string[];
}

export function classificarNosSelecionados(
  nosSelecionados: ReadonlySet<string>,
): SelecaoClassificadaMapa {
  const objetivoIds: string[] = [];
  const tarefaIds: string[] = [];
  const linkMapaIds: string[] = [];

  for (const chave of nosSelecionados) {
    const objetivoId = extrairIdComPrefixo(chave, PREFIXO_OBJETIVO);
    if (objetivoId) {
      objetivoIds.push(objetivoId);
      continue;
    }

    const tarefaId = extrairIdComPrefixo(chave, PREFIXO_TAREFA);
    if (tarefaId) {
      tarefaIds.push(tarefaId);
      continue;
    }

    const linkId = extrairIdComPrefixo(chave, PREFIXO_NO_LINK_MAPA);
    if (linkId) {
      linkMapaIds.push(linkId);
    }
  }

  return { objetivoIds, tarefaIds, linkMapaIds };
}

export interface EntradaElementosMapa {
  readonly estado: EstadoApp;
  readonly hoje: DataLocal;
  readonly alocacao?: ResultadoAlocacaoDia;
  readonly posicoesArrasto: Readonly<Record<string, PosicaoMapa>>;
  readonly dimensoesNos?: Readonly<Record<string, DimensaoNoMapa>>;
  readonly nosSelecionados: ReadonlySet<string>;
  readonly modoSelecaoMultipla?: boolean;
  readonly arestaSelecionadaId?: string | null;
  readonly marcosRecentesIds?: ReadonlySet<string>;
  readonly filtroTagIds?: readonly string[];
  readonly modoAnimacao?: PreferenciaAnimacoes;
  readonly transicoesRecolhimento?: ReadonlyMap<
    string,
    TransicaoRecolhimentoNo
  >;
  readonly aoSelecionarObjetivo: (
    objetivoId: string,
    alternarMultiplo: boolean,
  ) => void;
  readonly aoSelecionarTarefa: (
    tarefaId: string,
    alternarMultiplo: boolean,
  ) => void;
  readonly aoSelecionarLinkMapa?: (
    linkId: string,
    alternarMultiplo: boolean,
  ) => void;
  readonly aoAbrirMapaVinculado?: (mapaDestinoId: string) => void;
  readonly aoDistribuirObjetivo: (objetivoId: string) => void;
  readonly aoAdicionarTarefaNoObjetivo?: (objetivoId: string) => void;
  readonly aoAlternarRecolhimentoObjetivo?: (objetivoId: string) => void;
}

export interface ElementosMapa {
  readonly nodes: NoMapa[];
  readonly edges: ArestaMapaFlow[];
}

export function construirElementosMapa({
  estado,
  hoje,
  posicoesArrasto,
  dimensoesNos,
  nosSelecionados,
  modoSelecaoMultipla = false,
  arestaSelecionadaId = null,
  marcosRecentesIds,
  filtroTagIds = [],
  modoAnimacao = 'normal',
  transicoesRecolhimento,
  aoSelecionarObjetivo,
  aoSelecionarTarefa,
  aoSelecionarLinkMapa,
  aoAbrirMapaVinculado,
  aoDistribuirObjetivo,
  aoAdicionarTarefaNoObjetivo,
  aoAlternarRecolhimentoObjetivo,
}: EntradaElementosMapa): ElementosMapa {
  const { objetivos, tarefas, linksMapas, mapa } =
    obterConteudoMapaAtivo(estado);
  const posicoesFallback = organizarPorDia({
    objetivos,
    tarefas,
    linksMapas,
    direcoes: mapa.direcoes,
  });
  const posicoesEfetivas: Record<string, PosicaoMapa> = {
    ...mapa.posicoes,
    ...posicoesArrasto,
  };
  const ultimaTarefaPorObjetivo = encontrarUltimaTarefaPorObjetivo(
    objetivos,
    tarefas,
    posicoesEfetivas,
  );
  const tituloObjetivoPorId = new Map<string, string>(
    objetivos.map((objetivo) => [objetivo.id, objetivo.titulo]),
  );
  const coresEfetivasPorObjetivo = mapearCoresEfetivasObjetivos(objetivos);
  const tagsPorId = new Map<string, Tag>(
    estado.tags.map((tag) => [tag.id, tag]),
  );
  const correspondenciaFiltro = calcularCorrespondenciaMapaPorTags({
    objetivos,
    tarefas,
    filtroTagIds,
  });
  const nosEsmaecidos = new Set<string>();

  const capacidadeDiaria = estado.configuracoes.limiteDiarioTarefas;

  const idsObjetivos = new Set(objetivos.map((objetivo) => objetivo.id));
  const quantidadeFilhosPorPai = new Map<string, number>();
  for (const objetivo of objetivos) {
    if (objetivo.paiId !== null && idsObjetivos.has(objetivo.paiId)) {
      quantidadeFilhosPorPai.set(
        objetivo.paiId,
        (quantidadeFilhosPorPai.get(objetivo.paiId) ?? 0) + 1,
      );
    }
  }

  const recolhidosSet = new Set(mapa.recolhidos ?? []);
  const {
    objetivosOcultos,
    tarefasOcultas,
    linksMapasOcultos,
    contagemSubarvorePorObjetivo,
  } = calcularVisibilidadeMapa({
    objetivos,
    tarefas,
    linksMapas,
    recolhidos: mapa.recolhidos,
  });
  const mapasPorId = new Map(estado.mapas.map((item) => [item.id, item]));

  const nodes: NoMapa[] = [];
  const arestasBrutas: ArestaBrutaMapa[] = [];
  const caixasPorId = new Map<string, CaixaNoMapa>();
  const chavesObjetivosRenderizados = new Set<string>();
  const chavesTarefasRenderizadas = new Set<string>();
  const objetivosPorId = new Map(
    objetivos.map((objetivo) => [objetivo.id, objetivo]),
  );
  const tarefasPorId = new Map(
    tarefas.map((tarefa) => [tarefa.id, tarefa]),
  );

  function resolverPosicaoChave(chave: string, fallback: PosicaoMapa): PosicaoMapa {
    return (
      posicoesArrasto[chave] ??
      mapa.posicoes[chave] ??
      posicoesFallback[chave] ??
      fallback
    );
  }

  function obterMedidaValida(
    chave: string,
  ): { width: number; height: number } | undefined {
    const medida = dimensoesNos?.[chave];
    if (
      medida &&
      Number.isFinite(medida.largura) &&
      medida.largura > 0 &&
      Number.isFinite(medida.altura) &&
      medida.altura > 0
    ) {
      return { width: medida.largura, height: medida.altura };
    }
    return undefined;
  }

  function resolverDimensaoChave(
    chave: string,
    padraoLargura: number,
    padraoAltura: number,
  ): DimensaoNoMapa {
    const medida = obterMedidaValida(chave);
    if (medida) {
      return { largura: medida.width, altura: medida.height };
    }
    return { largura: padraoLargura, altura: padraoAltura };
  }

  for (const objetivo of objetivos) {
    const chave = chaveNoObjetivo(objetivo.id);
    const transicao = transicoesRecolhimento?.get(chave);
    const estaOculto = objetivosOcultos.has(objetivo.id);
    const saindo = estaOculto && transicao?.tipo === 'saindo';
    if (estaOculto && !saindo) {
      continue;
    }

    const transicaoAtiva = saindo
      ? transicao
      : !estaOculto && transicao?.tipo === 'entrando'
        ? transicao
        : undefined;

    chavesObjetivosRenderizados.add(objetivo.id);

    const temPendentesDiretas = tarefas.some(
      (tarefa) =>
        tarefa.objetivoId === objetivo.id && tarefa.status === 'pendente',
    );
    const progresso = progressoAgregado(objetivo.id, objetivos, tarefas);
    const tarefasRestantes = Math.max(0, progresso.total - progresso.feitos);
    const ritmo = ritmoNecessario({
      tarefasRestantes,
      prazo: objetivo.prazo,
      diasAtivos: objetivo.diasAtivos,
      hoje,
    });
    const position = resolverPosicaoChave(chave, { x: 0, y: 0 });
    const dimensaoObj = resolverDimensaoChave(
      chave,
      LARGURA_OBJETIVO_MAPA,
      ALTURA_OBJETIVO_MAPA,
    );
    caixasPorId.set(chave, {
      id: chave,
      x: position.x,
      y: position.y,
      largura: dimensaoObj.largura,
      altura: dimensaoObj.altura,
    });
    const posOrigemAnimacao = transicaoAtiva
      ? resolverPosicaoChave(chaveNoObjetivo(transicaoAtiva.origemId), position)
      : position;
    const animacaoRecolhimento = calcularAnimacaoRecolhimento(
      transicaoAtiva,
      position,
      posOrigemAnimacao,
    );
    const selecionado = !saindo && nosSelecionados.has(chave);
    const recolhido = recolhidosSet.has(objetivo.id);
    const correspondeFiltro =
      correspondenciaFiltro.ativo &&
      (correspondenciaFiltro.objetivosCorrespondentes.has(objetivo.id) ||
        (recolhido &&
          correspondenciaFiltro.objetivosComDescendenteCorrespondente.has(
            objetivo.id,
          )));
    const esmaecidoPorFiltro = correspondenciaFiltro.ativo && !correspondeFiltro;
    if (esmaecidoPorFiltro) {
      nosEsmaecidos.add(chave);
    }
    const tagsProprias = objetivo.tagIds
      .map((id) => tagsPorId.get(id))
      .filter((tag): tag is Tag => tag !== undefined);
    const resumoSubarvore = contagemSubarvorePorObjetivo.get(objetivo.id) ?? {
      objetivosDescendentes: 0,
      tarefasSubarvore: 0,
    };

    const medidaObj = obterMedidaValida(chave);

    nodes.push({
      id: chave,
      type: 'objetivo',
      position,
      selected: selecionado,
      ...(saindo ? { draggable: false, selectable: false, focusable: false } : {}),
      ...(medidaObj ? { measured: medidaObj } : {}),
      initialWidth: LARGURA_OBJETIVO_MAPA,
      initialHeight: ALTURA_OBJETIVO_MAPA,
      data: {
        objetivo,
        corEfetiva: coresEfetivasPorObjetivo.get(objetivo.id) ?? null,
        tagsProprias,
        esmaecidoPorFiltro,
        correspondeFiltro,
        progresso,
        tarefasRestantes,
        ritmo,
        quantidadeFilhos: quantidadeFilhosPorPai.get(objetivo.id) ?? 0,
        urgencia: urgenciaAgregadaObjetivo({
          objetivo,
          objetivos,
          tarefas,
          hoje,
          capacidadeDiaria,
        }),
        bloqueadores:
          objetivo.status === 'concluido'
            ? []
            : obterBloqueadoresObjetivo(objetivo.id, objetivos),
        temPendentes: temPendentesDiretas,
        temTarefasDiretas: ultimaTarefaPorObjetivo.has(objetivo.id),
        recolhido,
        quantidadeObjetivosDescendentes: resumoSubarvore.objetivosDescendentes,
        quantidadeTarefasSubarvore: resumoSubarvore.tarefasSubarvore,
        ...(animacaoRecolhimento
          ? { transicaoRecolhimento: animacaoRecolhimento }
          : {}),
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
  }

  for (const objetivo of objetivos) {
    if (
      !chavesObjetivosRenderizados.has(objetivo.id) ||
      objetivo.paiId === null ||
      !chavesObjetivosRenderizados.has(objetivo.paiId)
    ) {
      continue;
    }

    const chave = chaveNoObjetivo(objetivo.id);
    const origem = chaveNoObjetivo(objetivo.paiId);
    const idAresta = `aresta:${origem}->${chave}`;
    const transicaoAlvo = transicoesRecolhimento?.get(chave);
    const estaOculto = objetivosOcultos.has(objetivo.id);
    const transicaoAresta =
      estaOculto && transicaoAlvo?.tipo === 'saindo'
        ? transicaoAlvo
        : !estaOculto && transicaoAlvo?.tipo === 'entrando'
          ? transicaoAlvo
          : undefined;
    const classeAresta = classeArestaParaTransicao(transicaoAresta);
    const atrasoAresta = atrasoArestaParaTransicao(transicaoAresta);
    const selecionadaAresta = !estaOculto && idAresta === arestaSelecionadaId;
    arestasBrutas.push({
      id: idAresta,
      tipo: 'hierarquia',
      source: origem,
      target: chave,
      tipoOrigem: 'objetivo',
      tipoDestino: 'objetivo',
      selected: selecionadaAresta,
      ...(classeAresta ? { className: classeAresta } : {}),
      ...(selecionadaAresta ? { zIndex: 10 } : {}),
      style: {
        stroke: selecionadaAresta
          ? 'var(--focus)'
          : corArestaHierarquia(
              coresEfetivasPorObjetivo.get(objetivo.id) ?? null,
            ),
        strokeWidth: selecionadaAresta ? 2 : 1.5,
        ...(correspondenciaFiltro.ativo &&
        (nosEsmaecidos.has(origem) || nosEsmaecidos.has(chave))
          ? { opacity: 0.22 }
          : {}),
        ...(atrasoAresta ? { animationDelay: atrasoAresta } : {}),
      },
    });
  }

  for (const tarefa of tarefas) {
    const chave = chaveNoTarefa(tarefa.id);
    const transicao = transicoesRecolhimento?.get(chave);
    const estaOculta = tarefasOcultas.has(tarefa.id);
    const saindo = estaOculta && transicao?.tipo === 'saindo';
    if (estaOculta && !saindo) {
      continue;
    }

    chavesTarefasRenderizadas.add(tarefa.id);

    const transicaoAtiva = saindo
      ? transicao
      : !estaOculta && transicao?.tipo === 'entrando'
        ? transicao
        : undefined;

    const position = resolverPosicaoChave(chave, { x: 320, y: 0 });
    const dimensaoTar = resolverDimensaoChave(
      chave,
      LARGURA_TAREFA_MAPA,
      ALTURA_TAREFA_MAPA,
    );
    caixasPorId.set(chave, {
      id: chave,
      x: position.x,
      y: position.y,
      largura: dimensaoTar.largura,
      altura: dimensaoTar.altura,
    });
    const posOrigemAnimacao = transicaoAtiva
      ? resolverPosicaoChave(chaveNoObjetivo(transicaoAtiva.origemId), position)
      : position;
    const animacaoRecolhimento = calcularAnimacaoRecolhimento(
      transicaoAtiva,
      position,
      posOrigemAnimacao,
    );

    const selecionada = !saindo && nosSelecionados.has(chave);
    const correspondeFiltro =
      correspondenciaFiltro.ativo &&
      correspondenciaFiltro.tarefasCorrespondentes.has(tarefa.id);
    const esmaecidoPorFiltro = correspondenciaFiltro.ativo && !correspondeFiltro;
    if (esmaecidoPorFiltro) {
      nosEsmaecidos.add(chave);
    }
    const tagsProprias = tarefa.tagIds
      .map((id) => tagsPorId.get(id))
      .filter((tag): tag is Tag => tag !== undefined);
    const ehUltimaDoObjetivo =
      tarefa.objetivoId !== null &&
      ultimaTarefaPorObjetivo.get(tarefa.objetivoId) === tarefa.id;
    const tituloObjetivo =
      tarefa.objetivoId !== null
        ? (tituloObjetivoPorId.get(tarefa.objetivoId) ?? null)
        : null;

    const medidaTar = obterMedidaValida(chave);

    nodes.push({
      id: chave,
      type: 'tarefa',
      position,
      selected: selecionada,
      ...(saindo ? { draggable: false, selectable: false, focusable: false } : {}),
      ...(medidaTar ? { measured: medidaTar } : {}),
      initialWidth: LARGURA_TAREFA_MAPA,
      initialHeight: ALTURA_TAREFA_MAPA,
      data: {
        tarefa,
        corEfetiva:
          tarefa.objetivoId !== null
            ? (coresEfetivasPorObjetivo.get(tarefa.objetivoId) ?? null)
            : null,
        tagsProprias,
        esmaecidoPorFiltro,
        correspondeFiltro,
        atrasada: tarefaEstaAtrasada(tarefa, hoje),
        bloqueadores:
          tarefa.status === 'feita'
            ? []
            : obterBloqueadoresTarefa(tarefa.id, objetivos, tarefas),
        selecionada,
        modoSelecaoMultipla,
        ehUltimaDoObjetivo,
        tituloObjetivo,
        ...(animacaoRecolhimento
          ? { transicaoRecolhimento: animacaoRecolhimento }
          : {}),
        aoSelecionar: aoSelecionarTarefa,
        aoAdicionarTarefaNoObjetivo,
      },
    });

    if (
      tarefa.objetivoId !== null &&
      chavesObjetivosRenderizados.has(tarefa.objetivoId)
    ) {
      const origem = chaveNoObjetivo(tarefa.objetivoId);
      const idAresta = `aresta:${origem}->${chave}`;
      const classeAresta = classeArestaParaTransicao(transicaoAtiva);
      const atrasoAresta = atrasoArestaParaTransicao(transicaoAtiva);
      const selecionadaAresta = !saindo && idAresta === arestaSelecionadaId;
      arestasBrutas.push({
        id: idAresta,
        tipo: 'hierarquia',
        source: origem,
        target: chave,
        tipoOrigem: 'objetivo',
        tipoDestino: 'tarefa',
        selected: selecionadaAresta,
        ...(classeAresta ? { className: classeAresta } : {}),
        ...(selecionadaAresta ? { zIndex: 10 } : {}),
        style: {
          stroke: selecionadaAresta
            ? 'var(--focus)'
            : corArestaHierarquia(
                coresEfetivasPorObjetivo.get(tarefa.objetivoId) ?? null,
              ),
          strokeWidth: selecionadaAresta ? 2 : 1.5,
          ...(correspondenciaFiltro.ativo &&
          (nosEsmaecidos.has(origem) || nosEsmaecidos.has(chave))
            ? { opacity: 0.22 }
            : {}),
          ...(atrasoAresta ? { animationDelay: atrasoAresta } : {}),
        },
      });
    }
  }

  // Nós e arestas de links para outros mapas
  const selecionarLinkFallback = aoSelecionarLinkMapa ?? (() => undefined);
  const abrirMapaFallback = aoAbrirMapaVinculado ?? (() => undefined);
  for (const link of linksMapas) {
    const mapaDestino = mapasPorId.get(link.mapaDestinoId);
    if (!mapaDestino) {
      continue;
    }
    const resumo = calcularResumoSeguroMapa(estado.mapas, mapaDestino.id);
    if (!resumo) {
      continue;
    }

    const chave = chaveNoLinkMapa(link.id);
    const transicao = transicoesRecolhimento?.get(chave);
    const estaOculto = linksMapasOcultos.has(link.id);
    const saindo = estaOculto && transicao?.tipo === 'saindo';
    if (estaOculto && !saindo) {
      continue;
    }

    const transicaoAtiva = saindo
      ? transicao
      : !estaOculto && transicao?.tipo === 'entrando'
        ? transicao
        : undefined;

    const position = resolverPosicaoChave(chave, { x: 0, y: 0 });
    const dimensaoLink = resolverDimensaoChave(
      chave,
      LARGURA_LINK_MAPA,
      ALTURA_LINK_MAPA,
    );
    caixasPorId.set(chave, {
      id: chave,
      x: position.x,
      y: position.y,
      largura: dimensaoLink.largura,
      altura: dimensaoLink.altura,
    });
    const posOrigemAnimacao = transicaoAtiva
      ? resolverPosicaoChave(chaveNoObjetivo(transicaoAtiva.origemId), position)
      : position;
    const animacaoRecolhimento = calcularAnimacaoRecolhimento(
      transicaoAtiva,
      position,
      posOrigemAnimacao,
    );

    const selecionado = !saindo && nosSelecionados.has(chave);
    const esmaecidoPorFiltro = correspondenciaFiltro.ativo;
    if (esmaecidoPorFiltro) {
      nosEsmaecidos.add(chave);
    }

    const medidaLink = obterMedidaValida(chave);
    nodes.push({
      id: chave,
      type: 'linkMapa',
      position,
      selected: selecionado,
      ...(saindo
        ? { draggable: false, selectable: false, focusable: false }
        : {}),
      ...(medidaLink ? { measured: medidaLink } : {}),
      initialWidth: LARGURA_LINK_MAPA,
      initialHeight: ALTURA_LINK_MAPA,
      data: {
        link,
        mapaDestino,
        resumo,
        esmaecidoPorFiltro,
        correspondeFiltro: false,
        selecionado,
        modoSelecaoMultipla,
        modoAnimacao,
        ...(animacaoRecolhimento
          ? { transicaoRecolhimento: animacaoRecolhimento }
          : {}),
        aoSelecionar: selecionarLinkFallback,
        aoAbrirMapa: abrirMapaFallback,
      },
    });

    if (
      link.objetivoId !== null &&
      chavesObjetivosRenderizados.has(link.objetivoId)
    ) {
      const origem = chaveNoObjetivo(link.objetivoId);
      const idAresta = `aresta:${origem}->${chave}`;
      const classeAresta = classeArestaParaTransicao(transicaoAtiva);
      const atrasoAresta = atrasoArestaParaTransicao(transicaoAtiva);
      const selecionadaAresta = !saindo && idAresta === arestaSelecionadaId;
      const corAresta =
        mapaDestino.cor ??
        coresEfetivasPorObjetivo.get(link.objetivoId) ??
        null;

      arestasBrutas.push({
        id: idAresta,
        tipo: 'hierarquia',
        source: origem,
        target: chave,
        tipoOrigem: 'objetivo',
        tipoDestino: 'linkMapa',
        selected: selecionadaAresta,
        ...(classeAresta ? { className: classeAresta } : {}),
        ...(selecionadaAresta ? { zIndex: 10 } : {}),
        style: {
          stroke: selecionadaAresta
            ? 'var(--focus)'
            : corArestaHierarquia(corAresta),
          strokeWidth: selecionadaAresta ? 2 : 1.5,
          ...(correspondenciaFiltro.ativo &&
          (nosEsmaecidos.has(origem) || nosEsmaecidos.has(chave))
            ? { opacity: 0.22 }
            : {}),
          ...(atrasoAresta ? { animationDelay: atrasoAresta } : {}),
        },
      });
    }
  }

  // Arestas tracejadas de dependência entre objetivos
  for (const objetivo of objetivos) {
    if (!chavesObjetivosRenderizados.has(objetivo.id)) {
      continue;
    }
    const chaveDestino = chaveNoObjetivo(objetivo.id);

    for (const preReqId of objetivo.bloqueadoPorIds) {
      if (!chavesObjetivosRenderizados.has(preReqId)) {
        continue;
      }
      const preReq = objetivosPorId.get(preReqId);
      const ativa = preReq !== undefined && preReq.status !== 'concluido';
      const chaveOrigem = chaveNoObjetivo(preReqId);
      const idAresta = `${PREFIXO_ARESTA_DEPENDENCIA}${chaveOrigem}->${chaveDestino}`;
      const selecionadaAresta = idAresta === arestaSelecionadaId;
      const corAresta = selecionadaAresta
        ? 'var(--focus)'
        : ativa
          ? 'var(--priority-icon)'
          : 'var(--done-icon)';

      arestasBrutas.push({
        id: idAresta,
        tipo: 'dependencia',
        source: chaveOrigem,
        target: chaveDestino,
        tipoOrigem: 'objetivo',
        tipoDestino: 'objetivo',
        selected: selecionadaAresta,
        zIndex: selecionadaAresta ? 10 : 1,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: corAresta,
          width: 16,
          height: 16,
        },
        style: {
          stroke: corAresta,
          strokeWidth: selecionadaAresta ? 2 : 1.5,
          strokeDasharray: '6 4',
          opacity:
            correspondenciaFiltro.ativo &&
            (nosEsmaecidos.has(chaveOrigem) || nosEsmaecidos.has(chaveDestino))
              ? 0.2
              : selecionadaAresta || ativa
                ? 1
                : 0.45,
        },
      });
    }
  }

  // Arestas tracejadas de dependência entre tarefas
  for (const tarefa of tarefas) {
    if (!chavesTarefasRenderizadas.has(tarefa.id)) {
      continue;
    }
    const chaveDestino = chaveNoTarefa(tarefa.id);

    for (const preReqId of tarefa.bloqueadaPorIds) {
      if (!chavesTarefasRenderizadas.has(preReqId)) {
        continue;
      }
      const preReq = tarefasPorId.get(preReqId);
      const ativa = preReq !== undefined && preReq.status !== 'feita';
      const chaveOrigem = chaveNoTarefa(preReqId);
      const idAresta = `${PREFIXO_ARESTA_DEPENDENCIA}${chaveOrigem}->${chaveDestino}`;
      const selecionadaAresta = idAresta === arestaSelecionadaId;
      const corAresta = selecionadaAresta
        ? 'var(--focus)'
        : ativa
          ? 'var(--priority-icon)'
          : 'var(--done-icon)';

      arestasBrutas.push({
        id: idAresta,
        tipo: 'dependencia',
        source: chaveOrigem,
        target: chaveDestino,
        tipoOrigem: 'tarefa',
        tipoDestino: 'tarefa',
        selected: selecionadaAresta,
        zIndex: selecionadaAresta ? 10 : 1,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: corAresta,
          width: 15,
          height: 15,
        },
        style: {
          stroke: corAresta,
          strokeWidth: selecionadaAresta ? 2 : 1.5,
          strokeDasharray: '6 4',
          opacity:
            correspondenciaFiltro.ativo &&
            (nosEsmaecidos.has(chaveOrigem) || nosEsmaecidos.has(chaveDestino))
              ? 0.2
              : selecionadaAresta || ativa
                ? 1
                : 0.45,
        },
      });
    }
  }

  const arestasParaRoteamento: ArestaParaRoteamento[] = arestasBrutas.map(
    (item) => ({
      id: item.id,
      tipo: item.tipo,
      source: item.source,
      target: item.target,
      tipoDestino: item.tipoDestino,
    }),
  );
  const rotasPorId = rotearArestasMapa(arestasParaRoteamento, caixasPorId);

  const edges: ArestaMapaFlow[] = arestasBrutas.map((item) => {
    const rota = rotasPorId.get(item.id) ?? {
      ladoOrigem: 'direita' as const,
      ladoDestino: 'esquerda' as const,
      modo: 'bezier' as const,
    };
    const sourceHandle =
      item.tipoOrigem === 'objetivo'
        ? handleSaidaObjetivoPorLado(rota.ladoOrigem)
        : handleSaidaTarefaPorLado(rota.ladoOrigem);
    const targetHandle =
      item.tipoDestino === 'objetivo'
        ? handleEntradaObjetivoPorLado(rota.ladoDestino)
        : item.tipoDestino === 'linkMapa'
          ? handleEntradaLinkMapaPorLado(rota.ladoDestino)
          : handleEntradaTarefaPorLado(rota.ladoDestino);

    return {
      id: item.id,
      type: TIPO_ARESTA_MAPA,
      source: item.source,
      sourceHandle,
      target: item.target,
      targetHandle,
      selected: item.selected,
      ...(item.className ? { className: item.className } : {}),
      ...(item.zIndex !== undefined ? { zIndex: item.zIndex } : {}),
      ...(item.markerEnd ? { markerEnd: item.markerEnd } : {}),
      interactionWidth: 20,
      style: item.style,
      data: {
        tipoRelacao: item.tipo,
        modoRota: rota.modo,
        ...(rota.planoTrilho ? { planoTrilho: rota.planoTrilho } : {}),
      },
    };
  });

  return { nodes, edges };
}
