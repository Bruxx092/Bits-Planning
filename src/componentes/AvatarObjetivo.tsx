import { useState } from 'react';
import { CheckSquare, Layers, Target } from 'lucide-react';
import { ehIconeDataUrlValido } from '../dominio/links';

export type VarianteAvatarPadrao = 'objetivo' | 'meta' | 'tarefa';

interface AvatarObjetivoProps {
  readonly iconeDataUrl: string | null;
  readonly ehMeta?: boolean;
  readonly variantePadrao?: VarianteAvatarPadrao;
  readonly tamanho?: 'xs' | 'sm' | 'md';
  readonly somentePersonalizado?: boolean;
}

export function AvatarObjetivo({
  iconeDataUrl,
  ehMeta = false,
  variantePadrao,
  tamanho = 'sm',
  somentePersonalizado = false,
}: AvatarObjetivoProps) {
  const [urlComErro, setUrlComErro] = useState<string | null>(null);

  const urlValida =
    iconeDataUrl !== null &&
    urlComErro !== iconeDataUrl &&
    ehIconeDataUrlValido(iconeDataUrl)
      ? iconeDataUrl
      : null;

  const classeTamanho =
    tamanho === 'md'
      ? 'h-12 w-12'
      : tamanho === 'xs'
        ? 'h-7 w-7'
        : 'h-9 w-9';
  const tamanhoIcone = tamanho === 'md' ? 20 : tamanho === 'xs' ? 14 : 16;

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

  if (somentePersonalizado) {
    return null;
  }

  const variante = variantePadrao ?? (ehMeta ? 'meta' : 'objetivo');

  return (
    <span
      className={`inline-flex ${classeTamanho} shrink-0 items-center justify-center rounded-pill bg-fill-subtle text-text-2`}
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
