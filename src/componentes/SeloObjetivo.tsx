import { Target } from 'lucide-react';
import type { CorCategoria } from '../dominio/tipos';
import { obterEstiloCorCategoria } from './estiloCorCategoria';

interface SeloObjetivoProps {
  readonly titulo: string;
  readonly corCategoria: CorCategoria | null;
  readonly complemento?: string | null;
  readonly compacto?: boolean;
}

export function SeloObjetivo({
  titulo,
  corCategoria,
  complemento = null,
  compacto = false,
}: SeloObjetivoProps) {
  const estilo = obterEstiloCorCategoria(corCategoria);

  if (estilo) {
    return (
      <span
        data-cor-categoria={corCategoria ?? undefined}
        className={`inline-flex min-w-0 max-w-full items-center gap-[5px] rounded-pill border font-medium ${
          compacto ? 'px-2 py-[2px] text-[11px]' : 'px-[10px] py-[2px] text-xs'
        } ${estilo.classeBorder} ${estilo.classeBg} ${estilo.classeText}`}
      >
        <Target
          size={compacto ? 11 : 12}
          strokeWidth={1.5}
          className={`shrink-0 ${estilo.classeIcon}`}
          aria-hidden="true"
        />
        <span className="truncate">
          {titulo}
          {complemento ? ` · ${complemento}` : ''}
        </span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex min-w-0 max-w-full items-center gap-[5px] rounded-pill border border-border bg-fill-subtle font-medium text-text-2 ${
        compacto ? 'px-2 py-[2px] text-[11px]' : 'px-[10px] py-[2px] text-xs'
      }`}
    >
      <Target
        size={compacto ? 11 : 12}
        strokeWidth={1.5}
        className="shrink-0 text-text-2"
        aria-hidden="true"
      />
      <span className="truncate">
        {titulo}
        {complemento ? ` · ${complemento}` : ''}
      </span>
    </span>
  );
}
