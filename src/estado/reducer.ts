import {
  detectarNovasConquistas,
  normalizarPreferenciaAnimacoes,
} from '../dominio/conquistas';
import {
  normalizarPreferenciaTema,
  sanitizarCorCategoria,
} from '../dominio/cores';
import {
  ehDataLocalValida,
  extrairDataLocal,
  TODOS_OS_DIAS,
} from '../dominio/datas';
import {
  dependenciasValidasComNovoPai,
  encadearTarefasDoObjetivo,
  limparEncadeamentoDoObjetivo,
  limparReferenciasOrfas,
  objetivoEstaBloqueado,
  objetivoPodeConcluirEmCascata,
  podeBloquearObjetivo,
  podeBloquearTarefa,
  tarefaEstaBloqueada,
} from '../dominio/dependencias';
import {
  calcularImpactoExclusao,
  coletarIdsSubarvore,
  podeSerFilho,
  progressoAgregado,
} from '../dominio/hierarquia';
import {
  contarTarefasPendentesPorDiaNosMapas,
  extrairDatasPendentesDoObjetivo,
  verificarLimiteAoAgendarTarefa,
  verificarLimiteAoPlanejarDatas,
} from '../dominio/limiteDiario';
import {
  ehValorIconeValido,
  sanitizarIconeDataUrl,
  sanitizarLinkPersistido,
  validarLink,
} from '../dominio/links';
import {
  chaveNoLinkMapa,
  podeVincularMapa,
  validarRotuloLinkMapa,
} from '../dominio/linksMapas';
import {
  calcularPosicaoNovaTarefaNoObjetivo,
  chaveNoObjetivo,
  chaveNoTarefa,
  conectarTarefas,
  desconectarTarefas,
  extrairMotivoFalhaConexaoTarefa,
  normalizarDirecaoLayout,
  organizarPorDia,
  organizarSelecaoNoMapa,
  organizarTarefasDoObjetivo,
} from '../dominio/mapa';
import {
  adicionarMapa,
  atualizarMetadadosMapa,
  criarMapaPlanejamento,
  encontrarMapaDaConquista,
  encontrarMapaDaTarefa,
  encontrarMapaDoObjetivo,
  excluirMapaDoEstado,
  limparObjetivosDosFocosSemanais,
  obterMapaAtivo,
  sanitizarIconeMapa,
  selecionarMapaAtivo,
  validarDescricaoMapa,
  validarTituloMapa,
} from '../dominio/mapas';
import { normalizarPrioridade } from '../dominio/prioridade';
import { inicioDaSemana } from '../dominio/semana';
import {
  chaveComparacaoTag,
  encontrarTagPorNome,
  sanitizarTagIds,
  validarNomeTag,
} from '../dominio/tags';
import {
  extrairMotivoFalhaReplanejamento,
  gerarTarefas,
  replanejar,
  replanejarAtrasadasNosMapas,
} from '../dominio/tarefas';
import type {
  Configuracoes,
  Conquista,
  ConteudoMapa,
  CorCategoria,
  DataLocal,
  DiaDaSemana,
  DirecaoLayoutMapa,
  EstadoApp,
  IconeMapa,
  LinkMapa,
  MapaEstado,
  MapaPlanejamento,
  NivelPrioridade,
  Objetivo,
  PosicaoMapa,
  PreferenciaAnimacoes,
  PreferenciaTema,
  StatusObjetivo,
  Tag,
  Tarefa,
} from '../dominio/tipos';

interface EstadoMapaAtivo extends ConteudoMapa {
  readonly tags: readonly Tag[];
  readonly configuracoes: Configuracoes;
  readonly existentesExternosPorDia?: ReadonlyMap<DataLocal, number>;
}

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
  readonly prioridade?: NivelPrioridade;
  readonly cor?: CorCategoria | null;
  readonly tagIds?: readonly string[];
  readonly recompensa?: string | null;
  readonly link?: string | null;
  readonly iconeDataUrl?: string | null;
  readonly plano: PlanoInicialObjetivo;
  readonly prazo: DataLocal;
  readonly diasAtivos?: readonly DiaDaSemana[];
  readonly hoje: DataLocal;
  readonly criadoEm: string;
  readonly criarIdTarefa?: () => string;
}

export type AcaoMapa =
  | {
      readonly type: 'CRIAR_MAPA';
      readonly payload: {
        readonly idMapa: string;
        readonly titulo: string;
        readonly descricao?: string | null;
        readonly cor?: CorCategoria | null;
        readonly icone?: IconeMapa | null;
        readonly criadoEm: string;
        readonly ativar?: boolean;
      };
    }
  | {
      readonly type: 'ATUALIZAR_MAPA';
      readonly payload: {
        readonly mapaId: string;
        readonly titulo: string;
        readonly descricao?: string | null;
        readonly cor?: CorCategoria | null;
        readonly icone?: IconeMapa | null;
        readonly atualizadoEm: string;
      };
    }
  | {
      readonly type: 'EXCLUIR_MAPA';
      readonly payload: {
        readonly mapaId: string;
      };
    }
  | {
      readonly type: 'SELECIONAR_MAPA';
      readonly payload: {
        readonly mapaId: string;
      };
    }
  | {
      readonly type: 'ADICIONAR_LINK_MAPA';
      readonly payload: {
        readonly idLink: string;
        readonly mapaOrigemId: string;
        readonly mapaDestinoId: string;
        readonly objetivoId?: string | null;
        readonly rotulo?: string | null;
        readonly posicao?: PosicaoMapa;
      };
    }
  | {
      readonly type: 'CRIAR_E_LINKAR_MAPA';
      readonly payload: {
        readonly idMapa: string;
        readonly idLink: string;
        readonly mapaOrigemId: string;
        readonly titulo: string;
        readonly descricao?: string | null;
        readonly cor?: CorCategoria | null;
        readonly icone?: IconeMapa | null;
        readonly criadoEm: string;
        readonly objetivoId?: string | null;
        readonly rotulo?: string | null;
        readonly posicao?: PosicaoMapa;
      };
    }
  | {
      readonly type: 'ATUALIZAR_LINK_MAPA';
      readonly payload: {
        readonly mapaOrigemId: string;
        readonly linkId: string;
        readonly mapaDestinoId?: string;
        readonly objetivoId?: string | null;
        readonly rotulo?: string | null;
      };
    }
  | {
      readonly type: 'REMOVER_LINKS_MAPAS';
      readonly payload: {
        readonly mapaOrigemId: string;
        readonly linkIds: readonly string[];
      };
    };

export type AcaoGlobal =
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
      readonly type: 'ATUALIZAR_TEMA';
      readonly payload: {
        readonly tema: PreferenciaTema;
      };
    }
  | {
      readonly type: 'CRIAR_TAG';
      readonly payload: {
        readonly idTag: string;
        readonly nome: string;
        readonly cor: CorCategoria | null;
      };
    }
  | {
      readonly type: 'ATUALIZAR_TAG';
      readonly payload: {
        readonly tagId: string;
        readonly nome: string;
        readonly cor: CorCategoria | null;
      };
    }
  | {
      readonly type: 'EXCLUIR_TAG';
      readonly payload: {
        readonly tagId: string;
      };
    }
  | {
      readonly type: 'DEFINIR_FOCO_SEMANAL';
      readonly payload: {
        readonly inicioSemana: DataLocal;
        readonly objetivoId: string | null;
        readonly texto: string | null;
      };
    }
  | {
      readonly type: 'LIMPAR_FOCO_SEMANAL';
      readonly payload: {
        readonly inicioSemana: DataLocal;
      };
    }
  | {
      readonly type: 'REPLANEJAR_ATRASADAS';
      readonly payload: {
        readonly hoje: DataLocal;
        readonly escopoMapaId?: string | null;
      };
    };

export type AcaoConteudoMapa =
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
        readonly prioridade?: NivelPrioridade;
        readonly cor?: CorCategoria | null;
        readonly tagIds?: readonly string[];
        readonly recompensa?: string | null;
        readonly link?: string | null;
        readonly iconeDataUrl?: string | null;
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
        readonly concluidaEm: string;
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
      readonly type: 'ORGANIZAR_OBJETIVO';
      readonly payload: {
        readonly objetivoId: string;
        readonly direcao?: DirecaoLayoutMapa;
      };
    }
  | {
      readonly type: 'ORGANIZAR_SELECAO';
      readonly payload: {
        readonly chavesSelecionadas: readonly string[];
        readonly direcao: DirecaoLayoutMapa;
      };
    }
  | {
      readonly type: 'ALTERNAR_RECOLHIMENTO_OBJETIVO';
      readonly payload: {
        readonly objetivoId: string;
      };
    }
  | {
      readonly type: 'EXPANDIR_OBJETIVOS';
      readonly payload: {
        readonly objetivoIds: readonly string[];
      };
    }
  | {
      readonly type: 'DISTRIBUIR_OBJETIVO';
      readonly payload: {
        readonly objetivoId: string;
        readonly hoje: DataLocal;
      };
    }
  | {
      readonly type: 'CRIAR_TAREFA_LIVRE';
      readonly payload: {
        readonly idTarefa: string;
        readonly titulo: string;
        readonly prioridade?: NivelPrioridade;
        readonly posicao?: PosicaoMapa;
      };
    }
  | {
      readonly type: 'CRIAR_TAREFA_NO_OBJETIVO';
      readonly payload: {
        readonly idTarefa: string;
        readonly objetivoId: string;
        readonly titulo: string;
        readonly prioridade?: NivelPrioridade;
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
      readonly type: 'DEFINIR_LINK_TAREFA';
      readonly payload: {
        readonly tarefaId: string;
        readonly link: string | null;
      };
    }
  | {
      readonly type: 'DEFINIR_DATA_PLANEJADA_TAREFA';
      readonly payload: {
        readonly tarefaId: string;
        readonly dataPlanejada: DataLocal | null;
      };
    }
  | {
      readonly type: 'DEFINIR_ICONE_TAREFA';
      readonly payload: {
        readonly tarefaId: string;
        readonly iconeDataUrl: string | null;
      };
    }
  | {
      readonly type: 'DEFINIR_PRIORIDADE_TAREFA';
      readonly payload: {
        readonly tarefaId: string;
        readonly prioridade: NivelPrioridade;
      };
    }
  | {
      readonly type: 'DEFINIR_PRIORIDADE_TAREFAS';
      readonly payload: {
        readonly tarefaIds: readonly string[];
        readonly prioridade: NivelPrioridade;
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
      readonly type: 'EXCLUIR_ITENS_EM_LOTE';
      readonly payload: {
        readonly objetivoIds: readonly string[];
        readonly tarefaIds: readonly string[];
        readonly linkMapaIds?: readonly string[];
      };
    }
  | {
      readonly type: 'SALVAR_REFLEXAO_CONQUISTA';
      readonly payload: {
        readonly conquistaId: string;
        readonly reflexao: string | null;
      };
    }
  | {
      readonly type: 'ADICIONAR_BLOQUEIO_TAREFA';
      readonly payload: {
        readonly tarefaId: string;
        readonly preRequisitoId: string;
      };
    }
  | {
      readonly type: 'REMOVER_BLOQUEIO_TAREFA';
      readonly payload: {
        readonly tarefaId: string;
        readonly preRequisitoId: string;
      };
    }
  | {
      readonly type: 'ADICIONAR_BLOQUEIO_OBJETIVO';
      readonly payload: {
        readonly objetivoId: string;
        readonly preRequisitoId: string;
      };
    }
  | {
      readonly type: 'REMOVER_BLOQUEIO_OBJETIVO';
      readonly payload: {
        readonly objetivoId: string;
        readonly preRequisitoId: string;
      };
    }
  | {
      readonly type: 'ENCADEAR_TAREFAS_OBJETIVO';
      readonly payload: {
        readonly objetivoId: string;
      };
    }
  | {
      readonly type: 'LIMPAR_ENCADEAMENTO_OBJETIVO';
      readonly payload: {
        readonly objetivoId: string;
      };
    }
  | {
      readonly type: 'DEFINIR_TAGS_TAREFA';
      readonly payload: {
        readonly tarefaId: string;
        readonly tagIds: readonly string[];
      };
    };

export type AcaoApp = AcaoMapa | AcaoGlobal | AcaoConteudoMapa;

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
  return extrairDataLocal(concluidaEm) ?? '1970-01-01';
}

function removerPosicoes(
  posicoes: Readonly<Record<string, PosicaoMapa>>,
  chavesRemovidas: ReadonlySet<string>,
): Record<string, PosicaoMapa> {
  const novasPosicoes: Record<string, PosicaoMapa> = {};
  for (const [chave, posicao] of Object.entries(posicoes)) {
    if (!chavesRemovidas.has(chave)) {
      novasPosicoes[chave] = posicao;
    }
  }
  return novasPosicoes;
}

function mesmosIds(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  return a.every((item, indice) => item === b[indice]);
}

function mesmosDiasAtivos(
  a: readonly DiaDaSemana[],
  b: readonly DiaDaSemana[],
): boolean {
  if (a.length !== b.length) {
    return false;
  }
  return a.every((dia, indice) => dia === b[indice]);
}

function posicoesIguais(
  atuais: Readonly<Record<string, PosicaoMapa>>,
  proximas: Readonly<Record<string, PosicaoMapa>>,
): boolean {
  const chavesAtuais = Object.keys(atuais);
  const chavesProximas = Object.keys(proximas);
  if (chavesAtuais.length !== chavesProximas.length) {
    return false;
  }

  return chavesProximas.every((chave) => {
    const posAtual = atuais[chave];
    const posProxima = proximas[chave];
    return (
      posAtual !== undefined &&
      posProxima !== undefined &&
      posAtual.x === posProxima.x &&
      posAtual.y === posProxima.y
    );
  });
}

function comMapaAtualizado(
  mapaAtual: MapaEstado,
  posicoes: Readonly<Record<string, PosicaoMapa>>,
  direcoes: Readonly<Record<string, DirecaoLayoutMapa>> | undefined = mapaAtual.direcoes,
  recolhidos: readonly string[] | undefined = mapaAtual.recolhidos,
): MapaEstado {
  const temDirecoes =
    direcoes !== undefined && Object.keys(direcoes).length > 0;
  const temRecolhidos = recolhidos !== undefined && recolhidos.length > 0;
  return {
    posicoes,
    ...(temDirecoes ? { direcoes } : {}),
    ...(temRecolhidos ? { recolhidos } : {}),
  };
}

function removerRecolhidos(
  recolhidos: readonly string[] | undefined,
  idsParaRemover: ReadonlySet<string>,
): readonly string[] {
  if (!recolhidos || recolhidos.length === 0) {
    return [];
  }
  if (idsParaRemover.size === 0) {
    return recolhidos;
  }

  const filtrados = recolhidos.filter((id) => !idsParaRemover.has(id));
  return filtrados.length === recolhidos.length ? recolhidos : filtrados;
}

function removerDirecoesObjetivos(
  direcoes: Readonly<Record<string, DirecaoLayoutMapa>> | undefined,
  objetivoIds: ReadonlySet<string>,
): Record<string, DirecaoLayoutMapa> {
  if (!direcoes) {
    return {};
  }

  const restantes: Record<string, DirecaoLayoutMapa> = {};
  for (const [id, direcao] of Object.entries(direcoes)) {
    if (!objetivoIds.has(id)) {
      restantes[id] = direcao;
    }
  }
  return restantes;
}

function excluirItens(
  estado: EstadoMapaAtivo,
  objetivoIds: readonly string[],
  tarefaIds: readonly string[],
  linkMapaIds: readonly string[] = [],
): EstadoMapaAtivo {
  if (
    objetivoIds.length === 0 &&
    tarefaIds.length === 0 &&
    linkMapaIds.length === 0
  ) {
    return estado;
  }

  const { objetivoIdsRemovidos, tarefaIdsRemovidas } = calcularImpactoExclusao(
    estado.objetivos,
    estado.tarefas,
    objetivoIds,
    tarefaIds,
  );
  const linkIdsRemovidos = new Set(
    linkMapaIds.filter((id) =>
      estado.linksMapas.some((link) => link.id === id),
    ),
  );

  if (
    objetivoIdsRemovidos.size === 0 &&
    tarefaIdsRemovidas.size === 0 &&
    linkIdsRemovidos.size === 0
  ) {
    return estado;
  }

  const chavesRemovidas = new Set<string>();
  const objetivosAfetados = new Set<string>();

  for (const objetivo of estado.objetivos) {
    if (!objetivoIdsRemovidos.has(objetivo.id)) {
      continue;
    }
    chavesRemovidas.add(chaveNoObjetivo(objetivo.id));
    if (objetivo.paiId !== null && !objetivoIdsRemovidos.has(objetivo.paiId)) {
      objetivosAfetados.add(objetivo.paiId);
    }
  }

  const novasTarefas = estado.tarefas.filter((tarefa) => {
    if (!tarefaIdsRemovidas.has(tarefa.id)) {
      return true;
    }
    chavesRemovidas.add(chaveNoTarefa(tarefa.id));
    if (
      tarefa.objetivoId !== null &&
      !objetivoIdsRemovidos.has(tarefa.objetivoId)
    ) {
      objetivosAfetados.add(tarefa.objetivoId);
    }
    return false;
  });

  for (const linkId of linkIdsRemovidos) {
    chavesRemovidas.add(chaveNoLinkMapa(linkId));
  }

  let alterouLinks = linkIdsRemovidos.size > 0;
  const novosLinksMapas: LinkMapa[] = [];
  for (const link of estado.linksMapas) {
    if (linkIdsRemovidos.has(link.id)) {
      continue;
    }
    if (
      link.objetivoId !== null &&
      objetivoIdsRemovidos.has(link.objetivoId)
    ) {
      alterouLinks = true;
      novosLinksMapas.push({ ...link, objetivoId: null });
    } else {
      novosLinksMapas.push(link);
    }
  }

  const novasPosicoes = removerPosicoes(estado.mapa.posicoes, chavesRemovidas);
  const novasDirecoes =
    objetivoIdsRemovidos.size > 0
      ? removerDirecoesObjetivos(estado.mapa.direcoes, objetivoIdsRemovidos)
      : estado.mapa.direcoes;
  const novosRecolhidos =
    objetivoIdsRemovidos.size > 0
      ? removerRecolhidos(estado.mapa.recolhidos, objetivoIdsRemovidos)
      : estado.mapa.recolhidos;

  const objetivosSemExcluidos =
    objetivoIdsRemovidos.size > 0
      ? estado.objetivos
          .filter((objetivo) => !objetivoIdsRemovidos.has(objetivo.id))
          .map((objetivo) =>
            objetivo.paiId !== null && objetivoIdsRemovidos.has(objetivo.paiId)
              ? { ...objetivo, paiId: null }
              : objetivo,
          )
      : estado.objetivos;

  const { objetivos: objetivosLimpos, tarefas: tarefasLimpas } =
    limparReferenciasOrfas(objetivosSemExcluidos, novasTarefas);

  const novosObjetivos = concluirObjetivosEAncestraisCompletos(
    objetivosLimpos,
    tarefasLimpas,
    objetivosAfetados,
  );

  const novasConquistas =
    objetivoIdsRemovidos.size > 0
      ? estado.conquistas.filter(
          (conquista) => !objetivoIdsRemovidos.has(conquista.objetivoId),
        )
      : estado.conquistas;

  return {
    ...estado,
    objetivos: novosObjetivos,
    tarefas: tarefasLimpas,
    linksMapas: alterouLinks ? novosLinksMapas : estado.linksMapas,
    conquistas: novasConquistas,
    mapa: comMapaAtualizado(
      estado.mapa,
      novasPosicoes,
      novasDirecoes,
      novosRecolhidos,
    ),
  };
}

function concluirListaDeTarefas(
  estado: EstadoMapaAtivo,
  tarefaIds: readonly string[],
  concluidaEm: string,
  hoje?: DataLocal,
  criarIdConquista?: () => string,
): EstadoMapaAtivo {
  if (tarefaIds.length === 0) {
    return estado;
  }

  const idsUnicos = new Set(tarefaIds);
  const objetivosAfetados = new Set<string>();
  let concluiuAlguma = false;

  const novasTarefas = estado.tarefas.map((tarefa) => {
    if (
      !idsUnicos.has(tarefa.id) ||
      tarefa.status === 'feita' ||
      tarefaEstaBloqueada(tarefa.id, estado.objetivos, estado.tarefas)
    ) {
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

function conectarListaDeTarefas(
  estado: EstadoMapaAtivo,
  tarefaIds: readonly string[],
  objetivoId: string,
): EstadoMapaAtivo {
  if (tarefaIds.length === 0) {
    return estado;
  }

  const objetivoAlvo = estado.objetivos.find(
    (objetivo) => objetivo.id === objetivoId,
  );
  if (!objetivoAlvo) {
    return estado;
  }

  const idsUnicos = new Set(tarefaIds);
  const algumaMudaria = estado.tarefas.some(
    (tarefa) => idsUnicos.has(tarefa.id) && tarefa.objetivoId !== objetivoId,
  );
  if (!algumaMudaria) {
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

  const novosObjetivos = reabrirObjetivosEAncestraisIncompletos(
    estado.objetivos,
    novasTarefas,
    objetivoId,
  );

  return {
    ...estado,
    objetivos: novosObjetivos,
    tarefas: novasTarefas,
  };
}

function desconectarListaDeTarefas(
  estado: EstadoMapaAtivo,
  tarefaIds: readonly string[],
): EstadoMapaAtivo {
  if (tarefaIds.length === 0) {
    return estado;
  }

  const idsUnicos = new Set(tarefaIds);
  const algumaMudaria = estado.tarefas.some(
    (tarefa) =>
      idsUnicos.has(tarefa.id) &&
      (tarefa.objetivoId !== null || tarefa.dataPlanejada !== null),
  );
  if (!algumaMudaria) {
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
    if (
      !objetivo ||
      objetivo.status === 'pausado' ||
      objetivo.status === 'concluido' ||
      objetivoEstaBloqueado(id, objetivos)
    ) {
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
  estadoAntes: EstadoMapaAtivo,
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
  estado: EstadoMapaAtivo,
  objetivoId: string,
  novoStatus: StatusObjetivo,
): EstadoMapaAtivo {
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
  estado: Pick<ConteudoMapa, 'objetivos' | 'mapa'>,
  novasTarefas: readonly Tarefa[],
  idsObjetivosReplanejados: ReadonlySet<string>,
): Record<string, PosicaoMapa> {
  let novasPosicoes: Record<string, PosicaoMapa> = {
    ...estado.mapa.posicoes,
  };

  for (const objetivoId of idsObjetivosReplanejados) {
    novasPosicoes = organizarTarefasDoObjetivo({
      objetivoId,
      objetivos: estado.objetivos,
      tarefas: novasTarefas,
      posicoes: novasPosicoes,
      direcao: estado.mapa.direcoes?.[objetivoId],
    });
  }

  return novasPosicoes;
}

function aplicarAcaoConteudoMapa(
  estado: EstadoMapaAtivo,
  acao: AcaoConteudoMapa,
): EstadoMapaAtivo {
  switch (acao.type) {
    case 'CRIAR_OBJETIVO': {
      const {
        idObjetivo,
        titulo,
        paiId,
        prioridade,
        cor,
        tagIds,
        recompensa,
        link,
        iconeDataUrl,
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

      const idsTagsValidos = new Set(estado.tags.map((tag) => tag.id));
      const novoObjetivo: Objetivo = {
        id: idObjetivo,
        titulo: titulo.trim(),
        paiId: paiNormalizado,
        bloqueadoPorIds: [],
        prioridade: normalizarPrioridade(prioridade),
        cor: sanitizarCorCategoria(cor),
        tagIds: sanitizarTagIds(tagIds, idsTagsValidos),
        recompensa: normalizarTextoOpcional(recompensa),
        link: sanitizarLinkPersistido(link),
        iconeDataUrl: sanitizarIconeDataUrl(iconeDataUrl),
        ...camposDeUnidadeDoPlano(plano),
        prazo,
        diasAtivos: normalizarDiasAtivos(diasAtivos),
        status: 'ativo',
        criadoEm,
      };

      const tarefasGeradas = gerarTarefas(novoObjetivo, hoje, criarIdTarefa);
      const datasGeradas = tarefasGeradas
        .map((tarefa) => tarefa.dataPlanejada)
        .filter((data): data is DataLocal => data !== null);
      const verificacaoLimite = verificarLimiteAoPlanejarDatas({
        objetivos: estado.objetivos,
        tarefas: estado.tarefas,
        novasDatas: datasGeradas,
        limiteDiario: estado.configuracoes.limiteDiarioTarefas,
        existentesExternosPorDia: estado.existentesExternosPorDia,
      });
      if (!verificacaoLimite.ok) {
        return estado;
      }

      const novosObjetivos = [...estado.objetivos, novoObjetivo];
      const novasTarefas = [...estado.tarefas, ...tarefasGeradas];
      const posicoesOrganizadas = organizarPorDia({
        objetivos: novosObjetivos,
        tarefas: novasTarefas,
        direcoes: estado.mapa.direcoes,
      });

      return {
        ...estado,
        objetivos: novosObjetivos,
        tarefas: novasTarefas,
        mapa: comMapaAtualizado(estado.mapa, {
          ...posicoesOrganizadas,
          ...estado.mapa.posicoes,
        }),
      };
    }

    case 'EDITAR_OBJETIVO': {
      const {
        objetivoId,
        titulo,
        paiId,
        prioridade,
        cor,
        tagIds,
        recompensa,
        link,
        iconeDataUrl,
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
        (!podeSerFilho(estado.objetivos, objetivoId, proximoPaiId) ||
          !dependenciasValidasComNovoPai(
            estado.objetivos,
            objetivoId,
            proximoPaiId,
          ))
      ) {
        return estado;
      }

      const proximaPrioridade =
        prioridade !== undefined
          ? normalizarPrioridade(prioridade)
          : alvo.prioridade;
      const proximaCor =
        cor !== undefined ? sanitizarCorCategoria(cor) : alvo.cor;
      const proximasTagIds =
        tagIds !== undefined
          ? sanitizarTagIds(
              tagIds,
              new Set(estado.tags.map((tag) => tag.id)),
            )
          : alvo.tagIds;
      const proximaRecompensa =
        recompensa !== undefined
          ? normalizarTextoOpcional(recompensa)
          : alvo.recompensa;
      const proximoLink =
        link !== undefined ? sanitizarLinkPersistido(link) : alvo.link;
      const proximoIcone =
        iconeDataUrl !== undefined
          ? sanitizarIconeDataUrl(iconeDataUrl)
          : alvo.iconeDataUrl;

      if (
        tituloLimpo === alvo.titulo &&
        proximoPaiId === alvo.paiId &&
        proximaPrioridade === alvo.prioridade &&
        proximaCor === alvo.cor &&
        mesmosIds(proximasTagIds, alvo.tagIds) &&
        proximaRecompensa === alvo.recompensa &&
        proximoLink === alvo.link &&
        proximoIcone === alvo.iconeDataUrl &&
        prazo === alvo.prazo &&
        mesmosDiasAtivos(diasNormalizados, alvo.diasAtivos)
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
                prioridade: proximaPrioridade,
                cor: proximaCor,
                tagIds: proximasTagIds,
                recompensa: proximaRecompensa,
                link: proximoLink,
                iconeDataUrl: proximoIcone,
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

      if (
        !podeSerFilho(estado.objetivos, objetivoId, paiId) ||
        !dependenciasValidasComNovoPai(estado.objetivos, objetivoId, paiId)
      ) {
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
      const { objetivoId, concluidaEm, hoje, criarIdConquista } = acao.payload;
      const idsSubarvore = coletarIdsSubarvore(objetivoId, estado.objetivos);
      if (
        idsSubarvore.size === 0 ||
        !objetivoPodeConcluirEmCascata(
          objetivoId,
          estado.objetivos,
          estado.tarefas,
        )
      ) {
        return estado;
      }

      let concluiuAlgumaTarefa = false;
      const novasTarefas = estado.tarefas.map((tarefa) => {
        if (
          tarefa.objetivoId === null ||
          !idsSubarvore.has(tarefa.objetivoId) ||
          tarefa.status === 'feita'
        ) {
          return tarefa;
        }
        concluiuAlgumaTarefa = true;
        return {
          ...tarefa,
          status: 'feita' as const,
          concluidaEm,
        };
      });

      let alterouAlgumObjetivo = false;
      const objetivosComSubarvoreConcluida = estado.objetivos.map((objetivo) => {
        if (!idsSubarvore.has(objetivo.id) || objetivo.status === 'concluido') {
          return objetivo;
        }
        alterouAlgumObjetivo = true;
        return {
          ...objetivo,
          status: 'concluido' as const,
        };
      });

      if (!alterouAlgumObjetivo && !concluiuAlgumaTarefa) {
        return estado;
      }

      const novosObjetivos = concluirObjetivosEAncestraisCompletos(
        objetivosComSubarvoreConcluida,
        novasTarefas,
        new Set([objetivoId]),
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

    case 'EXCLUIR_OBJETIVO':
      return excluirItens(estado, [acao.payload.objetivoId], []);

    case 'CONCLUIR_TAREFA':
      return concluirListaDeTarefas(
        estado,
        [acao.payload.tarefaId],
        acao.payload.concluidaEm,
        acao.payload.hoje,
        acao.payload.criarIdConquista,
      );

    case 'CONCLUIR_TAREFAS':
      return concluirListaDeTarefas(
        estado,
        acao.payload.tarefaIds,
        acao.payload.concluidaEm,
        acao.payload.hoje,
        acao.payload.criarIdConquista,
      );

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
      const atual = estado.mapa.posicoes[chaveNo];
      if (atual && atual.x === posicao.x && atual.y === posicao.y) {
        return estado;
      }

      return {
        ...estado,
        mapa: comMapaAtualizado(estado.mapa, {
          ...estado.mapa.posicoes,
          [chaveNo]: posicao,
        }),
      };
    }

    case 'MOVER_NOS': {
      const entradas = Object.entries(acao.payload.posicoes);
      if (entradas.length === 0) {
        return estado;
      }

      const mudou = entradas.some(([chave, posicao]) => {
        const atual = estado.mapa.posicoes[chave];
        return !atual || atual.x !== posicao.x || atual.y !== posicao.y;
      });
      if (!mudou) {
        return estado;
      }

      return {
        ...estado,
        mapa: comMapaAtualizado(estado.mapa, {
          ...estado.mapa.posicoes,
          ...acao.payload.posicoes,
        }),
      };
    }

    case 'ORGANIZAR_POR_DIA': {
      const novasPosicoes = organizarPorDia({
        objetivos: estado.objetivos,
        tarefas: estado.tarefas,
        linksMapas: estado.linksMapas,
        direcoes: estado.mapa.direcoes,
      });
      if (posicoesIguais(estado.mapa.posicoes, novasPosicoes)) {
        return estado;
      }

      return {
        ...estado,
        mapa: comMapaAtualizado(estado.mapa, novasPosicoes),
      };
    }

    case 'ORGANIZAR_OBJETIVO': {
      const { objetivoId, direcao } = acao.payload;
      const existe = estado.objetivos.some(
        (objetivo) => objetivo.id === objetivoId,
      );
      if (!existe) {
        return estado;
      }

      const direcaoFinal = normalizarDirecaoLayout(
        direcao ?? estado.mapa.direcoes?.[objetivoId],
      );
      const novasPosicoes = organizarTarefasDoObjetivo({
        objetivoId,
        objetivos: estado.objetivos,
        tarefas: estado.tarefas,
        posicoes: estado.mapa.posicoes,
        direcao: direcaoFinal,
      });
      const direcaoAnterior = estado.mapa.direcoes?.[objetivoId];
      if (
        direcaoAnterior === direcaoFinal &&
        posicoesIguais(estado.mapa.posicoes, novasPosicoes)
      ) {
        return estado;
      }

      const novasDirecoes = {
        ...estado.mapa.direcoes,
        [objetivoId]: direcaoFinal,
      };

      return {
        ...estado,
        mapa: comMapaAtualizado(estado.mapa, novasPosicoes, novasDirecoes),
      };
    }

    case 'ORGANIZAR_SELECAO': {
      const { chavesSelecionadas, direcao } = acao.payload;
      if (chavesSelecionadas.length === 0) {
        return estado;
      }

      const direcaoFinal = normalizarDirecaoLayout(direcao);
      const novasPosicoes = organizarSelecaoNoMapa({
        chavesSelecionadas,
        objetivos: estado.objetivos,
        tarefas: estado.tarefas,
        linksMapas: estado.linksMapas,
        posicoes: estado.mapa.posicoes,
        direcao: direcaoFinal,
      });

      const chavesSet = new Set(chavesSelecionadas);
      const objetivosSelecionados = estado.objetivos.filter((objetivo) =>
        chavesSet.has(chaveNoObjetivo(objetivo.id)),
      );
      const idsObjetivosSelecionados = new Set(
        objetivosSelecionados.map((objetivo) => objetivo.id),
      );
      const raizesSelecionadas = objetivosSelecionados.filter(
        (objetivo) =>
          objetivo.paiId === null ||
          !idsObjetivosSelecionados.has(objetivo.paiId),
      );

      let novasDirecoes = estado.mapa.direcoes;
      let mudouDirecao = false;
      if (raizesSelecionadas.length === 1) {
        const raizId = raizesSelecionadas[0].id;
        if (estado.mapa.direcoes?.[raizId] !== direcaoFinal) {
          mudouDirecao = true;
          novasDirecoes = {
            ...estado.mapa.direcoes,
            [raizId]: direcaoFinal,
          };
        }
      }

      if (!mudouDirecao && posicoesIguais(estado.mapa.posicoes, novasPosicoes)) {
        return estado;
      }

      return {
        ...estado,
        mapa: comMapaAtualizado(estado.mapa, novasPosicoes, novasDirecoes),
      };
    }

    case 'ALTERNAR_RECOLHIMENTO_OBJETIVO': {
      const { objetivoId } = acao.payload;
      const existe = estado.objetivos.some(
        (objetivo) => objetivo.id === objetivoId,
      );
      if (!existe) {
        return estado;
      }

      const atuais = estado.mapa.recolhidos ?? [];
      const jaRecolhido = atuais.includes(objetivoId);
      const novosRecolhidos = jaRecolhido
        ? atuais.filter((id) => id !== objetivoId)
        : [...atuais, objetivoId];

      return {
        ...estado,
        mapa: comMapaAtualizado(
          estado.mapa,
          estado.mapa.posicoes,
          estado.mapa.direcoes,
          novosRecolhidos,
        ),
      };
    }

    case 'EXPANDIR_OBJETIVOS': {
      const { objetivoIds } = acao.payload;
      if (objetivoIds.length === 0 || !estado.mapa.recolhidos?.length) {
        return estado;
      }

      const novosRecolhidos = removerRecolhidos(
        estado.mapa.recolhidos,
        new Set(objetivoIds),
      );
      if (novosRecolhidos === estado.mapa.recolhidos) {
        return estado;
      }

      return {
        ...estado,
        mapa: comMapaAtualizado(
          estado.mapa,
          estado.mapa.posicoes,
          estado.mapa.direcoes,
          novosRecolhidos,
        ),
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

      const novasDatasObjetivo = extrairDatasPendentesDoObjetivo(
        novasTarefas,
        objetivoId,
      );
      const verificacaoLimite = verificarLimiteAoPlanejarDatas({
        objetivos: estado.objetivos,
        tarefas: estado.tarefas,
        novasDatas: novasDatasObjetivo,
        limiteDiario: estado.configuracoes.limiteDiarioTarefas,
        ignorarObjetivoId: objetivoId,
        existentesExternosPorDia: estado.existentesExternosPorDia,
      });
      if (!verificacaoLimite.ok) {
        return estado;
      }

      const novasPosicoes = atualizarPosicoesAposReplanejamento(
        estado,
        novasTarefas,
        new Set([objetivoId]),
      );

      const mudouAlgumaData = novasTarefas.some(
        (tarefa, indice) =>
          tarefa.dataPlanejada !== estado.tarefas[indice]?.dataPlanejada,
      );
      if (
        !mudouAlgumaData &&
        posicoesIguais(estado.mapa.posicoes, novasPosicoes)
      ) {
        return estado;
      }

      return {
        ...estado,
        tarefas: novasTarefas,
        mapa: comMapaAtualizado(estado.mapa, novasPosicoes),
      };
    }

    case 'CRIAR_TAREFA_LIVRE': {
      const { idTarefa, titulo, prioridade, posicao } = acao.payload;
      const tituloLimpo = titulo.trim();
      const novaTarefa: Tarefa = {
        id: idTarefa,
        objetivoId: null,
        bloqueadaPorIds: [],
        unidade: null,
        parte: null,
        titulo: tituloLimpo.length > 0 ? tituloLimpo : 'Nova tarefa',
        dataPlanejada: null,
        prioridade: normalizarPrioridade(prioridade),
        tagIds: [],
        link: null,
        iconeDataUrl: null,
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
            direcoes: estado.mapa.direcoes,
          })[chave] ?? { x: 320, y: 0 });

      return {
        ...estado,
        tarefas: novasTarefas,
        mapa: comMapaAtualizado(estado.mapa, {
          ...estado.mapa.posicoes,
          [chave]: posicaoFinal,
        }),
      };
    }

    case 'CRIAR_TAREFA_NO_OBJETIVO': {
      const { idTarefa, objetivoId, titulo, prioridade } = acao.payload;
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
        bloqueadaPorIds: [],
        unidade: null,
        parte: null,
        titulo: tituloLimpo.length > 0 ? tituloLimpo : 'Nova tarefa',
        dataPlanejada: null,
        prioridade: normalizarPrioridade(prioridade),
        tagIds: [],
        link: null,
        iconeDataUrl: null,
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
      const novosRecolhidos = removerRecolhidos(
        estado.mapa.recolhidos,
        new Set([objetivoId]),
      );

      return {
        ...estado,
        objetivos: novosObjetivos,
        tarefas: novasTarefas,
        mapa: comMapaAtualizado(
          estado.mapa,
          {
            ...estado.mapa.posicoes,
            [chave]: posicaoFinal,
          },
          estado.mapa.direcoes,
          novosRecolhidos,
        ),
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

    case 'DEFINIR_LINK_TAREFA': {
      const { tarefaId, link } = acao.payload;
      const validacao = validarLink(link);
      if (!validacao.ok) {
        return estado;
      }

      const alvo = estado.tarefas.find((tarefa) => tarefa.id === tarefaId);
      if (!alvo || alvo.link === validacao.link) {
        return estado;
      }

      return {
        ...estado,
        tarefas: estado.tarefas.map((tarefa) =>
          tarefa.id === tarefaId
            ? { ...tarefa, link: validacao.link }
            : tarefa,
        ),
      };
    }

    case 'DEFINIR_DATA_PLANEJADA_TAREFA': {
      const { tarefaId, dataPlanejada } = acao.payload;
      const dataNormalizada =
        dataPlanejada === null || dataPlanejada.trim() === ''
          ? null
          : dataPlanejada.trim();

      if (dataNormalizada !== null && !ehDataLocalValida(dataNormalizada)) {
        return estado;
      }

      const alvo = estado.tarefas.find((tarefa) => tarefa.id === tarefaId);
      if (!alvo || alvo.dataPlanejada === dataNormalizada) {
        return estado;
      }

      const verificacaoLimite = verificarLimiteAoAgendarTarefa({
        objetivos: estado.objetivos,
        tarefas: estado.tarefas,
        tarefaId,
        novaData: dataNormalizada,
        limiteDiario: estado.configuracoes.limiteDiarioTarefas,
        existentesExternosPorDia: estado.existentesExternosPorDia,
      });
      if (!verificacaoLimite.ok) {
        return estado;
      }

      return {
        ...estado,
        tarefas: estado.tarefas.map((tarefa) =>
          tarefa.id === tarefaId
            ? { ...tarefa, dataPlanejada: dataNormalizada }
            : tarefa,
        ),
      };
    }

    case 'DEFINIR_ICONE_TAREFA': {
      const { tarefaId, iconeDataUrl } = acao.payload;
      if (iconeDataUrl !== null && !ehValorIconeValido(iconeDataUrl)) {
        return estado;
      }

      const alvo = estado.tarefas.find((tarefa) => tarefa.id === tarefaId);
      if (!alvo || alvo.iconeDataUrl === iconeDataUrl) {
        return estado;
      }

      return {
        ...estado,
        tarefas: estado.tarefas.map((tarefa) =>
          tarefa.id === tarefaId ? { ...tarefa, iconeDataUrl } : tarefa,
        ),
      };
    }

    case 'DEFINIR_PRIORIDADE_TAREFA': {
      const { tarefaId } = acao.payload;
      const prioridade = normalizarPrioridade(acao.payload.prioridade);
      const alvo = estado.tarefas.find((tarefa) => tarefa.id === tarefaId);
      if (!alvo || alvo.prioridade === prioridade) {
        return estado;
      }

      return {
        ...estado,
        tarefas: estado.tarefas.map((tarefa) =>
          tarefa.id === tarefaId ? { ...tarefa, prioridade } : tarefa,
        ),
      };
    }

    case 'DEFINIR_PRIORIDADE_TAREFAS': {
      const { tarefaIds } = acao.payload;
      if (tarefaIds.length === 0) {
        return estado;
      }

      const prioridade = normalizarPrioridade(acao.payload.prioridade);
      const idsUnicos = new Set(tarefaIds);
      let mudouAlguma = false;
      const novasTarefas = estado.tarefas.map((tarefa) => {
        if (!idsUnicos.has(tarefa.id) || tarefa.prioridade === prioridade) {
          return tarefa;
        }
        mudouAlguma = true;
        return { ...tarefa, prioridade };
      });

      if (!mudouAlguma) {
        return estado;
      }

      return {
        ...estado,
        tarefas: novasTarefas,
      };
    }

    case 'CONECTAR_TAREFA':
      return conectarListaDeTarefas(
        estado,
        [acao.payload.tarefaId],
        acao.payload.objetivoId,
      );

    case 'CONECTAR_TAREFAS':
      return conectarListaDeTarefas(
        estado,
        acao.payload.tarefaIds,
        acao.payload.objetivoId,
      );

    case 'DESCONECTAR_TAREFA':
      return desconectarListaDeTarefas(estado, [acao.payload.tarefaId]);

    case 'DESCONECTAR_TAREFAS':
      return desconectarListaDeTarefas(estado, acao.payload.tarefaIds);

    case 'EXCLUIR_TAREFAS':
      return excluirItens(estado, [], acao.payload.tarefaIds);

    case 'EXCLUIR_ITENS_EM_LOTE':
      return excluirItens(
        estado,
        acao.payload.objetivoIds,
        acao.payload.tarefaIds,
        acao.payload.linkMapaIds ?? [],
      );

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

    case 'ADICIONAR_BLOQUEIO_TAREFA': {
      const { tarefaId, preRequisitoId } = acao.payload;
      const alvo = estado.tarefas.find((tarefa) => tarefa.id === tarefaId);
      if (
        !alvo ||
        alvo.bloqueadaPorIds.includes(preRequisitoId) ||
        !podeBloquearTarefa(estado.tarefas, tarefaId, preRequisitoId)
      ) {
        return estado;
      }

      return {
        ...estado,
        tarefas: estado.tarefas.map((tarefa) =>
          tarefa.id === tarefaId
            ? {
                ...tarefa,
                bloqueadaPorIds: [...tarefa.bloqueadaPorIds, preRequisitoId],
              }
            : tarefa,
        ),
      };
    }

    case 'REMOVER_BLOQUEIO_TAREFA': {
      const { tarefaId, preRequisitoId } = acao.payload;
      const alvo = estado.tarefas.find((tarefa) => tarefa.id === tarefaId);
      if (!alvo || !alvo.bloqueadaPorIds.includes(preRequisitoId)) {
        return estado;
      }

      return {
        ...estado,
        tarefas: estado.tarefas.map((tarefa) =>
          tarefa.id === tarefaId
            ? {
                ...tarefa,
                bloqueadaPorIds: tarefa.bloqueadaPorIds.filter(
                  (id) => id !== preRequisitoId,
                ),
              }
            : tarefa,
        ),
      };
    }

    case 'ADICIONAR_BLOQUEIO_OBJETIVO': {
      const { objetivoId, preRequisitoId } = acao.payload;
      const alvo = estado.objetivos.find(
        (objetivo) => objetivo.id === objetivoId,
      );
      if (
        !alvo ||
        alvo.bloqueadoPorIds.includes(preRequisitoId) ||
        !podeBloquearObjetivo(estado.objetivos, objetivoId, preRequisitoId)
      ) {
        return estado;
      }

      return {
        ...estado,
        objetivos: estado.objetivos.map((objetivo) =>
          objetivo.id === objetivoId
            ? {
                ...objetivo,
                bloqueadoPorIds: [...objetivo.bloqueadoPorIds, preRequisitoId],
              }
            : objetivo,
        ),
      };
    }

    case 'REMOVER_BLOQUEIO_OBJETIVO': {
      const { objetivoId, preRequisitoId } = acao.payload;
      const alvo = estado.objetivos.find(
        (objetivo) => objetivo.id === objetivoId,
      );
      if (!alvo || !alvo.bloqueadoPorIds.includes(preRequisitoId)) {
        return estado;
      }

      return {
        ...estado,
        objetivos: estado.objetivos.map((objetivo) =>
          objetivo.id === objetivoId
            ? {
                ...objetivo,
                bloqueadoPorIds: objetivo.bloqueadoPorIds.filter(
                  (id) => id !== preRequisitoId,
                ),
              }
            : objetivo,
        ),
      };
    }

    case 'ENCADEAR_TAREFAS_OBJETIVO': {
      const { objetivoId } = acao.payload;
      const existe = estado.objetivos.some(
        (objetivo) => objetivo.id === objetivoId,
      );
      if (!existe) {
        return estado;
      }

      const novasTarefas = encadearTarefasDoObjetivo(objetivoId, estado.tarefas);
      const mudou = novasTarefas.some(
        (tarefa, indice) => tarefa !== estado.tarefas[indice],
      );
      if (!mudou) {
        return estado;
      }

      return {
        ...estado,
        tarefas: novasTarefas,
      };
    }

    case 'LIMPAR_ENCADEAMENTO_OBJETIVO': {
      const { objetivoId } = acao.payload;
      const existe = estado.objetivos.some(
        (objetivo) => objetivo.id === objetivoId,
      );
      if (!existe) {
        return estado;
      }

      const novasTarefas = limparEncadeamentoDoObjetivo(
        objetivoId,
        estado.tarefas,
      );
      const mudou = novasTarefas.some(
        (tarefa, indice) => tarefa !== estado.tarefas[indice],
      );
      if (!mudou) {
        return estado;
      }

      return {
        ...estado,
        tarefas: novasTarefas,
      };
    }

    case 'DEFINIR_TAGS_TAREFA': {
      const { tarefaId, tagIds } = acao.payload;
      const alvo = estado.tarefas.find((tarefa) => tarefa.id === tarefaId);
      if (!alvo) {
        return estado;
      }

      const idsValidos = new Set(estado.tags.map((tag) => tag.id));
      const normalizadas = sanitizarTagIds(tagIds, idsValidos);
      if (mesmosIds(normalizadas, alvo.tagIds)) {
        return estado;
      }

      return {
        ...estado,
        tarefas: estado.tarefas.map((tarefa) =>
          tarefa.id === tarefaId ? { ...tarefa, tagIds: normalizadas } : tarefa,
        ),
      };
    }
  }
}

function resolverMapaAlvoDaAcao(
  estado: EstadoApp,
  acao: AcaoConteudoMapa,
): MapaPlanejamento | null {
  switch (acao.type) {
    case 'CONCLUIR_TAREFA':
    case 'REABRIR_TAREFA':
    case 'EDITAR_TITULO_TAREFA':
    case 'DEFINIR_LINK_TAREFA':
    case 'DEFINIR_DATA_PLANEJADA_TAREFA':
    case 'DEFINIR_ICONE_TAREFA':
    case 'DEFINIR_PRIORIDADE_TAREFA':
    case 'CONECTAR_TAREFA':
    case 'DESCONECTAR_TAREFA':
    case 'ADICIONAR_BLOQUEIO_TAREFA':
    case 'REMOVER_BLOQUEIO_TAREFA':
    case 'DEFINIR_TAGS_TAREFA':
      return (
        encontrarMapaDaTarefa(
          estado.mapas,
          acao.payload.tarefaId,
          estado.mapaAtivoId,
        ) ?? obterMapaAtivo(estado)
      );

    case 'CONCLUIR_TAREFAS':
    case 'DEFINIR_PRIORIDADE_TAREFAS':
    case 'CONECTAR_TAREFAS':
    case 'DESCONECTAR_TAREFAS':
    case 'EXCLUIR_TAREFAS': {
      for (const tarefaId of acao.payload.tarefaIds) {
        const encontrado = encontrarMapaDaTarefa(
          estado.mapas,
          tarefaId,
          estado.mapaAtivoId,
        );
        if (encontrado) {
          return encontrado;
        }
      }
      return obterMapaAtivo(estado);
    }

    case 'SALVAR_REFLEXAO_CONQUISTA':
      return (
        encontrarMapaDaConquista(
          estado.mapas,
          acao.payload.conquistaId,
          estado.mapaAtivoId,
        ) ?? obterMapaAtivo(estado)
      );

    case 'EDITAR_OBJETIVO':
    case 'DEFINIR_PAI_OBJETIVO':
    case 'PAUSAR_OBJETIVO':
    case 'RETOMAR_OBJETIVO':
    case 'CONCLUIR_OBJETIVO':
    case 'EXCLUIR_OBJETIVO':
    case 'ORGANIZAR_OBJETIVO':
    case 'ALTERNAR_RECOLHIMENTO_OBJETIVO':
    case 'DISTRIBUIR_OBJETIVO':
    case 'CRIAR_TAREFA_NO_OBJETIVO':
    case 'ADICIONAR_BLOQUEIO_OBJETIVO':
    case 'REMOVER_BLOQUEIO_OBJETIVO':
    case 'ENCADEAR_TAREFAS_OBJETIVO':
    case 'LIMPAR_ENCADEAMENTO_OBJETIVO':
      return (
        encontrarMapaDoObjetivo(
          estado.mapas,
          acao.payload.objetivoId,
          estado.mapaAtivoId,
        ) ?? obterMapaAtivo(estado)
      );

    case 'EXCLUIR_ITENS_EM_LOTE': {
      for (const objetivoId of acao.payload.objetivoIds) {
        const encontrado = encontrarMapaDoObjetivo(
          estado.mapas,
          objetivoId,
          estado.mapaAtivoId,
        );
        if (encontrado) {
          return encontrado;
        }
      }
      for (const tarefaId of acao.payload.tarefaIds) {
        const encontrado = encontrarMapaDaTarefa(
          estado.mapas,
          tarefaId,
          estado.mapaAtivoId,
        );
        if (encontrado) {
          return encontrado;
        }
      }
      return obterMapaAtivo(estado);
    }

    default:
      return obterMapaAtivo(estado);
  }
}

export function estadoReducer(estado: EstadoApp, acao: AcaoApp): EstadoApp {
  switch (acao.type) {
    case 'CRIAR_MAPA': {
      const { idMapa, titulo, descricao, cor, icone, criadoEm, ativar } =
        acao.payload;
      const idLimpo = idMapa.trim();
      const validacaoTitulo = validarTituloMapa(titulo);
      const validacaoDescricao = validarDescricaoMapa(descricao);
      if (
        idLimpo.length === 0 ||
        !validacaoTitulo.ok ||
        !validacaoDescricao.ok
      ) {
        return estado;
      }

      const novoMapa = criarMapaPlanejamento({
        id: idLimpo,
        titulo: validacaoTitulo.titulo,
        descricao: validacaoDescricao.descricao,
        cor: sanitizarCorCategoria(cor),
        icone: sanitizarIconeMapa(icone),
        criadoEm,
        atualizadoEm: criadoEm,
      });

      return adicionarMapa(estado, novoMapa, ativar ?? true);
    }

    case 'ATUALIZAR_MAPA':
      return atualizarMetadadosMapa(estado, acao.payload);

    case 'EXCLUIR_MAPA':
      return excluirMapaDoEstado(estado, acao.payload.mapaId);

    case 'SELECIONAR_MAPA':
      return selecionarMapaAtivo(estado, acao.payload.mapaId);

    case 'ADICIONAR_LINK_MAPA': {
      const {
        idLink,
        mapaOrigemId,
        mapaDestinoId,
        objetivoId = null,
        rotulo = null,
        posicao,
      } = acao.payload;
      const idLinkLimpo = idLink.trim();
      if (idLinkLimpo.length === 0) {
        return estado;
      }

      const validacaoRotulo = validarRotuloLinkMapa(rotulo);
      if (!validacaoRotulo.ok) {
        return estado;
      }

      const validacaoLink = podeVincularMapa(
        estado.mapas,
        mapaOrigemId,
        mapaDestinoId,
        { objetivoId },
      );
      if (!validacaoLink.ok) {
        return estado;
      }

      const mapaOrigem = estado.mapas.find((mapa) => mapa.id === mapaOrigemId);
      if (
        !mapaOrigem ||
        mapaOrigem.linksMapas.some((link) => link.id === idLinkLimpo)
      ) {
        return estado;
      }

      const novoLink: LinkMapa = {
        id: idLinkLimpo,
        mapaDestinoId,
        objetivoId,
        rotulo: validacaoRotulo.rotulo,
      };
      const proximosLinks = [...mapaOrigem.linksMapas, novoLink];
      const chaveLink = chaveNoLinkMapa(idLinkLimpo);
      const posicoesFallback = organizarPorDia({
        objetivos: mapaOrigem.objetivos,
        tarefas: mapaOrigem.tarefas,
        linksMapas: proximosLinks,
        direcoes: mapaOrigem.mapa.direcoes,
      });
      const posicaoFinal = posicao ??
        posicoesFallback[chaveLink] ?? { x: 0, y: 0 };

      return {
        ...estado,
        mapas: estado.mapas.map((mapa) =>
          mapa.id === mapaOrigemId
            ? {
                ...mapa,
                linksMapas: proximosLinks,
                mapa: comMapaAtualizado(mapa.mapa, {
                  ...mapa.mapa.posicoes,
                  [chaveLink]: {
                    x: Math.round(posicaoFinal.x),
                    y: Math.round(posicaoFinal.y),
                  },
                }),
              }
            : mapa,
        ),
      };
    }

    case 'CRIAR_E_LINKAR_MAPA': {
      const {
        idMapa,
        idLink,
        mapaOrigemId,
        titulo,
        descricao,
        cor,
        icone,
        criadoEm,
        objetivoId = null,
        rotulo = null,
        posicao,
      } = acao.payload;
      const idMapaLimpo = idMapa.trim();
      const idLinkLimpo = idLink.trim();
      const validacaoTitulo = validarTituloMapa(titulo);
      const validacaoDescricao = validarDescricaoMapa(descricao);
      const validacaoRotulo = validarRotuloLinkMapa(rotulo);
      const mapaOrigem = estado.mapas.find((mapa) => mapa.id === mapaOrigemId);

      if (
        !mapaOrigem ||
        idMapaLimpo.length === 0 ||
        idLinkLimpo.length === 0 ||
        estado.mapas.some((mapa) => mapa.id === idMapaLimpo) ||
        mapaOrigem.linksMapas.some((link) => link.id === idLinkLimpo) ||
        !validacaoTitulo.ok ||
        !validacaoDescricao.ok ||
        !validacaoRotulo.ok
      ) {
        return estado;
      }

      if (
        objetivoId !== null &&
        !mapaOrigem.objetivos.some((objetivo) => objetivo.id === objetivoId)
      ) {
        return estado;
      }

      const novoMapa = criarMapaPlanejamento({
        id: idMapaLimpo,
        titulo: validacaoTitulo.titulo,
        descricao: validacaoDescricao.descricao,
        cor: sanitizarCorCategoria(cor),
        icone: sanitizarIconeMapa(icone),
        criadoEm,
        atualizadoEm: criadoEm,
      });
      const novoLink: LinkMapa = {
        id: idLinkLimpo,
        mapaDestinoId: idMapaLimpo,
        objetivoId,
        rotulo: validacaoRotulo.rotulo,
      };
      const proximosLinks = [...mapaOrigem.linksMapas, novoLink];
      const chaveLink = chaveNoLinkMapa(idLinkLimpo);
      const posicoesFallback = organizarPorDia({
        objetivos: mapaOrigem.objetivos,
        tarefas: mapaOrigem.tarefas,
        linksMapas: proximosLinks,
        direcoes: mapaOrigem.mapa.direcoes,
      });
      const posicaoFinal = posicao ??
        posicoesFallback[chaveLink] ?? { x: 0, y: 0 };

      return {
        ...estado,
        mapas: [
          ...estado.mapas.map((mapa) =>
            mapa.id === mapaOrigemId
              ? {
                  ...mapa,
                  linksMapas: proximosLinks,
                  mapa: comMapaAtualizado(mapa.mapa, {
                    ...mapa.mapa.posicoes,
                    [chaveLink]: {
                      x: Math.round(posicaoFinal.x),
                      y: Math.round(posicaoFinal.y),
                    },
                  }),
                }
              : mapa,
          ),
          novoMapa,
        ],
      };
    }

    case 'ATUALIZAR_LINK_MAPA': {
      const { mapaOrigemId, linkId, mapaDestinoId, objetivoId, rotulo } =
        acao.payload;
      const mapaOrigem = estado.mapas.find((mapa) => mapa.id === mapaOrigemId);
      if (!mapaOrigem) {
        return estado;
      }
      const alvo = mapaOrigem.linksMapas.find((link) => link.id === linkId);
      if (!alvo) {
        return estado;
      }

      const proximoDestinoId = mapaDestinoId ?? alvo.mapaDestinoId;
      const proximoObjetivoId =
        objetivoId !== undefined ? objetivoId : alvo.objetivoId;
      const validacaoRotulo =
        rotulo !== undefined
          ? validarRotuloLinkMapa(rotulo)
          : { ok: true as const, rotulo: alvo.rotulo };
      if (!validacaoRotulo.ok) {
        return estado;
      }

      const validacao = podeVincularMapa(
        estado.mapas,
        mapaOrigemId,
        proximoDestinoId,
        {
          objetivoId: proximoObjetivoId,
          ignorarLinkId: linkId,
        },
      );
      if (!validacao.ok) {
        return estado;
      }

      if (
        alvo.mapaDestinoId === proximoDestinoId &&
        alvo.objetivoId === proximoObjetivoId &&
        alvo.rotulo === validacaoRotulo.rotulo
      ) {
        return estado;
      }

      return {
        ...estado,
        mapas: estado.mapas.map((mapa) =>
          mapa.id === mapaOrigemId
            ? {
                ...mapa,
                linksMapas: mapa.linksMapas.map((link) =>
                  link.id === linkId
                    ? {
                        ...link,
                        mapaDestinoId: proximoDestinoId,
                        objetivoId: proximoObjetivoId,
                        rotulo: validacaoRotulo.rotulo,
                      }
                    : link,
                ),
              }
            : mapa,
        ),
      };
    }

    case 'REMOVER_LINKS_MAPAS': {
      const { mapaOrigemId, linkIds } = acao.payload;
      if (linkIds.length === 0) {
        return estado;
      }
      const mapaOrigem = estado.mapas.find((mapa) => mapa.id === mapaOrigemId);
      if (!mapaOrigem) {
        return estado;
      }

      const idsParaRemover = new Set(linkIds);
      const removidos = mapaOrigem.linksMapas.filter((link) =>
        idsParaRemover.has(link.id),
      );
      if (removidos.length === 0) {
        return estado;
      }

      const chavesRemovidas = new Set(
        removidos.map((link) => chaveNoLinkMapa(link.id)),
      );
      const novasPosicoes = removerPosicoes(
        mapaOrigem.mapa.posicoes,
        chavesRemovidas,
      );

      return {
        ...estado,
        mapas: estado.mapas.map((mapa) =>
          mapa.id === mapaOrigemId
            ? {
                ...mapa,
                linksMapas: mapa.linksMapas.filter(
                  (link) => !idsParaRemover.has(link.id),
                ),
                mapa: comMapaAtualizado(mapa.mapa, novasPosicoes),
              }
            : mapa,
        ),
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

    case 'ATUALIZAR_TEMA': {
      const tema = normalizarPreferenciaTema(
        acao.payload.tema,
        estado.configuracoes.tema,
      );
      if (tema === estado.configuracoes.tema) {
        return estado;
      }

      return {
        ...estado,
        configuracoes: {
          ...estado.configuracoes,
          tema,
        },
      };
    }

    case 'CRIAR_TAG': {
      const { idTag, nome, cor } = acao.payload;
      const idLimpo = idTag.trim();
      const validacao = validarNomeTag(nome);
      if (idLimpo.length === 0 || !validacao.ok) {
        return estado;
      }

      if (
        estado.tags.some((tag) => tag.id === idLimpo) ||
        encontrarTagPorNome(estado.tags, validacao.nome) !== undefined
      ) {
        return estado;
      }

      const novaTag: Tag = {
        id: idLimpo,
        nome: validacao.nome,
        cor: sanitizarCorCategoria(cor),
      };

      return {
        ...estado,
        tags: [...estado.tags, novaTag],
      };
    }

    case 'ATUALIZAR_TAG': {
      const { tagId, nome, cor } = acao.payload;
      const alvo = estado.tags.find((tag) => tag.id === tagId);
      if (!alvo) {
        return estado;
      }

      const validacao = validarNomeTag(nome);
      if (!validacao.ok) {
        return estado;
      }

      const chaveNova = chaveComparacaoTag(validacao.nome);
      const conflito = estado.tags.some(
        (tag) => tag.id !== tagId && chaveComparacaoTag(tag.nome) === chaveNova,
      );
      if (conflito) {
        return estado;
      }

      const corNormalizada = sanitizarCorCategoria(cor);
      if (alvo.nome === validacao.nome && alvo.cor === corNormalizada) {
        return estado;
      }

      return {
        ...estado,
        tags: estado.tags.map((tag) =>
          tag.id === tagId
            ? { ...tag, nome: validacao.nome, cor: corNormalizada }
            : tag,
        ),
      };
    }

    case 'EXCLUIR_TAG': {
      const { tagId } = acao.payload;
      if (!estado.tags.some((tag) => tag.id === tagId)) {
        return estado;
      }

      const novasTags = estado.tags.filter((tag) => tag.id !== tagId);
      const novosMapas = estado.mapas.map((mapa) => {
        const objetivosMudaram = mapa.objetivos.some((objetivo) =>
          objetivo.tagIds.includes(tagId),
        );
        const tarefasMudaram = mapa.tarefas.some((tarefa) =>
          tarefa.tagIds.includes(tagId),
        );
        if (!objetivosMudaram && !tarefasMudaram) {
          return mapa;
        }
        return {
          ...mapa,
          objetivos: objetivosMudaram
            ? mapa.objetivos.map((objetivo) =>
                objetivo.tagIds.includes(tagId)
                  ? {
                      ...objetivo,
                      tagIds: objetivo.tagIds.filter((id) => id !== tagId),
                    }
                  : objetivo,
              )
            : mapa.objetivos,
          tarefas: tarefasMudaram
            ? mapa.tarefas.map((tarefa) =>
                tarefa.tagIds.includes(tagId)
                  ? {
                      ...tarefa,
                      tagIds: tarefa.tagIds.filter((id) => id !== tagId),
                    }
                  : tarefa,
              )
            : mapa.tarefas,
        };
      });

      return {
        ...estado,
        tags: novasTags,
        mapas: novosMapas,
      };
    }

    case 'DEFINIR_FOCO_SEMANAL': {
      const { inicioSemana, objetivoId, texto } = acao.payload;
      if (!ehDataLocalValida(inicioSemana)) {
        return estado;
      }

      const chaveSemana = inicioDaSemana(inicioSemana);
      const objetivoExiste =
        objetivoId !== null &&
        estado.mapas.some((mapa) =>
          mapa.objetivos.some((objetivo) => objetivo.id === objetivoId),
        );
      const objetivoNormalizado = objetivoExiste ? objetivoId : null;
      const textoNormalizado = normalizarTextoOpcional(texto);

      if (objetivoNormalizado === null && textoNormalizado === null) {
        if (!(chaveSemana in estado.focosSemanais)) {
          return estado;
        }
        const proximos = { ...estado.focosSemanais };
        delete proximos[chaveSemana];
        return {
          ...estado,
          focosSemanais: proximos,
        };
      }

      const atual = estado.focosSemanais[chaveSemana];
      if (
        atual &&
        atual.objetivoId === objetivoNormalizado &&
        atual.texto === textoNormalizado
      ) {
        return estado;
      }

      return {
        ...estado,
        focosSemanais: {
          ...estado.focosSemanais,
          [chaveSemana]: {
            objetivoId: objetivoNormalizado,
            texto: textoNormalizado,
          },
        },
      };
    }

    case 'LIMPAR_FOCO_SEMANAL': {
      const { inicioSemana } = acao.payload;
      if (!ehDataLocalValida(inicioSemana)) {
        return estado;
      }

      const chaveSemana = inicioDaSemana(inicioSemana);
      if (!(chaveSemana in estado.focosSemanais)) {
        return estado;
      }

      const proximos = { ...estado.focosSemanais };
      delete proximos[chaveSemana];
      return {
        ...estado,
        focosSemanais: proximos,
      };
    }

    case 'REPLANEJAR_ATRASADAS': {
      const { hoje, escopoMapaId } = acao.payload;
      const resultado = replanejarAtrasadasNosMapas(
        estado.mapas,
        hoje,
        estado.configuracoes.limiteDiarioTarefas,
        escopoMapaId,
      );
      if (resultado.replanejados.length === 0) {
        return estado;
      }

      const novosMapas = resultado.mapasAtualizados.map((mapaAtualizado) => {
        const replanejadosNoMapa = resultado.replanejadosPorMapa.get(
          mapaAtualizado.id,
        );
        if (!replanejadosNoMapa || replanejadosNoMapa.length === 0) {
          return mapaAtualizado;
        }

        const novasPosicoes = atualizarPosicoesAposReplanejamento(
          mapaAtualizado,
          mapaAtualizado.tarefas,
          new Set(replanejadosNoMapa),
        );

        return {
          ...mapaAtualizado,
          mapa: comMapaAtualizado(mapaAtualizado.mapa, novasPosicoes),
        };
      });

      return {
        ...estado,
        mapas: novosMapas,
      };
    }

    default: {
      const mapaAlvo = resolverMapaAlvoDaAcao(estado, acao);
      if (!mapaAlvo) {
        return estado;
      }

      const existentesExternosPorDia = contarTarefasPendentesPorDiaNosMapas(
        estado.mapas,
        { ignorarMapaId: mapaAlvo.id },
      );

      const contextoAtual: EstadoMapaAtivo = {
        objetivos: mapaAlvo.objetivos,
        tarefas: mapaAlvo.tarefas,
        linksMapas: mapaAlvo.linksMapas,
        mapa: mapaAlvo.mapa,
        conquistas: mapaAlvo.conquistas,
        tags: estado.tags,
        configuracoes: estado.configuracoes,
        existentesExternosPorDia,
      };

      const proximoContexto = aplicarAcaoConteudoMapa(contextoAtual, acao);
      if (proximoContexto === contextoAtual) {
        return estado;
      }

      let proximosFocosSemanais = estado.focosSemanais;
      if (proximoContexto.objetivos.length < mapaAlvo.objetivos.length) {
        const idsRestantes = new Set(
          proximoContexto.objetivos.map((objetivo) => objetivo.id),
        );
        const idsRemovidos = new Set<string>();
        for (const objetivo of mapaAlvo.objetivos) {
          if (!idsRestantes.has(objetivo.id)) {
            idsRemovidos.add(objetivo.id);
          }
        }
        proximosFocosSemanais = limparObjetivosDosFocosSemanais(
          estado.focosSemanais,
          idsRemovidos,
        );
      }

      return {
        ...estado,
        focosSemanais: proximosFocosSemanais,
        mapas: estado.mapas.map((mapa) =>
          mapa.id === mapaAlvo.id
            ? {
                ...mapa,
                objetivos: proximoContexto.objetivos,
                tarefas: proximoContexto.tarefas,
                linksMapas: proximoContexto.linksMapas,
                mapa: proximoContexto.mapa,
                conquistas: proximoContexto.conquistas,
              }
            : mapa,
        ),
      };
    }
  }
}
