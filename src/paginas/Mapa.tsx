import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  ReactFlow,
  ReactFlowProvider,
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
import { LayoutGrid, Map as IconeMapa, Plus, Unlink, X } from 'lucide-react';
import {
  construirElementosMapa,
  extrairTarefaIdDaAresta,
  interpretarConexaoTarefaObjetivo,
  type NoMapa,
} from '../componentes/adaptadorMapa';
import {
  FormularioObjetivo,
  type DadosFormularioObjetivo,
} from '../componentes/FormularioObjetivo';
import { mensagemFalhaConexaoTarefa } from '../componentes/mensagensConexao';
import { mensagemFalhaReplanejamento } from '../componentes/mensagensReplanejamento';
import { NoObjetivo } from '../componentes/NoObjetivo';
import { NoTarefa } from '../componentes/NoTarefa';
import {
  PainelObjetivo,
  type DadosEdicaoObjetivo,
} from '../componentes/PainelObjetivo';
import { PainelTarefa } from '../componentes/PainelTarefa';
import { formatarDataLocal } from '../dominio/datas';
import { progressoDoObjetivo } from '../dominio/progresso';
import type { PosicaoMapa } from '../dominio/tipos';
import { useAppEstado } from '../estado/contexto';

const nodeTypes: NodeTypes = {
  objetivo: NoObjetivo,
  tarefa: NoTarefa,
};

const TECLAS_APAGAR_ARESTA = ['Backspace', 'Delete'];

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
    criarObjetivo,
    editarObjetivo,
    pausarObjetivo,
    retomarObjetivo,
    concluirObjetivo,
    excluirObjetivo,
    concluirTarefa,
    reabrirTarefa,
    criarTarefaLivre,
    editarTituloTarefa,
    conectarTarefaAoObjetivo,
    desconectarTarefaDoObjetivo,
    moverNo,
    organizarMapaPorDia,
    distribuirObjetivo,
  } = useAppEstado();
  const { fitView, screenToFlowPosition } = useReactFlow();
  const [searchParams, setSearchParams] = useSearchParams();
  const hoje = formatarDataLocal(new Date());

  const [formularioAberto, setFormularioAberto] = useState(false);
  const [objetivoSelecionadoId, setObjetivoSelecionadoId] = useState<
    string | null
  >(() => {
    const objetivoDaUrl = searchParams.get('objetivo');
    if (
      objetivoDaUrl &&
      estado.objetivos.some((objetivo) => objetivo.id === objetivoDaUrl)
    ) {
      return objetivoDaUrl;
    }
    return null;
  });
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
  const [tarefaSelecionadaId, setTarefaSelecionadaId] = useState<string | null>(
    null,
  );
  const [arestaSelecionadaId, setArestaSelecionadaId] = useState<string | null>(
    null,
  );
  const [erroConexaoCanvas, setErroConexaoCanvas] = useState<string | null>(
    null,
  );
  const [posicoesArrasto, setPosicoesArrasto] = useState<
    Record<string, PosicaoMapa>
  >({});

  const selecionarObjetivo = useCallback((objetivoId: string) => {
    setFormularioAberto(false);
    setTarefaSelecionadaId(null);
    setArestaSelecionadaId(null);
    setErroDistribuicaoPainel(null);
    setErroConexaoCanvas(null);
    setObjetivoSelecionadoId(objetivoId);
  }, []);

  const selecionarTarefa = useCallback((tarefaId: string) => {
    setFormularioAberto(false);
    setObjetivoSelecionadoId(null);
    setArestaSelecionadaId(null);
    setErroDistribuicaoPainel(null);
    setErroConexaoCanvas(null);
    setTarefaSelecionadaId(tarefaId);
  }, []);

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
      setTarefaSelecionadaId(null);
      setObjetivoSelecionadoId(objetivoId);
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

  const { nodes, edges } = useMemo(
    () =>
      construirElementosMapa({
        estado,
        hoje,
        posicoesArrasto,
        objetivoSelecionadoId,
        tarefaSelecionadaId,
        arestaSelecionadaId,
        aoSelecionarObjetivo: selecionarObjetivo,
        aoSelecionarTarefa: selecionarTarefa,
        aoDistribuirObjetivo: aoDistribuirNoMapa,
      }),
    [
      estado,
      hoje,
      posicoesArrasto,
      objetivoSelecionadoId,
      tarefaSelecionadaId,
      arestaSelecionadaId,
      selecionarObjetivo,
      selecionarTarefa,
      aoDistribuirNoMapa,
    ],
  );

  const aoAlterarNos = useCallback<OnNodesChange<NoMapa>>((changes) => {
    const alteracoesPosicao = changes.getByType('position');
    if (alteracoesPosicao.length === 0) {
      return;
    }

    setPosicoesArrasto((atual) => {
      let mudou = false;
      const proximo = { ...atual };

      for (const mudanca of alteracoesPosicao) {
        if (mudanca.dragging && mudanca.position) {
          proximo[mudanca.id] = mudanca.position;
          mudou = true;
        } else if (!mudanca.dragging && mudanca.id in proximo) {
          delete proximo[mudanca.id];
          mudou = true;
        }
      }

      return mudou ? proximo : atual;
    });
  }, []);

  const aoSoltarNo = useCallback<OnNodeDrag<NoMapa>>(
    (_evento, no) => {
      setPosicoesArrasto((atual) => {
        if (!(no.id in atual)) {
          return atual;
        }
        const proximo = { ...atual };
        delete proximo[no.id];
        return proximo;
      });

      moverNo(no.id, {
        x: Math.round(no.position.x),
        y: Math.round(no.position.y),
      });
    },
    [moverNo],
  );

  const aoClicarNo = useCallback(
    (_evento: React.MouseEvent, no: NoMapa) => {
      if (no.type === 'tarefa') {
        selecionarTarefa(no.data.tarefa.id);
      } else if (no.type === 'objetivo') {
        selecionarObjetivo(no.data.objetivo.id);
      }
    },
    [selecionarObjetivo, selecionarTarefa],
  );

  const aoClicarFundo = useCallback(() => {
    setObjetivoSelecionadoId(null);
    setTarefaSelecionadaId(null);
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
      interpretarConexaoTarefaObjetivo(conexao.source, conexao.target) !== null,
    [],
  );

  const aoConectarNoCanvas = useCallback<OnConnect>(
    (conexao) => {
      const interpretada = interpretarConexaoTarefaObjetivo(
        conexao.source,
        conexao.target,
      );
      if (!interpretada) {
        return;
      }

      const resultado = conectarTarefaAoObjetivo(
        interpretada.tarefaId,
        interpretada.objetivoId,
      );
      if (!resultado.ok) {
        setErroConexaoCanvas(mensagemFalhaConexaoTarefa(resultado.motivo));
        return;
      }

      setErroConexaoCanvas(null);
    },
    [conectarTarefaAoObjetivo],
  );

  const aoExcluirArestas = useCallback<OnEdgesDelete<Edge>>(
    (arestas) => {
      for (const aresta of arestas) {
        const tarefaId = extrairTarefaIdDaAresta(aresta);
        if (!tarefaId) {
          continue;
        }

        const resultado = desconectarTarefaDoObjetivo(tarefaId);
        if (!resultado.ok) {
          setErroConexaoCanvas(mensagemFalhaConexaoTarefa(resultado.motivo));
          return;
        }
      }

      setArestaSelecionadaId(null);
      setErroConexaoCanvas(null);
    },
    [desconectarTarefaDoObjetivo],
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
      setObjetivoSelecionadoId(null);
      setArestaSelecionadaId(null);
      setErroDistribuicaoPainel(null);
      setErroConexaoCanvas(null);
      setTarefaSelecionadaId(novaTarefaId);
    },
    [criarTarefaLivre],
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
    setObjetivoSelecionadoId(null);
    setTarefaSelecionadaId(null);
    setArestaSelecionadaId(null);
    setErroConexaoCanvas(null);
    setFormularioAberto(true);
  }, []);

  const fecharFormulario = useCallback(() => {
    setFormularioAberto(false);
  }, []);

  const fecharPainelObjetivo = useCallback(() => {
    setObjetivoSelecionadoId(null);
    setErroDistribuicaoPainel(null);
  }, []);

  const fecharPainelTarefa = useCallback(() => {
    setTarefaSelecionadaId(null);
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
    const tarefasDoObjetivo = estado.tarefas.filter(
      (tarefa) => tarefa.objetivoId === objetivoSelecionado.id,
    );
    return progressoDoObjetivo(tarefasDoObjetivo);
  }, [estado.tarefas, objetivoSelecionado]);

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
      setObjetivoSelecionadoId(null);
    },
    [excluirObjetivo],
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

        <div className="h-full w-full" onDoubleClick={aoDuploCliqueCanvas}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            nodesFocusable={false}
            edgesFocusable={false}
            deleteKeyCode={TECLAS_APAGAR_ARESTA}
            connectionMode={ConnectionMode.Loose}
            isValidConnection={ehConexaoValida}
            onConnect={aoConectarNoCanvas}
            onNodesChange={aoAlterarNos}
            onEdgesChange={aoAlterarArestas}
            onEdgesDelete={aoExcluirArestas}
            onNodeDragStop={aoSoltarNo}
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

        {mapaVazio && !formularioAberto && (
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
            aoCriar={aoCriarObjetivo}
            aoFechar={fecharFormulario}
          />
        )}

        {objetivoSelecionado && progressoObjetivoSelecionado && (
          <PainelObjetivo
            key={objetivoSelecionado.id}
            objetivo={objetivoSelecionado}
            progresso={progressoObjetivoSelecionado}
            erroExterno={erroDistribuicaoPainel}
            aoSalvar={aoSalvarObjetivo}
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
            aoEditarTitulo={editarTituloTarefa}
            aoConectar={conectarTarefaAoObjetivo}
            aoDesconectar={desconectarTarefaDoObjetivo}
            aoConcluir={concluirTarefa}
            aoReabrir={reabrirTarefa}
            aoFechar={fecharPainelTarefa}
          />
        )}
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
