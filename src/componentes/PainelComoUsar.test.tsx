import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PainelComoUsar } from './PainelComoUsar';

function temAlvoMinimo44px(elemento: HTMLElement): boolean {
  return (
    elemento.classList.contains('h-11') ||
    elemento.classList.contains('min-h-[44px]')
  );
}

function CenarioComoUsar({
  modoExemplo = false,
  aoEntrarModoExemplo = vi.fn(),
  aoResetarModoExemplo = vi.fn(),
  aoSairModoExemplo = vi.fn(),
}: {
  readonly modoExemplo?: boolean;
  readonly aoEntrarModoExemplo?: () => void;
  readonly aoResetarModoExemplo?: () => void;
  readonly aoSairModoExemplo?: () => void;
}) {
  const [aberto, setAberto] = useState(false);

  return (
    <div className="relative">
      <button type="button" onClick={() => setAberto(true)}>
        Como usar
      </button>
      {aberto && (
        <PainelComoUsar
          modoExemplo={modoExemplo}
          aoEntrarModoExemplo={aoEntrarModoExemplo}
          aoResetarModoExemplo={aoResetarModoExemplo}
          aoSairModoExemplo={aoSairModoExemplo}
          aoFechar={() => setAberto(false)}
        />
      )}
    </div>
  );
}

describe('PainelComoUsar (#62)', () => {
  it('abre com foco inicial, lista o roteiro em 5 passos e devolve o foco ao gatilho ao fechar com Escape', async () => {
    const user = userEvent.setup();
    render(<CenarioComoUsar />);

    const gatilho = screen.getByRole('button', { name: /Como usar/i });
    await user.click(gatilho);

    const painel = screen.getByRole('complementary', { name: /Como usar/i });
    expect(painel.querySelector('.overflow-x-hidden')).not.toBeNull();
    expect(document.activeElement).toBe(
      within(painel).getByRole('button', { name: /Fechar guia Como usar/i }),
    );

    const listaPassos = within(painel).getByRole('list', {
      name: /Roteiro rápido/i,
    });
    const itens = within(listaPassos).getAllByRole('listitem');
    expect(itens).toHaveLength(5);
    expect(painel.textContent).toMatch(/Mapa e hierarquia/i);
    expect(painel.textContent).toMatch(/Bloqueios e encadeamento/i);
    expect(painel.textContent).toMatch(/Semana/i);
    expect(painel.textContent).toMatch(/Hoje/i);
    expect(painel.textContent).toMatch(/Resumo e Ajustes/i);

    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('complementary', { name: /Como usar/i }),
    ).toBeNull();
    expect(document.activeElement).toBe(gatilho);
  });

  it('mostra Explorar mapa de exemplo quando fora do modo exemplo e aciona entrada ao clicar', async () => {
    const user = userEvent.setup();
    const aoEntrar = vi.fn();
    render(<CenarioComoUsar modoExemplo={false} aoEntrarModoExemplo={aoEntrar} />);

    await user.click(screen.getByRole('button', { name: /Como usar/i }));
    const painel = screen.getByRole('complementary', { name: /Como usar/i });

    const botaoExplorar = within(painel).getByRole('button', {
      name: /Explorar mapa de exemplo/i,
    });
    expect(temAlvoMinimo44px(botaoExplorar)).toBe(true);
    expect(
      within(painel).queryByRole('button', { name: /Resetar exemplo/i }),
    ).toBeNull();
    expect(
      within(painel).queryByRole('button', { name: /Sair do exemplo/i }),
    ).toBeNull();

    await user.click(botaoExplorar);
    expect(aoEntrar).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole('complementary', { name: /Como usar/i }),
    ).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: /Como usar/i }),
    );
  });

  it('mostra Resetar exemplo e Sair do exemplo quando o modo exemplo está ativo', async () => {
    const user = userEvent.setup();
    const aoResetar = vi.fn();
    const aoSair = vi.fn();
    render(
      <CenarioComoUsar
        modoExemplo
        aoResetarModoExemplo={aoResetar}
        aoSairModoExemplo={aoSair}
      />,
    );

    const gatilho = screen.getByRole('button', { name: /Como usar/i });
    await user.click(gatilho);
    const painel = screen.getByRole('complementary', { name: /Como usar/i });

    expect(
      within(painel).queryByRole('button', { name: /Explorar mapa de exemplo/i }),
    ).toBeNull();

    const botaoResetar = within(painel).getByRole('button', {
      name: /Resetar exemplo/i,
    });
    const botaoSair = within(painel).getByRole('button', {
      name: /Sair do exemplo/i,
    });
    expect(temAlvoMinimo44px(botaoResetar)).toBe(true);
    expect(temAlvoMinimo44px(botaoSair)).toBe(true);

    await user.click(botaoResetar);
    expect(aoResetar).toHaveBeenCalledTimes(1);

    await user.click(gatilho);
    await user.click(screen.getByRole('button', { name: /Sair do exemplo/i }));
    expect(aoSair).toHaveBeenCalledTimes(1);
  });
});
