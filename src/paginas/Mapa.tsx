import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
  type Edge,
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
  LayoutGrid,
  ListOrdered,
  Map as IconeMapa,
  Maximize2,
  Plus,
  Target,
  Unlink,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  construirElementosMapa,
  extrairDependenciaDaAresta,
  extrairFilhoIdDaArestaHierarquia,
  extrairTarefaIdDaAresta,
  interpretarConexaoHierarquia,
  interpretarConexaoTarefaObjetivo,
  ordenarChavesPorDistanciaDaOrigem,
  type NoMapa,
  type TransicaoRecolhimentoNo,
} from '../componentes/adaptadorMapa';
import { ehCampoEditavel } from '../componentes/atalhosTeclado';
import { Celebracao } from '../componentes/Celebracao';
import {
  CONSULTA_MOBILE_MD,
  CONSULTA_MOBILE_SM,
  CONSULTA_PONTEIRO_TOQUE,
  useMediaQuery,
} from '../componentes/useMediaQuery';
import { usePrefereMovimentoReduzido } from '../componentes/usePrefereMovimentoReduzido';
import {
  FormularioObjetivo,
  type DadosFormularioObjetivo,
} from '../componentes/FormularioObjetivo';
import {
  mensagemFalhaConexaoTarefa,
  mensagemFalhaHierarquiaObjetivo,
} from '../componentes/mensagensConexao';
import { mensagemFalhaReplanejamento } from '../componentes/mensagensReplanejamento';
import { NoObjetivo } from '../componentes/NoObjetivo';
import { NoTarefa } from '../componentes/NoTarefa';
import {
  PainelObjetivo,
  type DadosEdicaoObjetivo,
} from '../componentes/PainelObjetivo';
import { PainelResumo } from '../componentes/PainelResumo';
import { PainelSelecaoLote } from '../componentes/PainelSelecaoLote';
import { PainelTarefa } from '../componentes/PainelTarefa';
import { resolverModoAnimacao } from '../dominio/conquistas';
import { formatarDataLocal } from '../dominio/datas';
import { contribuicaoDaTarefa } from '../dominio/hierarquia';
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
} from './mapaUi';

const nodeTypes: NodeTypes = {
  objetivo: NoObjetivo,
  tarefa: NoTarefa,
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
}

function CanvasMapa({ aoAbrirComoUsar }: MapaProps) {
  const {
    estado,
    revisaoHistorico,
    feedback,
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
    reabrirTarefa,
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
    salvarReflexaoConquista,
    dispensarAvisoTarefa,
    dispensarMarco,
    dispensarCelebracao,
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
  const duracaoTransicaoMapa = modoAnimacao === 'normal' ? 250 : 0;
  const [searchParams, setSearchParams] = useSearchParams();
  const hoje = formatarDataLocal(new Date());

  const [ui, dispatchUi] = useReducer(mapaUiReducer, undefined, () => {
    const objetivoDaUrl = searchParams.get('objetivo');
    const objetivoValido =
      objetivoDaUrl &&
      estado.objetivos.some((objetivo) => objetivo.id === objetivoDaUrl)
        ? objetivoDaUrl
        : null;
    return criarEstadoUiMapa(objetivoValido);
  });

  const formularioAberto = ui.painel === 'formulario';
  const resumoAberto = ui.painel === 'resumo';
  const {
    modoSelecaoMultipla,
    nosSelecionados,
    arestaSelecionadaId,
    erroDistribuicaoPainel,
    erroConexaoCanvas,
  } = ui;

  const expandirObjetivoEAncestraisRecolhidos = useCallback(
    (objetivoId: string, incluirProprio: boolean) => {
      const recolhidos = estado.mapa.recolhidos;
      if (!recolhidos || recolhidos.length === 0) {
        return;
      }

      const recolhidosSet = new Set(recolhidos);
      const porId = new Map(estado.objetivos.map((item) => [item.id, item]));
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
    [estado.mapa.recolhidos, estado.objetivos, expandirObjetivosNoMapa],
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
  const [transicoesRecolhimento, setTransicoesRecolhimento] = useState<
    ReadonlyMap<string, TransicaoRecolhimentoNo>
  >(() => new Map());
  const [menuAdicionarAberto, setMenuAdicionarAberto] = useState(false);
  const refGrupoFab = useRef<HTMLDivElement>(null);
  const refBotaoAdicionarMovel = useRef<HTMLButtonElement>(null);
  const refItemNovoObjetivo = useRef<HTMLButtonElement>(null);
  const refItemNovaTarefa = useRef<HTMLButtonElement>(null);
  const refBotaoSelecionarVarios = useRef<HTMLButtonElement>(null);
  const refBotaoAcoesSelecao = useRef<HTMLButtonElement>(null);
  const refFocarAcoesAoVoltar = useRef(false);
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
          objetivos: estado.objetivos,
          tarefas: estado.tarefas,
          direcoes: estado.mapa.direcoes,
        }),
        ...estado.mapa.posicoes,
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
      estado.mapa.direcoes,
      estado.mapa.posicoes,
      estado.objetivos,
      estado.tarefas,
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

  const aoDistribuirNoMapa = useCallback(
    (objetivoId: string) => {
      const resultado = distribuirObjetivo(objetivoId);
      if (resultado.ok) {
        setPosicoesArrasto({});
        dispatchUi({ type: 'LIMPAR_ERRO_DISTRIBUICAO' });
        return;
      }

      const objetivo = estado.objetivos.find((item) => item.id === objetivoId);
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
    [distribuirObjetivo, estado.objetivos],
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
      const recolhidosAtuais = estado.mapa.recolhidos ?? [];
      const jaRecolhido = recolhidosAtuais.includes(objetivoId);
      const visibilidadeAntes = calcularVisibilidadeMapa({
        objetivos: estado.objetivos,
        tarefas: estado.tarefas,
        recolhidos: recolhidosAtuais,
      });

      if (!jaRecolhido) {
        const visibilidadeDepois = calcularVisibilidadeMapa({
          objetivos: estado.objetivos,
          tarefas: estado.tarefas,
          recolhidos: [...recolhidosAtuais, objetivoId],
        });
        const chavesRecemOcultas = [
          ...Array.from(visibilidadeDepois.objetivosOcultos)
            .filter((id) => !visibilidadeAntes.objetivosOcultos.has(id))
            .map(chaveNoObjetivo),
          ...Array.from(visibilidadeDepois.tarefasOcultas)
            .filter((id) => !visibilidadeAntes.tarefasOcultas.has(id))
            .map(chaveNoTarefa),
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
          objetivos: estado.objetivos,
          tarefas: estado.tarefas,
          recolhidos: recolhidosAtuais.filter((id) => id !== objetivoId),
        });
        const chavesRecemVisiveis = [
          ...Array.from(visibilidadeAntes.objetivosOcultos)
            .filter((id) => !visibilidadeDepois.objetivosOcultos.has(id))
            .map(chaveNoObjetivo),
          ...Array.from(visibilidadeAntes.tarefasOcultas)
            .filter((id) => !visibilidadeDepois.tarefasOcultas.has(id))
            .map(chaveNoTarefa),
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
      estado.mapa.recolhidos,
      estado.objetivos,
      estado.tarefas,
    ],
  );

  const alocacaoDia = useMemo(
    () =>
      alocarTarefasDoDia({
        objetivos: estado.objetivos,
        tarefas: estado.tarefas,
        hoje,
        capacidadeDiaria: estado.configuracoes.limiteDiarioTarefas,
      }),
    [
      estado.objetivos,
      estado.tarefas,
      hoje,
      estado.configuracoes.limiteDiarioTarefas,
    ],
  );

  const { nodes, edges } = useMemo(
    () =>
      construirElementosMapa({
        estado,
        hoje,
        alocacao: alocacaoDia,
        posicoesArrasto,
        nosSelecionados,
        modoSelecaoMultipla,
        arestaSelecionadaId,
        marcosRecentesIds,
        modoAnimacao,
        transicoesRecolhimento:
          modoAnimacao === 'normal' ? transicoesRecolhimento : undefined,
        aoSelecionarObjetivo: selecionarObjetivo,
        aoSelecionarTarefa: selecionarTarefa,
        aoDistribuirObjetivo: aoDistribuirNoMapa,
        aoAdicionarTarefaNoObjetivo: aoCriarTarefaNoObjetivo,
        aoAlternarRecolhimentoObjetivo: aoAlternarRecolhimento,
      }),
    [
      estado,
      hoje,
      alocacaoDia,
      posicoesArrasto,
      nosSelecionados,
      modoSelecaoMultipla,
      arestaSelecionadaId,
      marcosRecentesIds,
      modoAnimacao,
      transicoesRecolhimento,
      selecionarObjetivo,
      selecionarTarefa,
      aoDistribuirNoMapa,
      aoCriarTarefaNoObjetivo,
      aoAlternarRecolhimento,
    ],
  );

  const chavesNosVisiveis = useMemo(
    () => new Set(nodes.map((item) => item.id)),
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

  const aoAlterarNos = useCallback<OnNodesChange<NoMapa>>((changes) => {
    const alteracoesPosicao = changes.getByType('position');
    if (alteracoesPosicao.length > 0) {
      setPosicoesArrasto((atual) => {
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

    const alteracoesSelecao = changes.getByType('select');
    if (alteracoesSelecao.length > 0) {
      dispatchUi({
        type: 'SINCRONIZAR_SELECAO_CANVAS',
        alteracoes: alteracoesSelecao,
      });
    }
  }, []);

  const salvarPosicoesNos = useCallback(
    (nosMovidos: readonly NoMapa[], deToque = false) => {
      if (refArrastoRecente.current) {
        agendarLiberacaoCliqueAposArrasto(deToque);
      }

      if (nosMovidos.length === 0) {
        return;
      }

      const idsMovidos = new Set(nosMovidos.map((item) => item.id));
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

      const posicoesAtualizadas: Record<string, PosicaoMapa> = {};
      for (const item of nosMovidos) {
        posicoesAtualizadas[item.id] = {
          x: Math.round(item.position.x),
          y: Math.round(item.position.y),
        };
      }
      moverNos(posicoesAtualizadas);
    },
    [agendarLiberacaoCliqueAposArrasto, moverNos],
  );

  const aoIniciarArrastoNo = useCallback<OnNodeDrag<NoMapa>>(() => {
    limparTimerArrasto();
    refArrastoRecente.current = true;
    setMenuAdicionarAberto(false);
  }, [limparTimerArrasto]);

  const aoSoltarNo = useCallback<OnNodeDrag<NoMapa>>(
    (evento, no, nos) => {
      salvarPosicoesNos(nos.length > 0 ? nos : [no], ehEventoDeToque(evento));
    },
    [salvarPosicoesNos],
  );

  const aoSoltarSelecao = useCallback(
    (evento: React.MouseEvent, nos: NoMapa[]) => {
      salvarPosicoesNos(nos, ehEventoDeToque(evento));
    },
    [salvarPosicoesNos],
  );

  const aoIniciarConexao = useCallback<OnConnectStart>(() => {
    limparTimerArrasto();
    refArrastoRecente.current = true;
    setMenuAdicionarAberto(false);
  }, [limparTimerArrasto]);

  const aoFinalizarConexao = useCallback<OnConnectEnd>(
    (evento) => {
      if (refArrastoRecente.current) {
        agendarLiberacaoCliqueAposArrasto(ehEventoDeToque(evento));
      }
    },
    [agendarLiberacaoCliqueAposArrasto],
  );

  const aoClicarNo = useCallback(
    (evento: React.MouseEvent, no: NoMapa) => {
      setMenuAdicionarAberto(false);
      const alternarMultiplo =
        evento.ctrlKey || evento.metaKey || evento.shiftKey;
      selecionarChave(no.id, alternarMultiplo);
    },
    [selecionarChave],
  );

  const aoClicarFundo = useCallback(() => {
    setMenuAdicionarAberto(false);
    dispatchUi({ type: 'CLICAR_FUNDO' });
  }, []);

  const aoAlterarArestas = useCallback<OnEdgesChange<Edge>>((changes) => {
    const selecoes = changes.getByType('select');
    if (selecoes.length === 0) {
      return;
    }

    dispatchUi({
      type: 'SINCRONIZAR_SELECAO_ARESTAS',
      alteracoes: selecoes,
    });
  }, []);

  const ehConexaoValida = useCallback<IsValidConnection<Edge>>(
    (conexao: Edge | Connection) =>
      interpretarConexaoTarefaObjetivo(conexao.source, conexao.target) !==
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
    [conectarTarefaAoObjetivo, definirPaiObjetivo],
  );

  const aoExcluirArestas = useCallback<OnEdgesDelete<Edge>>(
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

        const filhoId = extrairFilhoIdDaArestaHierarquia(aresta);
        if (filhoId) {
          definirPaiObjetivo(filhoId, null);
        }
      }

      dispatchUi({ type: 'DEFINIR_ARESTA_SELECIONADA', arestaId: null });
      dispatchUi({ type: 'DEFINIR_ERRO_CONEXAO', erro: null });
    },
    [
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
    (posicao?: PosicaoMapa) => {
      setMenuAdicionarAberto(false);
      const novaTarefaId = criarTarefaLivre({ posicao });
      dispatchUi({ type: 'SELECIONAR_NOVA_TAREFA', tarefaId: novaTarefaId });
    },
    [criarTarefaLivre],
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

  const abrirFormulario = useCallback(() => {
    setMenuAdicionarAberto(false);
    dispatchUi({ type: 'ABRIR_FORMULARIO' });
  }, []);

  const fecharFormulario = useCallback(() => {
    dispatchUi({ type: 'FECHAR_FORMULARIO' });
  }, []);

  const aoAlternarResumo = useCallback(() => {
    setMenuAdicionarAberto(false);
    dispatchUi({ type: 'ALTERNAR_RESUMO' });
  }, []);

  const fecharResumo = useCallback(() => {
    dispatchUi({ type: 'FECHAR_RESUMO' });
  }, []);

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
      const alvo = estado.tarefas.find((item) => item.id === tarefaId);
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
      estado.tarefas,
      expandirObjetivoEAncestraisRecolhidos,
      fitView,
      duracaoTransicaoMapa,
    ],
  );

  const limparSelecao = useCallback(() => {
    dispatchUi({ type: 'LIMPAR_SELECAO' });
  }, []);

  const fecharPainelLote = useCallback(() => {
    dispatchUi({ type: 'FECHAR_LOTE' });
  }, []);

  const abrirPainelLote = useCallback(() => {
    setMenuAdicionarAberto(false);
    dispatchUi({ type: 'ABRIR_PAINEL_LOTE' });
  }, []);

  const ocultarPainelLote = useCallback(() => {
    refFocarAcoesAoVoltar.current = true;
    dispatchUi({ type: 'OCULTAR_PAINEL_LOTE' });
  }, []);

  const aoAlternarModoSelecao = useCallback(() => {
    setMenuAdicionarAberto(false);
    dispatchUi({
      type: 'ALTERNAR_MODO_SELECAO',
      abrirPainel: !ehMobileSm,
    });
  }, [ehMobileSm]);

  const opcoesAjusteVisao = useMemo(
    () =>
      ehMobileMd
        ? {
            padding: {
              top: '72px' as const,
              bottom: '68px' as const,
              left: '16px' as const,
              right: '16px' as const,
            },
          }
        : { padding: 0.2 },
    [ehMobileMd],
  );

  const aoCriarObjetivo = useCallback(
    (dados: DadosFormularioObjetivo) => {
      const resultado = criarObjetivo(dados);
      if (!resultado.ok) {
        return resultado;
      }
      dispatchUi({ type: 'FECHAR_FORMULARIO' });
      requestAnimationFrame(() => {
        void fitView({ ...opcoesAjusteVisao, duration: duracaoTransicaoMapa });
      });
      return resultado;
    },
    [criarObjetivo, fitView, opcoesAjusteVisao, duracaoTransicaoMapa],
  );

  const aoOrganizarPorDia = useCallback(() => {
    setMenuAdicionarAberto(false);
    setPosicoesArrasto({});
    organizarMapaPorDia();
    requestAnimationFrame(() => {
      void fitView({ ...opcoesAjusteVisao, duration: duracaoTransicaoMapa });
    });
  }, [organizarMapaPorDia, fitView, opcoesAjusteVisao, duracaoTransicaoMapa]);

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

  const {
    mostrarPainelLote,
    mostrarBarraSelecaoMovel,
    objetivoSelecionadoId,
    tarefaSelecionadaId,
  } = useMemo(() => derivarPainelAtivoMapa(uiEfetivo), [uiEfetivo]);

  const dadosObjetivoSelecionado = useMemo(() => {
    if (!objetivoSelecionadoId) {
      return null;
    }
    const chave = chaveNoObjetivo(objetivoSelecionadoId);
    const no = nodes.find((item) => item.id === chave);
    return no?.type === 'objetivo' ? no.data : null;
  }, [nodes, objetivoSelecionadoId]);

  const tarefaSelecionada = useMemo(
    () =>
      tarefaSelecionadaId
        ? (estado.tarefas.find((t) => t.id === tarefaSelecionadaId) ?? null)
        : null,
    [estado.tarefas, tarefaSelecionadaId],
  );

  const painelLateralAberto =
    formularioAberto ||
    resumoAberto ||
    Boolean(dadosObjetivoSelecionado) ||
    Boolean(tarefaSelecionada) ||
    mostrarPainelLote;
  const mostrarFabAdicionar =
    ehMobileMd && !mostrarBarraSelecaoMovel && !painelLateralAberto;
  const menuAdicionarVisivel = mostrarFabAdicionar && menuAdicionarAberto;

  useEffect(() => {
    if (!menuAdicionarVisivel) {
      return undefined;
    }

    refItemNovoObjetivo.current?.focus();

    function aoTeclarMenuAdicionar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        evento.preventDefault();
        evento.stopPropagation();
        setMenuAdicionarAberto(false);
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

    function aoInteragirForaDoFab(evento: Event) {
      if (
        evento.target instanceof Node &&
        refGrupoFab.current?.contains(evento.target)
      ) {
        return;
      }
      setMenuAdicionarAberto(false);
    }

    window.addEventListener('keydown', aoTeclarMenuAdicionar);
    document.addEventListener('pointerdown', aoInteragirForaDoFab);
    document.addEventListener('focusin', aoInteragirForaDoFab);
    return () => {
      window.removeEventListener('keydown', aoTeclarMenuAdicionar);
      document.removeEventListener('pointerdown', aoInteragirForaDoFab);
      document.removeEventListener('focusin', aoInteragirForaDoFab);
    };
  }, [menuAdicionarVisivel]);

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
      refBotaoSelecionarVarios.current?.focus();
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
      excluirTarefas([tarefaId]);
      dispatchUi({ type: 'LIMPAR_SELECAO' });
    },
    [excluirTarefas],
  );

  const aoExcluirTarefasLote = useCallback(
    (tarefaIds: readonly string[]) => {
      excluirTarefas(tarefaIds);
      dispatchUi({
        type: 'REMOVER_CHAVES_SELECIONADAS',
        chaves: tarefaIds.map(chaveNoTarefa),
      });
    },
    [excluirTarefas],
  );

  const objetivoDaTarefa = useMemo(
    () =>
      tarefaSelecionada?.objetivoId
        ? (estado.objetivos.find(
            (o) => o.id === tarefaSelecionada.objetivoId,
          ) ?? null)
        : null,
    [estado.objetivos, tarefaSelecionada],
  );

  const contribuicoesTarefaSelecionada = useMemo(
    () =>
      tarefaSelecionada
        ? contribuicaoDaTarefa(
            tarefaSelecionada.id,
            estado.objetivos,
            estado.tarefas,
          )
        : [],
    [estado.objetivos, estado.tarefas, tarefaSelecionada],
  );

  const mapaVazio = estado.objetivos.length === 0 && estado.tarefas.length === 0;

  return (
    <main className="relative min-h-0 flex-1 overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-2 z-10 flex flex-col items-center gap-2 px-2.5 sm:top-4 sm:px-4">
        <div
          role="toolbar"
          aria-label="Ações do Mapa"
          className={`pointer-events-auto inline-flex max-w-full items-center justify-center rounded-card border-[length:var(--hairline)] border-border bg-surface/90 shadow-sm backdrop-blur-md md:rounded-pill ${
            ehMobileMd ? 'flex-nowrap gap-1 p-1' : 'flex-wrap gap-1.5 p-1.5 sm:gap-2'
          }`}
        >
          {!ehMobileMd && (
            <>
              <button
                type="button"
                onClick={abrirFormulario}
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
            </>
          )}

          <button
            type="button"
            aria-label="Organizar tarefas"
            onClick={aoOrganizarPorDia}
            disabled={mapaVazio}
            className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center rounded-pill border-[length:var(--hairline)] border-border bg-surface font-medium text-text transition-colors hover:bg-fill-subtle disabled:cursor-not-allowed disabled:opacity-50 ${
              ehMobileMd
                ? 'gap-1 px-2.5 text-xs'
                : 'gap-1.5 px-3.5 text-sm sm:px-4'
            }`}
          >
            <LayoutGrid
              size={ehMobileMd ? 15 : 16}
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>{ehMobileMd ? 'Organizar' : 'Organizar tarefas'}</span>
          </button>

          <button
            ref={refBotaoSelecionarVarios}
            type="button"
            aria-label="Selecionar vários"
            aria-pressed={modoSelecaoMultipla}
            onClick={aoAlternarModoSelecao}
            disabled={mapaVazio}
            className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center rounded-pill border font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              ehMobileMd
                ? 'gap-1 px-2.5 text-xs'
                : 'gap-1.5 px-3.5 text-sm sm:px-4'
            } ${
              modoSelecaoMultipla
                ? 'border-focus bg-surface text-text shadow-[0_0_0_3px_var(--focus-halo)]'
                : 'border-[length:var(--hairline)] border-border bg-surface text-text hover:bg-fill-subtle'
            }`}
          >
            <CheckSquare
              size={ehMobileMd ? 15 : 16}
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>{ehMobileMd ? 'Selecionar' : 'Selecionar vários'}</span>
          </button>

          <button
            type="button"
            aria-pressed={resumoAberto}
            onClick={aoAlternarResumo}
            className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center rounded-pill border font-medium transition-colors ${
              ehMobileMd
                ? 'gap-1 px-2.5 text-xs'
                : 'gap-1.5 px-3.5 text-sm sm:px-4'
            } ${
              resumoAberto
                ? 'border-focus bg-surface text-text shadow-[0_0_0_3px_var(--focus-halo)]'
                : 'border-[length:var(--hairline)] border-border bg-surface text-text hover:bg-fill-subtle'
            }`}
          >
            <ListOrdered
              size={ehMobileMd ? 15 : 16}
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>Resumo</span>
            {alocacaoDia.sobrecarga && (
              <span
                aria-label="Com sobrecarga hoje"
                className="h-2 w-2 rounded-pill bg-late-icon"
              />
            )}
          </button>
        </div>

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

        <div
          className="h-full w-full"
          onTouchStartCapture={aoCapturarToqueCanvas}
          onClickCapture={aoCapturarCliqueCanvas}
          onDoubleClick={aoDuploCliqueCanvas}
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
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
            minZoom={0.2}
            maxZoom={1.8}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={24}
              size={1.5}
              color="var(--border)"
            />
            <Controls
              position="bottom-right"
              orientation={ehMobileMd ? 'horizontal' : 'vertical'}
              className={mostrarBarraSelecaoMovel ? '!bottom-[68px]' : undefined}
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

        {mapaVazio && !formularioAberto && !resumoAberto && (
          <div className="pointer-events-none absolute inset-x-0 top-[64px] bottom-0 flex items-start justify-center overflow-y-auto px-3 pt-2 pb-16 sm:items-center sm:p-6">
            <section className="pointer-events-auto w-full max-w-md rounded-card border-[length:var(--hairline)] border-border bg-surface p-4 text-center shadow-sm sm:p-6">
              <span
                className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-pill bg-fill-subtle text-text-2"
                aria-hidden="true"
              >
                <IconeMapa size={18} strokeWidth={1.5} />
              </span>
              <h2 className="mt-3 text-base font-semibold tracking-[-0.015em] text-text">
                Mapa
              </h2>
              <p className="mt-1.5 text-sm text-text-2">
                Nenhum objetivo ainda. Crie o primeiro no Mapa.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={abrirFormulario}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill bg-btn-primary-bg px-5 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
                >
                  <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                  Criar primeiro objetivo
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
            objetivos={estado.objetivos}
            aoCriar={aoCriarObjetivo}
            aoFechar={fecharFormulario}
          />
        )}

        {dadosObjetivoSelecionado && (
          <PainelObjetivo
            key={dadosObjetivoSelecionado.objetivo.id}
            objetivo={dadosObjetivoSelecionado.objetivo}
            objetivos={estado.objetivos}
            tarefas={estado.tarefas}
            progresso={dadosObjetivoSelecionado.progresso}
            ritmo={dadosObjetivoSelecionado.ritmo}
            temPendentesProprias={dadosObjetivoSelecionado.temPendentes}
            temTarefasDiretas={dadosObjetivoSelecionado.temTarefasDiretas}
            direcaoLayout={
              estado.mapa.direcoes?.[dadosObjetivoSelecionado.objetivo.id] ??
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
            aoAdicionarTarefa={aoCriarTarefaNoObjetivo}
            aoDistribuir={aoDistribuirNoPainel}
            aoOrganizarTarefas={aoOrganizarObjetivoNoMapa}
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
            objetivos={estado.objetivos}
            tarefas={estado.tarefas}
            limiteDiario={estado.configuracoes.limiteDiarioTarefas}
            contribuicoes={contribuicoesTarefaSelecionada}
            revisaoHistorico={revisaoHistorico}
            aoEditarTitulo={editarTituloTarefa}
            aoEditarDataPlanejada={definirDataPlanejadaTarefa}
            aoEditarLink={definirLinkTarefa}
            aoEditarIcone={definirIconeTarefa}
            aoAlterarPrioridade={definirPrioridadeTarefa}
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

        {resumoAberto && (
          <PainelResumo
            alocacao={alocacaoDia}
            objetivos={estado.objetivos}
            tarefas={estado.tarefas}
            conquistas={estado.conquistas}
            modoAnimacao={modoAnimacao}
            aoSelecionarObjetivo={selecionarObjetivoDoResumo}
            aoFechar={fecharResumo}
          />
        )}

        {mostrarFabAdicionar && (
          <div
            ref={refGrupoFab}
            className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-col-reverse items-start gap-2"
          >
            <button
              ref={refBotaoAdicionarMovel}
              type="button"
              aria-label="Adicionar ao Mapa"
              aria-haspopup="menu"
              aria-expanded={menuAdicionarVisivel}
              aria-controls={
                menuAdicionarVisivel ? 'menu-adicionar-mapa-mobile' : undefined
              }
              onClick={() => setMenuAdicionarAberto((atual) => !atual)}
              className="pointer-events-auto inline-flex h-[52px] w-[52px] cursor-pointer items-center justify-center rounded-pill bg-btn-primary-bg text-btn-primary-text shadow-md transition-opacity hover:opacity-90"
            >
              <Plus
                size={22}
                strokeWidth={1.5}
                className={`${
                  modoAnimacao === 'normal'
                    ? 'transition-transform duration-200 motion-reduce:transition-none'
                    : ''
                } ${menuAdicionarVisivel ? 'rotate-45' : ''}`}
                aria-hidden="true"
              />
            </button>

            {menuAdicionarVisivel && (
              <div
                id="menu-adicionar-mapa-mobile"
                role="menu"
                aria-label="Adicionar ao Mapa"
                className="pointer-events-auto flex w-[min(calc(100vw-24px),272px)] flex-col gap-1 rounded-card border-[length:var(--hairline)] border-border bg-surface/95 p-1.5 shadow-md backdrop-blur-md"
              >
                <button
                  ref={refItemNovoObjetivo}
                  type="button"
                  role="menuitem"
                  onClick={abrirFormulario}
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
                  onClick={() => aoCriarTarefaLivre()}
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
              </div>
            )}
          </div>
        )}

        {mostrarBarraSelecaoMovel && (
          <div
            role="region"
            aria-label="Seleção múltipla"
            className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3"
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
                  onClick={() => {
                    fecharPainelLote();
                    refBotaoSelecionarVarios.current?.focus();
                  }}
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
            objetivos={estado.objetivos}
            tarefas={estado.tarefas}
            nosSelecionados={nosSelecionadosEfetivos}
            focarAoAbrir={modoSelecaoMultipla}
            revisaoHistorico={revisaoHistorico}
            aoAlternarChave={alternarChaveSelecionada}
            aoLimparSelecao={limparSelecao}
            aoOrganizarSelecao={aoOrganizarSelecaoNoMapa}
            aoDefinirPrioridadeTarefas={definirPrioridadeTarefas}
            aoConectarTarefas={conectarTarefasAoObjetivo}
            aoDesconectarTarefas={desconectarTarefasDoObjetivo}
            aoConcluirTarefas={concluirTarefas}
            aoExcluirTarefas={aoExcluirTarefasLote}
            aoFechar={ehMobileSm ? ocultarPainelLote : fecharPainelLote}
          />
        )}

        <Celebracao
          feedback={feedback}
          preferenciaAnimacoes={estado.configuracoes.animacoes}
          painelLateralAberto={painelLateralAberto}
          reservarRodapeMobile
          aoDispensarTarefa={dispensarAvisoTarefa}
          aoDispensarMarco={dispensarMarco}
          aoDispensarCelebracao={dispensarCelebracao}
          aoSalvarReflexao={salvarReflexaoConquista}
        />
    </main>
  );
}

export function Mapa({ aoAbrirComoUsar }: MapaProps = {}) {
  return (
    <ReactFlowProvider>
      <CanvasMapa aoAbrirComoUsar={aoAbrirComoUsar} />
    </ReactFlowProvider>
  );
}
