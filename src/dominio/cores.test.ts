import { describe, expect, it } from 'vitest';
import {
  atributoDataTheme,
  CORES_CATEGORIA,
  corEfetivaDaTarefa,
  corEfetivaDoObjetivo,
  ehCorCategoria,
  mapearCoresEfetivasObjetivos,
  normalizarPreferenciaTema,
  resolverCorDoObjetivo,
  rotuloCorCategoria,
  sanitizarCorCategoria,
  sugerirProximaCorCategoria,
} from './cores';
import type { CorCategoria, Objetivo, Tarefa } from './tipos';

function criarObjetivo(
  id: string,
  overrides: Partial<Objetivo> = {},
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
    nomeUnidade: 'Tarefa',
    primeiraUnidade: 1,
    ultimaUnidade: 2,
    tarefasPorUnidade: 1,
    prazo: '2026-12-30',
    diasAtivos: [0, 1, 2, 3, 4, 5, 6],
    status: 'ativo',
    criadoEm: '2026-12-01T12:00:00.000Z',
    ...overrides,
  };
}

function criarTarefa(
  id: string,
  objetivoId: string | null,
): Pick<Tarefa, 'id' | 'objetivoId'> {
  return { id, objetivoId };
}

describe('cores de categoria (domínio puro)', () => {
  it('expõe a paleta fechada de 8 cores curadas com rótulos em pt-BR', () => {
    expect(CORES_CATEGORIA).toEqual([
      'indigo',
      'violeta',
      'rosa',
      'coral',
      'amarelo',
      'esmeralda',
      'ciano',
      'ardosia',
    ]);
    expect(rotuloCorCategoria('indigo')).toBe('Índigo');
    expect(rotuloCorCategoria('ardosia')).toBe('Ardósia');
    expect(rotuloCorCategoria(null)).toBe('Neutro');
  });

  it('valida e sanitiza cores desconhecidas ou malformadas para null', () => {
    for (const cor of CORES_CATEGORIA) {
      expect(ehCorCategoria(cor)).toBe(true);
      expect(sanitizarCorCategoria(cor)).toBe(cor);
    }

    expect(ehCorCategoria('#ff0000')).toBe(false);
    expect(ehCorCategoria('azul')).toBe(false);
    expect(ehCorCategoria(null)).toBe(false);
    expect(sanitizarCorCategoria('#6765ef')).toBeNull();
    expect(sanitizarCorCategoria(123)).toBeNull();
    expect(sanitizarCorCategoria(undefined)).toBeNull();
  });

  it('herda a cor do ancestral mais próximo quando o objetivo não tem cor própria e permite sobrescrever', () => {
    const meta = criarObjetivo('meta', { cor: 'indigo' });
    const filhoHerdando = criarObjetivo('filho', {
      paiId: 'meta',
      cor: null,
    });
    const netoHerdando = criarObjetivo('neto', {
      paiId: 'filho',
      cor: null,
    });
    const filhoSobrescrito = criarObjetivo('filho-coral', {
      paiId: 'meta',
      cor: 'coral',
    });
    const netoDoSobrescrito = criarObjetivo('neto-coral', {
      paiId: 'filho-coral',
      cor: null,
    });
    const neutro = criarObjetivo('neutro', { cor: null });

    const objetivos = [
      meta,
      filhoHerdando,
      netoHerdando,
      filhoSobrescrito,
      netoDoSobrescrito,
      neutro,
    ];

    expect(corEfetivaDoObjetivo('meta', objetivos)).toBe('indigo');
    expect(corEfetivaDoObjetivo('filho', objetivos)).toBe('indigo');
    expect(corEfetivaDoObjetivo('neto', objetivos)).toBe('indigo');
    expect(corEfetivaDoObjetivo('filho-coral', objetivos)).toBe('coral');
    expect(corEfetivaDoObjetivo('neto-coral', objetivos)).toBe('coral');
    expect(corEfetivaDoObjetivo('neutro', objetivos)).toBeNull();
    expect(corEfetivaDoObjetivo('inexistente', objetivos)).toBeNull();

    expect(resolverCorDoObjetivo('meta', objetivos)).toEqual({
      cor: 'indigo',
      origemObjetivoId: 'meta',
      herdada: false,
    });
    expect(resolverCorDoObjetivo('neto', objetivos)).toEqual({
      cor: 'indigo',
      origemObjetivoId: 'meta',
      herdada: true,
    });
    expect(resolverCorDoObjetivo('neto-coral', objetivos)).toEqual({
      cor: 'coral',
      origemObjetivoId: 'filho-coral',
      herdada: true,
    });
    expect(resolverCorDoObjetivo('neutro', objetivos)).toEqual({
      cor: null,
      origemObjetivoId: null,
      herdada: false,
    });
  });

  it('protege a resolução de herança contra ciclos malformados em paiId', () => {
    const a = criarObjetivo('a', { paiId: 'b', cor: null });
    const b = criarObjetivo('b', { paiId: 'a', cor: null });

    expect(corEfetivaDoObjetivo('a', [a, b])).toBeNull();
    expect(resolverCorDoObjetivo('a', [a, b])).toEqual({
      cor: null,
      origemObjetivoId: null,
      herdada: false,
    });
  });

  it('resolve a cor efetiva da tarefa a partir do objetivo (inclusive herdada) e retorna null para tarefas soltas', () => {
    const meta = criarObjetivo('meta', { cor: 'esmeralda' });
    const filho = criarObjetivo('filho', { paiId: 'meta', cor: null });
    const objetivos = [meta, filho];

    expect(
      corEfetivaDaTarefa(criarTarefa('t1', 'filho'), objetivos),
    ).toBe('esmeralda');
    expect(corEfetivaDaTarefa(criarTarefa('t2', null), objetivos)).toBeNull();
    expect(
      corEfetivaDaTarefa(criarTarefa('t3', 'desconhecido'), objetivos),
    ).toBeNull();
  });

  it('mapeia as cores efetivas de todos os objetivos em lote', () => {
    const meta = criarObjetivo('meta', { cor: 'rosa' });
    const filho = criarObjetivo('filho', { paiId: 'meta', cor: null });
    const neutro = criarObjetivo('neutro', { cor: null });

    const mapa = mapearCoresEfetivasObjetivos([meta, filho, neutro]);
    expect(mapa.get('meta')).toBe('rosa');
    expect(mapa.get('filho')).toBe('rosa');
    expect(mapa.get('neutro')).toBeNull();
  });

  it('sugere automaticamente a próxima cor menos usada da paleta ao criar nova Meta/Objetivo raiz', () => {
    expect(sugerirProximaCorCategoria([])).toBe('indigo');

    const comIndigo = [criarObjetivo('m1', { cor: 'indigo' })];
    expect(sugerirProximaCorCategoria(comIndigo)).toBe('violeta');

    // Quando a primeira cor fica livre (ex.: meta anterior foi excluída), reaproveita a menos usada
    const soVioleta = [criarObjetivo('m2', { cor: 'violeta' })];
    expect(sugerirProximaCorCategoria(soVioleta)).toBe('indigo');

    // Quando todas as 8 cores já foram usadas 1 vez, gira de volta para a primeira
    const todasUsadas = CORES_CATEGORIA.map((cor: CorCategoria, i) =>
      criarObjetivo(`m-${i}`, { cor }),
    );
    expect(sugerirProximaCorCategoria(todasUsadas)).toBe('indigo');

    // Depois de duas em indigo e uma nas demais, sugere violeta
    const comDuasIndigo = [
      ...todasUsadas,
      criarObjetivo('m-extra', { cor: 'indigo' }),
    ];
    expect(sugerirProximaCorCategoria(comDuasIndigo)).toBe('violeta');
  });

  it('normaliza preferencia de tema e mapeia corretamente para atributo data-theme', () => {
    expect(normalizarPreferenciaTema('claro')).toBe('claro');
    expect(normalizarPreferenciaTema('escuro')).toBe('escuro');
    expect(normalizarPreferenciaTema('sistema')).toBe('sistema');
    expect(normalizarPreferenciaTema('invalido')).toBe('sistema');
    expect(normalizarPreferenciaTema(undefined, 'escuro')).toBe('escuro');

    expect(atributoDataTheme('claro')).toBe('light');
    expect(atributoDataTheme('escuro')).toBe('dark');
    expect(atributoDataTheme('sistema')).toBeNull();
  });
});
