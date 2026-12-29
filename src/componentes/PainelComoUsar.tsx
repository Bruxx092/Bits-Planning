import {
  ArrowUpRight,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  Compass,
  LayoutGrid,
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

export type RotaGuiaComoUsar = '/' | '/mapa' | '/semana' | '/hoje' | '/ajustes';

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
    id: 'mapas-links',
    numero: 1,
    titulo: 'Mapas e links entre mapas',
    descricao:
      'Organize vários mapas com cor e ícone na tela Mapas e alterne rápido pelo seletor no topo. Use Linkar mapa para criar portais de submapas com progresso derivado, abra por duplo clique, botão ou painel e volte pela trilha.',
    rota: '/',
    rotuloAtalho: 'Abrir Mapas',
    Icone: LayoutGrid,
  },
  {
    id: 'mapa-grafo',
    numero: 2,
    titulo: 'Mapa, cores e modo Grafo',
    descricao:
      'Monte sua estrutura de Meta → Objetivo → Tarefa com herança das 8 cores de categoria e progresso automático. Alterne entre Cards | Grafo com paridade de ações, destaque vizinhos ao selecionar, use Reorganizar grafo e opere pelo dock inferior no mobile.',
    rota: '/mapa',
    rotuloAtalho: 'Abrir Mapa',
    Icone: IconeMapa,
  },
  {
    id: 'bloqueios-lote-desfazer',
    numero: 3,
    titulo: 'Bloqueios, seleção em lote e desfazer',
    descricao:
      'Conecte pré-requisitos para destravar etapas ao concluir. Use Shift + arrastar, Ctrl/Shift + clique ou Selecionar vários para priorizar, conectar/desconectar, concluir ou excluir em lote — e desfaça ou refaça ações e movimentos (no Mapa e no Grafo) com Ctrl+Z, Ctrl+Y / Ctrl+Shift+Z ou os botões no topo.',
    rota: '/mapa',
    rotuloAtalho: 'Conectar no Mapa',
    Icone: Link2,
  },
  {
    id: 'tags-filtros',
    numero: 4,
    titulo: 'Tags e filtros',
    descricao:
      'Crie tags com cor em objetivos e tarefas para cruzar frentes transversais; tarefas herdam as tags do objetivo pai. Filtre por tags no Mapa e combine filtros por mapa e por tags na Semana e em Hoje.',
    rota: '/mapa',
    rotuloAtalho: 'Filtrar no Mapa',
    Icone: IconeTag,
  },
  {
    id: 'semana',
    numero: 5,
    titulo: 'Semana unificada',
    descricao:
      'Veja juntas na Semana as tarefas planejadas de todos os mapas, filtre por mapa ou tags, acompanhe a carga diária global, mova entregas entre os dias e ajuste o foco da semana compartilhado.',
    rota: '/semana',
    rotuloAtalho: 'Abrir Semana',
    Icone: CalendarDays,
  },
  {
    id: 'hoje',
    numero: 6,
    titulo: 'Hoje unificado',
    descricao:
      'Em Hoje, siga a Próxima melhor tarefa explicada entre todos os mapas dentro da capacidade diária global, filtre por mapa ou tags e use Replanejar em De dias anteriores.',
    rota: '/hoje',
    rotuloAtalho: 'Abrir Hoje',
    Icone: CalendarCheck2,
  },
  {
    id: 'resumo-ajustes',
    numero: 7,
    titulo: 'Resumo, Ajustes e tema',
    descricao:
      'No Resumo do Mapa consulte o ranking de prioridade e as conquistas. Em Ajustes defina capacidade diária global, tags, animações e o tema Automático, Claro ou Escuro.',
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
  const totalPassos = PASSOS_ROTEIRO.length;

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
      <div className="flex min-h-full flex-col gap-5 p-4 sm:p-5">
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
              ? 'Você está explorando um cenário pronto com dois mapas em memória. Suas alterações aqui não modificam nem apagam seus dados reais.'
              : 'Carregue um cenário pronto com dois mapas conectados por Linkar mapa, objetivos coloridos, tags, bloqueios, tarefas e conquista para testar Grafo, trilha e visão unificada sem alterar seus dados reais.'}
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
            <span className="text-xs text-text-2 tabular-nums">
              {totalPassos} passos
            </span>
          </div>

          <ol
            aria-label={`Roteiro rápido em ${totalPassos} passos`}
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
          Prefere começar do zero? Feche este guia e crie um mapa em Mapas ou
          adicione seu primeiro objetivo. Seus dados ficam salvos apenas neste
          navegador.
        </p>
      </div>
    </PainelLateral>
  );
}
