import { describe, expect, it } from 'vitest';
import { formatarFraseContribuicao } from './formatadoresHierarquia';

describe('formatarFraseContribuicao (#51)', () => {
  it('retorna null quando não há contribuições', () => {
    expect(formatarFraseContribuicao([])).toBeNull();
  });

  it('nomeia explicitamente o objetivo quando não há meta principal', () => {
    expect(
      formatarFraseContribuicao([
        {
          objetivoId: 'obj-1',
          titulo: 'Estudar SQL',
          percentual: 20,
          totalTarefas: 5,
          nivel: 0,
        },
      ]),
    ).toBe('Esta tarefa vale 20% de Estudar SQL');
  });

  it('nomeia explicitamente o objetivo e a meta principal na hierarquia', () => {
    expect(
      formatarFraseContribuicao([
        {
          objetivoId: 'obj-a',
          titulo: 'Objetivo A',
          percentual: 4.2,
          totalTarefas: 24,
          nivel: 0,
        },
        {
          objetivoId: 'carreira',
          titulo: 'Carreira',
          percentual: 2.5,
          totalTarefas: 40,
          nivel: 1,
        },
      ]),
    ).toBe('Esta tarefa vale 4,2% de Objetivo A e 2,5% da meta Carreira');
  });
});
