import { useCallback, useSyncExternalStore } from 'react';

export const CONSULTA_MOBILE_MD = '(max-width: 767px)';
export const CONSULTA_MOBILE_SM = '(max-width: 639px)';
export const CONSULTA_PONTEIRO_TOQUE = '(pointer: coarse)';

function consultarMediaQuery(
  consulta: string,
  padraoSemSuporte = false,
): boolean {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return padraoSemSuporte;
  }
  return window.matchMedia(consulta).matches;
}

export function useMediaQuery(
  consulta: string,
  padraoSemSuporte = false,
): boolean {
  const subscribe = useCallback(
    (aoMudar: () => void) => {
      if (
        typeof window === 'undefined' ||
        typeof window.matchMedia !== 'function'
      ) {
        return () => {};
      }
      const mediaQuery = window.matchMedia(consulta);
      mediaQuery.addEventListener?.('change', aoMudar);
      return () => {
        mediaQuery.removeEventListener?.('change', aoMudar);
      };
    },
    [consulta],
  );

  const getSnapshot = useCallback(
    () => consultarMediaQuery(consulta, padraoSemSuporte),
    [consulta, padraoSemSuporte],
  );

  return useSyncExternalStore(subscribe, getSnapshot, () => padraoSemSuporte);
}
