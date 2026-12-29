import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PreferenciaAnimacoes } from '../dominio/tipos';
import { PainelComoUsar, type RotaGuiaComoUsar } from './PainelComoUsar';

function temAlvoMinimo44px(elemento: HTMLElement): boolean {
  return (
    elemento.classList.contains('h-11') ||
    elemento.classList.contains('min-h-[44px]')
  );
}

function mockarMatchMedia(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

function CenarioComoUsar({
  modoExemplo = false,
  preferenciaAnimacoes = 'normal',
  aoEntrarModoExemplo = vi.fn(),
  aoResetarModoExemplo = vi.fn(),
  aoSairModoExemplo = vi.fn(),
  aoNavegarPara,
}: {
  readonly modoExemplo?: boolean;
  readonly preferenciaAnimacoes?: PreferenciaAnimacoes;
  readonly aoEntrarModoExemplo?: () => void;
  readonly aoResetarModoExemplo?: () => void;
  readonly aoSairModoExemplo?: () => void;
  readonly aoNavegarPara?: (rota: RotaGuiaComoUsar) => void;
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
          preferenciaAnimacoes={preferenciaAnimacoes}
          aoEntrarModoExemplo={aoEntrarModoExemplo}
          aoResetarModoExemplo={aoResetarModoExemplo}
          aoSairModoExemplo={aoSairModoExemplo}
          aoNavegarPara={aoNavegarPara}
          aoFechar={() => setAberto(false)}
        />
      )}
    </div>
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PainelComoUsar (#62, #67 e #98)', () => {
  it('abre com foco inicial, lista o roteiro em 7 passos cobrindo as novas features e devolve o foco ao gatilho ao fechar com Escape', async () => {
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
      name: /Roteiro rápido em 7 passos/i,
    });
    const itens = within(listaPassos).getAllByRole('listitem');
    expect(itens).toHaveLength(7);
    expect(painel.textContent).toMatch(/7 passos/i);

    // Títulos dos 7 passos
    expect(painel.textContent).toMatch(/Mapas e links entre mapas/i);
    expect(painel.textContent).toMatch(/Mapa, cores e modo Grafo/i);
    expect(painel.textContent).toMatch(/Bloqueios, seleção em lote e desfazer/i);
    expect(painel.textContent).toMatch(/Tags e filtros/i);
    expect(painel.textContent).toMatch(/Semana unificada/i);
    expect(painel.textContent).toMatch(/Hoje unificado/i);
    expect(painel.textContent).toMatch(/Resumo, Ajustes e tema/i);

    // Cobertura explícita das features adicionadas desde #67 (#98)
    expect(painel.textContent).toMatch(/Linkar mapa/i);
    expect(painel.textContent).toMatch(/trilha/i);
    expect(painel.textContent).toMatch(/Cards\s*\|\s*Grafo/i);
    expect(painel.textContent).toMatch(/Reorganizar grafo/i);
    expect(painel.textContent).toMatch(/Selecionar vários/i);
    expect(painel.textContent).toMatch(/Shift \+ arrastar/i);
    expect(painel.textContent).toMatch(/Ctrl\+Z/i);
    expect(painel.textContent).toMatch(/Ctrl\+Y/i);
    expect(painel.textContent).toMatch(/Automático, Claro ou Escuro/i);
    expect(painel.textContent).toMatch(/dock inferior/i);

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

  it('exibe uma demonstração visual acessível em cada um dos 7 passos sem depender de nomes do modo exemplo', async () => {
    const user = userEvent.setup();
    render(<CenarioComoUsar modoExemplo={false} />);

    await user.click(screen.getByRole('button', { name: /Como usar/i }));
    const painel = screen.getByRole('complementary', { name: /Como usar/i });

    expect(painel.textContent).not.toMatch(/Validar protótipo/i);
    expect(painel.textContent).not.toMatch(/Publicar primeira versão/i);
    expect(painel.textContent).not.toMatch(/Pesquisa e divulgação/i);
    expect(painel.textContent).not.toMatch(/Entrevistar primeiros usuários/i);

    const listaPassos = within(painel).getByRole('list', {
      name: /Roteiro rápido/i,
    });
    const itens = within(listaPassos).getAllByRole('listitem');
    expect(itens).toHaveLength(7);

    for (const item of itens) {
      const demonstracao = within(item).getByRole('img');
      expect(demonstracao.getAttribute('aria-label')).toBeTruthy();
      expect(demonstracao.getAttribute('data-animacao')).toBe('normal');
    }

    expect(
      within(painel).getByRole('img', { name: /múltiplos mapas.*Linkar mapa/i }),
    ).toBeTruthy();
    expect(
      within(painel).getByRole('img', { name: /Meta.*Objetivo.*Tarefa.*Grafo/i }),
    ).toBeTruthy();
    expect(
      within(painel).getByRole('img', {
        name: /bloqueio.*seleção em lote.*desfazer/i,
      }),
    ).toBeTruthy();
    expect(
      within(painel).getByRole('img', { name: /tags e filtros/i }),
    ).toBeTruthy();
    expect(
      within(painel).getByRole('img', { name: /Semana/i }),
    ).toBeTruthy();
    expect(
      within(painel).getByRole('img', { name: /Próxima melhor tarefa/i }),
    ).toBeTruthy();
    expect(
      within(painel).getByRole('img', { name: /Resumo.*Ajustes.*tema/i }),
    ).toBeTruthy();

    // Garante que não há cores hexadecimais hardcoded em atributos inline
    const elementosComStyle = painel.querySelectorAll('[style]');
    for (const elemento of elementosComStyle) {
      expect(elemento.getAttribute('style') ?? '').not.toMatch(/#[0-9a-f]{3,8}/i);
    }
  });

  it('respeita preferência de animações e prefers-reduced-motion nas demonstrações visuais', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <CenarioComoUsar preferenciaAnimacoes="desligada" />,
    );

    await user.click(screen.getByRole('button', { name: /Como usar/i }));
    let painel = screen.getByRole('complementary', { name: /Como usar/i });

    for (const demonstracao of within(painel).getAllByRole('img')) {
      expect(demonstracao.getAttribute('data-animacao')).toBe('desligada');
      expect(demonstracao.querySelector('[class*="animacao-demo-"]')).toBeNull();
    }

    unmount();
    mockarMatchMedia(true);

    render(<CenarioComoUsar preferenciaAnimacoes="normal" />);
    await user.click(screen.getByRole('button', { name: /Como usar/i }));
    painel = screen.getByRole('complementary', { name: /Como usar/i });

    for (const demonstracao of within(painel).getAllByRole('img')) {
      expect(demonstracao.getAttribute('data-animacao')).toBe('reduzida');
      expect(demonstracao.querySelector('[class*="animacao-demo-"]')).toBeNull();
    }
  });

  it('oferece atalhos diretos com alvo >= 44px em cada passo para navegar às telas e fecha o painel', async () => {
    const user = userEvent.setup();
    const aoNavegarPara = vi.fn();
    render(<CenarioComoUsar aoNavegarPara={aoNavegarPara} />);

    const gatilho = screen.getByRole('button', { name: /Como usar/i });
    const atalhosEsperados: ReadonlyArray<{
      readonly nome: RegExp;
      readonly rota: RotaGuiaComoUsar;
    }> = [
      { nome: /Abrir Mapas/i, rota: '/' },
      { nome: /Abrir Mapa$/i, rota: '/mapa' },
      { nome: /Conectar no Mapa/i, rota: '/mapa' },
      { nome: /Filtrar no Mapa/i, rota: '/mapa' },
      { nome: /Abrir Semana/i, rota: '/semana' },
      { nome: /Abrir Hoje/i, rota: '/hoje' },
      { nome: /Abrir Ajustes/i, rota: '/ajustes' },
    ];

    for (const { nome, rota } of atalhosEsperados) {
      await user.click(gatilho);
      const painel = screen.getByRole('complementary', { name: /Como usar/i });
      const botao = within(painel).getByRole('button', { name: nome });
      expect(temAlvoMinimo44px(botao)).toBe(true);

      await user.click(botao);
      expect(aoNavegarPara).toHaveBeenLastCalledWith(rota);
      expect(
        screen.queryByRole('complementary', { name: /Como usar/i }),
      ).toBeNull();
      expect(document.activeElement).toBe(gatilho);
    }

    expect(aoNavegarPara).toHaveBeenCalledTimes(atalhosEsperados.length);
  });
});
