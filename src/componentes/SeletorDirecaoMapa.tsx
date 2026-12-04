import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  LayoutGrid,
} from 'lucide-react';
import type { DirecaoLayoutMapa } from '../dominio/tipos';
import { OPCOES_DIRECAO_LAYOUT } from './direcoesMapa';

function renderizarIconeDirecao(direcao: DirecaoLayoutMapa) {
  switch (direcao) {
    case 'direita':
      return <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'abaixo':
      return <ArrowDown size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'esquerda':
      return <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'acima':
      return <ArrowUp size={15} strokeWidth={1.5} aria-hidden="true" />;
    case 'grade':
      return <LayoutGrid size={15} strokeWidth={1.5} aria-hidden="true" />;
  }
}

interface SeletorDirecaoMapaProps {
  readonly nomeGrupo: string;
  readonly legenda: string;
  readonly valor: DirecaoLayoutMapa;
  readonly aoAlterar: (direcao: DirecaoLayoutMapa) => void;
}

export function SeletorDirecaoMapa({
  nomeGrupo,
  legenda,
  valor,
  aoAlterar,
}: SeletorDirecaoMapaProps) {
  return (
    <fieldset className="flex flex-col gap-1.5 border-0 p-0">
      <legend className="mb-1.5 text-sm font-medium text-text">{legenda}</legend>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {OPCOES_DIRECAO_LAYOUT.map((opcao) => {
          const selecionada = valor === opcao.valor;
          return (
            <label
              key={opcao.valor}
              className={`relative flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-row border px-2.5 text-xs font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus ${
                selecionada
                  ? 'border-btn-primary-bg bg-btn-primary-bg text-btn-primary-text'
                  : 'border-border bg-canvas text-text-2 hover:bg-fill-subtle hover:text-text'
              }`}
            >
              <input
                type="radio"
                name={nomeGrupo}
                value={opcao.valor}
                checked={selecionada}
                onChange={() => aoAlterar(opcao.valor)}
                className="sr-only"
              />
              {renderizarIconeDirecao(opcao.valor)}
              <span>{opcao.rotulo}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
