import {
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  Compass,
  Link2,
  ListOrdered,
  LogOut,
  Map as IconeMapa,
  RotateCcw,
} from 'lucide-react';
import { BotaoFecharPainel, PainelLateral } from './PainelLateral';

const PASSOS_ROTEIRO = [
  {
    numero: 1,
    titulo: 'Mapa e hierarquia',
    descricao:
      'Arraste metas, objetivos e tarefas pelo canvas, use Organizar tarefas para alinhar por dia e recolha ou expanda qualquer ramo.',
    Icone: IconeMapa,
  },
  {
    numero: 2,
    titulo: 'Bloqueios e encadeamento',
    descricao:
      'Conclua a primeira tarefa de Validar protótipo para destravar a próxima etapa da sequência e liberar Publicar primeira versão.',
    Icone: Link2,
  },
  {
    numero: 3,
    titulo: 'Semana',
    descricao:
      'Abra Semana para acompanhar a carga diária, ajustar o foco da semana e mover tarefas entre os dias.',
    Icone: CalendarDays,
  },
  {
    numero: 4,
    titulo: 'Hoje',
    descricao:
      'Em Hoje, siga a Próxima melhor tarefa, teste Replanejar em De dias anteriores e conclua uma tarefa para atualizar o progresso.',
    Icone: CalendarCheck2,
  },
  {
    numero: 5,
    titulo: 'Resumo e Ajustes',
    descricao:
      'Abra Resumo no Mapa para ver o ranking de prioridade e o histórico de conquistas, e use Ajustes para mudar capacidade diária e animações.',
    Icone: ListOrdered,
  },
] as const;

export interface PainelComoUsarProps {
  readonly modoExemplo: boolean;
  readonly aoEntrarModoExemplo: () => void;
  readonly aoResetarModoExemplo: () => void;
  readonly aoSairModoExemplo: () => void;
  readonly aoFechar: () => void;
}

export function PainelComoUsar({
  modoExemplo,
  aoEntrarModoExemplo,
  aoResetarModoExemplo,
  aoSairModoExemplo,
  aoFechar,
}: PainelComoUsarProps) {
  return (
    <PainelLateral
      ariaLabel="Como usar"
      titulo="Como usar"
      rotuloFechar="Fechar guia Como usar"
      icone={
        <BookOpen
          size={18}
          strokeWidth={1.5}
          className="text-text-2"
          aria-hidden="true"
        />
      }
      aoFechar={aoFechar}
    >
      <div className="flex flex-1 flex-col gap-5 overflow-x-hidden overflow-y-auto p-4 sm:p-5">
        <section
          aria-labelledby="como-usar-modo-exemplo"
          className="flex flex-col gap-3 rounded-card border-[length:var(--hairline)] border-border bg-canvas p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3
              id="como-usar-modo-exemplo"
              className="text-sm font-semibold tracking-[-0.015em] text-text"
            >
              Modo exemplo isolado
            </h3>
            {modoExemplo && (
              <span className="inline-flex items-center gap-[5px] rounded-pill border-[length:var(--hairline)] border-border bg-fill-subtle px-[10px] py-[3px] text-xs font-medium text-text">
                <Compass
                  size={14}
                  strokeWidth={1.5}
                  className="shrink-0 text-text-2"
                  aria-hidden="true"
                />
                Ativo
              </span>
            )}
          </div>

          <p className="text-xs leading-relaxed text-text-2">
            {modoExemplo
              ? 'Você está explorando um canvas pronto em memória. Suas alterações aqui não modificam nem apagam seus dados reais.'
              : 'Carregue um canvas já montado com meta, objetivos, bloqueios, tarefas e conquista para testar todas as telas sem alterar seus dados reais.'}
          </p>

          {modoExemplo ? (
            <div className="flex flex-col gap-2">
              <BotaoFecharPainel
                onClick={aoResetarModoExemplo}
                className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 py-2 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
              >
                <RotateCcw
                  size={15}
                  strokeWidth={1.5}
                  className="shrink-0"
                  aria-hidden="true"
                />
                Resetar exemplo
              </BotaoFecharPainel>
              <BotaoFecharPainel
                onClick={aoSairModoExemplo}
                className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-pill bg-btn-primary-bg px-4 py-2 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
              >
                <LogOut
                  size={15}
                  strokeWidth={1.5}
                  className="shrink-0"
                  aria-hidden="true"
                />
                Sair do exemplo
              </BotaoFecharPainel>
            </div>
          ) : (
            <BotaoFecharPainel
              onClick={aoEntrarModoExemplo}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill bg-btn-primary-bg px-4 py-2 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
            >
              <Compass
                size={16}
                strokeWidth={1.5}
                className="shrink-0"
                aria-hidden="true"
              />
              Explorar mapa de exemplo
            </BotaoFecharPainel>
          )}
        </section>

        <section
          aria-labelledby="como-usar-roteiro"
          className="flex flex-col gap-3"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h3
              id="como-usar-roteiro"
              className="text-sm font-semibold tracking-[-0.015em] text-text"
            >
              Roteiro rápido
            </h3>
            <span className="text-xs text-text-2 tabular-nums">5 passos</span>
          </div>

          <ol
            aria-label="Roteiro rápido em 5 passos"
            className="flex flex-col gap-2.5"
          >
            {PASSOS_ROTEIRO.map(({ numero, titulo, descricao, Icone }) => (
              <li
                key={numero}
                className="flex items-start gap-3 rounded-row border-[length:var(--hairline)] border-border bg-canvas p-3.5"
              >
                <span
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill bg-fill-subtle text-text-2"
                  aria-hidden="true"
                >
                  <Icone size={15} strokeWidth={1.5} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold tracking-[-0.015em] text-text">
                    <span className="mr-1.5 text-text-2 tabular-nums">
                      {numero}.
                    </span>
                    {titulo}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-text-2">
                    {descricao}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <p className="text-xs leading-relaxed text-text-2">
          Prefere começar do zero? Feche este guia e crie seu primeiro objetivo
          no Mapa. Seus dados ficam salvos apenas neste navegador.
        </p>
      </div>
    </PainelLateral>
  );
}
