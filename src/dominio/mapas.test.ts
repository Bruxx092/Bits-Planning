import { describe, expect, it } from 'vitest';
import {
  adicionarMapa,
  atualizarMetadadosMapa,
  calcularResumoMapa,
  calcularVisaoGeralMapa,
  CONTEUDO_MAPA_VAZIO,
  criarMapaPadrao,
  criarMapaPlanejamento,
  excluirMapaDoEstado,
  ICONES_MAPA,
  ID_MAPA_PADRAO,
  normalizarDescricaoMapa,
  normalizarTituloMapa,
  obterConteudoMapaAtivo,
  obterMapaAtivo,
  obterMapaPorId,
  rotuloIconeMapa,
  sanitizarIconeMapa,
  selecionarMapaAtivo,
  sugerirProximaCorMapa,
  TAMANHO_MAXIMO_DESCRICAO_MAPA,
  TAMANHO_MAXIMO_TITULO_MAPA,
  TITULO_MAPA_PADRAO,
  validarDescricaoMapa,
  validarTituloMapa,
} from './mapas';
import type { EstadoApp, Objetivo, Tarefa } from './tipos';

function criarObjetivoFixture(
  id: string,
  status: Objetivo['status'] = 'ativo',
): Objetivo {
  return {
    id,
    titulo: `Objetivo ${id}`,
    paiId: null,
    bloqueadoPorIds: [],
    prioridade: 'media',
    cor: null,
    tagIds: [],
    recompensa: null,
    link: null,
    iconeDataUrl: null,
    nomeUnidade: null,
    primeiraUnidade: null,
    ultimaUnidade: null,
    tarefasPorUnidade: 1,
    prazo: '2026-12-30',
    diasAtivos: [0, 1, 2, 3, 4, 5, 6],
    status,
    criadoEm: '2026-12-01T10:00:00.000Z',
  };
}

function criarTarefaFixture(
  id: string,
  status: Tarefa['status'] = 'pendente',
  objetivoId: string | null = null,
): Tarefa {
  return {
    id,
    objetivoId,
    bloqueadaPorIds: [],
    unidade: null,
    parte: null,
    titulo: `Tarefa ${id}`,
    dataPlanejada: null,
    prioridade: 'media',
    tagIds: [],
    link: null,
    iconeDataUrl: null,
    status,
    concluidaEm: status === 'feita' ? '2026-12-05T12:00:00.000Z' : null,
  };
}

function criarEstadoBase(mapas = [criarMapaPadrao()]): EstadoApp {
  return {
    versao: 1,
    mapas,
    mapaAtivoId: mapas[0]?.id ?? null,
    focosSemanais: {},
    tags: [],
    configuracoes: {
      limiteDiarioTarefas: 6,
      animacoes: 'normal',
      tema: 'sistema',
    },
  };
}

describe('domínio de múltiplos mapas (#90)', () => {
  it('valida e normaliza título e descrição de mapa respeitando limites', () => {
    expect(normalizarTituloMapa('   Trabalho   2026  ')).toBe('Trabalho 2026');
    expect(validarTituloMapa('   ')).toEqual({ ok: false, motivo: 'VAZIO' });
    expect(
      validarTituloMapa('a'.repeat(TAMANHO_MAXIMO_TITULO_MAPA + 1)),
    ).toEqual({
      ok: false,
      motivo: 'MUITO_LONGO',
    });
    expect(validarTituloMapa('  Estudos  de  TypeScript ')).toEqual({
      ok: true,
      titulo: 'Estudos de TypeScript',
    });

    expect(normalizarDescricaoMapa(null)).toBeNull();
    expect(normalizarDescricaoMapa('   ')).toBeNull();
    expect(normalizarDescricaoMapa('  Projetos do trimestre  ')).toBe(
      'Projetos do trimestre',
    );
    expect(
      validarDescricaoMapa('x'.repeat(TAMANHO_MAXIMO_DESCRICAO_MAPA + 1)),
    ).toEqual({
      ok: false,
      motivo: 'MUITO_LONGA',
    });
    expect(validarDescricaoMapa('  Foco principal  ')).toEqual({
      ok: true,
      descricao: 'Foco principal',
    });
  });

  it('cria mapa padrão e consulta mapa ativo/por id com fallback seguro quando vazio', () => {
    const padrao = criarMapaPadrao();
    expect(padrao.id).toBe(ID_MAPA_PADRAO);
    expect(padrao.titulo).toBe(TITULO_MAPA_PADRAO);
    expect(padrao.cor).toBeNull();
    expect(padrao.descricao).toBeNull();
    expect(padrao.objetivos).toEqual([]);
    expect(padrao.tarefas).toEqual([]);
    expect(padrao.mapa).toEqual({ posicoes: {} });

    const estado = criarEstadoBase([padrao]);
    expect(obterMapaPorId(estado.mapas, ID_MAPA_PADRAO)).toBe(padrao);
    expect(obterMapaPorId(estado.mapas, 'inexistente')).toBeNull();
    expect(obterMapaAtivo(estado)).toBe(padrao);

    // Fallback para primeiro mapa se mapaAtivoId apontar para id ausente
    expect(obterMapaAtivo({ mapas: [padrao], mapaAtivoId: 'orfao' })).toBe(
      padrao,
    );

    // Estado sem mapas retorna null e conteúdo vazio
    const estadoVazio = criarEstadoBase([]);
    expect(obterMapaAtivo(estadoVazio)).toBeNull();
    expect(obterConteudoMapaAtivo(estadoVazio)).toBe(CONTEUDO_MAPA_VAZIO);
  });

  it('calcula resumo derivado de cada mapa como fonte única de verdade', () => {
    const vazio = criarMapaPadrao();
    expect(calcularResumoMapa(vazio)).toEqual({
      totalObjetivos: 0,
      objetivosAtivos: 0,
      objetivosConcluidos: 0,
      totalTarefas: 0,
      tarefasPendentes: 0,
      tarefasConcluidas: 0,
      percentual: 0,
    });

    const comProgresso = criarMapaPlanejamento({
      id: 'trabalho',
      titulo: 'Trabalho',
      criadoEm: '2026-12-01T10:00:00.000Z',
      objetivos: [
        criarObjetivoFixture('o1', 'ativo'),
        criarObjetivoFixture('o2', 'concluido'),
        criarObjetivoFixture('o3', 'pausado'),
      ],
      tarefas: [
        criarTarefaFixture('t1', 'feita', 'o1'),
        criarTarefaFixture('t2', 'pendente', 'o1'),
        criarTarefaFixture('t3', 'pendente', null),
      ],
    });
    expect(calcularResumoMapa(comProgresso)).toEqual({
      totalObjetivos: 3,
      objetivosAtivos: 1,
      objetivosConcluidos: 1,
      totalTarefas: 3,
      tarefasPendentes: 2,
      tarefasConcluidas: 1,
      percentual: 33,
    });

    // Mapa sem tarefas cujos objetivos estão todos concluídos marca 100%
    const soObjetivosConcluidos = criarMapaPlanejamento({
      id: 'concluido',
      titulo: 'Fechado',
      criadoEm: '2026-12-01T10:00:00.000Z',
      objetivos: [criarObjetivoFixture('o1', 'concluido')],
      tarefas: [],
    });
    expect(calcularResumoMapa(soObjetivosConcluidos).percentual).toBe(100);
  });

  it('adiciona, renomeia/atualiza, seleciona e exclui mapas mantendo integridade', () => {
    const inicial = criarEstadoBase();
    const mapaEstudos = criarMapaPlanejamento({
      id: 'estudos',
      titulo: 'Estudos',
      descricao: 'Faculdade e livros',
      cor: 'esmeralda',
      criadoEm: '2026-12-02T10:00:00.000Z',
    });

    const comDois = adicionarMapa(inicial, mapaEstudos, true);
    expect(comDois.mapas).toHaveLength(2);
    expect(comDois.mapaAtivoId).toBe('estudos');

    // Não duplica mapa com mesmo id
    expect(adicionarMapa(comDois, mapaEstudos, false)).toBe(comDois);

    // Seleciona de volta o mapa principal
    const selecionado = selecionarMapaAtivo(comDois, ID_MAPA_PADRAO);
    expect(selecionado.mapaAtivoId).toBe(ID_MAPA_PADRAO);
    expect(selecionarMapaAtivo(selecionado, 'inexistente')).toBe(selecionado);
    expect(selecionarMapaAtivo(selecionado, ID_MAPA_PADRAO)).toBe(selecionado);

    // Atualiza título, descrição e cor
    const atualizado = atualizarMetadadosMapa(selecionado, {
      mapaId: 'estudos',
      titulo: '  Estudos 2026  ',
      descricao: '  Pós e inglês  ',
      cor: 'indigo',
      atualizadoEm: '2026-12-03T15:00:00.000Z',
    });
    const estudosAtualizado = obterMapaPorId(atualizado.mapas, 'estudos');
    expect(estudosAtualizado?.titulo).toBe('Estudos 2026');
    expect(estudosAtualizado?.descricao).toBe('Pós e inglês');
    expect(estudosAtualizado?.cor).toBe('indigo');
    expect(estudosAtualizado?.atualizadoEm).toBe('2026-12-03T15:00:00.000Z');

    // Excluir mapa inativo preserva o mapaAtivoId
    const aposExcluirInativo = excluirMapaDoEstado(atualizado, 'estudos');
    expect(aposExcluirInativo.mapas).toHaveLength(1);
    expect(aposExcluirInativo.mapaAtivoId).toBe(ID_MAPA_PADRAO);

    // Excluir mapa ativo quando há outro seleciona o vizinho
    const comTres = adicionarMapa(
      adicionarMapa(
        inicial,
        criarMapaPlanejamento({
          id: 'm2',
          titulo: 'Trabalho',
          criadoEm: '2026-12-02T10:00:00.000Z',
        }),
        true,
      ),
      criarMapaPlanejamento({
        id: 'm3',
        titulo: 'Pessoal',
        criadoEm: '2026-12-03T10:00:00.000Z',
      }),
      false,
    );
    expect(comTres.mapaAtivoId).toBe('m2');
    const aposExcluirAtivo = excluirMapaDoEstado(comTres, 'm2');
    expect(aposExcluirAtivo.mapas.map((m) => m.id)).toEqual([
      ID_MAPA_PADRAO,
      'm3',
    ]);
    expect(aposExcluirAtivo.mapaAtivoId).toBe('m3');

    // Excluir todos os mapas deixa estado vazio válido (mapaAtivoId = null)
    const semMapas = excluirMapaDoEstado(aposExcluirInativo, ID_MAPA_PADRAO);
    expect(semMapas.mapas).toEqual([]);
    expect(semMapas.mapaAtivoId).toBeNull();
  });

  it('sugere a próxima cor menos usada da paleta curada para novos mapas', () => {
    expect(sugerirProximaCorMapa([])).toBe('indigo');
    const comIndigo = [
      criarMapaPlanejamento({
        id: 'm1',
        titulo: 'Trabalho',
        cor: 'indigo',
        criadoEm: '2026-12-01T10:00:00.000Z',
      }),
    ];
    expect(sugerirProximaCorMapa(comIndigo)).toBe('violeta');
  });

  it('deriva visão geral geométrica do mapa respeitando posições, cores herdadas, progresso, bloqueios e ramos recolhidos', () => {
    const visaoVazia = calcularVisaoGeralMapa(criarMapaPadrao());
    expect(visaoVazia.vazio).toBe(true);
    expect(visaoVazia.nos).toEqual([]);
    expect(visaoVazia.arestas).toEqual([]);

    const meta: Objetivo = {
      ...criarObjetivoFixture('meta-1', 'ativo'),
      cor: 'indigo',
    };
    const filhoVisivel: Objetivo = {
      ...criarObjetivoFixture('obj-visivel', 'ativo'),
      paiId: 'meta-1',
    };
    const filhoRecolhido: Objetivo = {
      ...criarObjetivoFixture('obj-recolhido', 'ativo'),
      paiId: 'meta-1',
      bloqueadoPorIds: ['obj-visivel'],
    };
    const tarefaVisivel = criarTarefaFixture('t-1', 'feita', 'obj-visivel');
    const tarefaOculta = criarTarefaFixture('t-2', 'pendente', 'obj-recolhido');

    const mapa = criarMapaPlanejamento({
      id: 'm-visao',
      titulo: 'Produto',
      criadoEm: '2026-12-01T10:00:00.000Z',
      objetivos: [meta, filhoVisivel, filhoRecolhido],
      tarefas: [tarefaVisivel, tarefaOculta],
      mapa: {
        posicoes: {
          'obj:meta-1': { x: 0, y: 0 },
          'obj:obj-visivel': { x: 360, y: 0 },
          'obj:obj-recolhido': { x: 360, y: 240 },
          'tar:t-1': { x: 700, y: 0 },
        },
        recolhidos: ['obj-recolhido'],
      },
    });

    const visao = calcularVisaoGeralMapa(mapa);
    expect(visao.vazio).toBe(false);
    expect(visao.viewBox.largura).toBeGreaterThan(0);
    expect(visao.viewBox.altura).toBeGreaterThan(0);

    // Tarefa do objetivo recolhido não entra na visão geral; objetivo recolhido aparece marcado
    expect(visao.nos.map((no) => no.id)).toEqual([
      'obj:meta-1',
      'obj:obj-visivel',
      'obj:obj-recolhido',
      'tar:t-1',
    ]);

    const noMeta = visao.nos.find((no) => no.id === 'obj:meta-1')!;
    const noFilho = visao.nos.find((no) => no.id === 'obj:obj-visivel')!;
    const noRecolhido = visao.nos.find((no) => no.id === 'obj:obj-recolhido')!;
    const noTarefa = visao.nos.find((no) => no.id === 'tar:t-1')!;

    expect(noMeta.ehMeta).toBe(true);
    expect(noMeta.cor).toBe('indigo');
    expect(noMeta.percentual).toBe(50);
    expect(noFilho.cor).toBe('indigo'); // cor herdada da meta
    expect(noFilho.percentual).toBe(100);
    expect(noRecolhido.recolhido).toBe(true);
    expect(noTarefa.concluido).toBe(true);
    expect(noTarefa.cor).toBe('indigo');

    // Arestas: 2 de hierarquia (meta -> filhos), 1 de tarefa (obj-visivel -> t-1), 1 de bloqueio (obj-visivel -> obj-recolhido)
    expect(visao.arestas.filter((a) => a.tipo === 'hierarquia')).toHaveLength(2);
    expect(visao.arestas.filter((a) => a.tipo === 'tarefa')).toHaveLength(1);
    expect(visao.arestas.filter((a) => a.tipo === 'bloqueio')).toHaveLength(1);
  });

  it('sanitiza, cria e atualiza ícone opcional curado do mapa preservando identidade em no-op', () => {
    expect(ICONES_MAPA).toContain('trabalho');
    expect(sanitizarIconeMapa('trabalho')).toBe('trabalho');
    expect(sanitizarIconeMapa('invalido')).toBeNull();
    expect(sanitizarIconeMapa(null)).toBeNull();
    expect(rotuloIconeMapa(null)).toBe('Mapa (padrão)');
    expect(rotuloIconeMapa('estudos')).toBe('Estudos');

    const padrao = criarMapaPadrao();
    expect(padrao.icone).toBeNull();

    const estado = criarEstadoBase([
      criarMapaPlanejamento({
        id: 'm1',
        titulo: 'Trabalho',
        icone: 'trabalho',
        criadoEm: '2026-12-01T10:00:00.000Z',
      }),
    ]);
    expect(estado.mapas[0]?.icone).toBe('trabalho');

    // No-op quando nenhum metadado muda
    expect(
      atualizarMetadadosMapa(estado, {
        mapaId: 'm1',
        titulo: 'Trabalho',
        icone: 'trabalho',
      }),
    ).toBe(estado);

    const alterado = atualizarMetadadosMapa(estado, {
      mapaId: 'm1',
      titulo: 'Trabalho',
      icone: 'foguete',
      atualizadoEm: '2026-12-02T10:00:00.000Z',
    });
    expect(alterado.mapas[0]?.icone).toBe('foguete');
  });

  it('limpa links e posições em outros mapas ao excluir um mapa referenciado (#91)', () => {
    const estado = criarEstadoBase([
      criarMapaPlanejamento({
        id: 'macro',
        titulo: 'Plano 2026',
        criadoEm: '2026-12-01T10:00:00.000Z',
        linksMapas: [
          { id: 'l-back', mapaDestinoId: 'backend', objetivoId: null, rotulo: null },
          { id: 'l-est', mapaDestinoId: 'estudos', objetivoId: null, rotulo: null },
        ],
        mapa: {
          posicoes: {
            'lnk:l-back': { x: 120, y: 80 },
            'lnk:l-est': { x: 400, y: 80 },
          },
        },
      }),
      criarMapaPlanejamento({
        id: 'backend',
        titulo: 'Backend',
        criadoEm: '2026-12-01T10:00:00.000Z',
      }),
      criarMapaPlanejamento({
        id: 'estudos',
        titulo: 'Estudos',
        criadoEm: '2026-12-01T10:00:00.000Z',
      }),
    ]);

    const aposExclusao = excluirMapaDoEstado(estado, 'backend');
    expect(aposExclusao.mapas.map((m) => m.id)).toEqual(['macro', 'estudos']);
    expect(aposExclusao.mapas[0]?.linksMapas).toEqual([
      { id: 'l-est', mapaDestinoId: 'estudos', objetivoId: null, rotulo: null },
    ]);
    expect(aposExclusao.mapas[0]?.mapa.posicoes).toEqual({
      'lnk:l-est': { x: 400, y: 80 },
    });
  });

  it('inclui links de mapa na visão geral para mapas hub sem objetivos (#91)', () => {
    const mapaHub = criarMapaPlanejamento({
      id: 'hub',
      titulo: 'Hub',
      criadoEm: '2026-12-01T10:00:00.000Z',
      linksMapas: [
        { id: 'l1', mapaDestinoId: 'sub', objetivoId: null, rotulo: null },
      ],
    });

    const visao = calcularVisaoGeralMapa(mapaHub);
    expect(visao.vazio).toBe(false);
    expect(visao.nos).toHaveLength(1);
    expect(visao.nos[0]?.tipo).toBe('linkMapa');
  });
});
