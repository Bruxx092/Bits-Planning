import { useEffect, useState } from 'react';

export function usePrefereMovimentoReduzido(): boolean {
  const [prefereReduzido, setPrefereReduzido] = useState<boolean>(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return undefined;
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const aoAlterar = (evento: MediaQueryListEvent) => {
      setPrefereReduzido(evento.matches);
    };

    mediaQuery.addEventListener?.('change', aoAlterar);
    return () => {
      mediaQuery.removeEventListener?.('change', aoAlterar);
    };
  }, []);

  return prefereReduzido;
}
