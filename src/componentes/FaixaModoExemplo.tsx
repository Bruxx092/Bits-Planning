import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Lightbulb,
  LogOut,
  RotateCcw,
} from 'lucide-react';
import { useLocation } from 'react-router-dom';

interface DicaTela {
  readonly titulo: string;
  readonly texto: string;
}

function obterDicaParaRota(pathname: string): DicaTela {
  if (pathname.startsWith('/semana')) {
    return {
      titulo: 'Na Semana, experimente:',
      texto:
        'mover tarefas entre os dias (arrastando ou pelo seletor) acompanhando a carga diária, alternar o foco semanal entre automático e manual e abrir os detalhes de uma tarefa.',
    };
  }

  if (pathname.startsWith('/hoje')) {
    return {
      titulo: 'Em Hoje, experimente:',
      texto:
        'concluir a sugestão principal para ver progresso e celebração, e usar o replanejamento das tarefas atrasadas para redistribuí-las a partir de hoje.',
    };
  }

  if (pathname.startsWith('/ajustes')) {
    return {
      titulo: 'Em Ajustes, experimente:',
      texto:
        'reduzir a capacidade diária (por exemplo, para 1) e voltar a Hoje ou ao Resumo para ver o aviso de sobrecarga, e alternar os níveis de animação.',
    };
  }

  return {
    titulo: 'No Mapa, experimente:',
    texto:
      'arrastar nós e usar Organizar tarefas, recolher ramos na meta, concluir a 1ª etapa encadeada para destravar as próximas e o objetivo bloqueado, vincular a tarefa solta a um objetivo e abrir Resumo para ver prioridade e conquistas.',
  };
}

export interface FaixaModoExemploProps {
  readonly aoResetar: () => void;
  readonly aoSair: () => void;
}

export function FaixaModoExemplo({ aoResetar, aoSair }: FaixaModoExemploProps) {
  const { pathname } = useLocation();
  const [dicasAbertas, setDicasAbertas] = useState(true);
  const dica = obterDicaParaRota(pathname);

  return (
    <section
      aria-label="Modo exemplo"
      className="flex shrink-0 flex-col gap-2 border-b-[length:var(--hairline)] border-border bg-fill-subtle px-4 py-2 sm:px-5"
    >
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-text">
          <Compass
            size={15}
            strokeWidth={1.5}
            className="shrink-0 text-text-2"
            aria-hidden="true"
          />
          <span className="min-w-0 break-words">
            Modo exemplo ativo — seus dados reais estão preservados
          </span>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            aria-expanded={dicasAbertas}
            aria-controls="dicas-modo-exemplo"
            onClick={() => setDicasAbertas((atual) => !atual)}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3 text-xs font-medium text-text transition-colors hover:bg-canvas"
          >
            <Lightbulb
              size={14}
              strokeWidth={1.5}
              className="shrink-0 text-text-2"
              aria-hidden="true"
            />
            <span>{dicasAbertas ? 'Ocultar dicas' : 'Mostrar dicas'}</span>
            {dicasAbertas ? (
              <ChevronUp
                size={14}
                strokeWidth={1.5}
                className="shrink-0 text-text-2"
                aria-hidden="true"
              />
            ) : (
              <ChevronDown
                size={14}
                strokeWidth={1.5}
                className="shrink-0 text-text-2"
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            onClick={aoResetar}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3.5 text-xs font-medium text-text transition-colors hover:bg-canvas"
          >
            <RotateCcw
              size={14}
              strokeWidth={1.5}
              className="shrink-0"
              aria-hidden="true"
            />
            Resetar exemplo
          </button>

          <button
            type="button"
            onClick={aoSair}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill bg-btn-primary-bg px-3.5 text-xs font-medium text-btn-primary-text transition-opacity hover:opacity-90"
          >
            <LogOut
              size={14}
              strokeWidth={1.5}
              className="shrink-0"
              aria-hidden="true"
            />
            Sair do exemplo
          </button>
        </div>
      </div>

      {dicasAbertas && (
        <div
          id="dicas-modo-exemplo"
          className="flex items-start gap-2 rounded-row border-[length:var(--hairline)] border-border bg-surface px-3.5 py-2 text-xs leading-relaxed text-text-2"
        >
          <Lightbulb
            size={14}
            strokeWidth={1.5}
            className="mt-0.5 shrink-0 text-text-2"
            aria-hidden="true"
          />
          <p className="min-w-0 flex-1 break-words">
            <strong className="font-semibold text-text">{dica.titulo}</strong>{' '}
            {dica.texto}
          </p>
        </div>
      )}
    </section>
  );
}
