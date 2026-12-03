import { describe, expect, it } from 'vitest';
import {
  calcularPosicaoNovaTarefaNoObjetivo,
  chaveNoObjetivo,
  chaveNoTarefa,
  conectarTarefa,
  conectarTarefas,
  desconectarTarefa,
  desconectarTarefas,
  encontrarUltimaTarefaPorObjetivo,
  extrairMotivoFalhaConexaoTarefa,
  organizarPorDia,
} from './mapa';
import { progressoDoObjetivo } from './progresso';
import type { Objetivo, StatusTarefa, Tarefa } from './tipos';

function criarObjetivo(
  id: string,
  titulo: string,
  paiId: string | null = null,
): Objetivo {
  return {
    id,
    titulo,
    paiId,
    importancia: 3,
    recompensa: null,
    nomeUnidade: 'Tarefa',
    primeiraUnidade: 1,
    ultimaUnidade: 1,
    tarefasPorUnidade: 1,
    prazo: '2026-11-30',
    diasAtivos: [0, 1, 2, 3, 4, 5, 6],
    status: 'ativo',
    criadoEm: '2026-11-24T12:00:00.000Z',
  };
}

function criarTarefa(
  id: string,
  objetivoId: string | null,
  dataPlanejada: string | null,
  status: StatusTarefa = 'pendente',
): Tarefa {
  return {
    id,
    objetivoId,
    unidade: null,
    parte: null,
    titulo: `Tarefa ${id}`,
    dataPlanejada,
    status,
    concluidaEm: status === 'feita' ? '2026-11-24T15:00:00.000Z' : null,
  };
}

describe('organizarPorDia', () => {
  it('posiciona objetivos A e B e suas tarefas nas coordenadas exatas do contrato', () => {
    const objetivos = [criarObjetivo('A', 'Objetivo A'), criarObjetivo('B', 'Objetivo B')];
    const tarefas = [
      criarTarefa('a1', 'A', '2026-11-24'),
      criarTarefa('a2', 'A', '2026-11-24'),
      criarTarefa('a3', 'A', '2026-11-25'),
      criarTarefa('b1', 'B', '2026-11-24'),
    ];

    const posicoes = organizarPorDia({ objetivos, tarefas });

    expect(posicoes).toEqual({
      [chaveNoObjetivo('A')]: { x: 0, y: 0 },
      [chaveNoTarefa('a1')]: { x: 320, y: 0 },
      [chaveNoTarefa('a2')]: { x: 320, y: 90 },
      [chaveNoTarefa('a3')]: { x: 540, y: 0 },
      [chaveNoObjetivo('B')]: { x: 0, y: 240 },
      [chaveNoTarefa('b1')]: { x: 320, y: 240 },
    });
    expect(chaveNoObjetivo('A')).toBe('obj:A');
    expect(chaveNoTarefa('a1')).toBe('tar:a1');
  });

  it('ordena colunas cronologicamente mesmo com tarefas fora de ordem e coloca sem data na última coluna', () => {
    const objetivos = [criarObjetivo('A', 'Objetivo A')];
    const tarefas = [
      criarTarefa('sem-data', 'A', null),
      criarTarefa('dia-25', 'A', '2026-11-25'),
      criarTarefa('dia-24', 'A', '2026-11-24'),
    ];

    const posicoes = organizarPorDia({ objetivos, tarefas });

    expect(posicoes['tar:dia-24']).toEqual({ x: 320, y: 0 });
    expect(posicoes['tar:dia-25']).toEqual({ x: 540, y: 0 });
    expect(posicoes['tar:sem-data']).toEqual({ x: 760, y: 0 });
  });

  it('reserva altura mínima para objetivo sem tarefas e posiciona tarefas soltas em faixa própria no fim', () => {
    const objetivos = [criarObjetivo('vazio', 'Sem tarefas')];
    const tarefas = [
      criarTarefa('solta-1', null, null),
      criarTarefa('solta-2', null, null),
    ];

    const posicoes = organizarPorDia({ objetivos, tarefas });

    expect(posicoes['obj:vazio']).toEqual({ x: 0, y: 0 });
    expect(posicoes['tar:solta-1']).toEqual({ x: 320, y: 150 });
    expect(posicoes['tar:solta-2']).toEqual({ x: 320, y: 240 });
  });

  it('posiciona tarefas soltas na faixa inicial quando ainda não há objetivos', () => {
    const tarefas = [
      criarTarefa('solta-1', null, null),
      criarTarefa('solta-2', null, null),
    ];

    const posicoes = organizarPorDia({ objetivos: [], tarefas });

    expect(posicoes['tar:solta-1']).toEqual({ x: 320, y: 0 });
    expect(posicoes['tar:solta-2']).toEqual({ x: 320, y: 90 });
  });

  it('posiciona Meta Carreira pai de A e B em (-320, 0), A em (0, 0) e B em (0, 240)', () => {
    const objetivos = [
      criarObjetivo('carreira', 'Carreira', null),
      criarObjetivo('A', 'Objetivo A', 'carreira'),
      criarObjetivo('B', 'Objetivo B', 'carreira'),
    ];
    const tarefas = [
      criarTarefa('a1', 'A', '2026-11-24'),
      criarTarefa('a2', 'A', '2026-11-24'),
      criarTarefa('a3', 'A', '2026-11-25'),
      criarTarefa('b1', 'B', '2026-11-24'),
    ];

    const posicoes = organizarPorDia({ objetivos, tarefas });

    expect(posicoes[chaveNoObjetivo('carreira')]).toEqual({ x: -320, y: 0 });
    expect(posicoes[chaveNoObjetivo('A')]).toEqual({ x: 0, y: 0 });
    expect(posicoes[chaveNoTarefa('a1')]).toEqual({ x: 320, y: 0 });
    expect(posicoes[chaveNoTarefa('a2')]).toEqual({ x: 320, y: 90 });
    expect(posicoes[chaveNoTarefa('a3')]).toEqual({ x: 540, y: 0 });
    expect(posicoes[chaveNoObjetivo('B')]).toEqual({ x: 0, y: 240 });
    expect(posicoes[chaveNoTarefa('b1')]).toEqual({ x: 320, y: 240 });
  });

  it('posiciona hierarquia de 3 niveis em x = -640, -320 e 0 alinhada ao primeiro filho', () => {
    const objetivos = [
      criarObjetivo('vida', 'Vida', null),
      criarObjetivo('carreira', 'Carreira', 'vida'),
      criarObjetivo('A', 'Objetivo A', 'carreira'),
      criarObjetivo('B', 'Objetivo B', 'carreira'),
    ];
    const tarefas = [
      criarTarefa('a1', 'A', '2026-11-24'),
      criarTarefa('a2', 'A', '2026-11-24'),
      criarTarefa('b1', 'B', '2026-11-24'),
    ];

    const posicoes = organizarPorDia({ objetivos, tarefas });

    expect(posicoes[chaveNoObjetivo('vida')]).toEqual({ x: -640, y: 0 });
    expect(posicoes[chaveNoObjetivo('carreira')]).toEqual({ x: -320, y: 0 });
    expect(posicoes[chaveNoObjetivo('A')]).toEqual({ x: 0, y: 0 });
    expect(posicoes[chaveNoObjetivo('B')]).toEqual({ x: 0, y: 240 });
  });

  it('evita sobreposicao quando meta pai possui tarefas proprias e objetivos filhos', () => {
    const objetivos = [
      criarObjetivo('carreira', 'Carreira', null),
      criarObjetivo('A', 'Objetivo A', 'carreira'),
    ];
    const tarefas = [
      criarTarefa('c1', 'carreira', '2026-11-24'),
      criarTarefa('a1', 'A', '2026-11-24'),
    ];

    const posicoes = organizarPorDia({ objetivos, tarefas });

    expect(posicoes[chaveNoObjetivo('carreira')]).toEqual({ x: -320, y: 0 });
    expect(posicoes[chaveNoTarefa('c1')]).toEqual({ x: 320, y: 0 });
    expect(posicoes[chaveNoObjetivo('A')]).toEqual({ x: 0, y: 150 });
    expect(posicoes[chaveNoTarefa('a1')]).toEqual({ x: 320, y: 150 });
  });
});

describe('conectarTarefa', () => {
  it('liga tarefa solta pendente ao objetivo e reduz o progresso de 50% (2/4) para 40% (2/5)', () => {
    const tarefas = [
      criarTarefa('a1', 'A', '2026-11-24', 'feita'),
      criarTarefa('a2', 'A', '2026-11-24', 'feita'),
      criarTarefa('a3', 'A', '2026-11-25', 'pendente'),
      criarTarefa('a4', 'A', '2026-11-25', 'pendente'),
      criarTarefa('solta', null, null, 'pendente'),
    ];

    expect(
      progressoDoObjetivo(tarefas.filter((t) => t.objetivoId === 'A')),
    ).toEqual({ feitos: 2, total: 4, percentual: 50 });

    const atualizadas = conectarTarefa(tarefas, 'solta', 'A');

    expect(atualizadas.find((t) => t.id === 'solta')).toMatchObject({
      objetivoId: 'A',
      dataPlanejada: null,
    });
    expect(
      progressoDoObjetivo(atualizadas.filter((t) => t.objetivoId === 'A')),
    ).toEqual({ feitos: 2, total: 5, percentual: 40 });
    // Imutabilidade: lista original não foi alterada
    expect(tarefas.find((t) => t.id === 'solta')?.objetivoId).toBeNull();
  });

  it('substitui o objetivo A pelo B e limpa dataPlanejada ao trocar de objetivo', () => {
    const tarefas = [
      criarTarefa('t1', 'A', '2026-11-25', 'pendente'),
      criarTarefa('t2', 'A', '2026-11-26', 'pendente'),
    ];

    const atualizadas = conectarTarefa(tarefas, 't1', 'B');

    expect(atualizadas.find((t) => t.id === 't1')).toMatchObject({
      objetivoId: 'B',
      dataPlanejada: null,
    });
    expect(atualizadas.filter((t) => t.objetivoId === 'A')).toHaveLength(1);
    expect(atualizadas.filter((t) => t.objetivoId === 'B')).toHaveLength(1);
  });

  it('recusa mover tarefa concluída para outro objetivo com erro TAREFA_CONCLUIDA', () => {
    const tarefas = [criarTarefa('feita-1', 'A', '2026-11-24', 'feita')];

    expect(() => conectarTarefa(tarefas, 'feita-1', 'B')).toThrow(
      'TAREFA_CONCLUIDA',
    );
  });

  it('mantém tarefa intacta (inclusive dataPlanejada) se já estiver ligada ao mesmo objetivo', () => {
    const tarefas = [
      criarTarefa('t1', 'A', '2026-11-25', 'pendente'),
      criarTarefa('feita-1', 'A', '2026-11-24', 'feita'),
    ];

    expect(conectarTarefa(tarefas, 't1', 'A')).toEqual(tarefas);
    expect(conectarTarefa(tarefas, 'feita-1', 'A')).toEqual(tarefas);
  });
});

describe('desconectarTarefa', () => {
  it('devolve tarefa pendente para solta limpando objetivoId e dataPlanejada', () => {
    const tarefas = [
      criarTarefa('t1', 'A', '2026-11-25', 'pendente'),
      criarTarefa('t2', 'A', '2026-11-26', 'pendente'),
    ];

    const atualizadas = desconectarTarefa(tarefas, 't1');

    expect(atualizadas.find((t) => t.id === 't1')).toMatchObject({
      objetivoId: null,
      dataPlanejada: null,
    });
    expect(atualizadas.find((t) => t.id === 't2')).toEqual(tarefas[1]);
    // Imutabilidade
    expect(tarefas[0]?.objetivoId).toBe('A');
  });

  it('recusa desligar tarefa com status feita lançando erro TAREFA_CONCLUIDA', () => {
    const tarefas = [criarTarefa('feita-1', 'A', '2026-11-24', 'feita')];

    let erroCapturado: unknown;
    try {
      desconectarTarefa(tarefas, 'feita-1');
    } catch (erro) {
      erroCapturado = erro;
    }

    expect(erroCapturado).toBeInstanceOf(Error);
    expect(extrairMotivoFalhaConexaoTarefa(erroCapturado)).toBe(
      'TAREFA_CONCLUIDA',
    );
  });
});

describe('conectarTarefas (em lote)', () => {
  it('vincula várias tarefas pendentes a um objetivo limpando dataPlanejada ao trocar vínculo e preservando já vinculadas', () => {
    const tarefas = [
      criarTarefa('solta-1', null, null, 'pendente'),
      criarTarefa('outro-obj', 'A', '2026-11-28', 'pendente'),
      criarTarefa('ja-no-alvo', 'B', '2026-11-29', 'pendente'),
      criarTarefa('nao-selecionada', 'A', '2026-11-30', 'pendente'),
    ];

    const atualizadas = conectarTarefas(
      tarefas,
      ['solta-1', 'outro-obj', 'ja-no-alvo'],
      'B',
    );

    expect(atualizadas.find((t) => t.id === 'solta-1')).toMatchObject({
      objetivoId: 'B',
      dataPlanejada: null,
    });
    expect(atualizadas.find((t) => t.id === 'outro-obj')).toMatchObject({
      objetivoId: 'B',
      dataPlanejada: null,
    });
    expect(atualizadas.find((t) => t.id === 'ja-no-alvo')).toMatchObject({
      objetivoId: 'B',
      dataPlanejada: '2026-11-29',
    });
    expect(atualizadas.find((t) => t.id === 'nao-selecionada')).toMatchObject({
      objetivoId: 'A',
      dataPlanejada: '2026-11-30',
    });
    expect(tarefas[0]?.objetivoId).toBeNull();
  });

  it('recusa o lote atomicamente se houver tarefa concluída trocando de objetivo', () => {
    const tarefas = [
      criarTarefa('pendente-1', null, null, 'pendente'),
      criarTarefa('feita-1', 'A', '2026-11-28', 'feita'),
    ];

    expect(() =>
      conectarTarefas(tarefas, ['pendente-1', 'feita-1'], 'B'),
    ).toThrow('TAREFA_CONCLUIDA');
    expect(tarefas[0]?.objetivoId).toBeNull();
  });
});

describe('desconectarTarefas (em lote)', () => {
  it('devolve várias tarefas pendentes para soltas e recusa atomicamente se alguma estiver concluída', () => {
    const tarefas = [
      criarTarefa('p1', 'A', '2026-11-28', 'pendente'),
      criarTarefa('p2', 'B', '2026-11-29', 'pendente'),
      criarTarefa('feita-1', 'A', '2026-11-27', 'feita'),
    ];

    const atualizadas = desconectarTarefas(tarefas, ['p1', 'p2']);
    expect(atualizadas.find((t) => t.id === 'p1')).toMatchObject({
      objetivoId: null,
      dataPlanejada: null,
    });
    expect(atualizadas.find((t) => t.id === 'p2')).toMatchObject({
      objetivoId: null,
      dataPlanejada: null,
    });
    expect(atualizadas.find((t) => t.id === 'feita-1')).toEqual(tarefas[2]);

    expect(() => desconectarTarefas(tarefas, ['p1', 'feita-1'])).toThrow(
      'TAREFA_CONCLUIDA',
    );
    expect(tarefas[0]?.objetivoId).toBe('A');
  });

  it('encontra a última tarefa (mais à direita) por objetivo e posiciona nova tarefa logo ao lado (#32)', () => {
    const objetivoA = criarObjetivo('A', 'Objetivo A');
    const objetivoLivre = criarObjetivo('L', 'Objetivo Livre');
    const tarefas = [
      criarTarefa('t1', 'A', '2026-11-24'),
      criarTarefa('t2', 'A', '2026-11-24'),
      criarTarefa('t3', 'A', '2026-11-25'),
      criarTarefa('solta', null, null),
    ];

    const ultimas = encontrarUltimaTarefaPorObjetivo(
      [objetivoA, objetivoLivre],
      tarefas,
      {},
    );
    expect(ultimas.get('A')).toBe('t3');
    expect(ultimas.has('L')).toBe(false);

    // Nova tarefa em A vai exatamente +220 à direita da t3 (540, 0) -> (760, 0)
    expect(
      calcularPosicaoNovaTarefaNoObjetivo('A', {
        objetivos: [objetivoA, objetivoLivre],
        tarefas,
        posicoes: {},
      }),
    ).toEqual({ x: 760, y: 0 });

    // Respeita posição customizada se t2 foi arrastada para a direita de t3
    const posicoesCustom = {
      'tar:t2': { x: 900, y: 120 },
      'obj:L': { x: 50, y: 400 },
    };
    expect(
      encontrarUltimaTarefaPorObjetivo(
        [objetivoA, objetivoLivre],
        tarefas,
        posicoesCustom,
      ).get('A'),
    ).toBe('t2');
    expect(
      calcularPosicaoNovaTarefaNoObjetivo('A', {
        objetivos: [objetivoA, objetivoLivre],
        tarefas,
        posicoes: posicoesCustom,
      }),
    ).toEqual({ x: 1120, y: 120 });

    // Objetivo sem tarefas posiciona a primeira tarefa +320 à direita do próprio objetivo
    expect(
      calcularPosicaoNovaTarefaNoObjetivo('L', {
        objetivos: [objetivoA, objetivoLivre],
        tarefas,
        posicoes: posicoesCustom,
      }),
    ).toEqual({ x: 370, y: 400 });
  });
});
