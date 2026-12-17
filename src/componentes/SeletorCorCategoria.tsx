import { Check, CircleOff, CornerDownRight } from 'lucide-react';
import {
  CORES_CATEGORIA,
  ROTULOS_COR_CATEGORIA,
  rotuloCorCategoria,
} from '../dominio/cores';
import type { CorCategoria } from '../dominio/tipos';
import {
  ESTILOS_COR_CATEGORIA,
  obterEstiloCorCategoria,
} from './estiloCorCategoria';

export interface OrigemCorHerdada {
  readonly titulo: string;
  readonly cor: CorCategoria | null;
}

interface SeletorCorCategoriaProps {
  readonly nomeGrupo: string;
  readonly legenda?: string;
  readonly descricao?: string;
  readonly valor: CorCategoria | null;
  readonly herdaDe?: OrigemCorHerdada | null;
  readonly aoAlterar: (cor: CorCategoria | null) => void;
}

export function SeletorCorCategoria({
  nomeGrupo,
  legenda = 'Cor',
  descricao,
  valor,
  herdaDe = null,
  aoAlterar,
}: SeletorCorCategoriaProps) {
  const selecionadoSemCorPropria = valor === null;
  const estiloHerdado = herdaDe ? obterEstiloCorCategoria(herdaDe.cor) : null;
  const rotuloHerdado = herdaDe ? rotuloCorCategoria(herdaDe.cor) : null;

  return (
    <fieldset className="flex flex-col gap-2 border-0 p-0">
      <legend className="mb-1.5 text-sm font-medium text-text">
        {legenda}
      </legend>

      <div className="flex flex-col gap-1.5">
        <label
          className={`relative flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-row border px-3 py-2 text-xs font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus has-[:focus-visible]:shadow-[0_0_0_3px_var(--focus-halo)] ${
            selecionadoSemCorPropria
              ? estiloHerdado
                ? `${estiloHerdado.classeBorder} ${estiloHerdado.classeBg} ${estiloHerdado.classeText}`
                : 'border-btn-primary-bg bg-btn-primary-bg text-btn-primary-text'
              : 'border-border bg-canvas text-text-2 hover:bg-fill-subtle hover:text-text'
          }`}
        >
          <input
            type="radio"
            name={nomeGrupo}
            value=""
            checked={selecionadoSemCorPropria}
            onChange={() => aoAlterar(null)}
            className="sr-only"
          />

          <span className="flex min-w-0 items-center gap-2">
            {herdaDe ? (
              <>
                {estiloHerdado ? (
                  <span
                    aria-hidden="true"
                    className={`h-3 w-3 shrink-0 rounded-pill ${estiloHerdado.classeFaixa}`}
                  />
                ) : (
                  <CornerDownRight
                    size={14}
                    strokeWidth={1.5}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span className="min-w-0 truncate">
                  Herdar do pai{' '}
                  <span className="font-normal">
                    ({rotuloHerdado} · {herdaDe.titulo})
                  </span>
                </span>
              </>
            ) : (
              <>
                <CircleOff
                  size={14}
                  strokeWidth={1.5}
                  className="shrink-0"
                  aria-hidden="true"
                />
                <span>Neutro (sem cor)</span>
              </>
            )}
          </span>

          {selecionadoSemCorPropria && (
            <Check
              size={14}
              strokeWidth={1.5}
              className={`shrink-0 ${estiloHerdado ? estiloHerdado.classeIcon : ''}`}
              aria-hidden="true"
            />
          )}
        </label>

        <div className="grid grid-cols-2 gap-1.5">
          {CORES_CATEGORIA.map((cor) => {
            const selecionada = valor === cor;
            const estilo = ESTILOS_COR_CATEGORIA[cor];
            const rotulo = ROTULOS_COR_CATEGORIA[cor];

            return (
              <label
                key={cor}
                data-cor-categoria={cor}
                className={`relative flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-row border px-3 py-2 text-xs font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus has-[:focus-visible]:shadow-[0_0_0_3px_var(--focus-halo)] ${
                  selecionada
                    ? `${estilo.classeBorder} ${estilo.classeBg} ${estilo.classeText}`
                    : 'border-border bg-canvas text-text hover:bg-fill-subtle'
                }`}
              >
                <input
                  type="radio"
                  name={nomeGrupo}
                  value={cor}
                  checked={selecionada}
                  onChange={() => aoAlterar(cor)}
                  className="sr-only"
                />
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`h-3 w-3 shrink-0 rounded-pill ${estilo.classeFaixa}`}
                  />
                  <span className="truncate">{rotulo}</span>
                </span>
                {selecionada && (
                  <Check
                    size={14}
                    strokeWidth={1.5}
                    className={`shrink-0 ${estilo.classeIcon}`}
                    aria-hidden="true"
                  />
                )}
              </label>
            );
          })}
        </div>
      </div>

      {herdaDe && selecionadoSemCorPropria ? (
        <p className="text-xs text-text-2">
          Herdando {rotuloHerdado} de {herdaDe.titulo}. Escolha uma cor acima se
          quiser destacar este objetivo separadamente.
        </p>
      ) : (
        descricao && <p className="text-xs text-text-2">{descricao}</p>
      )}
    </fieldset>
  );
}
