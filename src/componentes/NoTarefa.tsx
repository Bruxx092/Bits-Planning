import type { CSSProperties } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { CheckCircle2, Clock, ExternalLink, Plus } from 'lucide-react';
import { formatarDataExibicao } from '../dominio/datas';
import {
  ATRASO_ENTRADA_ARESTA_MS,
  HANDLE_TAREFA_ENTRADA_BAIXO,
  HANDLE_TAREFA_ENTRADA_DIREITA,
  HANDLE_TAREFA_ENTRADA_ESQUERDA,
  HANDLE_TAREFA_ENTRADA_TOPO,
  HANDLE_TAREFA_SAIDA_BAIXO,
  HANDLE_TAREFA_SAIDA_DIREITA,
  HANDLE_TAREFA_SAIDA_ESQUERDA,
  HANDLE_TAREFA_SAIDA_TOPO,
  type NoTarefaFlow,
} from './adaptadorMapa';
import { AvatarObjetivo } from './AvatarObjetivo';
import { obterEstiloCorCategoria } from './estiloCorCategoria';
import { formatarTextoBloqueadores } from './formatadoresDependencias';
import { ListaTagsCompacta } from './PilhaTag';
import { SeloBloqueio } from './SeloBloqueio';
import { SeloPrioridade } from './SeloPrioridade';

export function NoTarefa({ data, selected }: NodeProps<NoTarefaFlow>) {
  const {
    tarefa,
    corEfetiva,
    tagsProprias,
    esmaecidoPorFiltro,
    correspondeFiltro,
    atrasada,
    bloqueadores,
    selecionada,
    modoSelecaoMultipla,
    ehUltimaDoObjetivo,
    tituloObjetivo,
    transicaoRecolhimento,
    aoSelecionar,
    aoAdicionarTarefaNoObjetivo,
  } = data;
  const feita = tarefa.status === 'feita';
  const bloqueada = !feita && bloqueadores.length > 0;
  const ativo = selecionada || selected;
  const estiloCor = obterEstiloCorCategoria(corEfetiva);
  const saindo = transicaoRecolhimento?.tipo === 'saindo';
  const mostrarBotaoAdicionar =
    !saindo &&
    ehUltimaDoObjetivo &&
    tarefa.objetivoId !== null &&
    aoAdicionarTarefaNoObjetivo !== undefined;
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
        id={HANDLE_TAREFA_ENTRADA_ESQUERDA}
        type="target"
        position={Position.Left}
        isConnectableStart
        isConnectableEnd
        aria-label={`Conectar tarefa ${tarefa.titulo} a um objetivo`}
        style={estiloHandleAnimacao}
        className={`handle-conectavel-mapa${classeHandleAnimacao}`}
      />
      <Handle
        id={HANDLE_TAREFA_ENTRADA_DIREITA}
        type="target"
        position={Position.Right}
        isConnectable={false}
        aria-hidden="true"
        className="!pointer-events-none !h-2 !w-2 !border-0 !bg-transparent"
      />
      <Handle
        id={HANDLE_TAREFA_ENTRADA_TOPO}
        type="target"
        position={Position.Top}
        isConnectable={false}
        aria-hidden="true"
        className="!pointer-events-none !h-2 !w-2 !border-0 !bg-transparent"
      />
      <Handle
        id={HANDLE_TAREFA_ENTRADA_BAIXO}
        type="target"
        position={Position.Bottom}
        isConnectable={false}
        aria-hidden="true"
        className="!pointer-events-none !h-2 !w-2 !border-0 !bg-transparent"
      />

      <div className={classeAnimacao} style={estiloAnimacao}>
        <div className="relative">
        <button
        type="button"
        tabIndex={saindo ? -1 : undefined}
        aria-pressed={modoSelecaoMultipla ? ativo : undefined}
        data-selecionado={ativo ? 'true' : undefined}
        onClick={(evento) => {
          evento.stopPropagation();
          aoSelecionar(
            tarefa.id,
            evento.ctrlKey || evento.metaKey || evento.shiftKey,
          );
        }}
        data-atrasada={atrasada ? 'true' : undefined}
        data-bloqueada={bloqueada ? 'true' : undefined}
        data-cor-categoria={corEfetiva ?? undefined}
        data-filtrado-fora={esmaecidoPorFiltro ? 'true' : undefined}
        data-corresponde-filtro={correspondeFiltro ? 'true' : undefined}
        className={`relative block min-h-[44px] w-[196px] cursor-pointer rounded-row border bg-surface py-2.5 pr-3.5 text-left transition-[box-shadow,opacity] focus-visible:border-focus focus-visible:shadow-[0_0_0_3px_var(--focus-halo)] focus-visible:outline-none ${
          esmaecidoPorFiltro ? 'opacity-35' : ''
        } ${
          estiloCor ? 'pl-4' : 'pl-3.5'
        } ${
          ativo
            ? 'border-focus shadow-[0_0_0_3px_var(--focus-halo)]'
            : atrasada
              ? 'border-dashed border-late-icon hover:border-late-text'
              : 'border-border hover:border-text-3'
        }`}
      >
        {estiloCor && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-2 left-1.5 w-[3px] rounded-pill ${estiloCor.classeFaixa} ${feita ? 'opacity-45' : ''}`}
          />
        )}
        <div
          className={`flex items-center gap-2 ${tarefa.link ? 'pr-9' : ''}`}
        >
          <AvatarObjetivo
            iconeDataUrl={tarefa.iconeDataUrl}
            corCategoria={corEfetiva}
            variantePadrao="tarefa"
            tamanho="xs"
          />
          <span
            className={`min-w-0 flex-1 truncate text-sm font-medium leading-snug ${
              feita ? 'text-text-2' : 'text-text'
            }`}
          >
            {tarefa.titulo}
          </span>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
          <span className="truncate text-xs text-text-2 tabular-nums">
            {tarefa.objetivoId === null
              ? 'Solta'
              : tarefa.dataPlanejada
                ? formatarDataExibicao(tarefa.dataPlanejada)
                : 'Sem data'}
          </span>

          {(feita || atrasada || bloqueada || tarefa.prioridade !== 'media') && (
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {!feita && tarefa.prioridade !== 'media' && (
                <SeloPrioridade prioridade={tarefa.prioridade} />
              )}

              {bloqueada && (
                <SeloBloqueio genero="f" bloqueadores={bloqueadores} />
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

              {!feita && atrasada && (
                <span className="inline-flex shrink-0 items-center gap-[5px] rounded-pill border border-late-border bg-late-bg px-[10px] py-[3px] text-xs font-medium text-late-text">
                  <Clock
                    size={14}
                    strokeWidth={1.5}
                    className="shrink-0 text-late-icon"
                    aria-hidden="true"
                  />
                  Atrasada
                </span>
              )}
            </div>
          )}
        </div>

        {bloqueada && (
          <p className="mt-1 truncate text-[11px] text-text-2">
            {formatarTextoBloqueadores(bloqueadores, 'f', 1)}
          </p>
        )}

        {tagsProprias.length > 0 && (
          <ListaTagsCompacta
            tags={tagsProprias}
            limite={2}
            compacto
            className="mt-1.5"
          />
        )}
      </button>

      {tarefa.link && !saindo && (
        <a
          href={tarefa.link}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Abrir link de ${tarefa.titulo} em nova aba`}
          title={tarefa.link}
          onMouseDown={(evento) => {
            evento.stopPropagation();
          }}
          onClick={(evento) => {
            evento.stopPropagation();
          }}
          className={`nodrag nopan absolute top-0.5 right-0.5 inline-flex h-11 w-11 items-center justify-center rounded-pill text-text-2 transition-[color,background-color,opacity] hover:bg-fill-subtle hover:text-text focus-visible:border-focus focus-visible:shadow-[0_0_0_3px_var(--focus-halo)] focus-visible:outline-none ${
            esmaecidoPorFiltro ? 'opacity-35' : ''
          }`}
        >
          <ExternalLink size={14} strokeWidth={1.5} aria-hidden="true" />
        </a>
      )}
      </div>

      {mostrarBotaoAdicionar && tarefa.objetivoId !== null && (
        <button
          type="button"
          aria-label="Adicionar tarefa ao objetivo"
          aria-describedby={`no-objetivo-titulo-${tarefa.objetivoId}`}
          title={`Adicionar tarefa em ${tituloObjetivo ?? 'este objetivo'}`}
          onMouseDown={(evento) => {
            evento.stopPropagation();
          }}
          onClick={(evento) => {
            evento.stopPropagation();
            if (tarefa.objetivoId !== null) {
              aoAdicionarTarefaNoObjetivo(tarefa.objetivoId);
            }
          }}
          className={`nodrag nopan absolute top-1/2 -right-14 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-surface text-text-2 shadow-sm transition-[color,background-color,border-color,opacity] hover:border-text-3 hover:bg-fill-subtle hover:text-text focus-visible:border-focus focus-visible:shadow-[0_0_0_3px_var(--focus-halo)] focus-visible:outline-none ${
            esmaecidoPorFiltro ? 'opacity-35' : ''
          }`}
        >
          <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
      )}
      </div>

      <Handle
        id={HANDLE_TAREFA_SAIDA_DIREITA}
        type="source"
        position={Position.Right}
        isConnectable={false}
        aria-hidden="true"
        className="!pointer-events-none !h-2 !w-2 !border-0 !bg-transparent"
      />
      <Handle
        id={HANDLE_TAREFA_SAIDA_ESQUERDA}
        type="source"
        position={Position.Left}
        isConnectable={false}
        aria-hidden="true"
        className="!pointer-events-none !h-2 !w-2 !border-0 !bg-transparent"
      />
      <Handle
        id={HANDLE_TAREFA_SAIDA_TOPO}
        type="source"
        position={Position.Top}
        isConnectable={false}
        aria-hidden="true"
        className="!pointer-events-none !h-2 !w-2 !border-0 !bg-transparent"
      />
      <Handle
        id={HANDLE_TAREFA_SAIDA_BAIXO}
        type="source"
        position={Position.Bottom}
        isConnectable={false}
        aria-hidden="true"
        className="!pointer-events-none !h-2 !w-2 !border-0 !bg-transparent"
      />
    </div>
  );
}
