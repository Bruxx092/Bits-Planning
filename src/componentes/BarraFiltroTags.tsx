import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, Tag as IconeTag, X } from 'lucide-react';
import { ordenarTagsParaExibicao } from '../dominio/tags';
import type { Tag } from '../dominio/tipos';
import { obterEstiloCorCategoria } from './estiloCorCategoria';

interface ListaBotoesTagsFiltroProps {
  readonly tagsOrdenadas: readonly Tag[];
  readonly selecionadasSet: ReadonlySet<string>;
  readonly aoAlternarTag: (tagId: string) => void;
}

function ListaBotoesTagsFiltro({
  tagsOrdenadas,
  selecionadasSet,
  aoAlternarTag,
}: ListaBotoesTagsFiltroProps) {
  return (
    <>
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
    </>
  );
}

interface BarraFiltroTagsProps {
  readonly tags: readonly Tag[];
  readonly tagIdsSelecionadas: readonly string[];
  readonly aoAlternarTag: (tagId: string) => void;
  readonly aoLimparFiltro: () => void;
  readonly resumoContagem?: string | null;
}

export function BarraFiltroTags({
  tags,
  tagIdsSelecionadas,
  aoAlternarTag,
  aoLimparFiltro,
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

  return (
    <div
      role="region"
      aria-label="Filtrar por tags"
      data-filtro-tags-ativo={temFiltroAtivo ? 'true' : undefined}
      className="flex flex-wrap items-center gap-2 rounded-card border-[length:var(--hairline)] border-border bg-surface px-3.5 py-2.5"
    >
      <span className="inline-flex shrink-0 items-center gap-1.5 pr-1 text-xs font-medium text-text-2">
        <IconeTag size={14} strokeWidth={1.5} aria-hidden="true" />
        <span>Tags</span>
      </span>

      <div className="flex flex-wrap items-center gap-1.5">
        <ListaBotoesTagsFiltro
          tagsOrdenadas={tagsOrdenadas}
          selecionadasSet={selecionadasSet}
          aoAlternarTag={aoAlternarTag}
        />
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

interface FiltroTagsPopoverProps {
  readonly tags: readonly Tag[];
  readonly tagIdsSelecionadas: readonly string[];
  readonly aoAlternarTag: (tagId: string) => void;
  readonly aoLimparFiltro: () => void;
  readonly resumoContagem?: string | null;
  readonly alinhamento?: 'direita' | 'esquerda';
  readonly flutuante?: boolean;
  readonly desabilitado?: boolean;
  readonly aoAbrir?: () => void;
}

export function FiltroTagsPopover({
  tags,
  tagIdsSelecionadas,
  aoAlternarTag,
  aoLimparFiltro,
  resumoContagem = null,
  alinhamento = 'direita',
  flutuante = false,
  desabilitado = false,
  aoAbrir,
}: FiltroTagsPopoverProps) {
  const [aberto, setAberto] = useState(false);
  const idPopover = useId();
  const refContainer = useRef<HTMLDivElement>(null);
  const refGatilho = useRef<HTMLButtonElement>(null);

  const tagsOrdenadas = useMemo(() => ordenarTagsParaExibicao(tags), [tags]);
  const selecionadasSet = useMemo(
    () => new Set(tagIdsSelecionadas),
    [tagIdsSelecionadas],
  );
  const tagsSelecionadas = useMemo(
    () => tagsOrdenadas.filter((tag) => selecionadasSet.has(tag.id)),
    [tagsOrdenadas, selecionadasSet],
  );

  const visivel = aberto && tagsOrdenadas.length > 0 && !desabilitado;

  useEffect(() => {
    if (!visivel) {
      return undefined;
    }

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        evento.preventDefault();
        evento.stopPropagation();
        evento.stopImmediatePropagation();
        setAberto(false);
        refGatilho.current?.focus();
      }
    }

    function aoInteragirFora(evento: Event) {
      if (
        evento.target instanceof Node &&
        refContainer.current?.contains(evento.target)
      ) {
        return;
      }
      setAberto(false);
    }

    window.addEventListener('keydown', aoTeclar, { capture: true });
    document.addEventListener('pointerdown', aoInteragirFora);
    document.addEventListener('focusin', aoInteragirFora);
    return () => {
      window.removeEventListener('keydown', aoTeclar, { capture: true });
      document.removeEventListener('pointerdown', aoInteragirFora);
      document.removeEventListener('focusin', aoInteragirFora);
    };
  }, [visivel]);

  if (tagsOrdenadas.length === 0) {
    return null;
  }

  const temFiltroAtivo = tagsSelecionadas.length > 0;
  const pontosPreview = tagsSelecionadas.slice(0, 3);

  function alternarAbertura() {
    if (visivel) {
      setAberto(false);
      return;
    }
    aoAbrir?.();
    setAberto(true);
  }

  return (
    <div ref={refContainer} className="relative inline-flex">
      <button
        ref={refGatilho}
        type="button"
        disabled={desabilitado}
        aria-expanded={visivel}
        aria-controls={visivel ? idPopover : undefined}
        aria-haspopup="true"
        data-filtro-tags-ativo={temFiltroAtivo ? 'true' : undefined}
        onClick={alternarAbertura}
        className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-pill border transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          flutuante
            ? 'px-3 text-xs font-medium shadow-sm backdrop-blur-md'
            : 'px-3.5 text-sm font-medium sm:px-4'
        } ${
          visivel || temFiltroAtivo
            ? 'border-focus bg-surface text-text shadow-[0_0_0_3px_var(--focus-halo)]'
            : flutuante
              ? 'border-[length:var(--hairline)] border-border bg-surface/95 text-text hover:bg-fill-subtle'
              : 'border-[length:var(--hairline)] border-border bg-surface text-text hover:bg-fill-subtle'
        }`}
      >
        <IconeTag size={15} strokeWidth={1.5} aria-hidden="true" />
        <span>Tags</span>
        {temFiltroAtivo && (
          <span className="inline-flex items-center gap-1 rounded-pill bg-fill-subtle px-1.5 py-0.5 text-xs font-semibold text-text tabular-nums">
            <span className="inline-flex items-center gap-0.5" aria-hidden="true">
              {pontosPreview.map((tag) => {
                const estilo = obterEstiloCorCategoria(tag.cor);
                return (
                  <span
                    key={tag.id}
                    className={`h-1.5 w-1.5 rounded-pill ${
                      estilo ? estilo.classeFaixa : 'bg-text-2'
                    }`}
                  />
                );
              })}
            </span>
            <span>{tagsSelecionadas.length}</span>
          </span>
        )}
      </button>

      {visivel && (
        <div
          id={idPopover}
          role="region"
          aria-label="Filtrar por tags"
          className={`absolute top-[calc(100%+8px)] z-30 flex w-[min(calc(100vw-24px),304px)] flex-col gap-2.5 rounded-card border-[length:var(--hairline)] border-border bg-surface/95 p-3 shadow-md backdrop-blur-md ${
            alinhamento === 'esquerda' ? 'left-0' : 'right-0'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-[-0.015em] text-text">
              Filtrar por tags
            </span>
            {resumoContagem && (
              <span className="text-xs text-text-2 tabular-nums">
                {resumoContagem}
              </span>
            )}
          </div>

          <div className="flex max-h-[220px] flex-wrap items-center gap-1.5 overflow-y-auto py-0.5">
            <ListaBotoesTagsFiltro
              tagsOrdenadas={tagsOrdenadas}
              selecionadasSet={selecionadasSet}
              aoAlternarTag={aoAlternarTag}
            />
          </div>

          <div className="flex items-center justify-between gap-2 border-t-[length:var(--hairline)] border-border pt-2">
            <span className="text-[11px] text-text-2">
              {temFiltroAtivo
                ? 'Mostra itens com qualquer tag marcada'
                : 'Toque para destacar no Mapa'}
            </span>
            {temFiltroAtivo && (
              <button
                type="button"
                onClick={aoLimparFiltro}
                className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-3 text-xs font-medium text-text transition-colors hover:bg-fill-subtle"
              >
                <X size={13} strokeWidth={1.5} aria-hidden="true" />
                <span>Limpar filtro</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
