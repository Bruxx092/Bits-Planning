import {
  Award,
  CalendarDays,
  Check,
  Flag,
  Lock,
  RotateCcw,
  SlidersHorizontal,
  Tag as IconeTag,
  Target,
  Unlock,
} from 'lucide-react';
import type { PreferenciaAnimacoes } from '../dominio/tipos';

export type PassoDemonstracaoComoUsar =
  | 'mapa-hierarquia'
  | 'bloqueios-encadeamento'
  | 'tags-filtros'
  | 'semana'
  | 'hoje'
  | 'resumo-ajustes';

export interface DemonstracaoPassoComoUsarProps {
  readonly passo: PassoDemonstracaoComoUsar;
  readonly modoAnimacao: PreferenciaAnimacoes;
}

const ROTULOS_ACESSIVEIS: Readonly<Record<PassoDemonstracaoComoUsar, string>> =
  {
    'mapa-hierarquia':
      'Demonstração visual da hierarquia Meta → Objetivo → Tarefa conectada com barra de progresso automática',
    'bloqueios-encadeamento':
      'Demonstração visual de bloqueio e encadeamento: concluir uma etapa libera automaticamente a próxima',
    'tags-filtros':
      'Demonstração visual de tags e filtros: selecionar uma tag destaca os objetivos e tarefas correspondentes e esmaece os demais',
    semana:
      'Demonstração visual da tela Semana mostrando carga distribuída pelos dias e o foco da semana',
    hoje:
      'Demonstração visual da tela Hoje destacando a Próxima melhor tarefa explicada e o replanejamento de pendências',
    'resumo-ajustes':
      'Demonstração visual de Resumo e Ajustes com ranking de prioridade, marco de conquista e limite diário',
  };

function DemonstracaoMapaHierarquia({
  animacaoAtiva,
}: {
  readonly animacaoAtiva: boolean;
}) {
  return (
    <div aria-hidden="true" className="flex flex-col">
      {/* Mini card de Meta / Objetivo */}
      <div className="relative overflow-hidden rounded-row border-[length:var(--hairline)] border-border bg-canvas px-2.5 pt-2.5 pb-2">
        <span className="absolute inset-x-0 top-0 h-[3px] bg-cat-indigo-icon" />
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-pill bg-cat-indigo-bg text-cat-indigo-icon">
              <Target size={11} strokeWidth={1.5} />
            </span>
            <span className="truncate text-[11px] font-semibold tracking-[-0.015em] text-text">
              Meta · Objetivo
            </span>
          </div>
          <span className="shrink-0 text-[11px] font-medium text-cat-indigo-text tabular-nums">
            50%
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-pill bg-fill-subtle">
          <div
            className={`h-full w-1/2 rounded-pill bg-cat-indigo-icon ${
              animacaoAtiva ? 'animacao-demo-pulso' : ''
            }`}
          />
        </div>
      </div>

      {/* Conector SVG de hierarquia */}
      <svg
        viewBox="0 0 240 22"
        className="h-[22px] w-full overflow-visible"
        fill="none"
      >
        <path
          d="M 44 0 V 10 Q 44 14 48 14 H 176 Q 180 14 180 18 V 22"
          stroke="var(--cat-indigo-icon)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray={animacaoAtiva ? '4 4' : undefined}
          className={animacaoAtiva ? 'animacao-demo-fluxo' : undefined}
        />
        <path
          d="M 44 0 V 22"
          stroke="var(--cat-indigo-icon)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="44" cy="2" r="2.5" fill="var(--surface)" stroke="var(--cat-indigo-icon)" strokeWidth="1.5" />
      </svg>

      {/* Duas mini linhas de tarefa */}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="relative flex min-w-0 items-center justify-between gap-1 overflow-hidden rounded-[10px] border-[length:var(--hairline)] border-border bg-canvas py-1.5 pr-1.5 pl-2.5">
          <span className="absolute inset-y-0 left-0 w-[3px] bg-cat-indigo-icon" />
          <span className="truncate text-[11px] text-text-2">Tarefa 1</span>
          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-pill border border-done-border bg-done-bg px-1.5 py-[1px] text-[11px] font-medium text-done-text">
            <Check size={10} strokeWidth={1.5} className="text-done-icon" />
            Feita
          </span>
        </div>

        <div className="relative flex min-w-0 items-center justify-between gap-1 overflow-hidden rounded-[10px] border-[length:var(--hairline)] border-border bg-canvas py-1.5 pr-1.5 pl-2.5">
          <span className="absolute inset-y-0 left-0 w-[3px] bg-cat-indigo-icon" />
          <span className="truncate text-[11px] font-medium text-text">
            Tarefa 2
          </span>
          <span className="shrink-0 text-[11px] text-text-2">Amanhã</span>
        </div>
      </div>
    </div>
  );
}

function DemonstracaoBloqueios({
  animacaoAtiva,
}: {
  readonly animacaoAtiva: boolean;
}) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-1.5">
      {/* Etapa 1 concluída */}
      <div className="flex items-center justify-between gap-2 rounded-[10px] border-[length:var(--hairline)] border-border bg-canvas px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-pill bg-done-bg text-done-icon">
            <Check size={10} strokeWidth={1.5} />
          </span>
          <span className="truncate text-[11px] text-text-2">
            Etapa anterior
          </span>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-pill border border-done-border bg-done-bg px-2 py-[1px] text-[10px] font-medium text-done-text">
          Concluída
        </span>
      </div>

      {/* Conector de bloqueio -> liberação */}
      <div className="flex items-center gap-2 px-3">
        <svg
          viewBox="0 0 40 16"
          className="h-4 w-10 shrink-0 overflow-visible"
          fill="none"
        >
          <circle
            cx="6"
            cy="8"
            r="3"
            fill="var(--surface)"
            stroke="var(--focus)"
            strokeWidth="1.5"
          />
          <path
            d="M 10 8 H 34"
            stroke="var(--done-icon)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            strokeLinecap="round"
            className={animacaoAtiva ? 'animacao-demo-fluxo' : undefined}
          />
          <path
            d="M 31 5 L 35 8 L 31 11"
            stroke="var(--done-icon)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="text-[11px] text-text-2">
          Concluir libera a próxima etapa
        </span>
      </div>

      {/* Etapa 2 destravada */}
      <div
        className={`flex items-center justify-between gap-2 rounded-[10px] border-[length:var(--hairline)] border-border bg-canvas px-2.5 py-1.5 ${
          animacaoAtiva ? 'animacao-demo-destaque-concluido' : ''
        }`}
      >
        <span className="truncate text-[11px] font-medium text-text">
          Próxima etapa
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <span className="inline-flex items-center gap-0.5 rounded-pill border border-border bg-fill-subtle px-1.5 py-[1px] text-[11px] text-text line-through">
            <Lock size={10} strokeWidth={1.5} className="text-text-2" />
            Bloqueada
          </span>
          <span className="inline-flex items-center gap-0.5 rounded-pill border border-done-border bg-done-bg px-1.5 py-[1px] text-[11px] font-medium text-done-text">
            <Unlock size={10} strokeWidth={1.5} className="text-done-icon" />
            Livre
          </span>
        </div>
      </div>
    </div>
  );
}

function DemonstracaoTagsFiltros({
  animacaoAtiva,
}: {
  readonly animacaoAtiva: boolean;
}) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2">
      {/* Mini barra de filtro por tags */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-2 py-1">
        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-text-2">
          <IconeTag size={10} strokeWidth={1.5} />
          Tags
        </span>
        <span className="inline-flex items-center gap-1 rounded-pill border border-cat-indigo-border bg-cat-indigo-bg px-2 py-[1px] text-[10px] font-medium text-cat-indigo-text">
          <Check size={10} strokeWidth={1.5} className="text-cat-indigo-icon" />
          Trabalho
        </span>
        <span className="inline-flex items-center gap-1 rounded-pill border border-border bg-surface px-2 py-[1px] text-[10px] font-medium text-text">
          <span className="h-1.5 w-1.5 rounded-pill bg-cat-esmeralda-icon" />
          Estudo
        </span>
      </div>

      {/* Dois mini itens: um destacado pelo filtro e outro esmaecido */}
      <div className="grid grid-cols-2 gap-1.5">
        <div
          className={`flex min-w-0 flex-col gap-1 rounded-[10px] border border-cat-indigo-border bg-canvas px-2 py-1.5 ${
            animacaoAtiva ? 'animacao-demo-destaque' : ''
          }`}
        >
          <span className="truncate text-[11px] font-semibold text-text">
            Projeto A
          </span>
          <span className="inline-flex w-fit items-center gap-1 rounded-pill border border-cat-indigo-border bg-cat-indigo-bg px-1.5 py-[1px] text-[10px] font-medium text-cat-indigo-text">
            <IconeTag
              size={9}
              strokeWidth={1.5}
              className="text-cat-indigo-icon"
            />
            Trabalho
          </span>
        </div>

        <div className="flex min-w-0 flex-col gap-1 rounded-[10px] border-[length:var(--hairline)] border-border bg-canvas px-2 py-1.5 opacity-35">
          <span className="truncate text-[11px] font-medium text-text">
            Projeto B
          </span>
          <span className="inline-flex w-fit items-center gap-1 rounded-pill border border-cat-esmeralda-border bg-cat-esmeralda-bg px-1.5 py-[1px] text-[10px] font-medium text-cat-esmeralda-text">
            <IconeTag
              size={9}
              strokeWidth={1.5}
              className="text-cat-esmeralda-icon"
            />
            Estudo
          </span>
        </div>
      </div>
    </div>
  );
}

function DemonstracaoSemana({
  animacaoAtiva,
}: {
  readonly animacaoAtiva: boolean;
}) {
  const dias = [
    { rotulo: 'Seg', itens: 1, destaque: false },
    { rotulo: 'Ter', itens: 2, destaque: false },
    { rotulo: 'Qua', itens: 1, destaque: false },
    { rotulo: 'Qui', itens: 2, destaque: true },
  ] as const;

  return (
    <div aria-hidden="true" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 rounded-[10px] border-[length:var(--hairline)] border-border bg-canvas px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <CalendarDays
            size={12}
            strokeWidth={1.5}
            className="shrink-0 text-cat-esmeralda-icon"
          />
          <span className="truncate text-[11px] font-medium text-text">
            Foco da semana
          </span>
        </div>
        <span className="shrink-0 rounded-pill border border-cat-esmeralda-border bg-cat-esmeralda-bg px-2 py-[1px] text-[10px] font-medium text-cat-esmeralda-text tabular-nums">
          6 tarefas
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {dias.map((dia) => (
          <div
            key={dia.rotulo}
            className={`flex flex-col gap-1 rounded-[10px] border px-2 py-1.5 ${
              dia.destaque
                ? `border-focus bg-canvas ${
                    animacaoAtiva ? 'animacao-demo-destaque' : ''
                  }`
                : 'border-[length:var(--hairline)] border-border bg-canvas'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-text">
                {dia.rotulo}
              </span>
              <span className="text-[10px] text-text-2 tabular-nums">
                {dia.itens}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="h-1.5 w-full rounded-pill bg-cat-esmeralda-icon" />
              {dia.itens > 1 ? (
                <span className="h-1.5 w-3/4 rounded-pill bg-fill-subtle" />
              ) : (
                <span className="h-1.5 w-1/2 rounded-pill bg-fill-subtle" />
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DemonstracaoHoje({
  animacaoAtiva,
}: {
  readonly animacaoAtiva: boolean;
}) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2 rounded-[10px] border-[length:var(--hairline)] border-priority-border bg-canvas px-2.5 py-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-pill border border-priority-border bg-priority-bg px-2 py-[1px] text-[10px] font-medium text-priority-text">
              <Flag
                size={10}
                strokeWidth={1.5}
                className="text-priority-icon"
              />
              Próxima melhor
            </span>
          </div>
          <p className="mt-1 truncate text-[11px] font-semibold text-text">
            Tarefa prioritária do dia
          </p>
          <p className="truncate text-[10px] text-text-2">
            Prazo mais próximo · prioridade alta
          </p>
        </div>
        <span
          className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-pill border border-done-border bg-done-bg text-done-icon ${
            animacaoAtiva ? 'animacao-demo-pulso' : ''
          }`}
        >
          <Check size={12} strokeWidth={1.5} />
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-[10px] border-[length:var(--hairline)] border-border bg-canvas px-2.5 py-1.5">
        <span className="truncate text-[10px] text-text-2">
          De dias anteriores
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-2 py-[1px] text-[10px] font-medium text-text">
          <RotateCcw size={10} strokeWidth={1.5} className="text-text-2" />
          Replanejar
        </span>
      </div>
    </div>
  );
}

function DemonstracaoResumoAjustes({
  animacaoAtiva,
}: {
  readonly animacaoAtiva: boolean;
}) {
  return (
    <div aria-hidden="true" className="grid grid-cols-2 gap-1.5">
      {/* Mini card Resumo */}
      <div className="flex min-w-0 flex-col gap-1.5 rounded-[10px] border-[length:var(--hairline)] border-border bg-canvas p-2">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-[11px] font-semibold text-text">
            Resumo
          </span>
          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-pill border border-done-border bg-done-bg px-1.5 py-[1px] text-[10px] font-medium text-done-text tabular-nums">
            <Award size={10} strokeWidth={1.5} className="text-done-icon" />
            75%
          </span>
        </div>
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-medium text-priority-text tabular-nums">
              1º
            </span>
            <span
              className={`h-1.5 flex-1 rounded-pill bg-priority-icon ${
                animacaoAtiva ? 'animacao-demo-pulso' : ''
              }`}
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-text-2 tabular-nums">2º</span>
            <span className="h-1.5 w-2/3 rounded-pill bg-fill-subtle" />
          </div>
        </div>
      </div>

      {/* Mini card Ajustes */}
      <div className="flex min-w-0 flex-col gap-1.5 rounded-[10px] border-[length:var(--hairline)] border-border bg-canvas p-2">
        <div className="flex items-center gap-1">
          <SlidersHorizontal
            size={11}
            strokeWidth={1.5}
            className="shrink-0 text-text-2"
          />
          <span className="truncate text-[11px] font-semibold text-text">
            Ajustes
          </span>
        </div>
        <div className="flex items-center justify-between gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-2 py-0.5">
          <span className="truncate text-[10px] text-text-2">Limite/dia</span>
          <span className="text-[10px] font-semibold text-text tabular-nums">
            4
          </span>
        </div>
      </div>
    </div>
  );
}

export function DemonstracaoPassoComoUsar({
  passo,
  modoAnimacao,
}: DemonstracaoPassoComoUsarProps) {
  const animacaoAtiva = modoAnimacao === 'normal';

  return (
    <div
      role="img"
      aria-label={ROTULOS_ACESSIVEIS[passo]}
      data-animacao={modoAnimacao}
      className="w-full overflow-hidden rounded-row border-[length:var(--hairline)] border-border bg-surface p-2.5"
    >
      {passo === 'mapa-hierarquia' && (
        <DemonstracaoMapaHierarquia animacaoAtiva={animacaoAtiva} />
      )}
      {passo === 'bloqueios-encadeamento' && (
        <DemonstracaoBloqueios animacaoAtiva={animacaoAtiva} />
      )}
      {passo === 'tags-filtros' && (
        <DemonstracaoTagsFiltros animacaoAtiva={animacaoAtiva} />
      )}
      {passo === 'semana' && (
        <DemonstracaoSemana animacaoAtiva={animacaoAtiva} />
      )}
      {passo === 'hoje' && <DemonstracaoHoje animacaoAtiva={animacaoAtiva} />}
      {passo === 'resumo-ajustes' && (
        <DemonstracaoResumoAjustes animacaoAtiva={animacaoAtiva} />
      )}
    </div>
  );
}
