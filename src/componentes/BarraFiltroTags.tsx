import { useMemo } from 'react';
import { Check, Tag as IconeTag, X } from 'lucide-react';
import { ordenarTagsParaExibicao } from '../dominio/tags';
import type { Tag } from '../dominio/tipos';
import { obterEstiloCorCategoria } from './estiloCorCategoria';

interface BarraFiltroTagsProps {
  readonly tags: readonly Tag[];
  readonly tagIdsSelecionadas: readonly string[];
  readonly aoAlternarTag: (tagId: string) => void;
  readonly aoLimparFiltro: () => void;
  readonly variante: 'pagina' | 'flutuante';
  readonly resumoContagem?: string | null;
}

export function BarraFiltroTags({
  tags,
  tagIdsSelecionadas,
  aoAlternarTag,
  aoLimparFiltro,
  variante,
  resumoContagem = null,
}: BarraFiltroTagsProps) {
  const tagsOrdenadas = useMemo(() => ordenarTagsParaExibicao(tags), [tags]);
  const selecionadasSet = useMemo(
    () => new Set(tagIdsSelecionadas),
    [tagIdsSelecionadas],
  );

  if (tagsOrdenadas.length === 0) {
    return null;
  }

  const temFiltroAtivo = tagIdsSelecionadas.length > 0;
  const flutuante = variante === 'flutuante';

  return (
    <div
      role="region"
      aria-label="Filtrar por tags"
      data-filtro-tags-ativo={temFiltroAtivo ? 'true' : undefined}
      className={
        flutuante
          ? 'pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-pill border-[length:var(--hairline)] border-border bg-surface/90 px-2.5 py-1.5 shadow-sm backdrop-blur-md'
          : 'flex flex-wrap items-center gap-2 rounded-card border-[length:var(--hairline)] border-border bg-surface px-3.5 py-2.5'
      }
    >
      <span className="inline-flex shrink-0 items-center gap-1.5 pr-1 text-xs font-medium text-text-2">
        <IconeTag size={14} strokeWidth={1.5} aria-hidden="true" />
        <span>Tags</span>
      </span>

      <div
        className={
          flutuante
            ? 'flex flex-nowrap items-center gap-1.5'
            : 'flex flex-wrap items-center gap-1.5'
        }
      >
        {tagsOrdenadas.map((tag) => {
          const selecionada = selecionadasSet.has(tag.id);
          const estilo = obterEstiloCorCategoria(tag.cor);

          const classesCor = selecionada
            ? estilo
              ? `${estilo.classeBorder} ${estilo.classeBg} ${estilo.classeText}`
              : 'border-btn-primary-bg bg-btn-primary-bg text-btn-primary-text'
            : 'border-border bg-canvas text-text hover:bg-fill-subtle';

          return (
            <button
              key={tag.id}
              type="button"
              data-tag-filtro-id={tag.id}
              aria-pressed={selecionada}
              onClick={() => aoAlternarTag(tag.id)}
              className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-pill border px-3 text-xs font-medium transition-colors ${classesCor}`}
            >
              {selecionada ? (
                <Check
                  size={13}
                  strokeWidth={1.5}
                  className={`shrink-0 ${estilo ? estilo.classeIcon : ''}`}
                  aria-hidden="true"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 shrink-0 rounded-pill ${
                    estilo ? estilo.classeFaixa : 'bg-text-2'
                  }`}
                />
              )}
              <span className="max-w-[160px] truncate">{tag.nome}</span>
            </button>
          );
        })}
      </div>

      {temFiltroAtivo && (
        <div className="flex shrink-0 items-center gap-2 pl-1">
          {resumoContagem && (
            <span className="text-xs text-text-2 tabular-nums">
              {resumoContagem}
            </span>
          )}
          <button
            type="button"
            onClick={aoLimparFiltro}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-3 text-xs font-medium text-text transition-colors hover:bg-fill-subtle"
          >
            <X size={13} strokeWidth={1.5} aria-hidden="true" />
            <span>Limpar filtro</span>
          </button>
        </div>
      )}
    </div>
  );
}
