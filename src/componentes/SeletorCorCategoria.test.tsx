import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CORES_CATEGORIA, ROTULOS_COR_CATEGORIA } from '../dominio/cores';
import { SeletorCorCategoria } from './SeletorCorCategoria';

describe('SeletorCorCategoria (#72)', () => {
  it('renderiza Neutro e as 8 cores curadas com nomes acessíveis, alvos >= 44px e alterna seleção', async () => {
    const user = userEvent.setup();
    const aoAlterar = vi.fn();

    render(
      <SeletorCorCategoria
        nomeGrupo="teste-cor"
        valor="indigo"
        aoAlterar={aoAlterar}
      />,
    );

    expect(
      (screen.getByRole('radio', { name: /Índigo/i }) as HTMLInputElement)
        .checked,
    ).toBe(true);

    for (const cor of CORES_CATEGORIA) {
      const radio = screen.getByRole('radio', {
        name: new RegExp(ROTULOS_COR_CATEGORIA[cor], 'i'),
      });
      expect(radio.closest('label')?.className).toContain('min-h-[44px]');
    }

    const radioNeutro = screen.getByRole('radio', { name: /Neutro/i });
    expect(radioNeutro.closest('label')?.className).toContain('min-h-[44px]');

    await user.click(screen.getByRole('radio', { name: /Esmeralda/i }));
    expect(aoAlterar).toHaveBeenLastCalledWith('esmeralda');

    await user.click(radioNeutro);
    expect(aoAlterar).toHaveBeenLastCalledWith(null);
  });

  it('mostra a origem e o rótulo textual da cor herdada quando há meta principal', async () => {
    const user = userEvent.setup();
    const aoAlterar = vi.fn();

    render(
      <SeletorCorCategoria
        nomeGrupo="teste-cor-heranca"
        valor={null}
        herdaDe={{ titulo: 'Lançar projeto pessoal', cor: 'indigo' }}
        aoAlterar={aoAlterar}
      />,
    );

    const radioHerdar = screen.getByRole('radio', {
      name: /Herdar do pai/i,
    }) as HTMLInputElement;
    expect(radioHerdar.checked).toBe(true);
    expect(
      screen.getByText(/Herdando Índigo de Lançar projeto pessoal/i),
    ).toBeTruthy();

    await user.click(screen.getByRole('radio', { name: /Coral/i }));
    expect(aoAlterar).toHaveBeenCalledWith('coral');
  });
});
