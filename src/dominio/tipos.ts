export type DataLocal = string; // 'YYYY-MM-DD' em horário local

export type DiaDaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = domingo ... 6 = sábado

export interface PosicaoMapa {
  readonly x: number;
  readonly y: number;
}

export type StatusObjetivo = 'ativo' | 'pausado' | 'concluido';

export type NivelPrioridade = 'baixa' | 'media' | 'alta';

export type CorCategoria =
  | 'indigo'
  | 'violeta'
  | 'rosa'
  | 'coral'
  | 'amarelo'
  | 'esmeralda'
  | 'ciano'
  | 'ardosia';

export interface Tag {
  readonly id: string;
  readonly nome: string;
  readonly cor: CorCategoria | null;
}

export interface Objetivo {
  readonly id: string;
  readonly titulo: string;
  readonly paiId: string | null;
  readonly bloqueadoPorIds: readonly string[];
  readonly prioridade: NivelPrioridade;
  readonly cor: CorCategoria | null;
  readonly tagIds: readonly string[];
  readonly recompensa: string | null;
  readonly link: string | null;
  readonly iconeDataUrl: string | null;
  readonly nomeUnidade: string | null;
  readonly primeiraUnidade: number | null;
  readonly ultimaUnidade: number | null;
  readonly tarefasPorUnidade: number;
  readonly prazo: DataLocal;
  readonly diasAtivos: readonly DiaDaSemana[];
  readonly status: StatusObjetivo;
  readonly criadoEm: string;
}

export type StatusTarefa = 'pendente' | 'feita';

export interface Tarefa {
  readonly id: string;
  readonly objetivoId: string | null;
  readonly bloqueadaPorIds: readonly string[];
  readonly unidade: number | null;
  readonly parte: number | null;
  readonly titulo: string;
  readonly dataPlanejada: DataLocal | null;
  readonly prioridade: NivelPrioridade;
  readonly tagIds: readonly string[];
  readonly link: string | null;
  readonly iconeDataUrl: string | null;
  readonly status: StatusTarefa;
  readonly concluidaEm: string | null;
}

export type MarcoConquista = 25 | 50 | 75 | 100;

export type TipoConquista = 'marco' | 'objetivo';

export interface Conquista {
  readonly id: string;
  readonly tipo: TipoConquista;
  readonly objetivoId: string;
  readonly marco: MarcoConquista;
  readonly em: DataLocal;
  readonly reflexao: string | null;
}

export type PreferenciaAnimacoes = 'normal' | 'reduzida' | 'desligada';

export type PreferenciaTema = 'sistema' | 'claro' | 'escuro';

export interface Configuracoes {
  readonly limiteDiarioTarefas: number;
  readonly animacoes: PreferenciaAnimacoes;
  readonly tema: PreferenciaTema;
}

export type DirecaoLayoutMapa =
  | 'direita'
  | 'abaixo'
  | 'esquerda'
  | 'acima'
  | 'grade';

export interface MapaEstado {
  readonly posicoes: Readonly<Record<string, PosicaoMapa>>;
  readonly direcoes?: Readonly<Record<string, DirecaoLayoutMapa>>;
  readonly recolhidos?: readonly string[];
}

export interface FocoSemanal {
  readonly objetivoId: string | null;
  readonly texto: string | null;
}

export type IconeMapa =
  | 'trabalho'
  | 'estudos'
  | 'pessoal'
  | 'codigo'
  | 'saude'
  | 'financas'
  | 'foguete'
  | 'formatura'
  | 'criativo'
  | 'treino'
  | 'bussola';

export interface LinkMapa {
  readonly id: string;
  readonly mapaDestinoId: string;
  readonly objetivoId: string | null;
  readonly rotulo: string | null;
}

export interface ConteudoMapa {
  readonly objetivos: readonly Objetivo[];
  readonly tarefas: readonly Tarefa[];
  readonly linksMapas: readonly LinkMapa[];
  readonly mapa: MapaEstado;
  readonly conquistas: readonly Conquista[];
}

export interface MapaPlanejamento extends ConteudoMapa {
  readonly id: string;
  readonly titulo: string;
  readonly descricao: string | null;
  readonly cor: CorCategoria | null;
  readonly icone: IconeMapa | null;
  readonly criadoEm: string;
  readonly atualizadoEm: string;
}

export interface EstadoApp {
  readonly versao: 1;
  readonly mapas: readonly MapaPlanejamento[];
  readonly mapaAtivoId: string | null;
  readonly focosSemanais: Readonly<Record<DataLocal, FocoSemanal>>;
  readonly tags: readonly Tag[];
  readonly configuracoes: Configuracoes;
}
