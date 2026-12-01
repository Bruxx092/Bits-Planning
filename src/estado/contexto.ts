import { createContext, useContext } from 'react';
import type { MotivoFalhaConexaoTarefa } from '../dominio/mapa';
import type {
  FalhaReplanejamento,
  MotivoFalhaReplanejamento,
} from '../dominio/tarefas';
import type {
  DataLocal,
  DiaDaSemana,
  EstadoApp,
  ImportanciaObjetivo,
  PosicaoMapa,
} from '../dominio/tipos';
import type { PlanoInicialObjetivo } from './reducer';

export type ResultadoDistribuicaoObjetivo =
  | { readonly ok: true }
  | { readonly ok: false; readonly motivo: MotivoFalhaReplanejamento };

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

export interface EntradaCriarObjetivo {
  readonly titulo: string;
  readonly paiId?: string | null;
  readonly importancia?: ImportanciaObjetivo;
  readonly plano: PlanoInicialObjetivo;
  readonly prazo: DataLocal;
  readonly diasAtivos?: readonly DiaDaSemana[];
}

export interface EntradaEditarObjetivo {
  readonly objetivoId: string;
  readonly titulo: string;
  readonly paiId?: string | null;
  readonly importancia?: ImportanciaObjetivo;
  readonly prazo: DataLocal;
  readonly diasAtivos: readonly DiaDaSemana[];
}

export interface ValorAppContext {
  readonly estado: EstadoApp;
  readonly criarObjetivo: (entrada: EntradaCriarObjetivo) => void;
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
  readonly reabrirTarefa: (tarefaId: string) => void;
  readonly criarTarefaLivre: (entrada?: EntradaCriarTarefaLivre) => string;
  readonly editarTituloTarefa: (tarefaId: string, titulo: string) => void;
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
  readonly organizarMapaPorDia: () => void;
  readonly distribuirObjetivo: (
    objetivoId: string,
  ) => ResultadoDistribuicaoObjetivo;
  readonly replanejarTarefasAtrasadas: () => ResultadoReplanejarAtrasadas;
  readonly atualizarLimiteDiarioTarefas: (limiteDiarioTarefas: number) => void;
}

export const AppContext = createContext<ValorAppContext | null>(null);

export function useAppEstado(): ValorAppContext {
  const contexto = useContext(AppContext);
  if (!contexto) {
    throw new Error('useAppEstado deve ser usado dentro de <AppProvider>.');
  }

  return contexto;
}
