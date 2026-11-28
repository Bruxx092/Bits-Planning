import { describe, expect, it } from 'vitest';
import { distribuirTarefas } from './distribuicao';

describe('distribuirTarefas', () => {
  it('distribui 24 tarefas uniformemente em 12 dias (2 por dia)', () => {
    const resultado = distribuirTarefas({
      tarefasRestantes: 24,
      dataInicio: '2026-11-24',
      prazo: '2026-12-05',
      diasAtivos: [0, 1, 2, 3, 4, 5, 6],
    });

    expect(resultado).toHaveLength(12);
    expect(resultado[0]).toEqual({ data: '2026-11-24', quantidade: 2 });
    expect(resultado[11]).toEqual({ data: '2026-12-05', quantidade: 2 });
    expect(resultado.every((dia) => dia.quantidade === 2)).toBe(true);
  });

  it('retorna lista vazia quando não há tarefas restantes', () => {
    expect(
      distribuirTarefas({
        tarefasRestantes: 0,
        dataInicio: '2026-11-24',
        prazo: '2026-12-05',
        diasAtivos: [0, 1, 2, 3, 4, 5, 6],
      }),
    ).toEqual([]);
  });

  it('lança PRAZO_INVALIDO quando o prazo é anterior à data de início', () => {
    expect(() =>
      distribuirTarefas({
        tarefasRestantes: 6,
        dataInicio: '2026-11-24',
        prazo: '2026-11-23',
        diasAtivos: [0, 1, 2, 3, 4, 5, 6],
      }),
    ).toThrow('PRAZO_INVALIDO');
  });

  it('mantém o total exato de tarefas mesmo quando a divisão não é exata', () => {
    const resultado = distribuirTarefas({
      tarefasRestantes: 5,
      dataInicio: '2026-11-24',
      prazo: '2026-11-25',
      diasAtivos: [0, 1, 2, 3, 4, 5, 6],
    });

    const totalAlocado = resultado.reduce(
      (soma, item) => soma + item.quantidade,
      0,
    );
    expect(totalAlocado).toBe(5);
  });

  it('distribui o resto nos primeiros dias: 25 tarefas em 12 dias ativos (3 no primeiro, 2 nos outros 11)', () => {
    const resultado = distribuirTarefas({
      tarefasRestantes: 25,
      dataInicio: '2026-11-24',
      prazo: '2026-12-05',
      diasAtivos: [0, 1, 2, 3, 4, 5, 6],
    });

    expect(resultado.map((dia) => dia.quantidade)).toEqual([
      3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
    ]);
  });

  it('distribui o resto nos primeiros dias: 18 tarefas em 8 dias ativos ([3, 3, 2, 2, 2, 2, 2, 2])', () => {
    const resultado = distribuirTarefas({
      tarefasRestantes: 18,
      dataInicio: '2026-11-24',
      prazo: '2026-12-01',
      diasAtivos: [0, 1, 2, 3, 4, 5, 6],
    });

    expect(resultado.map((dia) => dia.quantidade)).toEqual([
      3, 3, 2, 2, 2, 2, 2, 2,
    ]);
  });

  it('distribui 10 tarefas de segunda 23/11/2026 a sexta 27/11/2026 em dias úteis [1,2,3,4,5] (2 por dia)', () => {
    const resultado = distribuirTarefas({
      tarefasRestantes: 10,
      dataInicio: '2026-11-23',
      prazo: '2026-11-27',
      diasAtivos: [1, 2, 3, 4, 5],
    });

    expect(resultado).toEqual([
      { data: '2026-11-23', quantidade: 2 },
      { data: '2026-11-24', quantidade: 2 },
      { data: '2026-11-25', quantidade: 2 },
      { data: '2026-11-26', quantidade: 2 },
      { data: '2026-11-27', quantidade: 2 },
    ]);
  });

  it('distribui 10 tarefas de 23/11/2026 a 06/12/2026 apenas em terça e quinta [2, 4]', () => {
    const resultado = distribuirTarefas({
      tarefasRestantes: 10,
      dataInicio: '2026-11-23',
      prazo: '2026-12-06',
      diasAtivos: [2, 4],
    });

    expect(resultado).toEqual([
      { data: '2026-11-24', quantidade: 3 },
      { data: '2026-11-26', quantidade: 3 },
      { data: '2026-12-01', quantidade: 2 },
      { data: '2026-12-03', quantidade: 2 },
    ]);
  });

  it('concentra 5 tarefas em 1 único dia ativo disponível', () => {
    const resultado = distribuirTarefas({
      tarefasRestantes: 5,
      dataInicio: '2026-11-23',
      prazo: '2026-11-27',
      diasAtivos: [3],
    });

    expect(resultado).toEqual([{ data: '2026-11-25', quantidade: 5 }]);
  });

  it('lança SEM_DIAS_DISPONIVEIS quando nenhum dia ativo cai no intervalo', () => {
    expect(() =>
      distribuirTarefas({
        tarefasRestantes: 5,
        dataInicio: '2026-11-23',
        prazo: '2026-11-27',
        diasAtivos: [0, 6],
      }),
    ).toThrow('SEM_DIAS_DISPONIVEIS');
  });

  it('lança SEM_DIAS_DISPONIVEIS quando nenhum dia ativo está marcado', () => {
    expect(() =>
      distribuirTarefas({
        tarefasRestantes: 5,
        dataInicio: '2026-11-23',
        prazo: '2026-11-27',
        diasAtivos: [],
      }),
    ).toThrow('SEM_DIAS_DISPONIVEIS');
  });
});
