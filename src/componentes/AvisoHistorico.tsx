import { useEffect } from 'react';
import { Redo2, Undo2, X } from 'lucide-react';
import { resolverModoAnimacao } from '../dominio/conquistas';
import type { PreferenciaAnimacoes } from '../dominio/tipos';
import type { FeedbackHistorico } from '../estado/contexto';
import { usePrefereMovimentoReduzido } from './usePrefereMovimentoReduzido';

const TEMPO_AVISO_HISTORICO_MS = 3500;

export interface AvisoHistoricoProps {
  readonly aviso: FeedbackHistorico | null;
  readonly preferenciaAnimacoes: PreferenciaAnimacoes;
  readonly aoDispensar: () => void;
}

export function AvisoHistorico({
  aviso,
  preferenciaAnimacoes,
  aoDispensar,
}: AvisoHistoricoProps) {
  const prefereMovimentoReduzido = usePrefereMovimentoReduzido();
  const modoAnimacao = resolverModoAnimacao(
    preferenciaAnimacoes,
    prefereMovimentoReduzido,
  );

  useEffect(() => {
    if (!aviso) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      aoDispensar();
    }, TEMPO_AVISO_HISTORICO_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [aviso, aoDispensar]);

  if (!aviso) {
    return null;
  }

  const animacaoAtiva = modoAnimacao === 'normal';
  const Icone = aviso.tipo === 'refazer' ? Redo2 : Undo2;

  return (
    <div className="pointer-events-none absolute right-3 bottom-[calc(76px+var(--safe-bottom))] left-3 z-30 flex flex-col items-start md:right-auto md:bottom-4 md:left-4 md:max-w-sm">
      <div
        key={aviso.id}
        data-animacao={modoAnimacao}
        className={`pointer-events-auto flex max-w-full items-center gap-2 rounded-card border-[length:var(--hairline)] border-border bg-surface py-1 pr-1.5 pl-3.5 text-text shadow-md ${
          animacaoAtiva ? 'animacao-entrada-aviso' : ''
        }`}
      >
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="flex min-w-0 items-center gap-2"
        >
          <Icone
            size={15}
            strokeWidth={1.5}
            className="shrink-0 text-text-2"
            aria-hidden="true"
          />
          <span className="min-w-0 break-words text-xs font-medium text-text">
            {aviso.mensagem}
          </span>
        </div>
        <button
          type="button"
          onClick={aoDispensar}
          aria-label="Dispensar aviso de histórico"
          className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
        >
          <X size={14} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
