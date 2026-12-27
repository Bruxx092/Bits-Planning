import { Check } from 'lucide-react';
import { ICONES_MAPA, ROTULOS_ICONE_MAPA } from '../dominio/mapas';
import type { CorCategoria, IconeMapa } from '../dominio/tipos';
import { obterEstiloCorCategoria } from './estiloCorCategoria';
import { IconeMapaVisual } from './IconeMapaVisual';

export interface SeletorIconeMapaProps {
  readonly nomeGrupo: string;
  readonly legenda?: string;
  readonly descricao?: string;
  readonly valor: IconeMapa | null;
  readonly cor?: CorCategoria | null;
  readonly aoAlterar: (icone: IconeMapa | null) => void;
}

export function SeletorIconeMapa({
  nomeGrupo,
  legenda = 'Ícone (opcional)',
  descricao,
  valor,
  cor = null,
  aoAlterar,
}: SeletorIconeMapaProps) {
  const estiloCor = obterEstiloCorCategoria(cor);

  const opcoes: readonly {
    readonly valor: IconeMapa | null;
    readonly rotulo: string;
  }[] = [
    { valor: null, rotulo: 'Mapa (padrão)' },
    ...ICONES_MAPA.map((icone) => ({
      valor: icone,
      rotulo: ROTULOS_ICONE_MAPA[icone],
    })),
  ];

  return (
    <fieldset className="flex flex-col gap-2 border-0 p-0">
      <legend className="mb-1.5 text-sm font-medium text-text">
        {legenda}
      </legend>

      <div className="grid grid-cols-2 gap-1.5">
        {opcoes.map((opcao) => {
          const selecionado = valor === opcao.valor;
          const classeSelecionado = estiloCor
            ? `${estiloCor.classeBorder} ${estiloCor.classeBg} ${estiloCor.classeText}`
            : 'border-btn-primary-bg bg-btn-primary-bg text-btn-primary-text';

          return (
            <label
              key={opcao.valor ?? 'padrao'}
              data-icone-mapa={opcao.valor ?? 'padrao'}
              className={`relative flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-row border px-3 py-2 text-xs font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus has-[:focus-visible]:shadow-[0_0_0_3px_var(--focus-halo)] ${
                selecionado
                  ? classeSelecionado
                  : 'border-border bg-canvas text-text hover:bg-fill-subtle'
              }`}
            >
              <input
                type="radio"
                name={nomeGrupo}
                value={opcao.valor ?? ''}
                checked={selecionado}
                onChange={() => aoAlterar(opcao.valor)}
                className="sr-only"
              />
              <span className="flex min-w-0 items-center gap-2">
                <IconeMapaVisual
                  icone={opcao.valor}
                  size={15}
                  className={`shrink-0 ${
                    selecionado
                      ? estiloCor
                        ? estiloCor.classeIcon
                        : ''
                      : 'text-text-2'
                  }`}
                />
                <span className="truncate">{opcao.rotulo}</span>
              </span>
              {selecionado && (
                <Check
                  size={14}
                  strokeWidth={1.5}
                  className={`shrink-0 ${estiloCor ? estiloCor.classeIcon : ''}`}
                  aria-hidden="true"
                />
              )}
            </label>
          );
        })}
      </div>

      {descricao && <p className="text-xs text-text-2">{descricao}</p>}
    </fieldset>
  );
}
