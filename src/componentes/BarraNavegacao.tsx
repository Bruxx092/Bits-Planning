import { CalendarCheck2, Map as IconeMapa, SlidersHorizontal } from 'lucide-react';
import { NavLink } from 'react-router-dom';

const ITENS_NAVEGACAO = [
  { to: '/', label: 'Mapa', Icone: IconeMapa, end: true },
  { to: '/hoje', label: 'Hoje', Icone: CalendarCheck2, end: false },
  { to: '/ajustes', label: 'Ajustes', Icone: SlidersHorizontal, end: false },
] as const;

export function BarraNavegacao() {
  return (
    <header className="shrink-0 border-b-[length:var(--hairline)] border-border bg-surface px-4 py-2.5 sm:px-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill bg-fill-subtle text-text-2"
            aria-hidden="true"
          >
            <IconeMapa size={16} strokeWidth={1.5} />
          </span>
          <h1 className="text-base font-semibold tracking-[-0.015em] text-text">
            Bits Planning
          </h1>
        </div>

        <nav
          aria-label="Navegação principal"
          className="grid grid-cols-3 gap-1 sm:flex sm:items-center"
        >
          {ITENS_NAVEGACAO.map(({ to, label, Icone, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-pill px-3 text-sm transition-colors sm:px-4 ${
                  isActive
                    ? 'bg-fill-subtle font-medium text-text'
                    : 'text-text-2 hover:bg-fill-subtle/60 hover:text-text'
                }`
              }
            >
              <Icone size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
