import { MarkerType, type Edge, type Node } from '@xyflow/react';
import { mapearCoresEfetivasObjetivos } from '../dominio/cores';
import {
  obterBloqueadoresObjetivo,
  obterBloqueadoresTarefa,
} from '../dominio/dependencias';
import { coletarIdsSubarvore, progressoAgregado } from '../dominio/hierarquia';
import {
  calcularResumoSeguroMapa,
  chaveNoLinkMapa,
} from '../dominio/linksMapas';
import {
  calcularVisibilidadeMapa,
  chaveNoObjetivo,
  chaveNoTarefa,
} from '../dominio/mapa';
import { obterConteudoMapaAtivo } from '../dominio/mapas';
import { calcularCorrespondenciaMapaPorTags } from '../dominio/tags';
import { tarefaEstaAtrasada } from '../dominio/tarefas';
import type {
  CorCategoria,
  DataLocal,
  EstadoApp,
  IconeMapa,
  PosicaoMapa,
  PreferenciaAnimacoes,
} from '../dominio/tipos';
import { corArestaHierarquia } from './estiloCorCategoria';
import {
  calcularCurvaturaArestaDependencia,
  calcularLayoutConstelacaoGrafo,
  calcularVizinhancaGrafo,
  type ArestaLayoutGrafo,
  type NoLayoutGrafo,
  type ObstaculoArestaGrafo,
} from './layoutGrafoMapa';

export const TIPO_NO_GRAFO = 'grafo' as const;
export const TIPO_ARESTA_GRAFO = 'arestaGrafo' as const;
export const HANDLE_GRAFO_ORIGEM = 'grafo-origem';
export const HANDLE_GRAFO_DESTINO = 'grafo-destino';

export const LARGURA_CAIXA_NO_GRAFO = 148;
export const ALTURA_ROTULO_NO_GRAFO = 28;

export const RAIO_VISUAL_META = 29;
export const RAIO_VISUAL_OBJETIVO = 24;
export const RAIO_VISUAL_LINK_MAPA = 24;
export const RAIO_VISUAL_TAREFA = 14;

export const DIAMETRO_ALVO_META = 58;
export const DIAMETRO_ALVO_OBJETIVO = 48;
export const DIAMETRO_ALVO_LINK_MAPA = 48;
export const DIAMETRO_ALVO_TAREFA = 44;

export type TipoItemGrafo = 'meta' | 'objetivo' | 'tarefa' | 'linkMapa';
type TipoEntidadeArestaGrafo = 'objetivo' | 'tarefa' | 'linkMapa';

export interface DadosNoGrafo extends Record<string, unknown> {
  readonly tipoItem: TipoItemGrafo;
  readonly entidadeId: string;
  readonly chaveNo: string;
  readonly titulo: string;
  readonly subtitulo: string | null;
  readonly percentual: number | null;
  readonly corEfetiva: CorCategoria | null;
  readonly iconeDataUrl: string | null;
  readonly iconeMapa: IconeMapa | null;
  readonly concluido: boolean;
  readonly pausado: boolean;
  readonly atrasado: boolean;
  readonly bloqueado: boolean;
  readonly prioridadeAlta: boolean;
  readonly recolhido: boolean;
  readonly quantidadeSubarvoreOculta: number;
  readonly marcoRecente: boolean;
  readonly selecionado: boolean;
  readonly modoSelecaoMultipla: boolean;
  readonly emFocoVizinhanca: boolean;
  readonly esmaecido: boolean;
  readonly correspondeFiltro: boolean;
  readonly raioVisual: number;
  readonly diametroAlvo: number;
  readonly modoAnimacao: PreferenciaAnimacoes;
  readonly ariaLabel: string;
  readonly aoSelecionar: (chaveNo: string, alternarMultiplo: boolean) => void;
  readonly aoAbrirMapa?: () => void;
  readonly aoAlternarRecolhimento?: (objetivoId: string) => void;
}

export interface DadosArestaGrafo extends Record<string, unknown> {
  readonly tipoRelacao: 'hierarquia' | 'dependencia';
  readonly raioOrigem: number;
  readonly raioDestino: number;
  readonly curvatura?: number;
  readonly emFoco: boolean;
  readonly esmaecida: boolean;
  readonly ativa: boolean;
}

export type NoGrafoFlow = Node<DadosNoGrafo, typeof TIPO_NO_GRAFO>;
export type ArestaGrafoFlow = Edge<DadosArestaGrafo, typeof TIPO_ARESTA_GRAFO>;

export interface EntradaElementosGrafoMapa {
  readonly estado: EstadoApp;
  readonly hoje: DataLocal;
  readonly posicoesBase?: Readonly<Record<string, PosicaoMapa>>;
  readonly posicoesManuais?: Readonly<Record<string, PosicaoMapa>>;
  readonly posicoesArrasto?: Readonly<Record<string, PosicaoMapa>>;
  readonly nosSelecionados: ReadonlySet<string>;
  readonly modoSelecaoMultipla?: boolean;
  readonly arestaSelecionadaId?: string | null;
  readonly marcosRecentesIds?: ReadonlySet<string>;
  readonly filtroTagIds?: readonly string[];
  readonly modoAnimacao?: PreferenciaAnimacoes;
  readonly aoSelecionarNo: (chaveNo: string, alternarMultiplo: boolean) => void;
  readonly aoAbrirMapaVinculado?: (mapaDestinoId: string) => void;
  readonly aoAlternarRecolhimentoObjetivo?: (objetivoId: string) => void;
}

export interface ElementosGrafoMapa {
  readonly nodes: NoGrafoFlow[];
  readonly edges: ArestaGrafoFlow[];
}

interface ArestaTopologiaGrafo extends ArestaLayoutGrafo {
  readonly tipoOrigem: TipoEntidadeArestaGrafo;
  readonly entidadeOrigemId: string;
  readonly tipoDestino: TipoEntidadeArestaGrafo;
  readonly entidadeDestinoId: string;
}

interface TopologiaGrafo {
  readonly nosLayout: NoLayoutGrafo[];
  readonly arestasLayout: ArestaTopologiaGrafo[];
  readonly diametroAlvoPorChave: Map<string, number>;
  readonly raioVisualPorChave: Map<string, number>;
  readonly quantidadeFilhosPorPai: Map<string, number>;
  readonly objetivosOcultos: ReadonlySet<string>;
  readonly tarefasOcultas: ReadonlySet<string>;
  readonly linksMapasOcultos: ReadonlySet<string>;
  readonly contagemSubarvorePorObjetivo: ReadonlyMap<
    string,
    {
      readonly objetivosDescendentes: number;
      readonly tarefasSubarvore: number;
    }
  >;
}

interface TopologiaSerializada {
  readonly nos: readonly {
    readonly id: string;
    readonly raio: number;
    readonly peso: number;
    readonly diametro: number;
  }[];
  readonly arestas: readonly ArestaLayoutGrafo[];
}

function extrairTopologiaGrafo(estado: EstadoApp): TopologiaGrafo {
  const { objetivos, tarefas, linksMapas, mapa } =
    obterConteudoMapaAtivo(estado);
  const mapasPorId = new Map(estado.mapas.map((item) => [item.id, item]));
  const idsObjetivosTodos = new Set(objetivos.map((item) => item.id));

  const quantidadeFilhosPorPai = new Map<string, number>();
  for (const objetivo of objetivos) {
    if (objetivo.paiId !== null && idsObjetivosTodos.has(objetivo.paiId)) {
      quantidadeFilhosPorPai.set(
        objetivo.paiId,
        (quantidadeFilhosPorPai.get(objetivo.paiId) ?? 0) + 1,
      );
    }
  }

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

  const idsObjetivosVisiveis = new Set(
    objetivos
      .filter((item) => !objetivosOcultos.has(item.id))
      .map((item) => item.id),
  );
  const idsTarefasVisiveis = new Set(
    tarefas
      .filter((item) => !tarefasOcultas.has(item.id))
      .map((item) => item.id),
  );

  const nosLayout: NoLayoutGrafo[] = [];
  const arestasLayout: ArestaTopologiaGrafo[] = [];
  const diametroAlvoPorChave = new Map<string, number>();
  const raioVisualPorChave = new Map<string, number>();

  for (const objetivo of objetivos) {
    if (objetivosOcultos.has(objetivo.id)) {
      continue;
    }
    const chave = chaveNoObjetivo(objetivo.id);
    const ehMeta =
      objetivo.paiId === null &&
      (quantidadeFilhosPorPai.get(objetivo.id) ?? 0) > 0;
    const raio = ehMeta ? RAIO_VISUAL_META : RAIO_VISUAL_OBJETIVO;
    const diametro = ehMeta ? DIAMETRO_ALVO_META : DIAMETRO_ALVO_OBJETIVO;

    nosLayout.push({
      id: chave,
      raio,
      peso: ehMeta ? 3 : 2,
    });
    diametroAlvoPorChave.set(chave, diametro);
    raioVisualPorChave.set(chave, raio);

    if (
      objetivo.paiId !== null &&
      idsObjetivosVisiveis.has(objetivo.paiId)
    ) {
      const origem = chaveNoObjetivo(objetivo.paiId);
      arestasLayout.push({
        id: `aresta:${origem}->${chave}`,
        origem,
        destino: chave,
        tipo: 'hierarquia',
        tipoOrigem: 'objetivo',
        entidadeOrigemId: objetivo.paiId,
        tipoDestino: 'objetivo',
        entidadeDestinoId: objetivo.id,
      });
    }
  }

  for (const tarefa of tarefas) {
    if (tarefasOcultas.has(tarefa.id)) {
      continue;
    }
    const chave = chaveNoTarefa(tarefa.id);
    nosLayout.push({
      id: chave,
      raio: RAIO_VISUAL_TAREFA,
      peso: 1,
    });
    diametroAlvoPorChave.set(chave, DIAMETRO_ALVO_TAREFA);
    raioVisualPorChave.set(chave, RAIO_VISUAL_TAREFA);

    if (
      tarefa.objetivoId !== null &&
      idsObjetivosVisiveis.has(tarefa.objetivoId)
    ) {
      const origem = chaveNoObjetivo(tarefa.objetivoId);
      arestasLayout.push({
        id: `aresta:${origem}->${chave}`,
        origem,
        destino: chave,
        tipo: 'hierarquia',
        tipoOrigem: 'objetivo',
        entidadeOrigemId: tarefa.objetivoId,
        tipoDestino: 'tarefa',
        entidadeDestinoId: tarefa.id,
      });
    }
  }

  for (const link of linksMapas) {
    if (linksMapasOcultos.has(link.id)) {
      continue;
    }
    const mapaDestino = mapasPorId.get(link.mapaDestinoId);
    if (!mapaDestino) {
      continue;
    }
    const chave = chaveNoLinkMapa(link.id);
    nosLayout.push({
      id: chave,
      raio: RAIO_VISUAL_LINK_MAPA,
      peso: 1.6,
    });
    diametroAlvoPorChave.set(chave, DIAMETRO_ALVO_LINK_MAPA);
    raioVisualPorChave.set(chave, RAIO_VISUAL_LINK_MAPA);

    if (
      link.objetivoId !== null &&
      idsObjetivosVisiveis.has(link.objetivoId)
    ) {
      const origem = chaveNoObjetivo(link.objetivoId);
      arestasLayout.push({
        id: `aresta:${origem}->${chave}`,
        origem,
        destino: chave,
        tipo: 'hierarquia',
        tipoOrigem: 'objetivo',
        entidadeOrigemId: link.objetivoId,
        tipoDestino: 'linkMapa',
        entidadeDestinoId: link.id,
      });
    }
  }

  for (const objetivo of objetivos) {
    if (!idsObjetivosVisiveis.has(objetivo.id)) {
      continue;
    }
    const chaveDestino = chaveNoObjetivo(objetivo.id);
    for (const preReqId of objetivo.bloqueadoPorIds) {
      if (!idsObjetivosVisiveis.has(preReqId)) {
        continue;
      }
      const chaveOrigem = chaveNoObjetivo(preReqId);
      arestasLayout.push({
        id: `dep:${chaveOrigem}->${chaveDestino}`,
        origem: chaveOrigem,
        destino: chaveDestino,
        tipo: 'dependencia',
        tipoOrigem: 'objetivo',
        entidadeOrigemId: preReqId,
        tipoDestino: 'objetivo',
        entidadeDestinoId: objetivo.id,
      });
    }
  }

  for (const tarefa of tarefas) {
    if (!idsTarefasVisiveis.has(tarefa.id)) {
      continue;
    }
    const chaveDestino = chaveNoTarefa(tarefa.id);
    for (const preReqId of tarefa.bloqueadaPorIds) {
      if (!idsTarefasVisiveis.has(preReqId)) {
        continue;
      }
      const chaveOrigem = chaveNoTarefa(preReqId);
      arestasLayout.push({
        id: `dep:${chaveOrigem}->${chaveDestino}`,
        origem: chaveOrigem,
        destino: chaveDestino,
        tipo: 'dependencia',
        tipoOrigem: 'tarefa',
        entidadeOrigemId: preReqId,
        tipoDestino: 'tarefa',
        entidadeDestinoId: tarefa.id,
      });
    }
  }

  return {
    nosLayout,
    arestasLayout,
    diametroAlvoPorChave,
    raioVisualPorChave,
    quantidadeFilhosPorPai,
    objetivosOcultos,
    tarefasOcultas,
    linksMapasOcultos,
    contagemSubarvorePorObjetivo,
  };
}

function converterCentrosParaTopoEsquerda(
  nos: readonly { readonly id: string; readonly diametro: number }[],
  centros: Readonly<Record<string, PosicaoMapa>>,
): Record<string, PosicaoMapa> {
  const posicoesTopoEsquerda: Record<string, PosicaoMapa> = {};
  for (const no of nos) {
    const centro = centros[no.id] ?? { x: 0, y: 0 };
    posicoesTopoEsquerda[no.id] = {
      x: Math.round(centro.x - LARGURA_CAIXA_NO_GRAFO / 2),
      y: Math.round(centro.y - no.diametro / 2),
    };
  }
  return posicoesTopoEsquerda;
}

export function serializarTopologiaGrafoMapa(estado: EstadoApp): string {
  const { nosLayout, arestasLayout, diametroAlvoPorChave } =
    extrairTopologiaGrafo(estado);
  const payload: TopologiaSerializada = {
    nos: nosLayout.map((no) => ({
      id: no.id,
      raio: no.raio,
      peso: no.peso ?? 1,
      diametro: diametroAlvoPorChave.get(no.id) ?? DIAMETRO_ALVO_TAREFA,
    })),
    arestas: arestasLayout.map((aresta) => ({
      id: aresta.id,
      origem: aresta.origem,
      destino: aresta.destino,
      tipo: aresta.tipo,
    })),
  };
  return JSON.stringify(payload);
}

export function calcularPosicoesBaseDeTopologiaSerializada(
  topologiaSerializada: string,
): Record<string, PosicaoMapa> {
  const payload = JSON.parse(topologiaSerializada) as TopologiaSerializada;
  const centros = calcularLayoutConstelacaoGrafo(payload.nos, payload.arestas);
  return converterCentrosParaTopoEsquerda(payload.nos, centros);
}

export function calcularPosicoesBaseGrafoMapa(
  estado: EstadoApp,
): Record<string, PosicaoMapa> {
  const { nosLayout, arestasLayout, diametroAlvoPorChave } =
    extrairTopologiaGrafo(estado);
  const centros = calcularLayoutConstelacaoGrafo(nosLayout, arestasLayout);
  return converterCentrosParaTopoEsquerda(
    nosLayout.map((no) => ({
      id: no.id,
      diametro: diametroAlvoPorChave.get(no.id) ?? DIAMETRO_ALVO_TAREFA,
    })),
    centros,
  );
}

function construirAriaLabelNoGrafo(params: {
  readonly tipoItem: TipoItemGrafo;
  readonly titulo: string;
  readonly percentual: number | null;
  readonly concluido: boolean;
  readonly pausado: boolean;
  readonly atrasado: boolean;
  readonly bloqueado: boolean;
  readonly prioridadeAlta: boolean;
  readonly recolhido?: boolean;
}): string {
  const prefixo =
    params.tipoItem === 'meta'
      ? 'Meta'
      : params.tipoItem === 'objetivo'
        ? 'Objetivo'
        : params.tipoItem === 'linkMapa'
          ? 'Mapa vinculado'
          : 'Tarefa';
  const partes: string[] = [`${prefixo}: ${params.titulo}`];

  if (params.percentual !== null) {
    partes.push(`${params.percentual}%`);
  }
  if (params.concluido) {
    partes.push(params.tipoItem === 'tarefa' ? 'Concluída' : 'Concluído');
  } else if (params.pausado) {
    partes.push('Pausado');
  }
  if (params.bloqueado) {
    partes.push(params.tipoItem === 'tarefa' ? 'Bloqueada' : 'Bloqueado');
  }
  if (params.atrasado) {
    partes.push('Atrasada');
  }
  if (!params.concluido && params.prioridadeAlta) {
    partes.push('Prioridade alta');
  }
  if (params.recolhido) {
    partes.push('Recolhido');
  }

  return partes.join(' — ');
}

export function construirElementosGrafoMapa({
  estado,
  hoje,
  posicoesBase,
  posicoesManuais,
  posicoesArrasto,
  nosSelecionados,
  modoSelecaoMultipla = false,
  arestaSelecionadaId = null,
  marcosRecentesIds,
  filtroTagIds = [],
  modoAnimacao = 'normal',
  aoSelecionarNo,
  aoAbrirMapaVinculado,
  aoAlternarRecolhimentoObjetivo,
}: EntradaElementosGrafoMapa): ElementosGrafoMapa {
  const { objetivos, tarefas, linksMapas, mapa } =
    obterConteudoMapaAtivo(estado);
  const topologia = extrairTopologiaGrafo(estado);
  const posicoesCalculadas =
    posicoesBase ?? calcularPosicoesBaseGrafoMapa(estado);

  const recolhidosSet = new Set(mapa.recolhidos ?? []);
  const coresEfetivasPorObjetivo = mapearCoresEfetivasObjetivos(objetivos);
  const mapasPorId = new Map(estado.mapas.map((item) => [item.id, item]));
  const objetivosPorId = new Map(objetivos.map((item) => [item.id, item]));
  const tarefasPorId = new Map(tarefas.map((item) => [item.id, item]));
  const linksPorId = new Map(linksMapas.map((item) => [item.id, item]));
  const correspondenciaFiltro = calcularCorrespondenciaMapaPorTags({
    objetivos,
    tarefas,
    filtroTagIds,
  });
  const vizinhanca = calcularVizinhancaGrafo(
    nosSelecionados,
    topologia.arestasLayout,
  );

  function resolverPosicao(chave: string): PosicaoMapa {
    return (
      posicoesArrasto?.[chave] ??
      posicoesManuais?.[chave] ??
      posicoesCalculadas[chave] ?? { x: 0, y: 0 }
    );
  }

  const nosEsmaecidos = new Set<string>();
  const nodes: NoGrafoFlow[] = [];

  for (const objetivo of objetivos) {
    if (topologia.objetivosOcultos.has(objetivo.id)) {
      continue;
    }

    const chave = chaveNoObjetivo(objetivo.id);
    const ehMeta =
      objetivo.paiId === null &&
      (topologia.quantidadeFilhosPorPai.get(objetivo.id) ?? 0) > 0;
    const tipoItem: TipoItemGrafo = ehMeta ? 'meta' : 'objetivo';
    const raioVisual = ehMeta ? RAIO_VISUAL_META : RAIO_VISUAL_OBJETIVO;
    const diametroAlvo = ehMeta ? DIAMETRO_ALVO_META : DIAMETRO_ALVO_OBJETIVO;

    const progresso = progressoAgregado(objetivo.id, objetivos, tarefas);
    const concluido = objetivo.status === 'concluido';
    const pausado = objetivo.status === 'pausado';
    const percentualExibido = concluido ? 100 : progresso.percentual;
    const bloqueado =
      !concluido && obterBloqueadoresObjetivo(objetivo.id, objetivos).length > 0;
    const prioridadeAlta = !concluido && objetivo.prioridade === 'alta';
    const recolhido = recolhidosSet.has(objetivo.id);
    const resumoSubarvore = topologia.contagemSubarvorePorObjetivo.get(
      objetivo.id,
    ) ?? {
      objetivosDescendentes: 0,
      tarefasSubarvore: 0,
    };
    const idsSubarvore = coletarIdsSubarvore(objetivo.id, objetivos);
    const quantidadeLinksSubarvore = linksMapas.filter(
      (item) => item.objetivoId !== null && idsSubarvore.has(item.objetivoId),
    ).length;
    const quantidadeSubarvoreOculta =
      resumoSubarvore.objetivosDescendentes +
      resumoSubarvore.tarefasSubarvore +
      quantidadeLinksSubarvore;
    const selecionado = nosSelecionados.has(chave);
    const emFocoVizinhanca = vizinhanca.ativo && vizinhanca.nosEmFoco.has(chave);
    const correspondeFiltro =
      correspondenciaFiltro.ativo &&
      (correspondenciaFiltro.objetivosCorrespondentes.has(objetivo.id) ||
        (recolhido &&
          correspondenciaFiltro.objetivosComDescendenteCorrespondente.has(
            objetivo.id,
          )));
    const esmaecido = vizinhanca.ativo
      ? !emFocoVizinhanca
      : correspondenciaFiltro.ativo && !correspondeFiltro;

    if (esmaecido) {
      nosEsmaecidos.add(chave);
    }

    const subtitulo = concluido
      ? '100%'
      : pausado
        ? `Pausado · ${percentualExibido}%`
        : `${percentualExibido}%`;

    nodes.push({
      id: chave,
      type: TIPO_NO_GRAFO,
      position: resolverPosicao(chave),
      selected: selecionado,
      zIndex: selecionado ? 30 : emFocoVizinhanca ? 20 : 10,
      initialWidth: LARGURA_CAIXA_NO_GRAFO,
      initialHeight: diametroAlvo + ALTURA_ROTULO_NO_GRAFO,
      data: {
        tipoItem,
        entidadeId: objetivo.id,
        chaveNo: chave,
        titulo: objetivo.titulo,
        subtitulo,
        percentual: percentualExibido,
        corEfetiva: coresEfetivasPorObjetivo.get(objetivo.id) ?? null,
        iconeDataUrl: objetivo.iconeDataUrl,
        iconeMapa: null,
        concluido,
        pausado,
        atrasado: false,
        bloqueado,
        prioridadeAlta,
        recolhido,
        quantidadeSubarvoreOculta,
        marcoRecente: marcosRecentesIds?.has(objetivo.id) ?? false,
        selecionado,
        modoSelecaoMultipla,
        emFocoVizinhanca,
        esmaecido,
        correspondeFiltro,
        raioVisual,
        diametroAlvo,
        modoAnimacao,
        ariaLabel: construirAriaLabelNoGrafo({
          tipoItem,
          titulo: objetivo.titulo,
          percentual: percentualExibido,
          concluido,
          pausado,
          atrasado: false,
          bloqueado,
          prioridadeAlta,
          recolhido,
        }),
        aoSelecionar: aoSelecionarNo,
        aoAlternarRecolhimento: aoAlternarRecolhimentoObjetivo,
      },
    });
  }

  for (const tarefa of tarefas) {
    if (topologia.tarefasOcultas.has(tarefa.id)) {
      continue;
    }

    const chave = chaveNoTarefa(tarefa.id);
    const concluido = tarefa.status === 'feita';
    const atrasado = !concluido && tarefaEstaAtrasada(tarefa, hoje);
    const bloqueado =
      !concluido &&
      obterBloqueadoresTarefa(tarefa.id, objetivos, tarefas).length > 0;
    const prioridadeAlta = !concluido && tarefa.prioridade === 'alta';
    const selecionado = nosSelecionados.has(chave);
    const emFocoVizinhanca = vizinhanca.ativo && vizinhanca.nosEmFoco.has(chave);
    const correspondeFiltro =
      correspondenciaFiltro.ativo &&
      correspondenciaFiltro.tarefasCorrespondentes.has(tarefa.id);
    const esmaecido = vizinhanca.ativo
      ? !emFocoVizinhanca
      : correspondenciaFiltro.ativo && !correspondeFiltro;

    if (esmaecido) {
      nosEsmaecidos.add(chave);
    }

    const subtitulo = concluido
      ? 'Concluída'
      : bloqueado
        ? 'Bloqueada'
        : atrasado
          ? 'Atrasada'
          : prioridadeAlta
            ? 'Prioridade alta'
            : null;

    nodes.push({
      id: chave,
      type: TIPO_NO_GRAFO,
      position: resolverPosicao(chave),
      selected: selecionado,
      zIndex: selecionado ? 30 : emFocoVizinhanca ? 20 : 10,
      initialWidth: LARGURA_CAIXA_NO_GRAFO,
      initialHeight: DIAMETRO_ALVO_TAREFA + ALTURA_ROTULO_NO_GRAFO,
      data: {
        tipoItem: 'tarefa',
        entidadeId: tarefa.id,
        chaveNo: chave,
        titulo: tarefa.titulo,
        subtitulo,
        percentual: null,
        corEfetiva:
          tarefa.objetivoId !== null
            ? (coresEfetivasPorObjetivo.get(tarefa.objetivoId) ?? null)
            : null,
        iconeDataUrl: tarefa.iconeDataUrl,
        iconeMapa: null,
        concluido,
        pausado: false,
        atrasado,
        bloqueado,
        prioridadeAlta,
        recolhido: false,
        quantidadeSubarvoreOculta: 0,
        marcoRecente: false,
        selecionado,
        modoSelecaoMultipla,
        emFocoVizinhanca,
        esmaecido,
        correspondeFiltro,
        raioVisual: RAIO_VISUAL_TAREFA,
        diametroAlvo: DIAMETRO_ALVO_TAREFA,
        modoAnimacao,
        ariaLabel: construirAriaLabelNoGrafo({
          tipoItem: 'tarefa',
          titulo: tarefa.titulo,
          percentual: null,
          concluido,
          pausado: false,
          atrasado,
          bloqueado,
          prioridadeAlta,
        }),
        aoSelecionar: aoSelecionarNo,
      },
    });
  }

  for (const link of linksMapas) {
    if (topologia.linksMapasOcultos.has(link.id)) {
      continue;
    }

    const mapaDestino = mapasPorId.get(link.mapaDestinoId);
    if (!mapaDestino) {
      continue;
    }
    const resumo = calcularResumoSeguroMapa(estado.mapas, mapaDestino.id);
    if (!resumo) {
      continue;
    }

    const chave = chaveNoLinkMapa(link.id);
    const titulo = link.rotulo ?? mapaDestino.titulo;
    const concluido =
      resumo.percentual === 100 &&
      (resumo.totalTarefas > 0 || resumo.totalObjetivos > 0);
    const selecionado = nosSelecionados.has(chave);
    const emFocoVizinhanca = vizinhanca.ativo && vizinhanca.nosEmFoco.has(chave);
    const esmaecido = vizinhanca.ativo
      ? !emFocoVizinhanca
      : correspondenciaFiltro.ativo;

    if (esmaecido) {
      nosEsmaecidos.add(chave);
    }

    const corEfetiva =
      mapaDestino.cor ??
      (link.objetivoId !== null
        ? (coresEfetivasPorObjetivo.get(link.objetivoId) ?? null)
        : null);

    nodes.push({
      id: chave,
      type: TIPO_NO_GRAFO,
      position: resolverPosicao(chave),
      selected: selecionado,
      zIndex: selecionado ? 30 : emFocoVizinhanca ? 20 : 10,
      initialWidth: LARGURA_CAIXA_NO_GRAFO,
      initialHeight: DIAMETRO_ALVO_LINK_MAPA + ALTURA_ROTULO_NO_GRAFO,
      data: {
        tipoItem: 'linkMapa',
        entidadeId: link.id,
        chaveNo: chave,
        titulo,
        subtitulo: `Mapa · ${resumo.percentual}%`,
        percentual: resumo.percentual,
        corEfetiva,
        iconeDataUrl: null,
        iconeMapa: mapaDestino.icone,
        concluido,
        pausado: false,
        atrasado: false,
        bloqueado: false,
        prioridadeAlta: false,
        recolhido: false,
        quantidadeSubarvoreOculta: 0,
        marcoRecente: false,
        selecionado,
        modoSelecaoMultipla,
        emFocoVizinhanca,
        esmaecido,
        correspondeFiltro: false,
        raioVisual: RAIO_VISUAL_LINK_MAPA,
        diametroAlvo: DIAMETRO_ALVO_LINK_MAPA,
        modoAnimacao,
        ariaLabel: construirAriaLabelNoGrafo({
          tipoItem: 'linkMapa',
          titulo,
          percentual: resumo.percentual,
          concluido,
          pausado: false,
          atrasado: false,
          bloqueado: false,
          prioridadeAlta: false,
        }),
        aoSelecionar: aoSelecionarNo,
        aoAbrirMapa: aoAbrirMapaVinculado
          ? () => aoAbrirMapaVinculado(mapaDestino.id)
          : undefined,
      },
    });
  }

  const obstaculosPorId = new Map<string, ObstaculoArestaGrafo>();
  const obstaculosGrafo: ObstaculoArestaGrafo[] = [];
  for (const no of nodes) {
    const obstaculo: ObstaculoArestaGrafo = {
      id: no.id,
      x: no.position.x + LARGURA_CAIXA_NO_GRAFO / 2,
      y: no.position.y + no.data.diametroAlvo / 2,
      raio: no.data.raioVisual,
    };
    obstaculosPorId.set(no.id, obstaculo);
    obstaculosGrafo.push(obstaculo);
  }

  const edges: ArestaGrafoFlow[] = topologia.arestasLayout.map((aresta) => {
    const selecionadaAresta = aresta.id === arestaSelecionadaId;
    const emFoco =
      selecionadaAresta ||
      (vizinhanca.ativo && vizinhanca.arestasEmFoco.has(aresta.id));
    const esmaecida =
      !selecionadaAresta &&
      (vizinhanca.ativo
        ? !emFoco
        : correspondenciaFiltro.ativo &&
          (nosEsmaecidos.has(aresta.origem) ||
            nosEsmaecidos.has(aresta.destino)));

    const raioOrigem =
      topologia.raioVisualPorChave.get(aresta.origem) ?? RAIO_VISUAL_TAREFA;
    const raioDestino =
      topologia.raioVisualPorChave.get(aresta.destino) ?? RAIO_VISUAL_TAREFA;

    if (aresta.tipo === 'dependencia') {
      let ativa = true;
      if (aresta.tipoOrigem === 'objetivo') {
        const preReq = objetivosPorId.get(aresta.entidadeOrigemId);
        ativa = preReq !== undefined && preReq.status !== 'concluido';
      } else if (aresta.tipoOrigem === 'tarefa') {
        const preReq = tarefasPorId.get(aresta.entidadeOrigemId);
        ativa = preReq !== undefined && preReq.status !== 'feita';
      }

      const cor = selecionadaAresta
        ? 'var(--focus)'
        : ativa
          ? 'var(--priority-icon)'
          : 'var(--done-icon)';
      const opacidade = esmaecida
        ? 0.14
        : selecionadaAresta || emFoco
          ? 1
          : ativa
            ? 0.9
            : 0.45;

      const obsOrigem = obstaculosPorId.get(aresta.origem);
      const obsDestino = obstaculosPorId.get(aresta.destino);
      const curvatura =
        obsOrigem && obsDestino
          ? calcularCurvaturaArestaDependencia({
              origem: obsOrigem,
              destino: obsDestino,
              obstaculos: obstaculosGrafo,
            })
          : undefined;

      return {
        id: aresta.id,
        type: TIPO_ARESTA_GRAFO,
        source: aresta.origem,
        sourceHandle: HANDLE_GRAFO_ORIGEM,
        target: aresta.destino,
        targetHandle: HANDLE_GRAFO_DESTINO,
        selected: selecionadaAresta,
        zIndex: selecionadaAresta ? 12 : emFoco ? 8 : 1,
        interactionWidth: 20,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: cor,
          width: 15,
          height: 15,
        },
        style: {
          stroke: cor,
          strokeWidth: selecionadaAresta ? 2.25 : emFoco ? 2 : 1.5,
          strokeDasharray: '6 5',
          opacity: opacidade,
        },
        data: {
          tipoRelacao: 'dependencia',
          raioOrigem,
          raioDestino,
          curvatura,
          emFoco,
          esmaecida,
          ativa,
        },
      };
    }

    let corHierarquia: CorCategoria | null = null;
    if (aresta.tipoDestino === 'objetivo') {
      corHierarquia =
        coresEfetivasPorObjetivo.get(aresta.entidadeDestinoId) ?? null;
    } else if (aresta.tipoOrigem === 'objetivo') {
      corHierarquia =
        coresEfetivasPorObjetivo.get(aresta.entidadeOrigemId) ?? null;
    }
    if (aresta.tipoDestino === 'linkMapa') {
      const link = linksPorId.get(aresta.entidadeDestinoId);
      const mapaDest = link ? mapasPorId.get(link.mapaDestinoId) : undefined;
      if (mapaDest?.cor) {
        corHierarquia = mapaDest.cor;
      }
    }

    const corLinha = selecionadaAresta
      ? 'var(--focus)'
      : emFoco
        ? corHierarquia
          ? corArestaHierarquia(corHierarquia)
          : 'var(--text-2)'
        : corArestaHierarquia(corHierarquia);

    return {
      id: aresta.id,
      type: TIPO_ARESTA_GRAFO,
      source: aresta.origem,
      sourceHandle: HANDLE_GRAFO_ORIGEM,
      target: aresta.destino,
      targetHandle: HANDLE_GRAFO_DESTINO,
      selected: selecionadaAresta,
      zIndex: selecionadaAresta ? 12 : emFoco ? 6 : 0,
      interactionWidth: 20,
      style: {
        stroke: corLinha,
        strokeWidth: selecionadaAresta ? 2.25 : emFoco ? 2 : 1.5,
        opacity: esmaecida ? 0.14 : selecionadaAresta || emFoco ? 1 : 0.78,
      },
      data: {
        tipoRelacao: 'hierarquia',
        raioOrigem,
        raioDestino,
        emFoco,
        esmaecida,
        ativa: true,
      },
    };
  });

  return { nodes, edges };
}
