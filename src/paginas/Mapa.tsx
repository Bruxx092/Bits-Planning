import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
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
  CheckSquare,
  LayoutGrid,
  ListOrdered,
  Map as IconeMapa,
  Plus,
  Unlink,
  X,
} from 'lucide-react';
import {
  classificarNosSelecionados,
  construirElementosMapa,
  extrairFilhoIdDaArestaHierarquia,
  extrairTarefaIdDaAresta,
  interpretarConexaoHierarquia,
  interpretarConexaoTarefaObjetivo,
  type NoMapa,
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
import {
  contribuicaoDaTarefa,
  progressoAgregado,
  ritmoNecessario,
} from '../dominio/hierarquia';
import { chaveNoObjetivo, chaveNoTarefa } from '../dominio/mapa';
import { alocarTarefasDoDia } from '../dominio/prioridade';
import type { PosicaoMapa } from '../dominio/tipos';
import { useAppEstado } from '../estado/contexto';

const nodeTypes: NodeTypes = {
  objetivo: NoObjetivo,
  tarefa: NoTarefa,
};

const TECLAS_APAGAR_ARESTA = ['Backspace', 'Delete'];
const TECLAS_SELECAO_MULTIPLA = ['Meta', 'Control'];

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

function CanvasMapa() {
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
    conectarTarefaAoObjetivo,
    conectarTarefasAoObjetivo,
    desconectarTarefaDoObjetivo,
    desconectarTarefasDoObjetivo,
    moverNos,
    organizarMapaPorDia,
    distribuirObjetivo,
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
  const { fitView, screenToFlowPosition } = useReactFlow();
  const [searchParams, setSearchParams] = useSearchParams();
  const hoje = formatarDataLocal(new Date());

  const [formularioAberto, setFormularioAberto] = useState(false);
  const [resumoAberto, setResumoAberto] = useState(false);
  const [modoSelecaoMultipla, setModoSelecaoMultipla] = useState(false);
  const [nosSelecionados, setNosSelecionados] = useState<ReadonlySet<string>>(
    () => {
      const objetivoDaUrl = searchParams.get('objetivo');
      if (
        objetivoDaUrl &&
        estado.objetivos.some((objetivo) => objetivo.id === objetivoDaUrl)
      ) {
        return new Set([chaveNoObjetivo(objetivoDaUrl)]);
      }
      return new Set();
    },
  );
  const [erroDistribuicaoPainel, setErroDistribuicaoPainel] = useState<
    string | null
  >(null);

  useEffect(() => {
    if (searchParams.has('objetivo')) {
      const proximos = new URLSearchParams(searchParams);
      proximos.delete('objetivo');
      setSearchParams(proximos, { replace: true });
    }
  }, [searchParams, setSearchParams]);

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

  const [arestaSelecionadaId, setArestaSelecionadaId] = useState<string | null>(
    null,
  );
  const [erroConexaoCanvas, setErroConexaoCanvas] = useState<string | null>(
    null,
  );
  const [posicoesArrasto, setPosicoesArrasto] = useState<
    Record<string, PosicaoMapa>
  >({});
  const refArrastoRecente = useRef(false);

  const alternarChaveSelecionada = useCallback((chaveNo: string) => {
    setFormularioAberto(false);
    setResumoAberto(false);
    setArestaSelecionadaId(null);
    setErroDistribuicaoPainel(null);
    setErroConexaoCanvas(null);
    setNosSelecionados((atual) => {
      const proximo = new Set(atual);
      if (proximo.has(chaveNo)) {
        proximo.delete(chaveNo);
      } else {
        proximo.add(chaveNo);
      }
      return proximo;
    });
  }, []);

  const selecionarChave = useCallback(
    (chaveNo: string, alternarMultiplo: boolean) => {
      if (alternarMultiplo || modoSelecaoMultipla) {
        alternarChaveSelecionada(chaveNo);
        return;
      }

      setFormularioAberto(false);
      setResumoAberto(false);
      setArestaSelecionadaId(null);
      setErroDistribuicaoPainel(null);
      setErroConexaoCanvas(null);
      setNosSelecionados(new Set([chaveNo]));
    },
    [modoSelecaoMultipla, alternarChaveSelecionada],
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
        setErroDistribuicaoPainel(null);
        return;
      }

      const objetivo = estado.objetivos.find((item) => item.id === objetivoId);
      setFormularioAberto(false);
      setResumoAberto(false);
      setModoSelecaoMultipla(false);
      setNosSelecionados(new Set([chaveNoObjetivo(objetivoId)]));
      setErroDistribuicaoPainel(
        mensagemFalhaReplanejamento(
          objetivo?.titulo ?? 'este objetivo',
          resultado.motivo,
        ),
      );
    },
    [distribuirObjetivo, estado.objetivos],
  );

  const aoDistribuirNoPainel = useCallback(
    (objetivoId: string) => {
      const resultado = distribuirObjetivo(objetivoId);
      if (resultado.ok) {
        setPosicoesArrasto({});
        setErroDistribuicaoPainel(null);
      }
      return resultado;
    },
    [distribuirObjetivo],
  );

  const aoCriarTarefaNoObjetivo = useCallback(
    (objetivoId: string) => {
      const novaTarefaId = criarTarefaNoObjetivo(objetivoId);
      setFormularioAberto(false);
      setResumoAberto(false);
      setModoSelecaoMultipla(false);
      setArestaSelecionadaId(null);
      setErroDistribuicaoPainel(null);
      setErroConexaoCanvas(null);
      setNosSelecionados(new Set([chaveNoTarefa(novaTarefaId)]));
    },
    [criarTarefaNoObjetivo],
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
        aoSelecionarObjetivo: selecionarObjetivo,
        aoSelecionarTarefa: selecionarTarefa,
        aoDistribuirObjetivo: aoDistribuirNoMapa,
        aoAdicionarTarefaNoObjetivo: aoCriarTarefaNoObjetivo,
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
      selecionarObjetivo,
      selecionarTarefa,
      aoDistribuirNoMapa,
      aoCriarTarefaNoObjetivo,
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
      if (alteracoesSelecao.some((mudanca) => mudanca.selected)) {
        setFormularioAberto(false);
        setResumoAberto(false);
        setArestaSelecionadaId(null);
        setErroConexaoCanvas(null);
      }

      setNosSelecionados((atual) => {
        let mudou = false;
        const proximo = new Set(atual);
        for (const mudanca of alteracoesSelecao) {
          if (mudanca.selected && !proximo.has(mudanca.id)) {
            proximo.add(mudanca.id);
            mudou = true;
          } else if (!mudanca.selected && proximo.has(mudanca.id)) {
            proximo.delete(mudanca.id);
            mudou = true;
          }
        }
        return mudou ? proximo : atual;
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
    setNosSelecionados(new Set());
    setArestaSelecionadaId(null);
    setErroConexaoCanvas(null);
  }, []);

  const aoAlterarArestas = useCallback<OnEdgesChange<Edge>>((changes) => {
    const selecoes = changes.getByType('select');
    if (selecoes.length === 0) {
      return;
    }

    setArestaSelecionadaId((atual) => {
      let proxima = atual;
      for (const selecao of selecoes) {
        if (selecao.selected) {
          proxima = selecao.id;
        } else if (proxima === selecao.id) {
          proxima = null;
        }
      }
      return proxima;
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
        if (!resultado.ok) {
          setErroConexaoCanvas(mensagemFalhaConexaoTarefa(resultado.motivo));
          return;
        }

        setErroConexaoCanvas(null);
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
        if (!resultado.ok) {
          setErroConexaoCanvas(mensagemFalhaHierarquiaObjetivo(resultado.motivo));
          return;
        }

        setErroConexaoCanvas(null);
      }
    },
    [conectarTarefaAoObjetivo, definirPaiObjetivo],
  );

  const aoExcluirArestas = useCallback<OnEdgesDelete<Edge>>(
    (arestas) => {
      for (const aresta of arestas) {
        const tarefaId = extrairTarefaIdDaAresta(aresta);
        if (tarefaId) {
          const resultado = desconectarTarefaDoObjetivo(tarefaId);
          if (!resultado.ok) {
            setErroConexaoCanvas(mensagemFalhaConexaoTarefa(resultado.motivo));
            return;
          }
          continue;
        }

        const filhoId = extrairFilhoIdDaArestaHierarquia(aresta);
        if (filhoId) {
          definirPaiObjetivo(filhoId, null);
        }
      }

      setArestaSelecionadaId(null);
      setErroConexaoCanvas(null);
    },
    [desconectarTarefaDoObjetivo, definirPaiObjetivo],
  );

  const aoDesligarArestaSelecionada = useCallback(() => {
    if (!arestaSelecionadaId) {
      return;
    }
    const aresta = edges.find((item) => item.id === arestaSelecionadaId);
    if (!aresta) {
      setArestaSelecionadaId(null);
      return;
    }
    aoExcluirArestas([aresta]);
  }, [arestaSelecionadaId, edges, aoExcluirArestas]);

  const aoCriarTarefaLivre = useCallback(
    (posicao?: PosicaoMapa) => {
      const novaTarefaId = criarTarefaLivre({ posicao });
      setFormularioAberto(false);
      setResumoAberto(false);
      setModoSelecaoMultipla(false);
      setArestaSelecionadaId(null);
      setErroDistribuicaoPainel(null);
      setErroConexaoCanvas(null);
      setNosSelecionados(new Set([chaveNoTarefa(novaTarefaId)]));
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
    setModoSelecaoMultipla(false);
    setResumoAberto(false);
    setNosSelecionados(new Set());
    setArestaSelecionadaId(null);
    setErroConexaoCanvas(null);
    setFormularioAberto(true);
  }, []);

  const fecharFormulario = useCallback(() => {
    setFormularioAberto(false);
  }, []);

  const aoAlternarResumo = useCallback(() => {
    setFormularioAberto(false);
    setModoSelecaoMultipla(false);
    setNosSelecionados(new Set());
    setArestaSelecionadaId(null);
    setErroDistribuicaoPainel(null);
    setErroConexaoCanvas(null);
    setResumoAberto((atual) => !atual);
  }, []);

  const fecharResumo = useCallback(() => {
    setResumoAberto(false);
  }, []);

  const selecionarObjetivoDoResumo = useCallback(
    (objetivoId: string) => {
      const chave = chaveNoObjetivo(objetivoId);
      setResumoAberto(false);
      setFormularioAberto(false);
      setModoSelecaoMultipla(false);
      setArestaSelecionadaId(null);
      setErroDistribuicaoPainel(null);
      setErroConexaoCanvas(null);
      setNosSelecionados(new Set([chave]));
      requestAnimationFrame(() => {
        void fitView({ nodes: [{ id: chave }], padding: 0.5, duration: 250 });
      });
    },
    [fitView],
  );

  const fecharPainelObjetivo = useCallback(() => {
    setNosSelecionados(new Set());
    setErroDistribuicaoPainel(null);
  }, []);

  const fecharPainelTarefa = useCallback(() => {
    setNosSelecionados(new Set());
  }, []);

  const limparSelecaoLote = useCallback(() => {
    setNosSelecionados(new Set());
  }, []);

  const fecharPainelLote = useCallback(() => {
    setModoSelecaoMultipla(false);
    setNosSelecionados(new Set());
  }, []);

  const aoAlternarModoSelecao = useCallback(() => {
    setFormularioAberto(false);
    setResumoAberto(false);
    setArestaSelecionadaId(null);
    setErroDistribuicaoPainel(null);
    setErroConexaoCanvas(null);
    setModoSelecaoMultipla((atual) => {
      if (atual) {
        setNosSelecionados(new Set());
        return false;
      }
      return true;
    });
  }, []);

  const aoCriarObjetivo = useCallback(
    (dados: DadosFormularioObjetivo) => {
      criarObjetivo(dados);
      setFormularioAberto(false);
      requestAnimationFrame(() => {
        void fitView({ padding: 0.2, duration: 250 });
      });
    },
    [criarObjetivo, fitView],
  );

  const aoOrganizarPorDia = useCallback(() => {
    setPosicoesArrasto({});
    organizarMapaPorDia();
    requestAnimationFrame(() => {
      void fitView({ padding: 0.2, duration: 250 });
    });
  }, [organizarMapaPorDia, fitView]);

  const selecaoClassificada = useMemo(
    () => classificarNosSelecionados(nosSelecionados),
    [nosSelecionados],
  );

  const mostrarPainelLote =
    modoSelecaoMultipla || nosSelecionados.size >= 2;

  const objetivoSelecionadoId =
    !mostrarPainelLote &&
    selecaoClassificada.objetivoIds.length === 1 &&
    selecaoClassificada.tarefaIds.length === 0
      ? (selecaoClassificada.objetivoIds[0] ?? null)
      : null;

  const tarefaSelecionadaId =
    !mostrarPainelLote &&
    selecaoClassificada.tarefaIds.length === 1 &&
    selecaoClassificada.objetivoIds.length === 0
      ? (selecaoClassificada.tarefaIds[0] ?? null)
      : null;

  const objetivoSelecionado = useMemo(
    () =>
      objetivoSelecionadoId
        ? (estado.objetivos.find((o) => o.id === objetivoSelecionadoId) ?? null)
        : null,
    [estado.objetivos, objetivoSelecionadoId],
  );

  const progressoObjetivoSelecionado = useMemo(() => {
    if (!objetivoSelecionado) {
      return null;
    }
    return progressoAgregado(
      objetivoSelecionado.id,
      estado.objetivos,
      estado.tarefas,
    );
  }, [estado.objetivos, estado.tarefas, objetivoSelecionado]);

  const ritmoObjetivoSelecionado = useMemo(() => {
    if (!objetivoSelecionado || !progressoObjetivoSelecionado) {
      return undefined;
    }
    return ritmoNecessario({
      tarefasRestantes: Math.max(
        0,
        progressoObjetivoSelecionado.total - progressoObjetivoSelecionado.feitos,
      ),
      prazo: objetivoSelecionado.prazo,
      diasAtivos: objetivoSelecionado.diasAtivos,
      hoje,
    });
  }, [hoje, objetivoSelecionado, progressoObjetivoSelecionado]);

  const temPendentesPropriasObjetivoSelecionado = useMemo(() => {
    if (!objetivoSelecionado) {
      return false;
    }
    return estado.tarefas.some(
      (tarefa) =>
        tarefa.objetivoId === objetivoSelecionado.id &&
        tarefa.status === 'pendente',
    );
  }, [estado.tarefas, objetivoSelecionado]);

  const quantidadeFilhosObjetivoSelecionado = useMemo(() => {
    if (!objetivoSelecionado) {
      return 0;
    }
    return estado.objetivos.filter(
      (objetivo) => objetivo.paiId === objetivoSelecionado.id,
    ).length;
  }, [estado.objetivos, objetivoSelecionado]);

  const aoSalvarObjetivo = useCallback(
    (dados: DadosEdicaoObjetivo) => {
      if (!objetivoSelecionadoId) {
        return;
      }
      setErroDistribuicaoPainel(null);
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
      setNosSelecionados(new Set());
    },
    [excluirObjetivo],
  );

  const aoExcluirTarefaIndividual = useCallback(
    (tarefaId: string) => {
      excluirTarefas([tarefaId]);
      setNosSelecionados(new Set());
    },
    [excluirTarefas],
  );

  const aoExcluirTarefasLote = useCallback(
    (tarefaIds: readonly string[]) => {
      excluirTarefas(tarefaIds);
      const chavesRemovidas = new Set(tarefaIds.map(chaveNoTarefa));
      setNosSelecionados((atual) => {
        const proximo = new Set<string>();
        for (const chave of atual) {
          if (!chavesRemovidas.has(chave)) {
            proximo.add(chave);
          }
        }
        return proximo;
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
    <main className="relative flex-1 overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-4 z-10 flex justify-center px-4">
        <div
          role="toolbar"
          aria-label="Ações do Mapa"
          className="pointer-events-auto inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface/90 p-1.5 shadow-sm backdrop-blur-md"
        >
            <button
              type="button"
              onClick={abrirFormulario}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill bg-btn-primary-bg px-4 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
            >
              <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
              Novo objetivo
            </button>

            <button
              type="button"
              onClick={() => aoCriarTarefaLivre()}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
            >
              <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
              Nova tarefa
            </button>

            <button
              type="button"
              onClick={aoOrganizarPorDia}
              disabled={mapaVazio}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle disabled:cursor-not-allowed disabled:opacity-50"
            >
              <LayoutGrid size={16} strokeWidth={1.5} aria-hidden="true" />
              Organizar por dia
            </button>

            <button
              type="button"
              aria-pressed={modoSelecaoMultipla}
              onClick={aoAlternarModoSelecao}
              disabled={mapaVazio}
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill border px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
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
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill border px-4 text-sm font-medium transition-colors ${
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
        </div>

        {erroConexaoCanvas && (
          <div className="pointer-events-none absolute inset-x-0 top-20 z-10 flex justify-center px-4">
            <div
              role="alert"
              className="pointer-events-auto flex max-w-md items-center gap-3 rounded-row border border-late-border bg-late-bg px-4 py-2.5 text-sm font-medium text-late-text shadow-sm"
            >
              <span>{erroConexaoCanvas}</span>
              <button
                type="button"
                onClick={() => setErroConexaoCanvas(null)}
                aria-label="Fechar aviso"
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-pill text-late-text transition-colors hover:bg-surface/60"
              >
                <X size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {arestaSelecionadaId && !erroConexaoCanvas && (
          <div className="pointer-events-none absolute inset-x-0 top-20 z-10 flex justify-center px-4">
            <button
              type="button"
              onClick={aoDesligarArestaSelecionada}
              className="pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface/95 px-4 text-sm font-medium text-text shadow-sm backdrop-blur-md transition-colors hover:bg-fill-subtle"
            >
              <Unlink size={15} strokeWidth={1.5} aria-hidden="true" />
              Desligar ligação
            </button>
          </div>
        )}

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
            <Controls position="bottom-right" showInteractive={false} />
          </ReactFlow>
        </div>

        {mapaVazio && !formularioAberto && !resumoAberto && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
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
              <button
                type="button"
                onClick={abrirFormulario}
                className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill bg-btn-primary-bg px-5 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
              >
                <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                Criar primeiro objetivo
              </button>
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

        {objetivoSelecionado && progressoObjetivoSelecionado && (
          <PainelObjetivo
            key={objetivoSelecionado.id}
            objetivo={objetivoSelecionado}
            objetivos={estado.objetivos}
            progresso={progressoObjetivoSelecionado}
            ritmo={ritmoObjetivoSelecionado}
            temPendentesProprias={temPendentesPropriasObjetivoSelecionado}
            quantidadeFilhos={quantidadeFilhosObjetivoSelecionado}
            marcoRecente={marcosRecentesIds.has(objetivoSelecionado.id)}
            modoAnimacao={modoAnimacao}
            erroExterno={erroDistribuicaoPainel}
            aoSalvar={aoSalvarObjetivo}
            aoAdicionarTarefa={aoCriarTarefaNoObjetivo}
            aoDistribuir={aoDistribuirNoPainel}
            aoPausar={pausarObjetivo}
            aoRetomar={retomarObjetivo}
            aoConcluir={concluirObjetivo}
            aoExcluir={aoExcluirObjetivo}
            aoFechar={fecharPainelObjetivo}
          />
        )}

        {tarefaSelecionada && (
          <PainelTarefa
            key={tarefaSelecionada.id}
            tarefa={tarefaSelecionada}
            objetivo={objetivoDaTarefa}
            objetivos={estado.objetivos}
            contribuicoes={contribuicoesTarefaSelecionada}
            aoEditarTitulo={editarTituloTarefa}
            aoConectar={conectarTarefaAoObjetivo}
            aoDesconectar={desconectarTarefaDoObjetivo}
            aoConcluir={concluirTarefa}
            aoReabrir={reabrirTarefa}
            aoExcluir={aoExcluirTarefaIndividual}
            aoFechar={fecharPainelTarefa}
          />
        )}

        {resumoAberto && (
          <PainelResumo
            alocacao={alocacaoDia}
            objetivos={estado.objetivos}
            tarefas={estado.tarefas}
            conquistas={estado.conquistas}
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
            aoLimparSelecao={limparSelecaoLote}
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

export function Mapa() {
  return (
    <ReactFlowProvider>
      <CanvasMapa />
    </ReactFlowProvider>
  );
}
