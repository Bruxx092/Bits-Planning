import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  Calendar,
  CheckCircle2,
  Flag,
  PauseCircle,
  RefreshCw,
  Target,
} from 'lucide-react';
import { formatarDataExibicao } from '../dominio/datas';
import type { NoObjetivoFlow } from './adaptadorMapa';
import { SeloUrgencia } from './SeloUrgencia';

export function NoObjetivo({ data, selected }: NodeProps<NoObjetivoFlow>) {
  const {
    objetivo,
    progresso,
    urgencia,
    temPendentes,
    selecionado,
    modoSelecaoMultipla,
    aoSelecionar,
    aoDistribuir,
  } = data;
  const concluido = objetivo.status === 'concluido';
  const pausado = objetivo.status === 'pausado';
  const ativo = selecionado || selected;
  const idTitulo = `no-objetivo-titulo-${objetivo.id}`;

  return (
    <div className="relative">
      <div
        className={`w-[260px] rounded-card border bg-surface transition-shadow has-[>button:focus-visible]:border-focus has-[>button:focus-visible]:shadow-[0_0_0_3px_var(--focus-halo)] ${
          ativo
            ? 'border-focus shadow-[0_0_0_3px_var(--focus-halo)]'
            : pausado
              ? 'border-dashed border-border hover:border-text-3'
              : 'border-border hover:border-text-3'
        }`}
      >
        <button
          type="button"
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
          className="block w-full cursor-pointer rounded-t-card p-4 text-left focus-visible:shadow-none focus-visible:outline-none"
        >
          <div className={pausado ? 'opacity-65' : undefined}>
            <div className="flex items-start gap-3">
              <span
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-fill-subtle text-text-2"
                aria-hidden="true"
              >
                <Target size={16} strokeWidth={1.5} />
              </span>

              <div className="min-w-0 flex-1">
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
                <span className="font-semibold text-text">
                  {progresso.percentual}%
                </span>
              </div>

              <div
                className="mt-1.5 h-1 w-full overflow-hidden rounded-pill bg-fill-subtle"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-pill bg-done-icon transition-all"
                  style={{ width: `${progresso.percentual}%` }}
                />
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
                <div className="mt-2.5">
                  <span className="inline-flex items-center gap-[5px] rounded-pill border border-border bg-fill-subtle px-[10px] py-[3px] text-xs font-medium text-text-2">
                    <PauseCircle
                      size={14}
                      strokeWidth={1.5}
                      className="shrink-0 text-text-2"
                      aria-hidden="true"
                    />
                    Pausado
                  </span>
                </div>
              )}

              {!concluido && !pausado && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-[5px] rounded-pill border border-border bg-fill-subtle px-[10px] py-[3px] text-xs font-medium text-text-2 tabular-nums">
                    <Flag
                      size={13}
                      strokeWidth={1.5}
                      className="shrink-0 text-text-2"
                      aria-hidden="true"
                    />
                    <span>Imp. {objetivo.importancia}/5</span>
                  </span>
                  {urgencia !== null && <SeloUrgencia urgencia={urgencia} />}
                </div>
              )}
            </div>
          </div>
        </button>

        <div className="border-t-[length:var(--hairline)] border-border px-3 py-2">
          <button
            type="button"
            disabled={!temPendentes}
            aria-describedby={idTitulo}
            title={`Distribuir tarefas de ${objetivo.titulo}`}
            onClick={(evento) => {
              evento.stopPropagation();
              aoDistribuir(objetivo.id);
            }}
            className="nodrag nopan inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-3 text-xs font-medium text-text transition-colors hover:bg-fill-subtle disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw size={14} strokeWidth={1.5} aria-hidden="true" />
            Distribuir
          </button>
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        isConnectableStart
        isConnectableEnd
        aria-label={`Conectar tarefas ao objetivo ${objetivo.titulo}`}
        className="!h-3 !w-3 !border !border-border !bg-surface transition-colors hover:!border-focus"
      />
    </div>
  );
}
