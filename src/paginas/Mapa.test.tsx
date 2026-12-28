import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { ambiente } from '../config/ambiente';
import { formatarDataExibicao, formatarDataLocal } from '../dominio/datas';

function dataDaquiADias(dias: number): string {
  const agora = new Date();
  return formatarDataLocal(
    new Date(
      agora.getFullYear(),
      agora.getMonth(),
      agora.getDate() + dias,
      12,
    ),
  );
}

function lerMapaPrincipalSalvo() {
  const estado = JSON.parse(
    window.localStorage.getItem(ambiente.storageKey) ?? '{}',
  );
  return estado.mapas?.[0] ?? estado;
}

describe('Fluxo ponta a ponta no Mapa (T02)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/mapa/mapa-principal';
  });

  it('cria objetivo com 24 tarefas em 12 dias, conclui 1 tarefa em 1 clique (4%) e persiste ao recarregar', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo12Dias = dataDaquiADias(11);

    const { unmount } = render(<App />);

    expect(screen.getByText(/Nenhum objetivo ainda/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Novo objetivo/i }));

    await user.type(
      screen.getByLabelText(/Título do objetivo/i),
      'Fundamentos de Arquitetura',
    );
    const campoQuantidade = screen.getByLabelText(/Quantidade de tarefas/i);
    await user.clear(campoQuantidade);
    await user.type(campoQuantidade, '24');

    const campoPrazo = screen.getByLabelText(/Prazo/i);
    await user.clear(campoPrazo);
    await user.type(campoPrazo, prazo12Dias);

    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    expect(screen.getByText('Fundamentos de Arquitetura')).toBeTruthy();
    expect(screen.getByText('0%')).toBeTruthy();
    expect(screen.getByText('Tarefa 1')).toBeTruthy();
    expect(screen.getByText('Tarefa 24')).toBeTruthy();
    expect(document.querySelectorAll('.react-flow__node')).toHaveLength(25);

    const hojeExibicao = formatarDataExibicao(hoje);
    expect(screen.getAllByText(hojeExibicao)).toHaveLength(2);

    // fireEvent evita mousedown com view=null do user-event que quebra o d3-drag no jsdom
    fireEvent.click(screen.getByRole('button', { name: /Tarefa 1\b/i }));

    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    expect(within(painelTarefa).getByText('Tarefa 1')).toBeTruthy();

    await user.click(
      within(painelTarefa).getByRole('button', { name: /Concluir tarefa/i }),
    );

    expect(screen.getByText('4%')).toBeTruthy();
    expect(screen.getAllByText('Concluída').length).toBeGreaterThanOrEqual(1);

    const salvoBruto = window.localStorage.getItem(ambiente.storageKey);
    expect(salvoBruto).not.toBeNull();
    const salvo = JSON.parse(salvoBruto ?? '{}');
    expect(salvo.versao).toBe(1);
    expect(salvo.mapas[0].objetivos).toHaveLength(1);
    expect(salvo.mapas[0].tarefas).toHaveLength(24);
    expect(salvo.nodes).toBeUndefined();
    expect(salvo.edges).toBeUndefined();
    expect(Object.keys(salvo.mapas[0].mapa.posicoes)).toHaveLength(25);

    unmount();
    render(<App />);

    expect(screen.getByText('Fundamentos de Arquitetura')).toBeTruthy();
    expect(screen.getByText('4%')).toBeTruthy();
    expect(screen.getAllByText('Concluída').length).toBeGreaterThanOrEqual(1);
  });

  it('reorganiza posições personalizadas ao clicar em Organizar tarefas', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Objetivo de teste',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-24T12:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa 1',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: {
          posicoes: {
            'obj:obj-1': { x: 999, y: 777 },
            'tar:tar-1': { x: 1200, y: 888 },
          },
        },
        configuracoes: {
          limiteDiarioTarefas: 6,
        },
      }),
    );

    render(<App />);

    await user.click(
      screen.getByRole('button', { name: /Organizar tarefas/i }),
    );

    const salvo = lerMapaPrincipalSalvo();
    expect(salvo.mapa.posicoes).toEqual({
      'obj:obj-1': { x: 0, y: 0 },
      'tar:tar-1': { x: 320, y: 94 },
    });
  });

  it('cria objetivo por intervalo de unidades (Capítulos 4 a 27) com 1 e 2 tarefas por unidade no Mapa', async () => {
    const user = userEvent.setup();
    const prazo12Dias = dataDaquiADias(11);

    const { unmount } = render(<App />);

    await user.click(screen.getByRole('button', { name: /Novo objetivo/i }));
    await user.type(
      screen.getByLabelText(/Título do objetivo/i),
      'Arquitetura de Software',
    );
    await user.click(screen.getByLabelText(/Por intervalo de unidades/i));

    const campoPrimeira = screen.getByLabelText(/Primeira unidade/i);
    await user.clear(campoPrimeira);
    await user.type(campoPrimeira, '4');

    const campoUltima = screen.getByLabelText(/Última unidade/i);
    await user.clear(campoUltima);
    await user.type(campoUltima, '27');

    const campoPrazo = screen.getByLabelText(/Prazo/i);
    await user.clear(campoPrazo);
    await user.type(campoPrazo, prazo12Dias);

    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    expect(screen.getByText('Arquitetura de Software')).toBeTruthy();
    expect(screen.getByText('0/24 tarefas')).toBeTruthy();
    expect(screen.getByText('Capítulo 4')).toBeTruthy();
    expect(screen.getByText('Capítulo 27')).toBeTruthy();
    expect(document.querySelectorAll('.react-flow__node')).toHaveLength(25);

    unmount();
    window.localStorage.clear();

    render(<App />);

    await user.click(screen.getByRole('button', { name: /Novo objetivo/i }));
    await user.type(
      screen.getByLabelText(/Título do objetivo/i),
      'Leitura Aprofundada',
    );
    await user.click(screen.getByLabelText(/Por intervalo de unidades/i));

    const primeira2 = screen.getByLabelText(/Primeira unidade/i);
    await user.clear(primeira2);
    await user.type(primeira2, '4');

    const ultima2 = screen.getByLabelText(/Última unidade/i);
    await user.clear(ultima2);
    await user.type(ultima2, '27');

    const tarefasPorUnidade2 = screen.getByLabelText(/Tarefas por unidade/i);
    await user.clear(tarefasPorUnidade2);
    await user.type(tarefasPorUnidade2, '2');

    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    expect(screen.getByText('0/48 tarefas')).toBeTruthy();
    expect(screen.getByText('Capítulo 4 (parte 1/2)')).toBeTruthy();
    expect(screen.getByText('Capítulo 4 (parte 2/2)')).toBeTruthy();
    expect(screen.getByText('Capítulo 27 (parte 2/2)')).toBeTruthy();
    expect(document.querySelectorAll('.react-flow__node')).toHaveLength(49);
  });

  it('cria objetivo sem tarefas iniciais (modo livre) exibindo 0% (0/0) sem quebrar o Mapa', async () => {
    const user = userEvent.setup();

    render(<App />);

    await user.click(screen.getByRole('button', { name: /Novo objetivo/i }));
    await user.type(
      screen.getByLabelText(/Título do objetivo/i),
      'Meta Livre de Carreira',
    );
    await user.click(screen.getByLabelText(/Sem tarefas iniciais/i));
    await user.click(screen.getByRole('button', { name: /Criar objetivo/i }));

    expect(screen.getByText('Meta Livre de Carreira')).toBeTruthy();
    expect(screen.getByText('0%')).toBeTruthy();
    expect(screen.getByText('0/0 tarefas')).toBeTruthy();
    expect(document.querySelectorAll('.react-flow__node')).toHaveLength(1);

    await user.click(
      screen.getByRole('button', { name: /Organizar tarefas/i }),
    );

    const salvo = lerMapaPrincipalSalvo();
    expect(salvo.objetivos[0]).toMatchObject({
      titulo: 'Meta Livre de Carreira',
      nomeUnidade: null,
      primeiraUnidade: null,
      ultimaUnidade: null,
    });
    expect(salvo.tarefas).toEqual([]);
  });
});

describe('Gerenciar objetivos no Mapa (T08)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/mapa/mapa-principal';
  });

  it('abre PainelObjetivo ao clicar no objetivo, edita título/prazo/dias sem sobrescrever dataPlanejada das tarefas e sugere Distribuir', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazoOriginal = dataDaquiADias(5);
    const prazoNovo = dataDaquiADias(15);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Estudar TypeScript',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: prazoOriginal,
            diasAtivos: [1, 2, 3, 4, 5],
            status: 'ativo',
            criadoEm: '2026-11-28T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa 1',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-2',
            objetivoId: 'obj-1',
            unidade: 2,
            parte: 1,
            titulo: 'Tarefa 2',
            dataPlanejada: prazoOriginal,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: {
          posicoes: {
            'obj:obj-1': { x: 0, y: 0 },
            'tar:tar-1': { x: 320, y: 0 },
            'tar:tar-2': { x: 540, y: 0 },
          },
        },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    fireEvent.click(
      screen.getByRole('button', { name: /Estudar TypeScript/i }),
    );

    const painel = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    const campoTitulo = within(painel).getByLabelText(/Título do objetivo/i);
    await user.clear(campoTitulo);
    await user.type(campoTitulo, 'TypeScript Estrito');

    const campoPrazo = within(painel).getByLabelText(/Prazo/i);
    await user.clear(campoPrazo);
    await user.type(campoPrazo, prazoNovo);

    await user.click(within(painel).getByRole('checkbox', { name: /Sábado/i }));
    await user.click(
      within(painel).getByRole('button', { name: /Salvar alterações/i }),
    );

    expect(within(painel).getByRole('status').textContent).toMatch(
      /Distribuir/i,
    );
    expect(screen.getByText('TypeScript Estrito')).toBeTruthy();

    const salvo = lerMapaPrincipalSalvo();
    expect(salvo.objetivos[0]).toMatchObject({
      titulo: 'TypeScript Estrito',
      prazo: prazoNovo,
      diasAtivos: [1, 2, 3, 4, 5, 6],
    });
    expect(
      salvo.tarefas.map((t: { dataPlanejada: string }) => t.dataPlanejada),
    ).toEqual([hoje, prazoOriginal]);
  });

  it('pausa objetivo atenuando no Mapa e ocultando suas tarefas em Hoje, e retoma restaurando normalmente', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Projeto Pessoal',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-28T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Escrever testes',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Projeto Pessoal/i }));
    const painel = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    await user.click(
      within(painel).getByRole('button', { name: /Pausar objetivo/i }),
    );

    const botaoNoObjetivo = screen.getByRole('button', {
      name: /Projeto Pessoal/i,
    });
    expect(botaoNoObjetivo.getAttribute('data-status')).toBe('pausado');
    expect(within(botaoNoObjetivo).getByText('Pausado')).toBeTruthy();

    // Ir para Hoje: tarefa do objetivo pausado não aparece
    const nav = screen.getByRole('navigation', {
      name: /Navegação principal/i,
    });
    await user.click(within(nav).getByRole('link', { name: /Hoje/i }));
    expect(screen.queryByText('Escrever testes')).toBeNull();
    expect(screen.getByText(/Nenhuma tarefa planejada para hoje/i)).toBeTruthy();

    // Voltar para o Mapa e retomar
    await user.click(within(nav).getByRole('link', { name: /^Mapa$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Projeto Pessoal/i }));
    const painelReaberto = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    await user.click(
      within(painelReaberto).getByRole('button', { name: /Retomar objetivo/i }),
    );

    expect(
      screen
        .getByRole('button', { name: /Projeto Pessoal/i })
        .getAttribute('data-status'),
    ).toBe('ativo');

    await user.click(within(nav).getByRole('link', { name: /Hoje/i }));
    const listaHoje = screen.getByRole('list', { name: /Tarefas de hoje/i });
    expect(within(listaHoje).getByText('Escrever testes')).toBeTruthy();
  });

  it('permite concluir manualmente e excluir com confirmação limpando tarefas e posições no storage', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Objetivo Temporário',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-28T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa 1',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-2',
            objetivoId: 'obj-1',
            unidade: 2,
            parte: 1,
            titulo: 'Tarefa 2',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: {
          posicoes: {
            'obj:obj-1': { x: 10, y: 20 },
            'tar:tar-1': { x: 320, y: 0 },
            'tar:tar-2': { x: 320, y: 90 },
          },
        },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    fireEvent.click(
      screen.getByRole('button', { name: /Objetivo Temporário/i }),
    );
    const painel = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });

    // Concluir manualmente fecha as tarefas pendentes e leva o objetivo a 100%
    await user.click(
      within(painel).getByRole('button', { name: /Concluir objetivo/i }),
    );
    const botaoObjetivo = screen.getByRole('button', {
      name: /Objetivo Temporário/i,
    });
    expect(within(botaoObjetivo).getByText('Concluído')).toBeTruthy();
    expect(within(botaoObjetivo).getByText('2/2 tarefas')).toBeTruthy();
    expect(within(botaoObjetivo).getByText('100%')).toBeTruthy();
    expect(within(botaoObjetivo).getByText('0 tarefas restantes')).toBeTruthy();
    expect(within(botaoObjetivo).getByText('Sem pendências')).toBeTruthy();
    expect(
      (
        within(painel).getByRole('button', {
          name: /Distribuir/i,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    // Excluir com confirmação explícita
    await user.click(
      within(painel).getByRole('button', { name: /Excluir objetivo/i }),
    );
    await user.click(
      within(painel).getByRole('button', { name: /Confirmar exclusão/i }),
    );

    expect(screen.queryByText('Objetivo Temporário')).toBeNull();
    expect(screen.queryByText('Tarefa 1')).toBeNull();
    expect(
      screen.queryByRole('complementary', { name: /Detalhes do objetivo/i }),
    ).toBeNull();

    const salvo = lerMapaPrincipalSalvo();
    expect(salvo.objetivos).toEqual([]);
    expect(salvo.tarefas).toEqual([]);
    expect(salvo.mapa.posicoes).toEqual({});
  });

  it('marca o objetivo automaticamente como concluído no Mapa quando sua última tarefa é concluída', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Meta Curta',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-28T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Única tarefa',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Única tarefa/i }));
    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    await user.click(
      within(painelTarefa).getByRole('button', { name: /Concluir tarefa/i }),
    );

    const botaoObjetivo = screen.getByRole('button', { name: /Meta Curta/i });
    expect(botaoObjetivo.getAttribute('data-status')).toBe('concluido');
    expect(within(botaoObjetivo).getByText('Concluído')).toBeTruthy();
  });

  it('permite abrir e fechar PainelObjetivo só pelo teclado, levando foco ao painel e devolvendo ao nó', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Objetivo Teclado',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-28T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa 1',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    // Wrappers do React Flow não devem criar paradas duplicadas/invisíveis de Tab
    const wrappersNos = document.querySelectorAll('.react-flow__node');
    for (const wrapper of wrappersNos) {
      expect(wrapper.getAttribute('tabindex')).toBeNull();
    }

    const botaoObjetivo = screen.getByRole('button', {
      name: /Objetivo Teclado/i,
    });
    botaoObjetivo.focus();
    await user.keyboard('{Enter}');

    const painel = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    expect(document.activeElement).toBe(
      within(painel).getByLabelText(/Título do objetivo/i),
    );

    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('complementary', { name: /Detalhes do objetivo/i }),
    ).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: /Objetivo Teclado/i }),
    );

    // Abrir PainelTarefa pelo teclado e fechar com Escape devolvendo o foco à tarefa
    const botaoTarefa = screen.getByRole('button', { name: /Tarefa 1/i });
    botaoTarefa.focus();
    await user.keyboard('{Enter}');

    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    expect(painelTarefa.contains(document.activeElement)).toBe(true);

    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('complementary', { name: /Detalhes da tarefa/i }),
    ).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: /Tarefa 1/i }),
    );

    // Abrir FormularioObjetivo pelo teclado e fechar com Escape devolvendo o foco ao botão
    const botaoNovo = screen.getByRole('button', { name: /Novo objetivo/i });
    botaoNovo.focus();
    await user.keyboard('{Enter}');

    const painelFormulario = screen.getByRole('complementary', {
      name: /Novo objetivo/i,
    });
    expect(document.activeElement).toBe(
      within(painelFormulario).getByLabelText(/Título do objetivo/i),
    );

    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('complementary', { name: /Novo objetivo/i }),
    ).toBeNull();
    expect(document.activeElement).toBe(botaoNovo);
  });
});

describe('Atraso visual e Distribuir no Mapa (T06)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/mapa/mapa-principal';
  });

  it('destaca tarefa atrasada com borda tracejada e pílula calma, e Distribuir no objetivo redistribui atrasadas e sem data mantendo feitas intactas', async () => {
    const user = userEvent.setup();
    const anteontem = dataDaquiADias(-2);
    const ontem = dataDaquiADias(-1);
    const hoje = dataDaquiADias(0);
    const amanha = dataDaquiADias(1);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Sistemas Distribuídos',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 4,
            tarefasPorUnidade: 1,
            prazo: amanha,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-25T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-feita',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa 1',
            dataPlanejada: anteontem,
            status: 'feita',
            concluidaEm: '2026-11-28T10:00:00.000Z',
          },
          {
            id: 'tar-atrasada',
            objetivoId: 'obj-1',
            unidade: 2,
            parte: 1,
            titulo: 'Tarefa 2',
            dataPlanejada: ontem,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-sem-data-1',
            objetivoId: 'obj-1',
            unidade: null,
            parte: null,
            titulo: 'Tarefa solta vinculada',
            dataPlanejada: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    const botaoAtrasada = screen.getByRole('button', { name: /Tarefa 2/i });
    expect(botaoAtrasada.getAttribute('data-atrasada')).toBe('true');
    expect(botaoAtrasada.className).toContain('border-dashed');
    expect(within(botaoAtrasada).getByText('Atrasada')).toBeTruthy();
    expect(within(botaoAtrasada).queryByText('De antes')).toBeNull();

    const botaoFeita = screen.getByRole('button', { name: /Tarefa 1/i });
    expect(botaoFeita.getAttribute('data-atrasada')).toBeNull();

    // Clicar em Distribuir no nó do objetivo
    await user.click(
      screen.getByRole('button', {
        name: /^Distribuir$/i,
      }),
    );

    expect(
      screen
        .getByRole('button', { name: /Tarefa 2/i })
        .getAttribute('data-atrasada'),
    ).toBeNull();

    const salvo = lerMapaPrincipalSalvo();
    expect(
      salvo.tarefas.map(
        (t: { id: string; dataPlanejada: string; status: string }) => [
          t.id,
          t.dataPlanejada,
          t.status,
        ],
      ),
    ).toEqual([
      ['tar-feita', anteontem, 'feita'],
      ['tar-atrasada', hoje, 'pendente'],
      ['tar-sem-data-1', amanha, 'pendente'],
    ]);
  });

  it('ao clicar em Distribuir num objetivo com prazo vencido no Mapa, abre o PainelObjetivo com aviso claro sem alterar datas', async () => {
    const user = userEvent.setup();
    const anteontem = dataDaquiADias(-2);
    const ontem = dataDaquiADias(-1);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-vencido',
            titulo: 'Meta Vencida',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: ontem,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-20T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-vencido',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa 1',
            dataPlanejada: anteontem,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    await user.click(
      screen.getByRole('button', {
        name: /^Distribuir$/i,
      }),
    );

    const painel = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    expect(within(painel).getByRole('alert').textContent).toMatch(
      /O prazo de Meta Vencida já passou — atualize o prazo para replanejar/i,
    );

    const salvo = lerMapaPrincipalSalvo();
    expect(salvo.tarefas[0].dataPlanejada).toBe(anteontem);
  });
});

describe('Tarefas livres e conexões no Mapa (T26)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/mapa/mapa-principal';
  });

  it('cria tarefa solta pelo botão + Nova tarefa e pelo duplo clique no fundo do canvas próximo ao ponto clicado', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Nova tarefa/i }));

    const painel = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    expect(painel).toBeTruthy();
    expect(screen.getByRole('button', { name: /Nova tarefa.*Solta/i })).toBeTruthy();

    // Fechar painel e criar outra tarefa por duplo clique no fundo do canvas
    await user.keyboard('{Escape}');
    const pane = document.querySelector('.react-flow__pane');
    expect(pane).not.toBeNull();
    fireEvent.doubleClick(pane as Element, { clientX: 480, clientY: 260 });

    const salvo = lerMapaPrincipalSalvo();
    expect(salvo.tarefas).toHaveLength(2);
    expect(salvo.tarefas[1]).toMatchObject({
      objetivoId: null,
      dataPlanejada: null,
      status: 'pendente',
    });
    const posicaoSegunda = salvo.mapa.posicoes[`tar:${salvo.tarefas[1].id}`];
    expect(posicaoSegunda).toEqual({ x: 480, y: 260 });
  });

  it('edita título, vincula a objetivo A (50% -> 40%), distribui, troca para B e desliga de volta para solta pelo PainelTarefa', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo = dataDaquiADias(4);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-a',
            titulo: 'Objetivo A',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 4,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-28T10:00:00.000Z',
          },
          {
            id: 'obj-b',
            titulo: 'Objetivo B',
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-28T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'a-1',
            objetivoId: 'obj-a',
            unidade: 1,
            parte: 1,
            titulo: 'A1',
            dataPlanejada: hoje,
            status: 'feita',
            concluidaEm: '2026-11-29T10:00:00.000Z',
          },
          {
            id: 'a-2',
            objetivoId: 'obj-a',
            unidade: 2,
            parte: 1,
            titulo: 'A2',
            dataPlanejada: hoje,
            status: 'feita',
            concluidaEm: '2026-11-29T11:00:00.000Z',
          },
          {
            id: 'a-3',
            objetivoId: 'obj-a',
            unidade: 3,
            parte: 1,
            titulo: 'A3',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'a-4',
            objetivoId: 'obj-a',
            unidade: 4,
            parte: 1,
            titulo: 'A4',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    // Objetivo A começa em 50% (2/4)
    expect(screen.getByText('50%')).toBeTruthy();

    // Criar tarefa solta pelo botão + Nova tarefa
    await user.click(screen.getByRole('button', { name: /Nova tarefa/i }));
    const painel = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });

    // Editar título e vincular ao Objetivo A
    const campoTitulo = within(painel).getByLabelText(/Título da tarefa/i);
    await user.clear(campoTitulo);
    await user.type(campoTitulo, 'Estudar filas');

    const campoObjetivo = within(painel).getByLabelText(/Objetivo/i);
    await user.selectOptions(campoObjetivo, 'obj-a');
    await user.click(
      within(painel).getByRole('button', { name: /Salvar alterações/i }),
    );

    // Objetivo A passa de 50% (2/4) para 40% (2/5)
    expect(screen.getByText('40%')).toBeTruthy();
    expect(screen.getByText('2/5 tarefas')).toBeTruthy();

    // Fechar painel e clicar em Distribuir no Objetivo A para dar data à tarefa sem data
    await user.keyboard('{Escape}');
    const botoesDistribuir = screen.getAllByRole('button', {
      name: /^Distribuir$/i,
    });
    await user.click(botoesDistribuir[0]!);

    const salvoAposDistribuir = lerMapaPrincipalSalvo();
    const tarefaDistribuida = salvoAposDistribuir.tarefas.find(
      (t: { titulo: string }) => t.titulo === 'Estudar filas',
    );
    expect(tarefaDistribuida.objetivoId).toBe('obj-a');
    expect(tarefaDistribuida.dataPlanejada).not.toBeNull();

    // Reabrir PainelTarefa e trocar vínculo de A para B (substitui vínculo anterior e zera data)
    fireEvent.click(screen.getByRole('button', { name: /Estudar filas/i }));
    const painelTroca = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    await user.selectOptions(
      within(painelTroca).getByLabelText(/Objetivo/i),
      'obj-b',
    );
    await user.click(
      within(painelTroca).getByRole('button', { name: /Salvar alterações/i }),
    );

    expect(screen.getByText('50%')).toBeTruthy();
    const salvoAposTroca = lerMapaPrincipalSalvo();
    expect(
      salvoAposTroca.tarefas.find(
        (t: { titulo: string }) => t.titulo === 'Estudar filas',
      ),
    ).toMatchObject({
      objetivoId: 'obj-b',
      dataPlanejada: null,
    });

    // Desligar a tarefa devolvendo para solta
    await user.click(
      within(painelTroca).getByRole('button', { name: /Desligar do objetivo/i }),
    );

    const salvoSolta = lerMapaPrincipalSalvo();
    const tarefaSolta = salvoSolta.tarefas.find(
      (t: { titulo: string }) => t.titulo === 'Estudar filas',
    );
    expect(tarefaSolta).toMatchObject({
      objetivoId: null,
      dataPlanejada: null,
    });

    // Organizar tarefas coloca a tarefa solta na faixa própria no fim do Mapa
    await user.keyboard('{Escape}');
    await user.click(
      screen.getByRole('button', { name: /Organizar tarefas/i }),
    );

    const salvoOrganizado = lerMapaPrincipalSalvo();
    const posObjB = salvoOrganizado.mapa.posicoes['obj:obj-b'];
    const posSolta = salvoOrganizado.mapa.posicoes[`tar:${tarefaSolta.id}`];
    expect(posSolta.y).toBeGreaterThan(posObjB.y);
  });

  it('recusa desligar ou trocar objetivo de tarefa concluída com erro claro no PainelTarefa', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Objetivo 1',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'concluido',
            criadoEm: '2026-11-28T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-feita',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa Concluída',
            dataPlanejada: hoje,
            status: 'feita',
            concluidaEm: '2026-11-29T10:00:00.000Z',
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Tarefa Concluída/i }));
    const painel = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });

    await user.click(
      within(painel).getByRole('button', { name: /Desligar do objetivo/i }),
    );

    expect(within(painel).getByRole('alert').textContent).toMatch(
      /Reabra a tarefa antes de alterar ou desligar/i,
    );

    const salvo = lerMapaPrincipalSalvo();
    expect(salvo.tarefas[0]).toMatchObject({
      objetivoId: 'obj-1',
      dataPlanejada: hoje,
      status: 'feita',
    });
  });

  it('impede Backspace no canvas de acionar voltar do navegador sem bloquear Backspace dentro de campos de texto', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Criar tarefa abre o painel com foco no input de título
    await user.click(screen.getByRole('button', { name: /Nova tarefa/i }));
    const painel = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    const campoTitulo = within(painel).getByLabelText(/Título da tarefa/i);

    // Dentro de um input, Backspace não deve ser cancelado
    const eventoNoInput = new KeyboardEvent('keydown', {
      key: 'Backspace',
      bubbles: true,
      cancelable: true,
    });
    campoTitulo.dispatchEvent(eventoNoInput);
    expect(eventoNoInput.defaultPrevented).toBe(false);

    // Fora de inputs (inclusive em botões do Mapa ou links de navegação), Backspace deve ter preventDefault para não trocar de rota
    await user.keyboard('{Escape}');
    const botaoTarefa = screen.getByRole('button', {
      name: /Nova tarefa.*Solta/i,
    });
    botaoTarefa.focus();
    const eventoNoBotao = new KeyboardEvent('keydown', {
      key: 'Backspace',
      bubbles: true,
      cancelable: true,
    });
    botaoTarefa.dispatchEvent(eventoNoBotao);
    expect(eventoNoBotao.defaultPrevented).toBe(true);

    const linkMapa = screen.getByRole('link', { name: /^Mapa$/i });
    linkMapa.focus();
    const eventoNoLink = new KeyboardEvent('keydown', {
      key: 'Backspace',
      bubbles: true,
      cancelable: true,
    });
    linkMapa.dispatchEvent(eventoNoLink);
    expect(eventoNoLink.defaultPrevented).toBe(true);
  });
});

describe('Seleção múltipla e ações em lote no Mapa (#29)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/mapa/mapa-principal';
  });

  it('seleciona múltiplas tarefas com Ctrl+clique, vincula em lote a um objetivo, desliga e conclui em lote atualizando status do objetivo', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo = dataDaquiADias(5);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-a',
            titulo: 'Objetivo A',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-28T10:00:00.000Z',
          },
          {
            id: 'obj-b',
            titulo: 'Objetivo B',
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-28T10:05:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-a1',
            objetivoId: 'obj-a',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa A1',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-solta-1',
            objetivoId: null,
            unidade: null,
            parte: null,
            titulo: 'Solta 1',
            dataPlanejada: null,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-solta-2',
            objetivoId: null,
            unidade: null,
            parte: null,
            titulo: 'Solta 2',
            dataPlanejada: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    const btnA1 = screen.getByRole('button', { name: /Tarefa A1/i });
    const btnSolta1 = screen.getByRole('button', { name: /Solta 1/i });
    const btnSolta2 = screen.getByRole('button', { name: /Solta 2/i });

    // Seleciona A1 e adiciona Solta 1 e Solta 2 com Ctrl+clique
    fireEvent.click(btnA1);
    fireEvent.click(btnSolta1, { ctrlKey: true });
    fireEvent.click(btnSolta2, { ctrlKey: true });

    expect(btnA1.getAttribute('data-selecionado')).toBe('true');
    expect(btnSolta1.getAttribute('data-selecionado')).toBe('true');
    expect(btnSolta2.getAttribute('data-selecionado')).toBe('true');

    const painelLote = screen.getByRole('complementary', {
      name: /Seleção em lote/i,
    });
    expect(within(painelLote).getByText(/3 tarefas selecionadas/i)).toBeTruthy();

    // Vincular em lote ao Objetivo B (limpando dataPlanejada de A1 ao trocar)
    await user.selectOptions(
      within(painelLote).getByLabelText(/Vincular ao objetivo/i),
      'obj-b',
    );
    await user.click(
      within(painelLote).getByRole('button', { name: /Vincular selecionadas/i }),
    );

    const salvoVinculado = lerMapaPrincipalSalvo();
    expect(
      salvoVinculado.tarefas.map(
        (t: { id: string; objetivoId: string | null; dataPlanejada: string | null }) => [
          t.id,
          t.objetivoId,
          t.dataPlanejada,
        ],
      ),
    ).toEqual([
      ['tar-a1', 'obj-b', null],
      ['tar-solta-1', 'obj-b', null],
      ['tar-solta-2', 'obj-b', null],
    ]);

    // Concluir as 3 tarefas em lote deve concluir o Objetivo B (3/3 = 100%)
    await user.click(
      within(painelLote).getByRole('button', { name: /Concluir selecionadas/i }),
    );

    const btnObjB = screen.getByRole('button', { name: /Objetivo B/i });
    expect(btnObjB.getAttribute('data-status')).toBe('concluido');
    expect(within(btnObjB).getByText('100%')).toBeTruthy();
  });

  it('permite seleção múltipla pelo botão acessível Selecionar vários, recusa desligar quando há tarefa concluída e fecha com Escape devolvendo foco', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo = dataDaquiADias(4);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Objetivo 1',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 3,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-28T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-feita',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa Feita',
            dataPlanejada: hoje,
            status: 'feita',
            concluidaEm: '2026-11-29T10:00:00.000Z',
          },
          {
            id: 'tar-p1',
            objetivoId: 'obj-1',
            unidade: 2,
            parte: 1,
            titulo: 'Tarefa P1',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-p2',
            objetivoId: 'obj-1',
            unidade: 3,
            parte: 1,
            titulo: 'Tarefa P2',
            dataPlanejada: prazo,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    const botaoSelecionarVarios = screen.getByRole('button', {
      name: /Selecionar vários/i,
    });
    botaoSelecionarVarios.focus();
    await user.keyboard('{Enter}');

    const painel = screen.getByRole('complementary', {
      name: /Seleção em lote/i,
    });
    expect(painel.contains(document.activeElement)).toBe(true);

    // Seleciona uma feita e uma pendente pela lista acessível de checkboxes
    await user.click(within(painel).getByLabelText(/Tarefa Feita/i));
    await user.click(within(painel).getByLabelText(/Tarefa P1/i));

    // Tentar desligar com tarefa feita deve recusar atomicamente com aviso claro
    await user.click(
      within(painel).getByRole('button', { name: /Desligar selecionadas/i }),
    );
    expect(within(painel).getByRole('alert').textContent).toMatch(
      /Reabra-as antes de alterar ou desligar/i,
    );

    const salvoAposRecusa = lerMapaPrincipalSalvo();
    expect(
      salvoAposRecusa.tarefas.map((t: { objetivoId: string | null }) => t.objetivoId),
    ).toEqual(['obj-1', 'obj-1', 'obj-1']);

    // Desmarca a feita, marca P2 e desliga ambas pendentes
    await user.click(within(painel).getByLabelText(/Tarefa Feita/i));
    await user.click(within(painel).getByLabelText(/Tarefa P2/i));
    await user.click(
      within(painel).getByRole('button', { name: /Desligar selecionadas/i }),
    );

    const salvoAposDesligar = lerMapaPrincipalSalvo();
    expect(
      salvoAposDesligar.tarefas.map(
        (t: { id: string; objetivoId: string | null; dataPlanejada: string | null }) => [
          t.id,
          t.objetivoId,
          t.dataPlanejada,
        ],
      ),
    ).toEqual([
      ['tar-feita', 'obj-1', hoje],
      ['tar-p1', null, null],
      ['tar-p2', null, null],
    ]);

    // Selecionar também o objetivo exibe resumo misto e destaca no canvas
    await user.click(within(painel).getByLabelText(/Objetivo 1/i));
    expect(
      within(painel).getByText(/2 tarefas selecionadas e 1 objetivo selecionado/i),
    ).toBeTruthy();
    expect(
      screen
        .getByRole('button', { name: /Objetivo 1/i })
        .getAttribute('data-selecionado'),
    ).toBe('true');

    // Escape fecha o painel, limpa seleção e devolve foco ao botão Selecionar vários
    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('complementary', { name: /Seleção em lote/i }),
    ).toBeNull();
    expect(document.activeElement).toBe(botaoSelecionarVarios);
  });

  it('exclui múltiplas tarefas selecionadas com confirmação explícita limpando posições no storage', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Objetivo 1',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-28T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Manter Feita',
            dataPlanejada: hoje,
            status: 'feita',
            concluidaEm: '2026-11-29T10:00:00.000Z',
          },
          {
            id: 'tar-2',
            objetivoId: 'obj-1',
            unidade: 2,
            parte: 1,
            titulo: 'Apagar Pendente',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-3',
            objetivoId: null,
            unidade: null,
            parte: null,
            titulo: 'Apagar Solta',
            dataPlanejada: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: {
          posicoes: {
            'obj:obj-1': { x: 0, y: 0 },
            'tar:tar-1': { x: 320, y: 0 },
            'tar:tar-2': { x: 540, y: 0 },
            'tar:tar-3': { x: 320, y: 150 },
          },
        },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    await user.click(screen.getByRole('button', { name: /Selecionar vários/i }));
    const painel = screen.getByRole('complementary', {
      name: /Seleção em lote/i,
    });

    await user.click(within(painel).getByLabelText(/Apagar Pendente/i));
    await user.click(within(painel).getByLabelText(/Apagar Solta/i));

    await user.click(
      within(painel).getByRole('button', { name: /Excluir selecionados/i }),
    );
    expect(document.activeElement).toBe(
      within(painel).getByRole('button', { name: /Cancelar exclusão/i }),
    );

    // Escape cancela a confirmação sem fechar o painel em lote
    await user.keyboard('{Escape}');
    expect(
      screen.getByRole('complementary', { name: /Seleção em lote/i }),
    ).toBeTruthy();
    expect(document.activeElement).toBe(
      within(painel).getByRole('button', { name: /Excluir selecionados/i }),
    );

    await user.click(
      within(painel).getByRole('button', { name: /Excluir selecionados/i }),
    );
    await user.click(
      within(painel).getByRole('button', { name: /Confirmar exclusão/i }),
    );

    expect(screen.queryByText('Apagar Pendente')).toBeNull();
    expect(screen.queryByText('Apagar Solta')).toBeNull();
    expect(screen.getByRole('button', { name: /Manter Feita/i })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Objetivo 1/i }).getAttribute('data-status'),
    ).toBe('concluido');

    const salvo = lerMapaPrincipalSalvo();
    expect(salvo.tarefas.map((t: { id: string }) => t.id)).toEqual(['tar-1']);
    expect(Object.keys(salvo.mapa.posicoes).sort()).toEqual([
      'obj:obj-1',
      'tar:tar-1',
    ]);
  });
});

describe('Prioridade e PainelResumo no Mapa (#10)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/mapa/mapa-principal';
  });

  it('exibe selo de urgência/importância nos nós e abre o PainelResumo com ranking explicado, carga e sobrecarga', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo3Dias = dataDaquiADias(2);

    // Capacidade 4; A (prioridade alta) com 9 tarefas em 3 dias (ritmo 3 -> alta, pont 70);
    // B (prioridade baixa) com 9 tarefas em 3 dias (ritmo 3 -> alta, pont 30) -> sobrecarga (B adiado com 2)
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-b',
            titulo: 'Inglês',
            prioridade: 'baixa',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 9,
            tarefasPorUnidade: 1,
            prazo: prazo3Dias,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:00:00.000Z',
          },
          {
            id: 'obj-a',
            titulo: 'Arquitetura',
            prioridade: 'alta',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 9,
            tarefasPorUnidade: 1,
            prazo: prazo3Dias,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:05:00.000Z',
          },
        ],
        tarefas: [
          ...Array.from({ length: 9 }, (_, i) => ({
            id: `a-${i + 1}`,
            objetivoId: 'obj-a',
            unidade: i + 1,
            parte: 1,
            titulo: `Arq ${i + 1}`,
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          })),
          ...Array.from({ length: 9 }, (_, i) => ({
            id: `b-${i + 1}`,
            objetivoId: 'obj-b',
            unidade: i + 1,
            parte: 1,
            titulo: `Ing ${i + 1}`,
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          })),
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 4 },
      }),
    );

    render(<App />);

    // Selo discreto no nó do objetivo
    const noArquitetura = screen.getByRole('button', { name: /Arquitetura/i });
    expect(
      within(noArquitetura).getByText(/Prioridade alta/i),
    ).toBeTruthy();
    expect(within(noArquitetura).getByText(/^Prazo apertado$/i)).toBeTruthy();

    // Abre PainelResumo pelo botão Resumo
    const botaoResumo = screen.getByRole('button', { name: /Resumo/i });
    await user.click(botaoResumo);

    const painelResumo = screen.getByRole('complementary', {
      name: /Resumo de prioridade/i,
    });
    expect(within(painelResumo).getByText(/4 de 4/i)).toBeTruthy();
    expect(within(painelResumo).getByRole('alert').textContent).toMatch(
      /Sobrecarga/i,
    );
    expect(within(painelResumo).getByRole('alert').textContent).toMatch(
      /Inglês.*2 tarefas/i,
    );

    const listaRanking = within(painelResumo).getByRole('list', {
      name: /Ranking de prioridade/i,
    });
    const itensRanking = within(listaRanking).getAllByRole('listitem');
    expect(itensRanking).toHaveLength(2);
    expect(itensRanking[0]?.textContent).toMatch(/Arquitetura/i);
    expect(itensRanking[0]?.textContent).toMatch(/Prioridade alta/i);
    expect(itensRanking[0]?.textContent).toMatch(
      /prioridade alta, precisa de 3 tarefas por dia/i,
    );
    expect(itensRanking[1]?.textContent).toMatch(/Inglês/i);
    expect(itensRanking[1]?.textContent).toMatch(/Prioridade baixa/i);
    expect(itensRanking[1]?.textContent).toMatch(
      /prioridade baixa, precisa de 3 tarefas por dia/i,
    );

    // Clicar em um objetivo no ranking abre o PainelObjetivo correspondente
    await user.click(
      within(itensRanking[0]!).getByRole('button', { name: /Arquitetura/i }),
    );
    expect(
      screen.getByRole('complementary', { name: /Detalhes do objetivo/i }),
    ).toBeTruthy();
  });

  it('exibe urgência agregada em Meta pai sem tarefas diretas e permite editar prioridade de tarefa individualmente e em lote (#46)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo3Dias = dataDaquiADias(2);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'meta-carreira',
            titulo: 'Meta Carreira',
            paiId: null,
            prioridade: 'alta',
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: prazo3Dias,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:00:00.000Z',
          },
          {
            id: 'obj-ts',
            titulo: 'Curso TypeScript',
            paiId: 'meta-carreira',
            prioridade: 'media',
            nomeUnidade: 'Módulo',
            primeiraUnidade: 1,
            ultimaUnidade: 9,
            tarefasPorUnidade: 1,
            prazo: prazo3Dias,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:05:00.000Z',
          },
        ],
        tarefas: Array.from({ length: 9 }, (_, i) => ({
          id: `ts-${i + 1}`,
          objetivoId: 'obj-ts',
          unidade: i + 1,
          parte: 1,
          titulo: `Módulo ${i + 1}`,
          dataPlanejada: hoje,
          prioridade: 'media',
          status: 'pendente',
          concluidaEm: null,
        })),
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    // Meta pai sem tarefas diretas exibe sua pílula de prioridade e urgência agregada (9 tarefas em 3 dias = 3/dia -> 50% de cap 6 -> Alta)
    const noMeta = screen.getByRole('button', { name: /Meta Carreira/i });
    expect(within(noMeta).getByText(/Prioridade alta/i)).toBeTruthy();
    expect(within(noMeta).getByText(/^Prazo apertado$/i)).toBeTruthy();

    // Tarefa padrão Média não mostra selo de prioridade no nó
    const noModulo1 = screen.getByRole('button', { name: /Módulo 1/i });
    expect(within(noModulo1).queryByText(/Prioridade/i)).toBeNull();

    // Alterar prioridade individual no PainelTarefa reflete imediatamente no NoTarefa
    fireEvent.click(noModulo1);
    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    await user.click(
      within(painelTarefa).getByRole('radio', { name: /^Alta$/i }),
    );
    expect(
      within(screen.getByRole('button', { name: /Módulo 1/i })).getByText(
        /Prioridade alta/i,
      ),
    ).toBeTruthy();

    // Alterar prioridade em lote no PainelSelecaoLote
    await user.click(
      screen.getByRole('button', { name: /Selecionar vários/i }),
    );
    const painelLote = screen.getByRole('complementary', {
      name: /Seleção em lote/i,
    });
    await user.click(within(painelLote).getByLabelText(/Módulo 2/i));
    await user.click(within(painelLote).getByLabelText(/Módulo 3/i));
    await user.click(
      within(painelLote).getByRole('radio', { name: /^Baixa$/i }),
    );

    expect(
      within(screen.getByRole('button', { name: /Módulo 2/i })).getByText(
        /Prioridade baixa/i,
      ),
    ).toBeTruthy();
    expect(
      within(screen.getByRole('button', { name: /Módulo 3/i })).getByText(
        /Prioridade baixa/i,
      ),
    ).toBeTruthy();
  });
});

describe('Hierarquia e visão global no Mapa (#11)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/mapa/mapa-principal';
  });

  it('exibe progresso agregado (40% = 16/40), tarefas restantes, ritmo, lista hierárquica no Resumo e recalcula ao pausar filho', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo6Dias = dataDaquiADias(5);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'carreira',
            titulo: 'Carreira',
            paiId: null,
            importancia: 5,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: prazo6Dias,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:00:00.000Z',
          },
          {
            id: 'obj-a',
            titulo: 'Objetivo A',
            paiId: 'carreira',
            importancia: 4,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 24,
            tarefasPorUnidade: 1,
            prazo: prazo6Dias,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:05:00.000Z',
          },
          {
            id: 'obj-b',
            titulo: 'Objetivo B',
            paiId: 'carreira',
            importancia: 3,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 16,
            tarefasPorUnidade: 1,
            prazo: prazo6Dias,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:10:00.000Z',
          },
        ],
        tarefas: [
          ...Array.from({ length: 24 }, (_, i) => ({
            id: `a-${i + 1}`,
            objetivoId: 'obj-a',
            unidade: i + 1,
            parte: 1,
            titulo: `Tarefa A ${i + 1}`,
            dataPlanejada: hoje,
            status: i < 6 ? 'feita' : 'pendente',
            concluidaEm: i < 6 ? '2026-12-01T09:30:00.000Z' : null,
          })),
          ...Array.from({ length: 16 }, (_, i) => ({
            id: `b-${i + 1}`,
            objetivoId: 'obj-b',
            unidade: i + 1,
            parte: 1,
            titulo: `Tarefa B ${i + 1}`,
            dataPlanejada: hoje,
            status: i < 10 ? 'feita' : 'pendente',
            concluidaEm: i < 10 ? '2026-12-01T09:30:00.000Z' : null,
          })),
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    // Meta Carreira exibe 40% (16/40), 24 tarefas restantes e ritmo 4 tarefas/dia
    const noCarreira = screen.getByRole('button', { name: /Carreira/i });
    expect(within(noCarreira).getByText('16/40 tarefas')).toBeTruthy();
    expect(within(noCarreira).getByText('40%')).toBeTruthy();
    expect(within(noCarreira).getByText(/24 tarefas restantes/i)).toBeTruthy();
    expect(within(noCarreira).getByText(/4 tarefas\/dia/i)).toBeTruthy();

    // Abre PainelTarefa em uma tarefa de A e confere contribuição (4,2% e 2,5%)
    fireEvent.click(screen.getByRole('button', { name: /Tarefa A 7/i }));
    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    expect(
      within(painelTarefa).getByText(
        /Esta tarefa vale 4,2% de Objetivo A e 2,5% da meta Carreira/i,
      ),
    ).toBeTruthy();
    await user.keyboard('{Escape}');

    // Abre PainelResumo e confere total global e lista hierárquica navegável por teclado
    await user.click(screen.getByRole('button', { name: /Resumo/i }));
    const painelResumo = screen.getByRole('complementary', {
      name: /Resumo de prioridade/i,
    });
    expect(within(painelResumo).getByText(/24 tarefas restantes/i)).toBeTruthy();

    const listaHierarquica = within(painelResumo).getByRole('list', {
      name: /Lista hierárquica de metas e objetivos/i,
    });
    const botoesHierarquia = within(listaHierarquica).getAllByRole('button');
    expect(botoesHierarquia.map((b) => b.textContent)).toEqual([
      expect.stringMatching(/Carreira.*40%/i),
      expect.stringMatching(/Objetivo A.*25%/i),
      expect.stringMatching(/Objetivo B.*63%/i),
    ]);

    // Navega com setas e seleciona Objetivo B pelo teclado na lista hierárquica
    botoesHierarquia[0]!.focus();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');

    const painelObjetivo = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    await user.click(
      within(painelObjetivo).getByRole('button', { name: /Pausar objetivo/i }),
    );
    await user.keyboard('{Escape}');

    // Carreira recalcula imediatamente para 6/24 (25%) sem salvar percentual no JSON
    const noCarreiraAtualizado = screen.getByRole('button', {
      name: /Carreira/i,
    });
    expect(within(noCarreiraAtualizado).getByText('6/24 tarefas')).toBeTruthy();
    expect(within(noCarreiraAtualizado).getByText('25%')).toBeTruthy();

    const salvo = lerMapaPrincipalSalvo();
    expect('percentual' in salvo.objetivos[0]).toBe(false);
  });

  it('celebra conclusão no Mapa, salva reflexão em conquistas e exibe histórico + total acumulado no Resumo (#12)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo = dataDaquiADias(5);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Livro de Testes',
            paiId: null,
            importancia: 4,
            recompensa: 'Tarde jogando sem culpa',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa 1',
            dataPlanejada: hoje,
            status: 'feita',
            concluidaEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'tar-2',
            objetivoId: 'obj-1',
            unidade: 2,
            parte: 1,
            titulo: 'Tarefa 2',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        conquistas: [],
        configuracoes: { limiteDiarioTarefas: 6, animacoes: 'normal' },
      }),
    );

    const { unmount } = render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Tarefa 2\b/i }));
    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    await user.click(
      within(painelTarefa).getByRole('button', { name: /Concluir tarefa/i }),
    );

    const celebracao = screen.getByRole('region', {
      name: /Celebração de Livro de Testes/i,
    });
    expect(within(celebracao).getByText(/Tarde jogando sem culpa/i)).toBeTruthy();

    await user.type(
      within(celebracao).getByLabelText(/O que quero lembrar desta conquista/i),
      'Estudar 1 capítulo por dia manteve a calma.',
    );
    await user.click(
      within(celebracao).getByRole('button', { name: /Salvar lembrança/i }),
    );
    await user.click(
      within(celebracao).getByRole('button', {
        name: /Dispensar celebração/i,
      }),
    );

    // Abre Resumo e verifica total acumulado de tarefas concluídas e histórico de conquistas
    await user.click(screen.getByRole('button', { name: /Resumo/i }));
    const painelResumo = screen.getByRole('complementary', {
      name: /Resumo de prioridade/i,
    });
    expect(
      within(painelResumo).getByText(/2 tarefas concluídas/i),
    ).toBeTruthy();
    const historico = within(painelResumo).getByRole('list', {
      name: /Histórico de conquistas/i,
    });
    expect(within(historico).getByText('Livro de Testes')).toBeTruthy();
    expect(
      within(historico).getByText(
        /Estudar 1 capítulo por dia manteve a calma\./i,
      ),
    ).toBeTruthy();

    // Recarregar não repete celebração
    unmount();
    render(<App />);
    expect(screen.queryByRole('region', { name: /Celebração de/i })).toBeNull();
  });

  it('exibe botão + ao lado da última tarefa do objetivo, cria tarefa já vinculada, suporta PainelObjetivo vazio e exclui tarefa no PainelTarefa (#32)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo = dataDaquiADias(5);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-a',
            titulo: 'Curso React',
            paiId: null,
            importancia: 4,
            recompensa: null,
            nomeUnidade: 'Aula',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-livre',
            titulo: 'Ideias Soltas',
            paiId: null,
            importancia: 3,
            recompensa: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:05:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 't1',
            objetivoId: 'obj-a',
            unidade: 1,
            parte: 1,
            titulo: 'Aula 1',
            dataPlanejada: hoje,
            status: 'feita',
            concluidaEm: '2026-12-02T09:00:00.000Z',
          },
          {
            id: 't2',
            objetivoId: 'obj-a',
            unidade: 2,
            parte: 1,
            titulo: 'Aula 2',
            dataPlanejada: dataDaquiADias(1),
            status: 'feita',
            concluidaEm: '2026-12-02T10:00:00.000Z',
          },
        ],
        mapa: {
          posicoes: {
            'obj:obj-a': { x: 0, y: 0 },
            'tar:t1': { x: 320, y: 0 },
            'tar:t2': { x: 540, y: 0 },
            'obj:obj-livre': { x: 0, y: 240 },
          },
        },
        conquistas: [],
        configuracoes: { limiteDiarioTarefas: 6, animacoes: 'normal' },
      }),
    );

    render(<App />);

    // Existe um botão + ao lado da última tarefa de Curso React e um ao lado do objetivo vazio Ideias Soltas
    const botoesAdicionar = screen.getAllByRole('button', {
      name: /Adicionar tarefa ao objetivo/i,
    });
    expect(botoesAdicionar).toHaveLength(2);
    const botaoAdicionarCurso = botoesAdicionar.find(
      (botao) => botao.getAttribute('title') === 'Adicionar tarefa em Curso React',
    );
    const botaoAdicionarLivre = botoesAdicionar.find(
      (botao) =>
        botao.getAttribute('title') === 'Adicionar tarefa em Ideias Soltas',
    );
    expect(botaoAdicionarCurso).toBeTruthy();
    expect(botaoAdicionarLivre).toBeTruthy();

    await user.click(botaoAdicionarCurso!);

    // Abre PainelTarefa já vinculado ao objetivo com foco no título
    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    const campoTitulo = within(painelTarefa).getByLabelText(/Título da tarefa/i);
    expect(document.activeElement).toBe(campoTitulo);
    expect(
      (
        within(painelTarefa).getByLabelText(/^Objetivo$/i) as HTMLSelectElement
      ).value,
    ).toBe('obj-a');

    // Confere posição salva logo à direita de t2 (540 + 244 = 784)
    const salvoAposCriar = lerMapaPrincipalSalvo();
    const novaTarefa = salvoAposCriar.tarefas.find(
      (t: { id: string }) => t.id !== 't1' && t.id !== 't2',
    );
    expect(novaTarefa).toBeDefined();
    expect(novaTarefa.objetivoId).toBe('obj-a');
    expect(salvoAposCriar.mapa.posicoes[`tar:${novaTarefa.id}`]).toEqual({
      x: 784,
      y: 0,
    });

    // Excluir a tarefa recém-criada pelo PainelTarefa remove posição, fecha painel e fecha objetivo (t1 e t2 já feitas)
    await user.click(
      within(painelTarefa).getByRole('button', { name: /Excluir tarefa/i }),
    );
    await user.click(
      within(painelTarefa).getByRole('button', { name: /Confirmar exclusão/i }),
    );
    expect(
      screen.queryByRole('complementary', { name: /Detalhes da tarefa/i }),
    ).toBeNull();

    const salvoAposExcluir = lerMapaPrincipalSalvo();
    expect(salvoAposExcluir.tarefas.map((t: { id: string }) => t.id)).toEqual([
      't1',
      't2',
    ]);
    expect(
      salvoAposExcluir.mapa.posicoes[`tar:${novaTarefa.id}`],
    ).toBeUndefined();
    expect(
      salvoAposExcluir.objetivos.find((o: { id: string }) => o.id === 'obj-a')
        ?.status,
    ).toBe('concluido');

    // Clicar no botão + ao lado do objetivo vazio Ideias Soltas cria a 1ª tarefa já vinculada e move o + para ela
    const botaoLivreCanvas = screen
      .getAllByRole('button', { name: /Adicionar tarefa ao objetivo/i })
      .find(
        (botao) =>
          botao.getAttribute('title') === 'Adicionar tarefa em Ideias Soltas',
      );
    expect(botaoLivreCanvas).toBeTruthy();
    await user.click(botaoLivreCanvas!);

    const painelTarefaLivre = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    expect(
      (
        within(painelTarefaLivre).getByLabelText(
          /^Objetivo$/i,
        ) as HTMLSelectElement
      ).value,
    ).toBe('obj-livre');

    // Continua existindo apenas 1 botão + para Ideias Soltas (agora na nova tarefa, não mais duplicado no objetivo)
    expect(
      screen
        .getAllByRole('button', { name: /Adicionar tarefa ao objetivo/i })
        .filter(
          (botao) =>
            botao.getAttribute('title') === 'Adicionar tarefa em Ideias Soltas',
        ),
    ).toHaveLength(1);

    // Equivalente acessível no PainelObjetivo continua disponível
    await user.keyboard('{Escape}');
    fireEvent.click(screen.getByRole('button', { name: /Ideias Soltas/i }));
    const painelObjetivo = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    await user.click(
      within(painelObjetivo).getByRole('button', { name: /Adicionar tarefa/i }),
    );
    expect(
      (
        within(
          screen.getByRole('complementary', { name: /Detalhes da tarefa/i }),
        ).getByLabelText(/^Objetivo$/i) as HTMLSelectElement
      ).value,
    ).toBe('obj-livre');
  });

  it('organiza tarefas de um único objetivo na direção escolhida pelo PainelObjetivo sem mover demais nós e persiste a direção (#33)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const amanha = dataDaquiADias(1);
    const prazo = dataDaquiADias(5);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-a',
            titulo: 'Objetivo A',
            paiId: null,
            importancia: 3,
            recompensa: null,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 3,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-b',
            titulo: 'Objetivo B',
            paiId: null,
            importancia: 3,
            recompensa: null,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'a1',
            objetivoId: 'obj-a',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa A1',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'a2',
            objetivoId: 'obj-a',
            unidade: 2,
            parte: 1,
            titulo: 'Tarefa A2',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'a3',
            objetivoId: 'obj-a',
            unidade: 3,
            parte: 1,
            titulo: 'Tarefa A3',
            dataPlanejada: amanha,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'b1',
            objetivoId: 'obj-b',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa B1',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'solta-1',
            objetivoId: null,
            unidade: null,
            parte: null,
            titulo: 'Tarefa solta',
            dataPlanejada: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: {
          posicoes: {
            'obj:obj-a': { x: 120, y: 100 },
            'tar:a1': { x: 800, y: 800 },
            'tar:a2': { x: 850, y: 850 },
            'tar:a3': { x: 900, y: 900 },
            'obj:obj-b': { x: 700, y: 400 },
            'tar:b1': { x: 1020, y: 430 },
            'tar:solta-1': { x: -100, y: 300 },
          },
        },
      }),
    );

    const { unmount } = render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Objetivo A/i }));
    const painel = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });

    expect(
      (within(painel).getByRole('radio', { name: /Direita/i }) as HTMLInputElement)
        .checked,
    ).toBe(true);

    await user.click(within(painel).getByRole('radio', { name: /Abaixo/i }));
    await user.click(
      within(painel).getByRole('button', { name: /Organizar tarefas/i }),
    );

    const salvoAbaixo = lerMapaPrincipalSalvo();
    expect(salvoAbaixo.nodes).toBeUndefined();
    expect(salvoAbaixo.edges).toBeUndefined();
    expect(salvoAbaixo.mapa.direcoes).toEqual({ 'obj-a': 'abaixo' });
    expect(salvoAbaixo.mapa.posicoes['obj:obj-a']).toEqual({ x: 120, y: 100 });
    expect(salvoAbaixo.mapa.posicoes['tar:a1']).toEqual({ x: 30, y: 436 });
    expect(salvoAbaixo.mapa.posicoes['tar:a2']).toEqual({ x: 274, y: 436 });
    expect(salvoAbaixo.mapa.posicoes['tar:a3']).toEqual({ x: 152, y: 548 });
    // Demais objetivos e tarefas soltas permanecem intactos
    expect(salvoAbaixo.mapa.posicoes['obj:obj-b']).toEqual({ x: 700, y: 400 });
    expect(salvoAbaixo.mapa.posicoes['tar:b1']).toEqual({ x: 1020, y: 430 });
    expect(salvoAbaixo.mapa.posicoes['tar:solta-1']).toEqual({
      x: -100,
      y: 300,
    });

    // Seleciona Grade e aciona Organizar tarefas pelo teclado
    const radioGrade = within(painel).getByRole('radio', { name: /Grade/i });
    await user.click(radioGrade);
    const botaoOrganizar = within(painel).getByRole('button', {
      name: /Organizar tarefas/i,
    });
    botaoOrganizar.focus();
    await user.keyboard('{Enter}');

    const salvoGrade = lerMapaPrincipalSalvo();
    expect(salvoGrade.mapa.direcoes).toEqual({ 'obj-a': 'grade' });
    expect(salvoGrade.mapa.posicoes['tar:a1']).toEqual({ x: 440, y: 138 });
    expect(salvoGrade.mapa.posicoes['tar:a2']).toEqual({ x: 684, y: 138 });
    expect(salvoGrade.mapa.posicoes['tar:a3']).toEqual({ x: 440, y: 250 });

    // Recarregar preserva a direção escolhida no PainelObjetivo
    unmount();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Objetivo A/i }));
    const painelReaberto = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    expect(
      (
        within(painelReaberto).getByRole('radio', {
          name: /Grade/i,
        }) as HTMLInputElement
      ).checked,
    ).toBe(true);
  });

  it('permite selecionar tarefas no Mapa e organizar apenas a seleção pelo PainelSelecaoLote (#33-selecao)', async () => {
    const user = userEvent.setup();

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [],
        tarefas: [
          {
            id: 's1',
            objetivoId: null,
            unidade: null,
            parte: null,
            titulo: 'Ideia 1',
            dataPlanejada: null,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 's2',
            objetivoId: null,
            unidade: null,
            parte: null,
            titulo: 'Ideia 2',
            dataPlanejada: null,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 's3',
            objetivoId: null,
            unidade: null,
            parte: null,
            titulo: 'Ideia fora',
            dataPlanejada: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: {
          posicoes: {
            'tar:s1': { x: 100, y: 200 },
            'tar:s2': { x: 500, y: 200 },
            'tar:s3': { x: -300, y: 900 },
          },
        },
      }),
    );

    render(<App />);

    await user.click(
      screen.getByRole('button', { name: /Selecionar vários/i }),
    );
    const painelLote = screen.getByRole('complementary', {
      name: /Seleção em lote/i,
    });

    await user.click(within(painelLote).getByLabelText(/Ideia 1/i));
    await user.click(within(painelLote).getByLabelText(/Ideia 2/i));

    await user.click(within(painelLote).getByRole('radio', { name: /Abaixo/i }));
    await user.click(
      within(painelLote).getByRole('button', { name: /Organizar selecionados/i }),
    );

    const salvo = lerMapaPrincipalSalvo();
    expect(salvo.mapa.posicoes['tar:s1']).toEqual({ x: 300, y: 144 });
    expect(salvo.mapa.posicoes['tar:s2']).toEqual({ x: 300, y: 256 });
    expect(salvo.mapa.posicoes['tar:s3']).toEqual({ x: -300, y: 900 });
  });

  it('concluir objetivo conclui tarefas pendentes (preservando concluidaEm anterior), atualiza cartão/painel para 100% e remove pendências da tela Hoje (#40)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const ontem = dataDaquiADias(-1);
    const amanha = dataDaquiADias(1);
    const concluidaOriginal = '2026-11-28T09:15:00.000Z';

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Curso TypeScript',
            nomeUnidade: 'Aula',
            primeiraUnidade: 1,
            ultimaUnidade: 4,
            tarefasPorUnidade: 1,
            prazo: amanha,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-28T08:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Aula 1',
            dataPlanejada: ontem,
            status: 'feita',
            concluidaEm: concluidaOriginal,
          },
          {
            id: 'tar-2',
            objetivoId: 'obj-1',
            unidade: 2,
            parte: 1,
            titulo: 'Aula 2',
            dataPlanejada: ontem,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-3',
            objetivoId: 'obj-1',
            unidade: 3,
            parte: 1,
            titulo: 'Aula 3',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-4',
            objetivoId: 'obj-1',
            unidade: 4,
            parte: 1,
            titulo: 'Aula 4',
            dataPlanejada: amanha,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: {
          posicoes: {
            'obj:obj-1': { x: 0, y: 0 },
            'tar:tar-1': { x: 320, y: 0 },
            'tar:tar-2': { x: 320, y: 90 },
            'tar:tar-3': { x: 320, y: 180 },
            'tar:tar-4': { x: 320, y: 270 },
          },
        },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Curso TypeScript/i }));
    const painel = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    expect(within(painel).getByText('1/4 tarefas (25%)')).toBeTruthy();

    await user.click(
      within(painel).getByRole('button', { name: /Concluir objetivo/i }),
    );

    expect(within(painel).getByText('4/4 tarefas (100%)')).toBeTruthy();
    expect(within(painel).getByText('0 tarefas restantes')).toBeTruthy();
    expect(within(painel).getByText('Sem pendências')).toBeTruthy();
    expect(
      (
        within(painel).getByRole('button', {
          name: /Distribuir/i,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    const botaoObjetivo = screen.getByRole('button', {
      name: /Curso TypeScript/i,
    });
    expect(within(botaoObjetivo).getByText('4/4 tarefas')).toBeTruthy();
    expect(within(botaoObjetivo).getByText('100%')).toBeTruthy();
    expect(within(botaoObjetivo).getByText('0 tarefas restantes')).toBeTruthy();
    expect(within(botaoObjetivo).getByText('Sem pendências')).toBeTruthy();
    expect(within(botaoObjetivo).getByText('Concluído')).toBeTruthy();

    const salvo = lerMapaPrincipalSalvo();
    expect(salvo.tarefas.map((t: { status: string }) => t.status)).toEqual([
      'feita',
      'feita',
      'feita',
      'feita',
    ]);
    expect(salvo.tarefas[0].concluidaEm).toBe(concluidaOriginal);
    for (const tarefa of salvo.tarefas.slice(1)) {
      expect(typeof tarefa.concluidaEm).toBe('string');
      expect(tarefa.concluidaEm.length).toBeGreaterThan(0);
    }

    // Na tela Hoje, nenhuma tarefa desse objetivo aparece pendente ou atrasada
    const nav = screen.getByRole('navigation', { name: /Navegação principal/i });
    await user.click(within(nav).getByRole('link', { name: /Hoje/i }));

    expect(screen.queryByText(/Atrasada/i)).toBeNull();
    expect(screen.queryByText(/Próxima melhor tarefa/i)).toBeNull();
    expect(screen.getByText('1 de 1')).toBeTruthy();
    const botaoConcluirHoje = screen.queryByRole('button', {
      name: /Concluir tarefa Aula 3/i,
    });
    expect(botaoConcluirHoje).toBeNull();
  });

  it('concluir Meta no Mapa fecha filhos ativos e suas tarefas mantendo filhos pausados intactos (#40)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'meta-1',
            titulo: 'Meta Carreira',
            paiId: null,
            importancia: 5,
            recompensa: 'Jantar especial',
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-28T08:00:00.000Z',
          },
          {
            id: 'filho-ativo',
            titulo: 'Filho Ativo',
            paiId: 'meta-1',
            importancia: 4,
            recompensa: null,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-11-28T08:01:00.000Z',
          },
          {
            id: 'filho-pausado',
            titulo: 'Filho Pausado',
            paiId: 'meta-1',
            importancia: 2,
            recompensa: null,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'pausado',
            criadoEm: '2026-11-28T08:02:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'ta-1',
            objetivoId: 'filho-ativo',
            unidade: 1,
            parte: 1,
            titulo: 'Ativa 1',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'ta-2',
            objetivoId: 'filho-ativo',
            unidade: 2,
            parte: 1,
            titulo: 'Ativa 2',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tp-1',
            objetivoId: 'filho-pausado',
            unidade: 1,
            parte: 1,
            titulo: 'Pausada 1',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: {
          posicoes: {
            'obj:meta-1': { x: 0, y: 0 },
            'obj:filho-ativo': { x: 320, y: 0 },
            'obj:filho-pausado': { x: 320, y: 200 },
            'tar:ta-1': { x: 640, y: 0 },
            'tar:ta-2': { x: 640, y: 90 },
            'tar:tp-1': { x: 640, y: 200 },
          },
        },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Meta Carreira/i }));
    const painel = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });

    await user.click(
      within(painel).getByRole('button', { name: /Concluir objetivo/i }),
    );

    const cardMeta = screen.getByRole('button', { name: /Meta Carreira/i });
    const cardAtivo = screen.getByRole('button', { name: /Filho Ativo/i });
    const cardPausado = screen.getByRole('button', { name: /Filho Pausado/i });

    expect(within(cardMeta).getByText('2/2 tarefas')).toBeTruthy();
    expect(within(cardMeta).getByText('100%')).toBeTruthy();
    expect(within(cardMeta).getByText('Concluído')).toBeTruthy();

    expect(within(cardAtivo).getByText('2/2 tarefas')).toBeTruthy();
    expect(within(cardAtivo).getByText('Concluído')).toBeTruthy();

    expect(within(cardPausado).getByText('0/1 tarefas')).toBeTruthy();
    expect(within(cardPausado).getByText('Pausado')).toBeTruthy();
  });

  it('permite organizar a direção dos objetivos filhos de uma Meta pelo PainelObjetivo e alinhar múltiplos objetivos pelo PainelSelecaoLote', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'meta-1',
            titulo: 'Meta Carreira',
            paiId: null,
            importancia: 5,
            recompensa: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'filho-1',
            titulo: 'Filho A',
            paiId: 'meta-1',
            importancia: 3,
            recompensa: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:01:00.000Z',
          },
          {
            id: 'filho-2',
            titulo: 'Filho B',
            paiId: 'meta-1',
            importancia: 3,
            recompensa: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:02:00.000Z',
          },
          {
            id: 'outra',
            titulo: 'Meta Saúde',
            paiId: null,
            importancia: 4,
            recompensa: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:03:00.000Z',
          },
        ],
        tarefas: [],
        mapa: {
          posicoes: {
            'obj:meta-1': { x: 100, y: 200 },
            'obj:filho-1': { x: 500, y: 50 },
            'obj:filho-2': { x: 500, y: 400 },
            'obj:outra': { x: 100, y: 900 },
          },
        },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    // 1. Organiza objetivos filhos de Meta Carreira na direção Abaixo pelo PainelObjetivo
    fireEvent.click(screen.getByRole('button', { name: /Meta Carreira/i }));
    const painel = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    await user.click(within(painel).getByRole('radio', { name: /Abaixo/i }));
    await user.click(
      within(painel).getByRole('button', { name: /Organizar objetivos/i }),
    );

    let salvo = lerMapaPrincipalSalvo();
    expect(salvo.mapa.direcoes).toEqual({ 'meta-1': 'abaixo' });
    expect(salvo.mapa.posicoes['obj:meta-1']).toEqual({ x: 100, y: 200 });
    expect(salvo.mapa.posicoes['obj:filho-1']).toEqual({ x: -68, y: 536 });
    expect(salvo.mapa.posicoes['obj:filho-2']).toEqual({ x: 268, y: 536 });
    expect(salvo.mapa.posicoes['obj:outra']).toEqual({ x: 100, y: 900 });

    // 2. Abre Selecionar vários (Meta Carreira já vem selecionada), marca Meta Saúde e alinha lado a lado (Direita)
    await user.click(
      screen.getByRole('button', { name: /Selecionar vários/i }),
    );
    const painelLote = screen.getByRole('complementary', {
      name: /Seleção em lote/i,
    });
    expect(
      (within(painelLote).getByLabelText(/Meta Carreira/i) as HTMLInputElement)
        .checked,
    ).toBe(true);
    await user.click(within(painelLote).getByLabelText(/Meta Saúde/i));
    await user.click(
      within(painelLote).getByRole('radio', { name: /Direita/i }),
    );
    await user.click(
      within(painelLote).getByRole('button', {
        name: /Organizar selecionados/i,
      }),
    );

    salvo = lerMapaPrincipalSalvo();
    // Meta Saúde fica à direita da subárvore de Meta Carreira sem sobrepor filho-2
    expect(salvo.mapa.posicoes['obj:outra'].x).toBeGreaterThanOrEqual(
      salvo.mapa.posicoes['obj:filho-2'].x + 260 + 60,
    );
    // Direção interna de Meta Carreira não foi sobrescrita ao alinhar metas entre si
    expect(salvo.mapa.direcoes).toEqual({ 'meta-1': 'abaixo' });
  });

  it('recolhe e expande tarefas de objetivo e subárvore de Meta no Mapa com persistência, mantendo Hoje, progresso e prioridade intactos (#34)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo = dataDaquiADias(4);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'meta-carreira',
            titulo: 'Meta Carreira',
            paiId: null,
            importancia: 5,
            recompensa: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-ts',
            titulo: 'Curso TypeScript',
            paiId: 'meta-carreira',
            importancia: 4,
            recompensa: null,
            nomeUnidade: 'Aula',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:01:00.000Z',
          },
          {
            id: 'obj-saude',
            titulo: 'Corrida',
            paiId: null,
            importancia: 3,
            recompensa: null,
            nomeUnidade: 'Treino',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:02:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 't-ts-1',
            objetivoId: 'obj-ts',
            unidade: 1,
            parte: 1,
            titulo: 'Aula TS 1',
            dataPlanejada: hoje,
            status: 'feita',
            concluidaEm: '2026-12-01T11:00:00.000Z',
          },
          {
            id: 't-ts-2',
            objetivoId: 'obj-ts',
            unidade: 2,
            parte: 1,
            titulo: 'Aula TS 2',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-saude-1',
            objetivoId: 'obj-saude',
            unidade: 1,
            parte: 1,
            titulo: 'Treino 5km',
            dataPlanejada: hoje,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-solta',
            objetivoId: null,
            unidade: null,
            parte: null,
            titulo: 'Tarefa Solta Visível',
            dataPlanejada: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: {
          posicoes: {
            'obj:meta-carreira': { x: 0, y: 0 },
            'obj:obj-ts': { x: 320, y: 0 },
            'tar:t-ts-1': { x: 640, y: 0 },
            'tar:t-ts-2': { x: 860, y: 44 },
            'obj:obj-saude': { x: 0, y: 340 },
            'tar:t-saude-1': { x: 320, y: 340 },
            'tar:t-solta': { x: 640, y: 340 },
          },
        },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    const { unmount } = render(<App />);

    // Todas as tarefas estão visíveis inicialmente
    expect(screen.getByRole('button', { name: /Aula TS 1/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Aula TS 2/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Treino 5km/i })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Tarefa Solta Visível/i }),
    ).toBeTruthy();

    // 1. Recolhe Curso TypeScript direto no card do objetivo
    const botaoRecolherTs = screen
      .getAllByRole('button', { name: /Recolher/i })
      .find(
        (botao) =>
          botao.getAttribute('title') ===
          'Recolher tarefas de Curso TypeScript',
      );
    expect(botaoRecolherTs).toBeTruthy();
    expect(botaoRecolherTs?.getAttribute('aria-expanded')).toBe('true');

    await user.click(botaoRecolherTs!);

    // Tarefas de Curso TypeScript somem do canvas; progresso, demais objetivos e tarefa solta permanecem
    expect(screen.queryByRole('button', { name: /Aula TS 1/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Aula TS 2/i })).toBeNull();
    expect(screen.getByRole('button', { name: /Treino 5km/i })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Tarefa Solta Visível/i }),
    ).toBeTruthy();

    const cardTs = screen.getByRole('button', { name: /Curso TypeScript/i });
    expect(within(cardTs).getByText('1/2 tarefas')).toBeTruthy();
    expect(within(cardTs).getByText('50%')).toBeTruthy();
    expect(within(cardTs).getByText(/2 tarefas ocultas/i)).toBeTruthy();

    const botaoMostrarTs = screen.getByRole('button', {
      name: /Mostrar 2 tarefas/i,
    });
    expect(botaoMostrarTs.getAttribute('aria-expanded')).toBe('false');

    // Estado recolhido é persistido no localStorage sem perder posições das tarefas ocultas
    const salvoAposRecolher = lerMapaPrincipalSalvo();
    expect(salvoAposRecolher.mapa.recolhidos).toEqual(['obj-ts']);
    expect(salvoAposRecolher.mapa.posicoes['tar:t-ts-2']).toEqual({
      x: 860,
      y: 44,
    });

    // 2. Navegar para Hoje continua exibindo normalmente a tarefa pendente de Curso TypeScript
    await user.click(screen.getByRole('link', { name: /^Hoje$/i }));
    const listaHojeRecolhido = screen.getByRole('list', {
      name: /Tarefas de hoje/i,
    });
    expect(within(listaHojeRecolhido).getByText('Aula TS 2')).toBeTruthy();
    expect(within(listaHojeRecolhido).getByText('Treino 5km')).toBeTruthy();

    // Voltar para o Mapa preserva o objetivo recolhido
    await user.click(screen.getByRole('link', { name: /^Mapa$/i }));
    expect(screen.queryByRole('button', { name: /Aula TS 2/i })).toBeNull();

    // Recarregar o app também preserva o estado recolhido
    unmount();
    render(<App />);
    expect(screen.queryByRole('button', { name: /Aula TS 2/i })).toBeNull();

    // 3. Expandir pelo teclado (Enter no botão Mostrar) traz as tarefas de volta
    const botaoMostrarAposReload = screen.getByRole('button', {
      name: /Mostrar 2 tarefas/i,
    });
    botaoMostrarAposReload.focus();
    await user.keyboard('{Enter}');

    expect(screen.getByRole('button', { name: /Aula TS 1/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Aula TS 2/i })).toBeTruthy();

    // 4. Recolher Meta Carreira oculta o objetivo filho e suas tarefas, preservando Corrida e tarefa solta
    const botaoRecolherMeta = screen
      .getAllByRole('button', { name: /Recolher/i })
      .find(
        (botao) =>
          botao.getAttribute('title') ===
          'Recolher objetivos e tarefas de Meta Carreira',
      );
    expect(botaoRecolherMeta).toBeTruthy();
    await user.click(botaoRecolherMeta!);

    expect(
      screen.queryByRole('button', { name: /Curso TypeScript/i }),
    ).toBeNull();
    expect(screen.queryByRole('button', { name: /Aula TS 2/i })).toBeNull();
    expect(screen.getByRole('button', { name: /Corrida/i })).toBeTruthy();

    const cardMeta = screen.getByRole('button', { name: /Meta Carreira/i });
    expect(
      within(cardMeta).getByText(/1 objetivo e 2 tarefas ocultos/i),
    ).toBeTruthy();

    // 5. Ranking de prioridade no PainelResumo continua considerando Curso TypeScript e clicar nele expande a Meta pai
    await user.click(screen.getByRole('button', { name: /Resumo/i }));
    const painelResumo = screen.getByRole('complementary', {
      name: /Resumo de prioridade/i,
    });
    const listaRanking = within(painelResumo).getByRole('list', {
      name: /Ranking de prioridade/i,
    });
    expect(within(listaRanking).getByText(/Curso TypeScript/i)).toBeTruthy();

    await user.click(
      within(listaRanking).getByRole('button', { name: /Curso TypeScript/i }),
    );
    const painelObjetivoTs = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    expect(
      screen.getByRole('button', { name: /Curso TypeScript/i }),
    ).toBeTruthy();

    // 6. Equivalente acessível no PainelObjetivo recolhe e reexibe as tarefas pelo painel
    await user.click(
      within(painelObjetivoTs).getByRole('button', {
        name: /Recolher tarefas no Mapa/i,
      }),
    );
    expect(screen.queryByRole('button', { name: /Aula TS 2/i })).toBeNull();
    await user.click(
      within(painelObjetivoTs).getByRole('button', {
        name: /Mostrar 2 tarefas no Mapa/i,
      }),
    );
    expect(screen.getByRole('button', { name: /Aula TS 2/i })).toBeTruthy();
  });

  it('anima saída e entrada dos nós ao recolher/expandir no modo normal e desativa movimento quando animações estão reduzidas (#34)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo = dataDaquiADias(4);

    function semear(animacoes: 'normal' | 'reduzida') {
      window.localStorage.setItem(
        ambiente.storageKey,
        JSON.stringify({
          versao: 1,
          objetivos: [
            {
              id: 'obj-1',
              titulo: 'Objetivo Animado',
              paiId: null,
              importancia: 3,
              recompensa: null,
              nomeUnidade: 'Tarefa',
              primeiraUnidade: 1,
              ultimaUnidade: 1,
              tarefasPorUnidade: 1,
              prazo,
              diasAtivos: [0, 1, 2, 3, 4, 5, 6],
              status: 'ativo',
              criadoEm: '2026-12-01T10:00:00.000Z',
            },
          ],
          tarefas: [
            {
              id: 't1',
              objetivoId: 'obj-1',
              unidade: 1,
              parte: 1,
              titulo: 'Tarefa Animada 1',
              dataPlanejada: hoje,
              status: 'pendente',
              concluidaEm: null,
            },
          ],
          mapa: {
            posicoes: {
              'obj:obj-1': { x: 0, y: 0 },
              'tar:t1': { x: 320, y: 0 },
            },
          },
          configuracoes: { limiteDiarioTarefas: 6, animacoes },
        }),
      );
    }

    // 1. Modo normal: recolher aplica classe de saída com aria-hidden; expandir aplica classe de entrada
    semear('normal');
    const { container, unmount } = render(<App />);

    await user.click(screen.getByRole('button', { name: /Recolher tarefas/i }));
    const saindo = container.querySelector('.animacao-recolher-no-mapa');
    expect(saindo).not.toBeNull();
    expect(saindo?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(
      screen.queryByRole('button', { name: /Tarefa Animada 1/i }),
    ).toBeNull();

    await user.click(screen.getByRole('button', { name: /Mostrar 1 tarefa/i }));
    expect(container.querySelector('.animacao-expandir-no-mapa')).not.toBeNull();
    expect(
      screen.getByRole('button', { name: /Tarefa Animada 1/i }),
    ).toBeTruthy();

    // 2. Modo reduzida: não renderiza nós em transição nem classes de animação de recolhimento
    unmount();
    semear('reduzida');
    const reduzido = render(<App />);

    await user.click(screen.getByRole('button', { name: /Recolher tarefas/i }));
    expect(
      reduzido.container.querySelector('.animacao-recolher-no-mapa'),
    ).toBeNull();

    await user.click(screen.getByRole('button', { name: /Mostrar 1 tarefa/i }));
    expect(
      reduzido.container.querySelector('.animacao-expandir-no-mapa'),
    ).toBeNull();
  });

  it('exibe avatar personalizado e atalhos separados de link nos nós do Mapa sem interferir na seleção e persiste edição de link da tarefa (#37)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo = dataDaquiADias(5);
    const pngValido =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-curso',
            titulo: 'Curso React',
            paiId: null,
            prioridade: 'alta',
            recompensa: null,
            link: 'https://react.dev/learn',
            iconeDataUrl: pngValido,
            nomeUnidade: 'Aula',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-aula-1',
            objetivoId: 'obj-curso',
            unidade: 1,
            parte: 1,
            titulo: 'Aula 1',
            dataPlanejada: hoje,
            prioridade: 'media',
            link: 'https://react.dev/learn/your-first-component',
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: {
          posicoes: {
            'obj:obj-curso': { x: 0, y: 0 },
            'tar:tar-aula-1': { x: 320, y: 0 },
          },
        },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    const { container } = render(<App />);

    // Avatar personalizado renderizado no NoObjetivo
    const imagemAvatar = container.querySelector(
      `img[src="${pngValido}"]`,
    ) as HTMLImageElement | null;
    expect(imagemAvatar).not.toBeNull();

    // Atalho de link separado no NoObjetivo abre em nova aba e não abre o PainelObjetivo ao clicar
    const linkObjetivo = screen.getByRole('link', {
      name: /Abrir link de Curso React em nova aba/i,
    });
    expect(linkObjetivo.getAttribute('href')).toBe('https://react.dev/learn');
    expect(linkObjetivo.getAttribute('target')).toBe('_blank');
    expect(linkObjetivo.getAttribute('rel')).toBe('noopener noreferrer');
    fireEvent.click(linkObjetivo);
    expect(
      screen.queryByRole('complementary', { name: /Detalhes do objetivo/i }),
    ).toBeNull();

    // Atalho de link separado no NoTarefa
    const linkTarefa = screen.getByRole('link', {
      name: /Abrir link de Aula 1 em nova aba/i,
    });
    expect(linkTarefa.getAttribute('href')).toBe(
      'https://react.dev/learn/your-first-component',
    );
    fireEvent.click(linkTarefa);
    expect(
      screen.queryByRole('complementary', { name: /Detalhes da tarefa/i }),
    ).toBeNull();

    // Selecionar o nó da tarefa abre o PainelTarefa e permite editar e persistir o link
    fireEvent.click(screen.getByRole('button', { name: /Aula 1/i }));
    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    const campoLink = within(painelTarefa).getByLabelText(
      /^Link \(opcional\)$/i,
    );
    await user.clear(campoLink);
    await user.type(campoLink, 'https://react.dev/reference/react');
    await user.click(
      within(painelTarefa).getByRole('button', { name: /Salvar alterações/i }),
    );

    const salvo = lerMapaPrincipalSalvo();
    expect(
      salvo.tarefas.find((t: { id: string }) => t.id === 'tar-aula-1')?.link,
    ).toBe('https://react.dev/reference/react');
  });

  it('permite modificar a data planejada da tarefa pelo PainelTarefa refletindo no Mapa e em Hoje', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const amanha = dataDaquiADias(1);
    const prazo = dataDaquiADias(5);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Projeto',
            paiId: null,
            prioridade: 'media',
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Escrever docs',
            dataPlanejada: amanha,
            prioridade: 'media',
            link: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: {
          posicoes: {
            'obj:obj-1': { x: 0, y: 0 },
            'tar:tar-1': { x: 320, y: 0 },
          },
        },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Escrever docs/i }));
    const painel = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    const campoData = within(painel).getByLabelText(
      /Data planejada \(opcional\)/i,
    ) as HTMLInputElement;
    expect(campoData.value).toBe(amanha);

    await user.clear(campoData);
    await user.type(campoData, hoje);
    await user.click(
      within(painel).getByRole('button', { name: /Salvar alterações/i }),
    );

    const salvo = lerMapaPrincipalSalvo();
    expect(
      salvo.tarefas.find((t: { id: string }) => t.id === 'tar-1')?.dataPlanejada,
    ).toBe(hoje);

    // Ao navegar para Hoje, a tarefa agora aparece na lista de hoje
    const nav = screen.getByRole('navigation', { name: /Navegação principal/i });
    await user.click(within(nav).getByRole('link', { name: /Hoje/i }));
    const listaHoje = screen.getByRole('list', { name: /Tarefas de hoje/i });
    expect(within(listaHoje).getByText('Escrever docs')).toBeTruthy();
  });

  it('exibe ícone personalizado da tarefa no nó do Mapa, no PainelTarefa e na tela Hoje', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo = dataDaquiADias(5);
    const pngTarefa =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Backend',
            paiId: null,
            prioridade: 'media',
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Configurar banco',
            dataPlanejada: hoje,
            prioridade: 'media',
            link: null,
            iconeDataUrl: pngTarefa,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: {
          posicoes: {
            'obj:obj-1': { x: 0, y: 0 },
            'tar:tar-1': { x: 320, y: 0 },
          },
        },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    // Ícone personalizado aparece no NoTarefa no Mapa
    const botaoTarefa = screen.getByRole('button', {
      name: /Configurar banco/i,
    });
    expect(botaoTarefa.querySelector(`img[src="${pngTarefa}"]`)).not.toBeNull();

    // Ícone aparece também na lista Hoje e na Próxima melhor tarefa
    const nav = screen.getByRole('navigation', { name: /Navegação principal/i });
    await user.click(within(nav).getByRole('link', { name: /Hoje/i }));

    const listaHoje = screen.getByRole('list', { name: /Tarefas de hoje/i });
    expect(listaHoje.querySelector(`img[src="${pngTarefa}"]`)).not.toBeNull();

    const destaque = screen.getByRole('region', {
      name: /Próxima melhor tarefa/i,
    });
    expect(destaque.querySelector(`img[src="${pngTarefa}"]`)).not.toBeNull();
  });

  it('exibe ícone padrão circular nas tarefas sem imagem no Mapa, no PainelTarefa e em Hoje (#51)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const prazo = dataDaquiADias(5);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Estudos',
            paiId: null,
            prioridade: 'media',
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Ler capítulo 1',
            dataPlanejada: hoje,
            prioridade: 'media',
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: {
          posicoes: {
            'obj:obj-1': { x: 0, y: 0 },
            'tar:tar-1': { x: 320, y: 0 },
          },
        },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    // NoTarefa exibe ícone padrão circular de tarefa
    const botaoTarefa = screen.getByRole('button', {
      name: /Ler capítulo 1/i,
    });
    expect(
      botaoTarefa.querySelector('[data-avatar-padrao="tarefa"]'),
    ).not.toBeNull();

    // PainelTarefa também exibe o ícone padrão no cabeçalho
    fireEvent.click(botaoTarefa);
    const painel = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    expect(
      painel.querySelector('h3')?.parentElement?.querySelector(
        '[data-avatar-padrao="tarefa"]',
      ),
    ).not.toBeNull();

    // Hoje exibe o ícone padrão na lista e na Próxima melhor tarefa
    const nav = screen.getByRole('navigation', { name: /Navegação principal/i });
    await user.click(within(nav).getByRole('link', { name: /Hoje/i }));

    const listaHoje = screen.getByRole('list', { name: /Tarefas de hoje/i });
    expect(
      listaHoje.querySelector('[data-avatar-padrao="tarefa"]'),
    ).not.toBeNull();

    const destaque = screen.getByRole('region', {
      name: /Próxima melhor tarefa/i,
    });
    expect(
      destaque.querySelector('[data-avatar-padrao="tarefa"]'),
    ).not.toBeNull();

    // Escolher "Sem ícone" na tarefa oculta o ícone no Hoje e no Mapa e persiste no storage
    await user.click(
      within(listaHoje).getByRole('button', { name: /^Ler capítulo 1/i }),
    );
    const painelHoje = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    await user.click(
      within(painelHoje).getByRole('button', { name: /Sem ícone/i }),
    );
    await user.click(
      within(painelHoje).getByRole('button', { name: /Salvar alterações/i }),
    );

    expect(listaHoje.querySelector('[data-avatar-padrao="tarefa"]')).toBeNull();
    expect(destaque.querySelector('[data-avatar-padrao="tarefa"]')).toBeNull();

    await user.click(within(nav).getByRole('link', { name: /^Mapa$/i }));
    const noTarefaSemIcone = screen.getByRole('button', {
      name: /Ler capítulo 1/i,
    });
    expect(
      noTarefaSemIcone.querySelector('[data-avatar-padrao="tarefa"]'),
    ).toBeNull();
  });

  it('bloqueia com alerta criar objetivo, agendar tarefa e distribuir quando um dia ultrapassa o limite diário (#55)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);
    const amanha = dataDaquiADias(1);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Objetivo Atual',
            paiId: null,
            prioridade: 'media',
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-2',
            titulo: 'Objetivo Para Distribuir',
            paiId: null,
            prioridade: 'media',
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:05:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa de Hoje',
            dataPlanejada: hoje,
            prioridade: 'media',
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-2',
            objetivoId: 'obj-2',
            unidade: null,
            parte: null,
            titulo: 'Tarefa Sem Data',
            dataPlanejada: null,
            prioridade: 'media',
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: {
          posicoes: {
            'obj:obj-1': { x: 0, y: 0 },
            'tar:tar-1': { x: 320, y: 0 },
            'obj:obj-2': { x: 0, y: 320 },
            'tar:tar-2': { x: 320, y: 320 },
          },
        },
        configuracoes: { limiteDiarioTarefas: 1 },
      }),
    );

    render(<App />);

    // 1) Criar objetivo com 1 tarefa para hoje (limite 1 já ocupado) -> bloqueado com alerta e formulário segue aberto
    await user.click(screen.getByRole('button', { name: /Novo objetivo/i }));
    const formNovo = screen.getByRole('complementary', {
      name: /Novo objetivo/i,
    });
    await user.type(
      within(formNovo).getByLabelText(/Título do objetivo/i),
      'Objetivo Bloqueado',
    );
    const campoQtd = within(formNovo).getByLabelText(/Quantidade de tarefas/i);
    await user.clear(campoQtd);
    await user.type(campoQtd, '1');
    const campoPrazo = within(formNovo).getByLabelText(/Prazo/i);
    await user.clear(campoPrazo);
    await user.type(campoPrazo, hoje);
    await user.click(
      within(formNovo).getByRole('button', { name: /Criar objetivo/i }),
    );

    expect(within(formNovo).getByRole('alert').textContent).toMatch(
      /ultrapassa seu limite diário/i,
    );
    expect(screen.queryByText('Objetivo Bloqueado')).toBeNull();
    await user.click(
      within(formNovo).getByRole('button', { name: /Fechar formulário/i }),
    );

    // 2) Tentar agendar Tarefa Sem Data para hoje -> alerta bloqueante; mudar para amanhã -> salva
    fireEvent.click(screen.getByRole('button', { name: /Tarefa Sem Data/i }));
    const painelTar = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    const campoData = within(painelTar).getByLabelText(
      /Data planejada \(opcional\)/i,
    );
    await user.type(campoData, hoje);
    expect(within(painelTar).getByRole('alert').textContent).toMatch(
      /Limite diário atingido/i,
    );
    await user.click(
      within(painelTar).getByRole('button', { name: /Salvar alterações/i }),
    );
    expect(within(painelTar).queryByText(/Alterações salvas/i)).toBeNull();

    // Tentar Distribuir obj-2 (prazo = hoje, já cheio) -> alerta bloqueante no PainelObjetivo
    await user.click(
      within(painelTar).getByRole('button', {
        name: /Fechar painel da tarefa/i,
      }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Objetivo Para Distribuir/i }),
    );
    const painelObj = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    await user.click(
      within(painelObj).getByRole('button', { name: /^Distribuir$/i }),
    );
    expect(within(painelObj).getByRole('alert').textContent).toMatch(
      /Não foi possível distribuir Objetivo Para Distribuir/i,
    );

    // Agendar Tarefa Sem Data para amanhã (livre) -> permitido e salvo
    await user.click(
      within(painelObj).getByRole('button', {
        name: /Fechar painel do objetivo/i,
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: /Tarefa Sem Data/i }));
    const painelTar2 = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    await user.type(
      within(painelTar2).getByLabelText(/Data planejada \(opcional\)/i),
      amanha,
    );
    await user.click(
      within(painelTar2).getByRole('button', { name: /Salvar alterações/i }),
    );
    expect(within(painelTar2).getByRole('status').textContent).toMatch(
      /Alterações salvas/i,
    );

    const salvo = lerMapaPrincipalSalvo();
    expect(
      salvo.tarefas.find((t: { id: string }) => t.id === 'tar-2')
        ?.dataPlanejada,
    ).toBe(amanha);
  });

  it('encadeia tarefas em sequência no PainelObjetivo, bloqueia conclusão no Mapa e destrava ao concluir o pré-requisito (#57)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Curso React',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'media',
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Aula',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: dataDaquiADias(5),
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 't-1',
            objetivoId: 'obj-1',
            bloqueadaPorIds: [],
            unidade: 1,
            parte: 1,
            titulo: 'Aula 1',
            dataPlanejada: hoje,
            prioridade: 'media',
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-2',
            objetivoId: 'obj-1',
            bloqueadaPorIds: [],
            unidade: 2,
            parte: 1,
            titulo: 'Aula 2',
            dataPlanejada: hoje,
            prioridade: 'media',
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6, animacoes: 'normal' },
      }),
    );

    render(<App />);

    // Abre PainelObjetivo e aciona Encadear em sequência
    fireEvent.click(screen.getByRole('button', { name: /Curso React/i }));
    const painelObj = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    await user.click(
      within(painelObj).getByRole('button', { name: /Encadear em sequência/i }),
    );
    await user.click(
      within(painelObj).getByRole('button', {
        name: /Fechar painel do objetivo/i,
      }),
    );

    // Nó de Aula 2 exibe selo de bloqueio no Mapa
    const noAula2 = screen.getByRole('button', { name: /Aula 2/i });
    expect(within(noAula2).getByText(/Bloqueada por: Aula 1/i)).toBeTruthy();

    // PainelTarefa de Aula 2 desabilita Concluir tarefa
    fireEvent.click(noAula2);
    const painelAula2 = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    expect(
      (
        within(painelAula2).getByRole('button', {
          name: /Concluir tarefa/i,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    // Concluir Aula 1 destrava Aula 2 no Mapa e no PainelTarefa
    fireEvent.click(screen.getByRole('button', { name: /^Aula 1\b/i }));
    const painelAula1 = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    await user.click(
      within(painelAula1).getByRole('button', { name: /Concluir tarefa/i }),
    );

    const noAula2Liberada = screen.getByRole('button', { name: /Aula 2/i });
    expect(within(noAula2Liberada).queryByText(/Bloqueada/i)).toBeNull();
    fireEvent.click(noAula2Liberada);
    const painelAula2Liberada = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    expect(
      (
        within(painelAula2Liberada).getByRole('button', {
          name: /Concluir tarefa/i,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });

  it('desambigua bloqueador homônimo e expande objetivo recolhido ao clicar para ir ao pré-requisito (#57)', async () => {
    const user = userEvent.setup();
    const hoje = dataDaquiADias(0);

    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-l',
            titulo: 'L',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'media',
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 9,
            tarefasPorUnidade: 1,
            prazo: dataDaquiADias(5),
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-t6',
            titulo: 'Teste 6',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'media',
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 9,
            tarefasPorUnidade: 1,
            prazo: dataDaquiADias(5),
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 't-l-9',
            objetivoId: 'obj-l',
            bloqueadaPorIds: [],
            unidade: 9,
            parte: 1,
            titulo: 'Tarefa 9',
            dataPlanejada: hoje,
            prioridade: 'media',
            link: null,
            iconeDataUrl: null,
            status: 'feita',
            concluidaEm: '2026-12-08T10:00:00.000Z',
          },
          {
            id: 't-t6-9',
            objetivoId: 'obj-t6',
            bloqueadaPorIds: [],
            unidade: 9,
            parte: 1,
            titulo: 'Tarefa 9',
            dataPlanejada: hoje,
            prioridade: 'media',
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-10',
            objetivoId: null,
            bloqueadaPorIds: ['t-t6-9'],
            unidade: null,
            parte: 1,
            titulo: 'Tarefa 10',
            dataPlanejada: null,
            prioridade: 'media',
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {}, recolhidos: ['obj-t6'] },
        configuracoes: { limiteDiarioTarefas: 6, animacoes: 'normal' },
      }),
    );

    render(<App />);

    // Tarefa 10 mostra o objetivo do bloqueador homônimo no card do Mapa
    const noTarefa10 = screen.getByRole('button', { name: /Tarefa 10/i });
    expect(
      within(noTarefa10).getByText(/Bloqueada por: Tarefa 9 \(Teste 6\)/i),
    ).toBeTruthy();

    // Abre PainelTarefa de Tarefa 10 e clica no pré-requisito oculto
    fireEvent.click(noTarefa10);
    const painel10 = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    expect(
      within(painel10).getByText(/Teste 6 · Pendente \(bloqueando\)/i),
    ).toBeTruthy();

    await user.click(
      within(painel10).getByRole('button', {
        name: /Ir para pré-requisito Tarefa 9/i,
      }),
    );

    // Expandiu Teste 6 e abriu PainelTarefa da Tarefa 9 de Teste 6; concluir destrava Tarefa 10
    const painel9 = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    expect(within(painel9).getByText('Tarefa 9')).toBeTruthy();
    expect(
      (within(painel9).getByLabelText(/^Objetivo$/i) as HTMLSelectElement).value,
    ).toBe('obj-t6');

    await user.click(
      within(painel9).getByRole('button', { name: /Concluir tarefa/i }),
    );

    const noTarefa10Liberada = screen.getByRole('button', {
      name: /Tarefa 10/i,
    });
    expect(within(noTarefa10Liberada).queryByText(/Bloqueada/i)).toBeNull();
  });
});

function simularMatchMedia(consultasAtivas: readonly string[]) {
  const original = window.matchMedia;
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: consultasAtivas.includes(query),
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
  return () => {
    window.matchMedia = original;
  };
}

describe('Usabilidade mobile e toque no Mapa (#64)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/mapa/mapa-principal';
  });

  it('ancora o dock unificado (+, Organizar, Selecionar e Resumo) no rodapé no mobile (< md), oferece menu (+) acessível e posiciona o zoom horizontal no canto superior direito (#64, #70)', async () => {
    const user = userEvent.setup();
    const restaurarMedia = simularMatchMedia([
      '(max-width: 767px)',
      '(max-width: 639px)',
      '(pointer: coarse)',
    ]);

    try {
      const hoje = dataDaquiADias(0);
      window.localStorage.setItem(
        ambiente.storageKey,
        JSON.stringify({
          versao: 1,
          objetivos: [
            {
              id: 'obj-m1',
              titulo: 'Objetivo Mobile',
              paiId: null,
              bloqueadoPorIds: [],
              prioridade: 'alta',
              nomeUnidade: 'Tarefa',
              primeiraUnidade: 1,
              ultimaUnidade: 1,
              tarefasPorUnidade: 1,
              prazo: hoje,
              diasAtivos: [0, 1, 2, 3, 4, 5, 6],
              status: 'ativo',
              criadoEm: '2026-12-01T10:00:00.000Z',
            },
          ],
          tarefas: [
            {
              id: 'tar-m1',
              objetivoId: 'obj-m1',
              bloqueadaPorIds: [],
              unidade: 1,
              parte: 1,
              titulo: 'Tarefa Mobile 1',
              dataPlanejada: hoje,
              prioridade: 'media',
              status: 'pendente',
              concluidaEm: null,
            },
          ],
          mapa: { posicoes: {} },
          configuracoes: { limiteDiarioTarefas: 6, animacoes: 'reduzida' },
        }),
      );

      render(<App />);

      const toolbar = screen.getByRole('toolbar', { name: /Ações do Mapa/i });
      // No mobile, o dock inferior unificado reúne +, Organizar, Selecionar e Resumo
      expect(toolbar.getAttribute('data-posicao')).toBe('inferior');
      expect(toolbar.parentElement?.className).toContain('bottom-[');
      expect(toolbar.parentElement?.className).toContain('--safe-bottom');
      expect(toolbar.parentElement?.className).not.toMatch(/(?:^|\s)top-2(?:\s|$)/);

      const botoesBarra = within(toolbar).getAllByRole('button');
      expect(botoesBarra).toHaveLength(4);
      for (const botao of botoesBarra) {
        expect(
          botao.classList.contains('min-h-[44px]') ||
            botao.classList.contains('h-11'),
        ).toBe(true);
      }

      const botaoAdicionar = within(toolbar).getByRole('button', {
        name: /Adicionar ao Mapa/i,
      });
      expect(
        within(toolbar).getByRole('button', { name: /Organizar tarefas/i }),
      ).toBeTruthy();
      expect(
        within(toolbar).getByRole('button', { name: /Selecionar vários/i }),
      ).toBeTruthy();
      expect(
        within(toolbar).getByRole('button', { name: /Resumo/i }),
      ).toBeTruthy();

      // Controles de zoom ficam no canto superior direito em orientação horizontal no mobile
      const controlesZoom = screen.getByLabelText(
        /Controles de visualização do Mapa/i,
      );
      expect(controlesZoom.classList.contains('top')).toBe(true);
      expect(controlesZoom.classList.contains('right')).toBe(true);
      expect(controlesZoom.classList.contains('horizontal')).toBe(true);

      // Botão (+) no dock inferior oferece Novo objetivo e Nova tarefa com explicação clara
      expect(botaoAdicionar.getAttribute('aria-expanded')).toBe('false');
      expect(
        botaoAdicionar.classList.contains('h-11') &&
          botaoAdicionar.classList.contains('w-11') &&
          botaoAdicionar.classList.contains('rounded-pill'),
      ).toBe(true);
      expect(botaoAdicionar.getAttribute('aria-controls')).toBeNull();
      expect(
        screen.queryByRole('menu', { name: /Adicionar ao Mapa/i }),
      ).toBeNull();

      await user.click(botaoAdicionar);
      expect(botaoAdicionar.getAttribute('aria-expanded')).toBe('true');
      expect(botaoAdicionar.getAttribute('aria-controls')).toBe(
        'menu-adicionar-mapa-mobile',
      );
      const menuAdicionar = screen.getByRole('menu', {
        name: /Adicionar ao Mapa/i,
      });
      const itensAdicionar = within(menuAdicionar).getAllByRole('menuitem');
      expect(itensAdicionar).toHaveLength(3);
      for (const item of itensAdicionar) {
        expect(item.classList.contains('min-h-[44px]')).toBe(true);
      }
      expect(menuAdicionar.textContent).toMatch(/Novo objetivo/i);
      expect(menuAdicionar.textContent).toMatch(/Nova tarefa/i);
      expect(menuAdicionar.textContent).toMatch(/Linkar mapa/i);
      expect(menuAdicionar.textContent).toMatch(/prazo e tarefas/i);
      expect(menuAdicionar.textContent).toMatch(/ação pontual/i);

      // Foco vai para o primeiro item e setas navegam entre opções
      expect(document.activeElement).toBe(itensAdicionar[0]);
      await user.keyboard('{ArrowDown}');
      expect(document.activeElement).toBe(itensAdicionar[1]);
      await user.keyboard('{ArrowUp}');
      expect(document.activeElement).toBe(itensAdicionar[0]);

      // Escape fecha o menu e devolve foco ao (+) no dock
      await user.keyboard('{Escape}');
      expect(
        screen.queryByRole('menu', { name: /Adicionar ao Mapa/i }),
      ).toBeNull();
      expect(document.activeElement).toBe(botaoAdicionar);

      // Escolher Novo objetivo pelo dock abre FormularioObjetivo e oculta o dock; Escape devolve foco ao (+)
      await user.click(botaoAdicionar);
      await user.click(
        within(screen.getByRole('menu', { name: /Adicionar ao Mapa/i })).getByRole(
          'menuitem',
          { name: /Novo objetivo/i },
        ),
      );
      expect(
        screen.getByRole('complementary', { name: /Novo objetivo/i }),
      ).toBeTruthy();
      expect(
        screen.queryByRole('toolbar', { name: /Ações do Mapa/i }),
      ).toBeNull();
      await user.keyboard('{Escape}');
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: /Adicionar ao Mapa/i }),
      );

      // Abrir Resumo pelo dock oculta o dock sem sobreposição; fechar devolve foco ao botão Resumo
      await user.click(screen.getByRole('button', { name: /Resumo/i }));
      expect(
        screen.getByRole('complementary', { name: /Resumo de prioridade/i }),
      ).toBeTruthy();
      expect(
        screen.queryByRole('toolbar', { name: /Ações do Mapa/i }),
      ).toBeNull();
      await user.keyboard('{Escape}');
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: /Resumo/i }),
      );

      // Escolher Nova tarefa pelo dock cria tarefa livre, abre PainelTarefa e Escape devolve foco ao (+)
      await user.click(
        screen.getByRole('button', { name: /Adicionar ao Mapa/i }),
      );
      await user.click(
        within(screen.getByRole('menu', { name: /Adicionar ao Mapa/i })).getByRole(
          'menuitem',
          { name: /Nova tarefa/i },
        ),
      );
      expect(
        screen.getByRole('complementary', { name: /Detalhes da tarefa/i }),
      ).toBeTruthy();
      expect(
        screen.queryByRole('toolbar', { name: /Ações do Mapa/i }),
      ).toBeNull();
      await user.keyboard('{Escape}');
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: /Adicionar ao Mapa/i }),
      );

      // Ordem lógica no DOM (toolbar antes do menu com flex-col-reverse) e Tab saindo do menu fecha o menu
      const botaoMais = screen.getByRole('button', {
        name: /Adicionar ao Mapa/i,
      });
      await user.click(botaoMais);
      const toolbarAtual = screen.getByRole('toolbar', {
        name: /Ações do Mapa/i,
      });
      const menuAberto = screen.getByRole('menu', {
        name: /Adicionar ao Mapa/i,
      });
      expect(
        Boolean(
          toolbarAtual.compareDocumentPosition(menuAberto) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ),
      ).toBe(true);
      expect(toolbarAtual.parentElement?.className).toContain('z-40');

      // Tab saindo do último item fecha o menu; Shift+Tab a partir do primeiro também fecha ao voltar para a toolbar
      await user.keyboard('{ArrowDown}');
      expect(document.activeElement).toBe(
        within(menuAberto).getByRole('menuitem', { name: /Nova tarefa/i }),
      );
      await user.keyboard('{ArrowDown}');
      expect(document.activeElement).toBe(
        within(menuAberto).getByRole('menuitem', { name: /Linkar mapa/i }),
      );
      await user.tab();
      expect(
        screen.queryByRole('menu', { name: /Adicionar ao Mapa/i }),
      ).toBeNull();

      await user.click(botaoMais);
      expect(
        screen.getByRole('menu', { name: /Adicionar ao Mapa/i }),
      ).toBeTruthy();
      await user.tab({ shift: true });
      expect(
        screen.queryByRole('menu', { name: /Adicionar ao Mapa/i }),
      ).toBeNull();
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: /Resumo/i }),
      );
    } finally {
      restaurarMedia();
    }
  });

  it('expõe área tocável ampliada nos handles conectáveis e evita abrir painel ao tocar no handle', () => {
    const hoje = dataDaquiADias(0);
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-h1',
            titulo: 'Meta Toque',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'media',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 1,
            tarefasPorUnidade: 1,
            prazo: hoje,
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-h1',
            objetivoId: null,
            bloqueadaPorIds: [],
            unidade: null,
            parte: 1,
            titulo: 'Tarefa Solta Toque',
            dataPlanejada: null,
            prioridade: 'media',
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6, animacoes: 'reduzida' },
      }),
    );

    render(<App />);

    const handleObjetivo = screen.getByLabelText(
      /Conectar filhos ou tarefas ao objetivo Meta Toque/i,
    );
    const handleMeta = screen.getByLabelText(
      /Conectar objetivo Meta Toque a uma meta principal/i,
    );
    const handleTarefa = screen.getByLabelText(
      /Conectar tarefa Tarefa Solta Toque a um objetivo/i,
    );

    for (const handle of [handleObjetivo, handleMeta, handleTarefa]) {
      expect(handle.classList.contains('handle-conectavel-mapa')).toBe(true);
    }

    // Tocar nos handles não abre painéis e permite conectar tarefa solta ao objetivo por dois toques
    fireEvent.click(handleTarefa);
    expect(
      screen.queryByRole('complementary', { name: /Detalhes da tarefa/i }),
    ).toBeNull();
    fireEvent.click(handleObjetivo);
    expect(
      screen.queryByRole('complementary', { name: /Detalhes do objetivo/i }),
    ).toBeNull();

    const salvo = lerMapaPrincipalSalvo();
    expect(salvo.tarefas[0]?.objetivoId).toBe('obj-h1');
  });

  it('no mobile (< sm), Selecionar vários mantém o canvas livre com barra flutuante e só abre PainelSelecaoLote ao tocar em Ações', async () => {
    const user = userEvent.setup();
    const restaurarMedia = simularMatchMedia([
      '(max-width: 767px)',
      '(max-width: 639px)',
      '(pointer: coarse)',
    ]);

    try {
      const hoje = dataDaquiADias(0);
      window.localStorage.setItem(
        ambiente.storageKey,
        JSON.stringify({
          versao: 1,
          objetivos: [
            {
              id: 'obj-lote-m',
              titulo: 'Objetivo Lote Mobile',
              paiId: null,
              bloqueadoPorIds: [],
              prioridade: 'media',
              nomeUnidade: 'Tarefa',
              primeiraUnidade: 1,
              ultimaUnidade: 2,
              tarefasPorUnidade: 1,
              prazo: hoje,
              diasAtivos: [0, 1, 2, 3, 4, 5, 6],
              status: 'ativo',
              criadoEm: '2026-12-01T10:00:00.000Z',
            },
          ],
          tarefas: [
            {
              id: 'tar-lm-1',
              objetivoId: 'obj-lote-m',
              bloqueadaPorIds: [],
              unidade: 1,
              parte: 1,
              titulo: 'Tarefa Lote 1',
              dataPlanejada: hoje,
              prioridade: 'media',
              status: 'pendente',
              concluidaEm: null,
            },
            {
              id: 'tar-lm-2',
              objetivoId: 'obj-lote-m',
              bloqueadaPorIds: [],
              unidade: 2,
              parte: 1,
              titulo: 'Tarefa Lote 2',
              dataPlanejada: hoje,
              prioridade: 'media',
              status: 'pendente',
              concluidaEm: null,
            },
          ],
          mapa: { posicoes: {} },
          configuracoes: { limiteDiarioTarefas: 6, animacoes: 'reduzida' },
        }),
      );

      render(<App />);

      // Ativa Selecionar vários direto pelo dock mobile -> NÃO abre PainelSelecaoLote ainda e substitui o dock inteiro pela barra de seleção
      await user.click(
        screen.getByRole('button', { name: /Selecionar vários/i }),
      );
      expect(
        screen.queryByRole('toolbar', { name: /Ações do Mapa/i }),
      ).toBeNull();
      expect(
        screen.queryByRole('button', { name: /Adicionar ao Mapa/i }),
      ).toBeNull();

      expect(
        screen.queryByRole('complementary', { name: /Seleção em lote/i }),
      ).toBeNull();

      const barraSelecao = screen.getByRole('region', {
        name: /Seleção múltipla/i,
      });
      expect(barraSelecao.className).toContain('--safe-bottom');
      // Controles de zoom no topo direito permanecem sem deslocamento inferior extra
      const controlesZoomSelecao = screen.getByLabelText(
        /Controles de visualização do Mapa/i,
      );
      expect(controlesZoomSelecao.classList.contains('top')).toBe(true);
      expect(controlesZoomSelecao.classList.contains('right')).toBe(true);
      expect(controlesZoomSelecao.className).not.toContain('!bottom-[68px]');
      expect(barraSelecao.textContent).toMatch(/0 selecionados/i);
      const botaoAcoes = within(barraSelecao).getByRole('button', {
        name: /^Ações$/i,
      });
      const botaoCancelar = within(barraSelecao).getByRole('button', {
        name: /^Cancelar$/i,
      });
      expect(botaoAcoes.classList.contains('min-h-[44px]')).toBe(true);
      expect(botaoCancelar.classList.contains('min-h-[44px]')).toBe(true);

      // Toca em duas tarefas no canvas sem abrir o painel lateral
      fireEvent.click(screen.getByRole('button', { name: /Tarefa Lote 1/i }));
      expect(barraSelecao.textContent).toMatch(/1 selecionado/i);
      expect(
        screen.queryByRole('complementary', { name: /Detalhes da tarefa/i }),
      ).toBeNull();
      expect(
        screen.queryByRole('complementary', { name: /Seleção em lote/i }),
      ).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: /Tarefa Lote 2/i }));
      expect(barraSelecao.textContent).toMatch(/2 selecionados/i);

      // Somente ao tocar em Ações o PainelSelecaoLote abre para concluir em lote
      await user.click(botaoAcoes);
      const painelLote = screen.getByRole('complementary', {
        name: /Seleção em lote/i,
      });
      expect(painelLote.textContent).toMatch(/2 tarefas selecionadas/i);

      await user.click(
        within(painelLote).getByRole('button', { name: /Concluir selecionadas/i }),
      );
      const salvo = lerMapaPrincipalSalvo();
      expect(
        salvo.tarefas.every(
          (item: { status: string }) => item.status === 'feita',
        ),
      ).toBe(true);

      // Fechar o painel no mobile volta para a barra compacta devolvendo foco ao botão Ações
      await user.click(
        within(painelLote).getByRole('button', {
          name: /Fechar seleção em lote/i,
        }),
      );
      expect(
        screen.queryByRole('complementary', { name: /Seleção em lote/i }),
      ).toBeNull();
      const barraPosPainel = screen.getByRole('region', {
        name: /Seleção múltipla/i,
      });
      expect(document.activeElement).toBe(
        within(barraPosPainel).getByRole('button', { name: /^Ações$/i }),
      );

      // Escape na barra encerra a seleção múltipla, restaura o dock e devolve foco ao botão Selecionar vários
      await user.keyboard('{Escape}');
      expect(
        screen.queryByRole('region', { name: /Seleção múltipla/i }),
      ).toBeNull();
      expect(
        screen.getByRole('toolbar', { name: /Ações do Mapa/i }),
      ).toBeTruthy();
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: /Selecionar vários/i }),
      );
    } finally {
      restaurarMedia();
    }
  });

  it('mantém no desktop (>= md) a toolbar no topo com 5 ações e controles de zoom verticais no canto inferior direito (#70)', () => {
    const restaurarMedia = simularMatchMedia([]);
    try {
      render(<App />);

      const toolbar = screen.getByRole('toolbar', { name: /Ações do Mapa/i });
      expect(toolbar.getAttribute('data-posicao')).toBe('superior');
      expect(toolbar.parentElement?.className).toContain('top-2');
      expect(within(toolbar).getAllByRole('button')).toHaveLength(8);
      expect(within(toolbar).getByRole('button', { name: /^Cards$/i })).toBeTruthy();
      expect(within(toolbar).getByRole('button', { name: /^Grafo$/i })).toBeTruthy();
      expect(
        screen.queryByRole('button', { name: /Adicionar ao Mapa/i }),
      ).toBeNull();

      const controlesZoom = screen.getByLabelText(
        /Controles de visualização do Mapa/i,
      );
      expect(controlesZoom.classList.contains('bottom')).toBe(true);
      expect(controlesZoom.classList.contains('right')).toBe(true);
      expect(controlesZoom.classList.contains('vertical')).toBe(true);
    } finally {
      restaurarMedia();
    }
  });

  it('no mobile, convive sem sobreposição com estado vazio, sobrecarga, AvisoHistorico e fechamento do PainelSelecaoLote em tablet estreito (#70)', async () => {
    const user = userEvent.setup();
    // 1) Estado vazio em mobile estreito (< sm)
    const restaurarMobileSm = simularMatchMedia([
      '(max-width: 767px)',
      '(max-width: 639px)',
      '(pointer: coarse)',
    ]);

    try {
      const { unmount } = render(<App />);

      const cartaoVazio = screen
        .getByText(/Nenhum objetivo ainda\. Crie o primeiro no Mapa\./i)
        .closest('section');
      expect(cartaoVazio?.parentElement?.className).toContain('top-[64px]');
      expect(cartaoVazio?.parentElement?.className).toContain('--safe-bottom');

      const toolbarVazio = screen.getByRole('toolbar', {
        name: /Ações do Mapa/i,
      });
      expect(toolbarVazio.getAttribute('data-posicao')).toBe('inferior');
      expect(
        within(toolbarVazio).getByRole('button', { name: /Organizar tarefas/i }),
      ).toHaveProperty('disabled', true);
      expect(
        within(toolbarVazio).getByRole('button', { name: /Selecionar vários/i }),
      ).toHaveProperty('disabled', true);
      expect(
        within(toolbarVazio).getByRole('button', { name: /Adicionar ao Mapa/i }),
      ).toHaveProperty('disabled', false);

      // Cria tarefa solta via menu (+), abre menu novamente e aciona Desfazer -> menu fecha e AvisoHistorico respeita safe-area
      await user.click(
        within(toolbarVazio).getByRole('button', { name: /Adicionar ao Mapa/i }),
      );
      await user.click(
        within(screen.getByRole('menu', { name: /Adicionar ao Mapa/i })).getByRole(
          'menuitem',
          { name: /Nova tarefa/i },
        ),
      );
      await user.keyboard('{Escape}');

      await user.click(
        screen.getByRole('button', { name: /Adicionar ao Mapa/i }),
      );
      expect(
        screen.getByRole('menu', { name: /Adicionar ao Mapa/i }),
      ).toBeTruthy();

      await user.click(screen.getByRole('button', { name: /^Desfazer$/i }));
      expect(
        screen.queryByRole('menu', { name: /Adicionar ao Mapa/i }),
      ).toBeNull();
      const botaoDispensarHistorico = screen.getByRole('button', {
        name: /Dispensar aviso de histórico/i,
      });
      const containerAvisoHistorico =
        botaoDispensarHistorico.parentElement?.parentElement;
      expect(containerAvisoHistorico?.className).toContain(
        'bottom-[calc(76px+var(--safe-bottom))]',
      );

      // Abrir menu (+) enquanto AvisoHistorico está visível dispensa o aviso para evitar sobreposição
      await user.click(
        screen.getByRole('button', { name: /Adicionar ao Mapa/i }),
      );
      expect(
        screen.getByRole('menu', { name: /Adicionar ao Mapa/i }),
      ).toBeTruthy();
      expect(
        screen.queryByRole('button', { name: /Dispensar aviso de histórico/i }),
      ).toBeNull();

      // Clicar em botão desabilitado do dock também fecha o menu (+)
      fireEvent.pointerDown(
        screen.getByRole('button', { name: /Organizar tarefas/i }),
      );
      expect(
        screen.queryByRole('menu', { name: /Adicionar ao Mapa/i }),
      ).toBeNull();

      // Abrir menu (+) enquanto Celebracao está ativa oculta a celebração no mobile sem perder seu estado
      await user.click(
        screen.getByRole('button', { name: /Adicionar ao Mapa/i }),
      );
      await user.click(
        within(screen.getByRole('menu', { name: /Adicionar ao Mapa/i })).getByRole(
          'menuitem',
          { name: /Nova tarefa/i },
        ),
      );
      const painelNovaTarefa = screen.getByRole('complementary', {
        name: /Detalhes da tarefa/i,
      });
      await user.click(
        within(painelNovaTarefa).getByRole('button', {
          name: /Concluir tarefa/i,
        }),
      );
      await user.keyboard('{Escape}');

      const feedbackAntesMenu = screen.getByLabelText(/Feedback de progresso/i);
      expect(feedbackAntesMenu.className).not.toContain('hidden');
      await user.click(
        screen.getByRole('button', { name: /Adicionar ao Mapa/i }),
      );
      expect(
        screen.getByLabelText(/Feedback de progresso/i).className,
      ).toContain('hidden');
      await user.keyboard('{Escape}');
      expect(
        screen.getByLabelText(/Feedback de progresso/i).className,
      ).not.toContain('hidden');

      unmount();
    } finally {
      restaurarMobileSm();
    }

    // 2) Tablet estreito (640px–767px: ehMobileMd && !ehMobileSm), sobrecarga no Resumo e aviso de erro abaixo do zoom
    const restaurarTabletEstreito = simularMatchMedia(['(max-width: 767px)']);
    try {
      const hoje = dataDaquiADias(0);
      window.localStorage.setItem(
        ambiente.storageKey,
        JSON.stringify({
          versao: 1,
          objetivos: [
            {
              id: 'obj-sob',
              titulo: 'Objetivo Sobrecarga',
              paiId: null,
              bloqueadoPorIds: [],
              prioridade: 'alta',
              nomeUnidade: 'Tarefa',
              primeiraUnidade: 1,
              ultimaUnidade: 2,
              tarefasPorUnidade: 1,
              prazo: hoje,
              diasAtivos: [0, 1, 2, 3, 4, 5, 6],
              status: 'ativo',
              criadoEm: '2026-12-01T10:00:00.000Z',
            },
          ],
          tarefas: [
            {
              id: 'tar-sob-1',
              objetivoId: 'obj-sob',
              bloqueadaPorIds: [],
              unidade: 1,
              parte: 1,
              titulo: 'Sobrecarga 1',
              dataPlanejada: hoje,
              prioridade: 'alta',
              status: 'pendente',
              concluidaEm: null,
            },
            {
              id: 'tar-sob-2',
              objetivoId: 'obj-sob',
              bloqueadaPorIds: [],
              unidade: 2,
              parte: 1,
              titulo: 'Sobrecarga 2',
              dataPlanejada: hoje,
              prioridade: 'alta',
              status: 'pendente',
              concluidaEm: null,
            },
            {
              id: 'tar-concluida-solta',
              objetivoId: null,
              bloqueadaPorIds: [],
              unidade: null,
              parte: 1,
              titulo: 'Concluída Solta',
              dataPlanejada: hoje,
              prioridade: 'media',
              status: 'feita',
              concluidaEm: '2026-12-18T10:00:00.000Z',
            },
          ],
          mapa: { posicoes: {} },
          configuracoes: { limiteDiarioTarefas: 1, animacoes: 'reduzida' },
        }),
      );

      render(<App />);

      const toolbar = screen.getByRole('toolbar', { name: /Ações do Mapa/i });
      expect(
        within(toolbar).getByLabelText(/Com sobrecarga hoje/i),
      ).toBeTruthy();

      // Erro de conexão no mobile aparece em top-[64px], abaixo dos controles de zoom no canto superior direito
      fireEvent.click(
        screen.getByLabelText(/Conectar tarefa Concluída Solta a um objetivo/i),
      );
      fireEvent.click(
        screen.getByLabelText(
          /Conectar filhos ou tarefas ao objetivo Objetivo Sobrecarga/i,
        ),
      );
      const alertaConexao = screen.getByRole('alert');
      expect(alertaConexao.parentElement?.className).toContain('top-[64px]');

      await user.click(
        within(toolbar).getByRole('button', { name: /Selecionar vários/i }),
      );
      expect(
        screen.getByRole('complementary', { name: /Seleção em lote/i }),
      ).toBeTruthy();
      expect(
        screen.queryByRole('toolbar', { name: /Ações do Mapa/i }),
      ).toBeNull();

      await user.keyboard('{Escape}');
      expect(
        screen.queryByRole('complementary', { name: /Seleção em lote/i }),
      ).toBeNull();
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: /Selecionar vários/i }),
      );

      // Abrir Como usar no tablet estreito (640-767px) oculta o dock para evitar cobertura parcial
      await user.click(screen.getByRole('button', { name: /Como usar/i }));
      expect(
        screen.getByRole('complementary', { name: /Como usar/i }),
      ).toBeTruthy();
      expect(
        screen.queryByRole('toolbar', { name: /Ações do Mapa/i }),
      ).toBeNull();
      await user.keyboard('{Escape}');
      expect(
        screen.getByRole('toolbar', { name: /Ações do Mapa/i }),
      ).toBeTruthy();
    } finally {
      restaurarTabletEstreito();
    }
  });
});

describe('Cores com significado no Mapa (#72)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/mapa/mapa-principal';
  });

  it('cria meta raiz com cor sugerida, herda em objetivo filho e tarefa, edita cor com persistência e suporta Desfazer', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    // 1. Cria Meta raiz — sugestão automática é Índigo
    await user.click(screen.getByRole('button', { name: /Novo objetivo/i }));
    const painelNovo = screen.getByRole('complementary', {
      name: /Novo objetivo/i,
    });
    expect(
      (
        within(painelNovo).getByRole('radio', {
          name: /Índigo/i,
        }) as HTMLInputElement
      ).checked,
    ).toBe(true);

    await user.type(
      within(painelNovo).getByLabelText(/Título do objetivo/i),
      'Estudos 2027',
    );
    await user.click(
      within(painelNovo).getByLabelText(/Sem tarefas iniciais/i),
    );
    await user.click(
      within(painelNovo).getByRole('button', { name: /Criar objetivo/i }),
    );

    const cardMeta = screen.getByRole('button', { name: /Estudos 2027/i });
    expect(cardMeta.getAttribute('data-cor-categoria')).toBe('indigo');

    // 2. Cria Objetivo filho — ao escolher a meta pai, muda para Herdar do pai (Índigo)
    await user.click(screen.getByRole('button', { name: /Novo objetivo/i }));
    const painelFilho = screen.getByRole('complementary', {
      name: /Novo objetivo/i,
    });
    await user.selectOptions(
      within(painelFilho).getByLabelText(/Meta principal/i),
      lerMapaPrincipalSalvo().objetivos[0].id,
    );
    expect(
      (
        within(painelFilho).getByRole('radio', {
          name: /Herdar do pai/i,
        }) as HTMLInputElement
      ).checked,
    ).toBe(true);

    await user.type(
      within(painelFilho).getByLabelText(/Título do objetivo/i),
      'Módulo React',
    );
    const campoQtd = within(painelFilho).getByLabelText(
      /Quantidade de tarefas/i,
    );
    await user.clear(campoQtd);
    await user.type(campoQtd, '1');
    await user.click(
      within(painelFilho).getByRole('button', { name: /Criar objetivo/i }),
    );

    const cardFilho = screen.getByRole('button', { name: /Módulo React/i });
    const cardTarefa = screen.getByRole('button', { name: /Tarefa 1/i });
    expect(cardFilho.getAttribute('data-cor-categoria')).toBe('indigo');
    expect(cardTarefa.getAttribute('data-cor-categoria')).toBe('indigo');

    // 3. Troca a cor da Meta raiz para Esmeralda no PainelObjetivo -> toda a subárvore atualiza
    fireEvent.click(cardMeta);
    const painelEditar = screen.getByRole('complementary', {
      name: /Detalhes do objetivo/i,
    });
    await user.click(
      within(painelEditar).getByRole('radio', { name: /Esmeralda/i }),
    );
    await user.click(
      within(painelEditar).getByRole('button', { name: /Salvar alterações/i }),
    );

    expect(
      screen
        .getByRole('button', { name: /Estudos 2027/i })
        .getAttribute('data-cor-categoria'),
    ).toBe('esmeralda');
    expect(
      screen
        .getByRole('button', { name: /Módulo React/i })
        .getAttribute('data-cor-categoria'),
    ).toBe('esmeralda');
    expect(
      screen
        .getByRole('button', { name: /Tarefa 1/i })
        .getAttribute('data-cor-categoria'),
    ).toBe('esmeralda');

    // 4. Desfazer restaura a cor anterior (Índigo) na subárvore e Refazer reaplica (Esmeralda)
    await user.click(screen.getByRole('button', { name: /^Desfazer/i }));
    expect(
      screen
        .getByRole('button', { name: /Estudos 2027/i })
        .getAttribute('data-cor-categoria'),
    ).toBe('indigo');
    expect(
      screen
        .getByRole('button', { name: /Tarefa 1/i })
        .getAttribute('data-cor-categoria'),
    ).toBe('indigo');

    await user.click(screen.getByRole('button', { name: /^Refazer/i }));
    expect(
      screen
        .getByRole('button', { name: /Estudos 2027/i })
        .getAttribute('data-cor-categoria'),
    ).toBe('esmeralda');

    // 5. Persiste ao recarregar
    unmount();
    render(<App />);
    expect(
      screen
        .getByRole('button', { name: /Estudos 2027/i })
        .getAttribute('data-cor-categoria'),
    ).toBe('esmeralda');
    expect(
      screen
        .getByRole('button', { name: /Módulo React/i })
        .getAttribute('data-cor-categoria'),
    ).toBe('esmeralda');
    expect(
      screen
        .getByRole('button', { name: /Tarefa 1/i })
        .getAttribute('data-cor-categoria'),
    ).toBe('esmeralda');
  });
});

describe('Sistema de tags e filtros no Mapa (#71)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/mapa/mapa-principal';
  });

  it('cria tags em objetivo e tarefa, filtra no Mapa com lógica OU esmaecendo demais nós, limpa filtro e persiste ao recarregar', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    // 1. Cria objetivo A com tag "Produto" (cor Índigo)
    await user.click(
      screen.getByRole('button', { name: /Criar primeiro objetivo/i }),
    );
    const formA = screen.getByRole('complementary', { name: /Novo objetivo/i });
    await user.type(within(formA).getByLabelText(/Título do objetivo/i), 'Lançar App');
    await user.clear(within(formA).getByLabelText(/Quantidade de tarefas/i));
    await user.type(within(formA).getByLabelText(/Quantidade de tarefas/i), '1');

    const campoTagA = within(formA).getByLabelText('Adicionar ou buscar tag');
    await user.type(campoTagA, 'Produto');
    await user.click(within(formA).getByRole('button', { name: 'Criar tag' }));
    await user.click(within(formA).getByRole('button', { name: /Criar objetivo/i }));

    // 2. Cria objetivo B sem tags e aplica tag "Estudo" em uma tarefa solta
    await user.click(screen.getByRole('button', { name: /Novo objetivo/i }));
    const formB = screen.getByRole('complementary', { name: /Novo objetivo/i });
    await user.type(within(formB).getByLabelText(/Título do objetivo/i), 'Organizar Finanças');
    await user.click(within(formB).getByText(/Sem tarefas iniciais/i));
    await user.click(within(formB).getByRole('button', { name: /Criar objetivo/i }));

    await user.click(screen.getByRole('button', { name: /Nova tarefa/i }));
    const painelTarefa = screen.getByRole('complementary', {
      name: /Detalhes da tarefa/i,
    });
    const campoTagTarefa = within(painelTarefa).getByLabelText(
      'Adicionar ou buscar tag',
    );
    await user.type(campoTagTarefa, 'Estudo');
    await user.click(
      within(painelTarefa).getByRole('button', { name: 'Criar tag' }),
    );
    await user.click(
      within(painelTarefa).getByRole('button', { name: /Fechar painel da tarefa/i }),
    );

    // 3. Abre o popover Tags integrado na toolbar e filtra por "Produto": Lançar App e Tarefa 1 (herdada) ficam destacados; Organizar Finanças e Nova tarefa esmaecem
    const toolbar = screen.getByRole('toolbar', { name: /Ações do Mapa/i });
    const botaoTags = within(toolbar).getByRole('button', { name: /Tags/i });
    await user.click(botaoTags);

    const barraFiltro = screen.getByRole('region', {
      name: 'Filtrar por tags',
    });
    await user.click(within(barraFiltro).getByRole('button', { name: 'Produto' }));

    const cardLancar = screen
      .getByRole('button', { name: /Lançar App/i })
      .closest('[data-corresponde-filtro], [data-filtrado-fora]');
    const cardFinancas = screen
      .getByRole('button', { name: /Organizar Finanças/i })
      .closest('[data-corresponde-filtro], [data-filtrado-fora]');
    const cardTarefa1 = screen.getByRole('button', { name: /Tarefa 1/i });
    const cardSolta = screen.getByRole('button', {
      name: /Nova tarefa.*Solta/i,
    });

    expect(cardLancar?.getAttribute('data-corresponde-filtro')).toBe('true');
    expect(cardTarefa1.getAttribute('data-corresponde-filtro')).toBe('true');
    expect(cardFinancas?.getAttribute('data-filtrado-fora')).toBe('true');
    expect(cardSolta.getAttribute('data-filtrado-fora')).toBe('true');

    // 4. Seleciona também "Estudo" (lógica OU): Nova tarefa também fica destacada
    await user.click(within(barraFiltro).getByRole('button', { name: 'Estudo' }));
    expect(cardSolta.getAttribute('data-corresponde-filtro')).toBe('true');
    expect(cardFinancas?.getAttribute('data-filtrado-fora')).toBe('true');

    // 5. Limpa o filtro -> nenhum nó fica esmaecido
    await user.click(
      within(barraFiltro).getByRole('button', { name: 'Limpar filtro' }),
    );
    expect(cardFinancas?.getAttribute('data-filtrado-fora')).toBeNull();

    // 6. Recarrega a página -> tags e vínculo persistem no popover integrado da toolbar
    unmount();
    render(<App />);
    const toolbarRecarregada = screen.getByRole('toolbar', {
      name: /Ações do Mapa/i,
    });
    await user.click(
      within(toolbarRecarregada).getByRole('button', { name: /Tags/i }),
    );
    const barraRecarregada = screen.getByRole('region', {
      name: 'Filtrar por tags',
    });
    expect(
      within(barraRecarregada).getByRole('button', { name: 'Produto' }),
    ).toBeTruthy();
    expect(
      within(barraRecarregada).getByRole('button', { name: 'Estudo' }),
    ).toBeTruthy();
  });

  it('oculta itens de ramos recolhidos na lista do PainelSelecaoLote para não desmarcarem sozinhos (#85)', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Projeto Recolhido',
            paiId: null,
            prioridade: 'media',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: '2026-12-30',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 't-oculta',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa Oculta No Ramo',
            dataPlanejada: '2026-12-26',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-solta',
            objetivoId: null,
            unidade: null,
            parte: null,
            titulo: 'Tarefa Visível Solta',
            dataPlanejada: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {}, recolhidos: ['obj-1'] },
      }),
    );

    render(<App />);

    await user.click(
      screen.getByRole('button', { name: /Selecionar vários/i }),
    );
    const painelLote = screen.getByRole('complementary', {
      name: /Seleção em lote/i,
    });

    expect(
      within(painelLote).getByRole('checkbox', {
        name: /Tarefa Visível Solta/i,
      }),
    ).toBeTruthy();
    expect(
      within(painelLote).queryByRole('checkbox', {
        name: /Tarefa Oculta No Ramo/i,
      }),
    ).toBeNull();
    expect(painelLote.textContent).toMatch(/recolhid/i);
  });

  it('no mobile, oculta o botão flutuante Tags quando um painel lateral ou Como usar está aberto (#85)', async () => {
    const user = userEvent.setup();
    const matchMediaOriginal = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches:
        query === '(max-width: 767px)' ||
        query === '(max-width: 639px)' ||
        query === '(pointer: coarse)',
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    try {
      window.localStorage.setItem(
        ambiente.storageKey,
        JSON.stringify({
          versao: 1,
          tags: [{ id: 'tag-1', nome: 'Produto', cor: 'indigo' }],
          objetivos: [
            {
              id: 'obj-1',
              titulo: 'Objetivo Mobile',
              paiId: null,
              prioridade: 'media',
              cor: 'indigo',
              tagIds: ['tag-1'],
              nomeUnidade: 'Tarefa',
              primeiraUnidade: 1,
              ultimaUnidade: 1,
              tarefasPorUnidade: 1,
              prazo: '2026-12-30',
              diasAtivos: [0, 1, 2, 3, 4, 5, 6],
              status: 'ativo',
              criadoEm: '2026-12-01T09:00:00.000Z',
            },
          ],
          tarefas: [],
          mapa: { posicoes: {} },
        }),
      );

      render(<App />);

      const main = screen.getByRole('main');
      expect(
        within(main).getByRole('button', { name: /^Tags$/i }),
      ).toBeTruthy();

      // Abre painel interno (Resumo) -> botão flutuante Tags sai de cena
      await user.click(within(main).getByRole('button', { name: /Resumo/i }));
      expect(within(main).queryByRole('button', { name: /^Tags$/i })).toBeNull();

      await user.keyboard('{Escape}');
      expect(
        within(main).getByRole('button', { name: /^Tags$/i }),
      ).toBeTruthy();

      // Abre painel externo (Como usar) -> botão flutuante Tags também sai de cena
      const header = screen.getByRole('banner');
      await user.click(within(header).getByRole('button', { name: /Como usar/i }));
      expect(within(main).queryByRole('button', { name: /^Tags$/i })).toBeNull();
    } finally {
      window.matchMedia = matchMediaOriginal;
    }
  });
});

describe('Exclusão em lote de objetivos e tarefas no Mapa (#87)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/mapa/mapa-principal';
  });

  it('permite excluir apenas objetivos selecionados em lote com contagem real, Escape e restauração integral em um Ctrl+Z', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'meta-1',
            titulo: 'Meta Principal',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'alta',
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-30',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:00:00.000Z',
          },
          {
            id: 'obj-a',
            titulo: 'Objetivo A',
            paiId: 'meta-1',
            bloqueadoPorIds: [],
            prioridade: 'media',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:01:00.000Z',
          },
          {
            id: 'obj-c',
            titulo: 'Objetivo Mantido',
            paiId: 'meta-1',
            bloqueadoPorIds: ['obj-a'],
            prioridade: 'media',
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-25',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:02:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 't-a1',
            objetivoId: 'obj-a',
            unidade: 1,
            parte: 1,
            titulo: 'Tarefa A1',
            dataPlanejada: '2026-12-10',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-a2',
            objetivoId: 'obj-a',
            unidade: 2,
            parte: 1,
            titulo: 'Tarefa A2',
            dataPlanejada: '2026-12-11',
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        focosSemanais: {
          '2026-12-07': { objetivoId: 'obj-a', texto: 'Foco com nota' },
        },
        mapa: {
          posicoes: {
            'obj:meta-1': { x: 0, y: 0 },
            'obj:obj-a': { x: 240, y: 0 },
            'obj:obj-c': { x: 240, y: 200 },
            'tar:t-a1': { x: 480, y: 0 },
            'tar:t-a2': { x: 700, y: 0 },
          },
          direcoes: {
            'meta-1': 'abaixo',
            'obj-a': 'esquerda',
            'obj-c': 'direita',
          },
        },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    await user.click(
      screen.getByRole('button', { name: /Selecionar vários/i }),
    );
    const painel = screen.getByRole('complementary', {
      name: /Seleção em lote/i,
    });

    const grupoObjetivos = within(painel).getByRole('group', {
      name: /^Objetivos$/i,
    });
    await user.click(
      within(grupoObjetivos).getByRole('checkbox', { name: /Meta Principal/i }),
    );
    await user.click(
      within(grupoObjetivos).getByRole('checkbox', { name: /Objetivo A/i }),
    );

    // Texto de orientação não diz mais que exclusão é só para tarefas
    expect(painel.textContent).not.toMatch(/exclusão em lote se aplicam às tarefas/i);

    const botaoExcluir = within(painel).getByRole('button', {
      name: /Excluir selecionados/i,
    });
    expect(botaoExcluir.className).toContain('min-h-[44px]');
    await user.click(botaoExcluir);

    expect(document.activeElement).toBe(
      within(painel).getByRole('button', { name: /Cancelar exclusão/i }),
    );
    expect(painel.textContent).toContain(
      'Excluir 2 objetivos selecionados e 2 tarefas vinculadas? 1 objetivo filho ficará sem meta principal. Você poderá desfazer com Ctrl+Z nesta sessão.',
    );

    // Escape cancela só a confirmação e devolve o foco ao botão Excluir selecionados
    await user.keyboard('{Escape}');
    expect(
      screen.getByRole('complementary', { name: /Seleção em lote/i }),
    ).toBeTruthy();
    expect(document.activeElement).toBe(
      within(painel).getByRole('button', { name: /Excluir selecionados/i }),
    );

    await user.click(
      within(painel).getByRole('button', { name: /Excluir selecionados/i }),
    );
    await user.click(
      within(painel).getByRole('button', { name: /Confirmar exclusão/i }),
    );

    // Foco permanece contido no painel (aviso de status) em vez de cair no document.body
    expect(document.activeElement).toBe(within(painel).getByRole('status'));
    expect(within(painel).getByRole('status').textContent).toContain(
      '2 objetivos e 2 tarefas excluídos.',
    );

    expect(screen.queryByRole('button', { name: /Meta Principal/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Objetivo A/i })).toBeNull();
    expect(screen.queryByText('Tarefa A1')).toBeNull();
    expect(screen.queryByText('Tarefa A2')).toBeNull();
    expect(
      screen.getByRole('button', { name: /Objetivo Mantido/i }),
    ).toBeTruthy();

    const estadoSalvo = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    );
    const salvo = lerMapaPrincipalSalvo();
    expect(salvo.objetivos).toHaveLength(1);
    expect(salvo.objetivos[0]).toMatchObject({
      id: 'obj-c',
      paiId: null,
      bloqueadoPorIds: [],
    });
    expect(salvo.tarefas).toHaveLength(0);
    expect(Object.keys(salvo.mapa.posicoes)).toEqual(['obj:obj-c']);
    expect(salvo.mapa.direcoes).toEqual({ 'obj-c': 'direita' });
    expect(estadoSalvo.focosSemanais).toEqual({
      '2026-12-07': { objetivoId: null, texto: 'Foco com nota' },
    });

    // Um único Ctrl+Z restaura tudo
    await user.keyboard('{Control>}z{/Control}');

    expect(
      screen.getByRole('button', { name: /^Meta Principal/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /^Objetivo A/i }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /Tarefa A1/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Tarefa A2/i })).toBeTruthy();

    const estadoAposUndo = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    );
    const salvoAposUndo = lerMapaPrincipalSalvo();
    expect(salvoAposUndo.objetivos.map((o: { id: string }) => o.id)).toEqual([
      'meta-1',
      'obj-a',
      'obj-c',
    ]);
    expect(
      salvoAposUndo.objetivos.find((o: { id: string }) => o.id === 'obj-c'),
    ).toMatchObject({
      paiId: 'meta-1',
      bloqueadoPorIds: ['obj-a'],
    });
    expect(estadoAposUndo.focosSemanais).toEqual({
      '2026-12-07': { objetivoId: 'obj-a', texto: 'Foco com nota' },
    });
  });

  it('exclui seleção mista de objetivo e tarefas sem duplicar contagem, conclui objetivo restante e restaura com um Ctrl+Z', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-1',
            titulo: 'Objetivo Apagar',
            paiId: null,
            prioridade: 'media',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:00:00.000Z',
          },
          {
            id: 'obj-2',
            titulo: 'Objetivo Restante',
            paiId: null,
            prioridade: 'media',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: '2026-12-20',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:01:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 't-1',
            objetivoId: 'obj-1',
            unidade: 1,
            parte: 1,
            titulo: 'Vinculada 1',
            dataPlanejada: '2026-12-10',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-2',
            objetivoId: 'obj-1',
            unidade: 2,
            parte: 1,
            titulo: 'Vinculada 2',
            dataPlanejada: '2026-12-11',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-3',
            objetivoId: 'obj-2',
            unidade: 1,
            parte: 1,
            titulo: 'Restante Feita',
            dataPlanejada: '2026-12-10',
            status: 'feita',
            concluidaEm: '2026-12-10T10:00:00.000Z',
          },
          {
            id: 't-4',
            objetivoId: 'obj-2',
            unidade: 2,
            parte: 1,
            titulo: 'Restante Pendente',
            dataPlanejada: '2026-12-11',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-solta',
            objetivoId: null,
            unidade: null,
            parte: null,
            titulo: 'Tarefa Solta Extra',
            dataPlanejada: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {} },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    await user.click(
      screen.getByRole('button', { name: /Selecionar vários/i }),
    );
    const painel = screen.getByRole('complementary', {
      name: /Seleção em lote/i,
    });

    // Marca obj-1 + t-1 (que já pertence a obj-1!) + t-4 (de obj-2) + t-solta
    const grupoObjetivos = within(painel).getByRole('group', {
      name: /^Objetivos$/i,
    });
    const grupoTarefas = within(painel).getByRole('group', {
      name: /^Tarefas$/i,
    });
    await user.click(
      within(grupoObjetivos).getByRole('checkbox', {
        name: /Objetivo Apagar/i,
      }),
    );
    await user.click(
      within(grupoTarefas).getByRole('checkbox', { name: /Vinculada 1/i }),
    );
    await user.click(
      within(grupoTarefas).getByRole('checkbox', {
        name: /Restante Pendente/i,
      }),
    );
    await user.click(
      within(grupoTarefas).getByRole('checkbox', {
        name: /Tarefa Solta Extra/i,
      }),
    );

    await user.click(
      within(painel).getByRole('button', { name: /Excluir selecionados/i }),
    );

    // t-1 NÃO pode ser contada duas vezes: 2 vinculadas (t-1, t-2) + 2 adicionais (t-4, t-solta) = 4 no total
    expect(painel.textContent).toContain(
      'Excluir 1 objetivo, 2 tarefas vinculadas e 2 tarefas adicionais (4 tarefas no total)? Você poderá desfazer com Ctrl+Z nesta sessão.',
    );

    await user.click(
      within(painel).getByRole('button', { name: /Confirmar exclusão/i }),
    );

    expect(screen.queryByRole('button', { name: /Objetivo Apagar/i })).toBeNull();
    expect(screen.queryByText('Vinculada 1')).toBeNull();
    expect(screen.queryByText('Vinculada 2')).toBeNull();
    expect(screen.queryByText('Restante Pendente')).toBeNull();
    expect(screen.queryByText('Tarefa Solta Extra')).toBeNull();
    expect(
      screen
        .getByRole('button', { name: /Objetivo Restante/i })
        .getAttribute('data-status'),
    ).toBe('concluido');

    // Um único Ctrl+Z restaura tudo e reabre obj-2 para ativo
    await user.keyboard('{Control>}z{/Control}');

    expect(
      screen.getByRole('button', { name: /Objetivo Apagar/i }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /Vinculada 1/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Vinculada 2/i })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Restante Pendente/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Tarefa Solta Extra/i }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole('button', { name: /Objetivo Restante/i })
        .getAttribute('data-status'),
    ).toBe('ativo');
  });

  it('no mobile (380px / < sm), permite selecionar objetivo e tarefa e excluir em lote com alvos >= 44px e desfazer', async () => {
    const user = userEvent.setup();
    const matchMediaOriginal = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches:
        query === '(max-width: 767px)' ||
        query === '(max-width: 639px)' ||
        query === '(pointer: coarse)',
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    try {
      window.localStorage.setItem(
        ambiente.storageKey,
        JSON.stringify({
          versao: 1,
          objetivos: [
            {
              id: 'obj-m1',
              titulo: 'Meta Mobile',
              paiId: null,
              prioridade: 'media',
              nomeUnidade: null,
              primeiraUnidade: null,
              ultimaUnidade: null,
              tarefasPorUnidade: 1,
              prazo: '2026-12-30',
              diasAtivos: [0, 1, 2, 3, 4, 5, 6],
              status: 'ativo',
              criadoEm: '2026-12-01T09:00:00.000Z',
            },
          ],
          tarefas: [
            {
              id: 't-m1',
              objetivoId: null,
              unidade: null,
              parte: null,
              titulo: 'Tarefa Mobile',
              dataPlanejada: null,
              status: 'pendente',
              concluidaEm: null,
            },
          ],
          mapa: { posicoes: {} },
          configuracoes: { limiteDiarioTarefas: 6 },
        }),
      );

      render(<App />);

      await user.click(
        screen.getByRole('button', { name: /Selecionar vários/i }),
      );
      fireEvent.click(screen.getByRole('button', { name: /Meta Mobile/i }));
      fireEvent.click(screen.getByRole('button', { name: /Tarefa Mobile/i }));

      await user.click(screen.getByRole('button', { name: /^Ações$/i }));
      const painel = screen.getByRole('complementary', {
        name: /Seleção em lote/i,
      });

      const botaoExcluir = within(painel).getByRole('button', {
        name: /Excluir selecionados/i,
      });
      expect(botaoExcluir.className).toContain('min-h-[44px]');
      await user.click(botaoExcluir);

      const botaoCancelar = within(painel).getByRole('button', {
        name: /Cancelar exclusão/i,
      });
      const botaoConfirmar = within(painel).getByRole('button', {
        name: /Confirmar exclusão/i,
      });
      expect(botaoCancelar.className).toContain('min-h-[44px]');
      expect(botaoConfirmar.className).toContain('min-h-[44px]');
      expect(painel.textContent).toContain(
        'Excluir 1 objetivo e 1 tarefa selecionada? Você poderá desfazer com Ctrl+Z nesta sessão.',
      );

      await user.click(botaoConfirmar);
      expect(screen.queryByRole('button', { name: /Meta Mobile/i })).toBeNull();
      expect(
        screen.queryByRole('button', { name: /Tarefa Mobile/i }),
      ).toBeNull();

      // Ao fechar o painel no mobile com o Mapa vazio, encerra o modo de seleção sem deixar barra flutuante órfã
      await user.click(
        within(painel).getByRole('button', { name: /Fechar seleção em lote/i }),
      );
      expect(
        screen.queryByRole('region', { name: /Seleção múltipla/i }),
      ).toBeNull();

      await user.keyboard('{Control>}z{/Control}');
      expect(
        screen.getByRole('button', { name: /Meta Mobile/i }),
      ).toBeTruthy();
      expect(
        screen.getByRole('button', { name: /Tarefa Mobile/i }),
      ).toBeTruthy();
    } finally {
      window.matchMedia = matchMediaOriginal;
    }
  });

  it('contabiliza e remove tarefas ocultas de objetivo recolhido ao excluir em lote e limpa recolhidos', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        objetivos: [
          {
            id: 'obj-rec',
            titulo: 'Objetivo Recolhido',
            paiId: null,
            prioridade: 'media',
            nomeUnidade: 'Tarefa',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: '2026-12-30',
            diasAtivos: [0, 1, 2, 3, 4, 5, 6],
            status: 'ativo',
            criadoEm: '2026-12-01T09:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 't-oculta-1',
            objetivoId: 'obj-rec',
            unidade: 1,
            parte: 1,
            titulo: 'Oculta 1',
            dataPlanejada: '2026-12-10',
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 't-oculta-2',
            objetivoId: 'obj-rec',
            unidade: 2,
            parte: 1,
            titulo: 'Oculta 2',
            dataPlanejada: '2026-12-11',
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        mapa: { posicoes: {}, recolhidos: ['obj-rec'] },
        configuracoes: { limiteDiarioTarefas: 6 },
      }),
    );

    render(<App />);

    await user.click(
      screen.getByRole('button', { name: /Selecionar vários/i }),
    );
    const painel = screen.getByRole('complementary', {
      name: /Seleção em lote/i,
    });

    await user.click(
      within(
        within(painel).getByRole('group', { name: /^Objetivos$/i }),
      ).getByRole('checkbox', { name: /Objetivo Recolhido/i }),
    );

    await user.click(
      within(painel).getByRole('button', { name: /Excluir selecionados/i }),
    );
    expect(painel.textContent).toContain(
      'Excluir 1 objetivo selecionado e 2 tarefas vinculadas? Você poderá desfazer com Ctrl+Z nesta sessão.',
    );

    await user.click(
      within(painel).getByRole('button', { name: /Confirmar exclusão/i }),
    );

    const salvo = lerMapaPrincipalSalvo();
    expect(salvo.objetivos).toHaveLength(0);
    expect(salvo.tarefas).toHaveLength(0);
    expect(salvo.mapa.recolhidos).toBeUndefined();

    await user.keyboard('{Control>}z{/Control}');
    const salvoAposUndo = lerMapaPrincipalSalvo();
    expect(salvoAposUndo.objetivos.map((o: { id: string }) => o.id)).toEqual([
      'obj-rec',
    ]);
    expect(salvoAposUndo.tarefas).toHaveLength(2);
    expect(salvoAposUndo.mapa.recolhidos).toEqual(['obj-rec']);
  });
});

describe('Roteamento visual de arestas no Mapa (#86)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/mapa/mapa-principal';
  });

  it('renderiza arestas roteadas em barramento no Mapa separando hierarquia de encadeamento e permite desligar ligação (#86)', async () => {
    const user = userEvent.setup();
    const d1 = dataDaquiADias(0);
    const d2 = dataDaquiADias(1);
    const d3 = dataDaquiADias(2);
    const d4 = dataDaquiADias(3);

    const resizeObserverOriginal = globalThis.ResizeObserver;
    const domMatrixOriginal = window.DOMMatrixReadOnly;
    const offsetWidthDesc = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'offsetWidth',
    );
    const offsetHeightDesc = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'offsetHeight',
    );
    const getBcrOriginal = Element.prototype.getBoundingClientRect;

    class DOMMatrixReadOnlyPolyfill {
      readonly m22 = 1;
      readonly m11 = 1;
      readonly m41 = 0;
      readonly m42 = 0;
    }

    const medirElemento = (el: Element): { width: number; height: number } => {
      if (el.classList.contains('react-flow__handle')) {
        return { width: 12, height: 12 };
      }
      if (el.classList.contains('react-flow__node-objetivo')) {
        return { width: 260, height: 260 };
      }
      if (el.classList.contains('react-flow__node-tarefa')) {
        return { width: 196, height: 72 };
      }
      return { width: 1200, height: 800 };
    };

    class ResizeObserverComMedicao {
      private readonly cb: ResizeObserverCallback;
      constructor(cb: ResizeObserverCallback) {
        this.cb = cb;
      }
      observe(target: Element) {
        const { width, height } = medirElemento(target);
        this.cb(
          [
            {
              target,
              contentRect: {
                x: 0,
                y: 0,
                width,
                height,
                top: 0,
                left: 0,
                bottom: height,
                right: width,
                toJSON: () => ({}),
              },
              borderBoxSize: [{ inlineSize: width, blockSize: height }],
              contentBoxSize: [{ inlineSize: width, blockSize: height }],
              devicePixelContentBoxSize: [],
            } as unknown as ResizeObserverEntry,
          ],
          this as unknown as ResizeObserver,
        );
      }
      unobserve() {}
      disconnect() {}
    }

    window.DOMMatrixReadOnly =
      DOMMatrixReadOnlyPolyfill as unknown as typeof DOMMatrixReadOnly;
    globalThis.ResizeObserver =
      ResizeObserverComMedicao as unknown as typeof ResizeObserver;
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get() {
        return medirElemento(this as Element).width;
      },
    });
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        return medirElemento(this as Element).height;
      },
    });
    Element.prototype.getBoundingClientRect = function () {
      const { width, height } = medirElemento(this);
      return {
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        width,
        height,
        right: width,
        bottom: height,
        toJSON: () => ({}),
      };
    };

    try {
      window.localStorage.setItem(
        ambiente.storageKey,
        JSON.stringify({
          versao: 1,
          objetivos: [
            {
              id: 'obj-livro',
              titulo: 'Ler livro',
              paiId: null,
              bloqueadoPorIds: [],
              prioridade: 'media',
              cor: 'esmeralda',
              tagIds: [],
              nomeUnidade: 'Capítulo',
              primeiraUnidade: 1,
              ultimaUnidade: 4,
              tarefasPorUnidade: 1,
              prazo: d4,
              diasAtivos: [0, 1, 2, 3, 4, 5, 6],
              status: 'ativo',
              criadoEm: '2026-12-01T09:00:00.000Z',
            },
          ],
          tarefas: [
            {
              id: 'c1',
              objetivoId: 'obj-livro',
              bloqueadaPorIds: [],
              unidade: 1,
              parte: 1,
              titulo: 'Capítulo 1',
              dataPlanejada: d1,
              prioridade: 'media',
              tagIds: [],
              status: 'pendente',
              concluidaEm: null,
            },
            {
              id: 'c2',
              objetivoId: 'obj-livro',
              bloqueadaPorIds: ['c1'],
              unidade: 2,
              parte: 1,
              titulo: 'Capítulo 2',
              dataPlanejada: d2,
              prioridade: 'media',
              tagIds: [],
              status: 'pendente',
              concluidaEm: null,
            },
            {
              id: 'c3',
              objetivoId: 'obj-livro',
              bloqueadaPorIds: ['c1'],
              unidade: 3,
              parte: 1,
              titulo: 'Capítulo 3',
              dataPlanejada: d3,
              prioridade: 'media',
              tagIds: [],
              status: 'pendente',
              concluidaEm: null,
            },
            {
              id: 'c4',
              objetivoId: 'obj-livro',
              bloqueadaPorIds: [],
              unidade: 4,
              parte: 1,
              titulo: 'Capítulo 4',
              dataPlanejada: d4,
              prioridade: 'media',
              tagIds: [],
              status: 'pendente',
              concluidaEm: null,
            },
          ],
          mapa: { posicoes: {} },
        }),
      );

      render(<App />);

      // Todas as 4 ligações Objetivo -> Tarefa usam trilho compartilhado (barramento)
      await waitFor(() => {
        expect(
          document.querySelectorAll(
            'path.react-flow__edge-path[data-tipo-relacao="hierarquia"]',
          ),
        ).toHaveLength(4);
      });

      const arestasHierarquia = document.querySelectorAll(
        'path.react-flow__edge-path[data-tipo-relacao="hierarquia"]',
      );
      for (const path of arestasHierarquia) {
        expect(path.getAttribute('data-modo-rota')).toBe('trilho');
        expect(path.getAttribute('style')).toContain('var(--cat-esmeralda-icon)');
      }

      // Dependências: c1->c2 adjacente (bezier) e c1->c3 pulando c2 (trilho por fora)
      const arestasDependencia = document.querySelectorAll(
        'path.react-flow__edge-path[data-tipo-relacao="dependencia"]',
      );
      expect(arestasDependencia).toHaveLength(2);
      const modosDependencia = Array.from(arestasDependencia)
        .map((path) => path.getAttribute('data-modo-rota'))
        .sort();
      expect(modosDependencia).toEqual(['bezier', 'trilho']);

      // Trocar direção para Abaixo e reorganizar mantém todas as arestas hierárquicas em trilho vertical limpo
      fireEvent.click(screen.getByRole('button', { name: /Ler livro/i }));
      const painel = screen.getByRole('complementary', {
        name: /Detalhes do objetivo/i,
      });
      await user.click(within(painel).getByRole('radio', { name: /Abaixo/i }));
      await user.click(
        within(painel).getByRole('button', { name: /Organizar tarefas/i }),
      );
      await user.keyboard('{Escape}');

      const arestasAbaixo = document.querySelectorAll(
        'path.react-flow__edge-path[data-tipo-relacao="hierarquia"]',
      );
      expect(arestasAbaixo).toHaveLength(4);
      for (const path of arestasAbaixo) {
        expect(path.getAttribute('data-modo-rota')).toBe('trilho');
      }

      // Trocar direção para Acima e depois Direita mantém todas as arestas renderizadas (não perde handleBounds)
      fireEvent.click(screen.getByRole('button', { name: /Ler livro/i }));
      const painelAcima = screen.getByRole('complementary', {
        name: /Detalhes do objetivo/i,
      });
      await user.click(within(painelAcima).getByRole('radio', { name: /Acima/i }));
      await user.click(
        within(painelAcima).getByRole('button', { name: /Organizar tarefas/i }),
      );
      await user.keyboard('{Escape}');

      await waitFor(() => {
        expect(
          document.querySelectorAll(
            'path.react-flow__edge-path[data-tipo-relacao="hierarquia"]',
          ),
        ).toHaveLength(4);
        expect(
          document.querySelectorAll(
            'path.react-flow__edge-path[data-tipo-relacao="dependencia"]',
          ),
        ).toHaveLength(2);
      });

      // Recolher e expandir novamente restaura todas as arestas sem desaparecer
      const botaoRecolher = screen.getByRole('button', {
        name: /Recolher/i,
      });
      await user.click(botaoRecolher);
      await waitFor(() => {
        expect(
          document.querySelectorAll(
            'path.react-flow__edge-path[data-tipo-relacao="hierarquia"]',
          ),
        ).toHaveLength(0);
      });

      const botaoExpandir = screen.getByRole('button', {
        name: /Mostrar 4/i,
      });
      await user.click(botaoExpandir);
      await waitFor(() => {
        expect(
          document.querySelectorAll(
            'path.react-flow__edge-path[data-tipo-relacao="hierarquia"]',
          ),
        ).toHaveLength(4);
        expect(
          document.querySelectorAll(
            'path.react-flow__edge-path[data-tipo-relacao="dependencia"]',
          ),
        ).toHaveLength(2);
      });

      // Selecionar uma aresta de dependência pelo canvas continua exibindo "Desligar ligação" e removendo o bloqueio
      const arestaDepEl = document.querySelector(
        '.react-flow__edge[data-id="dep:tar:c1->tar:c3"]',
      );
      expect(arestaDepEl).not.toBeNull();
      fireEvent.click(arestaDepEl!);

      const botaoDesligar = await screen.findByRole('button', {
        name: /Desligar ligação/i,
      });
      await user.click(botaoDesligar);

      await waitFor(() => {
        expect(
          document.querySelectorAll(
            'path.react-flow__edge-path[data-tipo-relacao="dependencia"]',
          ),
        ).toHaveLength(1);
      });
    } finally {
      window.DOMMatrixReadOnly = domMatrixOriginal;
      globalThis.ResizeObserver = resizeObserverOriginal;
      if (offsetWidthDesc) {
        Object.defineProperty(
          HTMLElement.prototype,
          'offsetWidth',
          offsetWidthDesc,
        );
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, 'offsetWidth');
      }
      if (offsetHeightDesc) {
        Object.defineProperty(
          HTMLElement.prototype,
          'offsetHeight',
          offsetHeightDesc,
        );
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, 'offsetHeight');
      }
      Element.prototype.getBoundingClientRect = getBcrOriginal;
    }
  });
});

describe('Links entre mapas e navegação de retorno (#91)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#/mapa/mapa-macro';
  });

  function salvarMapasIniciais() {
    window.localStorage.setItem(
      ambiente.storageKey,
      JSON.stringify({
        versao: 1,
        mapaAtivoId: 'mapa-macro',
        tags: [],
        mapas: [
          {
            id: 'mapa-macro',
            titulo: 'Plano 2026',
            descricao: 'Visão geral',
            cor: 'indigo',
            icone: 'bussola',
            criadoEm: '2026-12-01T10:00:00.000Z',
            atualizadoEm: '2026-12-01T10:00:00.000Z',
            objetivos: [
              {
                id: 'obj-tech',
                titulo: 'Tecnologia',
                paiId: null,
                bloqueadoPorIds: [],
                prioridade: 'media',
                cor: null,
                tagIds: [],
                recompensa: null,
                link: null,
                iconeDataUrl: null,
                nomeUnidade: null,
                primeiraUnidade: null,
                ultimaUnidade: null,
                tarefasPorUnidade: 1,
                prazo: '2026-12-30',
                diasAtivos: [0, 1, 2, 3, 4, 5, 6],
                status: 'ativo',
                criadoEm: '2026-12-01T10:00:00.000Z',
              },
            ],
            tarefas: [],
            linksMapas: [],
            mapa: { posicoes: {} },
            conquistas: [],
            focosSemanais: {},
          },
          {
            id: 'mapa-backend',
            titulo: 'Backend',
            descricao: 'Serviços e APIs',
            cor: 'ciano',
            icone: 'codigo',
            criadoEm: '2026-12-01T10:00:00.000Z',
            atualizadoEm: '2026-12-01T10:00:00.000Z',
            objetivos: [
              {
                id: 'obj-api',
                titulo: 'API REST',
                paiId: null,
                bloqueadoPorIds: [],
                prioridade: 'alta',
                cor: null,
                tagIds: [],
                recompensa: null,
                link: null,
                iconeDataUrl: null,
                nomeUnidade: null,
                primeiraUnidade: null,
                ultimaUnidade: null,
                tarefasPorUnidade: 1,
                prazo: '2026-12-28',
                diasAtivos: [0, 1, 2, 3, 4, 5, 6],
                status: 'ativo',
                criadoEm: '2026-12-01T10:00:00.000Z',
              },
            ],
            tarefas: [
              {
                id: 't-b1',
                objetivoId: 'obj-api',
                bloqueadaPorIds: [],
                unidade: null,
                parte: null,
                titulo: 'Criar endpoints',
                dataPlanejada: '2026-12-10',
                prioridade: 'media',
                tagIds: [],
                link: null,
                iconeDataUrl: null,
                status: 'feita',
                concluidaEm: '2026-12-02T10:00:00.000Z',
              },
              {
                id: 't-b2',
                objetivoId: 'obj-api',
                bloqueadaPorIds: [],
                unidade: null,
                parte: null,
                titulo: 'Escrever testes',
                dataPlanejada: '2026-12-11',
                prioridade: 'media',
                tagIds: [],
                link: null,
                iconeDataUrl: null,
                status: 'pendente',
                concluidaEm: null,
              },
            ],
            linksMapas: [],
            mapa: { posicoes: {} },
            conquistas: [],
            focosSemanais: {},
          },
        ],
        configuracoes: {
          limiteDiarioTarefas: 5,
          animacoes: 'desligada',
          tema: 'sistema',
        },
      }),
    );
  }

  it('linka mapa existente, exibe progresso derivado, navega ida e volta pela trilha, bloqueia ciclo e suporta Ctrl+Z', async () => {
    const user = userEvent.setup();
    salvarMapasIniciais();

    render(<App />);

    // 1. Abre o formulário de link pela barra do Mapa
    const toolbar = screen.getByRole('toolbar', { name: /Ações do Mapa/i });
    await user.click(within(toolbar).getByRole('button', { name: /Linkar mapa/i }));

    const painelFormulario = screen.getByRole('complementary', {
      name: /Linkar mapa no canvas/i,
    });
    expect(within(painelFormulario).getByText(/1 objetivo · 50%/i)).toBeTruthy();

    // Conecta ao objetivo "Tecnologia" e salva
    await user.selectOptions(
      within(painelFormulario).getByLabelText(/Conectar a um objetivo/i),
      'obj-tech',
    );
    await user.click(
      within(painelFormulario).getByRole('button', { name: /Adicionar link/i }),
    );

    // 2. Card portal aparece no canvas com resumo derivado e PainelLinkMapa selecionado
    const botaoAbrirNoCard = screen.getByRole('button', {
      name: /Abrir mapa Backend/i,
    });
    expect(botaoAbrirNoCard).toBeTruthy();
    const cardPortal = botaoAbrirNoCard.closest('[data-tipo-no="link-mapa"]');
    expect(cardPortal?.textContent).toMatch(/1 objetivo · 1\/2 tarefas/i);
    expect(cardPortal?.textContent).toMatch(/50%/i);

    // 3. Abre o mapa vinculado clicando no botão do card
    await user.click(botaoAbrirNoCard);

    // 4. Trilha de navegação (breadcrumb) aparece com Plano 2026 → Backend
    const trilha = await screen.findByRole('navigation', {
      name: /Trilha de navegação entre mapas/i,
    });
    expect(within(trilha).getByRole('link', { name: /Mapas/i })).toBeTruthy();
    expect(
      within(trilha).getByRole('link', { name: /^Plano 2026$/i }),
    ).toBeTruthy();
    expect(
      within(trilha).getByRole('link', { name: /Voltar para Plano 2026/i }),
    ).toBeTruthy();
    expect(within(trilha).getByText(/^Backend$/i)).toBeTruthy();

    // 5. Dentro de Backend, tentar linkar de volta para Plano 2026 aparece bloqueado (Criaria ciclo)
    await user.click(
      within(screen.getByRole('toolbar', { name: /Ações do Mapa/i })).getByRole(
        'button',
        { name: /Linkar mapa/i },
      ),
    );
    const formNoSubmapa = screen.getByRole('complementary', {
      name: /Linkar mapa no canvas/i,
    });
    const botaoPlanoCiclo = within(formNoSubmapa).getByRole('button', {
      name: /Plano 2026.*Criaria ciclo/i,
    }) as HTMLButtonElement;
    expect(botaoPlanoCiclo.disabled).toBe(true);
    await user.click(
      within(formNoSubmapa).getByRole('button', { name: /Cancelar/i }),
    );

    // 6. Volta para Plano 2026 pela trilha
    await user.click(
      within(trilha).getByRole('link', { name: /Voltar para Plano 2026/i }),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('navigation', {
          name: /Trilha de navegação entre mapas/i,
        }),
      ).toBeNull();
    });

    // 7. Seleciona o card portal, remove o link sem excluir o mapa Backend e desfaz com Ctrl+Z
    const cardPortalDeVolta = screen
      .getByRole('button', { name: /Abrir mapa Backend/i })
      .closest('[data-tipo-no="link-mapa"]');
    const botaoCard = cardPortalDeVolta?.querySelector('button');
    expect(botaoCard).toBeTruthy();
    fireEvent.click(botaoCard!);

    const painelDetalhes = screen.getByRole('complementary', {
      name: /Detalhes do link para Backend/i,
    });

    // Edita rótulo no PainelLinkMapa, salva e desfaz com Ctrl+Z mantendo o painel sincronizado
    const campoRotulo = within(painelDetalhes).getByLabelText(
      /Rótulo no card/i,
    ) as HTMLInputElement;
    await user.clear(campoRotulo);
    await user.type(campoRotulo, 'Serviços Core');
    await user.click(
      within(painelDetalhes).getByRole('button', { name: /Salvar alterações/i }),
    );
    expect(within(painelDetalhes).getByText(/Link de mapa atualizado\./i)).toBeTruthy();
    expect(screen.getByText('Serviços Core')).toBeTruthy();

    // Tira foco do campo de texto para acionar Ctrl+Z global
    campoRotulo.blur();
    await user.keyboard('{Control>}z{/Control}');
    expect(campoRotulo.value).toBe('');
    expect(
      within(painelDetalhes).queryByText(/Link de mapa atualizado\./i),
    ).toBeNull();

    await user.click(
      within(painelDetalhes).getByRole('button', {
        name: /Remover link do Mapa/i,
      }),
    );

    expect(
      screen.queryByRole('button', { name: /Abrir mapa Backend/i }),
    ).toBeNull();

    // Mapa Backend continua existindo no estado salvo
    const salvoSemLink = JSON.parse(
      window.localStorage.getItem(ambiente.storageKey) ?? '{}',
    );
    expect(
      salvoSemLink.mapas.some((m: { id: string }) => m.id === 'mapa-backend'),
    ).toBe(true);

    // Ctrl+Z restaura o link
    await user.keyboard('{Control>}z{/Control}');
    expect(
      await screen.findByRole('button', { name: /Abrir mapa Backend/i }),
    ).toBeTruthy();
  });

  it('permite criar um novo mapa já linkado pelo canvas e navegar para ele com trilha', async () => {
    const user = userEvent.setup();
    salvarMapasIniciais();

    render(<App />);

    await user.click(
      within(screen.getByRole('toolbar', { name: /Ações do Mapa/i })).getByRole(
        'button',
        { name: /Linkar mapa/i },
      ),
    );
    const painel = screen.getByRole('complementary', {
      name: /Linkar mapa no canvas/i,
    });

    await user.click(within(painel).getByRole('button', { name: /^Novo mapa$/i }));
    await user.type(
      within(painel).getByLabelText(/Nome do novo mapa/i),
      'Lançamento',
    );
    await user.click(
      within(painel).getByRole('button', { name: /Criar e linkar mapa/i }),
    );

    const botaoAbrirNovo = await screen.findByRole('button', {
      name: /Abrir mapa Lançamento/i,
    });
    botaoAbrirNovo.focus();
    await user.keyboard('{Enter}');

    const trilha = await screen.findByRole('navigation', {
      name: /Trilha de navegação entre mapas/i,
    });
    expect(
      within(trilha).getByRole('link', { name: /Voltar para Plano 2026/i }),
    ).toBeTruthy();
    expect(within(trilha).getByText(/^Lançamento$/i)).toBeTruthy();
  });
});
