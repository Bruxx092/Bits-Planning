import { useMemo, useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  ExternalLink,
  GripVertical,
  Lock,
  Target,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AvatarObjetivo } from '../componentes/AvatarObjetivo';
import { BarraFiltroMapas } from '../componentes/BarraFiltroMapas';
import { BarraFiltroTags } from '../componentes/BarraFiltroTags';
import { Celebracao } from '../componentes/Celebracao';
import { obterEstiloCorCategoria } from '../componentes/estiloCorCategoria';
import { FocoSemanaCard } from '../componentes/FocoSemanaCard';
import { formatarTextoBloqueadores } from '../componentes/formatadoresDependencias';
import { mensagemLimiteAoAgendarTarefa } from '../componentes/mensagensLimiteDiario';
import { PainelTarefa } from '../componentes/PainelTarefa';
import { ListaTagsCompacta } from '../componentes/PilhaTag';
import { rotaMapaOuInicio } from '../componentes/rotasMapa';
import { SeloBloqueio } from '../componentes/SeloBloqueio';
import { SeloMapa } from '../componentes/SeloMapa';
import { SeloObjetivo } from '../componentes/SeloObjetivo';
import { SeloPrioridade } from '../componentes/SeloPrioridade';
import { usePrefereMovimentoReduzido } from '../componentes/usePrefereMovimentoReduzido';
import { resolverModoAnimacao } from '../dominio/conquistas';
import { formatarDataLocal } from '../dominio/datas';
import { obterBloqueadoresTarefa } from '../dominio/dependencias';
import { contribuicaoDaTarefa } from '../dominio/hierarquia';
import { contarTarefasPendentesPorDiaNosMapas } from '../dominio/limiteDiario';
import { ICONE_NENHUM } from '../dominio/links';
import {
  deslocarSemana,
  formatarIntervaloSemana,
  inicioDaSemana,
} from '../dominio/semana';
import { tarefaEstaAtrasada } from '../dominio/tarefas';
import type { DataLocal, Tag } from '../dominio/tipos';
import { montarDadosSemanaMultimapa } from '../dominio/visaoMultimapa';
import { useAppEstado } from '../estado/contexto';

interface SemanaProps {
  readonly painelExternoAberto?: boolean;
}

export function Semana({ painelExternoAberto = false }: SemanaProps = {}) {
  const {
    estado,
    mapaAtivo,
    revisaoHistorico,
    feedback,
    concluirTarefa,
    excluirTarefas,
    reabrirTarefa,
    editarTituloTarefa,
    definirDataPlanejadaTarefa,
    definirLinkTarefa,
    definirIconeTarefa,
    definirPrioridadeTarefa,
    conectarTarefaAoObjetivo,
    desconectarTarefaDoObjetivo,
    adicionarBloqueioTarefa,
    removerBloqueioTarefa,
    criarTag,
    atualizarTag,
    excluirTag,
    definirTagsTarefa,
    salvarReflexaoConquista,
    definirFocoSemanal,
    limparFocoSemanal,
    dispensarAvisoTarefa,
    dispensarMarco,
    dispensarCelebracao,
  } = useAppEstado();

  const hoje = formatarDataLocal(new Date());
  const semanaAtual = inicioDaSemana(hoje);
  const prefereMovimentoReduzido = usePrefereMovimentoReduzido();
  const modoAnimacao = resolverModoAnimacao(
    estado.configuracoes.animacoes,
    prefereMovimentoReduzido,
  );
  const [inicioSemanaExibida, setInicioSemanaExibida] =
    useState<DataLocal>(semanaAtual);
  const [tarefaSelecionadaId, setTarefaSelecionadaId] = useState<string | null>(
    null,
  );
  const [tarefaArrastadaId, setTarefaArrastadaId] = useState<string | null>(
    null,
  );
  const [colunaAlvoDrag, setColunaAlvoDrag] = useState<DataLocal | null>(null);
  const [alertaMovimento, setAlertaMovimento] = useState<string | null>(null);
  const [mapaFiltroIdBruto, setMapaFiltroIdBruto] = useState<string | null>(
    null,
  );
  const [filtroTagIdsBruto, setFiltroTagIdsBruto] = useState<string[]>([]);
  const [revisaoAnterior, setRevisaoAnterior] = useState(revisaoHistorico);

  if (revisaoHistorico !== revisaoAnterior) {
    setRevisaoAnterior(revisaoHistorico);
    setAlertaMovimento(null);
    if (
      tarefaSelecionadaId !== null &&
      !estado.mapas.some((mapa) =>
        mapa.tarefas.some((tarefa) => tarefa.id === tarefaSelecionadaId),
      )
    ) {
      setTarefaSelecionadaId(null);
    }
  }

  const tagsPorId = useMemo(
    () => new Map<string, Tag>(estado.tags.map((tag) => [tag.id, tag])),
    [estado.tags],
  );

  const filtroTagIds = useMemo(() => {
    if (filtroTagIdsBruto.length === 0) {
      return [];
    }
    return filtroTagIdsBruto.filter((id) => tagsPorId.has(id));
  }, [filtroTagIdsBruto, tagsPorId]);

  function alternarFiltroTag(tagId: string) {
    setFiltroTagIdsBruto((atual) =>
      atual.includes(tagId)
        ? atual.filter((id) => id !== tagId)
        : [...atual, tagId],
    );
  }

  function limparFiltroTags() {
    setFiltroTagIdsBruto([]);
  }

  function aoExcluirTag(tagId: string) {
    setFiltroTagIdsBruto((atual) => atual.filter((id) => id !== tagId));
    excluirTag(tagId);
  }

  function aoSelecionarMapaFiltro(mapaId: string | null) {
    setMapaFiltroIdBruto(mapaId);
    setAlertaMovimento(null);
  }

  const dadosSemana = useMemo(
    () =>
      montarDadosSemanaMultimapa({
        mapas: estado.mapas,
        focosSemanais: estado.focosSemanais,
        mapaFiltroId: mapaFiltroIdBruto,
        filtroTagIds,
        dataReferencia: inicioSemanaExibida,
        hoje,
        limiteDiario: estado.configuracoes.limiteDiarioTarefas,
      }),
    [
      estado.mapas,
      estado.focosSemanais,
      mapaFiltroIdBruto,
      filtroTagIds,
      inicioSemanaExibida,
      hoje,
      estado.configuracoes.limiteDiarioTarefas,
    ],
  );

  const {
    mapaFiltroIdEfetivo,
    exibirOrigemMapa,
    objetivosNoEscopo,
    tarefasNoEscopo,
    objetivosPorId,
    mapaPorTarefaId,
    coresEfetivasPorObjetivo,
    quadro,
    colunasComResumo,
    focoSemana,
    mapaDoFoco,
  } = dadosSemana;

  const mapaDaTarefaSelecionada = useMemo(
    () =>
      tarefaSelecionadaId
        ? (mapaPorTarefaId.get(tarefaSelecionadaId) ?? null)
        : null,
    [mapaPorTarefaId, tarefaSelecionadaId],
  );

  const tarefaSelecionada = useMemo(
    () =>
      tarefaSelecionadaId && mapaDaTarefaSelecionada
        ? (mapaDaTarefaSelecionada.tarefas.find(
            (tarefa) => tarefa.id === tarefaSelecionadaId,
          ) ?? null)
        : null,
    [mapaDaTarefaSelecionada, tarefaSelecionadaId],
  );

  const objetivoDaTarefaSelecionada = useMemo(
    () =>
      tarefaSelecionada?.objetivoId
        ? (objetivosPorId.get(tarefaSelecionada.objetivoId) ?? null)
        : null,
    [objetivosPorId, tarefaSelecionada],
  );

  const contribuicoesTarefaSelecionada = useMemo(
    () =>
      tarefaSelecionada && mapaDaTarefaSelecionada
        ? contribuicaoDaTarefa(
            tarefaSelecionada.id,
            mapaDaTarefaSelecionada.objetivos,
            mapaDaTarefaSelecionada.tarefas,
          )
        : [],
    [mapaDaTarefaSelecionada, tarefaSelecionada],
  );

  const existentesExternosTarefaSelecionada = useMemo(
    () =>
      mapaDaTarefaSelecionada
        ? contarTarefasPendentesPorDiaNosMapas(estado.mapas, {
            ignorarMapaId: mapaDaTarefaSelecionada.id,
          })
        : undefined,
    [estado.mapas, mapaDaTarefaSelecionada],
  );

  const tarefaArrastada = useMemo(() => {
    if (!tarefaArrastadaId) {
      return undefined;
    }
    const mapa = mapaPorTarefaId.get(tarefaArrastadaId);
    return mapa?.tarefas.find((item) => item.id === tarefaArrastadaId);
  }, [mapaPorTarefaId, tarefaArrastadaId]);

  const estaNaSemanaAtual = quadro.inicioSemana === semanaAtual;

  const totalTarefasVisiveisSemana = useMemo(
    () =>
      colunasComResumo.reduce(
        (acumulado, item) => acumulado + item.tarefasVisiveis.length,
        0,
      ),
    [colunasComResumo],
  );

  const resumoFiltroTags =
    filtroTagIds.length > 0
      ? totalTarefasVisiveisSemana === 0
        ? 'Nenhuma tarefa nesta semana'
        : totalTarefasVisiveisSemana === 1
          ? '1 tarefa nesta semana'
          : `${totalTarefasVisiveisSemana} tarefas nesta semana`
      : null;

  const mostrarMapaOrigemNoFoco =
    exibirOrigemMapa ||
    (mapaDoFoco !== null &&
      mapaFiltroIdEfetivo !== null &&
      mapaDoFoco.id !== mapaFiltroIdEfetivo);

  function aoMoverTarefaParaDia(tarefaId: string, novaData: DataLocal) {
    setAlertaMovimento(null);
    const resultado = definirDataPlanejadaTarefa(tarefaId, novaData);
    if (!resultado.ok) {
      if (resultado.motivo === 'LIMITE_DIARIO_EXCEDIDO') {
        const violacao = resultado.violacoesLimite[0];
        setAlertaMovimento(
          violacao
            ? mensagemLimiteAoAgendarTarefa(violacao)
            : 'Limite diário de tarefas atingido para esta data.',
        );
      } else {
        setAlertaMovimento('Não foi possível agendar a tarefa para esta data.');
      }
    }
  }

  function aoIniciarArraste(evento: DragEvent<HTMLLIElement>, tarefaId: string) {
    evento.dataTransfer.effectAllowed = 'move';
    evento.dataTransfer.setData('text/plain', tarefaId);
    setTarefaArrastadaId(tarefaId);
    setAlertaMovimento(null);
  }

  function aoTerminarArraste() {
    setTarefaArrastadaId(null);
    setColunaAlvoDrag(null);
  }

  function aoArrastarSobreColuna(
    evento: DragEvent<HTMLElement>,
    dataColuna: DataLocal,
  ) {
    evento.preventDefault();
    evento.dataTransfer.dropEffect = 'move';
    if (colunaAlvoDrag !== dataColuna) {
      setColunaAlvoDrag(dataColuna);
    }
  }

  function aoSairDaColuna(
    evento: DragEvent<HTMLElement>,
    dataColuna: DataLocal,
  ) {
    if (
      evento.relatedTarget instanceof Node &&
      evento.currentTarget.contains(evento.relatedTarget)
    ) {
      return;
    }
    if (colunaAlvoDrag === dataColuna) {
      setColunaAlvoDrag(null);
    }
  }

  function aoSoltarNaColuna(
    evento: DragEvent<HTMLElement>,
    dataColuna: DataLocal,
  ) {
    evento.preventDefault();
    const tarefaId =
      evento.dataTransfer.getData('text/plain') || tarefaArrastadaId;
    setColunaAlvoDrag(null);
    setTarefaArrastadaId(null);
    if (!tarefaId) {
      return;
    }
    aoMoverTarefaParaDia(tarefaId, dataColuna);
  }

  function aoNavegarSemana(proximaSemana: DataLocal) {
    setInicioSemanaExibida(proximaSemana);
    setAlertaMovimento(null);
  }

  function aoIrParaDia(dataDia: DataLocal) {
    const elemento = document.getElementById(`semana-dia-${dataDia}`);
    if (elemento && typeof elemento.scrollIntoView === 'function') {
      elemento.scrollIntoView({
        behavior: modoAnimacao === 'normal' ? 'smooth' : 'auto',
        block: 'start',
      });
    }
  }

  return (
    <main className="relative min-h-0 flex-1 overflow-clip bg-canvas">
      <div className="h-full w-full overflow-x-hidden overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[1760px] flex-col gap-3.5 px-2.5 py-3.5 sm:gap-5 sm:px-6 sm:py-8">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-[-0.015em] text-text sm:text-xl">
                Semana
              </h2>
              <p className="mt-0.5 text-xs text-text-2 tabular-nums sm:mt-1 sm:text-sm">
                {formatarIntervaloSemana(quadro.inicioSemana)}
              </p>
            </div>

            <div
              role="group"
              aria-label="Navegação entre semanas"
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                aria-label="Semana anterior"
                onClick={() =>
                  aoNavegarSemana(deslocarSemana(inicioSemanaExibida, -1))
                }
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-2.5 text-xs font-medium text-text transition-colors hover:bg-fill-subtle sm:px-3.5 sm:text-sm"
              >
                <ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" />
                <span className="sm:hidden">Anterior</span>
                <span className="hidden sm:inline">Semana anterior</span>
              </button>
              <button
                type="button"
                onClick={() => aoNavegarSemana(semanaAtual)}
                aria-pressed={estaNaSemanaAtual}
                className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] px-3 text-xs font-medium transition-colors sm:px-3.5 sm:text-sm ${
                  estaNaSemanaAtual
                    ? 'border-focus/40 bg-focus-halo/30 text-text'
                    : 'border-border bg-surface text-text-2 hover:bg-fill-subtle hover:text-text'
                }`}
              >
                Esta semana
              </button>
              <button
                type="button"
                aria-label="Próxima semana"
                onClick={() =>
                  aoNavegarSemana(deslocarSemana(inicioSemanaExibida, 1))
                }
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-2.5 text-xs font-medium text-text transition-colors hover:bg-fill-subtle sm:px-3.5 sm:text-sm"
              >
                <span className="sm:hidden">Próxima</span>
                <span className="hidden sm:inline">Próxima semana</span>
                <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          </div>

          <FocoSemanaCard
            key={quadro.inicioSemana}
            foco={focoSemana}
            mapaId={mapaFiltroIdEfetivo ?? mapaAtivo?.id ?? null}
            mapas={estado.mapas}
            mapaDoFoco={mapaDoFoco}
            mostrarMapaOrigem={mostrarMapaOrigemNoFoco}
            objetivos={objetivosNoEscopo}
            tarefas={tarefasNoEscopo}
            revisaoHistorico={revisaoHistorico}
            aoSalvar={definirFocoSemanal}
            aoLimpar={limparFocoSemanal}
          />

          <BarraFiltroMapas
            mapas={estado.mapas}
            mapaFiltroId={mapaFiltroIdEfetivo}
            aoSelecionarMapaFiltro={aoSelecionarMapaFiltro}
          />

          <BarraFiltroTags
            tags={estado.tags}
            tagIdsSelecionadas={filtroTagIds}
            aoAlternarTag={alternarFiltroTag}
            aoLimparFiltro={limparFiltroTags}
            resumoContagem={resumoFiltroTags}
          />

          <nav
            aria-label="Ir para um dia da semana"
            className="grid grid-cols-7 gap-0.5 md:hidden"
          >
            {colunasComResumo.map(({ coluna, diaConcluido }) => {
              const corIndicador = coluna.acimaDoLimite
                ? 'bg-late-icon'
                : coluna.atingiuLimite
                  ? 'bg-priority-icon'
                  : diaConcluido
                    ? 'bg-done-icon'
                    : coluna.tarefas.length > 0
                      ? 'bg-text-2'
                      : 'bg-transparent';
              const numeroDia = coluna.dataCurta.split('/')[0] ?? '';

              return (
                <button
                  key={coluna.data}
                  type="button"
                  onClick={() => aoIrParaDia(coluna.data)}
                  aria-label={`Ir para ${coluna.rotuloCompleto}, ${coluna.dataCurta} (${coluna.pendentesNoLimite} de ${coluna.limiteDiario})`}
                  className={`flex min-h-[44px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-row border px-0.5 text-[11px] leading-tight tabular-nums transition-colors ${
                    coluna.ehHoje
                      ? 'border-focus/55 bg-focus-halo/25 font-semibold text-text'
                      : 'border-[length:var(--hairline)] border-border bg-surface text-text-2 hover:bg-fill-subtle hover:text-text'
                  }`}
                >
                  <span>{coluna.rotuloCurto}</span>
                  <span className="text-xs font-medium text-text">
                    {numeroDia}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-pill ${corIndicador}`}
                  />
                </button>
              );
            })}
          </nav>

          {alertaMovimento && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 rounded-card border border-late-border bg-late-bg px-4 py-3 text-sm font-medium text-late-text"
            >
              <div className="flex min-w-0 items-start gap-2.5 pt-2">
                <AlertTriangle
                  size={16}
                  strokeWidth={1.5}
                  className="mt-0.5 shrink-0 text-late-icon"
                  aria-hidden="true"
                />
                <span className="min-w-0 break-words">{alertaMovimento}</span>
              </div>
              <button
                type="button"
                onClick={() => setAlertaMovimento(null)}
                aria-label="Fechar alerta de limite diário"
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-late-text transition-colors hover:bg-surface/60"
              >
                <X size={15} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          )}

          <div className="md:overflow-x-auto md:pb-2">
            <div className="flex flex-col gap-3 md:grid md:min-w-[1620px] md:grid-cols-7 md:items-start">
              {colunasComResumo.map(
                ({ coluna, tarefasVisiveis, feitasNoDia, diaConcluido }) => {
                  const diaConcluidoGlobal =
                    diaConcluido && coluna.pendentesNoLimite === 0;
                  const percentualCarga = diaConcluidoGlobal
                    ? 100
                    : Math.min(
                        100,
                        Math.round(
                          (coluna.pendentesNoLimite / coluna.limiteDiario) *
                            100,
                        ),
                      );

                  const estiloCarga = coluna.acimaDoLimite
                    ? 'border border-late-border bg-late-bg text-late-text'
                    : coluna.atingiuLimite
                      ? 'border border-priority-border bg-priority-bg text-priority-text'
                      : diaConcluidoGlobal
                        ? 'border border-done-border bg-done-bg text-done-text'
                        : 'border-[length:var(--hairline)] border-border bg-surface text-text';

                  const corBarraCarga = coluna.acimaDoLimite
                    ? 'bg-late-icon'
                    : coluna.atingiuLimite
                      ? 'bg-priority-icon'
                      : diaConcluidoGlobal
                        ? 'bg-done-icon'
                        : coluna.ehHoje
                          ? 'bg-focus'
                          : 'bg-text-2';

                  const alvoDeArraste = colunaAlvoDrag === coluna.data;
                  const bloqueadoAoSoltar =
                    alvoDeArraste &&
                    tarefaArrastada !== undefined &&
                    tarefaArrastada.status === 'pendente' &&
                    tarefaArrastada.dataPlanejada !== coluna.data &&
                    coluna.atingiuLimite;

                  const tituloCarga =
                    coluna.pendentesNoEscopo !== coluna.pendentesNoLimite
                      ? `${coluna.pendentesNoLimite} pendentes no dia entre todos os mapas (${coluna.pendentesNoEscopo} neste mapa)`
                      : coluna.acimaDoLimite
                        ? 'Acima do limite diário de tarefas pendentes'
                        : coluna.atingiuLimite
                          ? 'Limite diário atingido'
                          : 'Tarefas pendentes em relação ao limite diário';

                  return (
                    <section
                      key={coluna.data}
                      id={`semana-dia-${coluna.data}`}
                      aria-label={`${coluna.rotuloCompleto}, ${coluna.dataCurta}`}
                      onDragOver={(evento) =>
                        aoArrastarSobreColuna(evento, coluna.data)
                      }
                      onDragLeave={(evento) =>
                        aoSairDaColuna(evento, coluna.data)
                      }
                      onDrop={(evento) => aoSoltarNaColuna(evento, coluna.data)}
                      className={`flex min-w-0 scroll-mt-3 flex-col overflow-hidden rounded-card border border-t-2 transition-colors ${
                        bloqueadoAoSoltar
                          ? 'border-late-border border-t-late-icon bg-late-bg/35'
                          : alvoDeArraste
                            ? 'border-focus border-t-focus bg-focus-halo/15 shadow-[0_0_0_3px_var(--focus-halo)]'
                            : coluna.ehHoje
                              ? 'border-focus/55 border-t-focus bg-fill-subtle/45'
                              : 'border-border border-t-border bg-fill-subtle/35'
                      }`}
                    >
                      <header
                        className={`flex flex-col gap-2 border-b-[length:var(--hairline)] border-border px-3 py-2.5 ${
                          coluna.ehHoje ? 'bg-focus-halo/20' : 'bg-surface/70'
                        }`}
                      >
                        <div className="flex min-h-6 items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <h3 className="truncate text-sm font-semibold tracking-[-0.015em] text-text tabular-nums">
                              {coluna.rotuloCurto} {coluna.dataCurta}
                            </h3>
                            {coluna.ehHoje && (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-pill border border-focus/40 bg-surface px-2 py-0.5 text-[11px] font-medium text-text">
                                <span
                                  className="h-1.5 w-1.5 rounded-pill bg-focus"
                                  aria-hidden="true"
                                />
                                Hoje
                              </span>
                            )}
                          </div>

                          <span
                            title={tituloCarga}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-pill px-2 py-0.5 text-xs font-medium tabular-nums ${estiloCarga}`}
                          >
                            {coluna.acimaDoLimite && (
                              <AlertTriangle
                                size={12}
                                strokeWidth={1.5}
                                className="shrink-0 text-late-icon"
                                aria-hidden="true"
                              />
                            )}
                            {coluna.pendentesNoLimite} / {coluna.limiteDiario}
                          </span>
                        </div>

                        <div className="flex h-4 items-center gap-2">
                          <div
                            className="h-1 flex-1 overflow-hidden rounded-pill bg-border/80"
                            aria-hidden="true"
                          >
                            <div
                              className={`h-full rounded-pill ${
                                estado.configuracoes.animacoes === 'normal'
                                  ? 'transition-all'
                                  : ''
                              } ${corBarraCarga}`}
                              style={{ width: `${percentualCarga}%` }}
                            />
                          </div>
                          {feitasNoDia > 0 && (
                            <span className="shrink-0 text-[11px] leading-4 font-medium text-done-text tabular-nums">
                              {feitasNoDia}/{coluna.tarefas.length} feita
                              {feitasNoDia === 1 ? '' : 's'}
                            </span>
                          )}
                        </div>
                      </header>

                      <div className="flex flex-1 flex-col gap-2.5 p-2.5">
                        {tarefasVisiveis.length === 0 ? (
                          <p className="rounded-row border border-dashed border-border/80 bg-canvas/50 px-3 py-6 text-center text-xs text-text-2">
                            {filtroTagIds.length > 0 && coluna.tarefas.length > 0
                              ? 'Nenhuma tarefa com este filtro'
                              : 'Sem tarefas'}
                          </p>
                        ) : (
                          <ul
                            aria-label={`Tarefas de ${coluna.rotuloCompleto}, ${coluna.dataCurta}`}
                            className="flex flex-col gap-2.5"
                          >
                            {tarefasVisiveis.map((tarefa) => {
                              const feita = tarefa.status === 'feita';
                              const atrasada = tarefaEstaAtrasada(tarefa, hoje);
                              const mapaDaTarefa =
                                mapaPorTarefaId.get(tarefa.id) ?? null;
                              const objetivosMapa =
                                mapaDaTarefa?.objetivos ?? [];
                              const tarefasMapa = mapaDaTarefa?.tarefas ?? [];
                              const bloqueadores = !feita
                                ? obterBloqueadoresTarefa(
                                    tarefa.id,
                                    objetivosMapa,
                                    tarefasMapa,
                                  )
                                : [];
                              const bloqueada = bloqueadores.length > 0;
                              const textoBloqueio = bloqueada
                                ? formatarTextoBloqueadores(
                                    bloqueadores,
                                    'f',
                                    2,
                                  )
                                : '';
                              const altaPrioridade =
                                !feita && tarefa.prioridade === 'alta';
                              const objetivo = tarefa.objetivoId
                                ? (objetivosPorId.get(tarefa.objetivoId) ??
                                  null)
                                : null;
                              const corEfetiva = tarefa.objetivoId
                                ? (coresEfetivasPorObjetivo.get(
                                    tarefa.objetivoId,
                                  ) ?? null)
                                : null;
                              const estiloCor =
                                obterEstiloCorCategoria(corEfetiva);
                              const tagsProprias = tarefa.tagIds
                                .map((id) => tagsPorId.get(id))
                                .filter((tag): tag is Tag => tag !== undefined);
                              const selecionada =
                                tarefa.id === tarefaSelecionadaId;

                              const estiloCartao = selecionada
                                ? 'border-focus border-l-focus bg-surface shadow-[0_0_0_3px_var(--focus-halo)]'
                                : feita
                                  ? 'border-done-border/75 border-l-done-icon bg-done-bg/45'
                                  : atrasada
                                    ? 'border-late-border/80 border-l-late-icon bg-late-bg/40'
                                    : estiloCor
                                      ? `border-border ${estiloCor.classeBordaEsquerda} bg-surface hover:border-text-3`
                                      : altaPrioridade
                                        ? 'border-priority-border/80 border-l-priority-icon bg-priority-bg/35'
                                        : 'border-border border-l-border bg-surface hover:border-text-3';

                              return (
                                <li
                                  key={tarefa.id}
                                  data-cor-categoria={corEfetiva ?? undefined}
                                  draggable
                                  onDragStart={(evento) =>
                                    aoIniciarArraste(evento, tarefa.id)
                                  }
                                  onDragEnd={aoTerminarArraste}
                                  className={`flex flex-col gap-2 rounded-row border border-l-[3px] p-2.5 shadow-xs transition-all ${
                                    tarefaArrastadaId === tarefa.id
                                      ? 'opacity-55'
                                      : ''
                                  } ${estiloCartao}`}
                                >
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={bloqueada}
                                      title={
                                        bloqueada ? textoBloqueio : undefined
                                      }
                                      onClick={() =>
                                        feita
                                          ? reabrirTarefa(tarefa.id)
                                          : concluirTarefa(tarefa.id)
                                      }
                                      aria-label={
                                        feita
                                          ? `Reabrir ${tarefa.titulo}`
                                          : `Concluir ${tarefa.titulo}`
                                      }
                                      aria-pressed={feita}
                                      className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill transition-colors hover:bg-fill-subtle disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:bg-transparent"
                                    >
                                      {feita ? (
                                        <CheckCircle2
                                          size={19}
                                          strokeWidth={1.5}
                                          className="text-done-icon"
                                          aria-hidden="true"
                                        />
                                      ) : bloqueada ? (
                                        <Lock
                                          size={17}
                                          strokeWidth={1.5}
                                          className="text-text-2"
                                          aria-hidden="true"
                                        />
                                      ) : (
                                        <Circle
                                          size={19}
                                          strokeWidth={1.5}
                                          className="text-text-2"
                                          aria-hidden="true"
                                        />
                                      )}
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        setTarefaSelecionadaId(tarefa.id)
                                      }
                                      className="flex min-h-[44px] min-w-0 flex-1 cursor-pointer flex-col justify-center rounded-row px-1 py-1 text-left transition-colors hover:bg-fill-subtle/50"
                                    >
                                      <span
                                        className={`line-clamp-2 break-words text-sm font-medium leading-snug ${
                                          feita
                                            ? 'text-text-2 line-through decoration-done-icon/60'
                                            : 'text-text'
                                        }`}
                                      >
                                        {tarefa.titulo}
                                      </span>
                                      <span className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-text-2">
                                        {tarefa.iconeDataUrl &&
                                          tarefa.iconeDataUrl !==
                                            ICONE_NENHUM && (
                                            <AvatarObjetivo
                                              iconeDataUrl={tarefa.iconeDataUrl}
                                              corCategoria={corEfetiva}
                                              variantePadrao="tarefa"
                                              tamanho="xs"
                                            />
                                          )}
                                        {objetivo && corEfetiva ? (
                                          <SeloObjetivo
                                            titulo={objetivo.titulo}
                                            corCategoria={corEfetiva}
                                            compacto
                                          />
                                        ) : (
                                          <>
                                            {(!tarefa.iconeDataUrl ||
                                              tarefa.iconeDataUrl ===
                                                ICONE_NENHUM) && (
                                              <Target
                                                size={12}
                                                strokeWidth={1.5}
                                                className="shrink-0 text-text-2"
                                                aria-hidden="true"
                                              />
                                            )}
                                            <span className="truncate">
                                              {objetivo
                                                ? objetivo.titulo
                                                : 'Tarefa solta'}
                                            </span>
                                          </>
                                        )}
                                      </span>
                                      {exibirOrigemMapa && mapaDaTarefa && (
                                        <span className="mt-1 inline-flex max-w-full">
                                          <SeloMapa
                                            mapa={mapaDaTarefa}
                                            compacto
                                          />
                                        </span>
                                      )}
                                    </button>
                                  </div>

                                  {(feita ||
                                    atrasada ||
                                    bloqueada ||
                                    (!feita &&
                                      tarefa.prioridade !== 'media')) && (
                                    <div className="flex flex-wrap items-center gap-1.5 pl-1">
                                      {feita && (
                                        <span className="inline-flex items-center gap-[5px] rounded-pill border border-done-border bg-done-bg px-[10px] py-[3px] text-xs font-medium text-done-text">
                                          <CheckCircle2
                                            size={13}
                                            strokeWidth={1.5}
                                            className="shrink-0 text-done-icon"
                                            aria-hidden="true"
                                          />
                                          Concluída
                                        </span>
                                      )}
                                      {bloqueada && (
                                        <SeloBloqueio
                                          genero="f"
                                          bloqueadores={bloqueadores}
                                        />
                                      )}
                                      {atrasada && (
                                        <span className="inline-flex items-center gap-[5px] rounded-pill border border-late-border bg-late-bg px-[10px] py-[3px] text-xs font-medium text-late-text">
                                          <Clock
                                            size={13}
                                            strokeWidth={1.5}
                                            className="shrink-0 text-late-icon"
                                            aria-hidden="true"
                                          />
                                          Atrasada
                                        </span>
                                      )}
                                      {!feita &&
                                        tarefa.prioridade !== 'media' && (
                                          <SeloPrioridade
                                            prioridade={tarefa.prioridade}
                                          />
                                        )}
                                    </div>
                                  )}

                                  {bloqueada && (
                                    <p className="pl-1 text-[11px] leading-snug text-text-2">
                                      {textoBloqueio}
                                    </p>
                                  )}

                                  {tagsProprias.length > 0 && (
                                    <ListaTagsCompacta
                                      tags={tagsProprias}
                                      limite={2}
                                      compacto
                                      className="pl-1"
                                    />
                                  )}

                                  <div className="flex flex-wrap items-center gap-1.5 border-t-[length:var(--hairline)] border-border/60 pt-1.5">
                                    <span
                                      className="hidden shrink-0 cursor-grab items-center text-text-3 md:inline-flex"
                                      aria-hidden="true"
                                      title="Arraste para mover para outro dia"
                                    >
                                      <GripVertical
                                        size={14}
                                        strokeWidth={1.5}
                                      />
                                    </span>
                                    <Calendar
                                      size={13}
                                      strokeWidth={1.5}
                                      className="shrink-0 text-text-2"
                                      aria-hidden="true"
                                    />
                                    <span
                                      aria-hidden="true"
                                      className="shrink-0 text-xs text-text-2 md:hidden"
                                    >
                                      Mover:
                                    </span>
                                    <select
                                      aria-label={`Mover ${tarefa.titulo} para outro dia`}
                                      value={coluna.data}
                                      onChange={(evento) =>
                                        aoMoverTarefaParaDia(
                                          tarefa.id,
                                          evento.target.value,
                                        )
                                      }
                                      className="h-11 min-h-[44px] min-w-[116px] flex-1 cursor-pointer rounded-row border-[length:var(--hairline)] border-border bg-canvas px-2 text-xs font-medium text-text tabular-nums transition-colors hover:border-text-3 focus:border-focus focus:bg-canvas focus:text-text focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none md:border-transparent md:bg-transparent md:px-1.5 md:font-normal md:text-text-2 md:hover:border-border md:hover:bg-fill-subtle/60 md:hover:text-text"
                                    >
                                      {quadro.colunas.map((diaDestino) => (
                                        <option
                                          key={diaDestino.data}
                                          value={diaDestino.data}
                                        >
                                          {diaDestino.rotuloCurto}{' '}
                                          {diaDestino.dataCurta}
                                          {diaDestino.data !== coluna.data &&
                                          !feita &&
                                          diaDestino.atingiuLimite
                                            ? ' (cheio)'
                                            : ''}
                                        </option>
                                      ))}
                                    </select>

                                    {exibirOrigemMapa && mapaDaTarefa && (
                                      <Link
                                        to={rotaMapaOuInicio(
                                          mapaDaTarefa.id,
                                          tarefa.objetivoId,
                                        )}
                                        aria-label={`Abrir ${tarefa.titulo} no mapa ${mapaDaTarefa.titulo}`}
                                        title={`Abrir no mapa ${mapaDaTarefa.titulo}`}
                                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-pill text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
                                      >
                                        <ArrowUpRight
                                          size={14}
                                          strokeWidth={1.5}
                                          aria-hidden="true"
                                        />
                                      </Link>
                                    )}

                                    {tarefa.link && (
                                      <a
                                        href={tarefa.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={`Abrir link de ${tarefa.titulo} em nova aba`}
                                        title={tarefa.link}
                                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-pill text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
                                      >
                                        <ExternalLink
                                          size={14}
                                          strokeWidth={1.5}
                                          aria-hidden="true"
                                        />
                                      </a>
                                    )}
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    </section>
                  );
                },
              )}
            </div>
          </div>
        </div>
      </div>

      {tarefaSelecionada && mapaDaTarefaSelecionada && (
        <PainelTarefa
          key={tarefaSelecionada.id}
          tarefa={tarefaSelecionada}
          objetivo={objetivoDaTarefaSelecionada}
          objetivos={mapaDaTarefaSelecionada.objetivos}
          tarefas={mapaDaTarefaSelecionada.tarefas}
          tags={estado.tags}
          limiteDiario={estado.configuracoes.limiteDiarioTarefas}
          existentesExternosPorDia={existentesExternosTarefaSelecionada}
          mapaOrigem={exibirOrigemMapa ? mapaDaTarefaSelecionada : null}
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
          aoFocarTarefa={setTarefaSelecionadaId}
          aoConcluir={concluirTarefa}
          aoReabrir={reabrirTarefa}
          aoExcluir={(tarefaId) => {
            excluirTarefas([tarefaId]);
            setTarefaSelecionadaId(null);
          }}
          aoFechar={() => setTarefaSelecionadaId(null)}
        />
      )}

      <Celebracao
        feedback={feedback}
        preferenciaAnimacoes={estado.configuracoes.animacoes}
        painelLateralAberto={tarefaSelecionada !== null || painelExternoAberto}
        aoDispensarTarefa={dispensarAvisoTarefa}
        aoDispensarMarco={dispensarMarco}
        aoDispensarCelebracao={dispensarCelebracao}
        aoSalvarReflexao={salvarReflexaoConquista}
      />
    </main>
  );
}
