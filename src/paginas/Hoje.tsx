import { useMemo, useState } from 'react';
import { CalendarCheck2, CheckCircle2, Circle, Map as IconeMapa } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PainelTarefa } from '../componentes/PainelTarefa';
import { formatarDataExibicao, formatarDataLocal } from '../dominio/datas';
import { progressoDoObjetivo } from '../dominio/progresso';
import { listarTarefasDeHoje } from '../dominio/tarefas';
import { useAppEstado } from '../estado/contexto';

export function Hoje() {
  const { estado, concluirTarefa, reabrirTarefa } = useAppEstado();
  const [tarefaSelecionadaId, setTarefaSelecionadaId] = useState<string | null>(
    null,
  );

  const hoje = formatarDataLocal(new Date());

  const objetivosPorId = useMemo(
    () => new Map(estado.objetivos.map((objetivo) => [objetivo.id, objetivo])),
    [estado.objetivos],
  );

  const tarefasDeHoje = useMemo(
    () => listarTarefasDeHoje(estado.objetivos, estado.tarefas, hoje),
    [estado.objetivos, estado.tarefas, hoje],
  );

  const progresso = useMemo(
    () => progressoDoObjetivo(tarefasDeHoje),
    [tarefasDeHoje],
  );

  const tarefaSelecionada = useMemo(
    () =>
      tarefaSelecionadaId
        ? (estado.tarefas.find((tarefa) => tarefa.id === tarefaSelecionadaId) ??
          null)
        : null,
    [estado.tarefas, tarefaSelecionadaId],
  );

  const objetivoDaTarefa = useMemo(
    () =>
      tarefaSelecionada?.objetivoId
        ? (objetivosPorId.get(tarefaSelecionada.objetivoId) ?? null)
        : null,
    [objetivosPorId, tarefaSelecionada],
  );

  return (
    <main className="relative flex-1 overflow-hidden bg-canvas">
      <div className="h-full w-full overflow-x-hidden overflow-y-auto">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-[-0.015em] text-text">
              Hoje
            </h2>
            <p className="mt-1 text-sm text-text-2 tabular-nums">
              {formatarDataExibicao(hoje)}
            </p>
          </div>

          <p className="inline-flex w-fit items-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3.5 py-1.5 text-sm text-text-2 tabular-nums">
            <CalendarCheck2
              size={15}
              strokeWidth={1.5}
              className="shrink-0 text-text-2"
              aria-hidden="true"
            />
            <span>
              Tarefas feitas hoje:{' '}
              <strong className="font-semibold text-text">
                {progresso.feitos} de {progresso.total}
              </strong>
            </span>
          </p>
        </div>

        {tarefasDeHoje.length === 0 ? (
          <section className="rounded-card border-[length:var(--hairline)] border-border bg-surface p-6 text-center">
            <span
              className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-pill bg-fill-subtle text-text-2"
              aria-hidden="true"
            >
              <CalendarCheck2 size={18} strokeWidth={1.5} />
            </span>
            <h3 className="mt-3 text-base font-semibold tracking-[-0.015em] text-text">
              Nenhuma tarefa planejada para hoje.
            </h3>
            <p className="mt-1.5 text-sm text-text-2">
              Crie um objetivo ou distribua suas tarefas no Mapa para vê-las
              aqui.
            </p>
            <Link
              to="/"
              className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-pill bg-btn-primary-bg px-5 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
            >
              <IconeMapa size={16} strokeWidth={1.5} aria-hidden="true" />
              Ir para o Mapa
            </Link>
          </section>
        ) : (
          <ul aria-label="Tarefas de hoje" className="flex flex-col gap-2.5">
            {tarefasDeHoje.map((tarefa) => {
              const feita = tarefa.status === 'feita';
              const objetivo = tarefa.objetivoId
                ? (objetivosPorId.get(tarefa.objetivoId) ?? null)
                : null;
              const selecionada = tarefa.id === tarefaSelecionadaId;

              return (
                <li
                  key={tarefa.id}
                  className={`flex items-center gap-2 rounded-row border-[length:var(--hairline)] bg-surface px-2.5 py-2 transition-shadow ${
                    selecionada
                      ? 'border-focus shadow-[0_0_0_3px_var(--focus-halo)]'
                      : 'border-border'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      feita
                        ? reabrirTarefa(tarefa.id)
                        : concluirTarefa(tarefa.id)
                    }
                    aria-label={
                      feita
                        ? `Reabrir ${tarefa.titulo}`
                        : `Concluir ${tarefa.titulo}`
                    }
                    aria-pressed={feita}
                    className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill transition-colors hover:bg-fill-subtle"
                  >
                    {feita ? (
                      <CheckCircle2
                        size={20}
                        strokeWidth={1.5}
                        className="text-done-icon"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        size={20}
                        strokeWidth={1.5}
                        className="text-text-2"
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setTarefaSelecionadaId(tarefa.id)}
                    className="flex min-h-[44px] min-w-0 flex-1 cursor-pointer flex-col justify-center rounded-row px-1.5 py-1 text-left transition-colors hover:bg-fill-subtle/50"
                  >
                    <span
                      className={`truncate text-sm font-medium leading-snug ${
                        feita ? 'text-text-2' : 'text-text'
                      }`}
                    >
                      {tarefa.titulo}
                    </span>
                    {objetivo && (
                      <span className="truncate text-xs text-text-2">
                        {objetivo.titulo}
                      </span>
                    )}
                  </button>

                  {feita && (
                    <span className="mr-1.5 inline-flex shrink-0 items-center gap-[5px] rounded-pill border border-done-border bg-done-bg px-[10px] py-[3px] text-xs font-medium text-done-text">
                      <CheckCircle2
                        size={14}
                        strokeWidth={1.5}
                        className="shrink-0 text-done-icon"
                        aria-hidden="true"
                      />
                      Concluída
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        </div>
      </div>

      {tarefaSelecionada && (
        <PainelTarefa
          tarefa={tarefaSelecionada}
          objetivo={objetivoDaTarefa}
          aoConcluir={concluirTarefa}
          aoReabrir={reabrirTarefa}
          aoFechar={() => setTarefaSelecionadaId(null)}
        />
      )}
    </main>
  );
}
