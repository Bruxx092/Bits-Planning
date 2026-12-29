import {
  ArrowUpRight,
  Award,
  CalendarDays,
  Check,
  ChevronRight,
  Flag,
  LayoutGrid,
  Lock,
  Monitor,
  Moon,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  SquareCheck,
  Sun,
  Tag as IconeTag,
  Target,
  Undo2,
  Unlock,
  Waypoints,
} from 'lucide-react';
import type { PreferenciaAnimacoes } from '../dominio/tipos';

export type PassoDemonstracaoComoUsar =
  | 'mapas-links'
  | 'mapa-grafo'
  | 'bloqueios-lote-desfazer'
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
    'mapas-links':
      'Demonstração visual de múltiplos mapas organizados por cor e ícone, nó Linkar mapa com progresso derivado e trilha de navegação',
    'mapa-grafo':
      'Demonstração visual da hierarquia Meta → Objetivo → Tarefa com cores herdadas e alternador para o modo Grafo com destaque de vizinhança',
    'bloqueios-lote-desfazer':
      'Demonstração visual de bloqueio e encadeamento, seleção em lote de vários itens e histórico de desfazer e refazer',
    'tags-filtros':
      'Demonstração visual de tags e filtros combinados por mapa e tag destacando os itens correspondentes e esmaecendo os demais',
    semana:
      'Demonstração visual da tela Semana unificada mostrando tarefas de múltiplos mapas distribuídas pelos dias e o foco da semana',
    hoje:
      'Demonstração visual da tela Hoje unificada destacando a Próxima melhor tarefa explicada com origem do mapa e o replanejamento de pendências',
    'resumo-ajustes':
      'Demonstração visual de Resumo, Ajustes e tema com ranking de prioridade, marco de conquista, limite diário e seletor Automático, Claro e Escuro',
  };

function DemonstracaoMapasLinks({
  animacaoAtiva,
}: {
  readonly animacaoAtiva: boolean;
}) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2">
      {/* Mini trilha de navegação (breadcrumb) */}
      <div className="flex items-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-2 py-1 text-[10px] text-text-2">
        <LayoutGrid size={10} strokeWidth={1.5} className="shrink-0" />
        <span className="truncate">Mapas</span>
        <ChevronRight size={10} strokeWidth={1.5} className="shrink-0" />
        <span className="truncate font-medium text-text">Principal</span>
        <ChevronRight size={10} strokeWidth={1.5} className="shrink-0" />
        <span className="truncate font-medium text-cat-violeta-text">
          Submapa
        </span>
      </div>

      {/* Dois mapas + nó portal Linkar mapa */}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="relative flex min-w-0 flex-col gap-1.5 overflow-hidden rounded-[10px] border-[length:var(--hairline)] border-border bg-canvas px-2.5 pt-2 pb-1.5">
          <span className="absolute inset-x-0 top-0 h-[3px] bg-cat-indigo-icon" />
          <div className="flex items-center justify-between gap-1">
            <span className="truncate text-[11px] font-semibold text-text">
              Mapa principal
            </span>
            <span className="shrink-0 text-[10px] font-medium text-cat-indigo-text tabular-nums">
              60%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-pill bg-fill-subtle">
            <div className="h-full w-3/5 rounded-pill bg-cat-indigo-icon" />
          </div>
        </div>

        <div
          className={`relative flex min-w-0 flex-col gap-1.5 overflow-hidden rounded-[10px] border border-cat-violeta-border bg-canvas px-2.5 pt-2 pb-1.5 ${
            animacaoAtiva ? 'animacao-demo-destaque' : ''
          }`}
        >
          <span className="absolute inset-x-0 top-0 h-[3px] bg-cat-violeta-icon" />
          <div className="flex items-center justify-between gap-1">
            <span className="inline-flex min-w-0 items-center gap-1 truncate text-[11px] font-semibold text-text">
              <ArrowUpRight
                size={11}
                strokeWidth={1.5}
                className="shrink-0 text-cat-violeta-icon"
              />
              <span className="truncate">Linkar mapa</span>
            </span>
            <span className="shrink-0 text-[10px] font-medium text-cat-violeta-text tabular-nums">
              33%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-pill bg-fill-subtle">
            <div
              className={`h-full w-1/3 rounded-pill bg-cat-violeta-icon ${
                animacaoAtiva ? 'animacao-demo-pulso' : ''
              }`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function DemonstracaoMapaGrafo({
  animacaoAtiva,
}: {
  readonly animacaoAtiva: boolean;
}) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2">
      {/* Mini alternador Cards | Grafo */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-0.5 rounded-pill border-[length:var(--hairline)] border-border bg-canvas p-0.5">
          <span className="rounded-pill px-2 py-[1px] text-[10px] font-medium text-text-2">
            Cards
          </span>
          <span className="inline-flex items-center gap-1 rounded-pill bg-fill-subtle px-2 py-[1px] text-[10px] font-semibold text-text">
            <Waypoints size={10} strokeWidth={1.5} />
            Grafo
          </span>
        </div>
        <span className="truncate text-[10px] text-text-2">
          Cor herdada + vizinhança
        </span>
      </div>

      {/* Cards (hierarquia com cor) + Constelação (Grafo) lado a lado */}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="relative overflow-hidden rounded-[10px] border-[length:var(--hairline)] border-border bg-canvas px-2 pt-2 pb-1.5">
            <span className="absolute inset-x-0 top-0 h-[3px] bg-cat-indigo-icon" />
            <div className="flex items-center justify-between gap-1">
              <div className="flex min-w-0 items-center gap-1">
                <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-pill bg-cat-indigo-bg text-cat-indigo-icon">
                  <Target size={10} strokeWidth={1.5} />
                </span>
                <span className="truncate text-[10px] font-semibold text-text">
                  Meta · Objetivo
                </span>
              </div>
              <span className="shrink-0 text-[10px] font-medium text-cat-indigo-text tabular-nums">
                50%
              </span>
            </div>
            <div className="mt-1 h-1 w-full overflow-hidden rounded-pill bg-fill-subtle">
              <div
                className={`h-full w-1/2 rounded-pill bg-cat-indigo-icon ${
                  animacaoAtiva ? 'animacao-demo-pulso' : ''
                }`}
              />
            </div>
          </div>

          <div className="relative flex min-w-0 items-center justify-between gap-1 overflow-hidden rounded-[8px] border-[length:var(--hairline)] border-border bg-canvas py-1 pr-1.5 pl-2">
            <span className="absolute inset-y-0 left-0 w-[3px] bg-cat-indigo-icon" />
            <span className="truncate text-[10px] text-text-2">Tarefa 1</span>
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-pill border border-done-border bg-done-bg px-1.5 py-[1px] text-[10px] font-medium text-done-text">
              <Check size={9} strokeWidth={1.5} className="text-done-icon" />
              Feita
            </span>
          </div>
        </div>

        {/* Mini grafo constelação com nó focado e vizinhos */}
        <div className="flex min-w-0 items-center justify-center rounded-[10px] border-[length:var(--hairline)] border-border bg-canvas p-1.5">
          <svg
            viewBox="0 0 112 62"
            className="h-[62px] w-full overflow-visible"
            fill="none"
          >
            <line
              x1="52"
              y1="30"
              x2="22"
              y2="16"
              stroke="var(--cat-indigo-icon)"
              strokeWidth="1.5"
              strokeDasharray={animacaoAtiva ? '4 4' : undefined}
              className={animacaoAtiva ? 'animacao-demo-fluxo' : undefined}
            />
            <line
              x1="52"
              y1="30"
              x2="86"
              y2="20"
              stroke="var(--cat-indigo-icon)"
              strokeWidth="1.5"
            />
            <line
              x1="52"
              y1="30"
              x2="74"
              y2="50"
              stroke="var(--cat-violeta-icon)"
              strokeWidth="1.5"
            />
            <line
              x1="86"
              y1="20"
              x2="102"
              y2="46"
              stroke="var(--border)"
              strokeWidth="1.2"
              opacity="0.5"
            />
            {/* Halo de seleção */}
            <circle
              cx="52"
              cy="30"
              r="11"
              fill="var(--focus-halo)"
              className={
                animacaoAtiva
                  ? 'origin-center [transform-box:fill-box] animacao-demo-pulso'
                  : undefined
              }
            />
            <circle
              cx="52"
              cy="30"
              r="6.5"
              fill="var(--surface)"
              stroke="var(--focus)"
              strokeWidth="2"
            />
            {/* Vizinhos diretos destacados */}
            <circle cx="22" cy="16" r="5" fill="var(--cat-indigo-icon)" />
            <circle cx="86" cy="20" r="4.5" fill="var(--done-icon)" />
            <circle cx="74" cy="50" r="4.5" fill="var(--cat-violeta-icon)" />
            {/* Nó distante esmaecido */}
            <circle
              cx="102"
              cy="46"
              r="3.5"
              fill="var(--border)"
              opacity="0.5"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}

function DemonstracaoBloqueiosLoteDesfazer({
  animacaoAtiva,
}: {
  readonly animacaoAtiva: boolean;
}) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-1.5">
      {/* Encadeamento de bloqueio -> liberação */}
      <div className="flex items-center justify-between gap-1.5 rounded-[10px] border-[length:var(--hairline)] border-border bg-canvas px-2 py-1.5">
        <span className="inline-flex min-w-0 items-center gap-1 text-[10px] text-text-2">
          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-pill bg-done-bg text-done-icon">
            <Check size={9} strokeWidth={1.5} />
          </span>
          <span className="truncate">Etapa 1</span>
        </span>

        <svg
          viewBox="0 0 28 12"
          className="h-3 w-7 shrink-0 overflow-visible"
          fill="none"
        >
          <path
            d="M 2 6 H 23"
            stroke="var(--done-icon)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            strokeLinecap="round"
            className={animacaoAtiva ? 'animacao-demo-fluxo' : undefined}
          />
          <path
            d="M 20 3 L 24 6 L 20 9"
            stroke="var(--done-icon)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        <div
          className={`flex shrink-0 items-center gap-1 rounded-pill px-1 py-0.5 ${
            animacaoAtiva ? 'animacao-demo-destaque-concluido' : ''
          }`}
        >
          <span className="inline-flex items-center gap-0.5 rounded-pill border border-border bg-fill-subtle px-1.5 py-[1px] text-[10px] text-text line-through">
            <Lock size={9} strokeWidth={1.5} className="text-text-2" />
            Bloq.
          </span>
          <span className="inline-flex items-center gap-0.5 rounded-pill border border-done-border bg-done-bg px-1.5 py-[1px] text-[10px] font-medium text-done-text">
            <Unlock size={9} strokeWidth={1.5} className="text-done-icon" />
            Livre
          </span>
        </div>
      </div>

      {/* Seleção em lote + Desfazer/Refazer */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-[10px] border border-focus bg-canvas px-2 py-1.5">
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-text">
          <SquareCheck
            size={11}
            strokeWidth={1.5}
            className="shrink-0 text-focus"
          />
          2 selecionados
        </span>

        <div className="flex items-center gap-1">
          <span className="inline-flex items-center gap-0.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-1.5 py-[1px] text-[10px] font-medium text-text">
            <Undo2 size={10} strokeWidth={1.5} className="text-text-2" />
            Ctrl+Z
          </span>
          <span className="inline-flex items-center gap-0.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-1.5 py-[1px] text-[10px] font-medium text-text">
            <Redo2 size={10} strokeWidth={1.5} className="text-text-2" />
            Ctrl+Y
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
      {/* Mini barra de filtro por mapa + tags */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-[10px] border-[length:var(--hairline)] border-border bg-canvas px-2 py-1">
        <span className="inline-flex items-center gap-1 rounded-pill bg-fill-subtle px-2 py-[1px] text-[10px] font-medium text-text">
          Todos os mapas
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
    { rotulo: 'Seg', itens: 2, destaque: false, segundoMapa: true },
    { rotulo: 'Ter', itens: 1, destaque: false, segundoMapa: false },
    { rotulo: 'Qua', itens: 2, destaque: false, segundoMapa: true },
    { rotulo: 'Qui', itens: 2, destaque: true, segundoMapa: true },
  ] as const;

  return (
    <div aria-hidden="true" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 rounded-[10px] border-[length:var(--hairline)] border-border bg-canvas px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <CalendarDays
            size={12}
            strokeWidth={1.5}
            className="shrink-0 text-cat-indigo-icon"
          />
          <span className="truncate text-[11px] font-medium text-text">
            Foco da semana
          </span>
        </div>
        <span className="shrink-0 rounded-pill border border-border bg-fill-subtle px-2 py-[1px] text-[10px] font-medium text-text">
          Todos os mapas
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
              <span className="h-1.5 w-full rounded-pill bg-cat-indigo-icon" />
              {dia.segundoMapa ? (
                <span className="h-1.5 w-3/4 rounded-pill bg-cat-violeta-icon" />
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
          <div className="flex flex-wrap items-center gap-1">
            <span className="inline-flex items-center gap-1 rounded-pill border border-priority-border bg-priority-bg px-2 py-[1px] text-[10px] font-medium text-priority-text">
              <Flag
                size={10}
                strokeWidth={1.5}
                className="text-priority-icon"
              />
              Próxima melhor
            </span>
            <span className="inline-flex items-center gap-1 rounded-pill border border-cat-indigo-border bg-cat-indigo-bg px-1.5 py-[1px] text-[10px] font-medium text-cat-indigo-text">
              Mapa principal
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

      {/* Mini card Ajustes + seletor de tema */}
      <div className="flex min-w-0 flex-col gap-1.5 rounded-[10px] border-[length:var(--hairline)] border-border bg-canvas p-2">
        <div className="flex items-center justify-between gap-1">
          <div className="flex min-w-0 items-center gap-1">
            <SlidersHorizontal
              size={11}
              strokeWidth={1.5}
              className="shrink-0 text-text-2"
            />
            <span className="truncate text-[11px] font-semibold text-text">
              Ajustes
            </span>
          </div>
          <span className="shrink-0 text-[10px] font-semibold text-text tabular-nums">
            4/dia
          </span>
        </div>
        <div className="flex items-center justify-between gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-surface p-0.5">
          <span className="inline-flex flex-1 items-center justify-center rounded-pill bg-fill-subtle py-0.5 text-text">
            <Monitor size={10} strokeWidth={1.5} />
          </span>
          <span className="inline-flex flex-1 items-center justify-center rounded-pill py-0.5 text-text-2">
            <Sun size={10} strokeWidth={1.5} />
          </span>
          <span className="inline-flex flex-1 items-center justify-center rounded-pill py-0.5 text-text-2">
            <Moon size={10} strokeWidth={1.5} />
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
      {passo === 'mapas-links' && (
        <DemonstracaoMapasLinks animacaoAtiva={animacaoAtiva} />
      )}
      {passo === 'mapa-grafo' && (
        <DemonstracaoMapaGrafo animacaoAtiva={animacaoAtiva} />
      )}
      {passo === 'bloqueios-lote-desfazer' && (
        <DemonstracaoBloqueiosLoteDesfazer animacaoAtiva={animacaoAtiva} />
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
