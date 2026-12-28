import { Check, LayoutGrid } from 'lucide-react';
import type { MapaPlanejamento } from '../dominio/tipos';
import { obterEstiloCorCategoria } from './estiloCorCategoria';
import { IconeMapaVisual } from './IconeMapaVisual';

export interface BarraFiltroMapasProps {
  readonly mapas: readonly MapaPlanejamento[];
  readonly mapaFiltroId: string | null;
  readonly aoSelecionarMapaFiltro: (mapaId: string | null) => void;
  readonly resumoContagem?: string | null;
}

export function BarraFiltroMapas({
  mapas,
  mapaFiltroId,
  aoSelecionarMapaFiltro,
  resumoContagem = null,
}: BarraFiltroMapasProps) {
  if (mapas.length <= 1) {
    return null;
  }

  const todosSelecionado = mapaFiltroId === null;

  return (
    <div
      role="region"
      aria-label="Filtrar por mapa"
      data-filtro-mapa-id={mapaFiltroId ?? 'todos'}
      className="flex flex-wrap items-center gap-2 rounded-card border-[length:var(--hairline)] border-border bg-surface px-3.5 py-2.5"
    >
      <span className="inline-flex shrink-0 items-center gap-1.5 pr-1 text-xs font-medium text-text-2">
        <LayoutGrid size={14} strokeWidth={1.5} aria-hidden="true" />
        <span>Mapas</span>
      </span>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          data-mapa-filtro-id="todos"
          aria-pressed={todosSelecionado}
          onClick={() => aoSelecionarMapaFiltro(null)}
          className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-pill border px-3 text-xs font-medium transition-colors ${
            todosSelecionado
              ? 'border-btn-primary-bg bg-btn-primary-bg text-btn-primary-text'
              : 'border-border bg-canvas text-text hover:bg-fill-subtle'
          }`}
        >
          {todosSelecionado && (
            <Check size={13} strokeWidth={1.5} aria-hidden="true" />
          )}
          <span>Todos os mapas</span>
        </button>

        {mapas.map((mapa) => {
          const selecionado = mapaFiltroId === mapa.id;
          const estilo = obterEstiloCorCategoria(mapa.cor);

          const classesCor = selecionado
            ? estilo
              ? `${estilo.classeBorder} ${estilo.classeBg} ${estilo.classeText}`
              : 'border-btn-primary-bg bg-btn-primary-bg text-btn-primary-text'
            : 'border-border bg-canvas text-text hover:bg-fill-subtle';

          return (
            <button
              key={mapa.id}
              type="button"
              data-mapa-filtro-id={mapa.id}
              aria-pressed={selecionado}
              onClick={() => aoSelecionarMapaFiltro(mapa.id)}
              className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-pill border px-3 text-xs font-medium transition-colors ${classesCor}`}
            >
              {selecionado && (
                <Check
                  size={13}
                  strokeWidth={1.5}
                  className={
                    estilo ? `shrink-0 ${estilo.classeIcon}` : 'shrink-0'
                  }
                  aria-hidden="true"
                />
              )}
              <IconeMapaVisual
                icone={mapa.icone}
                size={13}
                className={
                  selecionado
                    ? estilo
                      ? `shrink-0 ${estilo.classeIcon}`
                      : 'shrink-0'
                    : estilo
                      ? `shrink-0 ${estilo.classeIcon}`
                      : 'shrink-0 text-text-2'
                }
              />
              <span className="max-w-[160px] truncate">{mapa.titulo}</span>
            </button>
          );
        })}
      </div>

      {resumoContagem && (
        <span className="pl-1 text-xs text-text-2 tabular-nums">
          {resumoContagem}
        </span>
      )}
    </div>
  );
}
