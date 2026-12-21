import { describe, expect, it } from 'vitest';
import {
  calcularCorrespondenciaMapaPorTags,
  chaveComparacaoTag,
  contarUsoTags,
  encontrarTagPorNome,
  filtrarTarefasPorTags,
  itemCorrespondeFiltroTags,
  mapearTagsEfetivasObjetivos,
  normalizarNomeTag,
  ordenarTagsParaExibicao,
  resolverTagsEfetivasObjetivo,
  resolverTagsEfetivasTarefa,
  resolverTagsHerdadasObjetivo,
  resolverTagsHerdadasTarefa,
  sanitizarCatalogoTags,
  sanitizarTagIds,
  sugerirProximaCorTag,
  TAMANHO_MAXIMO_NOME_TAG,
  validarNomeTag,
} from './tags';
import type { Objetivo, Tag, Tarefa } from './tipos';

function criarObjetivo(parcial: Partial<Objetivo> & { id: string }): Objetivo {
  return {
    titulo: `Objetivo ${parcial.id}`,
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
    status: 'ativo',
    criadoEm: '2026-12-20T12:00:00.000Z',
    ...parcial,
  };
}

function criarTarefa(parcial: Partial<Tarefa> & { id: string }): Tarefa {
  return {
    objetivoId: null,
    bloqueadaPorIds: [],
    unidade: null,
    parte: null,
    titulo: `Tarefa ${parcial.id}`,
    dataPlanejada: '2026-12-21',
    prioridade: 'media',
    tagIds: [],
    link: null,
    iconeDataUrl: null,
    status: 'pendente',
    concluidaEm: null,
    ...parcial,
  };
}

describe('dominio/tags (#71)', () => {
  it('normaliza, valida e compara nomes ignorando espaços extras, caixa e acentos', () => {
    expect(normalizarNomeTag('  Estudo   Profundo  ')).toBe('Estudo Profundo');
    expect(chaveComparacaoTag('Saúde  Mental')).toBe('saude mental');
    expect(chaveComparacaoTag('saude mental')).toBe('saude mental');

    expect(validarNomeTag('   ')).toEqual({ ok: false, motivo: 'VAZIO' });
    expect(validarNomeTag('a'.repeat(TAMANHO_MAXIMO_NOME_TAG + 1))).toEqual({
      ok: false,
      motivo: 'MUITO_LONGO',
    });
    expect(validarNomeTag('  Produto  ')).toEqual({
      ok: true,
      nome: 'Produto',
    });

    const catalogo: readonly Tag[] = [
      { id: 't1', nome: 'Saúde', cor: 'esmeralda' },
      { id: 't2', nome: 'Trabalho', cor: 'indigo' },
    ];
    expect(encontrarTagPorNome(catalogo, '  saude ')?.id).toBe('t1');
    expect(encontrarTagPorNome(catalogo, 'TRABALHO')?.id).toBe('t2');
    expect(encontrarTagPorNome(catalogo, 'Lazer')).toBeUndefined();
  });

  it('sanitiza catálogo de tags e listas de tagIds removendo duplicatas e inválidos', () => {
    const catalogo = sanitizarCatalogoTags([
      { id: 't1', nome: '  Produto ', cor: 'indigo' },
      { id: 't1', nome: 'Duplicado por id', cor: 'rosa' },
      { id: 't2', nome: 'produto', cor: 'coral' },
      { id: 't3', nome: '   ', cor: 'ciano' },
      { id: 't4', nome: 'Estudo', cor: 'cor-invalida' },
      { id: 't5', nome: 'Neutro', cor: null },
      null,
      'invalido',
    ]);

    expect(catalogo).toEqual([
      { id: 't1', nome: 'Produto', cor: 'indigo' },
      { id: 't4', nome: 'Estudo', cor: null },
      { id: 't5', nome: 'Neutro', cor: null },
    ]);

    const idsValidos = new Set(catalogo.map((t) => t.id));
    expect(
      sanitizarTagIds(['t1', 't4', 't1', 'inexistente', '', 123], idsValidos),
    ).toEqual(['t1', 't4']);
    expect(sanitizarTagIds('nao-e-array', idsValidos)).toEqual([]);
  });

  it('resolve tags efetivas e herdadas na hierarquia Meta -> Objetivo -> Tarefa sem duplicar e seguro contra ciclos', () => {
    const meta = criarObjetivo({ id: 'meta', paiId: null, tagIds: ['t-meta'] });
    const filho = criarObjetivo({
      id: 'filho',
      paiId: 'meta',
      tagIds: ['t-filho', 't-meta'],
    });
    const tarefa = criarTarefa({
      id: 'tar-1',
      objetivoId: 'filho',
      tagIds: ['t-tar', 't-filho'],
    });
    const tarefaSolta = criarTarefa({
      id: 'tar-solta',
      objetivoId: null,
      tagIds: ['t-solta'],
    });

    const objetivos = [meta, filho];

    expect(resolverTagsHerdadasObjetivo('meta', objetivos)).toEqual([]);
    expect(resolverTagsHerdadasObjetivo('filho', objetivos)).toEqual(['t-meta']);
    expect(resolverTagsEfetivasObjetivo('filho', objetivos)).toEqual([
      't-filho',
      't-meta',
    ]);
    expect(resolverTagsHerdadasTarefa(tarefa, objetivos)).toEqual([
      't-filho',
      't-meta',
    ]);
    expect(resolverTagsEfetivasTarefa(tarefa, objetivos)).toEqual([
      't-tar',
      't-filho',
      't-meta',
    ]);
    expect(resolverTagsEfetivasTarefa(tarefaSolta, objetivos)).toEqual([
      't-solta',
    ]);

    const mapaEfetivas = mapearTagsEfetivasObjetivos(objetivos);
    expect(mapaEfetivas.get('meta')).toEqual(['t-meta']);
    expect(mapaEfetivas.get('filho')).toEqual(['t-filho', 't-meta']);

    // Segurança contra ciclo artificial
    const cicloA = criarObjetivo({ id: 'a', paiId: 'b', tagIds: ['t1'] });
    const cicloB = criarObjetivo({ id: 'b', paiId: 'a', tagIds: ['t2'] });
    expect(resolverTagsEfetivasObjetivo('a', [cicloA, cicloB])).toEqual([
      't1',
      't2',
    ]);
  });

  it('filtra tarefas com lógica OU considerando tags próprias e herdadas do objetivo pai', () => {
    const meta = criarObjetivo({ id: 'meta', tagIds: ['t-produto'] });
    const objEstudo = criarObjetivo({ id: 'estudo', tagIds: ['t-estudo'] });
    const objSemTag = criarObjetivo({ id: 'sem-tag', tagIds: [] });

    const tarDoProduto = criarTarefa({
      id: 't1',
      objetivoId: 'meta',
      tagIds: [],
    });
    const tarDeEstudo = criarTarefa({
      id: 't2',
      objetivoId: 'estudo',
      tagIds: ['t-leitura'],
    });
    const tarAvulsaComTag = criarTarefa({
      id: 't3',
      objetivoId: 'sem-tag',
      tagIds: ['t-rapida'],
    });
    const tarSemNada = criarTarefa({
      id: 't4',
      objetivoId: 'sem-tag',
      tagIds: [],
    });

    const objetivos = [meta, objEstudo, objSemTag];
    const tarefas = [tarDoProduto, tarDeEstudo, tarAvulsaComTag, tarSemNada];

    expect(itemCorrespondeFiltroTags([], [])).toBe(true);
    expect(filtrarTarefasPorTags(tarefas, objetivos, []).map((t) => t.id)).toEqual(
      ['t1', 't2', 't3', 't4'],
    );
    // Herdada do objetivo
    expect(
      filtrarTarefasPorTags(tarefas, objetivos, ['t-produto']).map((t) => t.id),
    ).toEqual(['t1']);
    // Lógica OU: produto OU rapida
    expect(
      filtrarTarefasPorTags(tarefas, objetivos, ['t-produto', 't-rapida']).map(
        (t) => t.id,
      ),
    ).toEqual(['t1', 't3']);
    // Tag própria na tarefa
    expect(
      filtrarTarefasPorTags(tarefas, objetivos, ['t-leitura']).map((t) => t.id),
    ).toEqual(['t2']);
  });

  it('calcula correspondência no Mapa incluindo detecção de descendentes correspondentes em nós recolhidos', () => {
    const meta = criarObjetivo({ id: 'meta', tagIds: [] });
    const filho = criarObjetivo({ id: 'filho', paiId: 'meta', tagIds: [] });
    const outro = criarObjetivo({ id: 'outro', tagIds: ['t-outra'] });

    const tarComTag = criarTarefa({
      id: 'tar-1',
      objetivoId: 'filho',
      tagIds: ['t-foco'],
    });
    const tarSemTag = criarTarefa({
      id: 'tar-2',
      objetivoId: 'outro',
      tagIds: [],
    });

    const semFiltro = calcularCorrespondenciaMapaPorTags({
      objetivos: [meta, filho, outro],
      tarefas: [tarComTag, tarSemTag],
      filtroTagIds: [],
    });
    expect(semFiltro.ativo).toBe(false);

    const comFiltro = calcularCorrespondenciaMapaPorTags({
      objetivos: [meta, filho, outro],
      tarefas: [tarComTag, tarSemTag],
      filtroTagIds: ['t-foco'],
    });
    expect(comFiltro.ativo).toBe(true);
    expect(Array.from(comFiltro.objetivosCorrespondentes)).toEqual([]);
    expect(Array.from(comFiltro.tarefasCorrespondentes)).toEqual(['tar-1']);
    expect(
      Array.from(comFiltro.objetivosComDescendenteCorrespondente).sort(),
    ).toEqual(['filho', 'meta']);
  });

  it('sugere próxima cor menos usada, ordena alfabeticamente e conta uso direto', () => {
    const tags: readonly Tag[] = [
      { id: 't1', nome: 'Zebra', cor: 'indigo' },
      { id: 't2', nome: 'Água', cor: 'violeta' },
      { id: 't3', nome: 'Casa', cor: null },
    ];
    expect(sugerirProximaCorTag(tags)).toBe('rosa');
    expect(ordenarTagsParaExibicao(tags).map((t) => t.nome)).toEqual([
      'Água',
      'Casa',
      'Zebra',
    ]);

    const uso = contarUsoTags(
      tags,
      [criarObjetivo({ id: 'o1', tagIds: ['t1', 't2'] })],
      [criarTarefa({ id: 'tr1', tagIds: ['t1'] })],
    );
    expect(uso.get('t1')).toBe(2);
    expect(uso.get('t2')).toBe(1);
    expect(uso.get('t3')).toBe(0);
  });
});
