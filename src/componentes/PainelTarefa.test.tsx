import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Objetivo, Tarefa } from '../dominio/tipos';
import { PainelTarefa } from './PainelTarefa';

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
    nomeUnidade: 'Tarefa',
    primeiraUnidade: 1,
    ultimaUnidade: 2,
    tarefasPorUnidade: 1,
    prazo: '2026-12-10',
    diasAtivos: [1, 2, 3, 4, 5],
    status: 'ativo',
    criadoEm: '2026-11-28T10:00:00.000Z',
  };
}

function criarTarefa(parcial: Partial<Tarefa> = {}): Tarefa {
  return {
    id: 'tar-1',
    objetivoId: null,
    unidade: null,
    parte: null,
    titulo: 'Nova tarefa',
    dataPlanejada: null,
    status: 'pendente',
    concluidaEm: null,
    ...parcial,
  };
}

describe('PainelTarefa (T26)', () => {
  it('foca o campo de título ao abrir, valida título vazio e salva título + vínculo pelo teclado', async () => {
    const user = userEvent.setup();
    const objetivos = [
      criarObjetivo('obj-a', 'Objetivo A'),
      criarObjetivo('obj-b', 'Objetivo B'),
    ];
    const aoEditarTitulo = vi.fn();
    const aoConectar = vi.fn().mockReturnValue({ ok: true as const });
    const aoFechar = vi.fn();

    render(
      <PainelTarefa
        tarefa={criarTarefa()}
        objetivo={null}
        objetivos={objetivos}
        aoEditarTitulo={aoEditarTitulo}
        aoConectar={aoConectar}
        aoDesconectar={vi.fn().mockReturnValue({ ok: true as const })}
        aoConcluir={vi.fn()}
        aoReabrir={vi.fn()}
        aoFechar={aoFechar}
      />,
    );

    const campoTitulo = screen.getByLabelText(/Título da tarefa/i);
    expect(document.activeElement).toBe(campoTitulo);

    await user.clear(campoTitulo);
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/título/i);
    expect(aoEditarTitulo).not.toHaveBeenCalled();

    await user.type(campoTitulo, 'Revisar contrato');
    await user.selectOptions(screen.getByLabelText(/^Objetivo$/i), 'obj-a');
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));

    expect(aoConectar).toHaveBeenCalledWith('tar-1', 'obj-a');
    expect(aoEditarTitulo).toHaveBeenCalledWith('tar-1', 'Revisar contrato');
    expect(screen.getByRole('status').textContent).toMatch(/Distribuir/i);

    await user.keyboard('{Escape}');
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it('exibe erro claro e restaura o seletor quando a tentativa de desligar ou trocar objetivo de tarefa concluída é recusada', async () => {
    const user = userEvent.setup();
    const objetivoA = criarObjetivo('obj-a', 'Objetivo A');
    const objetivoB = criarObjetivo('obj-b', 'Objetivo B');
    const aoConectar = vi
      .fn()
      .mockReturnValue({ ok: false as const, motivo: 'TAREFA_CONCLUIDA' as const });
    const aoDesconectar = vi
      .fn()
      .mockReturnValue({ ok: false as const, motivo: 'TAREFA_CONCLUIDA' as const });

    render(
      <PainelTarefa
        tarefa={criarTarefa({
          objetivoId: 'obj-a',
          status: 'feita',
          concluidaEm: '2026-11-30T10:00:00.000Z',
        })}
        objetivo={objetivoA}
        objetivos={[objetivoA, objetivoB]}
        aoEditarTitulo={vi.fn()}
        aoConectar={aoConectar}
        aoDesconectar={aoDesconectar}
        aoConcluir={vi.fn()}
        aoReabrir={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    const selectObjetivo = screen.getByLabelText(
      /^Objetivo$/i,
    ) as HTMLSelectElement;

    // Tentar trocar para objetivo B via select
    await user.selectOptions(selectObjetivo, 'obj-b');
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));
    expect(aoConectar).toHaveBeenCalledWith('tar-1', 'obj-b');
    expect(screen.getByRole('alert').textContent).toMatch(
      /Reabra a tarefa antes de alterar ou desligar/i,
    );
    expect(selectObjetivo.value).toBe('obj-a');

    // Tentar desligar via select ("Solta")
    await user.selectOptions(selectObjetivo, '');
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));
    expect(aoDesconectar).toHaveBeenCalledWith('tar-1');
    expect(screen.getByRole('alert').textContent).toMatch(
      /Reabra a tarefa antes de alterar ou desligar/i,
    );
    expect(selectObjetivo.value).toBe('obj-a');
  });
});
