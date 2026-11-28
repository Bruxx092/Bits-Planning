import { createContext, useContext } from 'react';
import type {
  DataLocal,
  DiaDaSemana,
  EstadoApp,
  PosicaoMapa,
} from '../dominio/tipos';
import type { PlanoInicialObjetivo } from './reducer';

export interface EntradaCriarObjetivo {
  readonly titulo: string;
  readonly plano: PlanoInicialObjetivo;
  readonly prazo: DataLocal;
  readonly diasAtivos?: readonly DiaDaSemana[];
}

export interface EntradaEditarObjetivo {
  readonly objetivoId: string;
  readonly titulo: string;
  readonly prazo: DataLocal;
  readonly diasAtivos: readonly DiaDaSemana[];
}

export interface ValorAppContext {
  readonly estado: EstadoApp;
  readonly criarObjetivo: (entrada: EntradaCriarObjetivo) => void;
  readonly editarObjetivo: (entrada: EntradaEditarObjetivo) => void;
  readonly pausarObjetivo: (objetivoId: string) => void;
  readonly retomarObjetivo: (objetivoId: string) => void;
  readonly concluirObjetivo: (objetivoId: string) => void;
  readonly excluirObjetivo: (objetivoId: string) => void;
  readonly concluirTarefa: (tarefaId: string) => void;
  readonly reabrirTarefa: (tarefaId: string) => void;
  readonly moverNo: (chaveNo: string, posicao: PosicaoMapa) => void;
  readonly organizarMapaPorDia: () => void;
}

export const AppContext = createContext<ValorAppContext | null>(null);

export function useAppEstado(): ValorAppContext {
  const contexto = useContext(AppContext);
  if (!contexto) {
    throw new Error('useAppEstado deve ser usado dentro de <AppProvider>.');
  }

  return contexto;
}
