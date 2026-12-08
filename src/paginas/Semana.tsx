import { useMemo, useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  ExternalLink,
  GripVertical,
  PauseCircle,
  X,
} from 'lucide-react';
import { AvatarObjetivo } from '../componentes/AvatarObjetivo';
import { Celebracao } from '../componentes/Celebracao';
import { FocoSemanaCard } from '../componentes/FocoSemanaCard';
import { mensagemLimiteAoAgendarTarefa } from '../componentes/mensagensLimiteDiario';
import { PainelTarefa } from '../componentes/PainelTarefa';
import { SeloPrioridade } from '../componentes/SeloPrioridade';
import { formatarDataLocal } from '../dominio/datas';
import { contribuicaoDaTarefa } from '../dominio/hierarquia';
import {
  deslocarSemana,
  formatarIntervaloSemana,
  inicioDaSemana,
  montarQuadroSemanal,
  resolverFocoSemanal,
} from '../dominio/semana';
import { tarefaEstaAtrasada } from '../dominio/tarefas';
import type { DataLocal } from '../dominio/tipos';
import { useAppEstado } from '../estado/contexto';

export function Semana() {
  const {
    estado,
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
    salvarReflexaoConquista,
    definirFocoSemanal,
    limparFocoSemanal,
    dispensarAvisoTarefa,
    dispensarMarco,
    dispensarCelebracao,
  } = useAppEstado();

  const hoje = formatarDataLocal(new Date());
  const semanaAtual = inicioDaSemana(hoje);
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

  const objetivosPorId = useMemo(
    () => new Map(estado.objetivos.map((objetivo) => [objetivo.id, objetivo])),
    [estado.objetivos],
  );

  const quadro = useMemo(
    () =>
      montarQuadroSemanal({
        objetivos: estado.objetivos,
        tarefas: estado.tarefas,
        dataReferencia: inicioSemanaExibida,
        hoje,
        limiteDiario: estado.configuracoes.limiteDiarioTarefas,
      }),
    [
      estado.objetivos,
      estado.tarefas,
      inicioSemanaExibida,
      hoje,
      estado.configuracoes.limiteDiarioTarefas,
    ],
  );

  const focoSemana = useMemo(
    () =>
      resolverFocoSemanal({
        objetivos: estado.objetivos,
        tarefas: estado.tarefas,
        focosSemanais: estado.focosSemanais,
        dataReferencia: inicioSemanaExibida,
        hoje,
        capacidadeDiaria: estado.configuracoes.limiteDiarioTarefas,
      }),
    [
      estado.objetivos,
      estado.tarefas,
      estado.focosSemanais,
      inicioSemanaExibida,
      hoje,
      estado.configuracoes.limiteDiarioTarefas,
    ],
  );

  const tarefaSelecionada = useMemo(
    () =>
      tarefaSelecionadaId
        ? (estado.tarefas.find((tarefa) => tarefa.id === tarefaSelecionadaId) ??
          null)
        : null,
    [estado.tarefas, tarefaSelecionadaId],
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
      tarefaSelecionada
        ? contribuicaoDaTarefa(
            tarefaSelecionada.id,
            estado.objetivos,
            estado.tarefas,
          )
        : [],
    [estado.objetivos, estado.tarefas, tarefaSelecionada],
  );

  const estaNaSemanaAtual = quadro.inicioSemana === semanaAtual;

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

  return (
    <main className="relative min-h-0 flex-1 overflow-hidden bg-canvas">
      <div className="h-full w-full overflow-x-hidden overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[1680px] flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold tracking-[-0.015em] text-text">
                Semana
              </h2>
              <p className="mt-1 text-sm text-text-2 tabular-nums">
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
                onClick={() =>
                  aoNavegarSemana(deslocarSemana(inicioSemanaExibida, -1))
                }
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3.5 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
              >
                <ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>Semana anterior</span>
              </button>
              <button
                type="button"
                onClick={() => aoNavegarSemana(semanaAtual)}
                aria-pressed={estaNaSemanaAtual}
                className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] px-3.5 text-sm font-medium transition-colors ${
                  estaNaSemanaAtual
                    ? 'border-border bg-fill-subtle text-text'
                    : 'border-border bg-surface text-text-2 hover:bg-fill-subtle hover:text-text'
                }`}
              >
                Esta semana
              </button>
              <button
                type="button"
                onClick={() =>
                  aoNavegarSemana(deslocarSemana(inicioSemanaExibida, 1))
                }
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3.5 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
              >
                <span>Próxima semana</span>
                <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          </div>

          <FocoSemanaCard
            key={quadro.inicioSemana}
            foco={focoSemana}
            objetivos={estado.objetivos}
            aoSalvar={definirFocoSemanal}
            aoLimpar={limparFocoSemanal}
          />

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
            <div className="flex flex-col gap-3 md:grid md:min-w-[1460px] md:grid-cols-7 md:items-start">
              {quadro.colunas.map((coluna) => {
                const estiloCarga = coluna.acimaDoLimite
                  ? 'border border-late-border bg-late-bg text-late-text'
                  : coluna.atingiuLimite
                    ? 'border border-priority-border bg-priority-bg text-priority-text'
                    : 'bg-fill-subtle text-text';

                const alvoDeArraste = colunaAlvoDrag === coluna.data;
                const tarefaArrastada = tarefaArrastadaId
                  ? estado.tarefas.find((item) => item.id === tarefaArrastadaId)
                  : undefined;
                const bloqueadoAoSoltar =
                  alvoDeArraste &&
                  tarefaArrastada !== undefined &&
                  tarefaArrastada.status === 'pendente' &&
                  tarefaArrastada.dataPlanejada !== coluna.data &&
                  coluna.atingiuLimite;

                return (
                  <section
                    key={coluna.data}
                    aria-label={`${coluna.rotuloCompleto}, ${coluna.dataCurta}`}
                    onDragOver={(evento) =>
                      aoArrastarSobreColuna(evento, coluna.data)
                    }
                    onDragLeave={(evento) => aoSairDaColuna(evento, coluna.data)}
                    onDrop={(evento) => aoSoltarNaColuna(evento, coluna.data)}
                    className={`flex min-w-0 flex-col gap-2.5 rounded-card border bg-surface p-3 transition-colors ${
                      bloqueadoAoSoltar
                        ? 'border-late-border bg-late-bg/40'
                        : alvoDeArraste
                          ? 'border-focus shadow-[0_0_0_3px_var(--focus-halo)]'
                          : coluna.ehHoje
                            ? 'border-[length:var(--hairline)] border-text/30'
                            : 'border-[length:var(--hairline)] border-border'
                    }`}
                  >
                    <header className="flex items-center justify-between gap-2 border-b-[length:var(--hairline)] border-border pb-2.5">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <h3 className="truncate text-sm font-semibold tracking-[-0.015em] text-text tabular-nums">
                          {coluna.rotuloCurto} {coluna.dataCurta}
                        </h3>
                        {coluna.ehHoje && (
                          <span className="inline-flex shrink-0 items-center rounded-pill bg-fill-subtle px-2 py-0.5 text-[11px] font-medium text-text">
                            Hoje
                          </span>
                        )}
                      </div>

                      <span
                        title={
                          coluna.acimaDoLimite
                            ? 'Acima do limite diário de tarefas pendentes'
                            : coluna.atingiuLimite
                              ? 'Limite diário atingido'
                              : 'Tarefas pendentes em relação ao limite diário'
                        }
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
                    </header>

                    {coluna.tarefas.length === 0 ? (
                      <p className="rounded-row border border-dashed border-border/80 px-3 py-5 text-center text-xs text-text-2">
                        Sem tarefas
                      </p>
                    ) : (
                      <ul
                        aria-label={`Tarefas de ${coluna.rotuloCompleto}, ${coluna.dataCurta}`}
                        className="flex flex-col gap-2"
                      >
                        {coluna.tarefas.map((tarefa) => {
                          const feita = tarefa.status === 'feita';
                          const atrasada = tarefaEstaAtrasada(tarefa, hoje);
                          const objetivo = tarefa.objetivoId
                            ? (objetivosPorId.get(tarefa.objetivoId) ?? null)
                            : null;
                          const pausado = objetivo?.status === 'pausado';
                          const selecionada = tarefa.id === tarefaSelecionadaId;

                          return (
                            <li
                              key={tarefa.id}
                              draggable
                              onDragStart={(evento) =>
                                aoIniciarArraste(evento, tarefa.id)
                              }
                              onDragEnd={aoTerminarArraste}
                              className={`flex flex-col gap-2 rounded-row border bg-canvas p-2.5 transition-shadow ${
                                tarefaArrastadaId === tarefa.id
                                  ? 'opacity-60'
                                  : ''
                              } ${
                                selecionada
                                  ? 'border-focus shadow-[0_0_0_3px_var(--focus-halo)]'
                                  : atrasada
                                    ? 'border-dashed border-late-border'
                                    : pausado
                                      ? 'border-dashed border-border opacity-85'
                                      : 'border-[length:var(--hairline)] border-border'
                              }`}
                            >
                              <div className="flex items-start gap-1.5">
                                <button
                                  type="button"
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
                                  className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill transition-colors hover:bg-fill-subtle"
                                >
                                  {feita ? (
                                    <CheckCircle2
                                      size={19}
                                      strokeWidth={1.5}
                                      className="text-done-icon"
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
                                  onClick={() => setTarefaSelecionadaId(tarefa.id)}
                                  className="flex min-h-[44px] min-w-0 flex-1 cursor-pointer items-start gap-2 rounded-row px-1 py-1 text-left transition-colors hover:bg-fill-subtle/50"
                                >
                                  <AvatarObjetivo
                                    iconeDataUrl={tarefa.iconeDataUrl}
                                    variantePadrao="tarefa"
                                    tamanho="xs"
                                  />
                                  <div className="flex min-w-0 flex-1 flex-col">
                                    <span
                                      className={`break-words text-sm font-medium leading-snug ${
                                        feita ? 'text-text-2' : 'text-text'
                                      }`}
                                    >
                                      {tarefa.titulo}
                                    </span>
                                    <span className="mt-0.5 truncate text-xs text-text-2">
                                      {objetivo
                                        ? objetivo.titulo
                                        : 'Tarefa solta'}
                                    </span>
                                  </div>
                                </button>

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
                                      size={15}
                                      strokeWidth={1.5}
                                      aria-hidden="true"
                                    />
                                  </a>
                                )}
                              </div>

                              {(feita ||
                                atrasada ||
                                pausado ||
                                (!feita && tarefa.prioridade !== 'media')) && (
                                <div className="flex flex-wrap items-center gap-1.5 pl-1">
                                  {feita && (
                                    <span className="inline-flex items-center gap-[5px] rounded-pill border border-done-border bg-done-bg px-[10px] py-[3px] text-xs font-medium text-done-text">
                                      <CheckCircle2
                                        size={14}
                                        strokeWidth={1.5}
                                        className="shrink-0 text-done-icon"
                                        aria-hidden="true"
                                      />
                                      Concluída
                                    </span>
                                  )}
                                  {atrasada && (
                                    <span className="inline-flex items-center gap-[5px] rounded-pill border border-late-border bg-late-bg px-[10px] py-[3px] text-xs font-medium text-late-text">
                                      <Clock
                                        size={14}
                                        strokeWidth={1.5}
                                        className="shrink-0 text-late-icon"
                                        aria-hidden="true"
                                      />
                                      Atrasada
                                    </span>
                                  )}
                                  {!feita && tarefa.prioridade !== 'media' && (
                                    <SeloPrioridade
                                      prioridade={tarefa.prioridade}
                                    />
                                  )}
                                  {pausado && (
                                    <span className="inline-flex items-center gap-[5px] rounded-pill border-[length:var(--hairline)] border-border bg-fill-subtle px-[10px] py-[3px] text-xs font-medium text-text">
                                      <PauseCircle
                                        size={14}
                                        strokeWidth={1.5}
                                        className="shrink-0 text-text-2"
                                        aria-hidden="true"
                                      />
                                      Pausado
                                    </span>
                                  )}
                                </div>
                              )}

                              <div className="flex items-center gap-1.5 border-t-[length:var(--hairline)] border-border/70 pt-2">
                                <span
                                  className="inline-flex shrink-0 items-center text-text-3"
                                  aria-hidden="true"
                                  title="Arraste para mover para outro dia"
                                >
                                  <GripVertical size={14} strokeWidth={1.5} />
                                </span>
                                <Calendar
                                  size={13}
                                  strokeWidth={1.5}
                                  className="shrink-0 text-text-2"
                                  aria-hidden="true"
                                />
                                <select
                                  aria-label={`Mover ${tarefa.titulo} para outro dia`}
                                  value={coluna.data}
                                  onChange={(evento) =>
                                    aoMoverTarefaParaDia(
                                      tarefa.id,
                                      evento.target.value,
                                    )
                                  }
                                  className="min-h-[44px] min-w-0 flex-1 cursor-pointer rounded-row border-[length:var(--hairline)] border-border bg-surface px-2.5 text-xs text-text tabular-nums transition-shadow focus:border-focus focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none"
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
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {tarefaSelecionada && (
        <PainelTarefa
          key={tarefaSelecionada.id}
          tarefa={tarefaSelecionada}
          objetivo={objetivoDaTarefaSelecionada}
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
        aoDispensarTarefa={dispensarAvisoTarefa}
        aoDispensarMarco={dispensarMarco}
        aoDispensarCelebracao={dispensarCelebracao}
        aoSalvarReflexao={salvarReflexaoConquista}
      />
    </main>
  );
}
