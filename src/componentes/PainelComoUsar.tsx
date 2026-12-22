import {
  ArrowUpRight,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  Compass,
  Link2,
  ListOrdered,
  LogOut,
  Map as IconeMapa,
  RotateCcw,
  Tag as IconeTag,
} from 'lucide-react';
import { resolverModoAnimacao } from '../dominio/conquistas';
import type { PreferenciaAnimacoes } from '../dominio/tipos';
import {
  DemonstracaoPassoComoUsar,
  type PassoDemonstracaoComoUsar,
} from './DemonstracoesComoUsar';
import { BotaoFecharPainel, PainelLateral } from './PainelLateral';
import { usePrefereMovimentoReduzido } from './usePrefereMovimentoReduzido';

export type RotaGuiaComoUsar = '/' | '/semana' | '/hoje' | '/ajustes';

interface PassoRoteiro {
  readonly id: PassoDemonstracaoComoUsar;
  readonly numero: number;
  readonly titulo: string;
  readonly descricao: string;
  readonly rota: RotaGuiaComoUsar;
  readonly rotuloAtalho: string;
  readonly Icone: typeof IconeMapa;
}

const PASSOS_ROTEIRO: readonly PassoRoteiro[] = [
  {
    id: 'mapa-hierarquia',
    numero: 1,
    titulo: 'Mapa e hierarquia',
    descricao:
      'Monte sua estrutura de Meta → Objetivo → Tarefa no canvas, acompanhe o progresso automático e use Organizar tarefas ou recolha ramos quando quiser.',
    rota: '/',
    rotuloAtalho: 'Abrir Mapa',
    Icone: IconeMapa,
  },
  {
    id: 'bloqueios-encadeamento',
    numero: 2,
    titulo: 'Bloqueios e encadeamento',
    descricao:
      'Conecte um item ao próximo pelo ponto de ligação ou pelo painel lateral para marcar pré-requisitos. Ao concluir o primeiro, o bloqueio sai automaticamente.',
    rota: '/',
    rotuloAtalho: 'Conectar no Mapa',
    Icone: Link2,
  },
  {
    id: 'tags-filtros',
    numero: 3,
    titulo: 'Tags e filtros',
    descricao:
      'Crie tags com cor em objetivos e tarefas para organizar frentes transversais. Ao filtrar no Mapa, na Semana ou em Hoje, tarefas herdam as tags do objetivo pai.',
    rota: '/',
    rotuloAtalho: 'Filtrar no Mapa',
    Icone: IconeTag,
  },
  {
    id: 'semana',
    numero: 4,
    titulo: 'Semana',
    descricao:
      'Tarefas com data planejada aparecem automaticamente na Semana. Acompanhe a carga de cada dia, mova tarefas e ajuste o foco da semana.',
    rota: '/semana',
    rotuloAtalho: 'Abrir Semana',
    Icone: CalendarDays,
  },
  {
    id: 'hoje',
    numero: 5,
    titulo: 'Hoje',
    descricao:
      'Em Hoje, siga a Próxima melhor tarefa explicada, use Replanejar em De dias anteriores e conclua uma tarefa para atualizar o progresso.',
    rota: '/hoje',
    rotuloAtalho: 'Abrir Hoje',
    Icone: CalendarCheck2,
  },
  {
    id: 'resumo-ajustes',
    numero: 6,
    titulo: 'Resumo e Ajustes',
    descricao:
      'No Resumo do Mapa consulte o ranking de prioridade e as conquistas; em Ajustes defina capacidade diária, tema e animações.',
    rota: '/ajustes',
    rotuloAtalho: 'Abrir Ajustes',
    Icone: ListOrdered,
  },
];

export interface PainelComoUsarProps {
  readonly modoExemplo: boolean;
  readonly preferenciaAnimacoes?: PreferenciaAnimacoes;
  readonly aoEntrarModoExemplo: () => void;
  readonly aoResetarModoExemplo: () => void;
  readonly aoSairModoExemplo: () => void;
  readonly aoNavegarPara?: (rota: RotaGuiaComoUsar) => void;
  readonly aoFechar: () => void;
}

export function PainelComoUsar({
  modoExemplo,
  preferenciaAnimacoes = 'normal',
  aoEntrarModoExemplo,
  aoResetarModoExemplo,
  aoSairModoExemplo,
  aoNavegarPara,
  aoFechar,
}: PainelComoUsarProps) {
  const prefereMovimentoReduzido = usePrefereMovimentoReduzido();
  const modoAnimacao = resolverModoAnimacao(
    preferenciaAnimacoes,
    prefereMovimentoReduzido,
  );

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
              : 'Carregue um canvas já montado com meta, objetivos, tags, bloqueios, tarefas e conquista para testar todas as telas sem alterar seus dados reais.'}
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
            <span className="text-xs text-text-2 tabular-nums">6 passos</span>
          </div>

          <ol
            aria-label="Roteiro rápido em 6 passos"
            className="flex flex-col gap-3"
          >
            {PASSOS_ROTEIRO.map(
              ({
                id,
                numero,
                titulo,
                descricao,
                rota,
                rotuloAtalho,
                Icone,
              }) => (
                <li
                  key={id}
                  className="flex min-w-0 flex-col gap-2.5 rounded-row border-[length:var(--hairline)] border-border bg-canvas p-3.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill bg-fill-subtle text-text-2"
                      aria-hidden="true"
                    >
                      <Icone size={15} strokeWidth={1.5} />
                    </span>
                    <p className="min-w-0 text-sm font-semibold tracking-[-0.015em] text-text">
                      <span className="mr-1.5 text-text-2 tabular-nums">
                        {numero}.
                      </span>
                      {titulo}
                    </p>
                  </div>

                  <p className="text-xs leading-relaxed text-text-2">
                    {descricao}
                  </p>

                  <DemonstracaoPassoComoUsar
                    passo={id}
                    modoAnimacao={modoAnimacao}
                  />

                  {aoNavegarPara && (
                    <div className="flex justify-end">
                      <BotaoFecharPainel
                        onClick={() => aoNavegarPara(rota)}
                        className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3.5 py-2 text-xs font-medium text-text transition-colors hover:bg-fill-subtle"
                      >
                        <span>{rotuloAtalho}</span>
                        <ArrowUpRight
                          size={14}
                          strokeWidth={1.5}
                          className="shrink-0 text-text-2"
                          aria-hidden="true"
                        />
                      </BotaoFecharPainel>
                    </div>
                  )}
                </li>
              ),
            )}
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
