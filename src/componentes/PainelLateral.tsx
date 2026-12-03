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

const FecharPainelContext = createContext<(() => void) | null>(null);

export interface BotaoFecharPainelProps {
  readonly className?: string;
  readonly children: ReactNode;
}

export function BotaoFecharPainel({
  className,
  children,
}: BotaoFecharPainelProps) {
  const fechar = useContext(FecharPainelContext);
  return (
    <button type="button" onClick={fechar ?? undefined} className={className}>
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
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key !== 'Escape') {
        return;
      }
      evento.preventDefault();
      evento.stopPropagation();
      if (aoPressionarEscape?.()) {
        return;
      }
      fecharPainel();
    }

    window.addEventListener('keydown', aoTeclar, { capture: true });
    return () =>
      window.removeEventListener('keydown', aoTeclar, { capture: true });
  }, [fecharPainel, aoPressionarEscape]);

  return (
    <FecharPainelContext.Provider value={fecharPainel}>
      <aside
        aria-label={ariaLabel}
        className="absolute inset-y-0 right-0 z-20 flex w-full max-w-sm flex-col border-l-[length:var(--hairline)] border-border bg-surface shadow-sm"
      >
        <div className="flex items-center justify-between border-b-[length:var(--hairline)] border-border px-5 py-4">
          <div className="flex items-center gap-2">
            {icone}
            <h2 className="text-base font-semibold tracking-[-0.015em] text-text">
              {titulo}
            </h2>
          </div>
          <button
            ref={refBotaoFechar}
            type="button"
            onClick={fecharPainel}
            aria-label={rotuloFechar}
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
          >
            <X size={18} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        {children}
      </aside>
    </FecharPainelContext.Provider>
  );
}
