import {
  chaveNoObjetivo,
  chaveNoTarefa,
  conectarTarefa,
  desconectarTarefa,
  extrairMotivoFalhaConexaoTarefa,
  organizarPorDia,
} from '../dominio/mapa';
import { todasTarefasConcluidas } from '../dominio/progresso';
import {
  extrairMotivoFalhaReplanejamento,
  gerarTarefas,
  replanejar,
  replanejarAtrasadas,
} from '../dominio/tarefas';
import type {
  DataLocal,
  DiaDaSemana,
  EstadoApp,
  Objetivo,
  PosicaoMapa,
  StatusObjetivo,
  Tarefa,
} from '../dominio/tipos';

const TODOS_OS_DIAS: readonly DiaDaSemana[] = [0, 1, 2, 3, 4, 5, 6];

export type PlanoInicialObjetivo =
  | {
      readonly modo: 'quantidade';
      readonly quantidadeTarefas: number;
    }
  | {
      readonly modo: 'unidades';
      readonly nomeUnidade: string;
      readonly primeiraUnidade: number;
      readonly ultimaUnidade: number;
      readonly tarefasPorUnidade: number;
    }
  | {
      readonly modo: 'livre';
    };

export interface PayloadCriarObjetivo {
  readonly idObjetivo: string;
  readonly titulo: string;
  readonly plano: PlanoInicialObjetivo;
  readonly prazo: DataLocal;
  readonly diasAtivos?: readonly DiaDaSemana[];
  readonly hoje: DataLocal;
  readonly criadoEm: string;
  readonly criarIdTarefa?: () => string;
}

export type AcaoApp =
  | {
      readonly type: 'CRIAR_OBJETIVO';
      readonly payload: PayloadCriarObjetivo;
    }
  | {
      readonly type: 'EDITAR_OBJETIVO';
      readonly payload: {
        readonly objetivoId: string;
        readonly titulo: string;
        readonly prazo: DataLocal;
        readonly diasAtivos: readonly DiaDaSemana[];
      };
    }
  | {
      readonly type: 'PAUSAR_OBJETIVO';
      readonly payload: {
        readonly objetivoId: string;
      };
    }
  | {
      readonly type: 'RETOMAR_OBJETIVO';
      readonly payload: {
        readonly objetivoId: string;
      };
    }
  | {
      readonly type: 'CONCLUIR_OBJETIVO';
      readonly payload: {
        readonly objetivoId: string;
      };
    }
  | {
      readonly type: 'EXCLUIR_OBJETIVO';
      readonly payload: {
        readonly objetivoId: string;
      };
    }
  | {
      readonly type: 'CONCLUIR_TAREFA';
      readonly payload: {
        readonly tarefaId: string;
        readonly concluidaEm: string;
      };
    }
  | {
      readonly type: 'REABRIR_TAREFA';
      readonly payload: {
        readonly tarefaId: string;
      };
    }
  | {
      readonly type: 'MOVER_NO';
      readonly payload: {
        readonly chaveNo: string;
        readonly posicao: PosicaoMapa;
      };
    }
  | {
      readonly type: 'ORGANIZAR_POR_DIA';
    }
  | {
      readonly type: 'DISTRIBUIR_OBJETIVO';
      readonly payload: {
        readonly objetivoId: string;
        readonly hoje: DataLocal;
      };
    }
  | {
      readonly type: 'REPLANEJAR_ATRASADAS';
      readonly payload: {
        readonly hoje: DataLocal;
      };
    }
  | {
      readonly type: 'CRIAR_TAREFA_LIVRE';
      readonly payload: {
        readonly idTarefa: string;
        readonly titulo: string;
        readonly posicao?: PosicaoMapa;
      };
    }
  | {
      readonly type: 'EDITAR_TITULO_TAREFA';
      readonly payload: {
        readonly tarefaId: string;
        readonly titulo: string;
      };
    }
  | {
      readonly type: 'CONECTAR_TAREFA';
      readonly payload: {
        readonly tarefaId: string;
        readonly objetivoId: string;
      };
    }
  | {
      readonly type: 'DESCONECTAR_TAREFA';
      readonly payload: {
        readonly tarefaId: string;
      };
    };

function camposDeUnidadeDoPlano(
  plano: PlanoInicialObjetivo,
): Pick<
  Objetivo,
  'nomeUnidade' | 'primeiraUnidade' | 'ultimaUnidade' | 'tarefasPorUnidade'
> {
  switch (plano.modo) {
    case 'quantidade': {
      const temTarefas = plano.quantidadeTarefas > 0;
      return {
        nomeUnidade: 'Tarefa',
        primeiraUnidade: temTarefas ? 1 : null,
        ultimaUnidade: temTarefas ? plano.quantidadeTarefas : null,
        tarefasPorUnidade: 1,
      };
    }

    case 'unidades': {
      const nomeLimpo = plano.nomeUnidade.trim();
      return {
        nomeUnidade: nomeLimpo.length > 0 ? nomeLimpo : 'Tarefa',
        primeiraUnidade: plano.primeiraUnidade,
        ultimaUnidade: plano.ultimaUnidade,
        tarefasPorUnidade: plano.tarefasPorUnidade,
      };
    }

    case 'livre':
      return {
        nomeUnidade: null,
        primeiraUnidade: null,
        ultimaUnidade: null,
        tarefasPorUnidade: 1,
      };
  }
}

function normalizarDiasAtivos(
  diasAtivos?: readonly DiaDaSemana[],
): DiaDaSemana[] {
  if (diasAtivos === undefined) {
    return [...TODOS_OS_DIAS];
  }

  return Array.from(new Set(diasAtivos)).sort((a, b) => a - b);
}

function atualizarStatusObjetivo(
  estado: EstadoApp,
  objetivoId: string,
  novoStatus: StatusObjetivo,
): EstadoApp {
  const alvo = estado.objetivos.find((objetivo) => objetivo.id === objetivoId);
  if (!alvo || alvo.status === novoStatus) {
    return estado;
  }

  return {
    ...estado,
    objetivos: estado.objetivos.map((objetivo) =>
      objetivo.id === objetivoId
        ? { ...objetivo, status: novoStatus }
        : objetivo,
    ),
  };
}

function atualizarPosicoesAposReplanejamento(
  estado: EstadoApp,
  novasTarefas: readonly Tarefa[],
  idsObjetivosReplanejados: ReadonlySet<string>,
): Record<string, PosicaoMapa> {
  const posicoesOrganizadas = organizarPorDia({
    objetivos: estado.objetivos,
    tarefas: novasTarefas,
  });
  const novasPosicoes: Record<string, PosicaoMapa> = {
    ...estado.mapa.posicoes,
  };

  for (const objetivoId of idsObjetivosReplanejados) {
    const chaveObj = chaveNoObjetivo(objetivoId);
    const posAtualObj = estado.mapa.posicoes[chaveObj];
    const posOrgObj = posicoesOrganizadas[chaveObj];
    const deltaX = posAtualObj && posOrgObj ? posAtualObj.x - posOrgObj.x : 0;
    const deltaY = posAtualObj && posOrgObj ? posAtualObj.y - posOrgObj.y : 0;

    if (!posAtualObj && posOrgObj) {
      novasPosicoes[chaveObj] = posOrgObj;
    }

    for (const tarefa of novasTarefas) {
      if (tarefa.objetivoId !== objetivoId) {
        continue;
      }
      const chaveTar = chaveNoTarefa(tarefa.id);
      const posOrgTar = posicoesOrganizadas[chaveTar];
      if (posOrgTar) {
        novasPosicoes[chaveTar] = {
          x: posOrgTar.x + deltaX,
          y: posOrgTar.y + deltaY,
        };
      }
    }
  }

  return novasPosicoes;
}

export function estadoReducer(estado: EstadoApp, acao: AcaoApp): EstadoApp {
  switch (acao.type) {
    case 'CRIAR_OBJETIVO': {
      const {
        idObjetivo,
        titulo,
        plano,
        prazo,
        diasAtivos,
        hoje,
        criadoEm,
        criarIdTarefa,
      } = acao.payload;

      const novoObjetivo: Objetivo = {
        id: idObjetivo,
        titulo: titulo.trim(),
        ...camposDeUnidadeDoPlano(plano),
        prazo,
        diasAtivos: normalizarDiasAtivos(diasAtivos),
        status: 'ativo',
        criadoEm,
      };

      const tarefasGeradas = gerarTarefas(novoObjetivo, hoje, criarIdTarefa);
      const novosObjetivos = [...estado.objetivos, novoObjetivo];
      const novasTarefas = [...estado.tarefas, ...tarefasGeradas];
      const posicoesOrganizadas = organizarPorDia({
        objetivos: novosObjetivos,
        tarefas: novasTarefas,
      });

      return {
        ...estado,
        objetivos: novosObjetivos,
        tarefas: novasTarefas,
        mapa: {
          posicoes: {
            ...posicoesOrganizadas,
            ...estado.mapa.posicoes,
          },
        },
      };
    }

    case 'EDITAR_OBJETIVO': {
      const { objetivoId, titulo, prazo, diasAtivos } = acao.payload;
      const tituloLimpo = titulo.trim();
      const diasNormalizados = normalizarDiasAtivos(diasAtivos);
      if (
        tituloLimpo.length === 0 ||
        prazo.trim().length === 0 ||
        diasNormalizados.length === 0
      ) {
        return estado;
      }

      const existe = estado.objetivos.some(
        (objetivo) => objetivo.id === objetivoId,
      );
      if (!existe) {
        return estado;
      }

      return {
        ...estado,
        objetivos: estado.objetivos.map((objetivo) =>
          objetivo.id === objetivoId
            ? {
                ...objetivo,
                titulo: tituloLimpo,
                prazo,
                diasAtivos: diasNormalizados,
              }
            : objetivo,
        ),
      };
    }

    case 'PAUSAR_OBJETIVO':
      return atualizarStatusObjetivo(estado, acao.payload.objetivoId, 'pausado');

    case 'RETOMAR_OBJETIVO':
      return atualizarStatusObjetivo(estado, acao.payload.objetivoId, 'ativo');

    case 'CONCLUIR_OBJETIVO':
      return atualizarStatusObjetivo(
        estado,
        acao.payload.objetivoId,
        'concluido',
      );

    case 'EXCLUIR_OBJETIVO': {
      const { objetivoId } = acao.payload;
      const existe = estado.objetivos.some(
        (objetivo) => objetivo.id === objetivoId,
      );
      if (!existe) {
        return estado;
      }

      const chavesRemovidas = new Set<string>([chaveNoObjetivo(objetivoId)]);
      const novasTarefas = estado.tarefas.filter((tarefa) => {
        if (tarefa.objetivoId === objetivoId) {
          chavesRemovidas.add(chaveNoTarefa(tarefa.id));
          return false;
        }
        return true;
      });

      const novasPosicoes: Record<string, PosicaoMapa> = {};
      for (const [chave, posicao] of Object.entries(estado.mapa.posicoes)) {
        if (!chavesRemovidas.has(chave)) {
          novasPosicoes[chave] = posicao;
        }
      }

      return {
        ...estado,
        objetivos: estado.objetivos.filter(
          (objetivo) => objetivo.id !== objetivoId,
        ),
        tarefas: novasTarefas,
        mapa: {
          posicoes: novasPosicoes,
        },
      };
    }

    case 'CONCLUIR_TAREFA': {
      const { tarefaId, concluidaEm } = acao.payload;
      const tarefaAlvo = estado.tarefas.find(
        (tarefa) => tarefa.id === tarefaId,
      );
      if (!tarefaAlvo || tarefaAlvo.status === 'feita') {
        return estado;
      }

      const novasTarefas = estado.tarefas.map((tarefa) =>
        tarefa.id === tarefaId
          ? {
              ...tarefa,
              status: 'feita' as const,
              concluidaEm,
            }
          : tarefa,
      );

      let novosObjetivos = estado.objetivos;
      if (tarefaAlvo.objetivoId !== null) {
        const tarefasDoObjetivo = novasTarefas.filter(
          (tarefa) => tarefa.objetivoId === tarefaAlvo.objetivoId,
        );
        if (todasTarefasConcluidas(tarefasDoObjetivo)) {
          novosObjetivos = estado.objetivos.map((objetivo) =>
            objetivo.id === tarefaAlvo.objetivoId
              ? { ...objetivo, status: 'concluido' as const }
              : objetivo,
          );
        }
      }

      return {
        ...estado,
        objetivos: novosObjetivos,
        tarefas: novasTarefas,
      };
    }

    case 'REABRIR_TAREFA': {
      const { tarefaId } = acao.payload;
      const tarefaAlvo = estado.tarefas.find(
        (tarefa) => tarefa.id === tarefaId,
      );
      if (!tarefaAlvo || tarefaAlvo.status === 'pendente') {
        return estado;
      }

      const novasTarefas = estado.tarefas.map((tarefa) =>
        tarefa.id === tarefaId
          ? {
              ...tarefa,
              status: 'pendente' as const,
              concluidaEm: null,
            }
          : tarefa,
      );

      let novosObjetivos = estado.objetivos;
      if (tarefaAlvo.objetivoId !== null) {
        novosObjetivos = estado.objetivos.map((objetivo) =>
          objetivo.id === tarefaAlvo.objetivoId &&
          objetivo.status === 'concluido'
            ? { ...objetivo, status: 'ativo' as const }
            : objetivo,
        );
      }

      return {
        ...estado,
        objetivos: novosObjetivos,
        tarefas: novasTarefas,
      };
    }

    case 'MOVER_NO': {
      const { chaveNo, posicao } = acao.payload;
      return {
        ...estado,
        mapa: {
          posicoes: {
            ...estado.mapa.posicoes,
            [chaveNo]: posicao,
          },
        },
      };
    }

    case 'ORGANIZAR_POR_DIA': {
      return {
        ...estado,
        mapa: {
          posicoes: organizarPorDia({
            objetivos: estado.objetivos,
            tarefas: estado.tarefas,
          }),
        },
      };
    }

    case 'DISTRIBUIR_OBJETIVO': {
      const { objetivoId, hoje } = acao.payload;
      const objetivo = estado.objetivos.find((item) => item.id === objetivoId);
      if (!objetivo) {
        return estado;
      }

      let novasTarefas: Tarefa[];
      try {
        novasTarefas = replanejar(objetivo, estado.tarefas, hoje);
      } catch (erro) {
        if (extrairMotivoFalhaReplanejamento(erro) !== null) {
          return estado;
        }
        throw erro;
      }

      const novasPosicoes = atualizarPosicoesAposReplanejamento(
        estado,
        novasTarefas,
        new Set([objetivoId]),
      );

      return {
        ...estado,
        tarefas: novasTarefas,
        mapa: {
          posicoes: novasPosicoes,
        },
      };
    }

    case 'REPLANEJAR_ATRASADAS': {
      const { hoje } = acao.payload;
      const resultado = replanejarAtrasadas(
        estado.objetivos,
        estado.tarefas,
        hoje,
      );
      if (resultado.replanejados.length === 0) {
        return estado;
      }

      const novasPosicoes = atualizarPosicoesAposReplanejamento(
        estado,
        resultado.tarefas,
        new Set(resultado.replanejados),
      );

      return {
        ...estado,
        tarefas: resultado.tarefas,
        mapa: {
          posicoes: novasPosicoes,
        },
      };
    }

    case 'CRIAR_TAREFA_LIVRE': {
      const { idTarefa, titulo, posicao } = acao.payload;
      const tituloLimpo = titulo.trim();
      const novaTarefa: Tarefa = {
        id: idTarefa,
        objetivoId: null,
        unidade: null,
        parte: null,
        titulo: tituloLimpo.length > 0 ? tituloLimpo : 'Nova tarefa',
        dataPlanejada: null,
        status: 'pendente',
        concluidaEm: null,
      };
      const novasTarefas = [...estado.tarefas, novaTarefa];
      const chave = chaveNoTarefa(idTarefa);
      const posicaoFinal: PosicaoMapa = posicao
        ? {
            x: Math.round(posicao.x),
            y: Math.round(posicao.y),
          }
        : (organizarPorDia({
            objetivos: estado.objetivos,
            tarefas: novasTarefas,
          })[chave] ?? { x: 320, y: 0 });

      return {
        ...estado,
        tarefas: novasTarefas,
        mapa: {
          posicoes: {
            ...estado.mapa.posicoes,
            [chave]: posicaoFinal,
          },
        },
      };
    }

    case 'EDITAR_TITULO_TAREFA': {
      const { tarefaId, titulo } = acao.payload;
      const tituloLimpo = titulo.trim();
      if (tituloLimpo.length === 0) {
        return estado;
      }

      const alvo = estado.tarefas.find((tarefa) => tarefa.id === tarefaId);
      if (!alvo || alvo.titulo === tituloLimpo) {
        return estado;
      }

      return {
        ...estado,
        tarefas: estado.tarefas.map((tarefa) =>
          tarefa.id === tarefaId ? { ...tarefa, titulo: tituloLimpo } : tarefa,
        ),
      };
    }

    case 'CONECTAR_TAREFA': {
      const { tarefaId, objetivoId } = acao.payload;
      const objetivoAlvo = estado.objetivos.find(
        (objetivo) => objetivo.id === objetivoId,
      );
      if (!objetivoAlvo) {
        return estado;
      }

      const tarefaAlvo = estado.tarefas.find(
        (tarefa) => tarefa.id === tarefaId,
      );
      if (!tarefaAlvo || tarefaAlvo.objetivoId === objetivoId) {
        return estado;
      }

      let novasTarefas: Tarefa[];
      try {
        novasTarefas = conectarTarefa(estado.tarefas, tarefaId, objetivoId);
      } catch (erro) {
        if (extrairMotivoFalhaConexaoTarefa(erro) !== null) {
          return estado;
        }
        throw erro;
      }

      const novosObjetivos =
        tarefaAlvo.status === 'pendente' && objetivoAlvo.status === 'concluido'
          ? estado.objetivos.map((objetivo) =>
              objetivo.id === objetivoId
                ? { ...objetivo, status: 'ativo' as const }
                : objetivo,
            )
          : estado.objetivos;

      return {
        ...estado,
        objetivos: novosObjetivos,
        tarefas: novasTarefas,
      };
    }

    case 'DESCONECTAR_TAREFA': {
      const { tarefaId } = acao.payload;
      const tarefaAlvo = estado.tarefas.find(
        (tarefa) => tarefa.id === tarefaId,
      );
      if (
        !tarefaAlvo ||
        (tarefaAlvo.objetivoId === null && tarefaAlvo.dataPlanejada === null)
      ) {
        return estado;
      }

      let novasTarefas: Tarefa[];
      try {
        novasTarefas = desconectarTarefa(estado.tarefas, tarefaId);
      } catch (erro) {
        if (extrairMotivoFalhaConexaoTarefa(erro) !== null) {
          return estado;
        }
        throw erro;
      }

      return {
        ...estado,
        tarefas: novasTarefas,
      };
    }
  }
}
