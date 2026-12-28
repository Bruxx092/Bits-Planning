import { Fragment } from 'react';
import { ArrowLeft, ChevronRight, LayoutGrid } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { MapaPlanejamento } from '../dominio/tipos';
import { ROTA_MENU_INICIAL, rotaMapa } from './rotasMapa';

export interface TrilhaNavegacaoMapaProps {
  readonly trilha: readonly MapaPlanejamento[];
}

export function TrilhaNavegacaoMapa({ trilha }: TrilhaNavegacaoMapaProps) {
  if (trilha.length < 2) {
    return null;
  }

  const mapaAnterior = trilha[trilha.length - 2];
  const ancestraisDoAnterior = trilha.slice(0, -2).map((item) => item.id);
  const rotaAnterior = rotaMapa(
    mapaAnterior.id,
    null,
    ancestraisDoAnterior,
  );

  return (
    <nav
      aria-label="Trilha de navegação entre mapas"
      className="flex shrink-0 items-center gap-2 border-b-[length:var(--hairline)] border-border bg-surface/95 px-2.5 py-1 sm:px-5"
    >
      <Link
        to={rotaAnterior}
        aria-label={`Voltar para ${mapaAnterior.titulo}`}
        className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-3 text-xs font-medium text-text transition-colors hover:bg-fill-subtle sm:text-sm"
      >
        <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
        <span className="max-w-[140px] truncate sm:max-w-[200px]">
          Voltar para {mapaAnterior.titulo}
        </span>
      </Link>

      <ol className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1 py-1 text-xs text-text-2 sm:text-sm">
        <li className="flex shrink-0 items-center">
          <Link
            to={ROTA_MENU_INICIAL}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-pill px-2 text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
          >
            <LayoutGrid size={13} strokeWidth={1.5} aria-hidden="true" />
            <span>Mapas</span>
          </Link>
        </li>

        {trilha.map((mapa, indice) => {
          const ehAtual = indice === trilha.length - 1;
          const ancestraisItem = trilha.slice(0, indice).map((item) => item.id);

          return (
            <Fragment key={mapa.id}>
              <li aria-hidden="true" className="shrink-0 text-text-3">
                <ChevronRight size={14} strokeWidth={1.5} />
              </li>
              <li className="flex min-w-0 shrink-0 items-center">
                {ehAtual ? (
                  <span
                    aria-current="page"
                    className="max-w-[180px] truncate px-2 font-semibold text-text sm:max-w-[240px]"
                  >
                    {mapa.titulo}
                  </span>
                ) : (
                  <Link
                    to={rotaMapa(mapa.id, null, ancestraisItem)}
                    className="inline-flex min-h-[44px] max-w-[160px] items-center truncate rounded-pill px-2 text-text-2 transition-colors hover:bg-fill-subtle hover:text-text sm:max-w-[200px]"
                  >
                    <span className="truncate">{mapa.titulo}</span>
                  </Link>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
