import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import type { ReactNode } from 'react';
import { carregarEstado, salvarEstado } from '../dados/armazenamento';
import { formatarDataLocal } from '../dominio/datas';
import type { PosicaoMapa } from '../dominio/tipos';
import {
  AppContext,
  type EntradaCriarObjetivo,
  type EntradaEditarObjetivo,
} from './contexto';
import { estadoReducer } from './reducer';

export function AppProvider({ children }: { readonly children: ReactNode }) {
  const [estado, dispatch] = useReducer(estadoReducer, undefined, () =>
    carregarEstado(),
  );
  const estadoAnteriorRef = useRef(estado);

  useEffect(() => {
    if (estadoAnteriorRef.current === estado) {
      return;
    }

    estadoAnteriorRef.current = estado;
    salvarEstado(estado);
  }, [estado]);

  const criarObjetivo = useCallback((entrada: EntradaCriarObjetivo) => {
    const agora = new Date();
    dispatch({
      type: 'CRIAR_OBJETIVO',
      payload: {
        idObjetivo: crypto.randomUUID(),
        titulo: entrada.titulo,
        plano: entrada.plano,
        prazo: entrada.prazo,
        diasAtivos: entrada.diasAtivos,
        hoje: formatarDataLocal(agora),
        criadoEm: agora.toISOString(),
      },
    });
  }, []);

  const editarObjetivo = useCallback((entrada: EntradaEditarObjetivo) => {
    dispatch({
      type: 'EDITAR_OBJETIVO',
      payload: entrada,
    });
  }, []);

  const pausarObjetivo = useCallback((objetivoId: string) => {
    dispatch({
      type: 'PAUSAR_OBJETIVO',
      payload: { objetivoId },
    });
  }, []);

  const retomarObjetivo = useCallback((objetivoId: string) => {
    dispatch({
      type: 'RETOMAR_OBJETIVO',
      payload: { objetivoId },
    });
  }, []);

  const concluirObjetivo = useCallback((objetivoId: string) => {
    dispatch({
      type: 'CONCLUIR_OBJETIVO',
      payload: { objetivoId },
    });
  }, []);

  const excluirObjetivo = useCallback((objetivoId: string) => {
    dispatch({
      type: 'EXCLUIR_OBJETIVO',
      payload: { objetivoId },
    });
  }, []);

  const concluirTarefa = useCallback((tarefaId: string) => {
    dispatch({
      type: 'CONCLUIR_TAREFA',
      payload: {
        tarefaId,
        concluidaEm: new Date().toISOString(),
      },
    });
  }, []);

  const reabrirTarefa = useCallback((tarefaId: string) => {
    dispatch({
      type: 'REABRIR_TAREFA',
      payload: {
        tarefaId,
      },
    });
  }, []);

  const moverNo = useCallback((chaveNo: string, posicao: PosicaoMapa) => {
    dispatch({
      type: 'MOVER_NO',
      payload: {
        chaveNo,
        posicao,
      },
    });
  }, []);

  const organizarMapaPorDia = useCallback(() => {
    dispatch({ type: 'ORGANIZAR_POR_DIA' });
  }, []);

  const valor = useMemo(
    () => ({
      estado,
      criarObjetivo,
      editarObjetivo,
      pausarObjetivo,
      retomarObjetivo,
      concluirObjetivo,
      excluirObjetivo,
      concluirTarefa,
      reabrirTarefa,
      moverNo,
      organizarMapaPorDia,
    }),
    [
      estado,
      criarObjetivo,
      editarObjetivo,
      pausarObjetivo,
      retomarObjetivo,
      concluirObjetivo,
      excluirObjetivo,
      concluirTarefa,
      reabrirTarefa,
      moverNo,
      organizarMapaPorDia,
    ],
  );

  return <AppContext.Provider value={valor}>{children}</AppContext.Provider>;
}
