import { Tag as IconeTag } from 'lucide-react';
import type { Tag } from '../dominio/tipos';
import { obterEstiloCorCategoria } from './estiloCorCategoria';

interface PilhaTagProps {
  readonly tag: Tag;
  readonly compacto?: boolean;
}

export function PilhaTag({ tag, compacto = false }: PilhaTagProps) {
  const estilo = obterEstiloCorCategoria(tag.cor);

  if (estilo) {
    return (
      <span
        data-tag-id={tag.id}
        data-cor-categoria={tag.cor ?? undefined}
        className={`inline-flex min-w-0 max-w-full items-center gap-1 rounded-pill border font-medium ${
          compacto ? 'px-2 py-[2px] text-[11px]' : 'px-[10px] py-[2px] text-xs'
        } ${estilo.classeBorder} ${estilo.classeBg} ${estilo.classeText}`}
      >
        <IconeTag
          size={compacto ? 11 : 12}
          strokeWidth={1.5}
          className={`shrink-0 ${estilo.classeIcon}`}
          aria-hidden="true"
        />
        <span className="truncate">{tag.nome}</span>
      </span>
    );
  }

  return (
    <span
      data-tag-id={tag.id}
      className={`inline-flex min-w-0 max-w-full items-center gap-1 rounded-pill border border-border bg-fill-subtle font-medium text-text ${
        compacto ? 'px-2 py-[2px] text-[11px]' : 'px-[10px] py-[2px] text-xs'
      }`}
    >
      <IconeTag
        size={compacto ? 11 : 12}
        strokeWidth={1.5}
        className="shrink-0 text-text-2"
        aria-hidden="true"
      />
      <span className="truncate">{tag.nome}</span>
    </span>
  );
}

interface ListaTagsCompactaProps {
  readonly tags: readonly Tag[];
  readonly limite?: number;
  readonly compacto?: boolean;
  readonly className?: string;
}

export function ListaTagsCompacta({
  tags,
  limite = 2,
  compacto = true,
  className = '',
}: ListaTagsCompactaProps) {
  if (tags.length === 0) {
    return null;
  }

  const visiveis = tags.slice(0, limite);
  const ocultas = tags.slice(limite);
  const nomesOcultas = ocultas.map((tag) => tag.nome).join(', ');

  return (
    <div
      className={`flex flex-wrap items-center gap-1 ${className}`.trim()}
      aria-label="Tags"
    >
      {visiveis.map((tag) => (
        <PilhaTag key={tag.id} tag={tag} compacto={compacto} />
      ))}
      {ocultas.length > 0 && (
        <span
          title={nomesOcultas}
          aria-label={`Mais ${ocultas.length} ${ocultas.length === 1 ? 'tag' : 'tags'}: ${nomesOcultas}`}
          className={`inline-flex shrink-0 items-center rounded-pill border border-border bg-fill-subtle font-medium text-text-2 tabular-nums ${
            compacto ? 'px-2 py-[2px] text-[11px]' : 'px-2.5 py-[2px] text-xs'
          }`}
        >
          +{ocultas.length}
        </span>
      )}
    </div>
  );
}
