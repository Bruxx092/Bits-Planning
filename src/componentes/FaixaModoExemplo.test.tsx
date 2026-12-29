import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { FaixaModoExemplo } from './FaixaModoExemplo';

function temAlvoMinimo44px(elemento: HTMLElement): boolean {
  return (
    elemento.classList.contains('h-11') ||
    elemento.classList.contains('min-h-[44px]')
  );
}

function renderizarNaRota(rota: string) {
  const aoResetar = vi.fn();
  const aoSair = vi.fn();

  render(
    <MemoryRouter initialEntries={[rota]}>
      <FaixaModoExemplo aoResetar={aoResetar} aoSair={aoSair} />
    </MemoryRouter>,
  );

  return { aoResetar, aoSair };
}

describe('FaixaModoExemplo (#62)', () => {
  it('exibe a caixa de dicas aberta por padrão adaptada para cada tela e permite ocultar/mostrar', async () => {
    const user = userEvent.setup();
    renderizarNaRota('/mapa/exemplo-mapa-principal');

    const regiao = screen.getByRole('region', { name: /Modo exemplo/i });
    expect(regiao.textContent).toMatch(/No Mapa, experimente:/i);
    expect(regiao.textContent).toMatch(/Organizar tarefas/i);
    expect(regiao.textContent).toMatch(/Grafo/i);
    expect(regiao.textContent).toMatch(/Linkar mapa/i);
    expect(regiao.textContent).toMatch(/Selecionar vários/i);
    expect(regiao.textContent).toMatch(/Ctrl\+Z/i);
    expect(regiao.textContent).toMatch(/tarefa solta/i);

    const botaoDicas = screen.getByRole('button', { name: /Ocultar dicas/i });
    expect(temAlvoMinimo44px(botaoDicas)).toBe(true);
    expect(botaoDicas.getAttribute('aria-expanded')).toBe('true');

    await user.click(botaoDicas);
    expect(regiao.textContent).not.toMatch(/No Mapa, experimente:/i);

    const botaoMostrar = screen.getByRole('button', { name: /Mostrar dicas/i });
    expect(temAlvoMinimo44px(botaoMostrar)).toBe(true);
    expect(botaoMostrar.getAttribute('aria-expanded')).toBe('false');

    await user.click(botaoMostrar);
    expect(regiao.textContent).toMatch(/No Mapa, experimente:/i);
  });

  it('mostra lembretes específicos nas rotas Menu Inicial, Semana, Hoje e Ajustes', () => {
    const { unmount: unmountInicio } = render(
      <MemoryRouter initialEntries={['/']}>
        <FaixaModoExemplo aoResetar={vi.fn()} aoSair={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/No Menu Inicial, experimente:/i)).toBeTruthy();
    expect(screen.getByText(/submapa vinculado/i)).toBeTruthy();
    unmountInicio();
    const { unmount: unmountSemana } = render(
      <MemoryRouter initialEntries={['/semana']}>
        <FaixaModoExemplo aoResetar={vi.fn()} aoSair={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Na Semana, experimente:/i)).toBeTruthy();
    expect(screen.getByText(/visão unificada/i)).toBeTruthy();
    expect(screen.getByText(/carga diária/i)).toBeTruthy();
    unmountSemana();

    const { unmount: unmountHoje } = render(
      <MemoryRouter initialEntries={['/hoje']}>
        <FaixaModoExemplo aoResetar={vi.fn()} aoSair={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Em Hoje, experimente:/i)).toBeTruthy();
    expect(screen.getByText(/visão unificada/i)).toBeTruthy();
    expect(screen.getByText(/replanejamento/i)).toBeTruthy();
    unmountHoje();

    render(
      <MemoryRouter initialEntries={['/ajustes']}>
        <FaixaModoExemplo aoResetar={vi.fn()} aoSair={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Em Ajustes, experimente:/i)).toBeTruthy();
    expect(screen.getByText(/tema/i)).toBeTruthy();
    expect(screen.getByText(/sobrecarga/i)).toBeTruthy();
  });

  it('inicia com a caixa de dicas recolhida no mobile (< md) e abre sob demanda ao tocar em Dicas (#64)', async () => {
    const user = userEvent.setup();
    const matchMediaOriginal = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(max-width: 767px)',
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    try {
      renderizarNaRota('/mapa/exemplo-mapa-principal');

      const regiao = screen.getByRole('region', { name: /Modo exemplo/i });
      expect(regiao.textContent).not.toMatch(/No Mapa, experimente:/i);

      const botaoDicas = screen.getByRole('button', { name: /Dicas/i });
      expect(temAlvoMinimo44px(botaoDicas)).toBe(true);
      expect(botaoDicas.getAttribute('aria-expanded')).toBe('false');

      await user.click(botaoDicas);
      expect(regiao.textContent).toMatch(/No Mapa, experimente:/i);
      expect(botaoDicas.getAttribute('aria-expanded')).toBe('true');

      await user.click(botaoDicas);
      expect(regiao.textContent).not.toMatch(/No Mapa, experimente:/i);
    } finally {
      window.matchMedia = matchMediaOriginal;
    }
  });

  it('aciona resetar e sair com botões >= 44px', async () => {
    const user = userEvent.setup();
    const { aoResetar, aoSair } = renderizarNaRota('/');

    const botaoResetar = screen.getByRole('button', {
      name: /Resetar exemplo/i,
    });
    const botaoSair = screen.getByRole('button', { name: /Sair do exemplo/i });
    expect(temAlvoMinimo44px(botaoResetar)).toBe(true);
    expect(temAlvoMinimo44px(botaoSair)).toBe(true);

    await user.click(botaoResetar);
    await user.click(botaoSair);
    expect(aoResetar).toHaveBeenCalledTimes(1);
    expect(aoSair).toHaveBeenCalledTimes(1);
  });
});
