import type { MapaPlanejamento } from '../dominio/tipos';
import { obterEstiloCorCategoria } from './estiloCorCategoria';
import { IconeMapaVisual } from './IconeMapaVisual';

export type ResumoMapaOrigem = Pick<
  MapaPlanejamento,
  'id' | 'titulo' | 'cor' | 'icone'
>;

export interface SeloMapaProps {
  readonly mapa: ResumoMapaOrigem;
  readonly compacto?: boolean;
}

export function SeloMapa({ mapa, compacto = false }: SeloMapaProps) {
  const estilo = obterEstiloCorCategoria(mapa.cor);

  return (
    <span
      data-mapa-origem-id={mapa.id}
      className={`inline-flex min-w-0 max-w-full items-center gap-[5px] rounded-pill border-[length:var(--hairline)] border-border bg-canvas font-medium text-text-2 ${
        compacto ? 'px-2 py-[2px] text-[11px]' : 'px-[10px] py-[2px] text-xs'
      }`}
    >
      <IconeMapaVisual
        icone={mapa.icone}
        size={compacto ? 11 : 12}
        className={`shrink-0 ${estilo ? estilo.classeIcon : 'text-text-2'}`}
      />
      <span className="truncate">{mapa.titulo}</span>
    </span>
  );
}
