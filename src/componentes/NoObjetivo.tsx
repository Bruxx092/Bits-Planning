import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Calendar, CheckCircle2, PauseCircle, Target } from 'lucide-react';
import { formatarDataExibicao } from '../dominio/datas';
import type { NoObjetivoFlow } from './adaptadorMapa';

export function NoObjetivo({ data, selected }: NodeProps<NoObjetivoFlow>) {
  const { objetivo, progresso, selecionado, aoSelecionar } = data;
  const concluido = objetivo.status === 'concluido';
  const pausado = objetivo.status === 'pausado';
  const ativo = selecionado || selected;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => aoSelecionar(objetivo.id)}
        data-status={objetivo.status}
        className={`block w-[260px] cursor-pointer rounded-card border bg-surface p-4 text-left transition-shadow ${
          ativo
            ? 'border-focus shadow-[0_0_0_3px_var(--focus-halo)]'
            : pausado
              ? 'border-dashed border-border hover:border-text-3'
              : 'border-border hover:border-text-3'
        }`}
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
              <span className="block truncate text-sm font-semibold tracking-[-0.015em] text-text">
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
          </div>
        </div>
      </button>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !border !border-border !bg-surface"
      />
    </div>
  );
}
