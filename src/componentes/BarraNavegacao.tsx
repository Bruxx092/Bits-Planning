import {
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  Map as IconeMapa,
  Redo2,
  SlidersHorizontal,
  Undo2,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';

const ITENS_NAVEGACAO = [
  { to: '/', label: 'Mapa', Icone: IconeMapa, end: true },
  { to: '/semana', label: 'Semana', Icone: CalendarDays, end: false },
  { to: '/hoje', label: 'Hoje', Icone: CalendarCheck2, end: false },
  { to: '/ajustes', label: 'Ajustes', Icone: SlidersHorizontal, end: false },
] as const;

export interface BarraNavegacaoProps {
  readonly comoUsarAberto?: boolean;
  readonly aoAlternarComoUsar?: () => void;
  readonly podeDesfazer?: boolean;
  readonly podeRefazer?: boolean;
  readonly aoDesfazer?: () => void;
  readonly aoRefazer?: () => void;
}

export function BarraNavegacao({
  comoUsarAberto = false,
  aoAlternarComoUsar,
  podeDesfazer = false,
  podeRefazer = false,
  aoDesfazer,
  aoRefazer,
}: BarraNavegacaoProps) {
  const mostrarHistorico = Boolean(aoDesfazer && aoRefazer);

  return (
    <header className="shrink-0 border-b-[length:var(--hairline)] border-border bg-surface px-3 py-1 sm:px-5 lg:py-2">
      <div className="flex flex-wrap items-center justify-between gap-0.5 lg:flex-nowrap lg:gap-3">
        <div className="flex items-center gap-2 sm:gap-2.5">
          <span
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-pill bg-fill-subtle text-text-2 sm:h-8 sm:w-8"
            aria-hidden="true"
          >
            <IconeMapa size={15} strokeWidth={1.5} />
          </span>
          <h1 className="text-sm font-semibold tracking-[-0.015em] text-text sm:text-base">
            Bits Planning
          </h1>
        </div>

        {(mostrarHistorico || aoAlternarComoUsar) && (
          <div className="flex items-center gap-1 sm:gap-1.5">
            {mostrarHistorico && (
              <div
                role="group"
                aria-label="Histórico de ações"
                className="inline-flex items-center gap-1"
              >
                <button
                  type="button"
                  onClick={aoDesfazer}
                  disabled={!podeDesfazer}
                  aria-label="Desfazer"
                  aria-keyshortcuts="Control+Z Meta+Z"
                  title="Desfazer (Ctrl+Z)"
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface text-xs font-medium text-text transition-colors hover:bg-fill-subtle disabled:cursor-not-allowed disabled:opacity-50 lg:px-3 lg:text-sm"
                >
                  <Undo2
                    size={16}
                    strokeWidth={1.5}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                  <span className="hidden lg:inline">Desfazer</span>
                </button>
                <button
                  type="button"
                  onClick={aoRefazer}
                  disabled={!podeRefazer}
                  aria-label="Refazer"
                  aria-keyshortcuts="Control+Y Control+Shift+Z Meta+Shift+Z"
                  title="Refazer (Ctrl+Y ou Ctrl+Shift+Z)"
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface text-xs font-medium text-text transition-colors hover:bg-fill-subtle disabled:cursor-not-allowed disabled:opacity-50 lg:px-3 lg:text-sm"
                >
                  <Redo2
                    size={16}
                    strokeWidth={1.5}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                  <span className="hidden lg:inline">Refazer</span>
                </button>
              </div>
            )}

            {aoAlternarComoUsar && (
              <button
                type="button"
                aria-expanded={comoUsarAberto}
                onClick={aoAlternarComoUsar}
                className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-pill border px-2.5 text-xs font-medium transition-colors sm:px-3.5 sm:text-sm ${
                  comoUsarAberto
                    ? 'border-focus bg-surface text-text shadow-[0_0_0_3px_var(--focus-halo)]'
                    : 'border-[length:var(--hairline)] border-border bg-surface text-text hover:bg-fill-subtle'
                }`}
              >
                <BookOpen
                  size={15}
                  strokeWidth={1.5}
                  className="shrink-0"
                  aria-hidden="true"
                />
                <span>Como usar</span>
              </button>
            )}
          </div>
        )}

        <nav
          aria-label="Navegação principal"
          className="grid w-full grid-cols-2 gap-1 min-[360px]:grid-cols-4 lg:ml-auto lg:flex lg:w-auto lg:items-center"
        >
          {ITENS_NAVEGACAO.map(({ to, label, Icone, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `inline-flex min-h-[44px] items-center justify-center gap-1 rounded-pill px-1.5 text-xs transition-colors sm:gap-1.5 sm:px-4 sm:text-sm ${
                  isActive
                    ? 'bg-fill-subtle font-medium text-text'
                    : 'text-text-2 hover:bg-fill-subtle/60 hover:text-text'
                }`
              }
            >
              <Icone size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
