import { describe, expect, it } from 'vitest';
import {
  avancarTrilhaMapa,
  calcularResumoSeguroMapa,
  chaveNoLinkMapa,
  classificarCandidatosLinkMapa,
  codificarTrilhaQuery,
  construirTrilhaNavegacao,
  contarLinksApontandoParaMapa,
  decodificarTrilhaQuery,
  extrairIdLinkMapaDaChave,
  limparLinksParaMapaExcluido,
  listarMapasQueApontamPara,
  mapaAlcanca,
  normalizarRotuloLinkMapa,
  podeVincularMapa,
  sanitizarLinksDeTodosMapas,
  TAMANHO_MAXIMO_ROTULO_LINK_MAPA,
  validarRotuloLinkMapa,
} from './linksMapas';
import { criarMapaPlanejamento } from './mapas';
import type { LinkMapa, MapaPlanejamento, Objetivo, Tarefa } from './tipos';

function criarObjetivoFixture(id: string, titulo = 'Objetivo'): Objetivo {
  return {
    id,
    titulo,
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
    prazo: '2026-12-31',
    diasAtivos: [0, 1, 2, 3, 4, 5, 6],
    status: 'ativo',
    criadoEm: '2026-01-01T00:00:00.000Z',
  };
}

function criarTarefaFixture(
  id: string,
  objetivoId: string | null,
  status: 'pendente' | 'feita' = 'pendente',
): Tarefa {
  return {
    id,
    objetivoId,
    bloqueadaPorIds: [],
    unidade: null,
    parte: null,
    titulo: `Tarefa ${id}`,
    dataPlanejada: '2026-05-01',
    prioridade: 'media',
    tagIds: [],
    link: null,
    iconeDataUrl: null,
    status,
    concluidaEm: status === 'feita' ? '2026-05-01T10:00:00.000Z' : null,
  };
}

function criarMapaFixture(
  id: string,
  titulo: string,
  opcoes?: {
    objetivos?: readonly Objetivo[];
    tarefas?: readonly Tarefa[];
    linksMapas?: readonly LinkMapa[];
    posicoes?: Readonly<Record<string, { x: number; y: number }>>;
  },
): MapaPlanejamento {
  return criarMapaPlanejamento({
    id,
    titulo,
    criadoEm: '2026-01-01T00:00:00.000Z',
    objetivos: opcoes?.objetivos ?? [],
    tarefas: opcoes?.tarefas ?? [],
    linksMapas: opcoes?.linksMapas ?? [],
    mapa: { posicoes: opcoes?.posicoes ?? {} },
  });
}

describe('dominio/linksMapas', () => {
  it('gera e extrai chaves de nós de link de mapa', () => {
    expect(chaveNoLinkMapa('link-1')).toBe('lnk:link-1');
    expect(extrairIdLinkMapaDaChave('lnk:link-1')).toBe('link-1');
    expect(extrairIdLinkMapaDaChave('obj:1')).toBeNull();
    expect(extrairIdLinkMapaDaChave('lnk:')).toBeNull();
  });

  it('normaliza e valida rótulo opcional do link', () => {
    expect(normalizarRotuloLinkMapa('  Submapa   Backend  ')).toBe(
      'Submapa Backend',
    );
    expect(normalizarRotuloLinkMapa('   ')).toBeNull();
    expect(normalizarRotuloLinkMapa(null)).toBeNull();

    expect(validarRotuloLinkMapa('  Fase 1 ')).toEqual({
      ok: true,
      rotulo: 'Fase 1',
    });
    expect(
      validarRotuloLinkMapa('a'.repeat(TAMANHO_MAXIMO_ROTULO_LINK_MAPA + 1)),
    ).toEqual({
      ok: false,
      motivo: 'MUITO_LONGO',
    });
  });

  describe('podeVincularMapa e mapaAlcanca (DAG sem ciclos)', () => {
    it('permite link válido entre mapas distintos (solto ou conectado a objetivo)', () => {
      const mapaA = criarMapaFixture('a', 'Plano 2026', {
        objetivos: [criarObjetivoFixture('obj-1')],
      });
      const mapaB = criarMapaFixture('b', 'Backend');

      expect(podeVincularMapa([mapaA, mapaB], 'a', 'b')).toEqual({ ok: true });
      expect(
        podeVincularMapa([mapaA, mapaB], 'a', 'b', { objetivoId: 'obj-1' }),
      ).toEqual({ ok: true });
    });

    it('impede auto-link (mapa apontando para si mesmo)', () => {
      const mapaA = criarMapaFixture('a', 'Plano 2026');
      expect(podeVincularMapa([mapaA], 'a', 'a')).toEqual({
        ok: false,
        motivo: 'AUTO_LINK',
      });
    });

    it('impede ciclo direto (A → B e B → A)', () => {
      const mapaA = criarMapaFixture('a', 'Plano 2026', {
        linksMapas: [
          { id: 'l1', mapaDestinoId: 'b', objetivoId: null, rotulo: null },
        ],
      });
      const mapaB = criarMapaFixture('b', 'Backend');

      expect(podeVincularMapa([mapaA, mapaB], 'b', 'a')).toEqual({
        ok: false,
        motivo: 'CICLO_MAPAS',
      });
    });

    it('impede ciclo indireto (A → B → C e C → A)', () => {
      const mapaA = criarMapaFixture('a', 'Macro', {
        linksMapas: [
          { id: 'l1', mapaDestinoId: 'b', objetivoId: null, rotulo: null },
        ],
      });
      const mapaB = criarMapaFixture('b', 'Backend', {
        linksMapas: [
          { id: 'l2', mapaDestinoId: 'c', objetivoId: null, rotulo: null },
        ],
      });
      const mapaC = criarMapaFixture('c', 'API');

      expect(podeVincularMapa([mapaA, mapaB, mapaC], 'c', 'a')).toEqual({
        ok: false,
        motivo: 'CICLO_MAPAS',
      });
      expect(podeVincularMapa([mapaA, mapaB, mapaC], 'a', 'c')).toEqual({
        ok: true,
      });
    });

    it('impede duplicar link para o mesmo mapa destino, mas permite atualizar o próprio link', () => {
      const mapaA = criarMapaFixture('a', 'Macro', {
        linksMapas: [
          { id: 'l1', mapaDestinoId: 'b', objetivoId: null, rotulo: null },
        ],
      });
      const mapaB = criarMapaFixture('b', 'Backend');

      expect(podeVincularMapa([mapaA, mapaB], 'a', 'b')).toEqual({
        ok: false,
        motivo: 'DUPLICADO',
      });
      expect(
        podeVincularMapa([mapaA, mapaB], 'a', 'b', { ignorarLinkId: 'l1' }),
      ).toEqual({ ok: true });
    });

    it('valida existência de mapa origem, destino e objetivo', () => {
      const mapaA = criarMapaFixture('a', 'Macro');
      const mapaB = criarMapaFixture('b', 'Backend');

      expect(podeVincularMapa([mapaA, mapaB], 'x', 'b')).toEqual({
        ok: false,
        motivo: 'MAPA_ORIGEM_NAO_ENCONTRADO',
      });
      expect(podeVincularMapa([mapaA, mapaB], 'a', 'x')).toEqual({
        ok: false,
        motivo: 'MAPA_DESTINO_NAO_ENCONTRADO',
      });
      expect(
        podeVincularMapa([mapaA, mapaB], 'a', 'b', {
          objetivoId: 'obj-inexistente',
        }),
      ).toEqual({
        ok: false,
        motivo: 'OBJETIVO_NAO_ENCONTRADO',
      });
    });

    it('termina sem loop infinito mesmo se dados corrompidos já tiverem ciclo', () => {
      const mapaA = criarMapaFixture('a', 'A', {
        linksMapas: [
          { id: 'l1', mapaDestinoId: 'b', objetivoId: null, rotulo: null },
        ],
      });
      const mapaB = criarMapaFixture('b', 'B', {
        linksMapas: [
          { id: 'l2', mapaDestinoId: 'a', objetivoId: null, rotulo: null },
        ],
      });
      const mapaC = criarMapaFixture('c', 'C');

      expect(mapaAlcanca([mapaA, mapaB, mapaC], 'a', 'c')).toBe(false);
      expect(mapaAlcanca([mapaA, mapaB, mapaC], 'a', 'b')).toBe(true);
    });
  });

  it('classifica candidatos de link em disponivel, ja-vinculado e criaria-ciclo', () => {
    const mapaA = criarMapaFixture('a', 'Macro', {
      linksMapas: [
        { id: 'l1', mapaDestinoId: 'b', objetivoId: null, rotulo: null },
      ],
    });
    const mapaB = criarMapaFixture('b', 'Backend', {
      linksMapas: [
        { id: 'l2', mapaDestinoId: 'c', objetivoId: null, rotulo: null },
      ],
    });
    const mapaC = criarMapaFixture('c', 'API');
    const mapaD = criarMapaFixture('d', 'Design');

    const candidatosEmB = classificarCandidatosLinkMapa(
      [mapaA, mapaB, mapaC, mapaD],
      'b',
    );
    expect(
      candidatosEmB.map((item) => ({ id: item.mapa.id, status: item.status })),
    ).toEqual([
      { id: 'a', status: 'criaria-ciclo' },
      { id: 'c', status: 'ja-vinculado' },
      { id: 'd', status: 'disponivel' },
    ]);
  });

  it('limpa links e posições apontando para um mapa excluído', () => {
    const mapaA = criarMapaFixture('a', 'Macro', {
      linksMapas: [
        { id: 'l1', mapaDestinoId: 'b', objetivoId: null, rotulo: null },
        { id: 'l2', mapaDestinoId: 'c', objetivoId: null, rotulo: null },
      ],
      posicoes: {
        'lnk:l1': { x: 100, y: 200 },
        'lnk:l2': { x: 400, y: 200 },
      },
    });
    const mapaC = criarMapaFixture('c', 'API');

    expect(contarLinksApontandoParaMapa([mapaA, mapaC], 'b')).toBe(1);
    expect(
      listarMapasQueApontamPara([mapaA, mapaC], 'b').map((m) => m.id),
    ).toEqual(['a']);

    const limpos = limparLinksParaMapaExcluido([mapaA, mapaC], 'b');
    expect(limpos[0].linksMapas.map((l) => l.id)).toEqual(['l2']);
    expect(limpos[0].mapa.posicoes).toEqual({
      'lnk:l2': { x: 400, y: 200 },
    });
  });

  it('sanitiza links de todos os mapas removendo alvos órfãos, auto-links, duplicatas e ciclos', () => {
    const mapaA = criarMapaFixture('a', 'A', {
      objetivos: [criarObjetivoFixture('obj-a')],
      linksMapas: [
        { id: 'l-self', mapaDestinoId: 'a', objetivoId: null, rotulo: null },
        { id: 'l-ok', mapaDestinoId: 'b', objetivoId: 'obj-a', rotulo: '  Sub  ' },
        { id: 'l-dup', mapaDestinoId: 'b', objetivoId: null, rotulo: null },
        { id: 'l-orfao', mapaDestinoId: 'nao-existe', objetivoId: null, rotulo: null },
        { id: 'l-obj-invalido', mapaDestinoId: 'c', objetivoId: 'obj-sumiu', rotulo: null },
      ],
    });
    const mapaB = criarMapaFixture('b', 'B', {
      linksMapas: [
        { id: 'l-ciclo', mapaDestinoId: 'a', objetivoId: null, rotulo: null },
      ],
    });
    const mapaC = criarMapaFixture('c', 'C');

    const sanitizados = sanitizarLinksDeTodosMapas([mapaA, mapaB, mapaC]);
    expect(sanitizados[0].linksMapas).toEqual([
      { id: 'l-ok', mapaDestinoId: 'b', objetivoId: 'obj-a', rotulo: 'Sub' },
      { id: 'l-obj-invalido', mapaDestinoId: 'c', objetivoId: null, rotulo: null },
    ]);
    expect(sanitizados[1].linksMapas).toEqual([]);
  });

  it('calcula resumo seguro do mapa destino incluindo submapas linkados', () => {
    const mapaB = criarMapaFixture('b', 'Backend', {
      objetivos: [criarObjetivoFixture('obj-1')],
      tarefas: [
        criarTarefaFixture('t1', 'obj-1', 'feita'),
        criarTarefaFixture('t2', 'obj-1', 'pendente'),
      ],
      linksMapas: [
        { id: 'l1', mapaDestinoId: 'c', objetivoId: null, rotulo: null },
      ],
    });
    const mapaC = criarMapaFixture('c', 'API');

    const resumo = calcularResumoSeguroMapa([mapaB, mapaC], 'b');
    expect(resumo).toMatchObject({
      totalObjetivos: 1,
      totalTarefas: 2,
      tarefasConcluidas: 1,
      tarefasPendentes: 1,
      percentual: 50,
      totalLinksMapas: 1,
    });
    expect(calcularResumoSeguroMapa([mapaB, mapaC], 'inexistente')).toBeNull();
  });

  describe('trilha de navegação (breadcrumb)', () => {
    const mapaA = criarMapaFixture('a', 'Plano 2026');
    const mapaB = criarMapaFixture('b', 'Backend');
    const mapaC = criarMapaFixture('c', 'API');
    const mapas = [mapaA, mapaB, mapaC];

    it('constrói trilha filtrando mapas excluídos e evitando duplicatas/loops', () => {
      const trilha = construirTrilhaNavegacao(
        mapas,
        ['a', 'excluido', 'b', 'a'],
        'c',
      );
      expect(trilha.map((m) => m.id)).toEqual(['a', 'b', 'c']);
    });

    it('avança trilha sem repetir mapas já presentes (colapsa em caso de retorno)', () => {
      expect(avancarTrilhaMapa([], 'a', 'b')).toEqual(['a']);
      expect(avancarTrilhaMapa(['a'], 'b', 'c')).toEqual(['a', 'b']);
      expect(avancarTrilhaMapa(['a', 'b'], 'c', 'a')).toEqual([]);
      expect(avancarTrilhaMapa(['a', 'b'], 'c', 'b')).toEqual(['a']);
    });

    it('codifica e decodifica query parameter de trilha com segurança', () => {
      const codificada = codificarTrilhaQuery(['mapa a', 'mapa/b']);
      expect(codificada).not.toBeNull();
      expect(decodificarTrilhaQuery(codificada)).toEqual(['mapa a', 'mapa/b']);
      expect(codificarTrilhaQuery([])).toBeNull();
      expect(decodificarTrilhaQuery(null)).toEqual([]);
      expect(decodificarTrilhaQuery('  ')).toEqual([]);
    });
  });
});
