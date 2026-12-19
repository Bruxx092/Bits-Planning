import type { CorCategoria } from '../dominio/tipos';

export interface EstiloCorCategoria {
  readonly varBg: string;
  readonly varIcon: string;
  readonly varText: string;
  readonly varBorder: string;
  readonly classeBg: string;
  readonly classeIcon: string;
  readonly classeText: string;
  readonly classeBorder: string;
  readonly classeFaixa: string;
  readonly classeBordaEsquerda: string;
}

export const ESTILOS_COR_CATEGORIA: Readonly<
  Record<CorCategoria, EstiloCorCategoria>
> = {
  indigo: {
    varBg: 'var(--cat-indigo-bg)',
    varIcon: 'var(--cat-indigo-icon)',
    varText: 'var(--cat-indigo-text)',
    varBorder: 'var(--cat-indigo-border)',
    classeBg: 'bg-cat-indigo-bg',
    classeIcon: 'text-cat-indigo-icon',
    classeText: 'text-cat-indigo-text',
    classeBorder: 'border-cat-indigo-border',
    classeFaixa: 'bg-cat-indigo-icon',
    classeBordaEsquerda: 'border-l-cat-indigo-icon',
  },
  violeta: {
    varBg: 'var(--cat-violeta-bg)',
    varIcon: 'var(--cat-violeta-icon)',
    varText: 'var(--cat-violeta-text)',
    varBorder: 'var(--cat-violeta-border)',
    classeBg: 'bg-cat-violeta-bg',
    classeIcon: 'text-cat-violeta-icon',
    classeText: 'text-cat-violeta-text',
    classeBorder: 'border-cat-violeta-border',
    classeFaixa: 'bg-cat-violeta-icon',
    classeBordaEsquerda: 'border-l-cat-violeta-icon',
  },
  rosa: {
    varBg: 'var(--cat-rosa-bg)',
    varIcon: 'var(--cat-rosa-icon)',
    varText: 'var(--cat-rosa-text)',
    varBorder: 'var(--cat-rosa-border)',
    classeBg: 'bg-cat-rosa-bg',
    classeIcon: 'text-cat-rosa-icon',
    classeText: 'text-cat-rosa-text',
    classeBorder: 'border-cat-rosa-border',
    classeFaixa: 'bg-cat-rosa-icon',
    classeBordaEsquerda: 'border-l-cat-rosa-icon',
  },
  coral: {
    varBg: 'var(--cat-coral-bg)',
    varIcon: 'var(--cat-coral-icon)',
    varText: 'var(--cat-coral-text)',
    varBorder: 'var(--cat-coral-border)',
    classeBg: 'bg-cat-coral-bg',
    classeIcon: 'text-cat-coral-icon',
    classeText: 'text-cat-coral-text',
    classeBorder: 'border-cat-coral-border',
    classeFaixa: 'bg-cat-coral-icon',
    classeBordaEsquerda: 'border-l-cat-coral-icon',
  },
  amarelo: {
    varBg: 'var(--cat-amarelo-bg)',
    varIcon: 'var(--cat-amarelo-icon)',
    varText: 'var(--cat-amarelo-text)',
    varBorder: 'var(--cat-amarelo-border)',
    classeBg: 'bg-cat-amarelo-bg',
    classeIcon: 'text-cat-amarelo-icon',
    classeText: 'text-cat-amarelo-text',
    classeBorder: 'border-cat-amarelo-border',
    classeFaixa: 'bg-cat-amarelo-icon',
    classeBordaEsquerda: 'border-l-cat-amarelo-icon',
  },
  esmeralda: {
    varBg: 'var(--cat-esmeralda-bg)',
    varIcon: 'var(--cat-esmeralda-icon)',
    varText: 'var(--cat-esmeralda-text)',
    varBorder: 'var(--cat-esmeralda-border)',
    classeBg: 'bg-cat-esmeralda-bg',
    classeIcon: 'text-cat-esmeralda-icon',
    classeText: 'text-cat-esmeralda-text',
    classeBorder: 'border-cat-esmeralda-border',
    classeFaixa: 'bg-cat-esmeralda-icon',
    classeBordaEsquerda: 'border-l-cat-esmeralda-icon',
  },
  ciano: {
    varBg: 'var(--cat-ciano-bg)',
    varIcon: 'var(--cat-ciano-icon)',
    varText: 'var(--cat-ciano-text)',
    varBorder: 'var(--cat-ciano-border)',
    classeBg: 'bg-cat-ciano-bg',
    classeIcon: 'text-cat-ciano-icon',
    classeText: 'text-cat-ciano-text',
    classeBorder: 'border-cat-ciano-border',
    classeFaixa: 'bg-cat-ciano-icon',
    classeBordaEsquerda: 'border-l-cat-ciano-icon',
  },
  ardosia: {
    varBg: 'var(--cat-ardosia-bg)',
    varIcon: 'var(--cat-ardosia-icon)',
    varText: 'var(--cat-ardosia-text)',
    varBorder: 'var(--cat-ardosia-border)',
    classeBg: 'bg-cat-ardosia-bg',
    classeIcon: 'text-cat-ardosia-icon',
    classeText: 'text-cat-ardosia-text',
    classeBorder: 'border-cat-ardosia-border',
    classeFaixa: 'bg-cat-ardosia-icon',
    classeBordaEsquerda: 'border-l-cat-ardosia-icon',
  },
};

export function obterEstiloCorCategoria(
  cor: CorCategoria | null | undefined,
): EstiloCorCategoria | null {
  return cor ? ESTILOS_COR_CATEGORIA[cor] : null;
}

export function corArestaHierarquia(
  cor: CorCategoria | null | undefined,
): string {
  const estilo = obterEstiloCorCategoria(cor);
  if (!estilo) {
    return 'var(--border)';
  }
  return `color-mix(in srgb, ${estilo.varIcon} 48%, var(--border))`;
}
