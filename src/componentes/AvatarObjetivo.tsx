import { useState } from 'react';
import { Layers, Target } from 'lucide-react';
import { ehIconeDataUrlValido } from '../dominio/links';

interface AvatarObjetivoProps {
  readonly iconeDataUrl: string | null;
  readonly ehMeta?: boolean;
  readonly tamanho?: 'sm' | 'md';
}

export function AvatarObjetivo({
  iconeDataUrl,
  ehMeta = false,
  tamanho = 'sm',
}: AvatarObjetivoProps) {
  const [urlComErro, setUrlComErro] = useState<string | null>(null);

  const urlValida =
    iconeDataUrl !== null &&
    urlComErro !== iconeDataUrl &&
    ehIconeDataUrlValido(iconeDataUrl)
      ? iconeDataUrl
      : null;

  const classeTamanho = tamanho === 'md' ? 'h-12 w-12' : 'h-9 w-9';
  const tamanhoIcone = tamanho === 'md' ? 20 : 16;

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

  return (
    <span
      className={`inline-flex ${classeTamanho} shrink-0 items-center justify-center rounded-pill bg-fill-subtle text-text-2`}
      aria-hidden="true"
    >
      {ehMeta ? (
        <Layers size={tamanhoIcone} strokeWidth={1.5} />
      ) : (
        <Target size={tamanhoIcone} strokeWidth={1.5} />
      )}
    </span>
  );
}
