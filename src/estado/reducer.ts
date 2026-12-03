import {
  detectarNovasConquistas,
  normalizarPreferenciaAnimacoes,
} from '../dominio/conquistas';
import { formatarDataLocal } from '../dominio/datas';
import { podeSerFilho, progressoAgregado } from '../dominio/hierarquia';
import {
  calcularPosicaoNovaTarefaNoObjetivo,
  chaveNoObjetivo,
  chaveNoTarefa,
  conectarTarefa,
  conectarTarefas,
  desconectarTarefa,
  desconectarTarefas,
  extrairMotivoFalhaConexaoTarefa,
  organizarPorDia,
} from '../dominio/mapa';
import { normalizarImportancia } from '../dominio/prioridade';
import { todasTarefasConcluidas } from '../dominio/progresso';
import {
  extrairMotivoFalhaReplanejamento,
  gerarTarefas,
  replanejar,
  replanejarAtrasadas,
} from '../dominio/tarefas';
import type {
  Conquista,
  DataLocal,
  DiaDaSemana,
  EstadoApp,
  ImportanciaObjetivo,
  Objetivo,
  PosicaoMapa,
  PreferenciaAnimacoes,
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
  readonly paiId?: string | null;
  readonly importancia?: ImportanciaObjetivo;
  readonly recompensa?: string | null;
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
        readonly paiId?: string | null;
        readonly importancia?: ImportanciaObjetivo;
        readonly recompensa?: string | null;
        readonly prazo: DataLocal;
        readonly diasAtivos: readonly DiaDaSemana[];
      };
    }
  | {
      readonly type: 'DEFINIR_PAI_OBJETIVO';
      readonly payload: {
        readonly objetivoId: string;
        readonly paiId: string | null;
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
        readonly hoje?: DataLocal;
        readonly criarIdConquista?: () => string;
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
        readonly hoje?: DataLocal;
        readonly criarIdConquista?: () => string;
      };
    }
  | {
      readonly type: 'CONCLUIR_TAREFAS';
      readonly payload: {
        readonly tarefaIds: readonly string[];
        readonly concluidaEm: string;
        readonly hoje?: DataLocal;
        readonly criarIdConquista?: () => string;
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
      readonly type: 'MOVER_NOS';
      readonly payload: {
        readonly posicoes: Readonly<Record<string, PosicaoMapa>>;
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
      readonly type: 'CRIAR_TAREFA_NO_OBJETIVO';
      readonly payload: {
        readonly idTarefa: string;
        readonly objetivoId: string;
        readonly titulo: string;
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
      readonly type: 'CONECTAR_TAREFAS';
      readonly payload: {
        readonly tarefaIds: readonly string[];
        readonly objetivoId: string;
      };
    }
  | {
      readonly type: 'DESCONECTAR_TAREFA';
      readonly payload: {
        readonly tarefaId: string;
      };
    }
  | {
      readonly type: 'DESCONECTAR_TAREFAS';
      readonly payload: {
        readonly tarefaIds: readonly string[];
      };
    }
  | {
      readonly type: 'EXCLUIR_TAREFAS';
      readonly payload: {
        readonly tarefaIds: readonly string[];
      };
    }
  | {
      readonly type: 'ATUALIZAR_LIMITE_DIARIO_TAREFAS';
      readonly payload: {
        readonly limiteDiarioTarefas: number;
      };
    }
  | {
      readonly type: 'ATUALIZAR_ANIMACOES';
      readonly payload: {
        readonly animacoes: PreferenciaAnimacoes;
      };
    }
  | {
      readonly type: 'SALVAR_REFLEXAO_CONQUISTA';
      readonly payload: {
        readonly conquistaId: string;
        readonly reflexao: string | null;
      };
    };

function normalizarTextoOpcional(valor?: string | null): string | null {
  if (typeof valor !== 'string') {
    return null;
  }
  const limpo = valor.trim();
  return limpo.length > 0 ? limpo : null;
}

function extrairDataConclusao(
  concluidaEm: string,
  hoje?: DataLocal,
): DataLocal {
  if (hoje) {
    return hoje;
  }
  const texto = concluidaEm.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    return texto;
  }
  const data = new Date(texto);
  if (!Number.isNaN(data.getTime())) {
    return formatarDataLocal(data);
  }
  return '1970-01-01';
}

function criarIdConquistaPadrao(): string {
  return crypto.randomUUID();
}

function coletarCadeiaAncestrais(
  objetivos: readonly Objetivo[],
  idsIniciais: ReadonlySet<string>,
): Set<string> {
  const porId = new Map(objetivos.map((objetivo) => [objetivo.id, objetivo]));
  const cadeia = new Set<string>();

  for (const inicioId of idsIniciais) {
    let atualId: string | null = inicioId;
    while (atualId !== null && !cadeia.has(atualId)) {
      const obj = porId.get(atualId);
      if (!obj) {
        break;
      }
      cadeia.add(atualId);
      atualId = obj.paiId;
    }
  }

  return cadeia;
}

function concluirObjetivosEAncestraisCompletos(
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
  idsIniciais: ReadonlySet<string>,
): readonly Objetivo[] {
  if (idsIniciais.size === 0) {
    return objetivos;
  }

  const cadeia = coletarCadeiaAncestrais(objetivos, idsIniciais);
  const concluidos = new Set<string>();

  for (const id of cadeia) {
    const objetivo = objetivos.find((item) => item.id === id);
    if (!objetivo || objetivo.status === 'pausado' || objetivo.status === 'concluido') {
      continue;
    }
    const progresso = progressoAgregado(id, objetivos, tarefas);
    if (progresso.total > 0 && progresso.feitos === progresso.total) {
      concluidos.add(id);
    }
  }

  if (concluidos.size === 0) {
    return objetivos;
  }

  return objetivos.map((objetivo) =>
    concluidos.has(objetivo.id)
      ? { ...objetivo, status: 'concluido' as const }
      : objetivo,
  );
}

function reabrirObjetivosEAncestraisIncompletos(
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
  objetivoInicialId: string,
): readonly Objetivo[] {
  const cadeia = coletarCadeiaAncestrais(objetivos, new Set([objetivoInicialId]));
  const reabertos = new Set<string>();

  for (const id of cadeia) {
    const objetivo = objetivos.find((item) => item.id === id);
    if (!objetivo || objetivo.status !== 'concluido') {
      continue;
    }
    const progresso = progressoAgregado(id, objetivos, tarefas);
    if (progresso.feitos < progresso.total) {
      reabertos.add(id);
    }
  }

  if (reabertos.size === 0) {
    return objetivos;
  }

  return objetivos.map((objetivo) =>
    reabertos.has(objetivo.id)
      ? { ...objetivo, status: 'ativo' as const }
      : objetivo,
  );
}

function anexarConquistasDaTransicao(
  estadoAntes: EstadoApp,
  objetivosDepois: readonly Objetivo[],
  tarefasDepois: readonly Tarefa[],
  hoje: DataLocal,
  criarIdConquista: () => string = criarIdConquistaPadrao,
): readonly Conquista[] {
  const novas = detectarNovasConquistas({
    objetivosAntes: estadoAntes.objetivos,
    tarefasAntes: estadoAntes.tarefas,
    objetivosDepois,
    tarefasDepois,
    conquistasExistentes: estadoAntes.conquistas,
    hoje,
    criarId: criarIdConquista,
  });

  if (novas.length === 0) {
    return estadoAntes.conquistas;
  }

  return [...estadoAntes.conquistas, ...novas];
}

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
        paiId,
        importancia,
        recompensa,
        plano,
        prazo,
        diasAtivos,
        hoje,
        criadoEm,
        criarIdTarefa,
      } = acao.payload;

      const paiNormalizado =
        paiId && podeSerFilho(estado.objetivos, idObjetivo, paiId)
          ? paiId
          : null;

      const novoObjetivo: Objetivo = {
        id: idObjetivo,
        titulo: titulo.trim(),
        paiId: paiNormalizado,
        importancia: normalizarImportancia(importancia),
        recompensa: normalizarTextoOpcional(recompensa),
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
      const {
        objetivoId,
        titulo,
        paiId,
        importancia,
        recompensa,
        prazo,
        diasAtivos,
      } = acao.payload;
      const tituloLimpo = titulo.trim();
      const diasNormalizados = normalizarDiasAtivos(diasAtivos);
      if (
        tituloLimpo.length === 0 ||
        prazo.trim().length === 0 ||
        diasNormalizados.length === 0
      ) {
        return estado;
      }

      const alvo = estado.objetivos.find(
        (objetivo) => objetivo.id === objetivoId,
      );
      if (!alvo) {
        return estado;
      }

      const proximoPaiId = paiId !== undefined ? paiId : alvo.paiId;
      if (
        proximoPaiId !== alvo.paiId &&
        !podeSerFilho(estado.objetivos, objetivoId, proximoPaiId)
      ) {
        return estado;
      }

      return {
        ...estado,
        objetivos: estado.objetivos.map((objetivo) =>
          objetivo.id === objetivoId
            ? {
                ...objetivo,
                titulo: tituloLimpo,
                paiId: proximoPaiId,
                importancia:
                  importancia !== undefined
                    ? normalizarImportancia(importancia)
                    : objetivo.importancia,
                recompensa:
                  recompensa !== undefined
                    ? normalizarTextoOpcional(recompensa)
                    : objetivo.recompensa,
                prazo,
                diasAtivos: diasNormalizados,
              }
            : objetivo,
        ),
      };
    }

    case 'DEFINIR_PAI_OBJETIVO': {
      const { objetivoId, paiId } = acao.payload;
      const alvo = estado.objetivos.find(
        (objetivo) => objetivo.id === objetivoId,
      );
      if (!alvo || alvo.paiId === paiId) {
        return estado;
      }

      if (!podeSerFilho(estado.objetivos, objetivoId, paiId)) {
        return estado;
      }

      return {
        ...estado,
        objetivos: estado.objetivos.map((objetivo) =>
          objetivo.id === objetivoId ? { ...objetivo, paiId } : objetivo,
        ),
      };
    }

    case 'PAUSAR_OBJETIVO':
      return atualizarStatusObjetivo(estado, acao.payload.objetivoId, 'pausado');

    case 'RETOMAR_OBJETIVO':
      return atualizarStatusObjetivo(estado, acao.payload.objetivoId, 'ativo');

    case 'CONCLUIR_OBJETIVO': {
      const proximo = atualizarStatusObjetivo(
        estado,
        acao.payload.objetivoId,
        'concluido',
      );
      if (proximo === estado) {
        return estado;
      }

      if (!acao.payload.hoje) {
        return proximo;
      }

      return {
        ...proximo,
        conquistas: anexarConquistasDaTransicao(
          estado,
          proximo.objetivos,
          proximo.tarefas,
          acao.payload.hoje,
          acao.payload.criarIdConquista,
        ),
      };
    }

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
        objetivos: estado.objetivos
          .filter((objetivo) => objetivo.id !== objetivoId)
          .map((objetivo) =>
            objetivo.paiId === objetivoId
              ? { ...objetivo, paiId: null }
              : objetivo,
          ),
        tarefas: novasTarefas,
        conquistas: estado.conquistas.filter(
          (conquista) => conquista.objetivoId !== objetivoId,
        ),
        mapa: {
          posicoes: novasPosicoes,
        },
      };
    }

    case 'CONCLUIR_TAREFA': {
      const { tarefaId, concluidaEm, hoje, criarIdConquista } = acao.payload;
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

      const novosObjetivos =
        tarefaAlvo.objetivoId !== null
          ? concluirObjetivosEAncestraisCompletos(
              estado.objetivos,
              novasTarefas,
              new Set([tarefaAlvo.objetivoId]),
            )
          : estado.objetivos;

      const dataReferencia = extrairDataConclusao(concluidaEm, hoje);
      const novasConquistas = anexarConquistasDaTransicao(
        estado,
        novosObjetivos,
        novasTarefas,
        dataReferencia,
        criarIdConquista,
      );

      return {
        ...estado,
        objetivos: novosObjetivos,
        tarefas: novasTarefas,
        conquistas: novasConquistas,
      };
    }

    case 'CONCLUIR_TAREFAS': {
      const { tarefaIds, concluidaEm, hoje, criarIdConquista } = acao.payload;
      if (tarefaIds.length === 0) {
        return estado;
      }

      const idsUnicos = new Set(tarefaIds);
      const objetivosAfetados = new Set<string>();
      let concluiuAlguma = false;

      const novasTarefas = estado.tarefas.map((tarefa) => {
        if (!idsUnicos.has(tarefa.id) || tarefa.status === 'feita') {
          return tarefa;
        }
        concluiuAlguma = true;
        if (tarefa.objetivoId !== null) {
          objetivosAfetados.add(tarefa.objetivoId);
        }
        return {
          ...tarefa,
          status: 'feita' as const,
          concluidaEm,
        };
      });

      if (!concluiuAlguma) {
        return estado;
      }

      const novosObjetivos = concluirObjetivosEAncestraisCompletos(
        estado.objetivos,
        novasTarefas,
        objetivosAfetados,
      );

      const dataReferencia = extrairDataConclusao(concluidaEm, hoje);
      const novasConquistas = anexarConquistasDaTransicao(
        estado,
        novosObjetivos,
        novasTarefas,
        dataReferencia,
        criarIdConquista,
      );

      return {
        ...estado,
        objetivos: novosObjetivos,
        tarefas: novasTarefas,
        conquistas: novasConquistas,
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

      const novosObjetivos =
        tarefaAlvo.objetivoId !== null
          ? reabrirObjetivosEAncestraisIncompletos(
              estado.objetivos,
              novasTarefas,
              tarefaAlvo.objetivoId,
            )
          : estado.objetivos;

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

    case 'MOVER_NOS': {
      const entradas = Object.entries(acao.payload.posicoes);
      if (entradas.length === 0) {
        return estado;
      }

      return {
        ...estado,
        mapa: {
          posicoes: {
            ...estado.mapa.posicoes,
            ...acao.payload.posicoes,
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

    case 'CRIAR_TAREFA_NO_OBJETIVO': {
      const { idTarefa, objetivoId, titulo } = acao.payload;
      const objetivoAlvo = estado.objetivos.find(
        (objetivo) => objetivo.id === objetivoId,
      );
      if (!objetivoAlvo) {
        return estado;
      }

      const tituloLimpo = titulo.trim();
      const posicaoFinal = calcularPosicaoNovaTarefaNoObjetivo(objetivoId, {
        objetivos: estado.objetivos,
        tarefas: estado.tarefas,
        posicoes: estado.mapa.posicoes,
      });

      const novaTarefa: Tarefa = {
        id: idTarefa,
        objetivoId,
        unidade: null,
        parte: null,
        titulo: tituloLimpo.length > 0 ? tituloLimpo : 'Nova tarefa',
        dataPlanejada: null,
        status: 'pendente',
        concluidaEm: null,
      };
      const novasTarefas = [...estado.tarefas, novaTarefa];
      const novosObjetivos = reabrirObjetivosEAncestraisIncompletos(
        estado.objetivos,
        novasTarefas,
        objetivoId,
      );
      const chave = chaveNoTarefa(idTarefa);

      return {
        ...estado,
        objetivos: novosObjetivos,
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

    case 'CONECTAR_TAREFAS': {
      const { tarefaIds, objetivoId } = acao.payload;
      if (tarefaIds.length === 0) {
        return estado;
      }

      const objetivoAlvo = estado.objetivos.find(
        (objetivo) => objetivo.id === objetivoId,
      );
      if (!objetivoAlvo) {
        return estado;
      }

      let novasTarefas: Tarefa[];
      try {
        novasTarefas = conectarTarefas(estado.tarefas, tarefaIds, objetivoId);
      } catch (erro) {
        if (extrairMotivoFalhaConexaoTarefa(erro) !== null) {
          return estado;
        }
        throw erro;
      }

      const idsUnicos = new Set(tarefaIds);
      const entrouPendente = estado.tarefas.some(
        (tarefa) =>
          idsUnicos.has(tarefa.id) &&
          tarefa.status === 'pendente' &&
          tarefa.objetivoId !== objetivoId,
      );

      const novosObjetivos =
        entrouPendente && objetivoAlvo.status === 'concluido'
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

    case 'DESCONECTAR_TAREFAS': {
      const { tarefaIds } = acao.payload;
      if (tarefaIds.length === 0) {
        return estado;
      }

      let novasTarefas: Tarefa[];
      try {
        novasTarefas = desconectarTarefas(estado.tarefas, tarefaIds);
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

    case 'EXCLUIR_TAREFAS': {
      const { tarefaIds } = acao.payload;
      if (tarefaIds.length === 0) {
        return estado;
      }

      const idsParaExcluir = new Set(tarefaIds);
      const chavesRemovidas = new Set<string>();
      const objetivosAfetados = new Set<string>();
      let excluiuAlguma = false;

      const novasTarefas = estado.tarefas.filter((tarefa) => {
        if (!idsParaExcluir.has(tarefa.id)) {
          return true;
        }
        excluiuAlguma = true;
        chavesRemovidas.add(chaveNoTarefa(tarefa.id));
        if (tarefa.objetivoId !== null) {
          objetivosAfetados.add(tarefa.objetivoId);
        }
        return false;
      });

      if (!excluiuAlguma) {
        return estado;
      }

      const novasPosicoes: Record<string, PosicaoMapa> = {};
      for (const [chave, posicao] of Object.entries(estado.mapa.posicoes)) {
        if (!chavesRemovidas.has(chave)) {
          novasPosicoes[chave] = posicao;
        }
      }

      const objetivosConcluidos = new Set<string>();
      for (const objetivoId of objetivosAfetados) {
        const tarefasRestantes = novasTarefas.filter(
          (tarefa) => tarefa.objetivoId === objetivoId,
        );
        if (todasTarefasConcluidas(tarefasRestantes)) {
          objetivosConcluidos.add(objetivoId);
        }
      }

      const novosObjetivos =
        objetivosConcluidos.size > 0
          ? estado.objetivos.map((objetivo) =>
              objetivosConcluidos.has(objetivo.id) &&
              objetivo.status === 'ativo'
                ? { ...objetivo, status: 'concluido' as const }
                : objetivo,
            )
          : estado.objetivos;

      return {
        ...estado,
        objetivos: novosObjetivos,
        tarefas: novasTarefas,
        mapa: {
          posicoes: novasPosicoes,
        },
      };
    }

    case 'ATUALIZAR_LIMITE_DIARIO_TAREFAS': {
      const { limiteDiarioTarefas } = acao.payload;
      if (
        !Number.isSafeInteger(limiteDiarioTarefas) ||
        limiteDiarioTarefas < 1 ||
        limiteDiarioTarefas === estado.configuracoes.limiteDiarioTarefas
      ) {
        return estado;
      }

      return {
        ...estado,
        configuracoes: {
          ...estado.configuracoes,
          limiteDiarioTarefas,
        },
      };
    }

    case 'ATUALIZAR_ANIMACOES': {
      const animacoes = normalizarPreferenciaAnimacoes(
        acao.payload.animacoes,
        estado.configuracoes.animacoes,
      );
      if (animacoes === estado.configuracoes.animacoes) {
        return estado;
      }

      return {
        ...estado,
        configuracoes: {
          ...estado.configuracoes,
          animacoes,
        },
      };
    }

    case 'SALVAR_REFLEXAO_CONQUISTA': {
      const { conquistaId, reflexao } = acao.payload;
      const alvo = estado.conquistas.find(
        (conquista) => conquista.id === conquistaId,
      );
      if (!alvo) {
        return estado;
      }

      const reflexaoNormalizada = normalizarTextoOpcional(reflexao);
      if (alvo.reflexao === reflexaoNormalizada) {
        return estado;
      }

      return {
        ...estado,
        conquistas: estado.conquistas.map((conquista) =>
          conquista.id === conquistaId
            ? { ...conquista, reflexao: reflexaoNormalizada }
            : conquista,
        ),
      };
    }
  }
}
