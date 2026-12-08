import { Lock } from 'lucide-react';

export interface ItemBloqueadorExibicao {
  readonly id: string;
  readonly titulo: string;
}

export function formatarTextoBloqueadores(
  bloqueadores: readonly ItemBloqueadorExibicao[],
  genero: 'f' | 'm' = 'f',
  maxItens = 2,
): string {
  const prefixo = genero === 'm' ? 'Bloqueado por:' : 'Bloqueada por:';
  if (bloqueadores.length === 0) {
    return '';
  }

  const nomes = bloqueadores.slice(0, maxItens).map((item) => item.titulo);
  const extras = bloqueadores.length - nomes.length;
  const lista =
    extras > 0 ? `${nomes.join(', ')} e +${extras}` : nomes.join(', ');
  return `${prefixo} ${lista}`;
}

interface SeloBloqueioProps {
  readonly bloqueadores: readonly ItemBloqueadorExibicao[];
  readonly genero?: 'f' | 'm';
  readonly compacto?: boolean;
}

export function SeloBloqueio({
  bloqueadores,
  genero = 'f',
  compacto = true,
}: SeloBloqueioProps) {
  if (bloqueadores.length === 0) {
    return null;
  }

  const textoCompleto = formatarTextoBloqueadores(bloqueadores, genero, 4);
  const rotulo = compacto
    ? genero === 'm'
      ? 'Bloqueado'
      : 'Bloqueada'
    : formatarTextoBloqueadores(bloqueadores, genero, 2);

  return (
    <span
      title={textoCompleto}
      className="inline-flex max-w-full shrink-0 items-center gap-[5px] rounded-pill border border-border bg-fill-subtle px-[10px] py-[3px] text-xs font-medium text-text"
    >
      <Lock
        size={13}
        strokeWidth={1.5}
        className="shrink-0 text-text-2"
        aria-hidden="true"
      />
      <span className="truncate">{rotulo}</span>
    </span>
  );
}
