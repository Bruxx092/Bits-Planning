import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { carregarEstado, salvarEstado } from '../dados/armazenamento';
import { formatarDataLocal } from '../dominio/datas';
import { podeSerFilho } from '../dominio/hierarquia';
import {
  conectarTarefa,
  conectarTarefas,
  desconectarTarefa,
  desconectarTarefas,
  extrairMotivoFalhaConexaoTarefa,
} from '../dominio/mapa';
import {
  extrairMotivoFalhaReplanejamento,
  replanejar,
  replanejarAtrasadas,
} from '../dominio/tarefas';
import type {
  DataLocal,
  DirecaoLayoutMapa,
  NivelPrioridade,
  PosicaoMapa,
  PreferenciaAnimacoes,
} from '../dominio/tipos';
import {
  AppContext,
  type EntradaCriarObjetivo,
  type EntradaCriarTarefaLivre,
  type EntradaEditarObjetivo,
  type ResultadoConexaoTarefa,
  type ResultadoDistribuicaoObjetivo,
  type ResultadoHierarquiaObjetivo,
  type ResultadoReplanejarAtrasadas,
} from './contexto';
import { FEEDBACK_VAZIO, providerReducer } from './feedback';
import type { AcaoApp } from './reducer';

export function AppProvider({ children }: { readonly children: ReactNode }) {
  const [{ estado, feedback }, dispatchProvider] = useReducer(
    providerReducer,
    undefined,
    () => ({
      estado: carregarEstado(),
      feedback: FEEDBACK_VAZIO,
    }),
  );
  const estadoAnteriorRef = useRef(estado);
  const [erroArmazenamento, setErroArmazenamento] = useState<string | null>(
    null,
  );

  const dispatch = useCallback((acao: AcaoApp, eventoId?: string) => {
    dispatchProvider({
      kind: 'APP',
      acao,
      hoje: formatarDataLocal(new Date()),
      eventoId,
    });
  }, []);

  useEffect(() => {
    if (estadoAnteriorRef.current === estado) {
      return;
    }

    estadoAnteriorRef.current = estado;
    const salvou = salvarEstado(estado);
    let ativo = true;
    queueMicrotask(() => {
      if (!ativo) {
        return;
      }
      if (!salvou) {
        setErroArmazenamento(
          'Não foi possível salvar no navegador (espaço local esgotado ou bloqueado). Remova alguma imagem personalizada ou dados antigos para liberar espaço.',
        );
      } else {
        setErroArmazenamento((atual) => (atual !== null ? null : atual));
      }
    });

    return () => {
      ativo = false;
    };
  }, [estado]);

  const dispensarErroArmazenamento = useCallback(() => {
    setErroArmazenamento(null);
  }, []);

  const criarObjetivo = useCallback(
    (entrada: EntradaCriarObjetivo) => {
      const agora = new Date();
      dispatch({
        type: 'CRIAR_OBJETIVO',
        payload: {
          idObjetivo: crypto.randomUUID(),
          titulo: entrada.titulo,
          paiId: entrada.paiId,
          prioridade: entrada.prioridade,
          recompensa: entrada.recompensa,
          link: entrada.link,
          iconeDataUrl: entrada.iconeDataUrl,
          plano: entrada.plano,
          prazo: entrada.prazo,
          diasAtivos: entrada.diasAtivos,
          hoje: formatarDataLocal(agora),
          criadoEm: agora.toISOString(),
        },
      });
    },
    [dispatch],
  );

  const editarObjetivo = useCallback(
    (entrada: EntradaEditarObjetivo) => {
      dispatch({
        type: 'EDITAR_OBJETIVO',
        payload: entrada,
      });
    },
    [dispatch],
  );

  const definirPaiObjetivo = useCallback(
    (
      objetivoId: string,
      paiId: string | null,
    ): ResultadoHierarquiaObjetivo => {
      const existe = estado.objetivos.some(
        (objetivo) => objetivo.id === objetivoId,
      );
      if (!existe) {
        return { ok: false, motivo: 'OBJETIVO_NAO_ENCONTRADO' };
      }
      if (!podeSerFilho(estado.objetivos, objetivoId, paiId)) {
        return { ok: false, motivo: 'CICLO_HIERARQUIA' };
      }

      dispatch({
        type: 'DEFINIR_PAI_OBJETIVO',
        payload: { objetivoId, paiId },
      });
      return { ok: true };
    },
    [dispatch, estado.objetivos],
  );

  const pausarObjetivo = useCallback(
    (objetivoId: string) => {
      dispatch({
        type: 'PAUSAR_OBJETIVO',
        payload: { objetivoId },
      });
    },
    [dispatch],
  );

  const retomarObjetivo = useCallback(
    (objetivoId: string) => {
      dispatch({
        type: 'RETOMAR_OBJETIVO',
        payload: { objetivoId },
      });
    },
    [dispatch],
  );

  const concluirObjetivo = useCallback(
    (objetivoId: string) => {
      const agora = new Date();
      dispatch(
        {
          type: 'CONCLUIR_OBJETIVO',
          payload: {
            objetivoId,
            concluidaEm: agora.toISOString(),
            hoje: formatarDataLocal(agora),
          },
        },
        crypto.randomUUID(),
      );
    },
    [dispatch],
  );

  const excluirObjetivo = useCallback(
    (objetivoId: string) => {
      dispatch({
        type: 'EXCLUIR_OBJETIVO',
        payload: { objetivoId },
      });
    },
    [dispatch],
  );

  const concluirTarefa = useCallback(
    (tarefaId: string) => {
      const agora = new Date();
      dispatch(
        {
          type: 'CONCLUIR_TAREFA',
          payload: {
            tarefaId,
            concluidaEm: agora.toISOString(),
            hoje: formatarDataLocal(agora),
          },
        },
        crypto.randomUUID(),
      );
    },
    [dispatch],
  );

  const concluirTarefas = useCallback(
    (tarefaIds: readonly string[]) => {
      if (tarefaIds.length === 0) {
        return;
      }
      const agora = new Date();
      dispatch(
        {
          type: 'CONCLUIR_TAREFAS',
          payload: {
            tarefaIds,
            concluidaEm: agora.toISOString(),
            hoje: formatarDataLocal(agora),
          },
        },
        crypto.randomUUID(),
      );
    },
    [dispatch],
  );

  const excluirTarefas = useCallback(
    (tarefaIds: readonly string[]) => {
      if (tarefaIds.length === 0) {
        return;
      }
      dispatch({
        type: 'EXCLUIR_TAREFAS',
        payload: {
          tarefaIds,
        },
      });
    },
    [dispatch],
  );

  const reabrirTarefa = useCallback(
    (tarefaId: string) => {
      dispatch({
        type: 'REABRIR_TAREFA',
        payload: {
          tarefaId,
        },
      });
    },
    [dispatch],
  );

  const criarTarefaLivre = useCallback(
    (entrada?: EntradaCriarTarefaLivre): string => {
      const idTarefa = crypto.randomUUID();
      dispatch({
        type: 'CRIAR_TAREFA_LIVRE',
        payload: {
          idTarefa,
          titulo: entrada?.titulo ?? 'Nova tarefa',
          posicao: entrada?.posicao,
        },
      });
      return idTarefa;
    },
    [dispatch],
  );

  const criarTarefaNoObjetivo = useCallback(
    (objetivoId: string, titulo?: string): string => {
      const idTarefa = crypto.randomUUID();
      dispatch({
        type: 'CRIAR_TAREFA_NO_OBJETIVO',
        payload: {
          idTarefa,
          objetivoId,
          titulo: titulo ?? 'Nova tarefa',
        },
      });
      return idTarefa;
    },
    [dispatch],
  );

  const editarTituloTarefa = useCallback(
    (tarefaId: string, titulo: string) => {
      dispatch({
        type: 'EDITAR_TITULO_TAREFA',
        payload: {
          tarefaId,
          titulo,
        },
      });
    },
    [dispatch],
  );

  const definirLinkTarefa = useCallback(
    (tarefaId: string, link: string | null) => {
      dispatch({
        type: 'DEFINIR_LINK_TAREFA',
        payload: {
          tarefaId,
          link,
        },
      });
    },
    [dispatch],
  );

  const definirDataPlanejadaTarefa = useCallback(
    (tarefaId: string, dataPlanejada: DataLocal | null) => {
      dispatch({
        type: 'DEFINIR_DATA_PLANEJADA_TAREFA',
        payload: {
          tarefaId,
          dataPlanejada,
        },
      });
    },
    [dispatch],
  );

  const definirIconeTarefa = useCallback(
    (tarefaId: string, iconeDataUrl: string | null) => {
      dispatch({
        type: 'DEFINIR_ICONE_TAREFA',
        payload: {
          tarefaId,
          iconeDataUrl,
        },
      });
    },
    [dispatch],
  );

  const definirPrioridadeTarefa = useCallback(
    (tarefaId: string, prioridade: NivelPrioridade) => {
      dispatch({
        type: 'DEFINIR_PRIORIDADE_TAREFA',
        payload: {
          tarefaId,
          prioridade,
        },
      });
    },
    [dispatch],
  );

  const definirPrioridadeTarefas = useCallback(
    (tarefaIds: readonly string[], prioridade: NivelPrioridade) => {
      if (tarefaIds.length === 0) {
        return;
      }
      dispatch({
        type: 'DEFINIR_PRIORIDADE_TAREFAS',
        payload: {
          tarefaIds,
          prioridade,
        },
      });
    },
    [dispatch],
  );

  const conectarTarefaAoObjetivo = useCallback(
    (tarefaId: string, objetivoId: string): ResultadoConexaoTarefa => {
      try {
        conectarTarefa(estado.tarefas, tarefaId, objetivoId);
      } catch (erro) {
        const motivo = extrairMotivoFalhaConexaoTarefa(erro);
        if (motivo !== null) {
          return { ok: false, motivo };
        }
        throw erro;
      }

      dispatch({
        type: 'CONECTAR_TAREFA',
        payload: {
          tarefaId,
          objetivoId,
        },
      });
      return { ok: true };
    },
    [dispatch, estado.tarefas],
  );

  const desconectarTarefaDoObjetivo = useCallback(
    (tarefaId: string): ResultadoConexaoTarefa => {
      try {
        desconectarTarefa(estado.tarefas, tarefaId);
      } catch (erro) {
        const motivo = extrairMotivoFalhaConexaoTarefa(erro);
        if (motivo !== null) {
          return { ok: false, motivo };
        }
        throw erro;
      }

      dispatch({
        type: 'DESCONECTAR_TAREFA',
        payload: {
          tarefaId,
        },
      });
      return { ok: true };
    },
    [dispatch, estado.tarefas],
  );

  const conectarTarefasAoObjetivo = useCallback(
    (
      tarefaIds: readonly string[],
      objetivoId: string,
    ): ResultadoConexaoTarefa => {
      try {
        conectarTarefas(estado.tarefas, tarefaIds, objetivoId);
      } catch (erro) {
        const motivo = extrairMotivoFalhaConexaoTarefa(erro);
        if (motivo !== null) {
          return { ok: false, motivo };
        }
        throw erro;
      }

      dispatch({
        type: 'CONECTAR_TAREFAS',
        payload: {
          tarefaIds,
          objetivoId,
        },
      });
      return { ok: true };
    },
    [dispatch, estado.tarefas],
  );

  const desconectarTarefasDoObjetivo = useCallback(
    (tarefaIds: readonly string[]): ResultadoConexaoTarefa => {
      try {
        desconectarTarefas(estado.tarefas, tarefaIds);
      } catch (erro) {
        const motivo = extrairMotivoFalhaConexaoTarefa(erro);
        if (motivo !== null) {
          return { ok: false, motivo };
        }
        throw erro;
      }

      dispatch({
        type: 'DESCONECTAR_TAREFAS',
        payload: {
          tarefaIds,
        },
      });
      return { ok: true };
    },
    [dispatch, estado.tarefas],
  );

  const moverNo = useCallback(
    (chaveNo: string, posicao: PosicaoMapa) => {
      dispatch({
        type: 'MOVER_NO',
        payload: {
          chaveNo,
          posicao,
        },
      });
    },
    [dispatch],
  );

  const moverNos = useCallback(
    (posicoes: Readonly<Record<string, PosicaoMapa>>) => {
      dispatch({
        type: 'MOVER_NOS',
        payload: {
          posicoes,
        },
      });
    },
    [dispatch],
  );

  const organizarMapaPorDia = useCallback(() => {
    dispatch({ type: 'ORGANIZAR_POR_DIA' });
  }, [dispatch]);

  const organizarObjetivoNoMapa = useCallback(
    (objetivoId: string, direcao?: DirecaoLayoutMapa) => {
      dispatch({
        type: 'ORGANIZAR_OBJETIVO',
        payload: { objetivoId, direcao },
      });
    },
    [dispatch],
  );

  const organizarSelecaoNoMapa = useCallback(
    (chavesSelecionadas: readonly string[], direcao: DirecaoLayoutMapa) => {
      dispatch({
        type: 'ORGANIZAR_SELECAO',
        payload: { chavesSelecionadas, direcao },
      });
    },
    [dispatch],
  );

  const alternarRecolhimentoObjetivo = useCallback(
    (objetivoId: string) => {
      dispatch({
        type: 'ALTERNAR_RECOLHIMENTO_OBJETIVO',
        payload: { objetivoId },
      });
    },
    [dispatch],
  );

  const expandirObjetivosNoMapa = useCallback(
    (objetivoIds: readonly string[]) => {
      if (objetivoIds.length === 0) {
        return;
      }
      dispatch({
        type: 'EXPANDIR_OBJETIVOS',
        payload: { objetivoIds },
      });
    },
    [dispatch],
  );

  const distribuirObjetivo = useCallback(
    (objetivoId: string): ResultadoDistribuicaoObjetivo => {
      const objetivo = estado.objetivos.find((item) => item.id === objetivoId);
      if (!objetivo) {
        return { ok: true };
      }

      const hoje = formatarDataLocal(new Date());
      try {
        replanejar(objetivo, estado.tarefas, hoje);
      } catch (erro) {
        const motivo = extrairMotivoFalhaReplanejamento(erro);
        if (motivo !== null) {
          return { ok: false, motivo };
        }
        throw erro;
      }

      dispatch({
        type: 'DISTRIBUIR_OBJETIVO',
        payload: { objetivoId, hoje },
      });
      return { ok: true };
    },
    [dispatch, estado.objetivos, estado.tarefas],
  );

  const replanejarTarefasAtrasadas = useCallback((): ResultadoReplanejarAtrasadas => {
    const hoje = formatarDataLocal(new Date());
    const resultado = replanejarAtrasadas(estado.objetivos, estado.tarefas, hoje);
    if (resultado.replanejados.length > 0) {
      dispatch({
        type: 'REPLANEJAR_ATRASADAS',
        payload: { hoje },
      });
    }

    return {
      replanejados: resultado.replanejados,
      falhas: resultado.falhas,
    };
  }, [dispatch, estado.objetivos, estado.tarefas]);

  const atualizarLimiteDiarioTarefas = useCallback(
    (limiteDiarioTarefas: number) => {
      dispatch({
        type: 'ATUALIZAR_LIMITE_DIARIO_TAREFAS',
        payload: { limiteDiarioTarefas },
      });
    },
    [dispatch],
  );

  const atualizarAnimacoes = useCallback(
    (animacoes: PreferenciaAnimacoes) => {
      dispatch({
        type: 'ATUALIZAR_ANIMACOES',
        payload: { animacoes },
      });
    },
    [dispatch],
  );

  const salvarReflexaoConquista = useCallback(
    (conquistaId: string, reflexao: string | null) => {
      dispatch({
        type: 'SALVAR_REFLEXAO_CONQUISTA',
        payload: { conquistaId, reflexao },
      });
    },
    [dispatch],
  );

  const dispensarAvisoTarefa = useCallback(() => {
    dispatchProvider({ kind: 'DISPENSAR_AVISO_TAREFA' });
  }, []);

  const dispensarMarco = useCallback((id?: string) => {
    dispatchProvider({ kind: 'DISPENSAR_MARCO', id });
  }, []);

  const dispensarCelebracao = useCallback((conquistaId?: string) => {
    dispatchProvider({ kind: 'DISPENSAR_CELEBRACAO', conquistaId });
  }, []);

  const valor = useMemo(
    () => ({
      estado,
      feedback,
      erroArmazenamento,
      dispensarErroArmazenamento,
      criarObjetivo,
      editarObjetivo,
      definirPaiObjetivo,
      pausarObjetivo,
      retomarObjetivo,
      concluirObjetivo,
      excluirObjetivo,
      concluirTarefa,
      concluirTarefas,
      excluirTarefas,
      reabrirTarefa,
      criarTarefaLivre,
      criarTarefaNoObjetivo,
      editarTituloTarefa,
      definirLinkTarefa,
      definirDataPlanejadaTarefa,
      definirIconeTarefa,
      definirPrioridadeTarefa,
      definirPrioridadeTarefas,
      conectarTarefaAoObjetivo,
      conectarTarefasAoObjetivo,
      desconectarTarefaDoObjetivo,
      desconectarTarefasDoObjetivo,
      moverNo,
      moverNos,
      organizarMapaPorDia,
      organizarObjetivoNoMapa,
      organizarSelecaoNoMapa,
      alternarRecolhimentoObjetivo,
      expandirObjetivosNoMapa,
      distribuirObjetivo,
      replanejarTarefasAtrasadas,
      atualizarLimiteDiarioTarefas,
      atualizarAnimacoes,
      salvarReflexaoConquista,
      dispensarAvisoTarefa,
      dispensarMarco,
      dispensarCelebracao,
    }),
    [
      estado,
      feedback,
      erroArmazenamento,
      dispensarErroArmazenamento,
      criarObjetivo,
      editarObjetivo,
      definirPaiObjetivo,
      pausarObjetivo,
      retomarObjetivo,
      concluirObjetivo,
      excluirObjetivo,
      concluirTarefa,
      concluirTarefas,
      excluirTarefas,
      reabrirTarefa,
      criarTarefaLivre,
      criarTarefaNoObjetivo,
      editarTituloTarefa,
      definirLinkTarefa,
      definirDataPlanejadaTarefa,
      definirIconeTarefa,
      definirPrioridadeTarefa,
      definirPrioridadeTarefas,
      conectarTarefaAoObjetivo,
      conectarTarefasAoObjetivo,
      desconectarTarefaDoObjetivo,
      desconectarTarefasDoObjetivo,
      moverNo,
      moverNos,
      organizarMapaPorDia,
      organizarObjetivoNoMapa,
      organizarSelecaoNoMapa,
      alternarRecolhimentoObjetivo,
      expandirObjetivosNoMapa,
      distribuirObjetivo,
      replanejarTarefasAtrasadas,
      atualizarLimiteDiarioTarefas,
      atualizarAnimacoes,
      salvarReflexaoConquista,
      dispensarAvisoTarefa,
      dispensarMarco,
      dispensarCelebracao,
    ],
  );

  return <AppContext.Provider value={valor}>{children}</AppContext.Provider>;
}
