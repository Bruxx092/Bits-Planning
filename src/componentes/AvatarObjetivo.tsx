import { useState } from 'react';
import { Ban, CheckSquare, Layers, Target } from 'lucide-react';
import { ehIconeDataUrlValido, ICONE_NENHUM } from '../dominio/links';
import type { CorCategoria } from '../dominio/tipos';
import { obterEstiloCorCategoria } from './estiloCorCategoria';

export type VarianteAvatarPadrao = 'objetivo' | 'meta' | 'tarefa';

interface AvatarObjetivoProps {
  readonly iconeDataUrl: string | null;
  readonly corCategoria?: CorCategoria | null;
  readonly ehMeta?: boolean;
  readonly variantePadrao?: VarianteAvatarPadrao;
  readonly tamanho?: 'xs' | 'sm' | 'md';
  readonly mostrarPlaceholderSemIcone?: boolean;
}

export function AvatarObjetivo({
  iconeDataUrl,
  corCategoria = null,
  ehMeta = false,
  variantePadrao,
  tamanho = 'sm',
  mostrarPlaceholderSemIcone = false,
}: AvatarObjetivoProps) {
  const [urlComErro, setUrlComErro] = useState<string | null>(null);

  const classeTamanho =
    tamanho === 'md'
      ? 'h-12 w-12'
      : tamanho === 'xs'
        ? 'h-7 w-7'
        : 'h-9 w-9';
  const tamanhoIcone = tamanho === 'md' ? 20 : tamanho === 'xs' ? 14 : 16;

  if (iconeDataUrl === ICONE_NENHUM) {
    if (!mostrarPlaceholderSemIcone) {
      return null;
    }

    return (
      <span
        data-avatar-padrao="nenhum"
        className={`inline-flex ${classeTamanho} shrink-0 items-center justify-center rounded-pill border border-dashed border-border bg-canvas text-text-3`}
        aria-hidden="true"
      >
        <Ban size={tamanhoIcone} strokeWidth={1.5} />
      </span>
    );
  }

  const urlValida =
    iconeDataUrl !== null &&
    urlComErro !== iconeDataUrl &&
    ehIconeDataUrlValido(iconeDataUrl)
      ? iconeDataUrl
      : null;

  if (urlValida !== null) {
    return (
      <span
        className={`inline-flex ${classeTamanho} shrink-0 items-center justify-center overflow-hidden rounded-pill border-[length:var(--hairline)] border-border bg-fill-subtle`}
        aria-hidden="true"
      >
        <img
          src={urlValida}
          alt=""
          onError={() => setUrlComErro(urlValida)}
          className="h-full w-full object-cover"
        />
      </span>
    );
  }

  const variante = variantePadrao ?? (ehMeta ? 'meta' : 'objetivo');
  const estiloCor = obterEstiloCorCategoria(corCategoria);

  return (
    <span
      data-avatar-padrao={variante}
      data-cor-categoria={corCategoria ?? undefined}
      className={`inline-flex ${classeTamanho} shrink-0 items-center justify-center rounded-pill ${
        estiloCor
          ? `border ${estiloCor.classeBorder} ${estiloCor.classeBg} ${estiloCor.classeIcon}`
          : 'bg-fill-subtle text-text-2'
      }`}
      aria-hidden="true"
    >
      {variante === 'meta' ? (
        <Layers size={tamanhoIcone} strokeWidth={1.5} />
      ) : variante === 'tarefa' ? (
        <CheckSquare size={tamanhoIcone} strokeWidth={1.5} />
      ) : (
        <Target size={tamanhoIcone} strokeWidth={1.5} />
      )}
    </span>
  );
}
