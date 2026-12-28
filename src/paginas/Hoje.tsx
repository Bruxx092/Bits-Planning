import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarCheck2,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  Lock,
  Map as IconeMapa,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AvatarObjetivo } from '../componentes/AvatarObjetivo';
import { BarraFiltroMapas } from '../componentes/BarraFiltroMapas';
import { BarraFiltroTags } from '../componentes/BarraFiltroTags';
import { Celebracao } from '../componentes/Celebracao';
import { obterEstiloCorCategoria } from '../componentes/estiloCorCategoria';
import { formatarTextoBloqueadores } from '../componentes/formatadoresDependencias';
import { formatarFraseContribuicao } from '../componentes/formatadoresHierarquia';
import { mensagemFalhaReplanejamento } from '../componentes/mensagensReplanejamento';
import { PainelTarefa } from '../componentes/PainelTarefa';
import { ListaTagsCompacta } from '../componentes/PilhaTag';
import { rotaMapaOuInicio } from '../componentes/rotasMapa';
import { SeloBloqueio } from '../componentes/SeloBloqueio';
import { SeloMapa } from '../componentes/SeloMapa';
import { SeloObjetivo } from '../componentes/SeloObjetivo';
import { SeloPrioridade } from '../componentes/SeloPrioridade';
import { SeloUrgencia } from '../componentes/SeloUrgencia';
import { formatarDataExibicao, formatarDataLocal } from '../dominio/datas';
import { obterBloqueadoresTarefa } from '../dominio/dependencias';
import { contribuicaoDaTarefa } from '../dominio/hierarquia';
import { contarTarefasPendentesPorDiaNosMapas } from '../dominio/limiteDiario';
import type { FalhaReplanejamento } from '../dominio/tarefas';
import type { Tag } from '../dominio/tipos';
import { montarDadosHojeMultimapa } from '../dominio/visaoMultimapa';
import { useAppEstado } from '../estado/contexto';

interface HojeProps {
  readonly painelExternoAberto?: boolean;
}

export function Hoje({ painelExternoAberto = false }: HojeProps = {}) {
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
    replanejarTarefasAtrasadas,
    salvarReflexaoConquista,
    dispensarAvisoTarefa,
    dispensarMarco,
    dispensarCelebracao,
  } = useAppEstado();
  const [tarefaSelecionadaId, setTarefaSelecionadaId] = useState<string | null>(
    null,
  );
  const [falhasReplanejamento, setFalhasReplanejamento] = useState<
    readonly FalhaReplanejamento[]
  >([]);
  const [avisoReplanejamento, setAvisoReplanejamento] = useState<string | null>(
    null,
  );
  const [mapaFiltroIdBruto, setMapaFiltroIdBruto] = useState<string | null>(
    null,
  );
  const [filtroTagIdsBruto, setFiltroTagIdsBruto] = useState<string[]>([]);
  const [revisaoAnterior, setRevisaoAnterior] = useState(revisaoHistorico);

  if (revisaoHistorico !== revisaoAnterior) {
    setRevisaoAnterior(revisaoHistorico);
    setFalhasReplanejamento([]);
    setAvisoReplanejamento(null);
    if (
      tarefaSelecionadaId !== null &&
      !estado.mapas.some((mapa) =>
        mapa.tarefas.some((tarefa) => tarefa.id === tarefaSelecionadaId),
      )
    ) {
      setTarefaSelecionadaId(null);
    }
  }

  const hoje = formatarDataLocal(new Date());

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
    setFalhasReplanejamento([]);
    setAvisoReplanejamento(null);
  }

  const dadosHoje = useMemo(
    () =>
      montarDadosHojeMultimapa({
        mapas: estado.mapas,
        mapaFiltroId: mapaFiltroIdBruto,
        filtroTagIds,
        hoje,
        capacidadeDiaria: estado.configuracoes.limiteDiarioTarefas,
      }),
    [
      estado.mapas,
      mapaFiltroIdBruto,
      filtroTagIds,
      hoje,
      estado.configuracoes.limiteDiarioTarefas,
    ],
  );

  const {
    mapaFiltroIdEfetivo,
    exibirOrigemMapa,
    objetivosPorId,
    mapaPorObjetivoId,
    mapaPorTarefaId,
    coresEfetivasPorObjetivo,
    alocacaoDia,
    tarefasDeHojeTotais,
    tarefasDeHoje,
    proximaMelhor,
    tarefasAtrasadas,
    progressoHoje: progresso,
  } = dadosHoje;

  const totalFiltradoHojeEAtrasadas =
    tarefasDeHoje.length + tarefasAtrasadas.length;
  const resumoFiltroTags =
    filtroTagIds.length > 0
      ? totalFiltradoHojeEAtrasadas === 0
        ? 'Nenhuma tarefa com este filtro'
        : totalFiltradoHojeEAtrasadas === 1
          ? '1 tarefa'
          : `${totalFiltradoHojeEAtrasadas} tarefas`
      : null;

  function aoReplanejarAtrasadas() {
    const resultado = replanejarTarefasAtrasadas(mapaFiltroIdEfetivo);
    setFalhasReplanejamento(resultado.falhas);

    if (resultado.replanejados.length > 0 && resultado.falhas.length === 0) {
      setAvisoReplanejamento('Tarefas replanejadas a partir de hoje.');
    } else if (
      resultado.replanejados.length > 0 &&
      resultado.falhas.length > 0
    ) {
      setAvisoReplanejamento(
        'Os objetivos com prazo válido foram replanejados a partir de hoje.',
      );
    } else {
      setAvisoReplanejamento(null);
    }
  }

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

  const objetivoDaTarefa = useMemo(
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

  return (
    <main className="relative min-h-0 flex-1 overflow-clip bg-canvas">
      <div className="h-full w-full overflow-x-hidden overflow-y-auto">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold tracking-[-0.015em] text-text">
                Hoje
              </h2>
              <p className="mt-1 text-sm text-text-2 tabular-nums">
                {formatarDataExibicao(hoje)}
              </p>
            </div>

            <p className="inline-flex w-fit max-w-full items-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3.5 py-1.5 text-sm text-text-2 tabular-nums">
              <CalendarCheck2
                size={15}
                strokeWidth={1.5}
                className="shrink-0 text-text-2"
                aria-hidden="true"
              />
              <span>
                Tarefas feitas hoje:{' '}
                <strong className="font-semibold text-text">
                  {progresso.feitos} de {progresso.total}
                </strong>
              </span>
            </p>
          </div>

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

          {alocacaoDia.sobrecarga && (
            <section
              role="alert"
              aria-label="Aviso de sobrecarga"
              className="flex flex-col gap-3 rounded-card border border-late-border bg-late-bg p-4 sm:p-5"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  size={18}
                  strokeWidth={1.5}
                  className="mt-0.5 shrink-0 text-late-icon"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold tracking-[-0.015em] text-late-text">
                    Sobrecarga hoje
                  </h3>
                  <p className="mt-1 text-xs text-late-text tabular-nums">
                    Seu orçamento de {alocacaoDia.capacidadeDiaria}{' '}
                    {alocacaoDia.capacidadeDiaria === 1 ? 'tarefa' : 'tarefas'}{' '}
                    não cobre as {alocacaoDia.totalNecessarioHoje} tarefas
                    necessárias hoje.
                  </p>
                </div>
              </div>

              <ul className="flex flex-col gap-2">
                {alocacaoDia.adiados.map((item) => {
                  const mapaItem = mapaPorObjetivoId.get(item.objetivoId);
                  return (
                    <li
                      key={item.objetivoId}
                      className="flex flex-col gap-1.5 rounded-row border border-late-border/60 bg-surface/80 px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium text-late-text tabular-nums">
                          {item.titulo} — {item.adiadas}{' '}
                          {item.adiadas === 1
                            ? 'tarefa adiada'
                            : 'tarefas adiadas'}
                        </span>
                        {exibirOrigemMapa && mapaItem && (
                          <SeloMapa mapa={mapaItem} compacto />
                        )}
                      </div>
                      <Link
                        to={rotaMapaOuInicio(
                          mapaItem?.id ?? mapaAtivo?.id,
                          item.objetivoId,
                        )}
                        className="inline-flex min-h-[44px] w-fit items-center gap-1 text-xs font-medium text-late-text underline-offset-2 hover:underline"
                      >
                        <span>Ajustar no Mapa</span>
                        <ArrowUpRight
                          size={13}
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>

              <p className="text-xs text-late-text">
                Você pode pausar um objetivo, estender o prazo ou reduzir o
                escopo (ou ajustar sua capacidade em{' '}
                <Link
                  to="/ajustes"
                  className="font-medium underline underline-offset-2"
                >
                  Ajustes
                </Link>
                ).
              </p>
            </section>
          )}

          {proximaMelhor &&
            (() => {
              const corProxima = proximaMelhor.tarefa.objetivoId
                ? (coresEfetivasPorObjetivo.get(
                    proximaMelhor.tarefa.objetivoId,
                  ) ?? null)
                : null;
              const estiloCorProxima = obterEstiloCorCategoria(corProxima);
              const mapaProxima = mapaPorTarefaId.get(proximaMelhor.tarefa.id);
              return (
                <section
                  aria-labelledby="titulo-proxima-melhor"
                  data-cor-categoria={corProxima ?? undefined}
                  className={`flex flex-col gap-3 rounded-card border bg-surface p-4 sm:p-5 ${
                    estiloCorProxima
                      ? `${estiloCorProxima.classeBorder} border-l-[3px] ${estiloCorProxima.classeBordaEsquerda}`
                      : 'border-[length:var(--hairline)] border-border'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles
                        size={16}
                        strokeWidth={1.5}
                        className="shrink-0 text-priority-icon"
                        aria-hidden="true"
                      />
                      <h3
                        id="titulo-proxima-melhor"
                        className="text-sm font-semibold tracking-[-0.015em] text-text"
                      >
                        Próxima melhor tarefa
                      </h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {exibirOrigemMapa && mapaProxima && (
                        <SeloMapa mapa={mapaProxima} compacto />
                      )}
                      {proximaMelhor.tarefa.prioridade !== 'media' && (
                        <SeloPrioridade
                          prioridade={proximaMelhor.tarefa.prioridade}
                        />
                      )}
                      <SeloUrgencia urgencia={proximaMelhor.item.urgencia} />
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <AvatarObjetivo
                      iconeDataUrl={proximaMelhor.tarefa.iconeDataUrl}
                      corCategoria={corProxima}
                      variantePadrao="tarefa"
                      tamanho="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-base font-semibold tracking-[-0.015em] text-text">
                        {proximaMelhor.tarefa.titulo}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-text-2">
                        <span>Objetivo:</span>
                        {corProxima ? (
                          <SeloObjetivo
                            titulo={proximaMelhor.item.titulo}
                            corCategoria={corProxima}
                            compacto
                          />
                        ) : (
                          <span className="font-medium text-text">
                            {proximaMelhor.item.titulo}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs text-text-2">
                        Motivo: {proximaMelhor.motivo}
                      </p>
                      {proximaMelhor.tarefa.tagIds.length > 0 && (
                        <ListaTagsCompacta
                          tags={proximaMelhor.tarefa.tagIds
                            .map((id) => tagsPorId.get(id))
                            .filter((tag): tag is Tag => tag !== undefined)}
                          limite={3}
                          compacto
                          className="mt-2"
                        />
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      aria-label={`Concluir sugestão: ${proximaMelhor.tarefa.titulo}`}
                      onClick={() => concluirTarefa(proximaMelhor.tarefa.id)}
                      className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill bg-btn-primary-bg px-4 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
                    >
                      <CheckCircle2
                        size={16}
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      Concluir agora
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setTarefaSelecionadaId(proximaMelhor.tarefa.id)
                      }
                      className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
                    >
                      Ver detalhes
                    </button>
                    {exibirOrigemMapa && mapaProxima && (
                      <Link
                        to={rotaMapaOuInicio(
                          mapaProxima.id,
                          proximaMelhor.tarefa.objetivoId,
                        )}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
                      >
                        <span>Abrir no Mapa</span>
                        <ArrowUpRight
                          size={14}
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      </Link>
                    )}
                    {proximaMelhor.tarefa.link && (
                      <a
                        href={proximaMelhor.tarefa.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Abrir link de ${proximaMelhor.tarefa.titulo} em nova aba`}
                        title={proximaMelhor.tarefa.link}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
                      >
                        <ExternalLink
                          size={15}
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        Abrir link
                      </a>
                    )}
                  </div>

                  <p className="text-xs text-text-2">
                    Sugestão pela prioridade do dia — você pode concluir
                    qualquer outra tarefa abaixo.
                  </p>
                </section>
              );
            })()}

          {avisoReplanejamento && (
            <p
              role="status"
              className="rounded-row border-[length:var(--hairline)] border-border bg-surface px-4 py-3 text-sm text-text-2"
            >
              {avisoReplanejamento}
            </p>
          )}

          {falhasReplanejamento.length > 0 && (
            <div
              role="alert"
              className="flex flex-col gap-2.5 rounded-card border border-late-border bg-late-bg p-4"
            >
              {falhasReplanejamento.map((falha) => {
                const mapaFalha = falha.mapaId
                  ? estado.mapas.find((mapa) => mapa.id === falha.mapaId)
                  : mapaPorObjetivoId.get(falha.objetivoId);
                return (
                  <div
                    key={`${falha.mapaId ?? 'mapa'}-${falha.objetivoId}`}
                    className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-late-text">
                        {mensagemFalhaReplanejamento(
                          falha.objetivoTitulo,
                          falha.motivo,
                          falha.violacoesLimite,
                          'replanejar',
                        )}
                      </p>
                      {exibirOrigemMapa && mapaFalha && (
                        <SeloMapa mapa={mapaFalha} compacto />
                      )}
                    </div>
                    <Link
                      to={rotaMapaOuInicio(
                        mapaFalha?.id ?? mapaAtivo?.id,
                        falha.objetivoId,
                      )}
                      aria-label={`Atualizar prazo de ${falha.objetivoTitulo}`}
                      className="inline-flex min-h-[44px] w-fit shrink-0 items-center gap-1.5 rounded-pill border border-late-border bg-surface px-3.5 text-xs font-medium text-late-text transition-colors hover:bg-fill-subtle"
                    >
                      <span>Atualizar prazo</span>
                      <ArrowUpRight
                        size={14}
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </Link>
                  </div>
                );
              })}
            </div>
          )}

          {tarefasAtrasadas.length > 0 && (
            <section
              aria-labelledby="titulo-dias-anteriores"
              className="flex flex-col gap-3 rounded-card border-[length:var(--hairline)] border-border bg-surface p-4 sm:p-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h3
                    id="titulo-dias-anteriores"
                    className="text-base font-semibold tracking-[-0.015em] text-text"
                  >
                    De dias anteriores
                  </h3>
                  <p className="mt-0.5 text-xs text-text-2">
                    Ficaram pendentes em datas anteriores. Você pode concluí-las
                    ou redistribuir a partir de hoje.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={aoReplanejarAtrasadas}
                  className="inline-flex min-h-[44px] w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-pill bg-btn-primary-bg px-4 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90 sm:w-auto"
                >
                  <RefreshCw size={15} strokeWidth={1.5} aria-hidden="true" />
                  Replanejar
                </button>
              </div>

              <ul
                aria-label="Tarefas de dias anteriores"
                className="flex flex-col gap-2"
              >
                {tarefasAtrasadas.map((tarefa) => {
                  const mapaDaTarefa = mapaPorTarefaId.get(tarefa.id) ?? null;
                  const objetivosMapa = mapaDaTarefa?.objetivos ?? [];
                  const tarefasMapa = mapaDaTarefa?.tarefas ?? [];
                  const objetivo = tarefa.objetivoId
                    ? (objetivosPorId.get(tarefa.objetivoId) ?? null)
                    : null;
                  const corEfetiva = tarefa.objetivoId
                    ? (coresEfetivasPorObjetivo.get(tarefa.objetivoId) ?? null)
                    : null;
                  const fraseContribuicao = formatarFraseContribuicao(
                    contribuicaoDaTarefa(
                      tarefa.id,
                      objetivosMapa,
                      tarefasMapa,
                    ),
                  );
                  const selecionada = tarefa.id === tarefaSelecionadaId;
                  const bloqueadores = obterBloqueadoresTarefa(
                    tarefa.id,
                    objetivosMapa,
                    tarefasMapa,
                  );
                  const bloqueada = bloqueadores.length > 0;
                  const textoBloqueio = bloqueada
                    ? formatarTextoBloqueadores(bloqueadores, 'f', 2)
                    : '';
                  const tagsProprias = tarefa.tagIds
                    .map((id) => tagsPorId.get(id))
                    .filter((tag): tag is Tag => tag !== undefined);

                  return (
                    <li
                      key={tarefa.id}
                      data-cor-categoria={corEfetiva ?? undefined}
                      className={`flex flex-wrap items-center gap-2 rounded-row border bg-canvas px-2.5 py-2 transition-shadow sm:flex-nowrap ${
                        selecionada
                          ? 'border-focus shadow-[0_0_0_3px_var(--focus-halo)]'
                          : 'border-dashed border-late-border'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={bloqueada}
                        title={bloqueada ? textoBloqueio : undefined}
                        onClick={() => concluirTarefa(tarefa.id)}
                        aria-label={`Concluir ${tarefa.titulo}`}
                        aria-pressed={false}
                        className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill transition-colors hover:bg-fill-subtle disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:bg-transparent"
                      >
                        {bloqueada ? (
                          <Lock
                            size={18}
                            strokeWidth={1.5}
                            className="text-text-2"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            size={20}
                            strokeWidth={1.5}
                            className="text-text-2"
                            aria-hidden="true"
                          />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setTarefaSelecionadaId(tarefa.id)}
                        className="flex min-h-[44px] min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-row px-1.5 py-1 text-left transition-colors hover:bg-fill-subtle/50"
                      >
                        <AvatarObjetivo
                          iconeDataUrl={tarefa.iconeDataUrl}
                          corCategoria={corEfetiva}
                          variantePadrao="tarefa"
                          tamanho="xs"
                        />
                        <div className="flex min-w-0 flex-1 flex-col justify-center">
                          <span className="truncate text-sm font-medium leading-snug text-text">
                            {tarefa.titulo}
                          </span>
                          {(objetivo || (exibirOrigemMapa && mapaDaTarefa)) && (
                            <span className="mt-1 flex flex-wrap items-center gap-1.5">
                              {objetivo &&
                                (corEfetiva ? (
                                  <SeloObjetivo
                                    titulo={objetivo.titulo}
                                    corCategoria={corEfetiva}
                                    compacto
                                  />
                                ) : (
                                  <span className="truncate text-xs text-text-2">
                                    {objetivo.titulo}
                                  </span>
                                ))}
                              {exibirOrigemMapa && mapaDaTarefa && (
                                <SeloMapa mapa={mapaDaTarefa} compacto />
                              )}
                            </span>
                          )}
                          {bloqueada && (
                            <span className="mt-0.5 truncate text-xs text-text-2">
                              {textoBloqueio}
                            </span>
                          )}
                          {fraseContribuicao && (
                            <span className="mt-0.5 text-xs text-text-2 tabular-nums">
                              {fraseContribuicao}
                            </span>
                          )}
                          {tagsProprias.length > 0 && (
                            <ListaTagsCompacta
                              tags={tagsProprias}
                              limite={2}
                              compacto
                              className="mt-1"
                            />
                          )}
                        </div>
                      </button>

                      {(tarefa.link ||
                        bloqueada ||
                        tarefa.dataPlanejada ||
                        tarefa.prioridade !== 'media' ||
                        (exibirOrigemMapa && mapaDaTarefa)) && (
                        <div className="flex basis-full flex-wrap items-center justify-start gap-1.5 pl-12 sm:mr-1.5 sm:basis-auto sm:shrink-0 sm:justify-end sm:pl-0">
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
                                size={16}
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
                                size={16}
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                            </a>
                          )}
                          {bloqueada && (
                            <SeloBloqueio
                              genero="f"
                              bloqueadores={bloqueadores}
                            />
                          )}
                          {tarefa.prioridade !== 'media' && (
                            <SeloPrioridade prioridade={tarefa.prioridade} />
                          )}
                          {tarefa.dataPlanejada && (
                            <span className="inline-flex shrink-0 items-center gap-[5px] rounded-pill border border-late-border bg-late-bg px-[10px] py-[3px] text-xs font-medium text-late-text tabular-nums">
                              <Clock
                                size={14}
                                strokeWidth={1.5}
                                className="shrink-0 text-late-icon"
                                aria-hidden="true"
                              />
                              {formatarDataExibicao(tarefa.dataPlanejada)}
                            </span>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {tarefasDeHoje.length === 0 ? (
            filtroTagIds.length > 0 && tarefasDeHojeTotais.length > 0 ? (
              <section className="rounded-card border-[length:var(--hairline)] border-border bg-surface p-6 text-center">
                <h3 className="text-base font-semibold tracking-[-0.015em] text-text">
                  Nenhuma tarefa de hoje com este filtro.
                </h3>
                <p className="mt-1.5 text-sm text-text-2">
                  Limpe ou ajuste as tags selecionadas para ver todas as tarefas
                  planejadas para hoje.
                </p>
                <button
                  type="button"
                  onClick={limparFiltroTags}
                  className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
                >
                  Limpar filtro
                </button>
              </section>
            ) : (
              <section className="rounded-card border-[length:var(--hairline)] border-border bg-surface p-6 text-center">
                <span
                  className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-pill bg-fill-subtle text-text-2"
                  aria-hidden="true"
                >
                  <CalendarCheck2 size={18} strokeWidth={1.5} />
                </span>
                <h3 className="mt-3 text-base font-semibold tracking-[-0.015em] text-text">
                  Nenhuma tarefa planejada para hoje.
                </h3>
                <p className="mt-1.5 text-sm text-text-2">
                  Crie um objetivo ou distribua suas tarefas no Mapa para vê-las
                  aqui.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  <Link
                    to={rotaMapaOuInicio(mapaFiltroIdEfetivo ?? mapaAtivo?.id)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pill bg-btn-primary-bg px-5 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
                  >
                    <IconeMapa size={16} strokeWidth={1.5} aria-hidden="true" />
                    Ir para o Mapa
                  </Link>
                  {mapaFiltroIdEfetivo !== null && (
                    <button
                      type="button"
                      onClick={() => aoSelecionarMapaFiltro(null)}
                      className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
                    >
                      Ver todos os mapas
                    </button>
                  )}
                </div>
              </section>
            )
          ) : (
            <ul aria-label="Tarefas de hoje" className="flex flex-col gap-2.5">
              {tarefasDeHoje.map((tarefa) => {
                const feita = tarefa.status === 'feita';
                const mapaDaTarefa = mapaPorTarefaId.get(tarefa.id) ?? null;
                const objetivosMapa = mapaDaTarefa?.objetivos ?? [];
                const tarefasMapa = mapaDaTarefa?.tarefas ?? [];
                const objetivo = tarefa.objetivoId
                  ? (objetivosPorId.get(tarefa.objetivoId) ?? null)
                  : null;
                const corEfetiva = tarefa.objetivoId
                  ? (coresEfetivasPorObjetivo.get(tarefa.objetivoId) ?? null)
                  : null;
                const estiloCor = obterEstiloCorCategoria(corEfetiva);
                const fraseContribuicao = formatarFraseContribuicao(
                  contribuicaoDaTarefa(tarefa.id, objetivosMapa, tarefasMapa),
                );
                const selecionada = tarefa.id === tarefaSelecionadaId;
                const bloqueadores = !feita
                  ? obterBloqueadoresTarefa(
                      tarefa.id,
                      objetivosMapa,
                      tarefasMapa,
                    )
                  : [];
                const bloqueada = bloqueadores.length > 0;
                const textoBloqueio = bloqueada
                  ? formatarTextoBloqueadores(bloqueadores, 'f', 2)
                  : '';
                const tagsProprias = tarefa.tagIds
                  .map((id) => tagsPorId.get(id))
                  .filter((tag): tag is Tag => tag !== undefined);

                return (
                  <li
                    key={tarefa.id}
                    data-cor-categoria={corEfetiva ?? undefined}
                    className={`flex flex-wrap items-center gap-2 rounded-row border bg-surface px-2.5 py-2 transition-shadow sm:flex-nowrap ${
                      selecionada
                        ? estiloCor
                          ? 'border-focus border-l-[3px] border-l-focus shadow-[0_0_0_3px_var(--focus-halo)]'
                          : 'border-focus shadow-[0_0_0_3px_var(--focus-halo)]'
                        : estiloCor
                          ? `border-border border-l-[3px] ${estiloCor.classeBordaEsquerda}`
                          : 'border-[length:var(--hairline)] border-border'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={bloqueada}
                      title={bloqueada ? textoBloqueio : undefined}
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
                          size={20}
                          strokeWidth={1.5}
                          className="text-done-icon"
                          aria-hidden="true"
                        />
                      ) : bloqueada ? (
                        <Lock
                          size={18}
                          strokeWidth={1.5}
                          className="text-text-2"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          size={20}
                          strokeWidth={1.5}
                          className="text-text-2"
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setTarefaSelecionadaId(tarefa.id)}
                      className="flex min-h-[44px] min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-row px-1.5 py-1 text-left transition-colors hover:bg-fill-subtle/50"
                    >
                      <AvatarObjetivo
                        iconeDataUrl={tarefa.iconeDataUrl}
                        corCategoria={corEfetiva}
                        variantePadrao="tarefa"
                        tamanho="xs"
                      />
                      <div className="flex min-w-0 flex-1 flex-col justify-center">
                        <span
                          className={`truncate text-sm font-medium leading-snug ${
                            feita ? 'text-text-2' : 'text-text'
                          }`}
                        >
                          {tarefa.titulo}
                        </span>
                        {(objetivo || (exibirOrigemMapa && mapaDaTarefa)) && (
                          <span className="mt-1 flex flex-wrap items-center gap-1.5">
                            {objetivo &&
                              (corEfetiva ? (
                                <SeloObjetivo
                                  titulo={objetivo.titulo}
                                  corCategoria={corEfetiva}
                                  compacto
                                />
                              ) : (
                                <span className="truncate text-xs text-text-2">
                                  {objetivo.titulo}
                                </span>
                              ))}
                            {exibirOrigemMapa && mapaDaTarefa && (
                              <SeloMapa mapa={mapaDaTarefa} compacto />
                            )}
                          </span>
                        )}
                        {bloqueada && (
                          <span className="mt-0.5 truncate text-xs text-text-2">
                            {textoBloqueio}
                          </span>
                        )}
                        {fraseContribuicao && (
                          <span className="mt-0.5 text-xs text-text-2 tabular-nums">
                            {fraseContribuicao}
                          </span>
                        )}
                        {tagsProprias.length > 0 && (
                          <ListaTagsCompacta
                            tags={tagsProprias}
                            limite={3}
                            compacto
                            className="mt-1"
                          />
                        )}
                      </div>
                    </button>

                    {(tarefa.link ||
                      feita ||
                      bloqueada ||
                      tarefa.prioridade !== 'media' ||
                      (exibirOrigemMapa && mapaDaTarefa)) && (
                      <div className="flex basis-full flex-wrap items-center justify-start gap-1.5 pl-12 sm:mr-1.5 sm:basis-auto sm:shrink-0 sm:justify-end sm:pl-0">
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
                              size={16}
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
                              size={16}
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          </a>
                        )}
                        {bloqueada && (
                          <SeloBloqueio
                            genero="f"
                            bloqueadores={bloqueadores}
                          />
                        )}
                        {!feita && tarefa.prioridade !== 'media' && (
                          <SeloPrioridade prioridade={tarefa.prioridade} />
                        )}
                        {feita && (
                          <span className="inline-flex shrink-0 items-center gap-[5px] rounded-pill border border-done-border bg-done-bg px-[10px] py-[3px] text-xs font-medium text-done-text">
                            <CheckCircle2
                              size={14}
                              strokeWidth={1.5}
                              className="shrink-0 text-done-icon"
                              aria-hidden="true"
                            />
                            Concluída
                          </span>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {tarefaSelecionada && mapaDaTarefaSelecionada && (
        <PainelTarefa
          key={tarefaSelecionada.id}
          tarefa={tarefaSelecionada}
          objetivo={objetivoDaTarefa}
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
