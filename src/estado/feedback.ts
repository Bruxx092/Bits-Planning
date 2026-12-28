import {
  contarTarefasConcluidas,
  resumoDaConquistaDoObjetivo,
} from '../dominio/conquistas';
import { progressoAgregado } from '../dominio/hierarquia';
import { progressoDoObjetivo } from '../dominio/progresso';
import { listarTarefasDeHoje } from '../dominio/tarefas';
import type { DataLocal, EstadoApp, PosicaoMapa } from '../dominio/tipos';
import type {
  FeedbackAtivo,
  FeedbackCelebracaoObjetivo,
  FeedbackHistorico,
  FeedbackMarcoAtingido,
} from './contexto';
import { estadoReducer, type AcaoApp } from './reducer';

export const LIMITE_HISTORICO = 30;

export const FEEDBACK_VAZIO: FeedbackAtivo = {
  avisoTarefa: null,
  marcos: [],
  celebracoes: [],
};

export type PosicoesGrafoPorMapa = Readonly<
  Record<string, Readonly<Record<string, PosicaoMapa>>>
>;

export interface EntradaHistorico {
  readonly estado: EstadoApp;
  readonly posicoesGrafoPorMapa: PosicoesGrafoPorMapa;
  readonly descricao: string;
}

export interface EstadoProvider {
  readonly estado: EstadoApp;
  readonly estadoReal: EstadoApp;
  readonly posicoesGrafoPorMapa: PosicoesGrafoPorMapa;
  readonly modoExemplo: boolean;
  readonly versaoSessao: number;
  readonly revisaoHistorico: number;
  readonly feedback: FeedbackAtivo;
  readonly historicoPassado: readonly EntradaHistorico[];
  readonly historicoFuturo: readonly EntradaHistorico[];
  readonly avisoHistorico: FeedbackHistorico | null;
}

export function criarEstadoProvider(estadoInicial: EstadoApp): EstadoProvider {
  return {
    estado: estadoInicial,
    estadoReal: estadoInicial,
    posicoesGrafoPorMapa: {},
    modoExemplo: false,
    versaoSessao: 0,
    revisaoHistorico: 0,
    feedback: FEEDBACK_VAZIO,
    historicoPassado: [],
    historicoFuturo: [],
    avisoHistorico: null,
  };
}

export type AcaoProvider =
  | {
      readonly kind: 'APP';
      readonly acao: AcaoApp;
      readonly hoje: DataLocal;
      readonly eventoId?: string;
    }
  | {
      readonly kind: 'MOVER_NOS_GRAFO';
      readonly mapaId: string;
      readonly posicoes: Readonly<Record<string, PosicaoMapa>>;
      readonly registrarNoHistorico?: boolean;
    }
  | {
      readonly kind: 'REORGANIZAR_GRAFO';
      readonly mapaId: string;
    }
  | { readonly kind: 'DESFAZER'; readonly eventoId?: string }
  | { readonly kind: 'REFAZER'; readonly eventoId?: string }
  | { readonly kind: 'DISPENSAR_AVISO_HISTORICO' }
  | { readonly kind: 'ENTRAR_MODO_EXEMPLO'; readonly estadoExemplo: EstadoApp }
  | { readonly kind: 'RESETAR_MODO_EXEMPLO'; readonly estadoExemplo: EstadoApp }
  | { readonly kind: 'SAIR_MODO_EXEMPLO' }
  | { readonly kind: 'DISPENSAR_AVISO_TAREFA' }
  | { readonly kind: 'DISPENSAR_MARCO'; readonly id?: string }
  | { readonly kind: 'DISPENSAR_CELEBRACAO'; readonly conquistaId?: string };

export function descreverAcaoParaHistorico(acao: AcaoApp): string | null {
  switch (acao.type) {
    case 'EXPANDIR_OBJETIVOS':
    case 'SELECIONAR_MAPA':
      return null;
    case 'CRIAR_MAPA':
      return 'criar mapa';
    case 'ATUALIZAR_MAPA':
      return 'editar mapa';
    case 'EXCLUIR_MAPA':
      return 'excluir mapa';
    case 'ADICIONAR_LINK_MAPA':
      return 'linkar mapa';
    case 'CRIAR_E_LINKAR_MAPA':
      return 'criar e linkar mapa';
    case 'ATUALIZAR_LINK_MAPA':
      return 'atualizar link de mapa';
    case 'REMOVER_LINKS_MAPAS':
      return acao.payload.linkIds.length > 1
        ? 'remover links de mapas'
        : 'remover link de mapa';
    case 'CRIAR_OBJETIVO':
      return 'criar objetivo';
    case 'EDITAR_OBJETIVO':
      return 'editar objetivo';
    case 'DEFINIR_PAI_OBJETIVO':
      return 'alterar meta principal';
    case 'PAUSAR_OBJETIVO':
      return 'pausar objetivo';
    case 'RETOMAR_OBJETIVO':
      return 'retomar objetivo';
    case 'CONCLUIR_OBJETIVO':
      return 'concluir objetivo';
    case 'EXCLUIR_OBJETIVO':
      return 'excluir objetivo';
    case 'CONCLUIR_TAREFA':
      return 'concluir tarefa';
    case 'CONCLUIR_TAREFAS':
      return acao.payload.tarefaIds.length > 1
        ? 'concluir tarefas'
        : 'concluir tarefa';
    case 'REABRIR_TAREFA':
      return 'reabrir tarefa';
    case 'MOVER_NO':
      return 'mover item no Mapa';
    case 'MOVER_NOS':
      return Object.keys(acao.payload.posicoes).length > 1
        ? 'mover itens no Mapa'
        : 'mover item no Mapa';
    case 'ORGANIZAR_POR_DIA':
      return 'organizar tarefas no Mapa';
    case 'ORGANIZAR_OBJETIVO':
      return 'organizar objetivo no Mapa';
    case 'ORGANIZAR_SELECAO':
      return 'organizar seleção no Mapa';
    case 'ALTERNAR_RECOLHIMENTO_OBJETIVO':
      return 'alterar exibição do objetivo';
    case 'DISTRIBUIR_OBJETIVO':
      return 'distribuir tarefas';
    case 'REPLANEJAR_ATRASADAS':
      return 'replanejar atrasos';
    case 'CRIAR_TAREFA_LIVRE':
      return 'criar tarefa';
    case 'CRIAR_TAREFA_NO_OBJETIVO':
      return 'adicionar tarefa ao objetivo';
    case 'EDITAR_TITULO_TAREFA':
      return 'editar título da tarefa';
    case 'DEFINIR_LINK_TAREFA':
      return 'alterar link da tarefa';
    case 'DEFINIR_DATA_PLANEJADA_TAREFA':
      return 'alterar data da tarefa';
    case 'DEFINIR_ICONE_TAREFA':
      return 'alterar ícone da tarefa';
    case 'DEFINIR_PRIORIDADE_TAREFA':
      return 'alterar prioridade da tarefa';
    case 'DEFINIR_PRIORIDADE_TAREFAS':
      return 'alterar prioridade das tarefas';
    case 'CONECTAR_TAREFA':
      return 'ligar tarefa ao objetivo';
    case 'CONECTAR_TAREFAS':
      return 'ligar tarefas ao objetivo';
    case 'DESCONECTAR_TAREFA':
      return 'desligar tarefa do objetivo';
    case 'DESCONECTAR_TAREFAS':
      return 'desligar tarefas do objetivo';
    case 'EXCLUIR_TAREFAS':
      return acao.payload.tarefaIds.length > 1
        ? 'excluir tarefas'
        : 'excluir tarefa';
    case 'EXCLUIR_ITENS_EM_LOTE': {
      const qtdObjetivos = new Set(acao.payload.objetivoIds).size;
      const qtdTarefas = new Set(acao.payload.tarefaIds).size;
      const qtdLinks = new Set(acao.payload.linkMapaIds ?? []).size;
      const tiposPresentes =
        (qtdObjetivos > 0 ? 1 : 0) +
        (qtdTarefas > 0 ? 1 : 0) +
        (qtdLinks > 0 ? 1 : 0);
      if (tiposPresentes > 1) {
        return 'excluir itens selecionados';
      }
      if (qtdObjetivos > 0) {
        return qtdObjetivos > 1 ? 'excluir objetivos' : 'excluir objetivo';
      }
      if (qtdLinks > 0) {
        return qtdLinks > 1
          ? 'remover links de mapas'
          : 'remover link de mapa';
      }
      return qtdTarefas > 1 ? 'excluir tarefas' : 'excluir tarefa';
    }
    case 'ATUALIZAR_LIMITE_DIARIO_TAREFAS':
      return 'alterar capacidade diária';
    case 'ATUALIZAR_ANIMACOES':
      return 'alterar preferência de animações';
    case 'ATUALIZAR_TEMA':
      return 'alterar tema';
    case 'SALVAR_REFLEXAO_CONQUISTA':
      return 'salvar lembrança de conquista';
    case 'DEFINIR_FOCO_SEMANAL':
      return 'definir foco da semana';
    case 'LIMPAR_FOCO_SEMANAL':
      return 'limpar foco da semana';
    case 'ADICIONAR_BLOQUEIO_TAREFA':
      return 'adicionar bloqueio na tarefa';
    case 'REMOVER_BLOQUEIO_TAREFA':
      return 'remover bloqueio da tarefa';
    case 'ADICIONAR_BLOQUEIO_OBJETIVO':
      return 'adicionar bloqueio no objetivo';
    case 'REMOVER_BLOQUEIO_OBJETIVO':
      return 'remover bloqueio do objetivo';
    case 'ENCADEAR_TAREFAS_OBJETIVO':
      return 'encadear tarefas do objetivo';
    case 'LIMPAR_ENCADEAMENTO_OBJETIVO':
      return 'limpar sequência do objetivo';
    case 'CRIAR_TAG':
      return 'criar tag';
    case 'ATUALIZAR_TAG':
      return 'atualizar tag';
    case 'EXCLUIR_TAG':
      return 'excluir tag';
    case 'DEFINIR_TAGS_TAREFA':
      return 'alterar tags da tarefa';
  }
}

function empilharHistorico(
  pilha: readonly EntradaHistorico[],
  entrada: EntradaHistorico,
): readonly EntradaHistorico[] {
  const proxima = [...pilha, entrada];
  return proxima.length > LIMITE_HISTORICO
    ? proxima.slice(proxima.length - LIMITE_HISTORICO)
    : proxima;
}

export function calcularFeedbackTransicao(
  anterior: EstadoProvider,
  proximoEstado: EstadoApp,
  acao: AcaoApp,
  hojeReferencia: DataLocal,
  eventoId: string,
): FeedbackAtivo {
  if (
    anterior.estado.mapaAtivoId !== proximoEstado.mapaAtivoId ||
    acao.type === 'EXCLUIR_MAPA'
  ) {
    return FEEDBACK_VAZIO;
  }

  const mapasAnterioresPorId = new Map(
    anterior.estado.mapas.map((mapa) => [mapa.id, mapa]),
  );

  let avisoTarefa = anterior.feedback.avisoTarefa;
  if (acao.type === 'CONCLUIR_TAREFA' || acao.type === 'CONCLUIR_TAREFAS') {
    const feitasAntes = anterior.estado.mapas.reduce(
      (acumulado, mapa) => acumulado + contarTarefasConcluidas(mapa.tarefas),
      0,
    );
    const feitasDepois = proximoEstado.mapas.reduce(
      (acumulado, mapa) => acumulado + contarTarefasConcluidas(mapa.tarefas),
      0,
    );
    const quantidadeConcluida = Math.max(1, feitasDepois - feitasAntes);
    const hoje = acao.payload.hoje ?? hojeReferencia;
    const tarefasDeHoje = proximoEstado.mapas.flatMap((mapa) =>
      listarTarefasDeHoje(mapa.objetivos, mapa.tarefas, hoje),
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

  const novasConquistasPorMapa = proximoEstado.mapas.flatMap((mapaProximo) => {
    const mapaAnterior = mapasAnterioresPorId.get(mapaProximo.id);
    const conquistasAnteriores = mapaAnterior?.conquistas.length ?? 0;
    const novas = mapaProximo.conquistas.slice(conquistasAnteriores);
    return novas.map((conquista) => ({ conquista, mapa: mapaProximo }));
  });

  if (novasConquistasPorMapa.length > 0) {
    const proximosMarcos = [...marcos];
    const proximasCelebracoes = [...celebracoes];

    for (const { conquista, mapa: mapaProximo } of novasConquistasPorMapa) {
      const objetivo = mapaProximo.objetivos.find(
        (item) => item.id === conquista.objetivoId,
      );
      if (!objetivo) {
        continue;
      }

      if (conquista.tipo === 'marco' && conquista.marco !== 100) {
        const progresso = progressoAgregado(
          objetivo.id,
          mapaProximo.objetivos,
          mapaProximo.tarefas,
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
          const ehMeta = mapaProximo.objetivos.some(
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
              mapaProximo.objetivos,
              mapaProximo.tarefas,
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
  } else if (
    acao.type === 'EXCLUIR_ITENS_EM_LOTE' &&
    acao.payload.objetivoIds.length > 0
  ) {
    const idsRemovidos = new Set(acao.payload.objetivoIds);
    marcos = marcos.filter((item) => !idsRemovidos.has(item.objetivoId));
    celebracoes = celebracoes.filter(
      (item) => !idsRemovidos.has(item.objetivoId),
    );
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

    case 'DISPENSAR_AVISO_HISTORICO':
      if (atual.avisoHistorico === null) {
        return atual;
      }
      return {
        ...atual,
        avisoHistorico: null,
      };

    case 'MOVER_NOS_GRAFO': {
      const entradas = Object.entries(acao.posicoes);
      if (entradas.length === 0 || !acao.mapaId) {
        return atual;
      }

      const atuaisMapa = atual.posicoesGrafoPorMapa[acao.mapaId] ?? {};
      let mudou = false;
      const proximoMapa: Record<string, PosicaoMapa> = { ...atuaisMapa };

      for (const [chave, pos] of entradas) {
        const anterior = atuaisMapa[chave];
        if (!anterior || anterior.x !== pos.x || anterior.y !== pos.y) {
          proximoMapa[chave] = { x: pos.x, y: pos.y };
          mudou = true;
        }
      }

      if (!mudou) {
        return atual;
      }

      const proximasPosicoes: PosicoesGrafoPorMapa = {
        ...atual.posicoesGrafoPorMapa,
        [acao.mapaId]: proximoMapa,
      };
      const registrar = acao.registrarNoHistorico !== false;
      const descricao =
        entradas.length > 1
          ? 'mover itens no Grafo'
          : 'mover item no Grafo';

      return {
        ...atual,
        posicoesGrafoPorMapa: proximasPosicoes,
        historicoPassado: registrar
          ? empilharHistorico(atual.historicoPassado, {
              estado: atual.estado,
              posicoesGrafoPorMapa: atual.posicoesGrafoPorMapa,
              descricao,
            })
          : atual.historicoPassado,
        historicoFuturo: registrar ? [] : atual.historicoFuturo,
        avisoHistorico: registrar ? null : atual.avisoHistorico,
      };
    }

    case 'REORGANIZAR_GRAFO': {
      const atuaisMapa = atual.posicoesGrafoPorMapa[acao.mapaId];
      if (!atuaisMapa || Object.keys(atuaisMapa).length === 0) {
        return atual;
      }

      const proximasPosicoes: Record<
        string,
        Readonly<Record<string, PosicaoMapa>>
      > = { ...atual.posicoesGrafoPorMapa };
      delete proximasPosicoes[acao.mapaId];

      return {
        ...atual,
        posicoesGrafoPorMapa: proximasPosicoes,
        historicoPassado: empilharHistorico(atual.historicoPassado, {
          estado: atual.estado,
          posicoesGrafoPorMapa: atual.posicoesGrafoPorMapa,
          descricao: 'reorganizar grafo',
        }),
        historicoFuturo: [],
        avisoHistorico: null,
      };
    }

    case 'DESFAZER': {
      if (atual.historicoPassado.length === 0) {
        return atual;
      }
      const ultima = atual.historicoPassado[atual.historicoPassado.length - 1];
      const proximoEstado = ultima.estado;

      return {
        ...atual,
        estado: proximoEstado,
        estadoReal: atual.modoExemplo ? atual.estadoReal : proximoEstado,
        posicoesGrafoPorMapa: ultima.posicoesGrafoPorMapa,
        revisaoHistorico: atual.revisaoHistorico + 1,
        feedback: FEEDBACK_VAZIO,
        historicoPassado: atual.historicoPassado.slice(0, -1),
        historicoFuturo: empilharHistorico(atual.historicoFuturo, {
          estado: atual.estado,
          posicoesGrafoPorMapa: atual.posicoesGrafoPorMapa,
          descricao: ultima.descricao,
        }),
        avisoHistorico: {
          id: acao.eventoId ?? 'evento-historico',
          tipo: 'desfazer',
          mensagem: `Desfeito: ${ultima.descricao}.`,
        },
      };
    }

    case 'REFAZER': {
      if (atual.historicoFuturo.length === 0) {
        return atual;
      }
      const proxima = atual.historicoFuturo[atual.historicoFuturo.length - 1];
      const proximoEstado = proxima.estado;

      return {
        ...atual,
        estado: proximoEstado,
        estadoReal: atual.modoExemplo ? atual.estadoReal : proximoEstado,
        posicoesGrafoPorMapa: proxima.posicoesGrafoPorMapa,
        revisaoHistorico: atual.revisaoHistorico + 1,
        feedback: FEEDBACK_VAZIO,
        historicoPassado: empilharHistorico(atual.historicoPassado, {
          estado: atual.estado,
          posicoesGrafoPorMapa: atual.posicoesGrafoPorMapa,
          descricao: proxima.descricao,
        }),
        historicoFuturo: atual.historicoFuturo.slice(0, -1),
        avisoHistorico: {
          id: acao.eventoId ?? 'evento-historico',
          tipo: 'refazer',
          mensagem: `Refeito: ${proxima.descricao}.`,
        },
      };
    }

    case 'ENTRAR_MODO_EXEMPLO':
      return {
        ...atual,
        estado: acao.estadoExemplo,
        posicoesGrafoPorMapa: {},
        modoExemplo: true,
        versaoSessao: atual.versaoSessao + 1,
        feedback: FEEDBACK_VAZIO,
        historicoPassado: [],
        historicoFuturo: [],
        avisoHistorico: null,
      };

    case 'RESETAR_MODO_EXEMPLO':
      if (!atual.modoExemplo) {
        return atual;
      }
      return {
        ...atual,
        estado: acao.estadoExemplo,
        posicoesGrafoPorMapa: {},
        versaoSessao: atual.versaoSessao + 1,
        feedback: FEEDBACK_VAZIO,
        historicoPassado: [],
        historicoFuturo: [],
        avisoHistorico: null,
      };

    case 'SAIR_MODO_EXEMPLO':
      if (!atual.modoExemplo) {
        return atual;
      }
      return {
        ...atual,
        estado: atual.estadoReal,
        posicoesGrafoPorMapa: {},
        modoExemplo: false,
        versaoSessao: atual.versaoSessao + 1,
        feedback: FEEDBACK_VAZIO,
        historicoPassado: [],
        historicoFuturo: [],
        avisoHistorico: null,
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
      const descricaoHistorico = descreverAcaoParaHistorico(acao.acao);
      const registrarNoHistorico = descricaoHistorico !== null;

      return {
        ...atual,
        estado: proximoEstado,
        estadoReal: atual.modoExemplo ? atual.estadoReal : proximoEstado,
        feedback: proximoFeedback,
        historicoPassado: registrarNoHistorico
          ? empilharHistorico(atual.historicoPassado, {
              estado: atual.estado,
              posicoesGrafoPorMapa: atual.posicoesGrafoPorMapa,
              descricao: descricaoHistorico,
            })
          : atual.historicoPassado,
        historicoFuturo: registrarNoHistorico ? [] : atual.historicoFuturo,
        avisoHistorico: registrarNoHistorico ? null : atual.avisoHistorico,
      };
    }
  }
}
