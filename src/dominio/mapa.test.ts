import { describe, expect, it } from 'vitest';
import {
  calcularPosicaoNovaTarefaNoObjetivo,
  calcularVisibilidadeMapa,
  chaveNoObjetivo,
  chaveNoTarefa,
  conectarTarefa,
  conectarTarefas,
  desconectarTarefa,
  desconectarTarefas,
  encontrarUltimaTarefaPorObjetivo,
  extrairMotivoFalhaConexaoTarefa,
  organizarPorDia,
  organizarSelecaoNoMapa,
  organizarTarefasDoObjetivo,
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
    bloqueadoPorIds: [],
    prioridade: 'media',
    cor: null,
    tagIds: [],
    recompensa: null,
    link: null,
    iconeDataUrl: null,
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
    bloqueadaPorIds: [],
    unidade: null,
    parte: null,
    titulo: `Tarefa ${id}`,
    dataPlanejada,
    prioridade: 'media',
    tagIds: [],
    link: null,
    iconeDataUrl: null,
    status,
    concluidaEm: status === 'feita' ? '2026-11-24T15:00:00.000Z' : null,
  };
}

describe('organizarPorDia', () => {
  it('posiciona objetivos A e B com folga vertical real e tarefas centralizadas simetricamente no eixo do objetivo', () => {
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
      [chaveNoTarefa('a1')]: { x: 320, y: 38 },
      [chaveNoTarefa('a2')]: { x: 320, y: 150 },
      [chaveNoTarefa('a3')]: { x: 564, y: 94 },
      [chaveNoObjetivo('B')]: { x: 0, y: 336 },
      [chaveNoTarefa('b1')]: { x: 320, y: 430 },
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

    expect(posicoes['tar:dia-24']).toEqual({ x: 320, y: 94 });
    expect(posicoes['tar:dia-25']).toEqual({ x: 564, y: 94 });
    expect(posicoes['tar:sem-data']).toEqual({ x: 808, y: 94 });
  });

  it('reserva altura mínima do card para objetivo sem tarefas e posiciona tarefas soltas em faixa própria no fim', () => {
    const objetivos = [criarObjetivo('vazio', 'Sem tarefas')];
    const tarefas = [
      criarTarefa('solta-1', null, null),
      criarTarefa('solta-2', null, null),
    ];

    const posicoes = organizarPorDia({ objetivos, tarefas });

    expect(posicoes['obj:vazio']).toEqual({ x: 0, y: 0 });
    expect(posicoes['tar:solta-1']).toEqual({ x: 320, y: 336 });
    expect(posicoes['tar:solta-2']).toEqual({ x: 320, y: 448 });
  });

  it('posiciona tarefas soltas na faixa inicial quando ainda não há objetivos', () => {
    const tarefas = [
      criarTarefa('solta-1', null, null),
      criarTarefa('solta-2', null, null),
    ];

    const posicoes = organizarPorDia({ objetivos: [], tarefas });

    expect(posicoes['tar:solta-1']).toEqual({ x: 320, y: 0 });
    expect(posicoes['tar:solta-2']).toEqual({ x: 320, y: 112 });
  });

  it('centraliza Meta Carreira simetricamente entre A (0, 0) e B (0, 336) em (-320, 168)', () => {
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

    expect(posicoes[chaveNoObjetivo('carreira')]).toEqual({ x: -320, y: 168 });
    expect(posicoes[chaveNoObjetivo('A')]).toEqual({ x: 0, y: 0 });
    expect(posicoes[chaveNoTarefa('a1')]).toEqual({ x: 320, y: 38 });
    expect(posicoes[chaveNoTarefa('a2')]).toEqual({ x: 320, y: 150 });
    expect(posicoes[chaveNoTarefa('a3')]).toEqual({ x: 564, y: 94 });
    expect(posicoes[chaveNoObjetivo('B')]).toEqual({ x: 0, y: 336 });
    expect(posicoes[chaveNoTarefa('b1')]).toEqual({ x: 320, y: 430 });
  });

  it('posiciona hierarquia de 3 niveis em x = -640, -320 e 0 centralizada nos filhos', () => {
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

    expect(posicoes[chaveNoObjetivo('vida')]).toEqual({ x: -640, y: 168 });
    expect(posicoes[chaveNoObjetivo('carreira')]).toEqual({ x: -320, y: 168 });
    expect(posicoes[chaveNoObjetivo('A')]).toEqual({ x: 0, y: 0 });
    expect(posicoes[chaveNoObjetivo('B')]).toEqual({ x: 0, y: 336 });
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

    expect(posicoes[chaveNoObjetivo('carreira')]).toEqual({ x: -320, y: 168 });
    expect(posicoes[chaveNoTarefa('c1')]).toEqual({ x: 320, y: 94 });
    expect(posicoes[chaveNoObjetivo('A')]).toEqual({ x: 0, y: 336 });
    expect(posicoes[chaveNoTarefa('a1')]).toEqual({ x: 320, y: 430 });
  });

  it('garante corredor vertical mínimo de 40px entre linhas de tarefas e 76px entre objetivos para trilhos de arestas (#86)', () => {
    const objetivos = [criarObjetivo('A', 'A'), criarObjetivo('B', 'B')];
    const tarefas = [
      criarTarefa('a1', 'A', '2026-11-24'),
      criarTarefa('a2', 'A', '2026-11-24'),
      criarTarefa('a3', 'A', '2026-11-25'),
      criarTarefa('a4', 'A', '2026-11-25'),
    ];

    const posGrade = organizarPorDia({
      objetivos,
      tarefas,
      direcoes: { A: 'grade' },
    });

    const vaoVerticalTarefas =
      posGrade['tar:a3'].y - (posGrade['tar:a1'].y + 72);
    const vaoVerticalObjetivos =
      posGrade['obj:B'].y - (posGrade['obj:A'].y + 260);
    expect(vaoVerticalTarefas).toBeGreaterThanOrEqual(40);
    expect(vaoVerticalObjetivos).toBeGreaterThanOrEqual(76);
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

    // Nova tarefa em A vai exatamente +244 à direita da t3 (564, 94) -> (808, 94)
    expect(
      calcularPosicaoNovaTarefaNoObjetivo('A', {
        objetivos: [objetivoA, objetivoLivre],
        tarefas,
        posicoes: {},
      }),
    ).toEqual({ x: 808, y: 94 });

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
    ).toEqual({ x: 1144, y: 120 });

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

describe('organizarTarefasDoObjetivo', () => {
  it('organiza apenas as tarefas do objetivo ancorado na posição atual de forma simétrica sem mover outros nós', () => {
    const objetivos = [
      criarObjetivo('A', 'Objetivo A'),
      criarObjetivo('B', 'Objetivo B'),
    ];
    const tarefas = [
      criarTarefa('a1', 'A', '2026-11-24'),
      criarTarefa('a2', 'A', '2026-11-24'),
      criarTarefa('a3', 'A', '2026-11-25'),
      criarTarefa('b1', 'B', '2026-11-24'),
      criarTarefa('solta', null, null),
    ];
    const posicoesAtuais = {
      'obj:A': { x: 100, y: 200 },
      'tar:a1': { x: 999, y: 888 },
      'obj:B': { x: 500, y: 600 },
      'tar:b1': { x: 820, y: 650 },
      'tar:solta': { x: -120, y: 45 },
    };

    const resultado = organizarTarefasDoObjetivo({
      objetivoId: 'A',
      objetivos,
      tarefas,
      posicoes: posicoesAtuais,
    });

    expect(resultado).toEqual({
      'obj:A': { x: 100, y: 200 },
      'tar:a1': { x: 420, y: 238 },
      'tar:a2': { x: 420, y: 350 },
      'tar:a3': { x: 664, y: 294 },
      'obj:B': { x: 500, y: 600 },
      'tar:b1': { x: 820, y: 650 },
      'tar:solta': { x: -120, y: 45 },
    });
    // Imutabilidade
    expect(posicoesAtuais['tar:a1']).toEqual({ x: 999, y: 888 });
  });

  it('organiza tarefas simetricamente nas direções abaixo, esquerda, acima e grade compacta a partir da âncora do objetivo', () => {
    const objetivos = [criarObjetivo('A', 'Objetivo A')];
    const tarefas = [
      criarTarefa('sem-data', 'A', null),
      criarTarefa('a3', 'A', '2026-11-25'),
      criarTarefa('a1', 'A', '2026-11-24'),
      criarTarefa('a2', 'A', '2026-11-24'),
    ];
    const base = { 'obj:A': { x: 100, y: 200 } };

    // Centro X do objetivo = 100 + 130 = 230
    // 2 itens na linha: x = 10 (centro 108) e x = 254 (centro 352) -> média 230
    // 1 item na linha: x = 132 (centro 230)
    const abaixo = organizarTarefasDoObjetivo({
      objetivoId: 'A',
      objetivos,
      tarefas,
      posicoes: base,
      direcao: 'abaixo',
    });
    expect(abaixo).toEqual({
      'obj:A': { x: 100, y: 200 },
      'tar:a1': { x: 10, y: 536 },
      'tar:a2': { x: 254, y: 536 },
      'tar:a3': { x: 132, y: 648 },
      'tar:sem-data': { x: 132, y: 760 },
    });

    const esquerda = organizarTarefasDoObjetivo({
      objetivoId: 'A',
      objetivos,
      tarefas,
      posicoes: base,
      direcao: 'esquerda',
    });
    expect(esquerda).toEqual({
      'obj:A': { x: 100, y: 200 },
      'tar:a1': { x: -160, y: 238 },
      'tar:a2': { x: -160, y: 350 },
      'tar:a3': { x: -404, y: 294 },
      'tar:sem-data': { x: -648, y: 294 },
    });

    const acima = organizarTarefasDoObjetivo({
      objetivoId: 'A',
      objetivos,
      tarefas,
      posicoes: base,
      direcao: 'acima',
    });
    expect(acima).toEqual({
      'obj:A': { x: 100, y: 200 },
      'tar:a1': { x: 10, y: 52 },
      'tar:a2': { x: 254, y: 52 },
      'tar:a3': { x: 132, y: -60 },
      'tar:sem-data': { x: 132, y: -172 },
    });

    // Grade 2x2 centralizada verticalmente no objetivo (yInicio = 200 + 38 = 238)
    const grade = organizarTarefasDoObjetivo({
      objetivoId: 'A',
      objetivos,
      tarefas,
      posicoes: base,
      direcao: 'grade',
    });
    expect(grade).toEqual({
      'obj:A': { x: 100, y: 200 },
      'tar:a1': { x: 420, y: 238 },
      'tar:a2': { x: 664, y: 238 },
      'tar:a3': { x: 420, y: 350 },
      'tar:sem-data': { x: 664, y: 350 },
    });
  });

  it('divide grupos grandes sem data em linhas balanceadas e simétricas em abaixo/acima', () => {
    const objetivos = [criarObjetivo('A', 'Objetivo A')];
    const tarefas = Array.from({ length: 6 }, (_, i) =>
      criarTarefa(`t${i + 1}`, 'A', null),
    );
    const posicoes = organizarTarefasDoObjetivo({
      objetivoId: 'A',
      objetivos,
      tarefas,
      posicoes: { 'obj:A': { x: 0, y: 0 } },
      direcao: 'abaixo',
    });

    // 6 tarefas -> 2 linhas balanceadas de 3 tarefas centralizadas sob x=0 (centro 130):
    // x = -212, 32, 276
    expect(posicoes['tar:t1']).toEqual({ x: -212, y: 336 });
    expect(posicoes['tar:t2']).toEqual({ x: 32, y: 336 });
    expect(posicoes['tar:t3']).toEqual({ x: 276, y: 336 });
    expect(posicoes['tar:t4']).toEqual({ x: -212, y: 448 });
    expect(posicoes['tar:t5']).toEqual({ x: 32, y: 448 });
    expect(posicoes['tar:t6']).toEqual({ x: 276, y: 448 });
  });

  it('organizarPorDia respeita direcoes por objetivo mantendo hierarquia sem sobreposicao', () => {
    const objetivos = [
      criarObjetivo('carreira', 'Carreira', null),
      criarObjetivo('A', 'Objetivo A', 'carreira'),
      criarObjetivo('B', 'Objetivo B', 'carreira'),
    ];
    const tarefas = [
      criarTarefa('a1', 'A', '2026-11-24'),
      criarTarefa('a2', 'A', '2026-11-25'),
      criarTarefa('b1', 'B', '2026-11-24'),
    ];

    const posicoes = organizarPorDia({
      objetivos,
      tarefas,
      direcoes: { A: 'abaixo', B: 'direita' },
    });

    expect(posicoes['obj:A']).toEqual({ x: 0, y: 0 });
    expect(posicoes['tar:a1']).toEqual({ x: 32, y: 336 });
    expect(posicoes['tar:a2']).toEqual({ x: 32, y: 448 });
    // B fica abaixo da última tarefa de A + espaçamento (336 + 2*112 + 76 = 636)
    expect(posicoes['obj:B']).toEqual({ x: 0, y: 636 });
    expect(posicoes['tar:b1']).toEqual({ x: 320, y: 730 });
    // Meta carreira centralizada entre A (0) e B (636)
    expect(posicoes['obj:carreira']).toEqual({ x: -320, y: 318 });
  });

  it('evita sobreposicao em organizarPorDia com direcao acima e grade e ignora objetivo inexistente em organizarTarefasDoObjetivo', () => {
    const objetivos = [
      criarObjetivo('A', 'Objetivo A'),
      criarObjetivo('B', 'Objetivo B'),
    ];
    const tarefas = [
      criarTarefa('a1', 'A', '2026-11-24'),
      criarTarefa('a2', 'A', '2026-11-25'),
      criarTarefa('b1', 'B', '2026-11-24'),
      criarTarefa('b2', 'B', '2026-11-25'),
      criarTarefa('b3', 'B', '2026-11-26'),
      criarTarefa('b4', 'B', '2026-11-27'),
    ];

    const posicoes = organizarPorDia({
      objetivos,
      tarefas,
      direcoes: { A: 'acima', B: 'grade' },
    });

    // A é deslocado para baixo para acomodar 2 linhas acima (148 + 112 = 260)
    expect(posicoes['obj:A']).toEqual({ x: 0, y: 260 });
    expect(posicoes['tar:a1']).toEqual({ x: 32, y: 112 });
    expect(posicoes['tar:a2']).toEqual({ x: 32, y: 0 });
    // B fica abaixo do card de A (260 + 336 = 596) com grade 2x2 centralizada
    expect(posicoes['obj:B']).toEqual({ x: 0, y: 596 });
    expect(posicoes['tar:b1']).toEqual({ x: 320, y: 634 });
    expect(posicoes['tar:b2']).toEqual({ x: 564, y: 634 });
    expect(posicoes['tar:b3']).toEqual({ x: 320, y: 746 });
    expect(posicoes['tar:b4']).toEqual({ x: 564, y: 746 });

    const preservado = organizarTarefasDoObjetivo({
      objetivoId: 'nao-existe',
      objetivos,
      tarefas,
      posicoes,
      direcao: 'esquerda',
    });
    expect(preservado).toEqual(posicoes);
  });

  it('organiza objetivos filhos de uma Meta nas 5 direções levando junto as tarefas de cada filho sem sobreposição', () => {
    const objetivos = [
      criarObjetivo('meta', 'Meta Carreira', null),
      criarObjetivo('f1', 'Filho 1', 'meta'),
      criarObjetivo('f2', 'Filho 2', 'meta'),
    ];
    const tarefas = [
      criarTarefa('t1', 'f1', '2026-11-24'),
    ];
    const base = {
      'obj:meta': { x: 100, y: 200 },
      'obj:f1': { x: 420, y: 200 },
      'tar:t1': { x: 740, y: 294 }, // deslocamento (+320, +94) em relação a f1
      'obj:f2': { x: 900, y: 900 },
    };

    // Abaixo: filhos em linha horizontal centralizada sob a Meta, sem f2 sobrepor tar:t1
    const abaixo = organizarTarefasDoObjetivo({
      objetivoId: 'meta',
      objetivos,
      tarefas,
      posicoes: base,
      direcao: 'abaixo',
    });
    expect(abaixo['obj:meta']).toEqual({ x: 100, y: 200 });
    expect(abaixo['obj:f1'].y).toBe(536);
    expect(abaixo['obj:f2'].y).toBe(536);
    // tar:t1 acompanhou f1 com o mesmo delta (+320, +94)
    expect(abaixo['tar:t1']).toEqual({
      x: abaixo['obj:f1'].x + 320,
      y: abaixo['obj:f1'].y + 94,
    });
    // f2 começa depois da borda direita de tar:t1 (+ 76px)
    expect(abaixo['obj:f2'].x).toBe(abaixo['tar:t1'].x + 196 + 76);

    // Acima: filhos acima da Meta
    const acima = organizarTarefasDoObjetivo({
      objetivoId: 'meta',
      objetivos,
      tarefas,
      posicoes: base,
      direcao: 'acima',
    });
    expect(acima['obj:f1'].y).toBe(-136);
    expect(acima['obj:f2'].y).toBe(-136);

    // Esquerda: filhos à esquerda da Meta sem tar:t1 sobrepor a Meta
    const esquerda = organizarTarefasDoObjetivo({
      objetivoId: 'meta',
      objetivos,
      tarefas,
      posicoes: base,
      direcao: 'esquerda',
    });
    expect(esquerda['tar:t1'].x + 196).toBeLessThanOrEqual(100 - 76);
    expect(esquerda['obj:f2'].x + 260).toBeLessThanOrEqual(100 - 76);

    // Direita com 2 filhos sem tarefas: simetria exata à direita da Meta
    const direitaSemTarefas = organizarTarefasDoObjetivo({
      objetivoId: 'meta',
      objetivos,
      tarefas: [],
      posicoes: {
        'obj:meta': { x: 100, y: 200 },
        'obj:f1': { x: 0, y: 0 },
        'obj:f2': { x: 0, y: 0 },
      },
      direcao: 'direita',
    });
    expect(direitaSemTarefas).toEqual({
      'obj:meta': { x: 100, y: 200 },
      'obj:f1': { x: 436, y: 32 },
      'obj:f2': { x: 436, y: 368 },
    });

    // Grade com 4 filhos sem tarefas: 2x2 simétrico à direita
    const quatroFilhos = [
      criarObjetivo('meta', 'Meta', null),
      criarObjetivo('f1', 'F1', 'meta'),
      criarObjetivo('f2', 'F2', 'meta'),
      criarObjetivo('f3', 'F3', 'meta'),
      criarObjetivo('f4', 'F4', 'meta'),
    ];
    const grade = organizarTarefasDoObjetivo({
      objetivoId: 'meta',
      objetivos: quatroFilhos,
      tarefas: [],
      posicoes: { 'obj:meta': { x: 100, y: 200 } },
      direcao: 'grade',
    });
    expect(grade).toEqual({
      'obj:meta': { x: 100, y: 200 },
      'obj:f1': { x: 436, y: 32 },
      'obj:f2': { x: 772, y: 32 },
      'obj:f3': { x: 436, y: 368 },
      'obj:f4': { x: 772, y: 368 },
    });
  });

  it('organiza Meta que possui tarefas diretas E objetivo filho sem sobreposição entre tarefas e filhos', () => {
    const objetivos = [
      criarObjetivo('meta', 'Teste 6', null),
      criarObjetivo('filho', 'L', 'meta'),
    ];
    const tarefas = [
      criarTarefa('t1', 'meta', null),
      criarTarefa('t2', 'meta', null),
    ];

    const abaixo = organizarTarefasDoObjetivo({
      objetivoId: 'meta',
      objetivos,
      tarefas,
      posicoes: { 'obj:meta': { x: 0, y: 0 } },
      direcao: 'abaixo',
    });

    // Tarefas em y=336 (altura 72 -> base 408); filho começa após 408 + 76 = 484
    expect(abaixo['tar:t1'].y).toBe(336);
    expect(abaixo['tar:t2'].y).toBe(336);
    expect(abaixo['obj:filho']).toEqual({ x: 0, y: 484 });
  });

  it('organizarPorDia respeita direção configurada em uma Meta com objetivos filhos', () => {
    const objetivos = [
      criarObjetivo('meta', 'Carreira', null),
      criarObjetivo('f1', 'F1', 'meta'),
      criarObjetivo('f2', 'F2', 'meta'),
      criarObjetivo('outra', 'Saúde', null),
    ];

    const posicoes = organizarPorDia({
      objetivos,
      tarefas: [],
      direcoes: { meta: 'abaixo' },
    });

    // Filhos f1 e f2 ficam abaixo da meta (y = meta.y + 336), lado a lado
    expect(posicoes['obj:f1'].y).toBe(posicoes['obj:meta'].y + 336);
    expect(posicoes['obj:f2'].y).toBe(posicoes['obj:meta'].y + 336);
    expect(posicoes['obj:f2'].x).toBeGreaterThan(posicoes['obj:f1'].x);
    // Próxima meta raiz (Saúde) fica abaixo dos filhos sem sobreposição
    expect(posicoes['obj:outra'].y).toBeGreaterThanOrEqual(
      posicoes['obj:f1'].y + 260 + 76,
    );
  });
});

describe('organizarSelecaoNoMapa', () => {
  it('organiza apenas tarefas selecionadas de um mesmo objetivo ancoradas nele sem mover as demais', () => {
    const objetivos = [criarObjetivo('A', 'Objetivo A')];
    const tarefas = [
      criarTarefa('a1', 'A', '2026-11-24'),
      criarTarefa('a2', 'A', '2026-11-24'),
      criarTarefa('a3', 'A', '2026-11-25'),
      criarTarefa('solta', null, null),
    ];
    const posicoes = {
      'obj:A': { x: 100, y: 200 },
      'tar:a1': { x: 900, y: 900 },
      'tar:a2': { x: 950, y: 950 },
      'tar:a3': { x: 700, y: 50 },
      'tar:solta': { x: -300, y: 400 },
    };

    const resultado = organizarSelecaoNoMapa({
      chavesSelecionadas: ['tar:a1', 'tar:a2'],
      objetivos,
      tarefas,
      posicoes,
      direcao: 'abaixo',
    });

    // Apenas a1 e a2 vão simetricamente abaixo de A; a3 e solta não se movem
    expect(resultado).toEqual({
      'obj:A': { x: 100, y: 200 },
      'tar:a1': { x: 10, y: 536 },
      'tar:a2': { x: 254, y: 536 },
      'tar:a3': { x: 700, y: 50 },
      'tar:solta': { x: -300, y: 400 },
    });
  });

  it('organiza tarefas soltas selecionadas em grade simétrica centrada na posição do grupo sem mover outros nós', () => {
    const tarefas = [
      criarTarefa('s1', null, null),
      criarTarefa('s2', null, null),
      criarTarefa('s3', null, null),
      criarTarefa('s4', null, null),
      criarTarefa('outra', null, null),
    ];
    const posicoes = {
      'tar:s1': { x: 100, y: 100 },
      'tar:s2': { x: 500, y: 100 },
      'tar:s3': { x: 100, y: 300 },
      'tar:s4': { x: 500, y: 300 },
      'tar:outra': { x: -400, y: -200 },
    };

    // Centro do grupo selecionado: x = 300, y = 200
    // Grade 2x2: largura = 244 (entre origens), altura = 112 (entre origens)
    // x = 178, 422 | y = 144, 256
    const resultado = organizarSelecaoNoMapa({
      chavesSelecionadas: ['tar:s1', 'tar:s2', 'tar:s3', 'tar:s4'],
      objetivos: [],
      tarefas,
      posicoes,
      direcao: 'grade',
    });

    expect(resultado).toEqual({
      'tar:s1': { x: 178, y: 144 },
      'tar:s2': { x: 422, y: 144 },
      'tar:s3': { x: 178, y: 256 },
      'tar:s4': { x: 422, y: 256 },
      'tar:outra': { x: -400, y: -200 },
    });
  });

  it('organiza os objetivos selecionados na direção escolhida sem mover objetivos fora da seleção', () => {
    const objetivos = [
      criarObjetivo('A', 'Objetivo A'),
      criarObjetivo('B', 'Objetivo B'),
    ];
    const tarefas = [
      criarTarefa('a1', 'A', '2026-11-24'),
      criarTarefa('b1', 'B', '2026-11-24'),
    ];
    const posicoes = {
      'obj:A': { x: 0, y: 0 },
      'tar:a1': { x: 800, y: 800 },
      'obj:B': { x: 600, y: 100 },
      'tar:b1': { x: 920, y: 120 },
    };

    const resultado = organizarSelecaoNoMapa({
      chavesSelecionadas: ['obj:A'],
      objetivos,
      tarefas,
      posicoes,
      direcao: 'esquerda',
    });

    expect(resultado).toEqual({
      'obj:A': { x: 0, y: 0 },
      'tar:a1': { x: -260, y: 94 },
      'obj:B': { x: 600, y: 100 },
      'tar:b1': { x: 920, y: 120 },
    });
  });

  it('reposiciona múltiplos objetivos selecionados entre si na direção escolhida levando suas tarefas junto', () => {
    const objetivos = [
      criarObjetivo('A', 'Objetivo A'),
      criarObjetivo('B', 'Objetivo B'),
      criarObjetivo('C', 'Objetivo C'),
    ];
    const tarefas = [
      criarTarefa('a1', 'A', '2026-11-24'),
      criarTarefa('c1', 'C', '2026-11-24'),
    ];
    const posicoes = {
      'obj:A': { x: 0, y: 0 },
      'tar:a1': { x: 320, y: 94 },
      'obj:B': { x: 0, y: 600 },
      'obj:C': { x: -800, y: -400 },
      'tar:c1': { x: -480, y: -306 },
    };

    // Seleciona A e B em direção "direita": ficam lado a lado na mesma linha, C não se move
    const direita = organizarSelecaoNoMapa({
      chavesSelecionadas: ['obj:A', 'obj:B'],
      objetivos,
      tarefas,
      posicoes,
      direcao: 'direita',
    });

    expect(direita['obj:A'].y).toBe(direita['obj:B'].y);
    expect(direita['tar:a1']).toEqual({
      x: direita['obj:A'].x + 320,
      y: direita['obj:A'].y + 94,
    });
    expect(direita['obj:B'].x).toBe(direita['tar:a1'].x + 196 + 76);
    // C e sua tarefa permanecem intactos
    expect(direita['obj:C']).toEqual({ x: -800, y: -400 });
    expect(direita['tar:c1']).toEqual({ x: -480, y: -306 });

    // Seleciona A e B em direção "abaixo": empilham verticalmente
    const abaixo = organizarSelecaoNoMapa({
      chavesSelecionadas: ['obj:A', 'obj:B'],
      objetivos,
      tarefas: [],
      posicoes: {
        'obj:A': { x: 0, y: 0 },
        'obj:B': { x: 600, y: 0 },
      },
      direcao: 'abaixo',
    });
    expect(abaixo['obj:A'].x).toBe(abaixo['obj:B'].x);
    expect(abaixo['obj:B'].y).toBe(abaixo['obj:A'].y + 336);

    // Seleciona Meta + seus 2 filhos em "abaixo": ancora a Meta e organiza os filhos sob ela
    const metaEFilhos = organizarSelecaoNoMapa({
      chavesSelecionadas: ['obj:M', 'obj:F1', 'obj:F2'],
      objetivos: [
        criarObjetivo('M', 'Meta', null),
        criarObjetivo('F1', 'F1', 'M'),
        criarObjetivo('F2', 'F2', 'M'),
      ],
      tarefas: [],
      posicoes: {
        'obj:M': { x: 100, y: 200 },
        'obj:F1': { x: 500, y: 100 },
        'obj:F2': { x: 500, y: 400 },
      },
      direcao: 'abaixo',
    });
    expect(metaEFilhos).toEqual({
      'obj:M': { x: 100, y: 200 },
      'obj:F1': { x: -68, y: 536 },
      'obj:F2': { x: 268, y: 536 },
    });
  });
});

describe('calcularVisibilidadeMapa', () => {
  it('oculta apenas tarefas do objetivo recolhido preservando outros objetivos e tarefas soltas', () => {
    const objetivos = [
      criarObjetivo('A', 'Objetivo A'),
      criarObjetivo('B', 'Objetivo B'),
    ];
    const tarefas = [
      criarTarefa('a1', 'A', '2026-12-01'),
      criarTarefa('a2', 'A', '2026-12-02'),
      criarTarefa('b1', 'B', '2026-12-01'),
      criarTarefa('solta', null, null),
    ];

    const visibilidade = calcularVisibilidadeMapa({
      objetivos,
      tarefas,
      recolhidos: ['A'],
    });

    expect([...visibilidade.objetivosOcultos]).toEqual([]);
    expect([...visibilidade.tarefasOcultas].sort()).toEqual(['a1', 'a2']);
    expect(visibilidade.contagemSubarvorePorObjetivo.get('A')).toEqual({
      objetivosDescendentes: 0,
      tarefasSubarvore: 2,
    });
    expect(visibilidade.contagemSubarvorePorObjetivo.get('B')).toEqual({
      objetivosDescendentes: 0,
      tarefasSubarvore: 1,
    });
  });

  it('oculta toda a subárvore de uma Meta pai recolhida incluindo filhos pausados e netos', () => {
    const objetivos: Objetivo[] = [
      criarObjetivo('meta', 'Carreira', null),
      criarObjetivo('filho-ativo', 'Estudar TS', 'meta'),
      { ...criarObjetivo('filho-pausado', 'Inglês', 'meta'), status: 'pausado' },
      criarObjetivo('neto', 'Prática', 'filho-ativo'),
      criarObjetivo('outra', 'Saúde', null),
    ];
    const tarefas = [
      criarTarefa('t-meta', 'meta', '2026-12-01'),
      criarTarefa('t-ativo', 'filho-ativo', '2026-12-01'),
      criarTarefa('t-pausado', 'filho-pausado', '2026-12-02'),
      criarTarefa('t-neto', 'neto', '2026-12-03'),
      criarTarefa('t-outra', 'outra', '2026-12-01'),
      criarTarefa('t-solta', null, null),
    ];

    const visibilidade = calcularVisibilidadeMapa({
      objetivos,
      tarefas,
      recolhidos: ['meta'],
    });

    expect([...visibilidade.objetivosOcultos].sort()).toEqual([
      'filho-ativo',
      'filho-pausado',
      'neto',
    ]);
    expect([...visibilidade.tarefasOcultas].sort()).toEqual([
      't-ativo',
      't-meta',
      't-neto',
      't-pausado',
    ]);
    expect(visibilidade.contagemSubarvorePorObjetivo.get('meta')).toEqual({
      objetivosDescendentes: 3,
      tarefasSubarvore: 4,
    });
    expect(visibilidade.contagemSubarvorePorObjetivo.get('filho-ativo')).toEqual({
      objetivosDescendentes: 1,
      tarefasSubarvore: 2,
    });
  });

  it('ao expandir a Meta pai mantém recolhido um objetivo filho cujo próprio estado está recolhido', () => {
    const objetivos = [
      criarObjetivo('meta', 'Carreira', null),
      criarObjetivo('f1', 'Objetivo 1', 'meta'),
      criarObjetivo('f2', 'Objetivo 2', 'meta'),
    ];
    const tarefas = [
      criarTarefa('t1', 'f1', '2026-12-01'),
      criarTarefa('t2', 'f2', '2026-12-01'),
    ];

    const comMetaRecolhida = calcularVisibilidadeMapa({
      objetivos,
      tarefas,
      recolhidos: ['meta', 'f1'],
    });
    expect([...comMetaRecolhida.objetivosOcultos].sort()).toEqual(['f1', 'f2']);
    expect([...comMetaRecolhida.tarefasOcultas].sort()).toEqual(['t1', 't2']);

    const comMetaExpandida = calcularVisibilidadeMapa({
      objetivos,
      tarefas,
      recolhidos: ['f1'],
    });
    expect([...comMetaExpandida.objetivosOcultos]).toEqual([]);
    expect([...comMetaExpandida.tarefasOcultas]).toEqual(['t1']);
  });
});
