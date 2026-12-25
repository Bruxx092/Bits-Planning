import { createContext, useContext, useEffect, useRef } from 'react';

export type InterceptadorEscapePainel = () => boolean;

export type RegistrarInterceptadorEscape = (
  interceptador: InterceptadorEscapePainel,
) => () => void;

export const InterceptarEscapeContext =
  createContext<RegistrarInterceptadorEscape | null>(null);

export function useInterceptarEscapePainel(
  interceptador: InterceptadorEscapePainel | null,
): void {
  const registrar = useContext(InterceptarEscapeContext);
  const ativo = interceptador !== null;
  const refInterceptador = useRef<InterceptadorEscapePainel | null>(
    interceptador,
  );

  useEffect(() => {
    refInterceptador.current = interceptador;
  });

  useEffect(() => {
    if (!registrar || !ativo) {
      return undefined;
    }

    return registrar(() => refInterceptador.current?.() ?? false);
  }, [registrar, ativo]);
}
