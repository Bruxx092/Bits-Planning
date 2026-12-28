import type { CSSProperties } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { ArrowUpRight, FolderSymlink } from 'lucide-react';
import {
  ATRASO_ENTRADA_ARESTA_MS,
  HANDLE_LINK_ENTRADA_BAIXO,
  HANDLE_LINK_ENTRADA_DIREITA,
  HANDLE_LINK_ENTRADA_ESQUERDA,
  HANDLE_LINK_ENTRADA_TOPO,
  type NoLinkMapaFlow,
} from './adaptadorMapa';
import { AnelDeProgresso } from './AnelDeProgresso';
import { obterEstiloCorCategoria } from './estiloCorCategoria';
import { IconeMapaVisual } from './IconeMapaVisual';

function formatarContagem(
  quantidade: number,
  singular: string,
  plural: string,
): string {
  return `${quantidade} ${quantidade === 1 ? singular : plural}`;
}

export function NoLinkMapa({ data, selected }: NodeProps<NoLinkMapaFlow>) {
  const {
    link,
    mapaDestino,
    resumo,
    esmaecidoPorFiltro,
    correspondeFiltro,
    selecionado,
    modoSelecaoMultipla,
    modoAnimacao,
    transicaoRecolhimento,
    aoSelecionar,
    aoAbrirMapa,
  } = data;

  const ativo = selecionado || selected;
  const estiloCor = obterEstiloCorCategoria(mapaDestino.cor);
  const concluido =
    resumo.percentual === 100 &&
    (resumo.totalTarefas > 0 || resumo.totalObjetivos > 0);
  const classeBarraProgresso =
    concluido || !estiloCor ? 'bg-done-icon' : estiloCor.classeFaixa;
  const tituloPrincipal = link.rotulo ?? mapaDestino.titulo;
  const subtitulo = link.rotulo ? mapaDestino.titulo : mapaDestino.descricao;
  const idTitulo = `no-link-mapa-titulo-${link.id}`;
  const saindo = transicaoRecolhimento?.tipo === 'saindo';

  const resumoTexto =
    resumo.totalObjetivos === 0 &&
    resumo.totalTarefas === 0 &&
    resumo.totalLinksMapas > 0
      ? formatarContagem(resumo.totalLinksMapas, 'submapa', 'submapas')
      : resumo.totalObjetivos === 0 && resumo.totalTarefas === 0
        ? 'Mapa vazio'
        : `${formatarContagem(resumo.totalObjetivos, 'objetivo', 'objetivos')} · ${resumo.tarefasConcluidas}/${resumo.totalTarefas} tarefas`;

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
        id={HANDLE_LINK_ENTRADA_ESQUERDA}
        type="target"
        position={Position.Left}
        isConnectableStart
        isConnectableEnd
        aria-label={`Conectar link de mapa ${tituloPrincipal} a um objetivo`}
        style={estiloHandleAnimacao}
        className={`handle-conectavel-mapa${classeHandleAnimacao}`}
      />
      <Handle
        id={HANDLE_LINK_ENTRADA_DIREITA}
        type="target"
        position={Position.Right}
        isConnectable={false}
        aria-hidden="true"
        className="!pointer-events-none !h-2 !w-2 !border-0 !bg-transparent"
      />
      <Handle
        id={HANDLE_LINK_ENTRADA_TOPO}
        type="target"
        position={Position.Top}
        isConnectable={false}
        aria-hidden="true"
        className="!pointer-events-none !h-2 !w-2 !border-0 !bg-transparent"
      />
      <Handle
        id={HANDLE_LINK_ENTRADA_BAIXO}
        type="target"
        position={Position.Bottom}
        isConnectable={false}
        aria-hidden="true"
        className="!pointer-events-none !h-2 !w-2 !border-0 !bg-transparent"
      />

      <div className={classeAnimacao} style={estiloAnimacao}>
        <div
          data-tipo-no="link-mapa"
          data-mapa-destino-id={mapaDestino.id}
          data-cor-categoria={mapaDestino.cor ?? undefined}
          data-filtrado-fora={esmaecidoPorFiltro ? 'true' : undefined}
          data-corresponde-filtro={correspondeFiltro ? 'true' : undefined}
          className={`relative w-[236px] overflow-hidden rounded-card border bg-surface transition-[box-shadow,opacity] has-[>button:focus-visible]:border-focus has-[>button:focus-visible]:shadow-[0_0_0_3px_var(--focus-halo)] ${
            esmaecidoPorFiltro ? 'opacity-35' : ''
          } ${
            ativo
              ? 'border-focus shadow-[0_0_0_3px_var(--focus-halo)]'
              : 'border-border hover:border-text-3'
          }`}
        >
          {estiloCor && (
            <div
              aria-hidden="true"
              className={`h-[3px] w-full ${estiloCor.classeFaixa}`}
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
                link.id,
                evento.ctrlKey || evento.metaKey || evento.shiftKey,
              );
            }}
            onDoubleClick={(evento) => {
              evento.stopPropagation();
              if (!modoSelecaoMultipla) {
                aoAbrirMapa(mapaDestino.id);
              }
            }}
            className="block w-full cursor-pointer rounded-t-card p-3.5 text-left focus-visible:shadow-none focus-visible:outline-none"
          >
            <div className="flex items-start gap-2.5">
              <span
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-row border ${
                  estiloCor
                    ? `${estiloCor.classeBorder} ${estiloCor.classeBg} ${estiloCor.classeIcon}`
                    : 'border-border bg-fill-subtle text-text-2'
                }`}
                aria-hidden="true"
              >
                <IconeMapaVisual icone={mapaDestino.icone} size={15} />
              </span>

              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-text-2">
                  <FolderSymlink
                    size={12}
                    strokeWidth={1.5}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                  <span>Mapa vinculado</span>
                </span>
                <span
                  id={idTitulo}
                  className="mt-0.5 block truncate text-sm font-semibold tracking-[-0.015em] text-text"
                >
                  {tituloPrincipal}
                </span>
                {subtitulo && (
                  <span className="mt-0.5 block truncate text-xs text-text-2">
                    {subtitulo}
                  </span>
                )}
              </div>
            </div>

            <div className="mt-3">
              <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                <span className="min-w-0 truncate text-text-2">
                  {resumoTexto}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-text">
                  <AnelDeProgresso
                    percentual={resumo.percentual}
                    corCategoria={mapaDestino.cor}
                    concluido={concluido}
                    tamanho={18}
                    espessura={2.25}
                    modoAnimacao={modoAnimacao}
                  />
                  <span>{resumo.percentual}%</span>
                </span>
              </div>

              <div
                className="mt-1.5 h-1 w-full overflow-hidden rounded-pill bg-fill-subtle"
                aria-hidden="true"
              >
                <div
                  className={`h-full rounded-pill ${classeBarraProgresso} ${
                    modoAnimacao === 'normal'
                      ? 'transition-all motion-reduce:transition-none'
                      : ''
                  }`}
                  style={{ width: `${resumo.percentual}%` }}
                />
              </div>
            </div>
          </button>

          <div className="border-t-[length:var(--hairline)] border-border px-3 py-2">
            <button
              type="button"
              tabIndex={saindo ? -1 : undefined}
              aria-label={`Abrir mapa ${mapaDestino.titulo}`}
              aria-describedby={idTitulo}
              onMouseDown={(evento) => {
                evento.stopPropagation();
              }}
              onClick={(evento) => {
                evento.stopPropagation();
                aoAbrirMapa(mapaDestino.id);
              }}
              className="nodrag nopan inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-3 text-xs font-medium text-text transition-colors hover:bg-fill-subtle"
            >
              <span>Abrir mapa</span>
              <ArrowUpRight size={14} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
