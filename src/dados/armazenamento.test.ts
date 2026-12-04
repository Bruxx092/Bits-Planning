import { beforeEach, describe, expect, it } from 'vitest';
import { ambiente } from '../config/ambiente';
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

  it('retorna estado inicial seguro com versao 1 quando não há dados salvos', () => {
    const estado = carregarEstado();

    expect(estado).toEqual({
      versao: 1,
      objetivos: [],
      tarefas: [],
      mapa: { posicoes: {} },
      conquistas: [],
      configuracoes: {
        limiteDiarioTarefas: ambiente.limiteDiarioTarefasPadrao,
        animacoes: 'normal',
      },
    });
  });

  it('salva e recarrega estado com versao 1 usando ambiente.storageKey', () => {
    const estadoSalvo: EstadoApp = {
      ...criarEstadoInicial(),
      objetivos: [
        {
          id: 'obj-1',
          titulo: 'Aprender TypeScript',
          paiId: null,
          importancia: 4,
          recompensa: 'Sair para jantar',
          nomeUnidade: 'Tarefa',
          primeiraUnidade: 1,
          ultimaUnidade: 2,
          tarefasPorUnidade: 1,
          prazo: '2026-11-30',
          diasAtivos: [0, 1, 2, 3, 4, 5, 6],
          status: 'ativo',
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
          tipo: 'marco',
          objetivoId: 'obj-1',
          marco: 50,
          em: '2026-11-28',
          reflexao: null,
        },
      ],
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

  it('aplica importancia padrao 3 ao carregar objetivos salvos sem o campo ou com valor invalido', () => {
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-legado',
            titulo: 'Objetivo legado',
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
            titulo: 'Importancia fora do intervalo',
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
        tarefas: [],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    const estado = carregarEstado();
    expect(estado.objetivos[0]?.importancia).toBe(3);
    expect(estado.objetivos[1]?.importancia).toBe(3);
    expect(estado.objetivos[0]?.paiId).toBeNull();
    expect(estado.objetivos[1]?.paiId).toBeNull();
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
    expect(estado.objetivos.find((o) => o.id === 'meta')?.paiId).toBeNull();
    expect(estado.objetivos.find((o) => o.id === 'filho')?.paiId).toBe('meta');
    expect(estado.objetivos.find((o) => o.id === 'auto')?.paiId).toBeNull();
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
    expect(estado.objetivos[0]?.recompensa).toBeNull();
    expect(estado.objetivos[1]?.recompensa).toBe('Café especial');
    expect(estado.conquistas).toEqual([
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
    expect(carregado.mapa).toEqual({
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
    expect(carregado.mapa).toEqual({
      posicoes: { 'obj:obj-1': { x: 0, y: 0 } },
      recolhidos: ['obj-1'],
    });
  });
});
