import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  ControlButton,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useReactFlow,
  type Connection,
  type EdgeTypes,
  type IsValidConnection,
  type NodeTypes,
  type OnConnect,
  type OnConnectEnd,
  type OnConnectStart,
  type OnEdgesChange,
  type OnEdgesDelete,
  type OnNodeDrag,
  type OnNodesChange,
} from '@xyflow/react';
import {
  BookOpen,
  CheckCircle2,
  CheckSquare,
  FolderSymlink,
  LayoutGrid,
  ListOrdered,
  Maximize2,
  Plus,
  RefreshCw,
  SquareStack,
  Target,
  Unlink,
  Waypoints,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  calcularPosicoesBaseDeTopologiaSerializada,
  construirElementosGrafoMapa,
  DIAMETRO_ALVO_TAREFA,
  LARGURA_CAIXA_NO_GRAFO,
  serializarTopologiaGrafoMapa,
  TIPO_ARESTA_GRAFO,
  TIPO_NO_GRAFO,
  type ArestaGrafoFlow,
  type NoGrafoFlow,
} from '../componentes/adaptadorGrafoMapa';
import {
  construirElementosMapa,
  extrairDependenciaDaAresta,
  extrairFilhoIdDaArestaHierarquia,
  extrairLinkMapaIdDaAresta,
  extrairTarefaIdDaAresta,
  interpretarConexaoHierarquia,
  interpretarConexaoLinkMapaObjetivo,
  interpretarConexaoTarefaObjetivo,
  ordenarChavesPorDistanciaDaOrigem,
  type ArestaMapaFlow,
  type DimensaoNoMapa,
  type NoMapa,
  type TransicaoRecolhimentoNo,
} from '../componentes/adaptadorMapa';
import { ArestaGrafoMapa } from '../componentes/ArestaGrafoMapa';
import { ArestaMapa, TIPO_ARESTA_MAPA } from '../componentes/ArestaMapa';
import { ehCampoEditavel } from '../componentes/atalhosTeclado';
import { FiltroTagsPopover } from '../componentes/BarraFiltroTags';
import { Celebracao } from '../componentes/Celebracao';
import {
  CONSULTA_MOBILE_MD,
  CONSULTA_MOBILE_SM,
  CONSULTA_PONTEIRO_TOQUE,
  useMediaQuery,
} from '../componentes/useMediaQuery';
import { usePrefereMovimentoReduzido } from '../componentes/usePrefereMovimentoReduzido';
import { FormularioLinkMapa } from '../componentes/FormularioLinkMapa';
import {
  FormularioObjetivo,
  type DadosFormularioObjetivo,
} from '../componentes/FormularioObjetivo';
import { IconeMapaVisual } from '../componentes/IconeMapaVisual';
import {
  mensagemFalhaConexaoTarefa,
  mensagemFalhaHierarquiaObjetivo,
  mensagemFalhaLinkMapa,
} from '../componentes/mensagensConexao';
import { mensagemFalhaReplanejamento } from '../componentes/mensagensReplanejamento';
import { NoGrafoMapa } from '../componentes/NoGrafoMapa';
import { NoLinkMapa } from '../componentes/NoLinkMapa';
import { NoObjetivo } from '../componentes/NoObjetivo';
import { NoTarefa } from '../componentes/NoTarefa';
import { PainelLinkMapa } from '../componentes/PainelLinkMapa';
import {
  PainelObjetivo,
  type DadosEdicaoObjetivo,
} from '../componentes/PainelObjetivo';
import { PainelResumo } from '../componentes/PainelResumo';
import { PainelSelecaoLote } from '../componentes/PainelSelecaoLote';
import { PainelTarefa } from '../componentes/PainelTarefa';
import { PARAM_TRILHA_MAPA, rotaMapa } from '../componentes/rotasMapa';
import { TrilhaNavegacaoMapa } from '../componentes/TrilhaNavegacaoMapa';
import { resolverModoAnimacao } from '../dominio/conquistas';
import { formatarDataLocal } from '../dominio/datas';
import {
  calcularImpactoExclusao,
  contribuicaoDaTarefa,
  progressoAgregado,
  ritmoNecessario,
} from '../dominio/hierarquia';
import { contarTarefasPendentesPorDiaNosMapas } from '../dominio/limiteDiario';
import {
  avancarTrilhaMapa,
  calcularResumoSeguroMapa,
  chaveNoLinkMapa,
  construirTrilhaNavegacao,
  decodificarTrilhaQuery,
} from '../dominio/linksMapas';
import {
  calcularVisibilidadeMapa,
  chaveNoObjetivo,
  chaveNoTarefa,
  DIRECAO_LAYOUT_PADRAO,
  organizarPorDia,
} from '../dominio/mapa';
import { alocarTarefasDoDia } from '../dominio/prioridade';
import type { DirecaoLayoutMapa, PosicaoMapa } from '../dominio/tipos';
import { useAppEstado } from '../estado/contexto';
import {
  criarEstadoUiMapa,
  derivarPainelAtivoMapa,
  mapaUiReducer,
  podarEstadoUiMapa,
  type ModoVisualizacaoMapa,
} from './mapaUi';

type NoCanvasMapa = NoMapa | NoGrafoFlow;
type ArestaCanvasMapa = ArestaMapaFlow | ArestaGrafoFlow;

const POSICOES_GRAFO_VAZIAS: Readonly<Record<string, PosicaoMapa>> = {};

const nodeTypes: NodeTypes = {
  objetivo: NoObjetivo,
  tarefa: NoTarefa,
  linkMapa: NoLinkMapa,
  [TIPO_NO_GRAFO]: NoGrafoMapa,
};

const edgeTypes: EdgeTypes = {
  [TIPO_ARESTA_MAPA]: ArestaMapa,
  [TIPO_ARESTA_GRAFO]: ArestaGrafoMapa,
};

const TECLAS_APAGAR_ARESTA = ['Backspace', 'Delete'];
const TECLAS_SELECAO_MULTIPLA = ['Meta', 'Control'];
const DURACAO_SAIDA_RECOLHIMENTO_MS = 460;
const DURACAO_ENTRADA_RECOLHIMENTO_MS = 640;
const JANELA_BLOQUEIO_CLIQUE_TOQUE_MS = 400;

function ehEventoDeToque(evento: unknown): boolean {
  return (
    typeof evento === 'object' &&
    evento !== null &&
    ('touches' in evento || 'changedTouches' in evento)
  );
}

interface MapaProps {
  readonly aoAbrirComoUsar?: () => void;
  readonly painelExternoAberto?: boolean;
}

function CanvasMapa({ aoAbrirComoUsar, painelExternoAberto = false }: MapaProps) {
  const {
    estado,
    mapaAtivo,
    conteudoMapaAtivo,
    revisaoHistorico,
    feedback,
    avisoHistorico,
    criarObjetivo,
    editarObjetivo,
    definirPaiObjetivo,
    pausarObjetivo,
    retomarObjetivo,
    concluirObjetivo,
    excluirObjetivo,
    concluirTarefa,
    concluirTarefas,
    excluirTarefas,
    excluirItensEmLote,
    reabrirTarefa,
    adicionarLinkMapa,
    criarELinkarMapa,
    atualizarLinkMapa,
    removerLinksMapas,
    selecionarMapa,
    criarTarefaLivre,
    criarTarefaNoObjetivo,
    editarTituloTarefa,
    definirDataPlanejadaTarefa,
    definirLinkTarefa,
    definirIconeTarefa,
    definirPrioridadeTarefa,
    definirPrioridadeTarefas,
    conectarTarefaAoObjetivo,
    conectarTarefasAoObjetivo,
    desconectarTarefaDoObjetivo,
    desconectarTarefasDoObjetivo,
    moverNos,
    posicoesGrafoMapaAtivo,
    moverNosNoGrafo,
    reorganizarGrafo,
    organizarMapaPorDia,
    organizarObjetivoNoMapa,
    organizarSelecaoNoMapa,
    alternarRecolhimentoObjetivo,
    expandirObjetivosNoMapa,
    distribuirObjetivo,
    adicionarBloqueioTarefa,
    removerBloqueioTarefa,
    adicionarBloqueioObjetivo,
    removerBloqueioObjetivo,
    encadearTarefasDoObjetivo,
    limparEncadeamentoDoObjetivo,
    criarTag,
    atualizarTag,
    excluirTag,
    definirTagsTarefa,
    salvarReflexaoConquista,
    dispensarAvisoTarefa,
    dispensarMarco,
    dispensarCelebracao,
    dispensarAvisoHistorico,
  } = useAppEstado();
  const prefereMovimentoReduzido = usePrefereMovimentoReduzido();
  const ehMobileMd = useMediaQuery(CONSULTA_MOBILE_MD, false);
  const ehMobileSm = useMediaQuery(CONSULTA_MOBILE_SM, false);
  const ehToque = useMediaQuery(CONSULTA_PONTEIRO_TOQUE, false);
  const modoAnimacao = resolverModoAnimacao(
    estado.configuracoes.animacoes,
    prefereMovimentoReduzido,
  );
  const marcosRecentesIds = useMemo(
    () => new Set(feedback.marcos.map((marco) => marco.objetivoId)),
    [feedback.marcos],
  );
  const { fitView, screenToFlowPosition, zoomIn, zoomOut } = useReactFlow();
  const navegar = useNavigate();
  const duracaoTransicaoMapa = modoAnimacao === 'normal' ? 250 : 0;
  const [searchParams, setSearchParams] = useSearchParams();
  const hoje = formatarDataLocal(new Date());

  const trilhaAncestraisIds = useMemo(
    () => decodificarTrilhaQuery(searchParams.get(PARAM_TRILHA_MAPA)),
    [searchParams],
  );
  const trilhaNavegacao = useMemo(
    () =>
      mapaAtivo
        ? construirTrilhaNavegacao(
            estado.mapas,
            trilhaAncestraisIds,
            mapaAtivo.id,
          )
        : [],
    [estado.mapas, mapaAtivo, trilhaAncestraisIds],
  );

  const [ui, dispatchUi] = useReducer(mapaUiReducer, undefined, () => {
    const objetivoDaUrl = searchParams.get('objetivo');
    const objetivoValido =
      objetivoDaUrl &&
      conteudoMapaAtivo.objetivos.some((objetivo) => objetivo.id === objetivoDaUrl)
        ? objetivoDaUrl
        : null;
    return criarEstadoUiMapa(objetivoValido);
  });

  const formularioAberto = ui.painel === 'formulario';
  const formularioLinkAberto = ui.painel === 'formulario-link';
  const resumoAberto = ui.painel === 'resumo';
  const {
    modoVisualizacao,
    modoSelecaoMultipla,
    nosSelecionados,
    arestaSelecionadaId,
    erroDistribuicaoPainel,
    erroConexaoCanvas,
  } = ui;
  const emModoGrafo = modoVisualizacao === 'grafo';

  const expandirObjetivoEAncestraisRecolhidos = useCallback(
    (objetivoId: string, incluirProprio: boolean) => {
      const recolhidos = conteudoMapaAtivo.mapa.recolhidos;
      if (!recolhidos || recolhidos.length === 0) {
        return;
      }

      const recolhidosSet = new Set(recolhidos);
      const porId = new Map(conteudoMapaAtivo.objetivos.map((item) => [item.id, item]));
      const paraExpandir: string[] = [];
      const visitados = new Set<string>();
      let atualId: string | null = incluirProprio
        ? objetivoId
        : (porId.get(objetivoId)?.paiId ?? null);

      while (atualId !== null && !visitados.has(atualId)) {
        visitados.add(atualId);
        if (recolhidosSet.has(atualId)) {
          paraExpandir.push(atualId);
        }
        atualId = porId.get(atualId)?.paiId ?? null;
      }

      if (paraExpandir.length > 0) {
        expandirObjetivosNoMapa(paraExpandir);
      }
    },
    [conteudoMapaAtivo.mapa.recolhidos, conteudoMapaAtivo.objetivos, expandirObjetivosNoMapa],
  );

  const expandirAncestraisRecolhidos = useCallback(
    (objetivoId: string) => {
      expandirObjetivoEAncestraisRecolhidos(objetivoId, false);
    },
    [expandirObjetivoEAncestraisRecolhidos],
  );

  useEffect(() => {
    if (searchParams.has('objetivo')) {
      const objetivoDaUrl = searchParams.get('objetivo');
      if (objetivoDaUrl) {
        expandirAncestraisRecolhidos(objetivoDaUrl);
      }
      const proximos = new URLSearchParams(searchParams);
      proximos.delete('objetivo');
      setSearchParams(proximos, { replace: true });
    }
  }, [searchParams, setSearchParams, expandirAncestraisRecolhidos]);

  useEffect(() => {
    function impedirVoltarNoBackspace(evento: KeyboardEvent) {
      if (evento.key !== 'Backspace' || ehCampoEditavel(evento.target)) {
        return;
      }
      evento.preventDefault();
    }

    window.addEventListener('keydown', impedirVoltarNoBackspace);
    return () =>
      window.removeEventListener('keydown', impedirVoltarNoBackspace);
  }, []);

  const [posicoesArrasto, setPosicoesArrasto] = useState<
    Record<string, PosicaoMapa>
  >({});
  const [posicoesGrafoArrasto, setPosicoesGrafoArrasto] = useState<
    Record<string, PosicaoMapa>
  >({});
  const [dimensoesNos, setDimensoesNos] = useState<
    Record<string, DimensaoNoMapa>
  >({});
  const [filtroTagIdsBruto, setFiltroTagIdsBruto] = useState<string[]>([]);
  const filtroTagIds = useMemo(() => {
    if (filtroTagIdsBruto.length === 0) {
      return [];
    }
    const idsExistentes = new Set(estado.tags.map((tag) => tag.id));
    return filtroTagIdsBruto.filter((id) => idsExistentes.has(id));
  }, [estado.tags, filtroTagIdsBruto]);

  const alternarFiltroTag = useCallback((tagId: string) => {
    setFiltroTagIdsBruto((atual) =>
      atual.includes(tagId)
        ? atual.filter((id) => id !== tagId)
        : [...atual, tagId],
    );
  }, []);

  const limparFiltroTags = useCallback(() => {
    setFiltroTagIdsBruto([]);
  }, []);

  const aoExcluirTag = useCallback(
    (tagId: string) => {
      setFiltroTagIdsBruto((atual) => atual.filter((id) => id !== tagId));
      excluirTag(tagId);
    },
    [excluirTag],
  );
  const [transicoesRecolhimento, setTransicoesRecolhimento] = useState<
    ReadonlyMap<string, TransicaoRecolhimentoNo>
  >(() => new Map());
  const [revisaoMenuAdicionar, setRevisaoMenuAdicionar] = useState<
    number | null
  >(null);
  const menuAdicionarAberto = revisaoMenuAdicionar === revisaoHistorico;
  const fecharMenuAdicionar = useCallback(() => {
    setRevisaoMenuAdicionar(null);
  }, []);
  const alternarMenuAdicionar = useCallback(() => {
    if (menuAdicionarAberto) {
      setRevisaoMenuAdicionar(null);
      return;
    }
    dispensarAvisoHistorico();
    setRevisaoMenuAdicionar(revisaoHistorico);
  }, [menuAdicionarAberto, revisaoHistorico, dispensarAvisoHistorico]);
  const refMenuAdicionar = useRef<HTMLDivElement>(null);
  const refBotaoAdicionarMovel = useRef<HTMLButtonElement>(null);
  const refItemNovoObjetivo = useRef<HTMLButtonElement>(null);
  const refItemNovaTarefa = useRef<HTMLButtonElement>(null);
  const refItemLinkarMapa = useRef<HTMLButtonElement>(null);
  const refBotaoSelecionarVarios = useRef<HTMLButtonElement>(null);
  const refBotaoResumo = useRef<HTMLButtonElement>(null);
  const refBotaoAcoesSelecao = useRef<HTMLButtonElement>(null);
  const refFocarAcoesAoVoltar = useRef(false);
  const refFocoRetornoDock = useRef<
    'adicionar' | 'selecionar' | 'resumo' | null
  >(null);
  const refOrigemFormulario = useRef<'dock' | 'outro'>('outro');
  const refTarefaLivreDoDockId = useRef<string | null>(null);
  const refArrastoRecente = useRef(false);
  const refTimerArrasto = useRef<number | null>(null);

  const limparTimerArrasto = useCallback(() => {
    if (refTimerArrasto.current !== null) {
      window.clearTimeout(refTimerArrasto.current);
      refTimerArrasto.current = null;
    }
  }, []);

  const agendarLiberacaoCliqueAposArrasto = useCallback(
    (deToque: boolean) => {
      limparTimerArrasto();
      refTimerArrasto.current = window.setTimeout(
        () => {
          refArrastoRecente.current = false;
          refTimerArrasto.current = null;
        },
        deToque ? JANELA_BLOQUEIO_CLIQUE_TOQUE_MS : 0,
      );
    },
    [limparTimerArrasto],
  );

  useEffect(() => {
    return () => {
      limparTimerArrasto();
    };
  }, [limparTimerArrasto]);

  useEffect(() => {
    if (transicoesRecolhimento.size === 0) {
      return;
    }

    const duracao = Array.from(transicoesRecolhimento.values()).some(
      (item) => item.tipo === 'entrando',
    )
      ? DURACAO_ENTRADA_RECOLHIMENTO_MS
      : DURACAO_SAIDA_RECOLHIMENTO_MS;

    const timerId = window.setTimeout(() => {
      setTransicoesRecolhimento(new Map());
    }, duracao);

    return () => window.clearTimeout(timerId);
  }, [transicoesRecolhimento]);

  const agendarTransicoesRecolhimento = useCallback(
    (
      chaves: readonly string[],
      tipo: 'entrando' | 'saindo',
      origemId: string,
    ) => {
      if (modoAnimacao !== 'normal' || chaves.length === 0) {
        return;
      }

      const passoAtraso = tipo === 'entrando' ? 28 : 20;
      const limiteAtraso = tipo === 'entrando' ? 160 : 120;
      const posicoesReferencia = {
        ...organizarPorDia({
          objetivos: conteudoMapaAtivo.objetivos,
          tarefas: conteudoMapaAtivo.tarefas,
          linksMapas: conteudoMapaAtivo.linksMapas,
          direcoes: conteudoMapaAtivo.mapa.direcoes,
        }),
        ...conteudoMapaAtivo.mapa.posicoes,
      };
      const chavesOrdenadas = ordenarChavesPorDistanciaDaOrigem(
        chaves,
        origemId,
        posicoesReferencia,
        tipo === 'entrando' ? 'mais-perto-primeiro' : 'mais-longe-primeiro',
      );

      setTransicoesRecolhimento((atual) => {
        const proximo = new Map(atual);
        chavesOrdenadas.forEach((chave, indice) => {
          proximo.set(chave, {
            tipo,
            origemId,
            atrasoMs: Math.min(indice * passoAtraso, limiteAtraso),
          });
        });
        return proximo;
      });
    },
    [
      conteudoMapaAtivo.linksMapas,
      conteudoMapaAtivo.mapa.direcoes,
      conteudoMapaAtivo.mapa.posicoes,
      conteudoMapaAtivo.objetivos,
      conteudoMapaAtivo.tarefas,
      modoAnimacao,
    ],
  );

  const alternarChaveSelecionada = useCallback((chaveNo: string) => {
    dispatchUi({ type: 'ALTERNAR_CHAVE', chaveNo });
  }, []);

  const selecionarChave = useCallback(
    (chaveNo: string, alternarMultiplo: boolean) => {
      dispatchUi({
        type: 'SELECIONAR_CHAVE',
        chaveNo,
        alternarMultiplo,
        abrirPainelLoteSeMultiplo: !ehMobileSm,
      });
    },
    [ehMobileSm],
  );

  const selecionarObjetivo = useCallback(
    (objetivoId: string, alternarMultiplo: boolean) => {
      selecionarChave(chaveNoObjetivo(objetivoId), alternarMultiplo);
    },
    [selecionarChave],
  );

  const selecionarTarefa = useCallback(
    (tarefaId: string, alternarMultiplo: boolean) => {
      selecionarChave(chaveNoTarefa(tarefaId), alternarMultiplo);
    },
    [selecionarChave],
  );

  const selecionarLinkMapa = useCallback(
    (linkId: string, alternarMultiplo: boolean) => {
      selecionarChave(chaveNoLinkMapa(linkId), alternarMultiplo);
    },
    [selecionarChave],
  );

  const aoAbrirMapaVinculado = useCallback(
    (mapaDestinoId: string) => {
      if (!mapaAtivo || mapaDestinoId === mapaAtivo.id) {
        return;
      }
      if (!estado.mapas.some((mapa) => mapa.id === mapaDestinoId)) {
        return;
      }
      const proximosAncestrais = avancarTrilhaMapa(
        trilhaAncestraisIds,
        mapaAtivo.id,
        mapaDestinoId,
      );
      selecionarMapa(mapaDestinoId);
      navegar(rotaMapa(mapaDestinoId, null, proximosAncestrais));
    },
    [estado.mapas, mapaAtivo, navegar, selecionarMapa, trilhaAncestraisIds],
  );

  const aoDistribuirNoMapa = useCallback(
    (objetivoId: string) => {
      const resultado = distribuirObjetivo(objetivoId);
      if (resultado.ok) {
        setPosicoesArrasto({});
        dispatchUi({ type: 'LIMPAR_ERRO_DISTRIBUICAO' });
        return;
      }

      const objetivo = conteudoMapaAtivo.objetivos.find((item) => item.id === objetivoId);
      dispatchUi({
        type: 'FOCAR_OBJETIVO',
        objetivoId,
        erroDistribuicao: mensagemFalhaReplanejamento(
          objetivo?.titulo ?? 'este objetivo',
          resultado.motivo,
          resultado.violacoesLimite,
          'distribuir',
        ),
      });
    },
    [distribuirObjetivo, conteudoMapaAtivo.objetivos],
  );

  const aoDistribuirNoPainel = useCallback(
    (objetivoId: string) => {
      const resultado = distribuirObjetivo(objetivoId);
      if (resultado.ok) {
        setPosicoesArrasto({});
        dispatchUi({ type: 'LIMPAR_ERRO_DISTRIBUICAO' });
      }
      return resultado;
    },
    [distribuirObjetivo],
  );

  const aoCriarTarefaNoObjetivo = useCallback(
    (objetivoId: string) => {
      const novaTarefaId = criarTarefaNoObjetivo(objetivoId);
      dispatchUi({ type: 'SELECIONAR_NOVA_TAREFA', tarefaId: novaTarefaId });
    },
    [criarTarefaNoObjetivo],
  );

  const aoAlternarRecolhimento = useCallback(
    (objetivoId: string) => {
      const recolhidosAtuais = conteudoMapaAtivo.mapa.recolhidos ?? [];
      const jaRecolhido = recolhidosAtuais.includes(objetivoId);
      const visibilidadeAntes = calcularVisibilidadeMapa({
        objetivos: conteudoMapaAtivo.objetivos,
        tarefas: conteudoMapaAtivo.tarefas,
        linksMapas: conteudoMapaAtivo.linksMapas,
        recolhidos: recolhidosAtuais,
      });

      if (!jaRecolhido) {
        const visibilidadeDepois = calcularVisibilidadeMapa({
          objetivos: conteudoMapaAtivo.objetivos,
          tarefas: conteudoMapaAtivo.tarefas,
          linksMapas: conteudoMapaAtivo.linksMapas,
          recolhidos: [...recolhidosAtuais, objetivoId],
        });
        const chavesRecemOcultas = [
          ...Array.from(visibilidadeDepois.objetivosOcultos)
            .filter((id) => !visibilidadeAntes.objetivosOcultos.has(id))
            .map(chaveNoObjetivo),
          ...Array.from(visibilidadeDepois.tarefasOcultas)
            .filter((id) => !visibilidadeAntes.tarefasOcultas.has(id))
            .map(chaveNoTarefa),
          ...Array.from(visibilidadeDepois.linksMapasOcultos)
            .filter((id) => !visibilidadeAntes.linksMapasOcultos.has(id))
            .map(chaveNoLinkMapa),
        ];
        if (chavesRecemOcultas.length > 0) {
          agendarTransicoesRecolhimento(
            chavesRecemOcultas,
            'saindo',
            objetivoId,
          );
          dispatchUi({
            type: 'REMOVER_CHAVES_SELECIONADAS',
            chaves: chavesRecemOcultas,
          });
          if (arestaSelecionadaId) {
            const chavesOcultasSet = new Set(chavesRecemOcultas);
            const partes = arestaSelecionadaId
              .replace(/^(?:aresta|dep):/, '')
              .split('->');
            if (partes.some((chave) => chavesOcultasSet.has(chave))) {
              dispatchUi({
                type: 'DEFINIR_ARESTA_SELECIONADA',
                arestaId: null,
              });
            }
          }
        }
      } else {
        const visibilidadeDepois = calcularVisibilidadeMapa({
          objetivos: conteudoMapaAtivo.objetivos,
          tarefas: conteudoMapaAtivo.tarefas,
          linksMapas: conteudoMapaAtivo.linksMapas,
          recolhidos: recolhidosAtuais.filter((id) => id !== objetivoId),
        });
        const chavesRecemVisiveis = [
          ...Array.from(visibilidadeAntes.objetivosOcultos)
            .filter((id) => !visibilidadeDepois.objetivosOcultos.has(id))
            .map(chaveNoObjetivo),
          ...Array.from(visibilidadeAntes.tarefasOcultas)
            .filter((id) => !visibilidadeDepois.tarefasOcultas.has(id))
            .map(chaveNoTarefa),
          ...Array.from(visibilidadeAntes.linksMapasOcultos)
            .filter((id) => !visibilidadeDepois.linksMapasOcultos.has(id))
            .map(chaveNoLinkMapa),
        ];
        agendarTransicoesRecolhimento(
          chavesRecemVisiveis,
          'entrando',
          objetivoId,
        );
      }

      alternarRecolhimentoObjetivo(objetivoId);
    },
    [
      agendarTransicoesRecolhimento,
      alternarRecolhimentoObjetivo,
      arestaSelecionadaId,
      conteudoMapaAtivo.linksMapas,
      conteudoMapaAtivo.mapa.recolhidos,
      conteudoMapaAtivo.objetivos,
      conteudoMapaAtivo.tarefas,
    ],
  );

  const alocacaoDia = useMemo(
    () =>
      alocarTarefasDoDia({
        objetivos: conteudoMapaAtivo.objetivos,
        tarefas: conteudoMapaAtivo.tarefas,
        hoje,
        capacidadeDiaria: estado.configuracoes.limiteDiarioTarefas,
      }),
    [
      conteudoMapaAtivo.objetivos,
      conteudoMapaAtivo.tarefas,
      hoje,
      estado.configuracoes.limiteDiarioTarefas,
    ],
  );

  const chavesAtivasEstado = useMemo(() => {
    const chaves = new Set<string>();
    for (const objetivo of conteudoMapaAtivo.objetivos) {
      chaves.add(chaveNoObjetivo(objetivo.id));
    }
    for (const tarefa of conteudoMapaAtivo.tarefas) {
      chaves.add(chaveNoTarefa(tarefa.id));
    }
    for (const link of conteudoMapaAtivo.linksMapas) {
      chaves.add(chaveNoLinkMapa(link.id));
    }
    return chaves;
  }, [
    conteudoMapaAtivo.linksMapas,
    conteudoMapaAtivo.objetivos,
    conteudoMapaAtivo.tarefas,
  ]);

  const dimensoesNosAtivos = useMemo(() => {
    const filtradas: Record<string, DimensaoNoMapa> = {};
    for (const [chave, dimensao] of Object.entries(dimensoesNos)) {
      if (chavesAtivasEstado.has(chave)) {
        filtradas[chave] = dimensao;
      }
    }
    return filtradas;
  }, [dimensoesNos, chavesAtivasEstado]);

  const topologiaSerializadaGrafo = useMemo(
    () => (emModoGrafo ? serializarTopologiaGrafoMapa(estado) : ''),
    [emModoGrafo, estado],
  );

  const posicoesBaseGrafo = useMemo(
    () =>
      emModoGrafo && topologiaSerializadaGrafo.length > 0
        ? calcularPosicoesBaseDeTopologiaSerializada(topologiaSerializadaGrafo)
        : POSICOES_GRAFO_VAZIAS,
    [emModoGrafo, topologiaSerializadaGrafo],
  );

  const aoSelecionarNoGrafo = useCallback(
    (chaveNo: string, alternarMultiplo: boolean) => {
      fecharMenuAdicionar();
      selecionarChave(chaveNo, alternarMultiplo);
    },
    [fecharMenuAdicionar, selecionarChave],
  );

  const { nodes, edges } = useMemo<{
    readonly nodes: NoCanvasMapa[];
    readonly edges: ArestaCanvasMapa[];
  }>(() => {
    if (emModoGrafo) {
      return construirElementosGrafoMapa({
        estado,
        hoje,
        posicoesBase: posicoesBaseGrafo,
        posicoesManuais: posicoesGrafoMapaAtivo,
        posicoesArrasto: posicoesGrafoArrasto,
        nosSelecionados,
        modoSelecaoMultipla,
        arestaSelecionadaId,
        marcosRecentesIds,
        filtroTagIds,
        modoAnimacao,
        aoSelecionarNo: aoSelecionarNoGrafo,
        aoAbrirMapaVinculado,
        aoAlternarRecolhimentoObjetivo: aoAlternarRecolhimento,
      });
    }

    return construirElementosMapa({
      estado,
      hoje,
      alocacao: alocacaoDia,
      posicoesArrasto,
      dimensoesNos: dimensoesNosAtivos,
      nosSelecionados,
      modoSelecaoMultipla,
      arestaSelecionadaId,
      marcosRecentesIds,
      filtroTagIds,
      modoAnimacao,
      transicoesRecolhimento:
        modoAnimacao === 'normal' ? transicoesRecolhimento : undefined,
      aoSelecionarObjetivo: selecionarObjetivo,
      aoSelecionarTarefa: selecionarTarefa,
      aoSelecionarLinkMapa: selecionarLinkMapa,
      aoAbrirMapaVinculado,
      aoDistribuirObjetivo: aoDistribuirNoMapa,
      aoAdicionarTarefaNoObjetivo: aoCriarTarefaNoObjetivo,
      aoAlternarRecolhimentoObjetivo: aoAlternarRecolhimento,
    });
  }, [
    emModoGrafo,
    estado,
    hoje,
    posicoesBaseGrafo,
    posicoesGrafoMapaAtivo,
    posicoesGrafoArrasto,
    alocacaoDia,
    posicoesArrasto,
    dimensoesNosAtivos,
    nosSelecionados,
    modoSelecaoMultipla,
    arestaSelecionadaId,
    marcosRecentesIds,
    filtroTagIds,
    modoAnimacao,
    transicoesRecolhimento,
    aoSelecionarNoGrafo,
    selecionarObjetivo,
    selecionarTarefa,
    selecionarLinkMapa,
    aoAbrirMapaVinculado,
    aoDistribuirNoMapa,
    aoCriarTarefaNoObjetivo,
    aoAlternarRecolhimento,
  ]);

  const chavesNosVisiveis = useMemo(
    () =>
      new Set(
        nodes
          .filter((item) => item.selectable !== false)
          .map((item) => item.id),
      ),
    [nodes],
  );
  const idsArestasValidas = useMemo(
    () => new Set(edges.map((item) => item.id)),
    [edges],
  );
  const uiEfetivo = useMemo(
    () => podarEstadoUiMapa(ui, chavesNosVisiveis, idsArestasValidas),
    [ui, chavesNosVisiveis, idsArestasValidas],
  );
  const nosSelecionadosEfetivos = uiEfetivo.nosSelecionados;
  const arestaSelecionadaEfetiva = uiEfetivo.arestaSelecionadaId;

  useEffect(() => {
    if (searchParams.has('objetivo')) {
      return;
    }
    if (uiEfetivo !== ui) {
      dispatchUi({
        type: 'PODAR_SELECAO_INVALIDA',
        chavesNosVisiveis,
        idsArestasValidas,
      });
    }
  }, [searchParams, uiEfetivo, ui, chavesNosVisiveis, idsArestasValidas]);

  const revisaoHistoricoAnteriorRef = useRef(revisaoHistorico);
  useEffect(() => {
    if (revisaoHistoricoAnteriorRef.current === revisaoHistorico) {
      return;
    }
    revisaoHistoricoAnteriorRef.current = revisaoHistorico;
    dispatchUi({ type: 'LIMPAR_ERROS_TEMPORARIOS' });
  }, [revisaoHistorico]);

  const aoAlterarNos = useCallback<OnNodesChange<NoCanvasMapa>>(
    (changes) => {
      const alteracoesPosicao = changes.getByType('position');
      if (alteracoesPosicao.length > 0) {
        const atualizarArrasto = emModoGrafo
          ? setPosicoesGrafoArrasto
          : setPosicoesArrasto;
        atualizarArrasto((atual) => {
          let mudou = false;
          const proximo = { ...atual };

          for (const mudanca of alteracoesPosicao) {
            if (mudanca.dragging && mudanca.position) {
              refArrastoRecente.current = true;
              proximo[mudanca.id] = mudanca.position;
              mudou = true;
            } else if (!mudanca.dragging && mudanca.id in proximo) {
              delete proximo[mudanca.id];
              mudou = true;
            }
          }

          return mudou ? proximo : atual;
        });
      }

      if (!emModoGrafo) {
        const alteracoesDimensao = changes.getByType('dimensions');
        const alteracoesRemocao = changes.getByType('remove');
        if (alteracoesDimensao.length > 0 || alteracoesRemocao.length > 0) {
          setDimensoesNos((atual) => {
            let mudou = false;
            const proximo = { ...atual };

            for (const remocao of alteracoesRemocao) {
              if (remocao.id in proximo) {
                delete proximo[remocao.id];
                mudou = true;
              }
            }

            for (const mudanca of alteracoesDimensao) {
              const largura = mudanca.dimensions?.width;
              const altura = mudanca.dimensions?.height;
              if (
                typeof largura === 'number' &&
                Number.isFinite(largura) &&
                largura > 0 &&
                typeof altura === 'number' &&
                Number.isFinite(altura) &&
                altura > 0
              ) {
                const anterior = proximo[mudanca.id];
                if (
                  !anterior ||
                  anterior.largura !== largura ||
                  anterior.altura !== altura
                ) {
                  proximo[mudanca.id] = {
                    largura,
                    altura,
                  };
                  mudou = true;
                }
              }
            }

            return mudou ? proximo : atual;
          });
        }
      }

      const alteracoesSelecao = changes.getByType('select');
      if (alteracoesSelecao.length > 0) {
        dispatchUi({
          type: 'SINCRONIZAR_SELECAO_CANVAS',
          alteracoes: alteracoesSelecao,
        });
      }
    },
    [emModoGrafo],
  );

  const salvarPosicoesNos = useCallback(
    (nosMovidos: readonly NoCanvasMapa[], deToque = false) => {
      if (refArrastoRecente.current) {
        agendarLiberacaoCliqueAposArrasto(deToque);
      }

      if (nosMovidos.length === 0) {
        return;
      }

      const idsMovidos = new Set(nosMovidos.map((item) => item.id));
      const posicoesAtualizadas: Record<string, PosicaoMapa> = {};
      for (const item of nosMovidos) {
        posicoesAtualizadas[item.id] = {
          x: Math.round(item.position.x),
          y: Math.round(item.position.y),
        };
      }

      if (emModoGrafo) {
        setPosicoesGrafoArrasto((atual) => {
          let mudou = false;
          const proximo = { ...atual };
          for (const id of idsMovidos) {
            if (id in proximo) {
              delete proximo[id];
              mudou = true;
            }
          }
          return mudou ? proximo : atual;
        });

        moverNosNoGrafo(posicoesAtualizadas);
        return;
      }

      setPosicoesArrasto((atual) => {
        let mudou = false;
        const proximo = { ...atual };
        for (const id of idsMovidos) {
          if (id in proximo) {
            delete proximo[id];
            mudou = true;
          }
        }
        return mudou ? proximo : atual;
      });

      moverNos(posicoesAtualizadas);
    },
    [agendarLiberacaoCliqueAposArrasto, emModoGrafo, moverNos, moverNosNoGrafo],
  );

  const aoIniciarArrastoNo = useCallback<OnNodeDrag<NoCanvasMapa>>(() => {
    limparTimerArrasto();
    refArrastoRecente.current = true;
    fecharMenuAdicionar();
  }, [limparTimerArrasto, fecharMenuAdicionar]);

  const aoSoltarNo = useCallback<OnNodeDrag<NoCanvasMapa>>(
    (evento, no, nos) => {
      salvarPosicoesNos(nos.length > 0 ? nos : [no], ehEventoDeToque(evento));
    },
    [salvarPosicoesNos],
  );

  const aoSoltarSelecao = useCallback(
    (evento: React.MouseEvent, nos: NoCanvasMapa[]) => {
      salvarPosicoesNos(nos, ehEventoDeToque(evento));
    },
    [salvarPosicoesNos],
  );

  const aoIniciarConexao = useCallback<OnConnectStart>(() => {
    limparTimerArrasto();
    refArrastoRecente.current = true;
    fecharMenuAdicionar();
  }, [limparTimerArrasto, fecharMenuAdicionar]);

  const aoFinalizarConexao = useCallback<OnConnectEnd>(
    (evento) => {
      if (refArrastoRecente.current) {
        agendarLiberacaoCliqueAposArrasto(ehEventoDeToque(evento));
      }
    },
    [agendarLiberacaoCliqueAposArrasto],
  );

  const aoClicarNo = useCallback(
    (evento: React.MouseEvent, no: NoCanvasMapa) => {
      fecharMenuAdicionar();
      const alternarMultiplo =
        evento.ctrlKey || evento.metaKey || evento.shiftKey;
      selecionarChave(no.id, alternarMultiplo);
    },
    [selecionarChave, fecharMenuAdicionar],
  );

  const aoClicarFundo = useCallback(() => {
    refTarefaLivreDoDockId.current = null;
    fecharMenuAdicionar();
    dispatchUi({ type: 'CLICAR_FUNDO' });
  }, [fecharMenuAdicionar]);

  const aoAlterarArestas = useCallback<OnEdgesChange<ArestaCanvasMapa>>(
    (changes) => {
      const selecoes = changes.getByType('select');
      if (selecoes.length === 0) {
        return;
      }

      dispatchUi({
        type: 'SINCRONIZAR_SELECAO_ARESTAS',
        alteracoes: selecoes,
      });
    },
    [],
  );

  const ehConexaoValida = useCallback<IsValidConnection<ArestaCanvasMapa>>(
    (conexao: ArestaCanvasMapa | Connection) =>
      interpretarConexaoTarefaObjetivo(conexao.source, conexao.target) !==
        null ||
      interpretarConexaoLinkMapaObjetivo(conexao.source, conexao.target) !==
        null ||
      interpretarConexaoHierarquia(
        conexao.source,
        conexao.target,
        conexao.sourceHandle,
        conexao.targetHandle,
      ) !== null,
    [],
  );

  const aoConectarNoCanvas = useCallback<OnConnect>(
    (conexao) => {
      const interpretadaTarefa = interpretarConexaoTarefaObjetivo(
        conexao.source,
        conexao.target,
      );
      if (interpretadaTarefa) {
        const resultado = conectarTarefaAoObjetivo(
          interpretadaTarefa.tarefaId,
          interpretadaTarefa.objetivoId,
        );
        dispatchUi({
          type: 'DEFINIR_ERRO_CONEXAO',
          erro: resultado.ok ? null : mensagemFalhaConexaoTarefa(resultado.motivo),
        });
        return;
      }

      const interpretadaLinkMapa = interpretarConexaoLinkMapaObjetivo(
        conexao.source,
        conexao.target,
      );
      if (interpretadaLinkMapa) {
        const resultado = atualizarLinkMapa({
          linkId: interpretadaLinkMapa.linkId,
          objetivoId: interpretadaLinkMapa.objetivoId,
        });
        dispatchUi({
          type: 'DEFINIR_ERRO_CONEXAO',
          erro: resultado.ok ? null : mensagemFalhaLinkMapa(resultado.motivo),
        });
        return;
      }

      const interpretadaHierarquia = interpretarConexaoHierarquia(
        conexao.source,
        conexao.target,
        conexao.sourceHandle,
        conexao.targetHandle,
      );
      if (interpretadaHierarquia) {
        const resultado = definirPaiObjetivo(
          interpretadaHierarquia.filhoId,
          interpretadaHierarquia.paiId,
        );
        dispatchUi({
          type: 'DEFINIR_ERRO_CONEXAO',
          erro: resultado.ok
            ? null
            : mensagemFalhaHierarquiaObjetivo(resultado.motivo),
        });
      }
    },
    [atualizarLinkMapa, conectarTarefaAoObjetivo, definirPaiObjetivo],
  );

  const aoExcluirArestas = useCallback<OnEdgesDelete<ArestaCanvasMapa>>(
    (arestas) => {
      for (const aresta of arestas) {
        const dependencia = extrairDependenciaDaAresta(aresta);
        if (dependencia) {
          if (dependencia.tipo === 'tarefa') {
            removerBloqueioTarefa(
              dependencia.dependenteId,
              dependencia.preRequisitoId,
            );
          } else {
            removerBloqueioObjetivo(
              dependencia.dependenteId,
              dependencia.preRequisitoId,
            );
          }
          continue;
        }

        const tarefaId = extrairTarefaIdDaAresta(aresta);
        if (tarefaId) {
          const resultado = desconectarTarefaDoObjetivo(tarefaId);
          if (!resultado.ok) {
            dispatchUi({
              type: 'DEFINIR_ERRO_CONEXAO',
              erro: mensagemFalhaConexaoTarefa(resultado.motivo),
            });
            return;
          }
          continue;
        }

        const linkMapaId = extrairLinkMapaIdDaAresta(aresta);
        if (linkMapaId) {
          atualizarLinkMapa({ linkId: linkMapaId, objetivoId: null });
          continue;
        }

        const filhoId = extrairFilhoIdDaArestaHierarquia(aresta);
        if (filhoId) {
          definirPaiObjetivo(filhoId, null);
        }
      }

      dispatchUi({ type: 'DEFINIR_ARESTA_SELECIONADA', arestaId: null });
      dispatchUi({ type: 'DEFINIR_ERRO_CONEXAO', erro: null });
    },
    [
      atualizarLinkMapa,
      desconectarTarefaDoObjetivo,
      definirPaiObjetivo,
      removerBloqueioObjetivo,
      removerBloqueioTarefa,
    ],
  );

  const aoDesligarArestaSelecionada = useCallback(() => {
    if (!arestaSelecionadaId) {
      return;
    }
    const aresta = edges.find((item) => item.id === arestaSelecionadaId);
    if (!aresta) {
      dispatchUi({ type: 'DEFINIR_ARESTA_SELECIONADA', arestaId: null });
      return;
    }
    aoExcluirArestas([aresta]);
  }, [arestaSelecionadaId, edges, aoExcluirArestas]);

  const aoCriarTarefaLivre = useCallback(
    (posicao?: PosicaoMapa, origem: 'dock' | 'outro' = 'outro') => {
      fecharMenuAdicionar();
      const novaTarefaId = criarTarefaLivre({
        posicao: emModoGrafo ? undefined : posicao,
      });
      if (emModoGrafo && posicao) {
        const chave = chaveNoTarefa(novaTarefaId);
        moverNosNoGrafo(
          {
            [chave]: {
              x: Math.round(posicao.x - LARGURA_CAIXA_NO_GRAFO / 2),
              y: Math.round(posicao.y - DIAMETRO_ALVO_TAREFA / 2),
            },
          },
          { registrarNoHistorico: false },
        );
      }
      refTarefaLivreDoDockId.current = origem === 'dock' ? novaTarefaId : null;
      dispatchUi({ type: 'SELECIONAR_NOVA_TAREFA', tarefaId: novaTarefaId });
    },
    [criarTarefaLivre, emModoGrafo, fecharMenuAdicionar, moverNosNoGrafo],
  );

  const aoCapturarCliqueCanvas = useCallback(
    (evento: React.MouseEvent<HTMLDivElement>) => {
      if (!refArrastoRecente.current) {
        return;
      }
      limparTimerArrasto();
      refArrastoRecente.current = false;
      evento.stopPropagation();
      evento.preventDefault();
    },
    [limparTimerArrasto],
  );

  const aoCapturarToqueCanvas = useCallback(() => {
    if (refArrastoRecente.current) {
      limparTimerArrasto();
      refArrastoRecente.current = false;
    }
  }, [limparTimerArrasto]);

  const aoDuploCliqueCanvas = useCallback(
    (evento: React.MouseEvent<HTMLDivElement>) => {
      if (
        !(evento.target instanceof Element) ||
        !evento.target.classList.contains('react-flow__pane')
      ) {
        return;
      }

      const posicao = screenToFlowPosition({
        x: evento.clientX,
        y: evento.clientY,
      });
      aoCriarTarefaLivre(posicao);
    },
    [aoCriarTarefaLivre, screenToFlowPosition],
  );

  const abrirFormulario = useCallback(
    (origem: 'dock' | 'outro' = 'outro') => {
      refOrigemFormulario.current = origem;
      fecharMenuAdicionar();
      dispatchUi({ type: 'ABRIR_FORMULARIO' });
    },
    [fecharMenuAdicionar],
  );

  const fecharFormulario = useCallback(() => {
    if (ehMobileMd && refOrigemFormulario.current === 'dock') {
      refFocoRetornoDock.current = 'adicionar';
    }
    refOrigemFormulario.current = 'outro';
    dispatchUi({ type: 'FECHAR_FORMULARIO' });
  }, [ehMobileMd]);

  const abrirFormularioLink = useCallback(
    (origem: 'dock' | 'outro' = 'outro') => {
      refOrigemFormulario.current = origem;
      fecharMenuAdicionar();
      dispatchUi({ type: 'ABRIR_FORMULARIO_LINK' });
    },
    [fecharMenuAdicionar],
  );

  const fecharFormularioLink = useCallback(() => {
    if (ehMobileMd && refOrigemFormulario.current === 'dock') {
      refFocoRetornoDock.current = 'adicionar';
    }
    refOrigemFormulario.current = 'outro';
    dispatchUi({ type: 'FECHAR_FORMULARIO_LINK' });
  }, [ehMobileMd]);

  const aoAlternarResumo = useCallback(() => {
    fecharMenuAdicionar();
    dispatchUi({ type: 'ALTERNAR_RESUMO' });
  }, [fecharMenuAdicionar]);

  const fecharResumo = useCallback(() => {
    if (ehMobileMd) {
      refFocoRetornoDock.current = 'resumo';
    }
    dispatchUi({ type: 'FECHAR_RESUMO' });
  }, [ehMobileMd]);

  const selecionarObjetivoDoResumo = useCallback(
    (objetivoId: string) => {
      expandirAncestraisRecolhidos(objetivoId);
      const chave = chaveNoObjetivo(objetivoId);
      dispatchUi({ type: 'FOCAR_OBJETIVO', objetivoId });
      requestAnimationFrame(() => {
        void fitView({
          nodes: [{ id: chave }],
          padding: 0.5,
          duration: duracaoTransicaoMapa,
        });
      });
    },
    [expandirAncestraisRecolhidos, fitView, duracaoTransicaoMapa],
  );

  const focarTarefaNoMapa = useCallback(
    (tarefaId: string) => {
      const alvo = conteudoMapaAtivo.tarefas.find((item) => item.id === tarefaId);
      if (!alvo) {
        return;
      }
      if (alvo.objetivoId !== null) {
        expandirObjetivoEAncestraisRecolhidos(alvo.objetivoId, true);
      }
      const chave = chaveNoTarefa(tarefaId);
      dispatchUi({
        type: 'SELECIONAR_CHAVE',
        chaveNo: chave,
        alternarMultiplo: false,
      });
      requestAnimationFrame(() => {
        void fitView({
          nodes: [{ id: chave }],
          padding: 0.5,
          duration: duracaoTransicaoMapa,
        });
      });
    },
    [
      conteudoMapaAtivo.tarefas,
      expandirObjetivoEAncestraisRecolhidos,
      fitView,
      duracaoTransicaoMapa,
    ],
  );

  const limparSelecao = useCallback(() => {
    if (
      ehMobileMd &&
      refTarefaLivreDoDockId.current !== null &&
      nosSelecionadosEfetivos.size === 1 &&
      nosSelecionadosEfetivos.has(
        chaveNoTarefa(refTarefaLivreDoDockId.current),
      )
    ) {
      refFocoRetornoDock.current = 'adicionar';
    }
    refTarefaLivreDoDockId.current = null;
    dispatchUi({ type: 'LIMPAR_SELECAO' });
  }, [ehMobileMd, nosSelecionadosEfetivos]);

  const fecharPainelLote = useCallback(() => {
    if (ehMobileMd) {
      refFocoRetornoDock.current = 'selecionar';
    }
    dispatchUi({ type: 'FECHAR_LOTE' });
  }, [ehMobileMd]);

  const abrirPainelLote = useCallback(() => {
    fecharMenuAdicionar();
    dispatchUi({ type: 'ABRIR_PAINEL_LOTE' });
  }, [fecharMenuAdicionar]);

  const ocultarPainelLote = useCallback(() => {
    refFocarAcoesAoVoltar.current = true;
    dispatchUi({ type: 'OCULTAR_PAINEL_LOTE' });
  }, []);

  const aoAlternarModoSelecao = useCallback(() => {
    fecharMenuAdicionar();
    dispatchUi({
      type: 'ALTERNAR_MODO_SELECAO',
      abrirPainel: !ehMobileSm,
    });
  }, [ehMobileSm, fecharMenuAdicionar]);

  const opcoesAjusteVisao = useMemo(
    () =>
      ehMobileMd
        ? {
            padding: {
              top: '68px' as const,
              bottom: '76px' as const,
              left: '16px' as const,
              right: '16px' as const,
            },
          }
        : {
            padding: {
              top: '84px' as const,
              bottom: '32px' as const,
              left: '32px' as const,
              right: '32px' as const,
            },
          },
    [ehMobileMd],
  );

  const aoCriarObjetivo = useCallback(
    (dados: DadosFormularioObjetivo) => {
      const resultado = criarObjetivo(dados);
      if (!resultado.ok) {
        return resultado;
      }
      refOrigemFormulario.current = 'outro';
      dispatchUi({ type: 'FECHAR_FORMULARIO' });
      requestAnimationFrame(() => {
        void fitView({ ...opcoesAjusteVisao, duration: duracaoTransicaoMapa });
      });
      return resultado;
    },
    [criarObjetivo, fitView, opcoesAjusteVisao, duracaoTransicaoMapa],
  );

  const aoAlternarModoVisualizacao = useCallback(
    (modo: ModoVisualizacaoMapa) => {
      if (modo === modoVisualizacao) {
        return;
      }
      fecharMenuAdicionar();
      dispensarAvisoHistorico();
      setPosicoesArrasto({});
      setPosicoesGrafoArrasto({});
      dispatchUi({ type: 'DEFINIR_MODO_VISUALIZACAO', modo });
      requestAnimationFrame(() => {
        void fitView({ ...opcoesAjusteVisao, duration: duracaoTransicaoMapa });
      });
    },
    [
      dispensarAvisoHistorico,
      duracaoTransicaoMapa,
      fecharMenuAdicionar,
      fitView,
      modoVisualizacao,
      opcoesAjusteVisao,
    ],
  );

  const aoReorganizarGrafo = useCallback(() => {
    fecharMenuAdicionar();
    setPosicoesGrafoArrasto({});
    reorganizarGrafo();
    requestAnimationFrame(() => {
      void fitView({ ...opcoesAjusteVisao, duration: duracaoTransicaoMapa });
    });
  }, [
    duracaoTransicaoMapa,
    fecharMenuAdicionar,
    fitView,
    opcoesAjusteVisao,
    reorganizarGrafo,
  ]);

  const aoOrganizarPorDia = useCallback(() => {
    fecharMenuAdicionar();
    setPosicoesArrasto({});
    organizarMapaPorDia();
    requestAnimationFrame(() => {
      void fitView({ ...opcoesAjusteVisao, duration: duracaoTransicaoMapa });
    });
  }, [
    organizarMapaPorDia,
    fitView,
    opcoesAjusteVisao,
    duracaoTransicaoMapa,
    fecharMenuAdicionar,
  ]);

  const aoOrganizarObjetivoNoMapa = useCallback(
    (objetivoId: string, direcao: DirecaoLayoutMapa) => {
      setPosicoesArrasto({});
      organizarObjetivoNoMapa(objetivoId, direcao);
    },
    [organizarObjetivoNoMapa],
  );

  const aoOrganizarSelecaoNoMapa = useCallback(
    (chavesSelecionadas: readonly string[], direcao: DirecaoLayoutMapa) => {
      setPosicoesArrasto({});
      organizarSelecaoNoMapa(chavesSelecionadas, direcao);
    },
    [organizarSelecaoNoMapa],
  );

  const aoAdicionarLinkMapa = useCallback(
    (entrada: Parameters<typeof adicionarLinkMapa>[0]) => {
      const resultado = adicionarLinkMapa(entrada);
      if (!resultado.ok) {
        return resultado;
      }
      refOrigemFormulario.current = 'outro';
      dispatchUi({ type: 'SELECIONAR_NOVO_LINK_MAPA', linkId: resultado.linkId });
      requestAnimationFrame(() => {
        void fitView({ ...opcoesAjusteVisao, duration: duracaoTransicaoMapa });
      });
      return resultado;
    },
    [adicionarLinkMapa, fitView, opcoesAjusteVisao, duracaoTransicaoMapa],
  );

  const aoCriarELinkarMapa = useCallback(
    (entrada: Parameters<typeof criarELinkarMapa>[0]) => {
      const resultado = criarELinkarMapa(entrada);
      if (!resultado.ok) {
        return resultado;
      }
      refOrigemFormulario.current = 'outro';
      dispatchUi({ type: 'SELECIONAR_NOVO_LINK_MAPA', linkId: resultado.linkId });
      requestAnimationFrame(() => {
        void fitView({ ...opcoesAjusteVisao, duration: duracaoTransicaoMapa });
      });
      return resultado;
    },
    [criarELinkarMapa, fitView, opcoesAjusteVisao, duracaoTransicaoMapa],
  );

  const aoRemoverLinkIndividual = useCallback(
    (linkId: string) => {
      removerLinksMapas([linkId]);
      dispatchUi({ type: 'LIMPAR_SELECAO' });
    },
    [removerLinksMapas],
  );

  const {
    mostrarPainelLote,
    mostrarBarraSelecaoMovel,
    objetivoSelecionadoId,
    tarefaSelecionadaId,
    linkMapaSelecionadoId,
  } = useMemo(() => derivarPainelAtivoMapa(uiEfetivo), [uiEfetivo]);

  const dadosObjetivoSelecionado = useMemo(() => {
    if (!objetivoSelecionadoId) {
      return null;
    }
    const objetivo = conteudoMapaAtivo.objetivos.find(
      (item) => item.id === objetivoSelecionadoId,
    );
    if (!objetivo) {
      return null;
    }
    const progresso = progressoAgregado(
      objetivo.id,
      conteudoMapaAtivo.objetivos,
      conteudoMapaAtivo.tarefas,
    );
    const tarefasRestantes = Math.max(0, progresso.total - progresso.feitos);
    const ritmo = ritmoNecessario({
      tarefasRestantes,
      prazo: objetivo.prazo,
      diasAtivos: objetivo.diasAtivos,
      hoje,
    });
    const temPendentes = conteudoMapaAtivo.tarefas.some(
      (tarefa) =>
        tarefa.objetivoId === objetivo.id && tarefa.status === 'pendente',
    );
    const temTarefasDiretas = conteudoMapaAtivo.tarefas.some(
      (tarefa) => tarefa.objetivoId === objetivo.id,
    );
    const quantidadeFilhos = conteudoMapaAtivo.objetivos.filter(
      (item) => item.paiId === objetivo.id,
    ).length;
    const recolhido = (conteudoMapaAtivo.mapa.recolhidos ?? []).includes(
      objetivo.id,
    );
    const { contagemSubarvorePorObjetivo } = calcularVisibilidadeMapa({
      objetivos: conteudoMapaAtivo.objetivos,
      tarefas: conteudoMapaAtivo.tarefas,
      linksMapas: conteudoMapaAtivo.linksMapas,
      recolhidos: conteudoMapaAtivo.mapa.recolhidos,
    });
    const resumoSubarvore = contagemSubarvorePorObjetivo.get(objetivo.id) ?? {
      objetivosDescendentes: 0,
      tarefasSubarvore: 0,
    };

    return {
      objetivo,
      progresso,
      ritmo,
      temPendentes,
      temTarefasDiretas,
      quantidadeFilhos,
      recolhido,
      quantidadeObjetivosDescendentes: resumoSubarvore.objetivosDescendentes,
      quantidadeTarefasSubarvore: resumoSubarvore.tarefasSubarvore,
      marcoRecente: marcosRecentesIds.has(objetivo.id),
    };
  }, [
    conteudoMapaAtivo.linksMapas,
    conteudoMapaAtivo.mapa.recolhidos,
    conteudoMapaAtivo.objetivos,
    conteudoMapaAtivo.tarefas,
    hoje,
    marcosRecentesIds,
    objetivoSelecionadoId,
  ]);

  const tarefaSelecionada = useMemo(
    () =>
      tarefaSelecionadaId
        ? (conteudoMapaAtivo.tarefas.find((t) => t.id === tarefaSelecionadaId) ?? null)
        : null,
    [conteudoMapaAtivo.tarefas, tarefaSelecionadaId],
  );

  const dadosLinkMapaSelecionado = useMemo(() => {
    if (!linkMapaSelecionadoId) {
      return null;
    }
    const link = conteudoMapaAtivo.linksMapas.find(
      (item) => item.id === linkMapaSelecionadoId,
    );
    if (!link) {
      return null;
    }
    const mapaDestino = estado.mapas.find(
      (item) => item.id === link.mapaDestinoId,
    );
    if (!mapaDestino) {
      return null;
    }
    const resumo = calcularResumoSeguroMapa(estado.mapas, mapaDestino.id);
    if (!resumo) {
      return null;
    }
    return { link, mapaDestino, resumo };
  }, [conteudoMapaAtivo.linksMapas, estado.mapas, linkMapaSelecionadoId]);

  const painelLateralAberto =
    formularioAberto ||
    formularioLinkAberto ||
    resumoAberto ||
    Boolean(dadosObjetivoSelecionado) ||
    Boolean(tarefaSelecionada) ||
    Boolean(dadosLinkMapaSelecionado) ||
    mostrarPainelLote;
  const mostrarDockMobile =
    ehMobileMd &&
    !mostrarBarraSelecaoMovel &&
    !painelLateralAberto &&
    !painelExternoAberto;
  const menuAdicionarVisivel = mostrarDockMobile && menuAdicionarAberto;

  useEffect(() => {
    if (!mostrarDockMobile || refFocoRetornoDock.current === null) {
      return;
    }

    const alvo = refFocoRetornoDock.current;
    refFocoRetornoDock.current = null;
    if (alvo === 'adicionar') {
      refBotaoAdicionarMovel.current?.focus();
    } else if (alvo === 'selecionar') {
      refBotaoSelecionarVarios.current?.focus();
    } else {
      refBotaoResumo.current?.focus();
    }
  }, [mostrarDockMobile]);

  useEffect(() => {
    if (!menuAdicionarVisivel) {
      return undefined;
    }

    refItemNovoObjetivo.current?.focus();

    function aoTeclarMenuAdicionar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        evento.preventDefault();
        evento.stopPropagation();
        fecharMenuAdicionar();
        refBotaoAdicionarMovel.current?.focus();
        return;
      }

      if (
        evento.key === 'ArrowDown' ||
        evento.key === 'ArrowUp' ||
        evento.key === 'Home' ||
        evento.key === 'End'
      ) {
        const itens = [
          refItemNovoObjetivo.current,
          refItemNovaTarefa.current,
          refItemLinkarMapa.current,
        ].filter((item): item is HTMLButtonElement => item !== null);
        if (itens.length === 0) {
          return;
        }
        evento.preventDefault();
        if (evento.key === 'Home') {
          itens[0]?.focus();
          return;
        }
        if (evento.key === 'End') {
          itens[itens.length - 1]?.focus();
          return;
        }
        const indiceAtual = itens.findIndex(
          (item) => item === document.activeElement,
        );
        const direcao = evento.key === 'ArrowDown' ? 1 : -1;
        const proximoIndice =
          indiceAtual < 0
            ? 0
            : (indiceAtual + direcao + itens.length) % itens.length;
        itens[proximoIndice]?.focus();
      }
    }

    function aoInteragirForaDoMenuAdicionar(evento: Event) {
      if (
        evento.target instanceof Node &&
        (refMenuAdicionar.current?.contains(evento.target) ||
          refBotaoAdicionarMovel.current?.contains(evento.target))
      ) {
        return;
      }
      fecharMenuAdicionar();
    }

    function aoSairFocoDoMenu(evento: FocusEvent) {
      const proximoFoco = evento.relatedTarget;
      if (
        proximoFoco instanceof Node &&
        (refMenuAdicionar.current?.contains(proximoFoco) ||
          refBotaoAdicionarMovel.current?.contains(proximoFoco))
      ) {
        return;
      }
      fecharMenuAdicionar();
    }

    const elementoMenu = refMenuAdicionar.current;
    window.addEventListener('keydown', aoTeclarMenuAdicionar);
    document.addEventListener('pointerdown', aoInteragirForaDoMenuAdicionar);
    document.addEventListener('focusin', aoInteragirForaDoMenuAdicionar);
    elementoMenu?.addEventListener('focusout', aoSairFocoDoMenu);
    return () => {
      window.removeEventListener('keydown', aoTeclarMenuAdicionar);
      document.removeEventListener(
        'pointerdown',
        aoInteragirForaDoMenuAdicionar,
      );
      document.removeEventListener('focusin', aoInteragirForaDoMenuAdicionar);
      elementoMenu?.removeEventListener('focusout', aoSairFocoDoMenu);
    };
  }, [menuAdicionarVisivel, fecharMenuAdicionar]);

  useEffect(() => {
    if (!mostrarBarraSelecaoMovel) {
      return undefined;
    }

    if (refFocarAcoesAoVoltar.current) {
      refFocarAcoesAoVoltar.current = false;
      refBotaoAcoesSelecao.current?.focus();
    }

    function aoTeclarBarraSelecao(evento: KeyboardEvent) {
      if (evento.key !== 'Escape' || menuAdicionarVisivel) {
        return;
      }
      evento.preventDefault();
      evento.stopPropagation();
      fecharPainelLote();
    }

    window.addEventListener('keydown', aoTeclarBarraSelecao);
    return () => window.removeEventListener('keydown', aoTeclarBarraSelecao);
  }, [mostrarBarraSelecaoMovel, menuAdicionarVisivel, fecharPainelLote]);

  const aoSalvarObjetivo = useCallback(
    (dados: DadosEdicaoObjetivo) => {
      if (!objetivoSelecionadoId) {
        return;
      }
      dispatchUi({ type: 'LIMPAR_ERRO_DISTRIBUICAO' });
      editarObjetivo({
        objetivoId: objetivoSelecionadoId,
        ...dados,
      });
    },
    [editarObjetivo, objetivoSelecionadoId],
  );

  const aoExcluirObjetivo = useCallback(
    (objetivoId: string) => {
      excluirObjetivo(objetivoId);
      dispatchUi({ type: 'LIMPAR_SELECAO' });
    },
    [excluirObjetivo],
  );

  const aoExcluirTarefaIndividual = useCallback(
    (tarefaId: string) => {
      if (ehMobileMd && refTarefaLivreDoDockId.current === tarefaId) {
        refFocoRetornoDock.current = 'adicionar';
      }
      refTarefaLivreDoDockId.current = null;
      excluirTarefas([tarefaId]);
      dispatchUi({ type: 'LIMPAR_SELECAO' });
    },
    [ehMobileMd, excluirTarefas],
  );

  const aoExcluirItensLote = useCallback(
    (
      objetivoIds: readonly string[],
      tarefaIds: readonly string[],
      linkMapaIds: readonly string[] = [],
    ) => {
      const impacto = calcularImpactoExclusao(
        conteudoMapaAtivo.objetivos,
        conteudoMapaAtivo.tarefas,
        objetivoIds,
        tarefaIds,
      );
      excluirItensEmLote(objetivoIds, tarefaIds, linkMapaIds);
      dispatchUi({
        type: 'REMOVER_CHAVES_SELECIONADAS',
        chaves: [
          ...Array.from(impacto.objetivoIdsRemovidos, chaveNoObjetivo),
          ...Array.from(impacto.tarefaIdsRemovidas, chaveNoTarefa),
          ...linkMapaIds.map(chaveNoLinkMapa),
        ],
      });
    },
    [conteudoMapaAtivo.objetivos, conteudoMapaAtivo.tarefas, excluirItensEmLote],
  );

  const objetivoDaTarefa = useMemo(
    () =>
      tarefaSelecionada?.objetivoId
        ? (conteudoMapaAtivo.objetivos.find(
            (o) => o.id === tarefaSelecionada.objetivoId,
          ) ?? null)
        : null,
    [conteudoMapaAtivo.objetivos, tarefaSelecionada],
  );

  const contribuicoesTarefaSelecionada = useMemo(
    () =>
      tarefaSelecionada
        ? contribuicaoDaTarefa(
            tarefaSelecionada.id,
            conteudoMapaAtivo.objetivos,
            conteudoMapaAtivo.tarefas,
          )
        : [],
    [conteudoMapaAtivo.objetivos, conteudoMapaAtivo.tarefas, tarefaSelecionada],
  );

  const mapaVazio =
    conteudoMapaAtivo.objetivos.length === 0 &&
    conteudoMapaAtivo.tarefas.length === 0 &&
    conteudoMapaAtivo.linksMapas.length === 0;
  const mostrarFiltroTags = !mapaVazio && estado.tags.length > 0;
  const totalCorrespondentesFiltro = useMemo(() => {
    if (filtroTagIds.length === 0) {
      return 0;
    }
    return nodes.filter((no) => no.data.correspondeFiltro).length;
  }, [filtroTagIds.length, nodes]);
  const resumoFiltroTags =
    filtroTagIds.length > 0
      ? totalCorrespondentesFiltro === 0
        ? 'Nenhum item com este filtro'
        : totalCorrespondentesFiltro === 1
          ? '1 item'
          : `${totalCorrespondentesFiltro} itens`
      : null;
  const mostrarAvisosTopo =
    Boolean(erroConexaoCanvas) || Boolean(arestaSelecionadaEfetiva);
  const mostrarFaixaTopo = !ehMobileMd || mostrarAvisosTopo;

  const classeBotaoAcaoSecundaria = ehMobileMd
    ? 'inline-flex min-h-[44px] shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-pill border px-2.5 py-1 text-[11px] leading-none font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50'
    : 'inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-pill border px-3.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:px-4';

  const alternadorModoVisualizacao = (
    <div
      role="group"
      aria-label="Modo de visualização do Mapa"
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-pill border-[length:var(--hairline)] border-border ${
        ehMobileMd
          ? 'bg-surface/95 p-0.5 shadow-sm backdrop-blur-md'
          : 'bg-surface'
      }`}
    >
      <button
        type="button"
        aria-pressed={!emModoGrafo}
        onClick={() => aoAlternarModoVisualizacao('cards')}
        className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill transition-colors ${
          ehMobileMd ? 'px-2.5 text-xs font-medium' : 'px-3 text-sm font-medium'
        } ${
          !emModoGrafo
            ? 'bg-btn-primary-bg text-btn-primary-text'
            : 'bg-transparent text-text-2 hover:bg-fill-subtle hover:text-text'
        }`}
      >
        <SquareStack size={15} strokeWidth={1.5} aria-hidden="true" />
        <span>Cards</span>
      </button>

      <button
        type="button"
        aria-pressed={emModoGrafo}
        onClick={() => aoAlternarModoVisualizacao('grafo')}
        className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill transition-colors ${
          ehMobileMd ? 'px-2.5 text-xs font-medium' : 'px-3 text-sm font-medium'
        } ${
          emModoGrafo
            ? 'bg-btn-primary-bg text-btn-primary-text'
            : 'bg-transparent text-text-2 hover:bg-fill-subtle hover:text-text'
        }`}
      >
        <Waypoints size={15} strokeWidth={1.5} aria-hidden="true" />
        <span>Grafo</span>
      </button>
    </div>
  );

  const botoesAcoesMapa = (
    <>
      {emModoGrafo ? (
        <button
          type="button"
          aria-label="Reorganizar grafo"
          onClick={aoReorganizarGrafo}
          disabled={mapaVazio}
          className={`${classeBotaoAcaoSecundaria} ${
            ehMobileMd
              ? 'border-transparent bg-transparent text-text hover:bg-fill-subtle'
              : 'border-[length:var(--hairline)] border-border bg-surface text-text hover:bg-fill-subtle'
          }`}
        >
          <RefreshCw size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>{ehMobileMd ? 'Reorganizar' : 'Reorganizar grafo'}</span>
        </button>
      ) : (
        <button
          type="button"
          aria-label="Organizar tarefas"
          onClick={aoOrganizarPorDia}
          disabled={mapaVazio}
          className={`${classeBotaoAcaoSecundaria} ${
            ehMobileMd
              ? 'border-transparent bg-transparent text-text hover:bg-fill-subtle'
              : 'border-[length:var(--hairline)] border-border bg-surface text-text hover:bg-fill-subtle'
          }`}
        >
          <LayoutGrid size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>{ehMobileMd ? 'Organizar' : 'Organizar tarefas'}</span>
        </button>
      )}

      <button
        ref={refBotaoSelecionarVarios}
        type="button"
        aria-label="Selecionar vários"
        aria-pressed={modoSelecaoMultipla}
        onClick={aoAlternarModoSelecao}
        disabled={mapaVazio}
        className={`${classeBotaoAcaoSecundaria} ${
          modoSelecaoMultipla
            ? 'border-focus bg-surface text-text shadow-[0_0_0_3px_var(--focus-halo)]'
            : ehMobileMd
              ? 'border-transparent bg-transparent text-text hover:bg-fill-subtle'
              : 'border-[length:var(--hairline)] border-border bg-surface text-text hover:bg-fill-subtle'
        }`}
      >
        <CheckSquare size={16} strokeWidth={1.5} aria-hidden="true" />
        <span>{ehMobileMd ? 'Selecionar' : 'Selecionar vários'}</span>
      </button>

      <button
        ref={refBotaoResumo}
        type="button"
        aria-pressed={resumoAberto}
        onClick={aoAlternarResumo}
        className={`${classeBotaoAcaoSecundaria} ${
          resumoAberto
            ? 'border-focus bg-surface text-text shadow-[0_0_0_3px_var(--focus-halo)]'
            : ehMobileMd
              ? 'border-transparent bg-transparent text-text hover:bg-fill-subtle'
              : 'border-[length:var(--hairline)] border-border bg-surface text-text hover:bg-fill-subtle'
        }`}
      >
        <span className="relative inline-flex items-center">
          <ListOrdered size={16} strokeWidth={1.5} aria-hidden="true" />
          {ehMobileMd && alocacaoDia.sobrecarga && (
            <span
              role="img"
              aria-label="Com sobrecarga hoje"
              className="absolute -top-0.5 -right-2 h-2 w-2 rounded-pill bg-late-icon"
            />
          )}
        </span>
        <span>Resumo</span>
        {!ehMobileMd && alocacaoDia.sobrecarga && (
          <span
            role="img"
            aria-label="Com sobrecarga hoje"
            className="h-2 w-2 rounded-pill bg-late-icon"
          />
        )}
      </button>
    </>
  );

  const existentesExternosNoMapaAtivo = useMemo(
    () =>
      mapaAtivo
        ? contarTarefasPendentesPorDiaNosMapas(estado.mapas, {
            ignorarMapaId: mapaAtivo.id,
          })
        : undefined,
    [estado.mapas, mapaAtivo],
  );

  return (
    <main className="flex min-h-0 flex-1 flex-col overflow-clip">
      <TrilhaNavegacaoMapa trilha={trilhaNavegacao} />
      <div className="relative min-h-0 flex-1 overflow-clip">
      {ehMobileMd && !painelLateralAberto && !painelExternoAberto && (
        <div className="pointer-events-none absolute top-2.5 left-2.5 z-[35] flex flex-col items-start gap-2">
          <div className="pointer-events-auto">{alternadorModoVisualizacao}</div>
          {mostrarFiltroTags && (
            <div className="pointer-events-auto">
              <FiltroTagsPopover
                tags={estado.tags}
                tagIdsSelecionadas={filtroTagIds}
                aoAlternarTag={alternarFiltroTag}
                aoLimparFiltro={limparFiltroTags}
                resumoContagem={resumoFiltroTags}
                alinhamento="esquerda"
                flutuante
                aoAbrir={() => {
                  fecharMenuAdicionar();
                  dispensarAvisoHistorico();
                }}
              />
            </div>
          )}
        </div>
      )}

      {mostrarFaixaTopo && (
        <div
          className={`pointer-events-none absolute inset-x-0 z-10 flex flex-col items-center gap-2 ${
            ehMobileMd
              ? mostrarFiltroTags && !painelLateralAberto && !painelExternoAberto
                ? 'top-[120px] px-2.5'
                : 'top-[64px] px-2.5'
              : 'top-2 px-2.5 sm:top-4 sm:px-4'
          }`}
        >
          {!ehMobileMd && (
            <div
              role="toolbar"
              aria-label="Ações do Mapa"
              data-posicao="superior"
              className="pointer-events-auto inline-flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-card border-[length:var(--hairline)] border-border bg-surface/90 p-1.5 shadow-sm backdrop-blur-md sm:gap-2 md:rounded-pill"
            >
              <button
                type="button"
                onClick={() => abrirFormulario()}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill bg-btn-primary-bg px-3.5 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90 sm:px-4"
              >
                <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                Novo objetivo
              </button>

              <button
                type="button"
                onClick={() => aoCriarTarefaLivre()}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3.5 text-sm font-medium text-text transition-colors hover:bg-fill-subtle sm:px-4"
              >
                <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                Nova tarefa
              </button>

              <button
                type="button"
                onClick={() => abrirFormularioLink()}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3.5 text-sm font-medium text-text transition-colors hover:bg-fill-subtle sm:px-4"
              >
                <FolderSymlink size={16} strokeWidth={1.5} aria-hidden="true" />
                Linkar mapa
              </button>

              {botoesAcoesMapa}

              {mostrarFiltroTags && (
                <FiltroTagsPopover
                  tags={estado.tags}
                  tagIdsSelecionadas={filtroTagIds}
                  aoAlternarTag={alternarFiltroTag}
                  aoLimparFiltro={limparFiltroTags}
                  resumoContagem={resumoFiltroTags}
                  alinhamento="direita"
                  aoAbrir={dispensarAvisoHistorico}
                />
              )}

              <span
                aria-hidden="true"
                className="mx-0.5 hidden h-6 w-[var(--hairline)] bg-border sm:inline-block"
              />

              {alternadorModoVisualizacao}
            </div>
          )}

          {erroConexaoCanvas && (
            <div
              role="alert"
              className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-3 rounded-row border border-late-border bg-late-bg px-4 py-2 text-sm font-medium text-late-text shadow-sm"
            >
              <span className="min-w-0 break-words">{erroConexaoCanvas}</span>
              <button
                type="button"
                onClick={() =>
                  dispatchUi({ type: 'DEFINIR_ERRO_CONEXAO', erro: null })
                }
                aria-label="Fechar aviso"
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-late-text transition-colors hover:bg-surface/60"
              >
                <X size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          )}

          {arestaSelecionadaEfetiva && !erroConexaoCanvas && (
            <button
              type="button"
              onClick={aoDesligarArestaSelecionada}
              className="pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface/95 px-4 text-sm font-medium text-text shadow-sm backdrop-blur-md transition-colors hover:bg-fill-subtle"
            >
              <Unlink size={15} strokeWidth={1.5} aria-hidden="true" />
              Desligar ligação
            </button>
          )}
        </div>
      )}

        <div
          className="h-full w-full"
          data-modo-visualizacao={modoVisualizacao}
          onTouchStartCapture={aoCapturarToqueCanvas}
          onClickCapture={aoCapturarCliqueCanvas}
          onDoubleClick={aoDuploCliqueCanvas}
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            nodesFocusable={false}
            edgesFocusable={false}
            selectNodesOnDrag={false}
            nodeDragThreshold={ehToque || ehMobileMd ? 8 : 4}
            connectionRadius={ehToque || ehMobileMd ? 44 : 28}
            deleteKeyCode={TECLAS_APAGAR_ARESTA}
            selectionKeyCode="Shift"
            multiSelectionKeyCode={TECLAS_SELECAO_MULTIPLA}
            selectionMode={SelectionMode.Partial}
            connectionMode={ConnectionMode.Loose}
            isValidConnection={ehConexaoValida}
            onConnectStart={aoIniciarConexao}
            onConnect={aoConectarNoCanvas}
            onConnectEnd={aoFinalizarConexao}
            onNodesChange={aoAlterarNos}
            onEdgesChange={aoAlterarArestas}
            onEdgesDelete={aoExcluirArestas}
            onNodeDragStart={aoIniciarArrastoNo}
            onNodeDragStop={aoSoltarNo}
            onSelectionDragStop={aoSoltarSelecao}
            onNodeClick={aoClicarNo}
            onPaneClick={aoClicarFundo}
            zoomOnDoubleClick={false}
            fitView
            fitViewOptions={opcoesAjusteVisao}
            minZoom={emModoGrafo ? 0.15 : 0.2}
            maxZoom={1.8}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={24}
              size={1.5}
              color="var(--border)"
            />
            <Controls
              position={ehMobileMd ? 'top-right' : 'bottom-right'}
              orientation={ehMobileMd ? 'horizontal' : 'vertical'}
              className={
                ehMobileMd
                  ? '!top-2.5 !right-2.5 !m-0'
                  : mostrarBarraSelecaoMovel
                    ? '!bottom-[68px]'
                    : undefined
              }
              showZoom={false}
              showFitView={false}
              showInteractive={false}
              aria-label="Controles de visualização do Mapa"
            >
              <ControlButton
                onClick={() => void zoomIn({ duration: duracaoTransicaoMapa })}
                aria-label="Aproximar zoom"
                title="Aproximar zoom"
                className="h-11 w-11"
              >
                <ZoomIn size={16} strokeWidth={1.5} aria-hidden="true" />
              </ControlButton>
              <ControlButton
                onClick={() => void zoomOut({ duration: duracaoTransicaoMapa })}
                aria-label="Afastar zoom"
                title="Afastar zoom"
                className="h-11 w-11"
              >
                <ZoomOut size={16} strokeWidth={1.5} aria-hidden="true" />
              </ControlButton>
              <ControlButton
                onClick={() =>
                  void fitView({
                    ...opcoesAjusteVisao,
                    duration: duracaoTransicaoMapa,
                  })
                }
                aria-label="Ajustar visualização"
                title="Ajustar visualização"
                className="h-11 w-11"
              >
                <Maximize2 size={16} strokeWidth={1.5} aria-hidden="true" />
              </ControlButton>
            </Controls>
          </ReactFlow>
        </div>

        {emModoGrafo && !mapaVazio && !ehMobileMd && !avisoHistorico && (
          <div
            aria-label="Legenda do modo Grafo"
            className={`pointer-events-none absolute bottom-4 left-4 z-10 hidden items-center gap-3 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3.5 py-2 text-xs text-text-2 shadow-sm ${
              painelLateralAberto ? 'lg:inline-flex' : 'md:inline-flex'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-[1.5px] w-4 rounded-pill bg-text-2"
              />
              <span>Hierarquia</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block w-4 border-t-[1.5px] border-dashed border-priority-icon"
              />
              <span>Bloqueio</span>
            </span>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <span>
              {nosSelecionadosEfetivos.size > 0
                ? 'Conexões diretas em foco · clique no fundo para limpar'
                : 'Clique em um nó para destacar conexões'}
            </span>
          </div>
        )}

        {mapaVazio && !formularioAberto && !formularioLinkAberto && !resumoAberto && (
          <div className="pointer-events-none absolute inset-x-0 top-[64px] bottom-0 flex items-start justify-center overflow-y-auto px-3 pt-2 pb-[calc(80px+var(--safe-bottom))] sm:items-center sm:px-6 sm:pt-6 md:pb-6">
            <section className="pointer-events-auto w-full max-w-md rounded-card border-[length:var(--hairline)] border-border bg-surface p-4 text-center shadow-sm sm:p-6">
              <span
                className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-pill bg-fill-subtle text-text-2"
                aria-hidden="true"
              >
                <IconeMapaVisual icone={mapaAtivo?.icone ?? null} size={18} />
              </span>
              <h2 className="mt-3 text-base font-semibold tracking-[-0.015em] text-text">
                {mapaAtivo?.titulo ?? 'Mapa'}
              </h2>
              <p className="mt-1.5 text-sm text-text-2">
                Nenhum objetivo ainda. Crie o primeiro no Mapa. Você também pode
                linkar outro mapa neste canvas.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => abrirFormulario()}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill bg-btn-primary-bg px-5 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
                >
                  <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                  Criar primeiro objetivo
                </button>
                <button
                  type="button"
                  onClick={() => abrirFormularioLink()}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
                >
                  <FolderSymlink size={16} strokeWidth={1.5} aria-hidden="true" />
                  Linkar mapa
                </button>
                {aoAbrirComoUsar && (
                  <button
                    type="button"
                    onClick={aoAbrirComoUsar}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
                  >
                    <BookOpen size={16} strokeWidth={1.5} aria-hidden="true" />
                    Como usar
                  </button>
                )}
              </div>
            </section>
          </div>
        )}

        {formularioAberto && (
          <FormularioObjetivo
            objetivos={conteudoMapaAtivo.objetivos}
            tags={estado.tags}
            aoCriarTag={criarTag}
            aoAtualizarTag={atualizarTag}
            aoExcluirTag={aoExcluirTag}
            aoCriar={aoCriarObjetivo}
            aoFechar={fecharFormulario}
          />
        )}

        {formularioLinkAberto && mapaAtivo && (
          <FormularioLinkMapa
            mapas={estado.mapas}
            mapaOrigemId={mapaAtivo.id}
            objetivos={conteudoMapaAtivo.objetivos}
            aoAdicionarLink={aoAdicionarLinkMapa}
            aoCriarELinkar={aoCriarELinkarMapa}
            aoFechar={fecharFormularioLink}
          />
        )}

        {dadosObjetivoSelecionado && (
          <PainelObjetivo
            key={dadosObjetivoSelecionado.objetivo.id}
            objetivo={dadosObjetivoSelecionado.objetivo}
            objetivos={conteudoMapaAtivo.objetivos}
            tarefas={conteudoMapaAtivo.tarefas}
            tags={estado.tags}
            progresso={dadosObjetivoSelecionado.progresso}
            ritmo={dadosObjetivoSelecionado.ritmo}
            temPendentesProprias={dadosObjetivoSelecionado.temPendentes}
            temTarefasDiretas={dadosObjetivoSelecionado.temTarefasDiretas}
            direcaoLayout={
              conteudoMapaAtivo.mapa.direcoes?.[dadosObjetivoSelecionado.objetivo.id] ??
              DIRECAO_LAYOUT_PADRAO
            }
            quantidadeFilhos={dadosObjetivoSelecionado.quantidadeFilhos}
            recolhido={dadosObjetivoSelecionado.recolhido}
            quantidadeObjetivosDescendentes={
              dadosObjetivoSelecionado.quantidadeObjetivosDescendentes
            }
            quantidadeTarefasSubarvore={
              dadosObjetivoSelecionado.quantidadeTarefasSubarvore
            }
            marcoRecente={dadosObjetivoSelecionado.marcoRecente}
            modoAnimacao={modoAnimacao}
            revisaoHistorico={revisaoHistorico}
            erroExterno={erroDistribuicaoPainel}
            aoSalvar={aoSalvarObjetivo}
            aoCriarTag={criarTag}
            aoAtualizarTag={atualizarTag}
            aoExcluirTag={aoExcluirTag}
            aoAdicionarTarefa={aoCriarTarefaNoObjetivo}
            aoDistribuir={aoDistribuirNoPainel}
            aoOrganizarTarefas={emModoGrafo ? undefined : aoOrganizarObjetivoNoMapa}
            aoAlternarRecolhimento={aoAlternarRecolhimento}
            aoAdicionarBloqueio={adicionarBloqueioObjetivo}
            aoRemoverBloqueio={removerBloqueioObjetivo}
            aoFocarObjetivo={selecionarObjetivoDoResumo}
            aoEncadearTarefas={encadearTarefasDoObjetivo}
            aoLimparEncadeamento={limparEncadeamentoDoObjetivo}
            aoPausar={pausarObjetivo}
            aoRetomar={retomarObjetivo}
            aoConcluir={concluirObjetivo}
            aoExcluir={aoExcluirObjetivo}
            aoFechar={limparSelecao}
          />
        )}

        {tarefaSelecionada && (
          <PainelTarefa
            key={tarefaSelecionada.id}
            tarefa={tarefaSelecionada}
            objetivo={objetivoDaTarefa}
            objetivos={conteudoMapaAtivo.objetivos}
            tarefas={conteudoMapaAtivo.tarefas}
            tags={estado.tags}
            limiteDiario={estado.configuracoes.limiteDiarioTarefas}
            existentesExternosPorDia={existentesExternosNoMapaAtivo}
            contribuicoes={contribuicoesTarefaSelecionada}
            revisaoHistorico={revisaoHistorico}
            aoEditarTitulo={editarTituloTarefa}
            aoEditarDataPlanejada={definirDataPlanejadaTarefa}
            aoEditarLink={definirLinkTarefa}
            aoEditarIcone={definirIconeTarefa}
            aoAlterarPrioridade={definirPrioridadeTarefa}
            aoAlterarTags={definirTagsTarefa}
            aoCriarTag={criarTag}
            aoAtualizarTag={atualizarTag}
            aoExcluirTag={aoExcluirTag}
            aoConectar={conectarTarefaAoObjetivo}
            aoDesconectar={desconectarTarefaDoObjetivo}
            aoAdicionarBloqueio={adicionarBloqueioTarefa}
            aoRemoverBloqueio={removerBloqueioTarefa}
            aoFocarTarefa={focarTarefaNoMapa}
            aoConcluir={concluirTarefa}
            aoReabrir={reabrirTarefa}
            aoExcluir={aoExcluirTarefaIndividual}
            aoFechar={limparSelecao}
          />
        )}

        {dadosLinkMapaSelecionado && mapaAtivo && (
          <PainelLinkMapa
            key={dadosLinkMapaSelecionado.link.id}
            link={dadosLinkMapaSelecionado.link}
            mapaDestino={dadosLinkMapaSelecionado.mapaDestino}
            resumo={dadosLinkMapaSelecionado.resumo}
            mapas={estado.mapas}
            mapaOrigemId={mapaAtivo.id}
            objetivos={conteudoMapaAtivo.objetivos}
            modoAnimacao={modoAnimacao}
            revisaoHistorico={revisaoHistorico}
            aoAbrirMapa={aoAbrirMapaVinculado}
            aoAtualizarLink={atualizarLinkMapa}
            aoRemoverLink={aoRemoverLinkIndividual}
            aoFechar={limparSelecao}
          />
        )}

        {resumoAberto && (
          <PainelResumo
            alocacao={alocacaoDia}
            objetivos={conteudoMapaAtivo.objetivos}
            tarefas={conteudoMapaAtivo.tarefas}
            conquistas={conteudoMapaAtivo.conquistas}
            modoAnimacao={modoAnimacao}
            aoSelecionarObjetivo={selecionarObjetivoDoResumo}
            aoFechar={fecharResumo}
          />
        )}

        {mostrarDockMobile && (
          <div
            className={`pointer-events-none absolute inset-x-0 bottom-[calc(0.75rem+var(--safe-bottom))] flex flex-col-reverse items-center gap-2 px-2.5 ${
              menuAdicionarVisivel ? 'z-40' : 'z-10'
            }`}
          >
            <div
              role="toolbar"
              aria-label="Ações do Mapa"
              data-posicao="inferior"
              className="pointer-events-auto inline-flex max-w-full flex-nowrap items-center justify-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-surface/95 p-1 shadow-md backdrop-blur-md"
            >
              <button
                ref={refBotaoAdicionarMovel}
                type="button"
                aria-label="Adicionar ao Mapa"
                aria-haspopup="menu"
                aria-expanded={menuAdicionarVisivel}
                aria-controls={
                  menuAdicionarVisivel
                    ? 'menu-adicionar-mapa-mobile'
                    : undefined
                }
                onClick={alternarMenuAdicionar}
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill bg-btn-primary-bg text-btn-primary-text transition-opacity hover:opacity-90"
              >
                <Plus
                  size={20}
                  strokeWidth={1.5}
                  className={`${
                    modoAnimacao === 'normal'
                      ? 'transition-transform duration-200 motion-reduce:transition-none'
                      : ''
                  } ${menuAdicionarVisivel ? 'rotate-45' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {botoesAcoesMapa}
            </div>

            {menuAdicionarVisivel && (
              <div
                ref={refMenuAdicionar}
                id="menu-adicionar-mapa-mobile"
                role="menu"
                tabIndex={-1}
                aria-label="Adicionar ao Mapa"
                className="pointer-events-auto flex w-[min(calc(100vw-24px),280px)] flex-col gap-1 rounded-card border-[length:var(--hairline)] border-border bg-surface/95 p-1.5 shadow-md backdrop-blur-md focus:outline-none"
              >
                <button
                  ref={refItemNovoObjetivo}
                  type="button"
                  role="menuitem"
                  onClick={() => abrirFormulario('dock')}
                  className="flex min-h-[44px] w-full cursor-pointer items-start gap-2.5 rounded-row px-3 py-2 text-left transition-colors hover:bg-fill-subtle"
                >
                  <Target
                    size={16}
                    strokeWidth={1.5}
                    className="mt-0.5 shrink-0 text-text"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-text">
                      Novo objetivo
                    </span>
                    <span className="block text-xs text-text-2">
                      Objetivo ou meta com prazo e tarefas distribuídas
                    </span>
                  </span>
                </button>

                <button
                  ref={refItemNovaTarefa}
                  type="button"
                  role="menuitem"
                  onClick={() => aoCriarTarefaLivre(undefined, 'dock')}
                  className="flex min-h-[44px] w-full cursor-pointer items-start gap-2.5 rounded-row px-3 py-2 text-left transition-colors hover:bg-fill-subtle"
                >
                  <CheckCircle2
                    size={16}
                    strokeWidth={1.5}
                    className="mt-0.5 shrink-0 text-text-2"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-text">
                      Nova tarefa
                    </span>
                    <span className="block text-xs text-text-2">
                      Ação pontual ou tarefa solta no Mapa
                    </span>
                  </span>
                </button>

                <button
                  ref={refItemLinkarMapa}
                  type="button"
                  role="menuitem"
                  onClick={() => abrirFormularioLink('dock')}
                  className="flex min-h-[44px] w-full cursor-pointer items-start gap-2.5 rounded-row px-3 py-2 text-left transition-colors hover:bg-fill-subtle"
                >
                  <FolderSymlink
                    size={16}
                    strokeWidth={1.5}
                    className="mt-0.5 shrink-0 text-text-2"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-text">
                      Linkar mapa
                    </span>
                    <span className="block text-xs text-text-2">
                      Card portal para abrir outro mapa ou submapa
                    </span>
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {mostrarBarraSelecaoMovel && (
          <div
            role="region"
            aria-label="Seleção múltipla"
            className="pointer-events-none absolute inset-x-0 bottom-[calc(0.75rem+var(--safe-bottom))] z-20 flex justify-center px-3"
          >
            <div className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface/95 py-1 pr-1.5 pl-4 shadow-md backdrop-blur-md">
              <span className="min-w-0 truncate text-xs font-medium text-text tabular-nums">
                {nosSelecionadosEfetivos.size === 1
                  ? '1 selecionado'
                  : `${nosSelecionadosEfetivos.size} selecionados`}
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  ref={refBotaoAcoesSelecao}
                  type="button"
                  onClick={abrirPainelLote}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill bg-btn-primary-bg px-3.5 text-xs font-medium text-btn-primary-text transition-opacity hover:opacity-90"
                >
                  Ações
                </button>
                <button
                  type="button"
                  onClick={fecharPainelLote}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3 text-xs font-medium text-text transition-colors hover:bg-fill-subtle"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        )}

        {mostrarPainelLote && (
          <PainelSelecaoLote
            objetivos={conteudoMapaAtivo.objetivos}
            tarefas={conteudoMapaAtivo.tarefas}
            linksMapas={conteudoMapaAtivo.linksMapas}
            mapas={estado.mapas}
            nosSelecionados={nosSelecionadosEfetivos}
            chavesVisiveis={chavesNosVisiveis}
            focarAoAbrir={modoSelecaoMultipla}
            revisaoHistorico={revisaoHistorico}
            aoAlternarChave={alternarChaveSelecionada}
            aoLimparSelecao={limparSelecao}
            aoOrganizarSelecao={emModoGrafo ? undefined : aoOrganizarSelecaoNoMapa}
            aoDefinirPrioridadeTarefas={definirPrioridadeTarefas}
            aoConectarTarefas={conectarTarefasAoObjetivo}
            aoDesconectarTarefas={desconectarTarefasDoObjetivo}
            aoConcluirTarefas={concluirTarefas}
            aoExcluirItens={aoExcluirItensLote}
            aoFechar={
              ehMobileSm && !mapaVazio ? ocultarPainelLote : fecharPainelLote
            }
          />
        )}

        <Celebracao
          feedback={feedback}
          preferenciaAnimacoes={estado.configuracoes.animacoes}
          painelLateralAberto={painelLateralAberto || painelExternoAberto}
          reservarRodapeMobile
          ocultoPorMenuMobile={menuAdicionarVisivel}
          aoDispensarTarefa={dispensarAvisoTarefa}
          aoDispensarMarco={dispensarMarco}
          aoDispensarCelebracao={dispensarCelebracao}
          aoSalvarReflexao={salvarReflexaoConquista}
        />
      </div>
    </main>
  );
}

export function Mapa({
  aoAbrirComoUsar,
  painelExternoAberto,
}: MapaProps = {}) {
  return (
    <ReactFlowProvider>
      <CanvasMapa
        aoAbrirComoUsar={aoAbrirComoUsar}
        painelExternoAberto={painelExternoAberto}
      />
    </ReactFlowProvider>
  );
}
