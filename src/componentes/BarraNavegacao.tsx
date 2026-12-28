import {
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  LayoutGrid,
  Map as IconeMapa,
  Redo2,
  SlidersHorizontal,
  Undo2,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import type { MapaPlanejamento } from '../dominio/tipos';
import { ROTA_MENU_INICIAL, rotaMapa } from './rotasMapa';
import { SeletorMapaAtivo } from './SeletorMapaAtivo';

export interface BarraNavegacaoProps {
  readonly comoUsarAberto?: boolean;
  readonly aoAlternarComoUsar?: () => void;
  readonly podeDesfazer?: boolean;
  readonly podeRefazer?: boolean;
  readonly aoDesfazer?: () => void;
  readonly aoRefazer?: () => void;
  readonly mapas?: readonly MapaPlanejamento[];
  readonly mapaAtivo?: MapaPlanejamento | null;
  readonly aoSelecionarMapa?: (mapaId: string) => void;
  readonly aoIrParaMenuInicial?: () => void;
}

export function BarraNavegacao({
  comoUsarAberto = false,
  aoAlternarComoUsar,
  podeDesfazer = false,
  podeRefazer = false,
  aoDesfazer,
  aoRefazer,
  mapas = [],
  mapaAtivo = null,
  aoSelecionarMapa,
  aoIrParaMenuInicial,
}: BarraNavegacaoProps) {
  const { pathname } = useLocation();
  const mostrarHistorico = Boolean(aoDesfazer && aoRefazer);
  const estaNoMenuInicial = pathname === ROTA_MENU_INICIAL;
  const estaNoMapa = pathname.startsWith('/mapa');
  const estaEmAjustes = pathname.startsWith('/ajustes');
  const mostrarSeletorMapa =
    mapaAtivo !== null &&
    aoSelecionarMapa !== undefined &&
    aoIrParaMenuInicial !== undefined &&
    estaNoMapa;

  const destinoMapa = mapaAtivo ? rotaMapa(mapaAtivo.id) : '/mapa';
  const itensNavegacao = [
    {
      to: ROTA_MENU_INICIAL,
      label: 'Mapas',
      Icone: LayoutGrid,
      ativo: estaNoMenuInicial,
    },
    {
      to: destinoMapa,
      label: 'Mapa',
      Icone: IconeMapa,
      ativo: pathname.startsWith('/mapa'),
    },
    {
      to: '/semana',
      label: 'Semana',
      Icone: CalendarDays,
      ativo: pathname.startsWith('/semana'),
    },
    {
      to: '/hoje',
      label: 'Hoje',
      Icone: CalendarCheck2,
      ativo: pathname.startsWith('/hoje'),
    },
    {
      to: '/ajustes',
      label: 'Ajustes',
      Icone: SlidersHorizontal,
      ativo: estaEmAjustes,
    },
  ] as const;

  return (
    <header className="shrink-0 border-b-[length:var(--hairline)] border-border bg-surface px-3 py-1 sm:px-5 xl:py-2">
      <div className="flex flex-wrap items-center justify-between gap-1 xl:flex-nowrap xl:gap-3">
        <div className="order-1 flex min-w-0 items-center gap-2 sm:gap-2.5">
          <Link
            to={ROTA_MENU_INICIAL}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-pill pr-1 text-text transition-opacity hover:opacity-85 sm:gap-2.5"
          >
            <span
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-pill bg-fill-subtle text-text-2 sm:h-8 sm:w-8"
              aria-hidden="true"
            >
              <IconeMapa size={15} strokeWidth={1.5} />
            </span>
            <h1 className="text-sm font-semibold tracking-[-0.015em] text-text sm:text-base">
              Bits Planning
            </h1>
          </Link>
        </div>

        {mostrarSeletorMapa && (
          <div className="order-3 flex w-full min-w-0 items-center gap-2 border-t-[length:var(--hairline)] border-border/70 pt-1 xl:order-2 xl:w-auto xl:border-t-0 xl:pt-0">
            <span
              aria-hidden="true"
              className="hidden text-border select-none xl:inline"
            >
              /
            </span>
            <SeletorMapaAtivo
              mapas={mapas}
              mapaAtivo={mapaAtivo}
              aoSelecionarMapa={aoSelecionarMapa}
              aoIrParaMenuInicial={aoIrParaMenuInicial}
              classeContainer="w-full xl:w-auto"
            />
          </div>
        )}

        {(mostrarHistorico || aoAlternarComoUsar) && (
          <div className="order-2 flex shrink-0 items-center gap-1 sm:gap-1.5 xl:order-3">
            {mostrarHistorico && (
              <div
                role="group"
                aria-label="Histórico de ações"
                className="inline-flex items-center gap-0.5"
              >
                <button
                  type="button"
                  onClick={aoDesfazer}
                  disabled={!podeDesfazer}
                  aria-label="Desfazer"
                  aria-keyshortcuts="Control+Z Meta+Z"
                  title="Desfazer (Ctrl+Z)"
                  className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-text-2 transition-colors hover:bg-fill-subtle hover:text-text disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-text-2"
                >
                  <Undo2
                    size={16}
                    strokeWidth={1.5}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  onClick={aoRefazer}
                  disabled={!podeRefazer}
                  aria-label="Refazer"
                  aria-keyshortcuts="Control+Y Control+Shift+Z Meta+Shift+Z"
                  title="Refazer (Ctrl+Y ou Ctrl+Shift+Z)"
                  className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-text-2 transition-colors hover:bg-fill-subtle hover:text-text disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-text-2"
                >
                  <Redo2
                    size={16}
                    strokeWidth={1.5}
                    className="shrink-0"
                    aria-hidden="true"
                  />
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
          className="order-4 grid w-full grid-cols-5 gap-1 xl:ml-auto xl:flex xl:w-auto xl:items-center"
        >
          {itensNavegacao.map(({ to, label, Icone, ativo }) => (
            <Link
              key={label}
              to={to}
              aria-current={ativo ? 'page' : undefined}
              className={`inline-flex min-h-[44px] shrink-0 flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-pill px-1 text-[11px] leading-none transition-colors sm:flex-row sm:gap-1.5 sm:px-3.5 sm:text-sm ${
                ativo
                  ? 'bg-fill-subtle font-medium text-text'
                  : 'text-text-2 hover:bg-fill-subtle/60 hover:text-text'
              }`}
            >
              <Icone size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
