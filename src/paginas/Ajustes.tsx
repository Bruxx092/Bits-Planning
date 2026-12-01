import { useState, type FormEvent } from 'react';
import { CheckCircle2, Gauge, Sparkles } from 'lucide-react';
import { useAppEstado } from '../estado/contexto';

function lerInteiroPositivo(texto: string): number | null {
  const limpo = texto.trim();
  if (!/^\d+$/.test(limpo)) {
    return null;
  }

  const numero = Number(limpo);
  return Number.isSafeInteger(numero) && numero >= 1 ? numero : null;
}

export function Ajustes() {
  const { estado, atualizarLimiteDiarioTarefas } = useAppEstado();
  const { limiteDiarioTarefas } = estado.configuracoes;
  const [limiteTexto, setLimiteTexto] = useState(String(limiteDiarioTarefas));
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  function aoSalvarCapacidade(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    const novoLimite = lerInteiroPositivo(limiteTexto);
    if (novoLimite === null) {
      setAviso(null);
      setErro('Informe um número inteiro de pelo menos 1 tarefa por dia.');
      return;
    }

    setErro(null);
    atualizarLimiteDiarioTarefas(novoLimite);
    setLimiteTexto(String(novoLimite));
    setAviso(
      `Capacidade diária atualizada para ${novoLimite} ${novoLimite === 1 ? 'tarefa' : 'tarefas'} por dia.`,
    );
  }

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
              <p className="mt-1 text-sm text-text-2">
                Usada para calcular a urgência dos objetivos, sugerir o orçamento
                do dia e avisar quando houver sobrecarga.
              </p>

              <form
                onSubmit={aoSalvarCapacidade}
                noValidate
                className="mt-4 flex flex-col gap-3"
              >
                <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:gap-3">
                  <div className="flex flex-1 flex-col gap-1.5">
                    <label
                      htmlFor="ajustes-limite-diario"
                      className="text-sm font-medium text-text"
                    >
                      Capacidade diária (tarefas por dia)
                    </label>
                    <input
                      id="ajustes-limite-diario"
                      type="number"
                      min={1}
                      step={1}
                      value={limiteTexto}
                      onChange={(e) => {
                        setLimiteTexto(e.target.value);
                        setErro(null);
                      }}
                      className="min-h-[44px] rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text tabular-nums"
                    />
                  </div>

                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill bg-btn-primary-bg px-5 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
                  >
                    Salvar capacidade
                  </button>
                </div>

                <p className="text-xs text-text-2 tabular-nums">
                  Atual:{' '}
                  <strong className="font-medium text-text">
                    {limiteDiarioTarefas}{' '}
                    {limiteDiarioTarefas === 1 ? 'tarefa' : 'tarefas'} por dia
                  </strong>
                </p>

                {erro && (
                  <p
                    role="alert"
                    className="rounded-row border border-late-border bg-late-bg px-3.5 py-2.5 text-xs font-medium text-late-text"
                  >
                    {erro}
                  </p>
                )}

                {aviso && (
                  <p
                    role="status"
                    aria-live="polite"
                    className="flex items-center gap-2 rounded-row border border-done-border bg-done-bg px-4 py-3 text-sm font-medium text-done-text"
                  >
                    <CheckCircle2
                      size={16}
                      strokeWidth={1.5}
                      className="shrink-0 text-done-icon"
                      aria-hidden="true"
                    />
                    <span>{aviso}</span>
                  </p>
                )}
              </form>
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
