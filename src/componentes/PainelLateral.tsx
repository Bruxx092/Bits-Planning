import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { X } from 'lucide-react';
import {
  InterceptarEscapeContext,
  type InterceptadorEscapePainel,
} from './contextoPainelLateral';

const FecharPainelContext = createContext<(() => void) | null>(null);
const pilhaPaineisAbertos: symbol[] = [];

export interface BotaoFecharPainelProps {
  readonly className?: string;
  readonly onClick?: () => void;
  readonly children: ReactNode;
}

export function BotaoFecharPainel({
  className,
  onClick,
  children,
}: BotaoFecharPainelProps) {
  const fechar = useContext(FecharPainelContext);
  return (
    <button
      type="button"
      onClick={() => {
        onClick?.();
        fechar?.();
      }}
      className={className}
    >
      {children}
    </button>
  );
}

export interface PainelLateralProps {
  readonly ariaLabel: string;
  readonly titulo: string;
  readonly rotuloFechar: string;
  readonly icone?: ReactNode;
  readonly refFocoInicial?: RefObject<HTMLElement | null>;
  readonly focarAoAbrir?: boolean;
  readonly aoPressionarEscape?: () => boolean;
  readonly aoFechar: () => void;
  readonly children: ReactNode;
}

export function PainelLateral({
  ariaLabel,
  titulo,
  rotuloFechar,
  icone,
  refFocoInicial,
  focarAoAbrir = true,
  aoPressionarEscape,
  aoFechar,
  children,
}: PainelLateralProps) {
  const refBotaoFechar = useRef<HTMLButtonElement>(null);
  const refElementoAnterior = useRef<HTMLElement | null>(null);
  const refInterceptadoresEscape = useRef<InterceptadorEscapePainel[]>([]);
  const refFecharPainel = useRef<() => void>(() => {});
  const refAoPressionarEscape = useRef<(() => boolean) | undefined>(
    aoPressionarEscape,
  );

  const registrarInterceptadorEscape = useCallback(
    (interceptador: InterceptadorEscapePainel) => {
      refInterceptadoresEscape.current.push(interceptador);
      return () => {
        const indice = refInterceptadoresEscape.current.lastIndexOf(
          interceptador,
        );
        if (indice >= 0) {
          refInterceptadoresEscape.current.splice(indice, 1);
        }
      };
    },
    [],
  );

  useEffect(() => {
    if (!focarAoAbrir) {
      return;
    }

    refElementoAnterior.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    (refFocoInicial?.current ?? refBotaoFechar.current)?.focus();
  }, [focarAoAbrir, refFocoInicial]);

  const fecharPainel = useCallback(() => {
    const anterior = refElementoAnterior.current;
    aoFechar();
    if (anterior?.isConnected) {
      anterior.focus();
    }
  }, [aoFechar]);

  useEffect(() => {
    refFecharPainel.current = fecharPainel;
    refAoPressionarEscape.current = aoPressionarEscape;
  });

  useEffect(() => {
    const idPainel = Symbol('PainelLateral');
    pilhaPaineisAbertos.push(idPainel);

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key !== 'Escape') {
        return;
      }
      if (pilhaPaineisAbertos[pilhaPaineisAbertos.length - 1] !== idPainel) {
        return;
      }
      evento.preventDefault();
      evento.stopPropagation();
      if (refAoPressionarEscape.current?.()) {
        return;
      }
      for (
        let i = refInterceptadoresEscape.current.length - 1;
        i >= 0;
        i -= 1
      ) {
        if (refInterceptadoresEscape.current[i]?.()) {
          return;
        }
      }
      refFecharPainel.current();
    }

    document.addEventListener('keydown', aoTeclar, { capture: true });
    return () => {
      document.removeEventListener('keydown', aoTeclar, { capture: true });
      const indice = pilhaPaineisAbertos.lastIndexOf(idPainel);
      if (indice >= 0) {
        pilhaPaineisAbertos.splice(indice, 1);
      }
    };
  }, []);

  return (
    <FecharPainelContext.Provider value={fecharPainel}>
      <InterceptarEscapeContext.Provider value={registrarInterceptadorEscape}>
        <aside
          aria-label={ariaLabel}
          className="absolute inset-y-0 right-0 z-20 flex w-full flex-col overflow-clip border-l-[length:var(--hairline)] border-border bg-surface shadow-sm sm:max-w-[400px]"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b-[length:var(--hairline)] border-border bg-surface px-4 py-3.5 sm:px-5 sm:py-4">
            <div className="flex min-w-0 items-center gap-2">
              {icone && (
                <span className="inline-flex shrink-0 items-center">
                  {icone}
                </span>
              )}
              <h2 className="truncate text-base font-semibold tracking-[-0.015em] text-text">
                {titulo}
              </h2>
            </div>
            <button
              ref={refBotaoFechar}
              type="button"
              onClick={fecharPainel}
              aria-label={rotuloFechar}
              className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
            >
              <X size={18} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          <div className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
            {children}
          </div>
        </aside>
      </InterceptarEscapeContext.Provider>
    </FecharPainelContext.Provider>
  );
}
