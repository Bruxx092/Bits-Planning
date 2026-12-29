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
import { CONSULTA_MOBILE_MD, useMediaQuery } from './useMediaQuery';

interface DicaTela {
  readonly titulo: string;
  readonly texto: string;
}

function obterDicaParaRota(pathname: string): DicaTela {
  if (pathname === '/') {
    return {
      titulo: 'No Menu Inicial, experimente:',
      texto:
        'explorar os dois mapas de exemplo (incluindo o submapa vinculado), criar um mapa com cor e ícone, abrir um mapa e alternar entre eles pelo seletor no topo. Nada aqui altera seus mapas reais.',
    };
  }

  if (pathname.startsWith('/semana')) {
    return {
      titulo: 'Na Semana, experimente:',
      texto:
        'filtrar por mapa ou tags na visão unificada, mover tarefas entre os dias acompanhando a carga diária global, alternar o foco semanal compartilhado e abrir os detalhes de uma tarefa.',
    };
  }

  if (pathname.startsWith('/hoje')) {
    return {
      titulo: 'Em Hoje, experimente:',
      texto:
        'filtrar por mapa ou tags na visão unificada, concluir a Próxima melhor tarefa para ver progresso e celebração, e usar o replanejamento das tarefas atrasadas para redistribuí-las a partir de hoje.',
    };
  }

  if (pathname.startsWith('/ajustes')) {
    return {
      titulo: 'Em Ajustes, experimente:',
      texto:
        'reduzir a capacidade diária global (por exemplo, para 2) e voltar a Hoje ou ao Resumo para ver o aviso de sobrecarga, escolher o tema (Automático, Claro ou Escuro) e alternar os níveis de animação.',
    };
  }

  return {
    titulo: 'No Mapa, experimente:',
    texto:
      'alternar entre Cards e Grafo, usar Organizar tarefas ou Reorganizar grafo, abrir o portal Linkar mapa e voltar pela trilha, testar Selecionar vários em lote e Desfazer/Refazer (Ctrl+Z / Ctrl+Y), filtrar por tags, concluir a 1ª etapa encadeada e vincular a tarefa solta.',
  };
}

export interface FaixaModoExemploProps {
  readonly aoResetar: () => void;
  readonly aoSair: () => void;
}

export function FaixaModoExemplo({ aoResetar, aoSair }: FaixaModoExemploProps) {
  const { pathname } = useLocation();
  const ehMobile = useMediaQuery(CONSULTA_MOBILE_MD, false);
  const [escolhaManualDicas, setEscolhaManualDicas] = useState<boolean | null>(
    null,
  );
  const dicasAbertas = escolhaManualDicas ?? !ehMobile;
  const dica = obterDicaParaRota(pathname);

  return (
    <section
      aria-label="Modo exemplo"
      className="flex shrink-0 flex-col gap-1.5 border-b-[length:var(--hairline)] border-border bg-fill-subtle px-2.5 py-1 md:gap-2 md:px-5 md:py-2"
    >
      <div className="flex items-center justify-between gap-1.5 md:gap-2">
        <div className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-text md:gap-2">
          <Compass
            size={14}
            strokeWidth={1.5}
            className="shrink-0 text-text-2"
            aria-hidden="true"
          />
          <span className="min-w-0 truncate md:whitespace-normal">
            <span aria-hidden="true" className="md:hidden">
              Exemplo
            </span>
            <span className="sr-only md:not-sr-only">
              Modo exemplo ativo — seus dados reais estão preservados
            </span>
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1 md:gap-2">
          <button
            type="button"
            aria-expanded={dicasAbertas}
            aria-controls="dicas-modo-exemplo"
            aria-label={dicasAbertas ? 'Ocultar dicas' : 'Mostrar dicas'}
            onClick={() => setEscolhaManualDicas(!dicasAbertas)}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-2.5 text-xs font-medium text-text transition-colors hover:bg-canvas md:gap-1.5 md:px-3"
          >
            <Lightbulb
              size={14}
              strokeWidth={1.5}
              className="shrink-0 text-text-2"
              aria-hidden="true"
            />
            <span className="md:hidden">Dicas</span>
            <span className="hidden md:inline">
              {dicasAbertas ? 'Ocultar dicas' : 'Mostrar dicas'}
            </span>
            {dicasAbertas ? (
              <ChevronUp
                size={13}
                strokeWidth={1.5}
                className="shrink-0 text-text-2"
                aria-hidden="true"
              />
            ) : (
              <ChevronDown
                size={13}
                strokeWidth={1.5}
                className="shrink-0 text-text-2"
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            aria-label="Resetar exemplo"
            onClick={aoResetar}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-2.5 text-xs font-medium text-text transition-colors hover:bg-canvas md:gap-1.5 md:px-3.5"
          >
            <RotateCcw
              size={14}
              strokeWidth={1.5}
              className="shrink-0"
              aria-hidden="true"
            />
            <span className="md:hidden">Resetar</span>
            <span className="hidden md:inline">Resetar exemplo</span>
          </button>

          <button
            type="button"
            aria-label="Sair do exemplo"
            onClick={aoSair}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-pill bg-btn-primary-bg px-2.5 text-xs font-medium text-btn-primary-text transition-opacity hover:opacity-90 md:gap-1.5 md:px-3.5"
          >
            <LogOut
              size={14}
              strokeWidth={1.5}
              className="shrink-0"
              aria-hidden="true"
            />
            <span className="md:hidden">Sair</span>
            <span className="hidden md:inline">Sair do exemplo</span>
          </button>
        </div>
      </div>

      {dicasAbertas && (
        <div
          id="dicas-modo-exemplo"
          className="flex items-start gap-2 rounded-row border-[length:var(--hairline)] border-border bg-surface px-3 py-2 text-xs leading-relaxed text-text-2 md:px-3.5"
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
