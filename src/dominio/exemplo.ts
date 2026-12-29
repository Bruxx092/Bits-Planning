import { normalizarPreferenciaAnimacoes } from './conquistas';
import { normalizarPreferenciaTema } from './cores';
import { adicionarDiasLocal, TODOS_OS_DIAS } from './datas';
import { organizarPorDia } from './mapa';
import { criarMapaPlanejamento } from './mapas';
import type {
  Configuracoes,
  Conquista,
  DataLocal,
  EstadoApp,
  LinkMapa,
  Objetivo,
  Tag,
  Tarefa,
} from './tipos';

export const ID_MAPA_EXEMPLO = 'exemplo-mapa-principal';
export const ID_SUBMAPA_EXEMPLO = 'exemplo-submapa-divulgacao';

const LIMITE_DIARIO_PADRAO_EXEMPLO = 6;

const IDS_EXEMPLO = {
  tagProduto: 'exemplo-tag-produto',
  tagEstudo: 'exemplo-tag-estudo',
  tagDesign: 'exemplo-tag-design',
  metaPai: 'exemplo-meta-lancamento',
  objetivoA: 'exemplo-obj-prototipo',
  objetivoB: 'exemplo-obj-publicacao',
  objetivoIndependente: 'exemplo-obj-leitura',
  tarefaA1: 'exemplo-tar-a1',
  tarefaA2: 'exemplo-tar-a2',
  tarefaA3: 'exemplo-tar-a3',
  tarefaB1: 'exemplo-tar-b1',
  tarefaB2: 'exemplo-tar-b2',
  tarefaL1: 'exemplo-tar-l1',
  tarefaL2: 'exemplo-tar-l2',
  tarefaL3: 'exemplo-tar-l3',
  tarefaL4: 'exemplo-tar-l4',
  tarefaSolta: 'exemplo-tar-solta',
  conquistaLeitura25: 'exemplo-conq-leitura-25',
  linkSubmapa: 'exemplo-link-submapa',
  subObjetivoEntrevistas: 'exemplo-sub-obj-entrevistas',
  subTarefa1: 'exemplo-sub-tar-1',
  subTarefa2: 'exemplo-sub-tar-2',
  subTarefa3: 'exemplo-sub-tar-3',
} as const;

function timestampMeioDia(data: DataLocal): string {
  return `${data}T12:00:00.000Z`;
}

function normalizarLimiteDiario(valor: number | undefined): number {
  if (typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= 1) {
    return valor;
  }
  return LIMITE_DIARIO_PADRAO_EXEMPLO;
}

export function criarEstadoExemplo(
  hoje: DataLocal,
  configuracoes?: Partial<Configuracoes>,
): EstadoApp {
  const criadoEmBase = timestampMeioDia(adicionarDiasLocal(hoje, -3));
  const dataConcluida = adicionarDiasLocal(hoje, -2);
  const dataAtrasada = adicionarDiasLocal(hoje, -1);
  const dataMais2 = adicionarDiasLocal(hoje, 2);
  const dataMais3 = adicionarDiasLocal(hoje, 3);
  const dataMais4 = adicionarDiasLocal(hoje, 4);
  const prazoObjetivoA = adicionarDiasLocal(hoje, 5);
  const prazoIndependente = adicionarDiasLocal(hoje, 6);
  const prazoSubmapa = adicionarDiasLocal(hoje, 7);
  const dataMais6 = adicionarDiasLocal(hoje, 6);
  const dataMais8 = adicionarDiasLocal(hoje, 8);
  const prazoObjetivoB = adicionarDiasLocal(hoje, 10);

  const tags: readonly Tag[] = [
    { id: IDS_EXEMPLO.tagProduto, nome: 'Produto', cor: 'indigo' },
    { id: IDS_EXEMPLO.tagEstudo, nome: 'Estudo', cor: 'esmeralda' },
    { id: IDS_EXEMPLO.tagDesign, nome: 'Design', cor: 'violeta' },
  ];

  const objetivos: readonly Objetivo[] = [
    {
      id: IDS_EXEMPLO.metaPai,
      titulo: 'Lançar projeto pessoal',
      paiId: null,
      bloqueadoPorIds: [],
      prioridade: 'alta',
      cor: 'indigo',
      tagIds: [IDS_EXEMPLO.tagProduto],
      recompensa: 'Jantar especial para comemorar o lançamento',
      link: null,
      iconeDataUrl: null,
      nomeUnidade: null,
      primeiraUnidade: null,
      ultimaUnidade: null,
      tarefasPorUnidade: 1,
      prazo: prazoObjetivoB,
      diasAtivos: [...TODOS_OS_DIAS],
      status: 'ativo',
      criadoEm: criadoEmBase,
    },
    {
      id: IDS_EXEMPLO.objetivoA,
      titulo: 'Validar protótipo',
      paiId: IDS_EXEMPLO.metaPai,
      bloqueadoPorIds: [],
      prioridade: 'alta',
      cor: null,
      tagIds: [IDS_EXEMPLO.tagDesign],
      recompensa: null,
      link: 'https://example.com/roteiro-prototipo',
      iconeDataUrl: null,
      nomeUnidade: 'Etapa',
      primeiraUnidade: 1,
      ultimaUnidade: 3,
      tarefasPorUnidade: 1,
      prazo: prazoObjetivoA,
      diasAtivos: [...TODOS_OS_DIAS],
      status: 'ativo',
      criadoEm: criadoEmBase,
    },
    {
      id: IDS_EXEMPLO.objetivoB,
      titulo: 'Publicar primeira versão',
      paiId: IDS_EXEMPLO.metaPai,
      bloqueadoPorIds: [IDS_EXEMPLO.objetivoA],
      prioridade: 'media',
      cor: null,
      tagIds: [],
      recompensa: null,
      link: null,
      iconeDataUrl: null,
      nomeUnidade: 'Tarefa',
      primeiraUnidade: 1,
      ultimaUnidade: 2,
      tarefasPorUnidade: 1,
      prazo: prazoObjetivoB,
      diasAtivos: [...TODOS_OS_DIAS],
      status: 'ativo',
      criadoEm: criadoEmBase,
    },
    {
      id: IDS_EXEMPLO.objetivoIndependente,
      titulo: 'Ler livro de hábitos',
      paiId: null,
      bloqueadoPorIds: [],
      prioridade: 'media',
      cor: 'esmeralda',
      tagIds: [IDS_EXEMPLO.tagEstudo],
      recompensa: 'Café especial no domingo',
      link: null,
      iconeDataUrl: null,
      nomeUnidade: 'Capítulo',
      primeiraUnidade: 1,
      ultimaUnidade: 4,
      tarefasPorUnidade: 1,
      prazo: prazoIndependente,
      diasAtivos: [...TODOS_OS_DIAS],
      status: 'ativo',
      criadoEm: criadoEmBase,
    },
  ];

  const tarefas: readonly Tarefa[] = [
    {
      id: IDS_EXEMPLO.tarefaA1,
      objetivoId: IDS_EXEMPLO.objetivoA,
      bloqueadaPorIds: [],
      unidade: 1,
      parte: 1,
      titulo: 'Definir escopo da primeira versão',
      dataPlanejada: hoje,
      prioridade: 'alta',
      tagIds: [],
      link: null,
      iconeDataUrl: null,
      status: 'pendente',
      concluidaEm: null,
    },
    {
      id: IDS_EXEMPLO.tarefaA2,
      objetivoId: IDS_EXEMPLO.objetivoA,
      bloqueadaPorIds: [IDS_EXEMPLO.tarefaA1],
      unidade: 2,
      parte: 1,
      titulo: 'Montar fluxo principal de telas',
      dataPlanejada: dataMais2,
      prioridade: 'media',
      tagIds: [],
      link: null,
      iconeDataUrl: null,
      status: 'pendente',
      concluidaEm: null,
    },
    {
      id: IDS_EXEMPLO.tarefaA3,
      objetivoId: IDS_EXEMPLO.objetivoA,
      bloqueadaPorIds: [IDS_EXEMPLO.tarefaA2],
      unidade: 3,
      parte: 1,
      titulo: 'Testar protótipo com 3 pessoas',
      dataPlanejada: dataMais4,
      prioridade: 'media',
      tagIds: [],
      link: null,
      iconeDataUrl: null,
      status: 'pendente',
      concluidaEm: null,
    },
    {
      id: IDS_EXEMPLO.tarefaB1,
      objetivoId: IDS_EXEMPLO.objetivoB,
      bloqueadaPorIds: [],
      unidade: 1,
      parte: 1,
      titulo: 'Revisar checklist de publicação',
      dataPlanejada: dataMais6,
      prioridade: 'media',
      tagIds: [],
      link: null,
      iconeDataUrl: null,
      status: 'pendente',
      concluidaEm: null,
    },
    {
      id: IDS_EXEMPLO.tarefaB2,
      objetivoId: IDS_EXEMPLO.objetivoB,
      bloqueadaPorIds: [],
      unidade: 2,
      parte: 1,
      titulo: 'Compartilhar link com convidados',
      dataPlanejada: dataMais8,
      prioridade: 'media',
      tagIds: [],
      link: null,
      iconeDataUrl: null,
      status: 'pendente',
      concluidaEm: null,
    },
    {
      id: IDS_EXEMPLO.tarefaL1,
      objetivoId: IDS_EXEMPLO.objetivoIndependente,
      bloqueadaPorIds: [],
      unidade: 1,
      parte: 1,
      titulo: 'Capítulo 1 — Fundamentos',
      dataPlanejada: dataConcluida,
      prioridade: 'media',
      tagIds: [],
      link: null,
      iconeDataUrl: null,
      status: 'feita',
      concluidaEm: timestampMeioDia(dataConcluida),
    },
    {
      id: IDS_EXEMPLO.tarefaL2,
      objetivoId: IDS_EXEMPLO.objetivoIndependente,
      bloqueadaPorIds: [],
      unidade: 2,
      parte: 1,
      titulo: 'Capítulo 2 — Gatilhos diários',
      dataPlanejada: dataAtrasada,
      prioridade: 'media',
      tagIds: [],
      link: null,
      iconeDataUrl: null,
      status: 'pendente',
      concluidaEm: null,
    },
    {
      id: IDS_EXEMPLO.tarefaL3,
      objetivoId: IDS_EXEMPLO.objetivoIndependente,
      bloqueadaPorIds: [],
      unidade: 3,
      parte: 1,
      titulo: 'Capítulo 3 — Rotina mínima',
      dataPlanejada: hoje,
      prioridade: 'media',
      tagIds: [],
      link: null,
      iconeDataUrl: null,
      status: 'pendente',
      concluidaEm: null,
    },
    {
      id: IDS_EXEMPLO.tarefaL4,
      objetivoId: IDS_EXEMPLO.objetivoIndependente,
      bloqueadaPorIds: [],
      unidade: 4,
      parte: 1,
      titulo: 'Capítulo 4 — Revisão prática',
      dataPlanejada: dataMais2,
      prioridade: 'media',
      tagIds: [],
      link: null,
      iconeDataUrl: null,
      status: 'pendente',
      concluidaEm: null,
    },
    {
      id: IDS_EXEMPLO.tarefaSolta,
      objetivoId: null,
      bloqueadaPorIds: [],
      unidade: null,
      parte: null,
      titulo: 'Separar referências visuais',
      dataPlanejada: null,
      prioridade: 'media',
      tagIds: [IDS_EXEMPLO.tagDesign],
      link: null,
      iconeDataUrl: null,
      status: 'pendente',
      concluidaEm: null,
    },
  ];

  const conquistas: readonly Conquista[] = [
    {
      id: IDS_EXEMPLO.conquistaLeitura25,
      tipo: 'marco',
      objetivoId: IDS_EXEMPLO.objetivoIndependente,
      marco: 25,
      em: dataConcluida,
      reflexao: 'Comecei com 15 minutos por dia e o ritmo encaixou bem.',
    },
  ];

  const linksMapas: readonly LinkMapa[] = [
    {
      id: IDS_EXEMPLO.linkSubmapa,
      mapaDestinoId: ID_SUBMAPA_EXEMPLO,
      objetivoId: IDS_EXEMPLO.metaPai,
      rotulo: 'Frente de pesquisa e divulgação',
    },
  ];

  const objetivosSubmapa: readonly Objetivo[] = [
    {
      id: IDS_EXEMPLO.subObjetivoEntrevistas,
      titulo: 'Entrevistar primeiros usuários',
      paiId: null,
      bloqueadoPorIds: [],
      prioridade: 'media',
      cor: 'violeta',
      tagIds: [IDS_EXEMPLO.tagProduto, IDS_EXEMPLO.tagDesign],
      recompensa: null,
      link: null,
      iconeDataUrl: null,
      nomeUnidade: 'Rodada',
      primeiraUnidade: 1,
      ultimaUnidade: 3,
      tarefasPorUnidade: 1,
      prazo: prazoSubmapa,
      diasAtivos: [...TODOS_OS_DIAS],
      status: 'ativo',
      criadoEm: criadoEmBase,
    },
  ];

  const tarefasSubmapa: readonly Tarefa[] = [
    {
      id: IDS_EXEMPLO.subTarefa1,
      objetivoId: IDS_EXEMPLO.subObjetivoEntrevistas,
      bloqueadaPorIds: [],
      unidade: 1,
      parte: 1,
      titulo: 'Preparar roteiro de perguntas',
      dataPlanejada: dataConcluida,
      prioridade: 'media',
      tagIds: [],
      link: null,
      iconeDataUrl: null,
      status: 'feita',
      concluidaEm: timestampMeioDia(dataConcluida),
    },
    {
      id: IDS_EXEMPLO.subTarefa2,
      objetivoId: IDS_EXEMPLO.subObjetivoEntrevistas,
      bloqueadaPorIds: [],
      unidade: 2,
      parte: 1,
      titulo: 'Convidar 3 pessoas para teste',
      dataPlanejada: hoje,
      prioridade: 'baixa',
      tagIds: [],
      link: null,
      iconeDataUrl: null,
      status: 'pendente',
      concluidaEm: null,
    },
    {
      id: IDS_EXEMPLO.subTarefa3,
      objetivoId: IDS_EXEMPLO.subObjetivoEntrevistas,
      bloqueadaPorIds: [IDS_EXEMPLO.subTarefa2],
      unidade: 3,
      parte: 1,
      titulo: 'Consolidar aprendizados da pesquisa',
      dataPlanejada: dataMais3,
      prioridade: 'media',
      tagIds: [],
      link: null,
      iconeDataUrl: null,
      status: 'pendente',
      concluidaEm: null,
    },
  ];

  const mapaExemplo = criarMapaPlanejamento({
    id: ID_MAPA_EXEMPLO,
    titulo: 'Projeto pessoal (exemplo)',
    descricao:
      'Cenário de demonstração com meta, objetivos, tarefas, bloqueios, tags e submapa vinculado.',
    cor: 'indigo',
    icone: 'foguete',
    criadoEm: criadoEmBase,
    atualizadoEm: criadoEmBase,
    objetivos,
    tarefas,
    linksMapas,
    mapa: {
      posicoes: organizarPorDia({ objetivos, tarefas, linksMapas }),
    },
    conquistas,
  });

  const submapaExemplo = criarMapaPlanejamento({
    id: ID_SUBMAPA_EXEMPLO,
    titulo: 'Pesquisa e divulgação (exemplo)',
    descricao:
      'Submapa vinculado para acompanhar entrevistas e divulgação do lançamento.',
    cor: 'violeta',
    icone: 'bussola',
    criadoEm: criadoEmBase,
    atualizadoEm: criadoEmBase,
    objetivos: objetivosSubmapa,
    tarefas: tarefasSubmapa,
    linksMapas: [],
    mapa: {
      posicoes: organizarPorDia({
        objetivos: objetivosSubmapa,
        tarefas: tarefasSubmapa,
      }),
    },
    conquistas: [],
  });

  return {
    versao: 1,
    mapas: [mapaExemplo, submapaExemplo],
    mapaAtivoId: ID_MAPA_EXEMPLO,
    focosSemanais: {},
    tags,
    configuracoes: {
      limiteDiarioTarefas: normalizarLimiteDiario(
        configuracoes?.limiteDiarioTarefas,
      ),
      animacoes: normalizarPreferenciaAnimacoes(
        configuracoes?.animacoes,
        'normal',
      ),
      tema: normalizarPreferenciaTema(configuracoes?.tema, 'sistema'),
    },
  };
}
