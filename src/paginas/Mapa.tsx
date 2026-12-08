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
  type OnEdgesChange,
  type OnEdgesDelete,
  type OnNodeDrag,
  type OnNodesChange,
} from '@xyflow/react';
import {
  BookOpen,
  CheckSquare,
  LayoutGrid,
  ListOrdered,
  Map as IconeMapa,
  Maximize2,
  Plus,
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
import { Celebracao } from '../componentes/Celebracao';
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
} from './mapaUi';

const nodeTypes: NodeTypes = {
  objetivo: NoObjetivo,
  tarefa: NoTarefa,
};

const TECLAS_APAGAR_ARESTA = ['Backspace', 'Delete'];
const TECLAS_SELECAO_MULTIPLA = ['Meta', 'Control'];
const DURACAO_SAIDA_RECOLHIMENTO_MS = 460;
const DURACAO_ENTRADA_RECOLHIMENTO_MS = 640;

function ehCampoEditavel(alvo: EventTarget | null): boolean {
  if (!(alvo instanceof HTMLElement)) {
    return false;
  }
  const tag = alvo.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    alvo.isContentEditable
  );
}

interface MapaProps {
  readonly aoAbrirComoUsar?: () => void;
}

function CanvasMapa({ aoAbrirComoUsar }: MapaProps) {
  const {
    estado,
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
  const refArrastoRecente = useRef(false);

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
      dispatchUi({ type: 'SELECIONAR_CHAVE', chaveNo, alternarMultiplo });
    },
    [],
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
    (nosMovidos: readonly NoMapa[]) => {
      if (refArrastoRecente.current) {
        window.setTimeout(() => {
          refArrastoRecente.current = false;
        }, 0);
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
    [moverNos],
  );

  const aoSoltarNo = useCallback<OnNodeDrag<NoMapa>>(
    (_evento, no, nos) => {
      salvarPosicoesNos(nos.length > 0 ? nos : [no]);
    },
    [salvarPosicoesNos],
  );

  const aoSoltarSelecao = useCallback(
    (_evento: React.MouseEvent, nos: NoMapa[]) => {
      salvarPosicoesNos(nos);
    },
    [salvarPosicoesNos],
  );

  const aoClicarNo = useCallback(
    (evento: React.MouseEvent, no: NoMapa) => {
      const alternarMultiplo =
        evento.ctrlKey || evento.metaKey || evento.shiftKey;
      selecionarChave(no.id, alternarMultiplo);
    },
    [selecionarChave],
  );

  const aoClicarFundo = useCallback(() => {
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
      evento.stopPropagation();
      evento.preventDefault();
    },
    [],
  );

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
    dispatchUi({ type: 'ABRIR_FORMULARIO' });
  }, []);

  const fecharFormulario = useCallback(() => {
    dispatchUi({ type: 'FECHAR_FORMULARIO' });
  }, []);

  const aoAlternarResumo = useCallback(() => {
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

  const aoAlternarModoSelecao = useCallback(() => {
    dispatchUi({ type: 'ALTERNAR_MODO_SELECAO' });
  }, []);

  const aoCriarObjetivo = useCallback(
    (dados: DadosFormularioObjetivo) => {
      const resultado = criarObjetivo(dados);
      if (!resultado.ok) {
        return resultado;
      }
      dispatchUi({ type: 'FECHAR_FORMULARIO' });
      requestAnimationFrame(() => {
        void fitView({ padding: 0.2, duration: duracaoTransicaoMapa });
      });
      return resultado;
    },
    [criarObjetivo, fitView, duracaoTransicaoMapa],
  );

  const aoOrganizarPorDia = useCallback(() => {
    setPosicoesArrasto({});
    organizarMapaPorDia();
    requestAnimationFrame(() => {
      void fitView({ padding: 0.2, duration: duracaoTransicaoMapa });
    });
  }, [organizarMapaPorDia, fitView, duracaoTransicaoMapa]);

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

  const { mostrarPainelLote, objetivoSelecionadoId, tarefaSelecionadaId } =
    useMemo(() => derivarPainelAtivoMapa(ui), [ui]);

  const dadosObjetivoSelecionado = useMemo(() => {
    if (!objetivoSelecionadoId) {
      return null;
    }
    const chave = chaveNoObjetivo(objetivoSelecionadoId);
    const no = nodes.find((item) => item.id === chave);
    return no?.type === 'objetivo' ? no.data : null;
  }, [nodes, objetivoSelecionadoId]);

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

  const tarefaSelecionada = useMemo(
    () =>
      tarefaSelecionadaId
        ? (estado.tarefas.find((t) => t.id === tarefaSelecionadaId) ?? null)
        : null,
    [estado.tarefas, tarefaSelecionadaId],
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
      <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex flex-col items-center gap-2 px-3 sm:top-4 sm:px-4">
        <div
          role="toolbar"
          aria-label="Ações do Mapa"
          className="pointer-events-auto inline-flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-card border-[length:var(--hairline)] border-border bg-surface/90 p-1.5 shadow-sm backdrop-blur-md sm:gap-2 md:rounded-pill"
        >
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

            <button
              type="button"
              onClick={aoOrganizarPorDia}
              disabled={mapaVazio}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3.5 text-sm font-medium text-text transition-colors hover:bg-fill-subtle disabled:cursor-not-allowed disabled:opacity-50 sm:px-4"
            >
              <LayoutGrid size={16} strokeWidth={1.5} aria-hidden="true" />
              Organizar tarefas
            </button>

            <button
              type="button"
              aria-pressed={modoSelecaoMultipla}
              onClick={aoAlternarModoSelecao}
              disabled={mapaVazio}
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill border px-3.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 ${
                modoSelecaoMultipla
                  ? 'border-focus bg-surface text-text shadow-[0_0_0_3px_var(--focus-halo)]'
                  : 'border-[length:var(--hairline)] border-border bg-surface text-text hover:bg-fill-subtle'
              }`}
            >
              <CheckSquare size={16} strokeWidth={1.5} aria-hidden="true" />
              Selecionar vários
            </button>

            <button
              type="button"
              aria-pressed={resumoAberto}
              onClick={aoAlternarResumo}
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill border px-3.5 text-sm font-medium transition-colors sm:px-4 ${
                resumoAberto
                  ? 'border-focus bg-surface text-text shadow-[0_0_0_3px_var(--focus-halo)]'
                  : 'border-[length:var(--hairline)] border-border bg-surface text-text hover:bg-fill-subtle'
              }`}
            >
              <ListOrdered size={16} strokeWidth={1.5} aria-hidden="true" />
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

        {arestaSelecionadaId && !erroConexaoCanvas && (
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
          onClickCapture={aoCapturarCliqueCanvas}
          onDoubleClick={aoDuploCliqueCanvas}
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            nodesFocusable={false}
            edgesFocusable={false}
            deleteKeyCode={TECLAS_APAGAR_ARESTA}
            selectionKeyCode="Shift"
            multiSelectionKeyCode={TECLAS_SELECAO_MULTIPLA}
            selectionMode={SelectionMode.Partial}
            connectionMode={ConnectionMode.Loose}
            isValidConnection={ehConexaoValida}
            onConnect={aoConectarNoCanvas}
            onNodesChange={aoAlterarNos}
            onEdgesChange={aoAlterarArestas}
            onEdgesDelete={aoExcluirArestas}
            onNodeDragStop={aoSoltarNo}
            onSelectionDragStop={aoSoltarSelecao}
            onNodeClick={aoClicarNo}
            onPaneClick={aoClicarFundo}
            zoomOnDoubleClick={false}
            fitView
            fitViewOptions={{ padding: 0.2 }}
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
                  void fitView({ padding: 0.2, duration: duracaoTransicaoMapa })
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
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-y-auto p-4 pt-44 pb-40 sm:p-6 sm:pt-20">
            <section className="pointer-events-auto w-full max-w-md rounded-card border-[length:var(--hairline)] border-border bg-surface p-6 text-center shadow-sm">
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

        {mostrarPainelLote && (
          <PainelSelecaoLote
            objetivos={estado.objetivos}
            tarefas={estado.tarefas}
            nosSelecionados={nosSelecionados}
            focarAoAbrir={modoSelecaoMultipla}
            aoAlternarChave={alternarChaveSelecionada}
            aoLimparSelecao={limparSelecao}
            aoOrganizarSelecao={aoOrganizarSelecaoNoMapa}
            aoDefinirPrioridadeTarefas={definirPrioridadeTarefas}
            aoConectarTarefas={conectarTarefasAoObjetivo}
            aoDesconectarTarefas={desconectarTarefasDoObjetivo}
            aoConcluirTarefas={concluirTarefas}
            aoExcluirTarefas={aoExcluirTarefasLote}
            aoFechar={fecharPainelLote}
          />
        )}

        <Celebracao
          feedback={feedback}
          preferenciaAnimacoes={estado.configuracoes.animacoes}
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
