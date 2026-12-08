import { describe, expect, it } from 'vitest';
import {
  adicionarDiasLocal,
  diaDaSemanaLocal,
  ehDataLocalValida,
  extrairDataLocal,
  formatarDataExibicao,
  formatarDataLocal,
  listarDatasNoIntervalo,
  TODOS_OS_DIAS,
} from './datas';

describe('datas locais', () => {
  it('formata uma data local como YYYY-MM-DD com zeros à esquerda', () => {
    const data = new Date(2026, 0, 5, 9, 15);
    expect(formatarDataLocal(data)).toBe('2026-01-05');
  });

  it('mantém o dia local mesmo após as 21h (evita virada de dia em UTC)', () => {
    const dataNoite = new Date(2026, 10, 24, 23, 30);
    expect(formatarDataLocal(dataNoite)).toBe('2026-11-24');
  });

  it('lista todas as datas no intervalo inclusivo atravessando virada de mês', () => {
    expect(listarDatasNoIntervalo('2026-11-29', '2026-12-02')).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);
  });

  it('retorna um único dia quando início e fim são iguais', () => {
    expect(listarDatasNoIntervalo('2026-11-24', '2026-11-24')).toEqual([
      '2026-11-24',
    ]);
  });

  it('retorna lista vazia quando o fim é anterior ao início', () => {
    expect(listarDatasNoIntervalo('2026-11-25', '2026-11-24')).toEqual([]);
  });

  it('formata DataLocal para exibição brasileira DD/MM/YYYY', () => {
    expect(formatarDataExibicao('2026-11-24')).toBe('24/11/2026');
    expect(formatarDataExibicao('2026-01-05')).toBe('05/01/2026');
  });

  it('retorna o dia da semana local (0 = domingo até 6 = sábado) sem depender de UTC', () => {
    expect(diaDaSemanaLocal('2026-11-22')).toBe(0); // domingo
    expect(diaDaSemanaLocal('2026-11-23')).toBe(1); // segunda
    expect(diaDaSemanaLocal('2026-11-24')).toBe(2); // terça
    expect(diaDaSemanaLocal('2026-11-26')).toBe(4); // quinta
    expect(diaDaSemanaLocal('2026-11-28')).toBe(6); // sábado
  });

  it('extrai DataLocal válida de strings YYYY-MM-DD ou ISO e retorna null para inválidas', () => {
    expect(extrairDataLocal('2026-11-24')).toBe('2026-11-24');
    expect(extrairDataLocal('  2026-11-24  ')).toBe('2026-11-24');
    const localMeioDia = new Date(2026, 10, 24, 12, 0, 0).toISOString();
    expect(extrairDataLocal(localMeioDia)).toBe('2026-11-24');
    expect(extrairDataLocal('')).toBeNull();
    expect(extrairDataLocal('data-invalida')).toBeNull();
    expect(TODOS_OS_DIAS).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('valida datas locais reais no formato YYYY-MM-DD rejeitando datas inexistentes', () => {
    expect(ehDataLocalValida('2026-12-04')).toBe(true);
    expect(ehDataLocalValida('2024-02-29')).toBe(true);
    expect(ehDataLocalValida('2026-02-29')).toBe(false);
    expect(ehDataLocalValida('2026-02-30')).toBe(false);
    expect(ehDataLocalValida('2026-13-01')).toBe(false);
    expect(ehDataLocalValida('04/12/2026')).toBe(false);
    expect(ehDataLocalValida('')).toBe(false);
  });

  it('soma e subtrai dias locais atravessando viradas de mês e ano', () => {
    expect(adicionarDiasLocal('2026-12-08', 0)).toBe('2026-12-08');
    expect(adicionarDiasLocal('2026-12-08', -1)).toBe('2026-12-07');
    expect(adicionarDiasLocal('2026-12-08', 5)).toBe('2026-12-13');
    expect(adicionarDiasLocal('2026-12-30', 5)).toBe('2027-01-04');
    expect(adicionarDiasLocal('2026-03-01', -1)).toBe('2026-02-28');
  });
});
