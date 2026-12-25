import type { CSSProperties } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  EyeOff,
  Layers,
  PauseCircle,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { formatarDataExibicao } from '../dominio/datas';
import {
  ATRASO_ENTRADA_ARESTA_MS,
  HANDLE_META_ENTRADA,
  HANDLE_META_ENTRADA_BAIXO,
  HANDLE_META_ENTRADA_DIREITA,
  HANDLE_META_ENTRADA_TOPO,
  HANDLE_OBJETIVO_SAIDA,
  HANDLE_OBJETIVO_SAIDA_ABAIXO,
  HANDLE_OBJETIVO_SAIDA_ACIMA,
  HANDLE_OBJETIVO_SAIDA_ESQUERDA,
  type NoObjetivoFlow,
} from './adaptadorMapa';
import { AnelDeProgresso } from './AnelDeProgresso';
import { AvatarObjetivo } from './AvatarObjetivo';
import { obterEstiloCorCategoria } from './estiloCorCategoria';
import {
  formatarIndicadorOcultos,
  formatarItensSubarvore,
  formatarRitmoNecessario,
  formatarRotuloRecolher,
  formatarTarefasRestantes,
} from './formatadoresHierarquia';
import { formatarTextoBloqueadores } from './formatadoresDependencias';
import { ListaTagsCompacta } from './PilhaTag';
import { SeloBloqueio } from './SeloBloqueio';
import { SeloPrioridade } from './SeloPrioridade';
import { SeloUrgencia } from './SeloUrgencia';

export function NoObjetivo({ data, selected }: NodeProps<NoObjetivoFlow>) {
  const {
    objetivo,
    corEfetiva,
    tagsProprias,
    esmaecidoPorFiltro,
    correspondeFiltro,
    progresso,
    tarefasRestantes,
    ritmo,
    quantidadeFilhos,
    urgencia,
    bloqueadores,
    temPendentes,
    temTarefasDiretas,
    recolhido,
    quantidadeObjetivosDescendentes,
    quantidadeTarefasSubarvore,
    transicaoRecolhimento,
    selecionado,
    modoSelecaoMultipla,
    marcoRecente,
    modoAnimacao,
    aoSelecionar,
    aoDistribuir,
    aoAdicionarTarefa,
    aoAlternarRecolhimento,
  } = data;
  const concluido = objetivo.status === 'concluido';
  const pausado = objetivo.status === 'pausado';
  const bloqueado = !concluido && bloqueadores.length > 0;
  const estiloCor = obterEstiloCorCategoria(corEfetiva);
  const classeBarraProgresso =
    concluido || !estiloCor ? 'bg-done-icon' : estiloCor.classeFaixa;
  const ativo = selecionado || selected;
  const ehMeta = quantidadeFilhos > 0;
  const saindo = transicaoRecolhimento?.tipo === 'saindo';
  const temItensParaRecolher =
    quantidadeObjetivosDescendentes > 0 || quantidadeTarefasSubarvore > 0;
  const mostrarBotaoRecolher =
    temItensParaRecolher && aoAlternarRecolhimento !== undefined;
  const resumoItens = formatarItensSubarvore(
    quantidadeObjetivosDescendentes,
    quantidadeTarefasSubarvore,
  );
  const rotuloRecolher = formatarRotuloRecolher(
    quantidadeObjetivosDescendentes,
    quantidadeTarefasSubarvore,
  );
  const mostrarBotaoAdicionar =
    !saindo && !temTarefasDiretas && !ehMeta && aoAdicionarTarefa !== undefined;
  const idTitulo = `no-objetivo-titulo-${objetivo.id}`;
  const classeAnimacao =
    transicaoRecolhimento?.tipo === 'saindo'
      ? 'animacao-recolher-no-mapa'
      : transicaoRecolhimento?.tipo === 'entrando'
        ? 'animacao-expandir-no-mapa'
        : undefined;
  const estiloAnimacao: CSSProperties | undefined = transicaoRecolhimento
    ? ({
        '--origem-recolhimento-x': `${transicaoRecolhimento.deslocamentoX}px`,
        '--origem-recolhimento-y': `${transicaoRecolhimento.deslocamentoY}px`,
        animationDelay: `${transicaoRecolhimento.atrasoMs}ms`,
      } as CSSProperties)
    : undefined;

  const classeHandleAnimacao =
    transicaoRecolhimento?.tipo === 'saindo'
      ? ' animacao-recolher-handle'
      : transicaoRecolhimento?.tipo === 'entrando'
        ? ' animacao-expandir-handle'
        : '';
  const estiloHandleAnimacao: CSSProperties | undefined = transicaoRecolhimento
    ? {
        animationDelay:
          transicaoRecolhimento.tipo === 'saindo'
            ? '0ms'
            : `${transicaoRecolhimento.atrasoMs + ATRASO_ENTRADA_ARESTA_MS}ms`,
      }
    : undefined;

  return (
    <div
      className="relative"
      aria-hidden={saindo || undefined}
      onClick={(evento) => {
        if (
          evento.target instanceof Element &&
          evento.target.closest('.react-flow__handle')
        ) {
          evento.stopPropagation();
        }
      }}
    >
      <Handle
        id={HANDLE_META_ENTRADA}
        type="target"
        position={Position.Left}
        isConnectableStart
        isConnectableEnd
        aria-label={`Conectar objetivo ${objetivo.titulo} a uma meta principal`}
        style={estiloHandleAnimacao}
        className={`handle-conectavel-mapa${classeHandleAnimacao}`}
      />
      <Handle
        id={HANDLE_META_ENTRADA_DIREITA}
        type="target"
        position={Position.Right}
        isConnectable={false}
        aria-hidden="true"
        className="!pointer-events-none !h-2 !w-2 !border-0 !bg-transparent"
      />
      <Handle
        id={HANDLE_META_ENTRADA_TOPO}
        type="target"
        position={Position.Top}
        isConnectable={false}
        aria-hidden="true"
        className="!pointer-events-none !h-2 !w-2 !border-0 !bg-transparent"
      />
      <Handle
        id={HANDLE_META_ENTRADA_BAIXO}
        type="target"
        position={Position.Bottom}
        isConnectable={false}
        aria-hidden="true"
        className="!pointer-events-none !h-2 !w-2 !border-0 !bg-transparent"
      />

      <div className={classeAnimacao} style={estiloAnimacao}>
        <div
          data-cor-categoria={corEfetiva ?? undefined}
          data-filtrado-fora={esmaecidoPorFiltro ? 'true' : undefined}
          data-corresponde-filtro={correspondeFiltro ? 'true' : undefined}
          className={`relative w-[260px] overflow-hidden rounded-card border bg-surface transition-[box-shadow,opacity] has-[>button:focus-visible]:border-focus has-[>button:focus-visible]:shadow-[0_0_0_3px_var(--focus-halo)] ${
          esmaecidoPorFiltro ? 'opacity-35' : ''
        } ${
          ativo
            ? 'border-focus shadow-[0_0_0_3px_var(--focus-halo)]'
            : pausado
              ? 'border-dashed border-border hover:border-text-3'
              : 'border-border hover:border-text-3'
        }`}
      >
        {estiloCor && (
          <div
            aria-hidden="true"
            className={`h-[3px] w-full ${estiloCor.classeFaixa} ${pausado ? 'opacity-55' : ''}`}
          />
        )}
        <button
          type="button"
          tabIndex={saindo ? -1 : undefined}
          aria-pressed={modoSelecaoMultipla ? ativo : undefined}
          data-selecionado={ativo ? 'true' : undefined}
          onClick={(evento) => {
            evento.stopPropagation();
            aoSelecionar(
              objetivo.id,
              evento.ctrlKey || evento.metaKey || evento.shiftKey,
            );
          }}
          data-status={objetivo.status}
          data-bloqueado={bloqueado ? 'true' : undefined}
          data-cor-categoria={corEfetiva ?? undefined}
          className="block w-full cursor-pointer rounded-t-card p-4 text-left focus-visible:shadow-none focus-visible:outline-none"
        >
          <div className={pausado ? 'opacity-65' : undefined}>
            <div className="flex items-start gap-3">
              <AvatarObjetivo
                iconeDataUrl={objetivo.iconeDataUrl}
                corCategoria={corEfetiva}
                ehMeta={ehMeta}
                tamanho="sm"
              />

              <div
                className={`min-w-0 flex-1 ${objetivo.link ? 'pr-9' : ''}`}
              >
                <span
                  id={idTitulo}
                  className="block truncate text-sm font-semibold tracking-[-0.015em] text-text"
                >
                  {objetivo.titulo}
                </span>
                <span className="mt-1 inline-flex items-center gap-1.5 text-xs text-text-2 tabular-nums">
                  <Calendar size={13} strokeWidth={1.5} aria-hidden="true" />
                  <span>Prazo {formatarDataExibicao(objetivo.prazo)}</span>
                </span>
              </div>
            </div>

            <div className="mt-3.5">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="text-text-2">
                  {progresso.feitos}/{progresso.total} tarefas
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-text">
                  <AnelDeProgresso
                    percentual={progresso.percentual}
                    corCategoria={corEfetiva}
                    concluido={concluido}
                    tamanho={20}
                    espessura={2.5}
                    animar={marcoRecente}
                    modoAnimacao={modoAnimacao}
                  />
                  <span>{progresso.percentual}%</span>
                </span>
              </div>

              <div
                className="relative mt-1.5 h-1 w-full overflow-hidden rounded-pill bg-fill-subtle"
                aria-hidden="true"
              >
                <div
                  className={`h-full rounded-pill ${classeBarraProgresso} ${
                    modoAnimacao === 'normal'
                      ? 'transition-all motion-reduce:transition-none'
                      : ''
                  }`}
                  style={{ width: `${progresso.percentual}%` }}
                />
                {marcoRecente && modoAnimacao === 'normal' && (
                  <div className="animacao-shimmer-barra pointer-events-none absolute inset-y-0 left-0 w-1/2" />
                )}
              </div>

              <div className="mt-2 flex items-center justify-between gap-2 text-xs text-text-2 tabular-nums">
                <span className="truncate">
                  {formatarTarefasRestantes(tarefasRestantes)}
                </span>
                <span className="shrink-0 font-medium text-text">
                  {formatarRitmoNecessario(ritmo)}
                </span>
              </div>

              {concluido && (
                <div className="mt-2.5">
                  <span className="inline-flex items-center gap-[5px] rounded-pill border border-done-border bg-done-bg px-[10px] py-[3px] text-xs font-medium text-done-text">
                    <CheckCircle2
                      size={14}
                      strokeWidth={1.5}
                      className="shrink-0 text-done-icon"
                      aria-hidden="true"
                    />
                    Concluído
                  </span>
                </div>
              )}

              {pausado && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-[5px] rounded-pill border border-border bg-fill-subtle px-[10px] py-[3px] text-xs font-medium text-text">
                    <PauseCircle
                      size={14}
                      strokeWidth={1.5}
                      className="shrink-0 text-text-2"
                      aria-hidden="true"
                    />
                    Pausado
                  </span>
                  {bloqueado && (
                    <SeloBloqueio genero="m" bloqueadores={bloqueadores} />
                  )}
                </div>
              )}

              {!concluido && !pausado && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {ehMeta && (
                    <span className="inline-flex items-center gap-[5px] rounded-pill border border-border bg-fill-subtle px-[10px] py-[3px] text-xs font-medium text-text tabular-nums">
                      <Layers
                        size={13}
                        strokeWidth={1.5}
                        className="shrink-0 text-text-2"
                        aria-hidden="true"
                      />
                      <span>
                        {quantidadeFilhos}{' '}
                        {quantidadeFilhos === 1 ? 'objetivo' : 'objetivos'}
                      </span>
                    </span>
                  )}
                  <SeloPrioridade prioridade={objetivo.prioridade} />
                  {urgencia !== null && <SeloUrgencia urgencia={urgencia} />}
                  {bloqueado && (
                    <SeloBloqueio genero="m" bloqueadores={bloqueadores} />
                  )}
                </div>
              )}

              {bloqueado && (
                <p className="mt-1.5 truncate text-xs text-text-2">
                  {formatarTextoBloqueadores(bloqueadores, 'm', 2)}
                </p>
              )}

              {tagsProprias.length > 0 && (
                <ListaTagsCompacta
                  tags={tagsProprias}
                  limite={3}
                  compacto
                  className="mt-2"
                />
              )}

              {recolhido && temItensParaRecolher && (
                <div className="mt-2">
                  <span
                    className={`inline-flex items-center gap-[5px] rounded-pill border border-border bg-fill-subtle px-[10px] py-[3px] text-xs font-medium text-text tabular-nums${
                      modoAnimacao === 'normal'
                        ? ' animacao-pilula-recolhida'
                        : ''
                    }`}
                  >
                    <EyeOff
                      size={13}
                      strokeWidth={1.5}
                      className="shrink-0 text-text-2"
                      aria-hidden="true"
                    />
                    <span>
                      {formatarIndicadorOcultos(
                        quantidadeObjetivosDescendentes,
                        quantidadeTarefasSubarvore,
                      )}
                    </span>
                  </span>
                </div>
              )}
            </div>
          </div>
        </button>

        {objetivo.link && !saindo && (
          <a
            href={objetivo.link}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Abrir link de ${objetivo.titulo} em nova aba`}
            title={objetivo.link}
            onMouseDown={(evento) => {
              evento.stopPropagation();
            }}
            onClick={(evento) => {
              evento.stopPropagation();
            }}
            className="nodrag nopan absolute top-2 right-2 inline-flex h-11 w-11 items-center justify-center rounded-pill text-text-2 transition-colors hover:bg-fill-subtle hover:text-text focus-visible:border-focus focus-visible:shadow-[0_0_0_3px_var(--focus-halo)] focus-visible:outline-none"
          >
            <ExternalLink size={15} strokeWidth={1.5} aria-hidden="true" />
          </a>
        )}

        <div className="flex items-center gap-1.5 border-t-[length:var(--hairline)] border-border px-3 py-2">
          <button
            type="button"
            tabIndex={saindo ? -1 : undefined}
            disabled={!temPendentes}
            aria-describedby={idTitulo}
            title={`Distribuir tarefas de ${objetivo.titulo}`}
            onClick={(evento) => {
              evento.stopPropagation();
              aoDistribuir(objetivo.id);
            }}
            className="nodrag nopan inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-2.5 text-xs font-medium text-text transition-colors hover:bg-fill-subtle disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw size={14} strokeWidth={1.5} aria-hidden="true" />
            Distribuir
          </button>

          {mostrarBotaoRecolher && (
            <button
              type="button"
              tabIndex={saindo ? -1 : undefined}
              aria-expanded={!recolhido}
              aria-label={
                recolhido
                  ? `Mostrar ${resumoItens}`
                  : `Recolher ${rotuloRecolher}`
              }
              aria-describedby={idTitulo}
              title={
                recolhido
                  ? `Mostrar ${resumoItens} de ${objetivo.titulo}`
                  : `Recolher ${rotuloRecolher} de ${objetivo.titulo}`
              }
              onMouseDown={(evento) => {
                evento.stopPropagation();
              }}
              onClick={(evento) => {
                evento.stopPropagation();
                aoAlternarRecolhimento(objetivo.id);
              }}
              className="nodrag nopan inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-2.5 text-xs font-medium text-text tabular-nums transition-colors hover:bg-fill-subtle"
            >
              <ChevronDown
                size={14}
                strokeWidth={1.5}
                aria-hidden="true"
                className={`shrink-0 ${
                  modoAnimacao === 'normal'
                    ? 'transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none'
                    : ''
                } ${recolhido ? 'rotate-0' : 'rotate-180'}`}
              />
              <span>
                {recolhido
                  ? quantidadeObjetivosDescendentes === 0
                    ? `Mostrar ${quantidadeTarefasSubarvore}`
                    : 'Mostrar'
                  : 'Recolher'}
              </span>
            </button>
          )}
        </div>
        </div>
      </div>

      <Handle
        id={HANDLE_OBJETIVO_SAIDA}
        type="source"
        position={Position.Right}
        isConnectableStart
        isConnectableEnd
        aria-label={`Conectar filhos ou tarefas ao objetivo ${objetivo.titulo}`}
        style={estiloHandleAnimacao}
        className={`handle-conectavel-mapa${classeHandleAnimacao}`}
      />
      <Handle
        id={HANDLE_OBJETIVO_SAIDA_ABAIXO}
        type="source"
        position={Position.Bottom}
        isConnectable={false}
        aria-hidden="true"
        className="!pointer-events-none !h-2 !w-2 !border-0 !bg-transparent"
      />
      <Handle
        id={HANDLE_OBJETIVO_SAIDA_ACIMA}
        type="source"
        position={Position.Top}
        isConnectable={false}
        aria-hidden="true"
        className="!pointer-events-none !h-2 !w-2 !border-0 !bg-transparent"
      />
      <Handle
        id={HANDLE_OBJETIVO_SAIDA_ESQUERDA}
        type="source"
        position={Position.Left}
        isConnectable={false}
        aria-hidden="true"
        className="!pointer-events-none !h-2 !w-2 !border-0 !bg-transparent"
      />

      {mostrarBotaoAdicionar && (
        <button
          type="button"
          aria-label="Adicionar tarefa ao objetivo"
          aria-describedby={idTitulo}
          title={`Adicionar tarefa em ${objetivo.titulo}`}
          onMouseDown={(evento) => {
            evento.stopPropagation();
          }}
          onClick={(evento) => {
            evento.stopPropagation();
            aoAdicionarTarefa(objetivo.id);
          }}
          className={`nodrag nopan absolute top-1/2 -right-[72px] z-10 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-surface text-text-2 shadow-sm transition-[color,background-color,border-color,opacity] hover:border-text-3 hover:bg-fill-subtle hover:text-text focus-visible:border-focus focus-visible:shadow-[0_0_0_3px_var(--focus-halo)] focus-visible:outline-none ${
            esmaecidoPorFiltro ? 'opacity-35' : ''
          }`}
        >
          <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
