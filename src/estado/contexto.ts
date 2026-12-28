import { createContext, useContext } from 'react';
import type { ResumoConquista } from '../dominio/conquistas';
import type { ViolacaoLimiteDiario } from '../dominio/limiteDiario';
import type {
  MotivoFalhaLinkMapa,
  MotivoRotuloLinkMapaInvalido,
} from '../dominio/linksMapas';
import type { MotivoFalhaConexaoTarefa } from '../dominio/mapa';
import type {
  MotivoDescricaoMapaInvalida,
  MotivoTituloMapaInvalido,
} from '../dominio/mapas';
import type {
  FalhaReplanejamento,
  MotivoFalhaReplanejamento,
} from '../dominio/tarefas';
import type { MotivoNomeTagInvalido } from '../dominio/tags';
import type {
  ConteudoMapa,
  CorCategoria,
  DataLocal,
  DiaDaSemana,
  DirecaoLayoutMapa,
  EstadoApp,
  IconeMapa,
  MapaPlanejamento,
  NivelPrioridade,
  PosicaoMapa,
  PreferenciaAnimacoes,
  PreferenciaTema,
  Tag,
} from '../dominio/tipos';
import type { PlanoInicialObjetivo } from './reducer';

export type ResultadoDistribuicaoObjetivo =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly motivo: MotivoFalhaReplanejamento;
      readonly violacoesLimite?: readonly ViolacaoLimiteDiario[];
    };

export type ResultadoCriarObjetivo = ResultadoDistribuicaoObjetivo;

export type ResultadoAgendamentoTarefa =
  | { readonly ok: true }
  | { readonly ok: false; readonly motivo: 'DATA_INVALIDA' }
  | {
      readonly ok: false;
      readonly motivo: 'LIMITE_DIARIO_EXCEDIDO';
      readonly violacoesLimite: readonly ViolacaoLimiteDiario[];
    };

export type ResultadoConexaoTarefa =
  | { readonly ok: true }
  | { readonly ok: false; readonly motivo: MotivoFalhaConexaoTarefa };

export interface EntradaCriarTarefaLivre {
  readonly titulo?: string;
  readonly posicao?: PosicaoMapa;
}

export interface ResultadoReplanejarAtrasadas {
  readonly replanejados: readonly string[];
  readonly falhas: readonly FalhaReplanejamento[];
}

export type MotivoFalhaHierarquiaObjetivo =
  | 'CICLO_HIERARQUIA'
  | 'OBJETIVO_NAO_ENCONTRADO';

export type ResultadoHierarquiaObjetivo =
  | { readonly ok: true }
  | { readonly ok: false; readonly motivo: MotivoFalhaHierarquiaObjetivo };

export type MotivoFalhaBloqueio =
  | 'CICLO_DEPENDENCIA'
  | 'ITEM_NAO_ENCONTRADO';

export type ResultadoBloqueio =
  | { readonly ok: true }
  | { readonly ok: false; readonly motivo: MotivoFalhaBloqueio };

export type ResultadoCriarTag =
  | { readonly ok: true; readonly tag: Tag; readonly criada: boolean }
  | { readonly ok: false; readonly motivo: MotivoNomeTagInvalido };

export type ResultadoAtualizarTag =
  | { readonly ok: true; readonly tag: Tag }
  | {
      readonly ok: false;
      readonly motivo: MotivoNomeTagInvalido | 'DUPLICADA' | 'NAO_ENCONTRADA';
    };

export interface EntradaCriarMapa {
  readonly titulo: string;
  readonly descricao?: string | null;
  readonly cor?: CorCategoria | null;
  readonly icone?: IconeMapa | null;
  readonly ativar?: boolean;
}

export interface EntradaAtualizarMapa {
  readonly mapaId: string;
  readonly titulo: string;
  readonly descricao?: string | null;
  readonly cor?: CorCategoria | null;
  readonly icone?: IconeMapa | null;
}

export type MotivoErroMapa =
  | MotivoTituloMapaInvalido
  | MotivoDescricaoMapaInvalida
  | 'NAO_ENCONTRADO';

export type ResultadoCriarMapa =
  | { readonly ok: true; readonly mapaId: string }
  | { readonly ok: false; readonly motivo: MotivoTituloMapaInvalido | MotivoDescricaoMapaInvalida };

export type ResultadoAtualizarMapa =
  | { readonly ok: true }
  | { readonly ok: false; readonly motivo: MotivoErroMapa };

export interface EntradaAdicionarLinkMapa {
  readonly mapaDestinoId: string;
  readonly objetivoId?: string | null;
  readonly rotulo?: string | null;
  readonly posicao?: PosicaoMapa;
  readonly mapaOrigemId?: string;
}

export type MotivoErroLinkMapa =
  | MotivoFalhaLinkMapa
  | MotivoRotuloLinkMapaInvalido;

export type ResultadoAdicionarLinkMapa =
  | { readonly ok: true; readonly linkId: string }
  | { readonly ok: false; readonly motivo: MotivoErroLinkMapa };

export interface EntradaCriarELinkarMapa {
  readonly titulo: string;
  readonly descricao?: string | null;
  readonly cor?: CorCategoria | null;
  readonly icone?: IconeMapa | null;
  readonly objetivoId?: string | null;
  readonly rotulo?: string | null;
  readonly posicao?: PosicaoMapa;
  readonly mapaOrigemId?: string;
}

export type ResultadoCriarELinkarMapa =
  | { readonly ok: true; readonly mapaId: string; readonly linkId: string }
  | {
      readonly ok: false;
      readonly motivo:
        | MotivoTituloMapaInvalido
        | MotivoDescricaoMapaInvalida
        | MotivoErroLinkMapa;
    };

export interface EntradaAtualizarLinkMapa {
  readonly linkId: string;
  readonly mapaDestinoId?: string;
  readonly objetivoId?: string | null;
  readonly rotulo?: string | null;
  readonly mapaOrigemId?: string;
}

export type ResultadoAtualizarLinkMapa =
  | { readonly ok: true }
  | { readonly ok: false; readonly motivo: MotivoErroLinkMapa | 'LINK_NAO_ENCONTRADO' };

export interface EntradaCriarObjetivo {
  readonly titulo: string;
  readonly paiId?: string | null;
  readonly prioridade?: NivelPrioridade;
  readonly cor?: CorCategoria | null;
  readonly tagIds?: readonly string[];
  readonly recompensa?: string | null;
  readonly link?: string | null;
  readonly iconeDataUrl?: string | null;
  readonly plano: PlanoInicialObjetivo;
  readonly prazo: DataLocal;
  readonly diasAtivos?: readonly DiaDaSemana[];
}

export interface EntradaEditarObjetivo {
  readonly objetivoId: string;
  readonly titulo: string;
  readonly paiId?: string | null;
  readonly prioridade?: NivelPrioridade;
  readonly cor?: CorCategoria | null;
  readonly tagIds?: readonly string[];
  readonly recompensa?: string | null;
  readonly link?: string | null;
  readonly iconeDataUrl?: string | null;
  readonly prazo: DataLocal;
  readonly diasAtivos: readonly DiaDaSemana[];
}

export interface FeedbackTarefaConcluida {
  readonly id: string;
  readonly quantidadeConcluida: number;
  readonly feitasHoje: number;
  readonly totalHoje: number;
}

export interface FeedbackMarcoAtingido {
  readonly id: string;
  readonly objetivoId: string;
  readonly tituloObjetivo: string;
  readonly marco: 25 | 50 | 75;
  readonly percentualAtual: number;
}

export interface FeedbackCelebracaoObjetivo {
  readonly conquistaId: string;
  readonly objetivoId: string;
  readonly tituloObjetivo: string;
  readonly ehMeta: boolean;
  readonly recompensa: string | null;
  readonly resumo: ResumoConquista;
}

export interface FeedbackAtivo {
  readonly avisoTarefa: FeedbackTarefaConcluida | null;
  readonly marcos: readonly FeedbackMarcoAtingido[];
  readonly celebracoes: readonly FeedbackCelebracaoObjetivo[];
}

export interface FeedbackHistorico {
  readonly id: string;
  readonly tipo: 'desfazer' | 'refazer';
  readonly mensagem: string;
}

export interface ValorAppContext {
  readonly estado: EstadoApp;
  readonly mapaAtivo: MapaPlanejamento | null;
  readonly conteudoMapaAtivo: ConteudoMapa;
  readonly modoExemplo: boolean;
  readonly versaoSessao: number;
  readonly revisaoHistorico: number;
  readonly feedback: FeedbackAtivo;
  readonly podeDesfazer: boolean;
  readonly podeRefazer: boolean;
  readonly avisoHistorico: FeedbackHistorico | null;
  readonly erroArmazenamento: string | null;
  readonly dispensarErroArmazenamento: () => void;
  readonly entrarModoExemplo: () => void;
  readonly resetarModoExemplo: () => void;
  readonly sairModoExemplo: () => void;
  readonly desfazer: () => void;
  readonly refazer: () => void;
  readonly dispensarAvisoHistorico: () => void;
  readonly criarMapa: (entrada: EntradaCriarMapa) => ResultadoCriarMapa;
  readonly atualizarMapa: (entrada: EntradaAtualizarMapa) => ResultadoAtualizarMapa;
  readonly excluirMapa: (mapaId: string) => void;
  readonly selecionarMapa: (mapaId: string) => void;
  readonly adicionarLinkMapa: (
    entrada: EntradaAdicionarLinkMapa,
  ) => ResultadoAdicionarLinkMapa;
  readonly criarELinkarMapa: (
    entrada: EntradaCriarELinkarMapa,
  ) => ResultadoCriarELinkarMapa;
  readonly atualizarLinkMapa: (
    entrada: EntradaAtualizarLinkMapa,
  ) => ResultadoAtualizarLinkMapa;
  readonly removerLinksMapas: (
    linkIds: readonly string[],
    mapaOrigemId?: string,
  ) => void;
  readonly criarObjetivo: (entrada: EntradaCriarObjetivo) => ResultadoCriarObjetivo;
  readonly editarObjetivo: (entrada: EntradaEditarObjetivo) => void;
  readonly definirPaiObjetivo: (
    objetivoId: string,
    paiId: string | null,
  ) => ResultadoHierarquiaObjetivo;
  readonly pausarObjetivo: (objetivoId: string) => void;
  readonly retomarObjetivo: (objetivoId: string) => void;
  readonly concluirObjetivo: (objetivoId: string) => void;
  readonly excluirObjetivo: (objetivoId: string) => void;
  readonly concluirTarefa: (tarefaId: string) => void;
  readonly concluirTarefas: (tarefaIds: readonly string[]) => void;
  readonly excluirTarefas: (tarefaIds: readonly string[]) => void;
  readonly excluirItensEmLote: (
    objetivoIds: readonly string[],
    tarefaIds: readonly string[],
    linkMapaIds?: readonly string[],
  ) => void;
  readonly reabrirTarefa: (tarefaId: string) => void;
  readonly criarTarefaLivre: (entrada?: EntradaCriarTarefaLivre) => string;
  readonly criarTarefaNoObjetivo: (
    objetivoId: string,
    titulo?: string,
  ) => string;
  readonly editarTituloTarefa: (tarefaId: string, titulo: string) => void;
  readonly definirLinkTarefa: (tarefaId: string, link: string | null) => void;
  readonly definirDataPlanejadaTarefa: (
    tarefaId: string,
    dataPlanejada: DataLocal | null,
  ) => ResultadoAgendamentoTarefa;
  readonly definirIconeTarefa: (
    tarefaId: string,
    iconeDataUrl: string | null,
  ) => void;
  readonly definirPrioridadeTarefa: (
    tarefaId: string,
    prioridade: NivelPrioridade,
  ) => void;
  readonly definirPrioridadeTarefas: (
    tarefaIds: readonly string[],
    prioridade: NivelPrioridade,
  ) => void;
  readonly conectarTarefaAoObjetivo: (
    tarefaId: string,
    objetivoId: string,
  ) => ResultadoConexaoTarefa;
  readonly conectarTarefasAoObjetivo: (
    tarefaIds: readonly string[],
    objetivoId: string,
  ) => ResultadoConexaoTarefa;
  readonly desconectarTarefaDoObjetivo: (
    tarefaId: string,
  ) => ResultadoConexaoTarefa;
  readonly desconectarTarefasDoObjetivo: (
    tarefaIds: readonly string[],
  ) => ResultadoConexaoTarefa;
  readonly moverNo: (chaveNo: string, posicao: PosicaoMapa) => void;
  readonly moverNos: (posicoes: Readonly<Record<string, PosicaoMapa>>) => void;
  readonly posicoesGrafoMapaAtivo: Readonly<Record<string, PosicaoMapa>>;
  readonly moverNosNoGrafo: (
    posicoes: Readonly<Record<string, PosicaoMapa>>,
    opcoes?: { readonly registrarNoHistorico?: boolean },
  ) => void;
  readonly reorganizarGrafo: () => void;
  readonly organizarMapaPorDia: () => void;
  readonly organizarObjetivoNoMapa: (
    objetivoId: string,
    direcao?: DirecaoLayoutMapa,
  ) => void;
  readonly organizarSelecaoNoMapa: (
    chavesSelecionadas: readonly string[],
    direcao: DirecaoLayoutMapa,
  ) => void;
  readonly alternarRecolhimentoObjetivo: (objetivoId: string) => void;
  readonly expandirObjetivosNoMapa: (objetivoIds: readonly string[]) => void;
  readonly distribuirObjetivo: (
    objetivoId: string,
  ) => ResultadoDistribuicaoObjetivo;
  readonly replanejarTarefasAtrasadas: (
    escopoMapaId?: string | null,
  ) => ResultadoReplanejarAtrasadas;
  readonly atualizarLimiteDiarioTarefas: (limiteDiarioTarefas: number) => void;
  readonly atualizarAnimacoes: (animacoes: PreferenciaAnimacoes) => void;
  readonly atualizarTema: (tema: PreferenciaTema) => void;
  readonly salvarReflexaoConquista: (
    conquistaId: string,
    reflexao: string | null,
  ) => void;
  readonly definirFocoSemanal: (
    inicioSemana: DataLocal,
    objetivoId: string | null,
    texto: string | null,
  ) => void;
  readonly limparFocoSemanal: (inicioSemana: DataLocal) => void;
  readonly adicionarBloqueioTarefa: (
    tarefaId: string,
    preRequisitoId: string,
  ) => ResultadoBloqueio;
  readonly removerBloqueioTarefa: (
    tarefaId: string,
    preRequisitoId: string,
  ) => void;
  readonly adicionarBloqueioObjetivo: (
    objetivoId: string,
    preRequisitoId: string,
  ) => ResultadoBloqueio;
  readonly removerBloqueioObjetivo: (
    objetivoId: string,
    preRequisitoId: string,
  ) => void;
  readonly encadearTarefasDoObjetivo: (objetivoId: string) => void;
  readonly limparEncadeamentoDoObjetivo: (objetivoId: string) => void;
  readonly criarTag: (
    nome: string,
    cor: CorCategoria | null,
  ) => ResultadoCriarTag;
  readonly atualizarTag: (
    tagId: string,
    nome: string,
    cor: CorCategoria | null,
  ) => ResultadoAtualizarTag;
  readonly excluirTag: (tagId: string) => void;
  readonly definirTagsTarefa: (
    tarefaId: string,
    tagIds: readonly string[],
  ) => void;
  readonly dispensarAvisoTarefa: () => void;
  readonly dispensarMarco: (id?: string) => void;
  readonly dispensarCelebracao: (conquistaId?: string) => void;
}

export const AppContext = createContext<ValorAppContext | null>(null);

export function useAppEstado(): ValorAppContext {
  const contexto = useContext(AppContext);
  if (!contexto) {
    throw new Error('useAppEstado deve ser usado dentro de <AppProvider>.');
  }

  return contexto;
}
