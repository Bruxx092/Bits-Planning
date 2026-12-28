import { beforeEach, describe, expect, it } from 'vitest';
import { ambiente } from '../config/ambiente';
import {
  criarMapaPadrao,
  criarMapaPlanejamento,
  ID_MAPA_PADRAO,
  obterConteudoMapaAtivo,
  TITULO_MAPA_PADRAO,
} from '../dominio/mapas';
import type { EstadoApp } from '../dominio/tipos';
import {
  carregarEstado,
  criarEstadoInicial,
  salvarEstado,
} from './armazenamento';

describe('armazenamento (localStorage)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('retorna estado inicial seguro com versao 1 e Mapa principal quando não há dados salvos', () => {
    const estado = carregarEstado();

    expect(estado).toEqual({
      versao: 1,
      mapas: [criarMapaPadrao()],
      mapaAtivoId: ID_MAPA_PADRAO,
      focosSemanais: {},
      tags: [],
      configuracoes: {
        limiteDiarioTarefas: ambiente.limiteDiarioTarefasPadrao,
        animacoes: 'normal',
        tema: 'sistema',
      },
    });
  });

  it('salva e recarrega estado com versao 1 e múltiplos mapas usando ambiente.storageKey', () => {
    const base = criarEstadoInicial();
    const mapaPrincipal = {
      ...base.mapas[0],
      objetivos: [
        {
          id: 'obj-1',
          titulo: 'Aprender TypeScript',
          paiId: null,
          bloqueadoPorIds: [],
          prioridade: 'alta' as const,
          cor: null,
          tagIds: [],
          recompensa: 'Sair para jantar',
          link: null,
          iconeDataUrl: null,
          nomeUnidade: 'Tarefa',
          primeiraUnidade: 1,
          ultimaUnidade: 2,
          tarefasPorUnidade: 1,
          prazo: '2026-11-30',
          diasAtivos: [0, 1, 2, 3, 4, 5, 6] as const,
          status: 'ativo' as const,
          criadoEm: '2026-11-24T12:00:00.000Z',
        },
      ],
      mapa: {
        posicoes: {
          'obj:obj-1': { x: 120, y: 45 },
        },
      },
      conquistas: [
        {
          id: 'conq-1',
          tipo: 'marco' as const,
          objetivoId: 'obj-1',
          marco: 50 as const,
          em: '2026-11-28',
          reflexao: null,
        },
      ],
    };
    const mapaEstudos = criarMapaPlanejamento({
      id: 'mapa-estudos',
      titulo: 'Estudos',
      descricao: 'Leituras e cursos',
      cor: 'esmeralda',
      criadoEm: '2026-11-25T10:00:00.000Z',
      atualizadoEm: '2026-11-26T10:00:00.000Z',
    });
    const estadoSalvo: EstadoApp = {
      ...base,
      mapas: [mapaPrincipal, mapaEstudos],
      mapaAtivoId: 'mapa-estudos',
    };

    const salvou = salvarEstado(estadoSalvo);
    expect(salvou).toBe(true);

    const bruto = window.localStorage.getItem(ambiente.storageKey);
    expect(bruto).not.toBeNull();
    expect(JSON.parse(bruto ?? '{}').versao).toBe(1);
    expect(carregarEstado()).toEqual(estadoSalvo);
  });

  it('cai para estado inicial seguro quando o JSON salvo está corrompido ou incompatível', () => {
    window.localStorage.setItem(ambiente.storageKey, '{json-quebrado');
    expect(carregarEstado()).toEqual(criarEstadoInicial());

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({ versao: 999, inesperado: true }),
    );
    expect(carregarEstado()).toEqual(criarEstadoInicial());
  });

  it('protege leitura e escrita contra falhas do storage sem lançar exceção', () => {
    const storageComErro = {
      getItem: () => {
        throw new Error('Modo privado bloqueado');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };

    expect(carregarEstado('chave-teste', storageComErro)).toEqual(
      criarEstadoInicial(),
    );
    expect(
      salvarEstado(criarEstadoInicial(), 'chave-teste', storageComErro),
    ).toBe(false);
  });

  it('migra importancia legada (1-2 baixa, 3 media, 4-5 alta) e tarefas antigas sem prioridade para media sanitizando valores invalidos', () => {
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-imp-1',
            titulo: 'Importancia 1',
            importancia: 1,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: '2026-12-10',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-24T12:00:00.000Z',
          },
          {
            id: 'obj-imp-2',
            titulo: 'Importancia 2',
            importancia: 2,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: '2026-12-10',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-24T12:00:00.000Z',
          },
          {
            id: 'obj-imp-3',
            titulo: 'Importancia 3',
            importancia: 3,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: '2026-12-10',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-24T12:00:00.000Z',
          },
          {
            id: 'obj-imp-4',
            titulo: 'Importancia 4',
            importancia: 4,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: '2026-12-10',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-24T12:00:00.000Z',
          },
          {
            id: 'obj-imp-5',
            titulo: 'Importancia 5',
            importancia: 5,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: '2026-12-10',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-24T12:00:00.000Z',
          },
          {
            id: 'obj-legado',
            titulo: 'Objetivo legado sem campo',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: '2026-12-10',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-24T12:00:00.000Z',
          },
          {
            id: 'obj-invalido',
            titulo: 'Prioridade e importancia invalidas',
            prioridade: 'critica',
            importancia: 99,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: '2026-12-10',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-24T12:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-legada',
            objetivoId: 'obj-imp-1',
            unidade: 1,
            parte: 1,
            titulo: 'Sem prioridade',
            dataPlanejada: '2026-12-10',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-invalida',
            objetivoId: 'obj-imp-1',
            unidade: 2,
            parte: 1,
            titulo: 'Prioridade invalida',
            dataPlanejada: '2026-12-10',
            prioridade: 'urgente',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-alta',
            objetivoId: 'obj-imp-1',
            unidade: 3,
            parte: 1,
            titulo: 'Prioridade alta',
            dataPlanejada: '2026-12-10',
            prioridade: 'alta',
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    const estado = carregarEstado();
    const conteudo = obterConteudoMapaAtivo(estado);
    expect(conteudo.objetivos.map((o) => o.prioridade)).toEqual([
      'baixa',
      'baixa',
      'media',
      'alta',
      'alta',
      'media',
      'media',
    ]);
    expect('importancia' in (conteudo.objetivos[0] as object)).toBe(false);
    expect(conteudo.objetivos[5]?.paiId).toBeNull();
    expect(conteudo.tarefas.map((t) => t.prioridade)).toEqual([
      'media',
      'media',
      'alta',
    ]);
  });

  it('preserva paiId valido e normaliza paiId invalido, auto-referencia ou ciclo para null ao carregar', () => {
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'meta',
            titulo: 'Carreira',
            paiId: 'inexistente',
            importancia: 5,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-30',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'filho',
            titulo: 'Objetivo A',
            paiId: 'meta',
            importancia: 3,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:01:00.000Z',
          },
          {
            id: 'auto',
            titulo: 'Auto referencia',
            paiId: 'auto',
            importancia: 3,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:02:00.000Z',
          },
        ],
        tarefas: [],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    const estado = carregarEstado();
    const conteudo = obterConteudoMapaAtivo(estado);
    expect(conteudo.objetivos.find((o) => o.id === 'meta')?.paiId).toBeNull();
    expect(conteudo.objetivos.find((o) => o.id === 'filho')?.paiId).toBe('meta');
    expect(conteudo.objetivos.find((o) => o.id === 'auto')?.paiId).toBeNull();
  });

  it('migra dados legados sem recompensa, conquistas ou animacoes e sanitiza registros inválidos', () => {
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Sem recompensa',
            paiId: null,
            importancia: 3,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-2',
            titulo: 'Com recompensa',
            paiId: null,
            importancia: 3,
            recompensa: '  Café especial  ',
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [],
        mapa: { posicoes: {} },
        conquistas: [
          {
            id: 'c-valida',
            tipo: 'objetivo',
            objetivoId: 'obj-1',
            marco: 100,
            em: '2026-12-02',
            reflexao: 'Bom ritmo',
          },
          { id: 'c-invalida', tipo: 'errado', objetivoId: 'obj-1', marco: 99 },
        ],
        configuracoes: { limiteDiarioTarefas: 5, animacoes: 'invalido' },
      }),
    );

    const estado = carregarEstado();
    const conteudo = obterConteudoMapaAtivo(estado);
    expect(conteudo.objetivos[0]?.recompensa).toBeNull();
    expect(conteudo.objetivos[1]?.recompensa).toBe('Café especial');
    expect(conteudo.conquistas).toEqual([
      {
        id: 'c-valida',
        tipo: 'objetivo',
        objetivoId: 'obj-1',
        marco: 100,
        em: '2026-12-02',
        reflexao: 'Bom ritmo',
      },
    ]);
    expect(estado.configuracoes.animacoes).toBe('normal');
  });

  it('usa animacoes reduzida como padrão quando prefers-reduced-motion está ativo no sistema', () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = (query: string) =>
      ({
        matches: query.includes('prefers-reduced-motion: reduce'),
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList;

    try {
      const estado = carregarEstado();
      expect(estado.configuracoes.animacoes).toBe('reduzida');
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it('salva, recarrega e sanitiza mapa.direcoes ignorando valores inválidos', () => {
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [],
        tarefas: [],
        mapa: {
          posicoes: { 'obj:a': { x: 10, y: 20 } },
          direcoes: {
            a: 'abaixo',
            b: 'grade',
            c: 'diagonal-invalida',
            d: 123,
          },
        },
      }),
    );

    const carregado = carregarEstado();
    expect(obterConteudoMapaAtivo(carregado).mapa).toEqual({
      posicoes: { 'obj:a': { x: 10, y: 20 } },
      direcoes: {
        a: 'abaixo',
        b: 'grade',
      },
    });
  });

  it('salva, recarrega e sanitiza mapa.recolhidos removendo duplicatas e IDs inexistentes', () => {
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Objetivo 1',
            paiId: null,
            importancia: 3,
            recompensa: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [],
        mapa: {
          posicoes: { 'obj:obj-1': { x: 0, y: 0 } },
          recolhidos: ['obj-1', 'obj-1', 'fantasma', '', 123, null],
        },
      }),
    );

    const carregado = carregarEstado();
    expect(obterConteudoMapaAtivo(carregado).mapa).toEqual({
      posicoes: { 'obj:obj-1': { x: 0, y: 0 } },
      recolhidos: ['obj-1'],
    });
  });

  it('migra objetivos e tarefas sem link/iconeDataUrl para null e sanitiza URLs inseguras e SVG (#37)', () => {
    const pngValido =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-antigo',
            titulo: 'Legado sem link nem ícone',
            paiId: null,
            prioridade: 'media',
            recompensa: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-valido',
            titulo: 'Com link e ícone válidos',
            paiId: null,
            prioridade: 'alta',
            recompensa: null,
            link: '  https://react.dev/learn  ',
            iconeDataUrl: pngValido,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:01:00.000Z',
          },
          {
            id: 'obj-inseguro',
            titulo: 'Com payloads bloqueados',
            paiId: null,
            prioridade: 'media',
            recompensa: null,
            link: 'javascript:alert(1)',
            iconeDataUrl: 'data:image/svg+xml;base64,PHN2Zy8+',
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:02:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-antiga',
            objetivoId: 'obj-antigo',
            unidade: 1,
            parte: 1,
            titulo: 'Legada',
            dataPlanejada: '2026-12-10',
            prioridade: 'media',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-valida',
            objetivoId: 'obj-valido',
            unidade: 1,
            parte: 1,
            titulo: 'Com link',
            dataPlanejada: '2026-12-10',
            prioridade: 'media',
            link: 'https://github.com/org/repo',
            iconeDataUrl: pngValido,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-insegura',
            objetivoId: 'obj-valido',
            unidade: 2,
            parte: 1,
            titulo: 'Com link data:',
            dataPlanejada: '2026-12-11',
            prioridade: 'media',
            link: 'data:text/html,<script>alert(1)</script>',
            iconeDataUrl: 'data:image/svg+xml;base64,PHN2Zy8+',
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
      }),
    );

    const carregado = carregarEstado();
    const conteudo = obterConteudoMapaAtivo(carregado);
    expect(carregado.versao).toBe(1);
    expect(conteudo.objetivos.find((o) => o.id === 'obj-antigo')).toMatchObject(
      {
        link: null,
        iconeDataUrl: null,
      },
    );
    expect(conteudo.objetivos.find((o) => o.id === 'obj-valido')).toMatchObject(
      {
        link: 'https://react.dev/learn',
        iconeDataUrl: pngValido,
      },
    );
    expect(
      conteudo.objetivos.find((o) => o.id === 'obj-inseguro'),
    ).toMatchObject({
      link: null,
      iconeDataUrl: null,
    });
    expect(conteudo.tarefas.find((t) => t.id === 'tar-antiga')).toMatchObject({
      link: null,
      iconeDataUrl: null,
    });
    expect(conteudo.tarefas.find((t) => t.id === 'tar-valida')).toMatchObject({
      link: 'https://github.com/org/repo',
      iconeDataUrl: pngValido,
    });
    expect(
      conteudo.tarefas.find((t) => t.id === 'tar-insegura'),
    ).toMatchObject({
      link: null,
      iconeDataUrl: null,
    });
  });

  it('migra dados antigos sem focosSemanais e sanitiza chaves inválidas e objetivos órfãos (#56)', () => {
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Projeto',
            paiId: null,
            prioridade: 'alta',
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [],
        mapa: { posicoes: {} },
      }),
    );

    expect(carregarEstado().focosSemanais).toEqual({});

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Projeto',
            paiId: null,
            prioridade: 'alta',
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [],
        mapa: { posicoes: {} },
        focosSemanais: {
          '2026-12-09': {
            objetivoId: 'obj-1',
            texto: '  Entregar quadro semanal  ',
          },
          '2026-12-14': {
            objetivoId: 'obj-inexistente',
            texto: 'Só texto',
          },
          '2026-12-21': {
            objetivoId: 'obj-inexistente',
            texto: '   ',
          },
          'data-invalida': {
            objetivoId: 'obj-1',
            texto: 'Ignorar',
          },
        },
      }),
    );

    expect(carregarEstado().focosSemanais).toEqual({
      '2026-12-07': {
        objetivoId: 'obj-1',
        texto: 'Entregar quadro semanal',
      },
      '2026-12-14': {
        objetivoId: null,
        texto: 'Só texto',
      },
    });
  });

  it('migra dados antigos sem bloqueadoPorIds/bloqueadaPorIds para [] e sanitiza órfãos e ciclos persistidos (#57)', () => {
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-a',
            titulo: 'Base',
            paiId: null,
            prioridade: 'media',
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-b',
            titulo: 'Entrega',
            paiId: null,
            prioridade: 'alta',
            bloqueadoPorIds: ['obj-a', 'obj-a', 'obj-inexistente', 'obj-b', 123],
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-22',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-ciclo',
            titulo: 'Ciclo',
            paiId: null,
            prioridade: 'media',
            bloqueadoPorIds: ['obj-b'],
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-25',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 't-1',
            objetivoId: 'obj-a',
            unidade: 1,
            parte: 1,
            titulo: 'Passo 1',
            dataPlanejada: '2026-12-08',
            prioridade: 'media',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-2',
            objetivoId: 'obj-a',
            bloqueadaPorIds: ['t-1', 't-1', 't-orfa', 't-2'],
            unidade: 2,
            parte: 1,
            titulo: 'Passo 2',
            dataPlanejada: '2026-12-09',
            prioridade: 'media',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-3',
            objetivoId: 'obj-a',
            bloqueadaPorIds: ['t-2'],
            unidade: 3,
            parte: 1,
            titulo: 'Passo 3',
            dataPlanejada: '2026-12-10',
            prioridade: 'media',
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
      }),
    );

    const carregado = obterConteudoMapaAtivo(carregarEstado());
    expect(carregado.objetivos.find((o) => o.id === 'obj-a')?.bloqueadoPorIds).toEqual(
      [],
    );
    expect(carregado.objetivos.find((o) => o.id === 'obj-b')?.bloqueadoPorIds).toEqual(
      ['obj-a'],
    );
    expect(
      carregado.objetivos.find((o) => o.id === 'obj-ciclo')?.bloqueadoPorIds,
    ).toEqual(['obj-b']);
    expect(carregado.tarefas.find((t) => t.id === 't-1')?.bloqueadaPorIds).toEqual(
      [],
    );
    expect(carregado.tarefas.find((t) => t.id === 't-2')?.bloqueadaPorIds).toEqual(
      ['t-1'],
    );
    expect(carregado.tarefas.find((t) => t.id === 't-3')?.bloqueadaPorIds).toEqual(
      ['t-2'],
    );

    // Ciclo persistido em JSON corrompido: A <- B e B <- A é quebrado na migração
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-x',
            titulo: 'X',
            paiId: null,
            bloqueadoPorIds: ['obj-y'],
            prioridade: 'media',
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-y',
            titulo: 'Y',
            paiId: null,
            bloqueadoPorIds: ['obj-x'],
            prioridade: 'media',
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tx',
            objetivoId: 'obj-x',
            bloqueadaPorIds: ['ty'],
            unidade: 1,
            parte: 1,
            titulo: 'TX',
            dataPlanejada: null,
            prioridade: 'media',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'ty',
            objetivoId: 'obj-x',
            bloqueadaPorIds: ['tx'],
            unidade: 2,
            parte: 1,
            titulo: 'TY',
            dataPlanejada: null,
            prioridade: 'media',
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
      }),
    );

    const semCiclos = obterConteudoMapaAtivo(carregarEstado());
    expect(
      semCiclos.objetivos.find((o) => o.id === 'obj-x')?.bloqueadoPorIds,
    ).toEqual(['obj-y']);
    expect(
      semCiclos.objetivos.find((o) => o.id === 'obj-y')?.bloqueadoPorIds,
    ).toEqual([]);
    expect(semCiclos.tarefas.find((t) => t.id === 'tx')?.bloqueadaPorIds).toEqual(
      ['ty'],
    );
    expect(semCiclos.tarefas.find((t) => t.id === 'ty')?.bloqueadaPorIds).toEqual(
      [],
    );
  });

  it('migra objetivos antigos sem campo cor para null, preserva cores válidas e sanitiza valores inválidos (#72)', () => {
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-antigo',
            titulo: 'Sem campo cor',
            paiId: null,
            prioridade: 'media',
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-colorido',
            titulo: 'Com cor válida',
            paiId: null,
            prioridade: 'alta',
            cor: 'esmeralda',
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-invalido',
            titulo: 'Com hex arbitrário',
            paiId: null,
            prioridade: 'media',
            cor: '#ff0000',
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [],
        mapa: { posicoes: {} },
      }),
    );

    const carregado = obterConteudoMapaAtivo(carregarEstado());
    expect(
      carregado.objetivos.find((o) => o.id === 'obj-antigo')?.cor,
    ).toBeNull();
    expect(
      carregado.objetivos.find((o) => o.id === 'obj-colorido')?.cor,
    ).toBe('esmeralda');
    expect(
      carregado.objetivos.find((o) => o.id === 'obj-invalido')?.cor,
    ).toBeNull();
  });

  it('migra configuracoes sem tema para sistema, preserva claro/escuro e sanitiza valores inválidos (#72)', () => {
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [],
        tarefas: [],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 5, animacoes: 'normal' },
      }),
    );
    expect(carregarEstado().configuracoes.tema).toBe('sistema');

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [],
        tarefas: [],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 5, animacoes: 'normal', tema: 'claro' },
      }),
    );
    expect(carregarEstado().configuracoes.tema).toBe('claro');

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [],
        tarefas: [],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 5, animacoes: 'normal', tema: 'neon' },
      }),
    );
    expect(carregarEstado().configuracoes.tema).toBe('sistema');
  });

  it('migra estados antigos sem tags/tagIds, preserva catálogo válido e remove referências órfãs ou duplicadas (#71)', () => {
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-legado',
            titulo: 'Legado sem tagIds',
            paiId: null,
            prioridade: 'media',
            cor: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-legada',
            objetivoId: 'obj-legado',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa sem tagIds',
            dataPlanejada: '2026-12-20',
            prioridade: 'media',
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
      }),
    );

    const migradoLegado = carregarEstado();
    const conteudoLegado = obterConteudoMapaAtivo(migradoLegado);
    expect(migradoLegado.tags).toEqual([]);
    expect(conteudoLegado.objetivos[0]?.tagIds).toEqual([]);
    expect(conteudoLegado.tarefas[0]?.tagIds).toEqual([]);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        tags: [
          { id: 'tag-1', nome: '  Produto  ', cor: 'indigo' },
          { id: 'tag-dup', nome: 'produto', cor: 'rosa' },
          { id: 'tag-2', nome: 'Estudo', cor: 'invalida' },
          { id: 'tag-vazia', nome: '   ', cor: 'ciano' },
        ],
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Objetivo com tags',
            paiId: null,
            prioridade: 'media',
            cor: null,
            tagIds: ['tag-1', 'tag-1', 'tag-fantasma', 'tag-2'],
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa com tags',
            dataPlanejada: '2026-12-20',
            prioridade: 'media',
            tagIds: ['tag-2', 'tag-dup', 'tag-2'],
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
      }),
    );

    const carregado = carregarEstado();
    const conteudoCarregado = obterConteudoMapaAtivo(carregado);
    expect(carregado.tags).toEqual([
      { id: 'tag-1', nome: 'Produto', cor: 'indigo' },
      { id: 'tag-2', nome: 'Estudo', cor: null },
    ]);
    expect(conteudoCarregado.objetivos[0]?.tagIds).toEqual(['tag-1', 'tag-2']);
    expect(conteudoCarregado.tarefas[0]?.tagIds).toEqual(['tag-2']);
  });

  it('migra estado legado de mapa único para Mapa principal preservando 100% dos dados sem perda (#90)', () => {
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        tags: [{ id: 't-prod', nome: 'Produto', cor: 'indigo' }],
        objetivos: [
          {
            id: 'meta-1',
            titulo: 'Lançar v2',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'alta',
            cor: 'indigo',
            tagIds: ['t-prod'],
            recompensa: 'Viagem',
            link: 'https://example.com',
            iconeDataUrl: null,
            nomeUnidade: 'Etapa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: '2026-12-30',
            diasAtivos: [1, 2, 3, 4, 5],
            status: 'ativo',
            criadoEm: '2026-11-10T09:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'meta-1',
            bloqueadaPorIds: [],
            unidade: 1,
            parte: 1,
            titulo: 'Etapa 1',
            dataPlanejada: '2026-12-09',
            prioridade: 'alta',
            tagIds: ['t-prod'],
            link: null,
            iconeDataUrl: null,
            status: 'feita',
            concluidaEm: '2026-12-08T12:00:00.000Z',
          },
        ],
        mapa: {
          posicoes: { 'obj:meta-1': { x: 40, y: 80 } },
          direcoes: { 'meta-1': 'abaixo' },
          recolhidos: ['meta-1'],
        },
        conquistas: [
          {
            id: 'c-1',
            tipo: 'marco',
            objetivoId: 'meta-1',
            marco: 50,
            em: '2026-12-08',
            reflexao: 'Bom avanço',
          },
        ],
        focosSemanais: {
          '2026-12-07': { objetivoId: 'meta-1', texto: 'Fechar primeira etapa' },
        },
        configuracoes: {
          limiteDiarioTarefas: 4,
          animacoes: 'reduzida',
          tema: 'escuro',
        },
      }),
    );

    const migrado = carregarEstado();
    expect(migrado.versao).toBe(1);
    expect(migrado.mapaAtivoId).toBe(ID_MAPA_PADRAO);
    expect(migrado.mapas).toHaveLength(1);
    expect(migrado.tags).toEqual([
      { id: 't-prod', nome: 'Produto', cor: 'indigo' },
    ]);
    expect(migrado.configuracoes).toEqual({
      limiteDiarioTarefas: 4,
      animacoes: 'reduzida',
      tema: 'escuro',
    });

    const [mapaPrincipal] = migrado.mapas;
    expect(mapaPrincipal.id).toBe(ID_MAPA_PADRAO);
    expect(mapaPrincipal.titulo).toBe(TITULO_MAPA_PADRAO);
    expect(mapaPrincipal.criadoEm).toBe('2026-11-10T09:00:00.000Z');
    expect(mapaPrincipal.objetivos).toHaveLength(1);
    expect(mapaPrincipal.tarefas).toHaveLength(1);
    expect(mapaPrincipal.mapa).toEqual({
      posicoes: { 'obj:meta-1': { x: 40, y: 80 } },
      direcoes: { 'meta-1': 'abaixo' },
      recolhidos: ['meta-1'],
    });
    expect(mapaPrincipal.conquistas).toHaveLength(1);
    expect(migrado.focosSemanais).toEqual({
      '2026-12-07': { objetivoId: 'meta-1', texto: 'Fechar primeira etapa' },
    });
  });

  it('migra focosSemanais legados salvos dentro de cada mapa para focosSemanais global (#92)', () => {
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        mapaAtivoId: 'mapa-b',
        mapas: [
          {
            id: 'mapa-a',
            titulo: 'Trabalho',
            criadoEm: '2026-12-01T09:00:00.000Z',
            atualizadoEm: '2026-12-01T09:00:00.000Z',
            objetivos: [
              {
                id: 'obj-a',
                titulo: 'Entrega A',
                paiId: null,
                bloqueadoPorIds: [],
                prioridade: 'alta',
                cor: null,
                tagIds: [],
                recompensa: null,
                link: null,
                iconeDataUrl: null,
                nomeUnidade: null,
                primeiraUnidade: null,
                ultimaUnidade: null,
                tarefasPorUnidade: 1,
                prazo: '2026-12-20',
                diasAtivos: [0, 1, 2, 3, 4, 5, 6],
                status: 'ativo',
                criadoEm: '2026-12-01T09:00:00.000Z',
              },
            ],
            tarefas: [],
            mapa: { posicoes: {} },
            conquistas: [],
            focosSemanais: {
              '2026-12-07': { objetivoId: 'obj-a', texto: 'Foco de A' },
              '2026-12-14': { objetivoId: 'obj-a', texto: 'Só em A' },
            },
          },
          {
            id: 'mapa-b',
            titulo: 'Faculdade',
            criadoEm: '2026-12-01T10:00:00.000Z',
            atualizadoEm: '2026-12-01T10:00:00.000Z',
            objetivos: [
              {
                id: 'obj-b',
                titulo: 'Prova B',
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
                prazo: '2026-12-20',
                diasAtivos: [0, 1, 2, 3, 4, 5, 6],
                status: 'ativo',
                criadoEm: '2026-12-01T10:00:00.000Z',
              },
            ],
            tarefas: [],
            mapa: { posicoes: {} },
            conquistas: [],
            focosSemanais: {
              '2026-12-07': { objetivoId: 'obj-b', texto: 'Foco do mapa ativo B' },
            },
          },
        ],
        tags: [],
        configuracoes: {
          limiteDiarioTarefas: 6,
          animacoes: 'normal',
          tema: 'sistema',
        },
      }),
    );

    const migrado = carregarEstado();
    // Na semana em conflito (07/12), o foco do mapa ativo (mapa-b) tem precedência; semana 14/12 de mapa-a é preservada!
    expect(migrado.focosSemanais).toEqual({
      '2026-12-07': { objetivoId: 'obj-b', texto: 'Foco do mapa ativo B' },
      '2026-12-14': { objetivoId: 'obj-a', texto: 'Só em A' },
    });
  });

  it('sanitiza lista de múltiplos mapas, mapaAtivoId órfão e preserva coleção explicitamente vazia (#90)', () => {
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        mapaAtivoId: 'inexistente',
        tags: [{ id: 'tag-1', nome: 'Foco', cor: 'ciano' }],
        mapas: [
          {
            id: 'm-1',
            titulo: '   ',
            descricao: '  Descrição limpa  ',
            cor: 'coral',
            icone: 'trabalho',
            objetivos: [],
            tarefas: [],
            mapa: { posicoes: {} },
          },
          {
            id: 'm-1',
            titulo: 'Duplicado ignorado',
            objetivos: [],
            tarefas: [],
          },
          {
            id: 'm-2',
            titulo: '  Estudos  ',
            cor: '#123456',
            icone: 'emoji-invalido',
            objetivos: [],
            tarefas: [],
          },
          { id: '', titulo: 'Sem id' },
        ],
        configuracoes: { limiteDiarioTarefas: 6, animacoes: 'normal', tema: 'claro' },
      }),
    );

    const carregado = carregarEstado();
    expect(carregado.mapas.map((m) => m.id)).toEqual(['m-1', 'm-2']);
    expect(carregado.mapas[0]?.titulo).toBe('Mapa sem título');
    expect(carregado.mapas[0]?.descricao).toBe('Descrição limpa');
    expect(carregado.mapas[0]?.cor).toBe('coral');
    expect(carregado.mapas[0]?.icone).toBe('trabalho');
    expect(carregado.mapas[1]?.titulo).toBe('Estudos');
    expect(carregado.mapas[1]?.cor).toBeNull();
    expect(carregado.mapas[1]?.icone).toBeNull();
    expect(carregado.mapaAtivoId).toBe('m-1');

    // Lista explicitamente vazia (usuário excluiu todos os mapas) é preservada
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        mapas: [],
        mapaAtivoId: null,
        tags: [],
        configuracoes: { limiteDiarioTarefas: 5, animacoes: 'normal', tema: 'sistema' },
      }),
    );

    const vazio = carregarEstado();
    expect(vazio.mapas).toEqual([]);
    expect(vazio.mapaAtivoId).toBeNull();
    expect(vazio.configuracoes.limiteDiarioTarefas).toBe(5);
  });

  it('persiste links entre mapas e sanitiza auto-links, ciclos, alvos inexistentes e objetivos órfãos (#91)', () => {
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        mapaAtivoId: 'm-1',
        tags: [],
        mapas: [
          {
            id: 'm-1',
            titulo: 'Plano 2026',
            objetivos: [
              {
                id: 'obj-1',
                titulo: 'Backend',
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
                diasAtivos: [1, 2, 3, 4, 5],
                status: 'ativo',
                criadoEm: '2026-12-01T10:00:00.000Z',
              },
            ],
            tarefas: [],
            linksMapas: [
              {
                id: 'l-valido',
                mapaDestinoId: 'm-2',
                objetivoId: 'obj-1',
                rotulo: '  Submapa Backend  ',
              },
              {
                id: 'l-auto',
                mapaDestinoId: 'm-1',
                objetivoId: null,
                rotulo: null,
              },
              {
                id: 'l-orfao',
                mapaDestinoId: 'nao-existe',
                objetivoId: null,
                rotulo: null,
              },
              {
                id: 'l-dup',
                mapaDestinoId: 'm-2',
                objetivoId: null,
                rotulo: null,
              },
            ],
            mapa: {
              posicoes: { 'lnk:l-valido': { x: 240, y: 120 } },
            },
          },
          {
            id: 'm-2',
            titulo: 'Backend',
            objetivos: [],
            tarefas: [],
            linksMapas: [
              {
                id: 'l-ciclo',
                mapaDestinoId: 'm-1',
                objetivoId: null,
                rotulo: null,
              },
              {
                id: 'l-c',
                mapaDestinoId: 'm-3',
                objetivoId: 'obj-inexistente',
                rotulo: null,
              },
            ],
            mapa: { posicoes: {} },
          },
          {
            id: 'm-3',
            titulo: 'API',
            objetivos: [],
            tarefas: [],
            mapa: { posicoes: {} },
          },
        ],
        configuracoes: {
          limiteDiarioTarefas: 5,
          animacoes: 'normal',
          tema: 'sistema',
        },
      }),
    );

    const carregado = carregarEstado();
    expect(carregado.mapas[0]?.linksMapas).toEqual([
      {
        id: 'l-valido',
        mapaDestinoId: 'm-2',
        objetivoId: 'obj-1',
        rotulo: 'Submapa Backend',
      },
    ]);
    expect(carregado.mapas[1]?.linksMapas).toEqual([
      {
        id: 'l-c',
        mapaDestinoId: 'm-3',
        objetivoId: null,
        rotulo: null,
      },
    ]);
    expect(carregado.mapas[2]?.linksMapas).toEqual([]);
  });
});
