import { Flag } from 'lucide-react';
import type { NivelPrioridade } from '../dominio/tipos';

const OPCOES_PRIORIDADE: readonly {
  readonly valor: NivelPrioridade;
  readonly rotulo: string;
}[] = [
  { valor: 'baixa', rotulo: 'Baixa' },
  { valor: 'media', rotulo: 'Média' },
  { valor: 'alta', rotulo: 'Alta' },
];

interface SeletorPrioridadeProps {
  readonly nomeGrupo: string;
  readonly legenda?: string;
  readonly descricao?: string;
  readonly valor: NivelPrioridade | null;
  readonly aoAlterar: (prioridade: NivelPrioridade) => void;
}

export function SeletorPrioridade({
  nomeGrupo,
  legenda = 'Prioridade',
  descricao,
  valor,
  aoAlterar,
}: SeletorPrioridadeProps) {
  return (
    <fieldset className="flex flex-col gap-1.5 border-0 p-0">
      <legend className="mb-1.5 text-sm font-medium text-text">{legenda}</legend>
      <div className="grid grid-cols-3 gap-1.5">
        {OPCOES_PRIORIDADE.map((opcao) => {
          const selecionada = valor === opcao.valor;
          const classeVisual = selecionada
            ? opcao.valor === 'alta'
              ? 'border-priority-border bg-priority-bg text-priority-text'
              : 'border-btn-primary-bg bg-btn-primary-bg text-btn-primary-text'
            : 'border-border bg-canvas text-text-2 hover:bg-fill-subtle hover:text-text';
          const classeIcone = selecionada
            ? opcao.valor === 'alta'
              ? 'text-priority-icon'
              : 'text-btn-primary-text'
            : opcao.valor === 'alta'
              ? 'text-priority-icon'
              : 'text-text-2';

          return (
            <label
              key={opcao.valor}
              className={`relative flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-row border px-2 text-sm font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus ${classeVisual}`}
            >
              <input
                type="radio"
                name={nomeGrupo}
                value={opcao.valor}
                checked={selecionada}
                onChange={() => aoAlterar(opcao.valor)}
                className="sr-only"
              />
              <Flag
                size={14}
                strokeWidth={1.5}
                className={`shrink-0 ${classeIcone}`}
                aria-hidden="true"
              />
              <span>{opcao.rotulo}</span>
            </label>
          );
        })}
      </div>
      {descricao && <p className="text-xs text-text-2">{descricao}</p>}
    </fieldset>
  );
}
