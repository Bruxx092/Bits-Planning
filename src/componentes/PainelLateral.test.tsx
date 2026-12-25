import { useRef, useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PainelLateral } from './PainelLateral';

function CenarioPainel({
  focarAoAbrir = true,
  usarFocoCustomizado = false,
  interceptarPrimeiroEscape = false,
}: {
  readonly focarAoAbrir?: boolean;
  readonly usarFocoCustomizado?: boolean;
  readonly interceptarPrimeiroEscape?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const [confirmando, setConfirmando] = useState(interceptarPrimeiroEscape);
  const refInput = useRef<HTMLInputElement>(null);

  return (
    <div>
      <button type="button" onClick={() => setAberto(true)}>
        Abrir painel
      </button>

      {aberto && (
        <PainelLateral
          ariaLabel="Painel de teste"
          titulo="Título do painel"
          rotuloFechar="Fechar painel de teste"
          focarAoAbrir={focarAoAbrir}
          refFocoInicial={usarFocoCustomizado ? refInput : undefined}
          aoPressionarEscape={() => {
            if (confirmando) {
              setConfirmando(false);
              return true;
            }
            return false;
          }}
          aoFechar={() => setAberto(false)}
        >
          <div className="p-5">
            <label htmlFor="campo-teste">Campo</label>
            <input ref={refInput} id="campo-teste" type="text" />
            {confirmando && <p>Confirmando ação</p>}
          </div>
        </PainelLateral>
      )}
    </div>
  );
}

describe('PainelLateral', () => {
  it('foca o alvo inicial ao abrir e devolve o foco ao gatilho ao fechar com Escape ou botão', async () => {
    const user = userEvent.setup();
    render(<CenarioPainel usarFocoCustomizado />);

    const botaoAbrir = screen.getByRole('button', { name: /Abrir painel/i });
    await user.click(botaoAbrir);

    expect(
      screen.getByRole('complementary', { name: /Painel de teste/i }),
    ).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText(/Campo/i));

    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('complementary', { name: /Painel de teste/i }),
    ).toBeNull();
    expect(document.activeElement).toBe(botaoAbrir);

    await user.click(botaoAbrir);
    await user.click(
      screen.getByRole('button', { name: /Fechar painel de teste/i }),
    );
    expect(document.activeElement).toBe(botaoAbrir);
  });

  it('foca o botão de fechar por padrão e respeita focarAoAbrir=false', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CenarioPainel />);

    const botaoAbrir = screen.getByRole('button', { name: /Abrir painel/i });
    await user.click(botaoAbrir);
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: /Fechar painel de teste/i }),
    );

    await user.keyboard('{Escape}');

    rerender(<CenarioPainel focarAoAbrir={false} />);
    await user.click(botaoAbrir);
    expect(document.activeElement).toBe(botaoAbrir);
  });

  it('permite interceptar Escape antes de fechar o painel (ex.: cancelar confirmação)', async () => {
    const user = userEvent.setup();
    render(<CenarioPainel interceptarPrimeiroEscape />);

    const botaoAbrir = screen.getByRole('button', { name: /Abrir painel/i });
    await user.click(botaoAbrir);
    expect(screen.getByText(/Confirmando ação/i)).toBeTruthy();

    // Primeiro Escape apenas cancela a confirmação interna
    await user.keyboard('{Escape}');
    expect(screen.queryByText(/Confirmando ação/i)).toBeNull();
    expect(
      screen.getByRole('complementary', { name: /Painel de teste/i }),
    ).toBeTruthy();

    // Segundo Escape fecha o painel e devolve foco
    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('complementary', { name: /Painel de teste/i }),
    ).toBeNull();
    expect(document.activeElement).toBe(botaoAbrir);
  });

  it('chama aoFechar sem erro quando não havia elemento anterior focado', async () => {
    const user = userEvent.setup();
    const aoFechar = vi.fn();

    render(
      <PainelLateral
        ariaLabel="Direto"
        titulo="Direto"
        rotuloFechar="Fechar direto"
        aoFechar={aoFechar}
      >
        <p>Conteúdo</p>
      </PainelLateral>,
    );

    await user.keyboard('{Escape}');
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it('fecha apenas o painel no topo ao pressionar Escape quando dois painéis estão abertos simultaneamente', async () => {
    const user = userEvent.setup();
    const aoFecharFundo = vi.fn();
    const aoFecharTopo = vi.fn();

    function DoisPaineis() {
      const [topoAberto, setTopoAberto] = useState(true);
      const [fundoAberto, setFundoAberto] = useState(true);

      return (
        <div>
          {fundoAberto && (
            <PainelLateral
              ariaLabel="Painel inferior"
              titulo="Inferior"
              rotuloFechar="Fechar inferior"
              aoFechar={() => {
                aoFecharFundo();
                setFundoAberto(false);
              }}
            >
              <p>Inferior</p>
            </PainelLateral>
          )}
          {topoAberto && (
            <PainelLateral
              ariaLabel="Painel superior"
              titulo="Superior"
              rotuloFechar="Fechar superior"
              aoFechar={() => {
                aoFecharTopo();
                setTopoAberto(false);
              }}
            >
              <p>Superior</p>
            </PainelLateral>
          )}
        </div>
      );
    }

    render(<DoisPaineis />);

    await user.keyboard('{Escape}');
    expect(aoFecharTopo).toHaveBeenCalledTimes(1);
    expect(aoFecharFundo).not.toHaveBeenCalled();
    expect(
      screen.getByRole('complementary', { name: /Painel inferior/i }),
    ).toBeTruthy();

    await user.keyboard('{Escape}');
    expect(aoFecharFundo).toHaveBeenCalledTimes(1);
  });

  it('mantém cabeçalho fixo (shrink-0) separado da área de rolagem isolada dentro do aside com overflow-clip (#85)', () => {
    render(
      <PainelLateral
        ariaLabel="Painel rolável"
        titulo="Título longo do painel"
        rotuloFechar="Fechar painel rolável"
        aoFechar={vi.fn()}
      >
        <div>
          <p>Conteúdo longo do painel</p>
        </div>
      </PainelLateral>,
    );

    const aside = screen.getByRole('complementary', {
      name: /Painel rolável/i,
    });
    expect(aside.classList.contains('flex')).toBe(true);
    expect(aside.classList.contains('flex-col')).toBe(true);
    expect(aside.classList.contains('overflow-clip')).toBe(true);

    const titulo = screen.getByRole('heading', {
      name: /Título longo do painel/i,
    });
    const botaoFechar = screen.getByRole('button', {
      name: /Fechar painel rolável/i,
    });
    const cabecalho = botaoFechar.parentElement as HTMLElement;
    expect(cabecalho).toBeTruthy();
    expect(cabecalho.contains(titulo)).toBe(true);
    expect(cabecalho.classList.contains('shrink-0')).toBe(true);
    expect(botaoFechar.classList.contains('shrink-0')).toBe(true);

    const conteudo = screen.getByText(/Conteúdo longo do painel/i);
    expect(cabecalho.contains(conteudo)).toBe(false);

    const areaRolagem = cabecalho.nextElementSibling as HTMLElement;
    expect(areaRolagem).toBeTruthy();
    expect(areaRolagem.contains(conteudo)).toBe(true);
    expect(areaRolagem.classList.contains('relative')).toBe(true);
    expect(areaRolagem.classList.contains('min-h-0')).toBe(true);
    expect(areaRolagem.classList.contains('flex-1')).toBe(true);
    expect(areaRolagem.classList.contains('overflow-y-auto')).toBe(true);
    expect(areaRolagem.classList.contains('overflow-x-hidden')).toBe(true);
    expect(areaRolagem.classList.contains('overscroll-contain')).toBe(true);
  });

  it('mantém a ordem da pilha de Escape mesmo quando o painel inferior re-renderiza com callback inline (#85)', async () => {
    const user = userEvent.setup();
    const aoFecharFundo = vi.fn();
    const aoFecharTopo = vi.fn();

    function DoisPaineisComRerender() {
      const [contador, setContador] = useState(0);
      const [topoAberto, setTopoAberto] = useState(true);
      const [fundoAberto, setFundoAberto] = useState(true);

      return (
        <div>
          <button type="button" onClick={() => setContador((c) => c + 1)}>
            Re-renderizar ({contador})
          </button>
          {fundoAberto && (
            <PainelLateral
              ariaLabel="Painel inferior"
              titulo="Inferior"
              rotuloFechar="Fechar inferior"
              aoFechar={() => {
                aoFecharFundo();
                setFundoAberto(false);
              }}
            >
              <p>Inferior {contador}</p>
            </PainelLateral>
          )}
          {topoAberto && (
            <PainelLateral
              ariaLabel="Painel superior"
              titulo="Superior"
              rotuloFechar="Fechar superior"
              aoFechar={() => {
                aoFecharTopo();
                setTopoAberto(false);
              }}
            >
              <p>Superior</p>
            </PainelLateral>
          )}
        </div>
      );
    }

    render(<DoisPaineisComRerender />);
    await user.click(screen.getByRole('button', { name: /Re-renderizar/i }));

    await user.keyboard('{Escape}');
    expect(aoFecharTopo).toHaveBeenCalledTimes(1);
    expect(aoFecharFundo).not.toHaveBeenCalled();
  });
});
