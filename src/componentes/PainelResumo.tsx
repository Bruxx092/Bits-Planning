import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CornerDownRight,
  Gauge,
  Layers,
  ListOrdered,
  Target,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  contarTarefasRestantesGlobal,
  listarHierarquiaObjetivos,
  progressoAgregado,
} from '../dominio/hierarquia';
import type { ResultadoAlocacaoDia } from '../dominio/prioridade';
import type { Objetivo, Tarefa } from '../dominio/tipos';
import { formatarTarefasRestantes } from './formatadoresHierarquia';
import { SeloUrgencia } from './SeloUrgencia';

interface PainelResumoProps {
  readonly alocacao: ResultadoAlocacaoDia;
  readonly objetivos: readonly Objetivo[];
  readonly tarefas: readonly Tarefa[];
  readonly aoSelecionarObjetivo: (objetivoId: string) => void;
  readonly aoFechar: () => void;
}

export function PainelResumo({
  alocacao,
  objetivos,
  tarefas,
  aoSelecionarObjetivo,
  aoFechar,
}: PainelResumoProps) {
  const refFechar = useRef<HTMLButtonElement>(null);
  const refElementoAnterior = useRef<HTMLElement | null>(null);
  const refsBotoesHierarquia = useRef<Array<HTMLButtonElement | null>>([]);

  const totalRestantesGlobal = useMemo(
    () => contarTarefasRestantesGlobal(objetivos, tarefas),
    [objetivos, tarefas],
  );

  const itensHierarquia = useMemo(
    () =>
      listarHierarquiaObjetivos(objetivos).map((item) => ({
        ...item,
        progresso: progressoAgregado(item.objetivo.id, objetivos, tarefas),
      })),
    [objetivos, tarefas],
  );

  useEffect(() => {
    refElementoAnterior.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    refFechar.current?.focus();
  }, []);

  const fecharPainel = useCallback(() => {
    const anterior = refElementoAnterior.current;
    aoFechar();
    if (anterior?.isConnected) {
      anterior.focus();
    }
  }, [aoFechar]);

  useEffect(() => {
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key !== 'Escape') {
        return;
      }
      evento.preventDefault();
      evento.stopPropagation();
      fecharPainel();
    }

    window.addEventListener('keydown', aoTeclar, { capture: true });
    return () =>
      window.removeEventListener('keydown', aoTeclar, { capture: true });
  }, [fecharPainel]);

  const percentualCarga =
    alocacao.capacidadeDiaria > 0
      ? Math.min(
          100,
          Math.round((alocacao.totalAlocadas / alocacao.capacidadeDiaria) * 100),
        )
      : 0;

  return (
    <aside
      aria-label="Resumo de prioridade"
      className="absolute inset-y-0 right-0 z-20 flex w-full max-w-sm flex-col border-l-[length:var(--hairline)] border-border bg-surface shadow-sm"
    >
      <div className="flex items-center justify-between border-b-[length:var(--hairline)] border-border px-5 py-4">
        <div className="flex items-center gap-2">
          <ListOrdered
            size={18}
            strokeWidth={1.5}
            className="text-text-2"
            aria-hidden="true"
          />
          <h2 className="text-base font-semibold tracking-[-0.015em] text-text">
            Resumo
          </h2>
        </div>
        <button
          ref={refFechar}
          type="button"
          onClick={fecharPainel}
          aria-label="Fechar resumo"
          className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
        >
          <X size={18} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-5 overflow-x-hidden overflow-y-auto p-5">
        <section
          aria-labelledby="resumo-visao-global"
          className="rounded-card border-[length:var(--hairline)] border-border bg-canvas p-4"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3
              id="resumo-visao-global"
              className="text-sm font-semibold tracking-[-0.015em] text-text"
            >
              Visão global
            </h3>
            <span className="text-xs font-semibold text-text tabular-nums">
              {formatarTarefasRestantes(totalRestantesGlobal)}
            </span>
          </div>
          <p className="mt-1 text-xs text-text-2 tabular-nums">
            {objetivos.length}{' '}
            {objetivos.length === 1 ? 'objetivo cadastrado' : 'objetivos cadastrados'}{' '}
            no Mapa.
          </p>
        </section>

        <section
          aria-labelledby="resumo-carga-hoje"
          className="rounded-card border-[length:var(--hairline)] border-border bg-canvas p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3
              id="resumo-carga-hoje"
              className="inline-flex items-center gap-1.5 text-sm font-semibold tracking-[-0.015em] text-text"
            >
              <Gauge
                size={15}
                strokeWidth={1.5}
                className="text-text-2"
                aria-hidden="true"
              />
              Carga de hoje
            </h3>
            <span className="text-xs font-semibold text-text tabular-nums">
              {alocacao.totalAlocadas} de {alocacao.capacidadeDiaria} tarefas
            </span>
          </div>

          <div
            className="mt-2.5 h-1 w-full overflow-hidden rounded-pill bg-fill-subtle"
            aria-hidden="true"
          >
            <div
              className={`h-full rounded-pill transition-all ${
                alocacao.sobrecarga ? 'bg-late-icon' : 'bg-text'
              }`}
              style={{ width: `${percentualCarga}%` }}
            />
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-text-2">
            <span className="tabular-nums">
              {alocacao.sobrecarga
                ? `Demanda do dia: ${alocacao.totalNecessarioHoje} tarefas`
                : `Orçamento diário: ${alocacao.capacidadeDiaria} ${alocacao.capacidadeDiaria === 1 ? 'tarefa' : 'tarefas'}`}
            </span>
            <Link
              to="/ajustes"
              className="inline-flex items-center gap-1 font-medium text-text underline-offset-2 hover:underline"
            >
              Ajustar capacidade
              <ArrowUpRight size={13} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        </section>

        {alocacao.sobrecarga && (
          <section
            role="alert"
            aria-label="Aviso de sobrecarga"
            className="flex flex-col gap-2.5 rounded-card border border-late-border bg-late-bg p-4"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle
                size={16}
                strokeWidth={1.5}
                className="mt-0.5 shrink-0 text-late-icon"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-late-text">
                  Sobrecarga hoje
                </h3>
                <p className="mt-1 text-xs text-late-text">
                  O orçamento de {alocacao.capacidadeDiaria}{' '}
                  {alocacao.capacidadeDiaria === 1 ? 'tarefa' : 'tarefas'} não
                  cobre todos os objetivos ativos hoje.
                </p>
              </div>
            </div>

            <ul className="flex flex-col gap-1.5 pl-6 text-xs font-medium text-late-text">
              {alocacao.adiados.map((item) => (
                <li key={item.objetivoId} className="list-disc tabular-nums">
                  {item.titulo} — {item.adiadas}{' '}
                  {item.adiadas === 1 ? 'tarefa adiada' : 'tarefas adiadas'}
                </li>
              ))}
            </ul>

            <p className="text-xs text-late-text">
              Sugestões: pausar um objetivo, estender o prazo ou reduzir o
              escopo.
            </p>
          </section>
        )}

        <section
          aria-labelledby="resumo-hierarquia-titulo"
          className="flex flex-col gap-3"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h3
              id="resumo-hierarquia-titulo"
              className="text-sm font-semibold tracking-[-0.015em] text-text"
            >
              Metas e objetivos
            </h3>
            <span className="text-xs text-text-2">Focar no Mapa</span>
          </div>

          {itensHierarquia.length === 0 ? (
            <p className="rounded-row border-[length:var(--hairline)] border-border bg-canvas px-4 py-4 text-xs text-text-2">
              Nenhum objetivo criado ainda.
            </p>
          ) : (
            <ul
              aria-label="Lista hierárquica de metas e objetivos"
              className="flex flex-col gap-1.5"
            >
              {itensHierarquia.map((item, indice) => {
                const { objetivo, profundidade, temFilhos, progresso } = item;
                const pausado = objetivo.status === 'pausado';
                const recuoPx = Math.min(profundidade, 3) * 14;

                return (
                  <li key={objetivo.id} style={{ paddingLeft: `${recuoPx}px` }}>
                    <button
                      ref={(el) => {
                        refsBotoesHierarquia.current[indice] = el;
                      }}
                      type="button"
                      onClick={() => aoSelecionarObjetivo(objetivo.id)}
                      onKeyDown={(evento) => {
                        if (evento.key === 'ArrowDown') {
                          evento.preventDefault();
                          refsBotoesHierarquia.current[indice + 1]?.focus();
                        } else if (evento.key === 'ArrowUp') {
                          evento.preventDefault();
                          refsBotoesHierarquia.current[indice - 1]?.focus();
                        }
                      }}
                      className={`flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3 py-2 text-left transition-colors hover:bg-fill-subtle ${
                        pausado ? 'opacity-65' : ''
                      }`}
                    >
                      {profundidade > 0 ? (
                        <CornerDownRight
                          size={14}
                          strokeWidth={1.5}
                          className="shrink-0 text-text-2"
                          aria-hidden="true"
                        />
                      ) : temFilhos ? (
                        <Layers
                          size={14}
                          strokeWidth={1.5}
                          className="shrink-0 text-text-2"
                          aria-hidden="true"
                        />
                      ) : (
                        <Target
                          size={14}
                          strokeWidth={1.5}
                          className="shrink-0 text-text-2"
                          aria-hidden="true"
                        />
                      )}

                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-text">
                        {objetivo.titulo}
                      </span>

                      <span className="shrink-0 text-xs text-text-2 tabular-nums">
                        {progresso.feitos}/{progresso.total} ·{' '}
                        <strong className="font-semibold text-text">
                          {progresso.percentual}%
                        </strong>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="resumo-ranking-titulo"
          className="flex flex-col gap-3"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h3
              id="resumo-ranking-titulo"
              className="text-sm font-semibold tracking-[-0.015em] text-text"
            >
              Ranking de prioridade
            </h3>
            <span className="text-xs text-text-2">Sugestão do dia</span>
          </div>

          {alocacao.itens.length === 0 ? (
            <p className="rounded-row border-[length:var(--hairline)] border-border bg-canvas px-4 py-4 text-xs text-text-2">
              Nenhum objetivo ativo com tarefas pendentes para ranquear hoje.
            </p>
          ) : (
            <ol
              aria-label="Ranking de prioridade"
              className="flex flex-col gap-2"
            >
              {alocacao.itens.map((item, indice) => (
                <li key={item.objetivoId}>
                  <button
                    type="button"
                    onClick={() => aoSelecionarObjetivo(item.objetivoId)}
                    className="flex min-h-[44px] w-full cursor-pointer flex-col gap-2 rounded-row border-[length:var(--hairline)] border-border bg-canvas p-3.5 text-left transition-colors hover:bg-fill-subtle"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="min-w-0 flex-1 text-sm font-semibold text-text">
                        <span className="mr-1.5 text-text-2 tabular-nums">
                          {indice + 1}.
                        </span>
                        {item.titulo}
                      </span>
                      <SeloUrgencia urgencia={item.urgencia} />
                    </div>

                    <p className="text-xs text-text-2">{item.motivo}</p>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-2 tabular-nums">
                      <span>
                        {item.hojeEhDiaAtivo
                          ? `Sugeridas hoje: ${item.alocadas} ${item.alocadas === 1 ? 'tarefa' : 'tarefas'}`
                          : 'Fora dos dias ativos hoje (0 tarefas)'}
                      </span>
                      {item.adiadas > 0 && (
                        <span className="font-medium text-late-text">
                          {item.adiadas}{' '}
                          {item.adiadas === 1 ? 'adiada' : 'adiadas'}
                        </span>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </aside>
  );
}
