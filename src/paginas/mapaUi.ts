import { classificarNosSelecionados } from '../componentes/adaptadorMapa';
import { chaveNoLinkMapa } from '../dominio/linksMapas';
import { chaveNoObjetivo, chaveNoTarefa } from '../dominio/mapa';

export type PainelAuxiliarMapa =
  | 'nenhum'
  | 'formulario'
  | 'formulario-link'
  | 'resumo';

export type ModoVisualizacaoMapa = 'cards' | 'grafo';

export interface EstadoUiMapa {
  readonly modoVisualizacao: ModoVisualizacaoMapa;
  readonly painel: PainelAuxiliarMapa;
  readonly modoSelecaoMultipla: boolean;
  readonly painelLoteAberto: boolean;
  readonly nosSelecionados: ReadonlySet<string>;
  readonly arestaSelecionadaId: string | null;
  readonly erroDistribuicaoPainel: string | null;
  readonly erroConexaoCanvas: string | null;
}

export interface AlteracaoSelecaoNo {
  readonly id: string;
  readonly selected: boolean;
}

export type AcaoUiMapa =
  | {
      readonly type: 'DEFINIR_MODO_VISUALIZACAO';
      readonly modo: ModoVisualizacaoMapa;
    }
  | { readonly type: 'ABRIR_FORMULARIO' }
  | { readonly type: 'FECHAR_FORMULARIO' }
  | { readonly type: 'ABRIR_FORMULARIO_LINK' }
  | { readonly type: 'FECHAR_FORMULARIO_LINK' }
  | { readonly type: 'ALTERNAR_RESUMO' }
  | { readonly type: 'FECHAR_RESUMO' }
  | { readonly type: 'ALTERNAR_MODO_SELECAO'; readonly abrirPainel?: boolean }
  | { readonly type: 'ABRIR_PAINEL_LOTE' }
  | { readonly type: 'OCULTAR_PAINEL_LOTE' }
  | {
      readonly type: 'SELECIONAR_CHAVE';
      readonly chaveNo: string;
      readonly alternarMultiplo: boolean;
      readonly abrirPainelLoteSeMultiplo?: boolean;
    }
  | { readonly type: 'ALTERNAR_CHAVE'; readonly chaveNo: string }
  | {
      readonly type: 'FOCAR_OBJETIVO';
      readonly objetivoId: string;
      readonly erroDistribuicao?: string | null;
    }
  | { readonly type: 'SELECIONAR_NOVA_TAREFA'; readonly tarefaId: string }
  | { readonly type: 'SELECIONAR_NOVO_LINK_MAPA'; readonly linkId: string }
  | {
      readonly type: 'SINCRONIZAR_SELECAO_CANVAS';
      readonly alteracoes: readonly AlteracaoSelecaoNo[];
    }
  | { readonly type: 'LIMPAR_SELECAO' }
  | { readonly type: 'FECHAR_LOTE' }
  | { readonly type: 'CLICAR_FUNDO' }
  | {
      readonly type: 'REMOVER_CHAVES_SELECIONADAS';
      readonly chaves: readonly string[];
    }
  | {
      readonly type: 'DEFINIR_ARESTA_SELECIONADA';
      readonly arestaId: string | null;
    }
  | {
      readonly type: 'SINCRONIZAR_SELECAO_ARESTAS';
      readonly alteracoes: readonly AlteracaoSelecaoNo[];
    }
  | { readonly type: 'DEFINIR_ERRO_CONEXAO'; readonly erro: string | null }
  | { readonly type: 'LIMPAR_ERRO_DISTRIBUICAO' }
  | { readonly type: 'LIMPAR_ERROS_TEMPORARIOS' }
  | {
      readonly type: 'PODAR_SELECAO_INVALIDA';
      readonly chavesNosVisiveis: ReadonlySet<string>;
      readonly idsArestasValidas: ReadonlySet<string>;
    };

export interface PainelAtivoMapa {
  readonly mostrarPainelLote: boolean;
  readonly mostrarBarraSelecaoMovel: boolean;
  readonly objetivoSelecionadoId: string | null;
  readonly tarefaSelecionadaId: string | null;
  readonly linkMapaSelecionadoId: string | null;
}

export function criarEstadoUiMapa(
  objetivoInicialId?: string | null,
): EstadoUiMapa {
  return {
    modoVisualizacao: 'cards',
    painel: 'nenhum',
    modoSelecaoMultipla: false,
    painelLoteAberto: false,
    nosSelecionados: objetivoInicialId
      ? new Set([chaveNoObjetivo(objetivoInicialId)])
      : new Set(),
    arestaSelecionadaId: null,
    erroDistribuicaoPainel: null,
    erroConexaoCanvas: null,
  };
}

function alternarNoConjunto(
  atual: ReadonlySet<string>,
  chaveNo: string,
): Set<string> {
  const proximo = new Set(atual);
  if (proximo.has(chaveNo)) {
    proximo.delete(chaveNo);
  } else {
    proximo.add(chaveNo);
  }
  return proximo;
}

export function mapaUiReducer(
  estado: EstadoUiMapa,
  acao: AcaoUiMapa,
): EstadoUiMapa {
  switch (acao.type) {
    case 'DEFINIR_MODO_VISUALIZACAO': {
      if (estado.modoVisualizacao === acao.modo) {
        return estado;
      }
      return {
        ...estado,
        modoVisualizacao: acao.modo,
        arestaSelecionadaId: null,
        erroDistribuicaoPainel: null,
        erroConexaoCanvas: null,
      };
    }

    case 'ABRIR_FORMULARIO':
      return {
        modoVisualizacao: estado.modoVisualizacao,
        painel: 'formulario',
        modoSelecaoMultipla: false,
        painelLoteAberto: false,
        nosSelecionados: new Set(),
        arestaSelecionadaId: null,
        erroDistribuicaoPainel: null,
        erroConexaoCanvas: null,
      };

    case 'FECHAR_FORMULARIO':
      return estado.painel === 'formulario'
        ? { ...estado, painel: 'nenhum' }
        : estado;

    case 'ABRIR_FORMULARIO_LINK':
      return {
        modoVisualizacao: estado.modoVisualizacao,
        painel: 'formulario-link',
        modoSelecaoMultipla: false,
        painelLoteAberto: false,
        nosSelecionados: new Set(),
        arestaSelecionadaId: null,
        erroDistribuicaoPainel: null,
        erroConexaoCanvas: null,
      };

    case 'FECHAR_FORMULARIO_LINK':
      return estado.painel === 'formulario-link'
        ? { ...estado, painel: 'nenhum' }
        : estado;

    case 'ALTERNAR_RESUMO':
      return {
        modoVisualizacao: estado.modoVisualizacao,
        painel: estado.painel === 'resumo' ? 'nenhum' : 'resumo',
        modoSelecaoMultipla: false,
        painelLoteAberto: false,
        nosSelecionados: new Set(),
        arestaSelecionadaId: null,
        erroDistribuicaoPainel: null,
        erroConexaoCanvas: null,
      };

    case 'FECHAR_RESUMO':
      return estado.painel === 'resumo'
        ? { ...estado, painel: 'nenhum' }
        : estado;

    case 'ALTERNAR_MODO_SELECAO':
      if (estado.modoSelecaoMultipla) {
        return {
          modoVisualizacao: estado.modoVisualizacao,
          painel: 'nenhum',
          modoSelecaoMultipla: false,
          painelLoteAberto: false,
          nosSelecionados: new Set(),
          arestaSelecionadaId: null,
          erroDistribuicaoPainel: null,
          erroConexaoCanvas: null,
        };
      }
      return {
        modoVisualizacao: estado.modoVisualizacao,
        painel: 'nenhum',
        modoSelecaoMultipla: true,
        painelLoteAberto: acao.abrirPainel ?? true,
        nosSelecionados: estado.nosSelecionados,
        arestaSelecionadaId: null,
        erroDistribuicaoPainel: null,
        erroConexaoCanvas: null,
      };

    case 'ABRIR_PAINEL_LOTE':
      return {
        ...estado,
        painel: 'nenhum',
        modoSelecaoMultipla: true,
        painelLoteAberto: true,
        arestaSelecionadaId: null,
        erroDistribuicaoPainel: null,
        erroConexaoCanvas: null,
      };

    case 'OCULTAR_PAINEL_LOTE':
      return estado.painelLoteAberto
        ? {
            ...estado,
            painelLoteAberto: false,
            erroDistribuicaoPainel: null,
          }
        : estado;

    case 'ALTERNAR_CHAVE': {
      const proximoConjunto = alternarNoConjunto(
        estado.nosSelecionados,
        acao.chaveNo,
      );
      return {
        modoVisualizacao: estado.modoVisualizacao,
        painel: 'nenhum',
        modoSelecaoMultipla: estado.modoSelecaoMultipla,
        painelLoteAberto: estado.painelLoteAberto,
        nosSelecionados: proximoConjunto,
        arestaSelecionadaId: null,
        erroDistribuicaoPainel: null,
        erroConexaoCanvas: null,
      };
    }

    case 'SELECIONAR_CHAVE': {
      const emModoMultiplo =
        acao.alternarMultiplo || estado.modoSelecaoMultipla;
      const proximoConjunto = emModoMultiplo
        ? alternarNoConjunto(estado.nosSelecionados, acao.chaveNo)
        : new Set([acao.chaveNo]);
      const abrirPainelPorMultiplo =
        acao.alternarMultiplo &&
        acao.abrirPainelLoteSeMultiplo !== false &&
        proximoConjunto.size >= 2;
      return {
        modoVisualizacao: estado.modoVisualizacao,
        painel: 'nenhum',
        modoSelecaoMultipla: estado.modoSelecaoMultipla,
        painelLoteAberto: emModoMultiplo
          ? estado.painelLoteAberto || abrirPainelPorMultiplo
          : false,
        nosSelecionados: proximoConjunto,
        arestaSelecionadaId: null,
        erroDistribuicaoPainel: null,
        erroConexaoCanvas: null,
      };
    }

    case 'FOCAR_OBJETIVO':
      return {
        modoVisualizacao: estado.modoVisualizacao,
        painel: 'nenhum',
        modoSelecaoMultipla: false,
        painelLoteAberto: false,
        nosSelecionados: new Set([chaveNoObjetivo(acao.objetivoId)]),
        arestaSelecionadaId: null,
        erroDistribuicaoPainel: acao.erroDistribuicao ?? null,
        erroConexaoCanvas: null,
      };

    case 'SELECIONAR_NOVA_TAREFA':
      return {
        modoVisualizacao: estado.modoVisualizacao,
        painel: 'nenhum',
        modoSelecaoMultipla: false,
        painelLoteAberto: false,
        nosSelecionados: new Set([chaveNoTarefa(acao.tarefaId)]),
        arestaSelecionadaId: null,
        erroDistribuicaoPainel: null,
        erroConexaoCanvas: null,
      };

    case 'SELECIONAR_NOVO_LINK_MAPA':
      return {
        modoVisualizacao: estado.modoVisualizacao,
        painel: 'nenhum',
        modoSelecaoMultipla: false,
        painelLoteAberto: false,
        nosSelecionados: new Set([chaveNoLinkMapa(acao.linkId)]),
        arestaSelecionadaId: null,
        erroDistribuicaoPainel: null,
        erroConexaoCanvas: null,
      };

    case 'SINCRONIZAR_SELECAO_CANVAS': {
      if (acao.alteracoes.length === 0) {
        return estado;
      }

      const selecionouAlgum = acao.alteracoes.some((item) => item.selected);
      const proximoConjunto = new Set(estado.nosSelecionados);
      let mudouSelecao = false;

      for (const mudanca of acao.alteracoes) {
        if (mudanca.selected && !proximoConjunto.has(mudanca.id)) {
          proximoConjunto.add(mudanca.id);
          mudouSelecao = true;
        } else if (!mudanca.selected && proximoConjunto.has(mudanca.id)) {
          proximoConjunto.delete(mudanca.id);
          mudouSelecao = true;
        }
      }

      if (!mudouSelecao && !selecionouAlgum) {
        return estado;
      }

      const proximoPainelLoteAberto = estado.modoSelecaoMultipla
        ? estado.painelLoteAberto
        : proximoConjunto.size >= 2;

      return {
        ...estado,
        ...(selecionouAlgum
          ? {
              painel: 'nenhum' as const,
              arestaSelecionadaId: null,
              erroDistribuicaoPainel: null,
              erroConexaoCanvas: null,
            }
          : {}),
        painelLoteAberto: proximoPainelLoteAberto,
        nosSelecionados: mudouSelecao ? proximoConjunto : estado.nosSelecionados,
      };
    }

    case 'LIMPAR_SELECAO':
      return {
        ...estado,
        painelLoteAberto: estado.modoSelecaoMultipla
          ? estado.painelLoteAberto
          : false,
        nosSelecionados: new Set(),
        erroDistribuicaoPainel: null,
      };

    case 'FECHAR_LOTE':
      return {
        ...estado,
        modoSelecaoMultipla: false,
        painelLoteAberto: false,
        nosSelecionados: new Set(),
        erroDistribuicaoPainel: null,
      };

    case 'CLICAR_FUNDO':
      if (estado.modoSelecaoMultipla && !estado.painelLoteAberto) {
        return {
          ...estado,
          arestaSelecionadaId: null,
          erroDistribuicaoPainel: null,
          erroConexaoCanvas: null,
        };
      }
      return {
        ...estado,
        painelLoteAberto: estado.modoSelecaoMultipla
          ? estado.painelLoteAberto
          : false,
        nosSelecionados: new Set(),
        arestaSelecionadaId: null,
        erroDistribuicaoPainel: null,
        erroConexaoCanvas: null,
      };

    case 'REMOVER_CHAVES_SELECIONADAS': {
      if (acao.chaves.length === 0 || estado.nosSelecionados.size === 0) {
        return estado;
      }
      const removidas = new Set(acao.chaves);
      const proximo = new Set<string>();
      let mudou = false;
      for (const chave of estado.nosSelecionados) {
        if (removidas.has(chave)) {
          mudou = true;
        } else {
          proximo.add(chave);
        }
      }
      if (!mudou) {
        return estado;
      }
      return {
        ...estado,
        painelLoteAberto: estado.modoSelecaoMultipla
          ? estado.painelLoteAberto
          : proximo.size >= 2 && estado.painelLoteAberto,
        nosSelecionados: proximo,
      };
    }

    case 'DEFINIR_ARESTA_SELECIONADA':
      return estado.arestaSelecionadaId === acao.arestaId
        ? estado
        : { ...estado, arestaSelecionadaId: acao.arestaId };

    case 'SINCRONIZAR_SELECAO_ARESTAS': {
      let proxima = estado.arestaSelecionadaId;
      for (const selecao of acao.alteracoes) {
        if (selecao.selected) {
          proxima = selecao.id;
        } else if (proxima === selecao.id) {
          proxima = null;
        }
      }
      return proxima === estado.arestaSelecionadaId
        ? estado
        : { ...estado, arestaSelecionadaId: proxima };
    }

    case 'DEFINIR_ERRO_CONEXAO':
      return estado.erroConexaoCanvas === acao.erro
        ? estado
        : { ...estado, erroConexaoCanvas: acao.erro };

    case 'LIMPAR_ERRO_DISTRIBUICAO':
      return estado.erroDistribuicaoPainel === null
        ? estado
        : { ...estado, erroDistribuicaoPainel: null };

    case 'LIMPAR_ERROS_TEMPORARIOS':
      if (
        estado.erroConexaoCanvas === null &&
        estado.erroDistribuicaoPainel === null
      ) {
        return estado;
      }
      return {
        ...estado,
        erroConexaoCanvas: null,
        erroDistribuicaoPainel: null,
      };

    case 'PODAR_SELECAO_INVALIDA':
      return podarEstadoUiMapa(
        estado,
        acao.chavesNosVisiveis,
        acao.idsArestasValidas,
      );
  }
}

export function podarEstadoUiMapa(
  estado: EstadoUiMapa,
  chavesNosVisiveis: ReadonlySet<string>,
  idsArestasValidas: ReadonlySet<string>,
): EstadoUiMapa {
  let mudouNos = false;
  const proximosNos = new Set<string>();
  for (const chave of estado.nosSelecionados) {
    if (chavesNosVisiveis.has(chave)) {
      proximosNos.add(chave);
    } else {
      mudouNos = true;
    }
  }

  const proximaAresta =
    estado.arestaSelecionadaId !== null &&
    idsArestasValidas.has(estado.arestaSelecionadaId)
      ? estado.arestaSelecionadaId
      : null;
  const mudouAresta = proximaAresta !== estado.arestaSelecionadaId;

  if (!mudouNos && !mudouAresta) {
    return estado;
  }

  const proximoPainelLoteAberto = estado.modoSelecaoMultipla
    ? estado.painelLoteAberto
    : proximosNos.size >= 2
      ? estado.painelLoteAberto
      : false;

  return {
    ...estado,
    nosSelecionados: mudouNos ? proximosNos : estado.nosSelecionados,
    arestaSelecionadaId: proximaAresta,
    painelLoteAberto: proximoPainelLoteAberto,
  };
}

export function derivarPainelAtivoMapa(ui: EstadoUiMapa): PainelAtivoMapa {
  const emSelecaoLote = ui.modoSelecaoMultipla || ui.nosSelecionados.size >= 2;
  if (emSelecaoLote) {
    return {
      mostrarPainelLote: ui.painelLoteAberto,
      mostrarBarraSelecaoMovel: !ui.painelLoteAberto,
      objetivoSelecionadoId: null,
      tarefaSelecionadaId: null,
      linkMapaSelecionadoId: null,
    };
  }

  const classificada = classificarNosSelecionados(ui.nosSelecionados);
  const objetivoSelecionadoId =
    classificada.objetivoIds.length === 1 &&
    classificada.tarefaIds.length === 0 &&
    classificada.linkMapaIds.length === 0
      ? (classificada.objetivoIds[0] ?? null)
      : null;
  const tarefaSelecionadaId =
    classificada.tarefaIds.length === 1 &&
    classificada.objetivoIds.length === 0 &&
    classificada.linkMapaIds.length === 0
      ? (classificada.tarefaIds[0] ?? null)
      : null;
  const linkMapaSelecionadoId =
    classificada.linkMapaIds.length === 1 &&
    classificada.objetivoIds.length === 0 &&
    classificada.tarefaIds.length === 0
      ? (classificada.linkMapaIds[0] ?? null)
      : null;

  return {
    mostrarPainelLote: false,
    mostrarBarraSelecaoMovel: false,
    objetivoSelecionadoId,
    tarefaSelecionadaId,
    linkMapaSelecionadoId,
  };
}
