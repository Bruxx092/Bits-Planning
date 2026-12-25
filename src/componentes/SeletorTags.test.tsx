import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { encontrarTagPorNome, validarNomeTag } from '../dominio/tags';
import type { CorCategoria, Tag } from '../dominio/tipos';
import type { ResultadoAtualizarTag, ResultadoCriarTag } from '../estado/contexto';
import { BarraFiltroTags, FiltroTagsPopover } from './BarraFiltroTags';
import { PainelLateral } from './PainelLateral';
import { SeletorTags } from './SeletorTags';

function HarnessSeletorTags({
  tagsIniciais = [],
  selecionadasIniciais = [],
  tagsHerdadas = [],
}: {
  readonly tagsIniciais?: readonly Tag[];
  readonly selecionadasIniciais?: readonly string[];
  readonly tagsHerdadas?: readonly Tag[];
}) {
  const [catalogo, setCatalogo] = useState<Tag[]>([...tagsIniciais]);
  const [selecionadas, setSelecionadas] = useState<string[]>([
    ...selecionadasIniciais,
  ]);

  function aoCriarTag(nome: string, cor: CorCategoria | null): ResultadoCriarTag {
    const validacao = validarNomeTag(nome);
    if (!validacao.ok) {
      return { ok: false, motivo: validacao.motivo };
    }
    const existente = encontrarTagPorNome(catalogo, validacao.nome);
    if (existente) {
      return { ok: true, tag: existente, criada: false };
    }
    const nova: Tag = {
      id: `tag-${catalogo.length + 1}`,
      nome: validacao.nome,
      cor,
    };
    setCatalogo((atual) => [...atual, nova]);
    return { ok: true, tag: nova, criada: true };
  }

  function aoAtualizarTag(
    tagId: string,
    nome: string,
    cor: CorCategoria | null,
  ): ResultadoAtualizarTag {
    const validacao = validarNomeTag(nome);
    if (!validacao.ok) {
      return { ok: false, motivo: validacao.motivo };
    }
    const atualizada: Tag = { id: tagId, nome: validacao.nome, cor };
    setCatalogo((atual) =>
      atual.map((item) => (item.id === tagId ? atualizada : item)),
    );
    return { ok: true, tag: atualizada };
  }

  function aoExcluirTag(tagId: string) {
    setCatalogo((atual) => atual.filter((item) => item.id !== tagId));
  }

  return (
    <SeletorTags
      idCampo="teste-tags"
      catalogoTags={catalogo}
      tagIdsSelecionadas={selecionadas}
      tagsHerdadas={tagsHerdadas}
      aoAlterarTagIds={(proximas) => setSelecionadas([...proximas])}
      aoCriarTag={aoCriarTag}
      aoAtualizarTag={aoAtualizarTag}
      aoExcluirTag={aoExcluirTag}
    />
  );
}

describe('SeletorTags e BarraFiltroTags (#71)', () => {
  it('cria nova tag com cor escolhida por teclado, aplica sugestão existente sem duplicar e remove tag', async () => {
    const user = userEvent.setup();
    render(
      <HarnessSeletorTags
        tagsIniciais={[{ id: 't1', nome: 'Produto', cor: 'indigo' }]}
        tagsHerdadas={[{ id: 't-herd', nome: 'Herdada', cor: 'esmeralda' }]}
      />,
    );

    expect(screen.getByText('Herdadas do objetivo:')).toBeTruthy();
    expect(screen.getByText('Herdada')).toBeTruthy();

    // Aplica tag existente por clique na sugestão
    await user.click(
      screen.getByRole('button', { name: 'Adicionar tag Produto' }),
    );
    expect(
      screen.getByRole('button', { name: 'Remover tag Produto' }),
    ).toBeTruthy();

    // Cria nova tag escolhendo cor Coral e clicando em Criar tag
    const input = screen.getByLabelText('Adicionar ou buscar tag');
    await user.type(input, 'Estudo');
    await user.click(
      screen.getByRole('button', { name: 'Cor da nova tag: Coral' }),
    );
    await user.click(screen.getByRole('button', { name: 'Criar tag' }));

    const botaoEstudo = screen.getByRole('button', {
      name: 'Remover tag Estudo',
    });
    expect(botaoEstudo).toBeTruthy();

    // Cria outra tag direto pelo teclado com Enter no campo
    await user.type(input, 'Leitura{Enter}');
    expect(
      screen.getByRole('button', { name: 'Remover tag Leitura' }),
    ).toBeTruthy();

    // Remove tag aplicada
    await user.click(botaoEstudo);
    expect(
      screen.queryByRole('button', { name: 'Remover tag Estudo' }),
    ).toBeNull();
    // E ela volta a aparecer como sugestão disponível
    expect(
      screen.getByRole('button', { name: 'Adicionar tag Estudo' }),
    ).toBeTruthy();
  });

  it('permite renomear, trocar cor e excluir tag no gerenciador do catálogo', async () => {
    const user = userEvent.setup();
    render(
      <HarnessSeletorTags
        tagsIniciais={[{ id: 't1', nome: 'Produto', cor: 'indigo' }]}
        selecionadasIniciais={['t1']}
      />,
    );

    await user.click(
      screen.getByRole('button', { name: /Gerenciar catálogo de tags/i }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Editar tag Produto' }),
    );

    const campoRenomear = screen.getByLabelText('Renomear tag Produto');
    await user.clear(campoRenomear);
    await user.type(campoRenomear, 'Entrega');
    await user.click(
      screen.getByRole('button', { name: 'Cor da tag Produto: Esmeralda' }),
    );
    await user.click(screen.getByRole('button', { name: 'Salvar tag' }));

    expect(
      screen.getByRole('button', { name: 'Remover tag Entrega' }),
    ).toBeTruthy();

    // Excluir com confirmação
    await user.click(
      screen.getByRole('button', { name: 'Excluir tag Entrega' }),
    );
    await user.click(screen.getByRole('button', { name: 'Excluir' }));

    expect(
      screen.queryByRole('button', { name: 'Remover tag Entrega' }),
    ).toBeNull();
  });

  it('BarraFiltroTags alterna seleção múltipla (aria-pressed) e limpa filtro', async () => {
    const user = userEvent.setup();
    function HarnessFiltro() {
      const [selecionadas, setSelecionadas] = useState<string[]>([]);
      const tags: Tag[] = [
        { id: 't1', nome: 'Produto', cor: 'indigo' },
        { id: 't2', nome: 'Estudo', cor: null },
      ];
      return (
        <BarraFiltroTags
          tags={tags}
          tagIdsSelecionadas={selecionadas}
          aoAlternarTag={(id) =>
            setSelecionadas((atual) =>
              atual.includes(id)
                ? atual.filter((item) => item !== id)
                : [...atual, id],
            )
          }
          aoLimparFiltro={() => setSelecionadas([])}
          resumoContagem={selecionadas.length > 0 ? '2 itens' : null}
        />
      );
    }

    render(<HarnessFiltro />);

    const btnProduto = screen.getByRole('button', { name: 'Produto' });
    const btnEstudo = screen.getByRole('button', { name: 'Estudo' });
    expect(btnProduto.getAttribute('aria-pressed')).toBe('false');

    await user.click(btnProduto);
    await user.click(btnEstudo);
    expect(btnProduto.getAttribute('aria-pressed')).toBe('true');
    expect(btnEstudo.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('2 itens')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Limpar filtro' }));
    expect(btnProduto.getAttribute('aria-pressed')).toBe('false');
    expect(btnEstudo.getAttribute('aria-pressed')).toBe('false');
  });

  it('FiltroTagsPopover abre popover integrado, permite seleção múltipla sem fechar e fecha com Escape devolvendo foco', async () => {
    const user = userEvent.setup();
    function HarnessPopover() {
      const [selecionadas, setSelecionadas] = useState<string[]>([]);
      const tags: Tag[] = [
        { id: 't1', nome: 'Produto', cor: 'indigo' },
        { id: 't2', nome: 'Estudo', cor: 'esmeralda' },
      ];
      return (
        <FiltroTagsPopover
          tags={tags}
          tagIdsSelecionadas={selecionadas}
          aoAlternarTag={(id) =>
            setSelecionadas((atual) =>
              atual.includes(id)
                ? atual.filter((item) => item !== id)
                : [...atual, id],
            )
          }
          aoLimparFiltro={() => setSelecionadas([])}
          resumoContagem={
            selecionadas.length > 0 ? `${selecionadas.length} itens` : null
          }
        />
      );
    }

    render(<HarnessPopover />);

    const gatilho = screen.getByRole('button', { name: /Tags/i });
    expect(gatilho.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('region', { name: 'Filtrar por tags' })).toBeNull();

    await user.click(gatilho);
    expect(gatilho.getAttribute('aria-expanded')).toBe('true');

    const popover = screen.getByRole('region', { name: 'Filtrar por tags' });
    await user.click(
      within(popover).getByRole('button', { name: 'Produto' }),
    );
    await user.click(within(popover).getByRole('button', { name: 'Estudo' }));
    expect(gatilho.textContent).toContain('2');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'Filtrar por tags' })).toBeNull();
    expect(document.activeElement).toBe(gatilho);
  });

  it('dentro de PainelLateral, Escape cancela edição e confirmação de exclusão de tag sem fechar o painel (#85)', async () => {
    const user = userEvent.setup();
    const aoFecharPainel = vi.fn();

    render(
      <PainelLateral
        ariaLabel="Detalhes de teste"
        titulo="Detalhes de teste"
        rotuloFechar="Fechar detalhes"
        aoFechar={aoFecharPainel}
      >
        <HarnessSeletorTags
          tagsIniciais={[{ id: 't1', nome: 'Produto', cor: 'indigo' }]}
          selecionadasIniciais={['t1']}
        />
      </PainelLateral>,
    );

    await user.click(
      screen.getByRole('button', { name: /Gerenciar catálogo de tags/i }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Editar tag Produto' }),
    );

    const campoRenomear = screen.getByLabelText('Renomear tag Produto');
    expect(document.activeElement).toBe(campoRenomear);

    await user.keyboard('{Escape}');
    expect(screen.queryByLabelText('Renomear tag Produto')).toBeNull();
    expect(aoFecharPainel).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Editar tag Produto' }),
    );

    await user.click(
      screen.getByRole('button', { name: 'Excluir tag Produto' }),
    );
    const botaoCancelarExclusao = screen.getByRole('button', {
      name: 'Cancelar',
    });
    expect(document.activeElement).toBe(botaoCancelarExclusao);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'Excluir' })).toBeNull();
    expect(aoFecharPainel).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Excluir tag Produto' }),
    );

    // Próximo Escape agora fecha o painel normalmente
    await user.keyboard('{Escape}');
    expect(aoFecharPainel).toHaveBeenCalledTimes(1);
  });

  it('Escape no FiltroTagsPopover aberto fecha apenas o popover antes de fechar PainelLateral (#85)', async () => {
    const user = userEvent.setup();
    const aoFecharPainel = vi.fn();

    render(
      <div>
        <FiltroTagsPopover
          tags={[{ id: 't1', nome: 'Produto', cor: 'indigo' }]}
          tagIdsSelecionadas={[]}
          aoAlternarTag={vi.fn()}
          aoLimparFiltro={vi.fn()}
        />
        <PainelLateral
          ariaLabel="Painel aberto"
          titulo="Painel aberto"
          rotuloFechar="Fechar painel aberto"
          aoFechar={aoFecharPainel}
        >
          <p>Conteúdo</p>
        </PainelLateral>
      </div>,
    );

    const gatilho = screen.getByRole('button', { name: /Tags/i });
    await user.click(gatilho);
    expect(
      screen.getByRole('region', { name: 'Filtrar por tags' }),
    ).toBeTruthy();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'Filtrar por tags' })).toBeNull();
    expect(aoFecharPainel).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(gatilho);

    await user.keyboard('{Escape}');
    expect(aoFecharPainel).toHaveBeenCalledTimes(1);
  });
});
