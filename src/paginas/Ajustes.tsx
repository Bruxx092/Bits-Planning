import { Gauge, Sparkles } from 'lucide-react';
import { useAppEstado } from '../estado/contexto';

export function Ajustes() {
  const { estado } = useAppEstado();
  const { limiteDiarioTarefas } = estado.configuracoes;

  return (
    <main className="flex-1 overflow-x-hidden overflow-y-auto bg-canvas">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.015em] text-text">
            Ajustes
          </h2>
          <p className="mt-1 text-sm text-text-2">
            Preferências do seu planejamento diário e da interface.
          </p>
        </div>

        <section
          aria-labelledby="ajustes-capacidade"
          className="rounded-card border-[length:var(--hairline)] border-border bg-surface p-5"
        >
          <div className="flex items-start gap-3">
            <span
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-fill-subtle text-text-2"
              aria-hidden="true"
            >
              <Gauge size={16} strokeWidth={1.5} />
            </span>
            <div className="min-w-0 flex-1">
              <h3
                id="ajustes-capacidade"
                className="text-sm font-semibold tracking-[-0.015em] text-text"
              >
                Capacidade diária
              </h3>
              <p className="mt-1 text-sm text-text-2 tabular-nums">
                Atual:{' '}
                <strong className="font-medium text-text">
                  {limiteDiarioTarefas}{' '}
                  {limiteDiarioTarefas === 1 ? 'tarefa' : 'tarefas'} por dia
                </strong>
              </p>
              <p className="mt-1.5 text-xs text-text-2">
                A edição da capacidade diária entra junto com a priorização e o
                orçamento diário.
              </p>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="ajustes-animacoes"
          className="rounded-card border-[length:var(--hairline)] border-border bg-surface p-5"
        >
          <div className="flex items-start gap-3">
            <span
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-fill-subtle text-text-2"
              aria-hidden="true"
            >
              <Sparkles size={16} strokeWidth={1.5} />
            </span>
            <div className="min-w-0 flex-1">
              <h3
                id="ajustes-animacoes"
                className="text-sm font-semibold tracking-[-0.015em] text-text"
              >
                Animações
              </h3>
              <p className="mt-1 text-sm text-text-2">
                Segue automaticamente a preferência de movimento reduzido do seu
                sistema.
              </p>
              <p className="mt-1.5 text-xs text-text-2">
                O controle manual de intensidade das celebrações entra com o
                sistema de recompensas.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
