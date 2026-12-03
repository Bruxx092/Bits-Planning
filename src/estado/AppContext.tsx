import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import type { ReactNode } from 'react';
import { carregarEstado, salvarEstado } from '../dados/armazenamento';
import { resumoDaConquistaDoObjetivo } from '../dominio/conquistas';
import { formatarDataLocal } from '../dominio/datas';
import { podeSerFilho, progressoAgregado } from '../dominio/hierarquia';
import {
  conectarTarefa,
  conectarTarefas,
  desconectarTarefa,
  desconectarTarefas,
  extrairMotivoFalhaConexaoTarefa,
} from '../dominio/mapa';
import { progressoDoObjetivo } from '../dominio/progresso';
import {
  extrairMotivoFalhaReplanejamento,
  listarTarefasDeHoje,
  replanejar,
  replanejarAtrasadas,
} from '../dominio/tarefas';
import type {
  EstadoApp,
  PosicaoMapa,
  PreferenciaAnimacoes,
} from '../dominio/tipos';
import {
  AppContext,
  type EntradaCriarObjetivo,
  type EntradaCriarTarefaLivre,
  type EntradaEditarObjetivo,
  type FeedbackAtivo,
  type FeedbackCelebracaoObjetivo,
  type FeedbackMarcoAtingido,
  type ResultadoConexaoTarefa,
  type ResultadoDistribuicaoObjetivo,
  type ResultadoHierarquiaObjetivo,
  type ResultadoReplanejarAtrasadas,
} from './contexto';
import { estadoReducer, type AcaoApp } from './reducer';

const FEEDBACK_VAZIO: FeedbackAtivo = {
  avisoTarefa: null,
  marcos: [],
  celebracoes: [],
};

interface EstadoProvider {
  readonly estado: EstadoApp;
  readonly feedback: FeedbackAtivo;
}

type AcaoProvider =
  | { readonly kind: 'APP'; readonly acao: AcaoApp; readonly eventoId?: string }
  | { readonly kind: 'DISPENSAR_AVISO_TAREFA' }
  | { readonly kind: 'DISPENSAR_MARCO'; readonly id?: string }
  | { readonly kind: 'DISPENSAR_CELEBRACAO'; readonly conquistaId?: string };

function calcularFeedbackTransicao(
  anterior: EstadoProvider,
  proximoEstado: EstadoApp,
  acao: AcaoApp,
  eventoId: string,
): FeedbackAtivo {
  const novasConquistas = proximoEstado.conquistas.slice(
    anterior.estado.conquistas.length,
  );

  let avisoTarefa = anterior.feedback.avisoTarefa;
  if (acao.type === 'CONCLUIR_TAREFA' || acao.type === 'CONCLUIR_TAREFAS') {
    const feitasAntes = anterior.estado.tarefas.filter(
      (tarefa) => tarefa.status === 'feita',
    ).length;
    const feitasDepois = proximoEstado.tarefas.filter(
      (tarefa) => tarefa.status === 'feita',
    ).length;
    const quantidadeConcluida = Math.max(1, feitasDepois - feitasAntes);
    const hoje = acao.payload.hoje ?? formatarDataLocal(new Date());
    const tarefasDeHoje = listarTarefasDeHoje(
      proximoEstado.objetivos,
      proximoEstado.tarefas,
      hoje,
    );
    const progressoHoje = progressoDoObjetivo(tarefasDeHoje);

    avisoTarefa = {
      id: eventoId,
      quantidadeConcluida,
      feitasHoje: progressoHoje.feitos,
      totalHoje: progressoHoje.total,
    };
  }

  let marcos: readonly FeedbackMarcoAtingido[] = anterior.feedback.marcos;
  let celebracoes: readonly FeedbackCelebracaoObjetivo[] =
    anterior.feedback.celebracoes;

  if (novasConquistas.length > 0) {
    const objetivosPorId = new Map(
      proximoEstado.objetivos.map((objetivo) => [objetivo.id, objetivo]),
    );
    const proximosMarcos = [...marcos];
    const proximasCelebracoes = [...celebracoes];

    for (const conquista of novasConquistas) {
      const objetivo = objetivosPorId.get(conquista.objetivoId);
      if (!objetivo) {
        continue;
      }

      if (conquista.tipo === 'marco' && conquista.marco !== 100) {
        const progresso = progressoAgregado(
          objetivo.id,
          proximoEstado.objetivos,
          proximoEstado.tarefas,
        );
        const indiceExistente = proximosMarcos.findIndex(
          (item) => item.objetivoId === objetivo.id,
        );
        const novoMarco: FeedbackMarcoAtingido = {
          id: conquista.id,
          objetivoId: objetivo.id,
          tituloObjetivo: objetivo.titulo,
          marco: conquista.marco,
          percentualAtual: progresso.percentual,
        };
        if (indiceExistente >= 0) {
          proximosMarcos[indiceExistente] = novoMarco;
        } else {
          proximosMarcos.push(novoMarco);
        }
      } else if (conquista.tipo === 'objetivo') {
        const jaNaFila = proximasCelebracoes.some(
          (item) => item.conquistaId === conquista.id,
        );
        if (!jaNaFila) {
          const ehMeta = proximoEstado.objetivos.some(
            (item) => item.paiId === objetivo.id,
          );
          proximasCelebracoes.push({
            conquistaId: conquista.id,
            objetivoId: objetivo.id,
            tituloObjetivo: objetivo.titulo,
            ehMeta,
            recompensa: objetivo.recompensa,
            resumo: resumoDaConquistaDoObjetivo(
              objetivo.id,
              proximoEstado.objetivos,
              proximoEstado.tarefas,
            ),
          });
        }
      }
    }

    marcos = proximosMarcos;
    celebracoes = proximasCelebracoes;
  }

  if (acao.type === 'EXCLUIR_OBJETIVO') {
    const idRemovido = acao.payload.objetivoId;
    marcos = marcos.filter((item) => item.objetivoId !== idRemovido);
    celebracoes = celebracoes.filter((item) => item.objetivoId !== idRemovido);
  }

  return {
    avisoTarefa,
    marcos,
    celebracoes,
  };
}

function providerReducer(
  atual: EstadoProvider,
  acao: AcaoProvider,
): EstadoProvider {
  switch (acao.kind) {
    case 'DISPENSAR_AVISO_TAREFA':
      if (atual.feedback.avisoTarefa === null) {
        return atual;
      }
      return {
        ...atual,
        feedback: {
          ...atual.feedback,
          avisoTarefa: null,
        },
      };

    case 'DISPENSAR_MARCO': {
      const proximosMarcos = acao.id
        ? atual.feedback.marcos.filter((item) => item.id !== acao.id)
        : [];
      if (proximosMarcos.length === atual.feedback.marcos.length) {
        return atual;
      }
      return {
        ...atual,
        feedback: {
          ...atual.feedback,
          marcos: proximosMarcos,
        },
      };
    }

    case 'DISPENSAR_CELEBRACAO': {
      const proximasCelebracoes = acao.conquistaId
        ? atual.feedback.celebracoes.filter(
            (item) => item.conquistaId !== acao.conquistaId,
          )
        : [];
      if (proximasCelebracoes.length === atual.feedback.celebracoes.length) {
        return atual;
      }
      return {
        ...atual,
        feedback: {
          ...atual.feedback,
          celebracoes: proximasCelebracoes,
        },
      };
    }

    case 'APP': {
      const proximoEstado = estadoReducer(atual.estado, acao.acao);
      if (proximoEstado === atual.estado) {
        return atual;
      }

      const proximoFeedback = calcularFeedbackTransicao(
        atual,
        proximoEstado,
        acao.acao,
        acao.eventoId ?? 'evento-feedback',
      );

      return {
        estado: proximoEstado,
        feedback: proximoFeedback,
      };
    }
  }
}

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

  const dispatch = useCallback((acao: AcaoApp, eventoId?: string) => {
    dispatchProvider({ kind: 'APP', acao, eventoId });
  }, []);

  useEffect(() => {
    if (estadoAnteriorRef.current === estado) {
      return;
    }

    estadoAnteriorRef.current = estado;
    salvarEstado(estado);
  }, [estado]);

  const criarObjetivo = useCallback(
    (entrada: EntradaCriarObjetivo) => {
      const agora = new Date();
      dispatch({
        type: 'CRIAR_OBJETIVO',
        payload: {
          idObjetivo: crypto.randomUUID(),
          titulo: entrada.titulo,
          paiId: entrada.paiId,
          importancia: entrada.importancia,
          recompensa: entrada.recompensa,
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
      conectarTarefaAoObjetivo,
      conectarTarefasAoObjetivo,
      desconectarTarefaDoObjetivo,
      desconectarTarefasDoObjetivo,
      moverNo,
      moverNos,
      organizarMapaPorDia,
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
      conectarTarefaAoObjetivo,
      conectarTarefasAoObjetivo,
      desconectarTarefaDoObjetivo,
      desconectarTarefasDoObjetivo,
      moverNo,
      moverNos,
      organizarMapaPorDia,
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
