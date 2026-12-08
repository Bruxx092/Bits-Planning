import {
  contarTarefasConcluidas,
  resumoDaConquistaDoObjetivo,
} from '../dominio/conquistas';
import { progressoAgregado } from '../dominio/hierarquia';
import { progressoDoObjetivo } from '../dominio/progresso';
import { listarTarefasDeHoje } from '../dominio/tarefas';
import type { DataLocal, EstadoApp } from '../dominio/tipos';
import type {
  FeedbackAtivo,
  FeedbackCelebracaoObjetivo,
  FeedbackMarcoAtingido,
} from './contexto';
import { estadoReducer, type AcaoApp } from './reducer';

export const FEEDBACK_VAZIO: FeedbackAtivo = {
  avisoTarefa: null,
  marcos: [],
  celebracoes: [],
};

export interface EstadoProvider {
  readonly estado: EstadoApp;
  readonly estadoReal: EstadoApp;
  readonly modoExemplo: boolean;
  readonly versaoSessao: number;
  readonly feedback: FeedbackAtivo;
}

export function criarEstadoProvider(estadoInicial: EstadoApp): EstadoProvider {
  return {
    estado: estadoInicial,
    estadoReal: estadoInicial,
    modoExemplo: false,
    versaoSessao: 0,
    feedback: FEEDBACK_VAZIO,
  };
}

export type AcaoProvider =
  | {
      readonly kind: 'APP';
      readonly acao: AcaoApp;
      readonly hoje: DataLocal;
      readonly eventoId?: string;
    }
  | { readonly kind: 'ENTRAR_MODO_EXEMPLO'; readonly estadoExemplo: EstadoApp }
  | { readonly kind: 'RESETAR_MODO_EXEMPLO'; readonly estadoExemplo: EstadoApp }
  | { readonly kind: 'SAIR_MODO_EXEMPLO' }
  | { readonly kind: 'DISPENSAR_AVISO_TAREFA' }
  | { readonly kind: 'DISPENSAR_MARCO'; readonly id?: string }
  | { readonly kind: 'DISPENSAR_CELEBRACAO'; readonly conquistaId?: string };

export function calcularFeedbackTransicao(
  anterior: EstadoProvider,
  proximoEstado: EstadoApp,
  acao: AcaoApp,
  hojeReferencia: DataLocal,
  eventoId: string,
): FeedbackAtivo {
  const novasConquistas = proximoEstado.conquistas.slice(
    anterior.estado.conquistas.length,
  );

  let avisoTarefa = anterior.feedback.avisoTarefa;
  if (acao.type === 'CONCLUIR_TAREFA' || acao.type === 'CONCLUIR_TAREFAS') {
    const feitasAntes = contarTarefasConcluidas(anterior.estado.tarefas);
    const feitasDepois = contarTarefasConcluidas(proximoEstado.tarefas);
    const quantidadeConcluida = Math.max(1, feitasDepois - feitasAntes);
    const hoje = acao.payload.hoje ?? hojeReferencia;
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

export function providerReducer(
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

    case 'ENTRAR_MODO_EXEMPLO':
      return {
        ...atual,
        estado: acao.estadoExemplo,
        modoExemplo: true,
        versaoSessao: atual.versaoSessao + 1,
        feedback: FEEDBACK_VAZIO,
      };

    case 'RESETAR_MODO_EXEMPLO':
      if (!atual.modoExemplo) {
        return atual;
      }
      return {
        ...atual,
        estado: acao.estadoExemplo,
        versaoSessao: atual.versaoSessao + 1,
        feedback: FEEDBACK_VAZIO,
      };

    case 'SAIR_MODO_EXEMPLO':
      if (!atual.modoExemplo) {
        return atual;
      }
      return {
        ...atual,
        estado: atual.estadoReal,
        modoExemplo: false,
        versaoSessao: atual.versaoSessao + 1,
        feedback: FEEDBACK_VAZIO,
      };

    case 'APP': {
      const proximoEstado = estadoReducer(atual.estado, acao.acao);
      if (proximoEstado === atual.estado) {
        return atual;
      }

      const proximoFeedback = calcularFeedbackTransicao(
        atual,
        proximoEstado,
        acao.acao,
        acao.hoje,
        acao.eventoId ?? 'evento-feedback',
      );

      return {
        ...atual,
        estado: proximoEstado,
        estadoReal: atual.modoExemplo ? atual.estadoReal : proximoEstado,
        feedback: proximoFeedback,
      };
    }
  }
}
