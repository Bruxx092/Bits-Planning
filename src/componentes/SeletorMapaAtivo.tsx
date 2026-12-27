import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, LayoutGrid } from 'lucide-react';
import { calcularResumoMapa } from '../dominio/mapas';
import type { MapaPlanejamento } from '../dominio/tipos';
import { obterEstiloCorCategoria } from './estiloCorCategoria';
import { IconeMapaVisual } from './IconeMapaVisual';

export interface SeletorMapaAtivoProps {
  readonly mapas: readonly MapaPlanejamento[];
  readonly mapaAtivo: MapaPlanejamento;
  readonly aoSelecionarMapa: (mapaId: string) => void;
  readonly aoIrParaMenuInicial: () => void;
  readonly classeContainer?: string;
}

export function SeletorMapaAtivo({
  mapas,
  mapaAtivo,
  aoSelecionarMapa,
  aoIrParaMenuInicial,
  classeContainer = '',
}: SeletorMapaAtivoProps) {
  const [aberto, setAberto] = useState(false);
  const idPopover = useId();
  const refContainer = useRef<HTMLDivElement>(null);
  const refGatilho = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberto) {
      return;
    }

    function aoClicarFora(evento: PointerEvent) {
      if (
        refContainer.current &&
        !refContainer.current.contains(evento.target as Node)
      ) {
        setAberto(false);
      }
    }

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key !== 'Escape') {
        return;
      }
      evento.preventDefault();
      evento.stopPropagation();
      setAberto(false);
      refGatilho.current?.focus();
    }

    window.addEventListener('pointerdown', aoClicarFora);
    window.addEventListener('keydown', aoTeclar, { capture: true });
    return () => {
      window.removeEventListener('pointerdown', aoClicarFora);
      window.removeEventListener('keydown', aoTeclar, { capture: true });
    };
  }, [aberto]);

  const estiloAtivo = obterEstiloCorCategoria(mapaAtivo.cor);

  return (
    <div
      ref={refContainer}
      onBlur={(evento) => {
        if (
          aberto &&
          evento.relatedTarget instanceof Node &&
          !refContainer.current?.contains(evento.relatedTarget)
        ) {
          setAberto(false);
        }
      }}
      className={`relative min-w-0 ${classeContainer}`}
    >
      <button
        ref={refGatilho}
        type="button"
        aria-haspopup="true"
        aria-expanded={aberto}
        aria-controls={aberto ? idPopover : undefined}
        aria-label={`Mapa ativo: ${mapaAtivo.titulo}. Alternar mapa`}
        onClick={() => setAberto((atual) => !atual)}
        className={`inline-flex min-h-[44px] max-w-full cursor-pointer items-center gap-2 rounded-pill border px-3 text-xs font-medium transition-colors sm:text-sm ${
          aberto
            ? 'border-focus bg-surface text-text shadow-[0_0_0_3px_var(--focus-halo)]'
            : 'border-[length:var(--hairline)] border-border bg-canvas text-text hover:bg-fill-subtle'
        }`}
      >
        <IconeMapaVisual
          icone={mapaAtivo.icone}
          size={14}
          className={`shrink-0 ${estiloAtivo ? estiloAtivo.classeIcon : 'text-text-2'}`}
        />
        <span className="min-w-0 max-w-[160px] truncate sm:max-w-[220px]">
          {mapaAtivo.titulo}
        </span>
        <ChevronDown
          size={14}
          strokeWidth={1.5}
          className={`shrink-0 text-text-2 transition-transform ${
            aberto ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {aberto && (
        <div
          id={idPopover}
          role="region"
          aria-label="Alternar mapa"
          className="absolute top-full left-0 z-50 mt-1.5 w-[min(290px,calc(100vw-24px))] rounded-card border-[length:var(--hairline)] border-border bg-surface p-2 shadow-md"
        >
          <p className="px-2.5 py-1 text-xs font-medium text-text-2">
            Alternar mapa
          </p>

          <ul
            aria-label="Mapas disponíveis"
            className="mt-1 flex max-h-[260px] flex-col gap-0.5 overflow-y-auto"
          >
            {mapas.map((mapa) => {
              const ativo = mapa.id === mapaAtivo.id;
              const estilo = obterEstiloCorCategoria(mapa.cor);
              const resumo = calcularResumoMapa(mapa);

              return (
                <li key={mapa.id}>
                  <button
                    type="button"
                    aria-current={ativo ? 'true' : undefined}
                    onClick={() => {
                      setAberto(false);
                      aoSelecionarMapa(mapa.id);
                      refGatilho.current?.focus();
                    }}
                    className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-row px-2.5 py-1.5 text-left transition-colors ${
                      ativo
                        ? 'bg-fill-subtle font-medium text-text'
                        : 'text-text hover:bg-fill-subtle/60'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-pill ${
                          estilo
                            ? `${estilo.classeBg} ${estilo.classeIcon}`
                            : 'bg-fill-subtle text-text-2'
                        }`}
                        aria-hidden="true"
                      >
                        <IconeMapaVisual icone={mapa.icone} size={14} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm">
                          {mapa.titulo}
                        </span>
                        <span className="block text-xs text-text-2 tabular-nums">
                          {resumo.totalObjetivos}{' '}
                          {resumo.totalObjetivos === 1
                            ? 'objetivo'
                            : 'objetivos'}{' '}
                          · {resumo.totalTarefas}{' '}
                          {resumo.totalTarefas === 1 ? 'tarefa' : 'tarefas'}
                        </span>
                      </span>
                    </span>

                    {ativo && (
                      <Check
                        size={15}
                        strokeWidth={1.5}
                        className="shrink-0 text-text"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="mt-1.5 border-t-[length:var(--hairline)] border-border pt-1.5">
            <button
              type="button"
              onClick={() => {
                setAberto(false);
                aoIrParaMenuInicial();
              }}
              className="flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-row px-2.5 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
            >
              <LayoutGrid
                size={15}
                strokeWidth={1.5}
                className="shrink-0 text-text-2"
                aria-hidden="true"
              />
              <span>Ver todos os mapas</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
