import { describe, expect, it } from 'vitest';
import { chaveNoObjetivo, chaveNoTarefa } from '../dominio/mapa';
import {
  criarEstadoUiMapa,
  derivarPainelAtivoMapa,
  mapaUiReducer,
} from './mapaUi';

describe('mapaUiReducer — máquina de estado da UI do Mapa', () => {
  it('inicia limpo ou com objetivo inicial pré-selecionado da URL', () => {
    const vazio = criarEstadoUiMapa();
    expect(vazio.painel).toBe('nenhum');
    expect(vazio.nosSelecionados.size).toBe(0);
    expect(derivarPainelAtivoMapa(vazio)).toEqual({
      mostrarPainelLote: false,
      mostrarBarraSelecaoMovel: false,
      objetivoSelecionadoId: null,
      tarefaSelecionadaId: null,
      linkMapaSelecionadoId: null,
    });

    const comObjetivo = criarEstadoUiMapa('obj-1');
    expect([...comObjetivo.nosSelecionados]).toEqual([chaveNoObjetivo('obj-1')]);
    expect(derivarPainelAtivoMapa(comObjetivo)).toEqual({
      mostrarPainelLote: false,
      mostrarBarraSelecaoMovel: false,
      objetivoSelecionadoId: 'obj-1',
      tarefaSelecionadaId: null,
      linkMapaSelecionadoId: null,
    });
  });

  it('mantém painéis mutuamente exclusivos e limpa erros e aresta ao trocar de contexto', () => {
    let ui = criarEstadoUiMapa();
    ui = mapaUiReducer(ui, {
      type: 'DEFINIR_ARESTA_SELECIONADA',
      arestaId: 'aresta:obj:1->tar:1',
    });
    ui = mapaUiReducer(ui, {
      type: 'DEFINIR_ERRO_CONEXAO',
      erro: 'Erro de conexão',
    });
    ui = mapaUiReducer(ui, {
      type: 'FOCAR_OBJETIVO',
      objetivoId: 'obj-1',
      erroDistribuicao: 'Prazo vencido',
    });

    expect(ui.painel).toBe('nenhum');
    expect(ui.arestaSelecionadaId).toBeNull();
    expect(ui.erroConexaoCanvas).toBeNull();
    expect(ui.erroDistribuicaoPainel).toBe('Prazo vencido');
    expect(derivarPainelAtivoMapa(ui).objetivoSelecionadoId).toBe('obj-1');

    // Abrir formulário fecha seleção e limpa o erro de distribuição anterior
    ui = mapaUiReducer(ui, { type: 'ABRIR_FORMULARIO' });
    expect(ui.painel).toBe('formulario');
    expect(ui.nosSelecionados.size).toBe(0);
    expect(ui.erroDistribuicaoPainel).toBeNull();

    // Alternar resumo substitui o formulário e depois fecha ao clicar novamente
    ui = mapaUiReducer(ui, { type: 'ALTERNAR_RESUMO' });
    expect(ui.painel).toBe('resumo');
    ui = mapaUiReducer(ui, { type: 'ALTERNAR_RESUMO' });
    expect(ui.painel).toBe('nenhum');
  });

  it('gerencia seleção simples, múltipla e sincronização de eventos do canvas', () => {
    let ui = criarEstadoUiMapa();

    ui = mapaUiReducer(ui, {
      type: 'SELECIONAR_CHAVE',
      chaveNo: chaveNoTarefa('t1'),
      alternarMultiplo: false,
    });
    expect(derivarPainelAtivoMapa(ui)).toEqual({
      mostrarPainelLote: false,
      mostrarBarraSelecaoMovel: false,
      objetivoSelecionadoId: null,
      tarefaSelecionadaId: 't1',
      linkMapaSelecionadoId: null,
    });

    // Ctrl+clique em segunda tarefa ativa painel em lote
    ui = mapaUiReducer(ui, {
      type: 'SELECIONAR_CHAVE',
      chaveNo: chaveNoTarefa('t2'),
      alternarMultiplo: true,
    });
    expect(derivarPainelAtivoMapa(ui)).toEqual({
      mostrarPainelLote: true,
      mostrarBarraSelecaoMovel: false,
      objetivoSelecionadoId: null,
      tarefaSelecionadaId: null,
      linkMapaSelecionadoId: null,
    });

    // Remover uma chave selecionada devolve seleção unitária
    ui = mapaUiReducer(ui, {
      type: 'REMOVER_CHAVES_SELECIONADAS',
      chaves: [chaveNoTarefa('t1')],
    });
    expect(derivarPainelAtivoMapa(ui)).toEqual({
      mostrarPainelLote: false,
      mostrarBarraSelecaoMovel: false,
      objetivoSelecionadoId: null,
      tarefaSelecionadaId: 't2',
      linkMapaSelecionadoId: null,
    });

    // Sincronização do React Flow selecionando novo nó fecha resumo e limpa erros
    ui = mapaUiReducer(ui, { type: 'ALTERNAR_RESUMO' });
    ui = mapaUiReducer(ui, {
      type: 'FOCAR_OBJETIVO',
      objetivoId: 'obj-1',
      erroDistribuicao: 'Erro antigo',
    });
    ui = mapaUiReducer(ui, {
      type: 'SINCRONIZAR_SELECAO_CANVAS',
      alteracoes: [
        { id: chaveNoObjetivo('obj-1'), selected: false },
        { id: chaveNoTarefa('t2'), selected: true },
      ],
    });
    expect(ui.erroDistribuicaoPainel).toBeNull();
    expect(derivarPainelAtivoMapa(ui).tarefaSelecionadaId).toBe('t2');
  });

  it('alterna modo seleção múltipla e limpa seleção ao desligar ou fechar lote', () => {
    let ui = criarEstadoUiMapa('obj-1');

    ui = mapaUiReducer(ui, { type: 'ALTERNAR_MODO_SELECAO' });
    expect(ui.modoSelecaoMultipla).toBe(true);
    expect(derivarPainelAtivoMapa(ui).mostrarPainelLote).toBe(true);
    expect(ui.nosSelecionados.has(chaveNoObjetivo('obj-1'))).toBe(true);

    // No modo seleção múltipla, clique simples alterna a chave sem sair do lote
    ui = mapaUiReducer(ui, {
      type: 'SELECIONAR_CHAVE',
      chaveNo: chaveNoTarefa('t1'),
      alternarMultiplo: false,
    });
    expect(ui.nosSelecionados.size).toBe(2);

    ui = mapaUiReducer(ui, { type: 'FECHAR_LOTE' });
    expect(ui.modoSelecaoMultipla).toBe(false);
    expect(ui.nosSelecionados.size).toBe(0);
  });

  it('no modo mobile (abrirPainel: false), mantém a barra flutuante aberta até acionar Ações e preserva seleção ao clicar no fundo (#64)', () => {
    let ui = criarEstadoUiMapa();

    ui = mapaUiReducer(ui, {
      type: 'ALTERNAR_MODO_SELECAO',
      abrirPainel: false,
    });
    expect(derivarPainelAtivoMapa(ui)).toEqual({
      mostrarPainelLote: false,
      mostrarBarraSelecaoMovel: true,
      objetivoSelecionadoId: null,
      tarefaSelecionadaId: null,
      linkMapaSelecionadoId: null,
    });

    // Seleciona duas tarefas sem abrir o painel em lote
    ui = mapaUiReducer(ui, {
      type: 'SELECIONAR_CHAVE',
      chaveNo: chaveNoTarefa('t1'),
      alternarMultiplo: false,
    });
    ui = mapaUiReducer(ui, {
      type: 'SELECIONAR_CHAVE',
      chaveNo: chaveNoTarefa('t2'),
      alternarMultiplo: false,
    });
    expect(ui.nosSelecionados.size).toBe(2);
    expect(derivarPainelAtivoMapa(ui).mostrarBarraSelecaoMovel).toBe(true);
    expect(derivarPainelAtivoMapa(ui).mostrarPainelLote).toBe(false);

    // Toque acidental no fundo do canvas não perde os itens já marcados
    ui = mapaUiReducer(ui, { type: 'CLICAR_FUNDO' });
    expect(ui.nosSelecionados.size).toBe(2);

    // Abrir painel em lote sob demanda e ocultar de volta para a barra
    ui = mapaUiReducer(ui, { type: 'ABRIR_PAINEL_LOTE' });
    expect(derivarPainelAtivoMapa(ui).mostrarPainelLote).toBe(true);
    expect(derivarPainelAtivoMapa(ui).mostrarBarraSelecaoMovel).toBe(false);

    ui = mapaUiReducer(ui, { type: 'OCULTAR_PAINEL_LOTE' });
    expect(derivarPainelAtivoMapa(ui).mostrarBarraSelecaoMovel).toBe(true);
    expect(ui.nosSelecionados.size).toBe(2);

    ui = mapaUiReducer(ui, { type: 'FECHAR_LOTE' });
    expect(derivarPainelAtivoMapa(ui)).toEqual({
      mostrarPainelLote: false,
      mostrarBarraSelecaoMovel: false,
      objetivoSelecionadoId: null,
      tarefaSelecionadaId: null,
      linkMapaSelecionadoId: null,
    });
  });

  it('controla formulário e seleção de nó Link de mapa (#91)', () => {
    let ui = criarEstadoUiMapa();
    ui = mapaUiReducer(ui, { type: 'ABRIR_FORMULARIO_LINK' });
    expect(ui.painel).toBe('formulario-link');

    ui = mapaUiReducer(ui, {
      type: 'SELECIONAR_NOVO_LINK_MAPA',
      linkId: 'lnk-1',
    });
    expect(ui.painel).toBe('nenhum');
    expect(derivarPainelAtivoMapa(ui)).toEqual({
      mostrarPainelLote: false,
      mostrarBarraSelecaoMovel: false,
      objetivoSelecionadoId: null,
      tarefaSelecionadaId: null,
      linkMapaSelecionadoId: 'lnk-1',
    });
  });

  it('poda nós selecionados e aresta órfãos após desfazer/refazer e limpa erros temporários (#69)', () => {
    let ui = criarEstadoUiMapa();
    ui = mapaUiReducer(ui, {
      type: 'SELECIONAR_CHAVE',
      chaveNo: 'tar:t1',
      alternarMultiplo: false,
    });
    ui = mapaUiReducer(ui, {
      type: 'SELECIONAR_CHAVE',
      chaveNo: 'tar:t2',
      alternarMultiplo: true,
    });
    expect(derivarPainelAtivoMapa(ui).mostrarPainelLote).toBe(true);

    // Quando t2 deixa de existir nos nós visíveis, poda t2 e sai do modo lote
    const podado = mapaUiReducer(ui, {
      type: 'PODAR_SELECAO_INVALIDA',
      chavesNosVisiveis: new Set(['tar:t1']),
      idsArestasValidas: new Set(),
    });
    expect(Array.from(podado.nosSelecionados)).toEqual(['tar:t1']);
    expect(podado.painelLoteAberto).toBe(false);
    expect(derivarPainelAtivoMapa(podado).tarefaSelecionadaId).toBe('t1');

    // Repetir poda com tudo válido retorna a mesma referência (no-op)
    expect(
      mapaUiReducer(podado, {
        type: 'PODAR_SELECAO_INVALIDA',
        chavesNosVisiveis: new Set(['tar:t1']),
        idsArestasValidas: new Set(),
      }),
    ).toBe(podado);

    // Aresta selecionada que deixou de existir é limpa
    let comAresta = mapaUiReducer(podado, {
      type: 'DEFINIR_ARESTA_SELECIONADA',
      arestaId: 'aresta:tar:t1->obj:obj-1',
    });
    comAresta = mapaUiReducer(comAresta, {
      type: 'PODAR_SELECAO_INVALIDA',
      chavesNosVisiveis: new Set(['tar:t1']),
      idsArestasValidas: new Set(),
    });
    expect(comAresta.arestaSelecionadaId).toBeNull();

    // LIMPAR_ERROS_TEMPORARIOS zera erroConexaoCanvas e erroDistribuicaoPainel
    let comErros = mapaUiReducer(comAresta, {
      type: 'DEFINIR_ERRO_CONEXAO',
      erro: 'Erro de teste',
    });
    comErros = mapaUiReducer(comErros, { type: 'LIMPAR_ERROS_TEMPORARIOS' });
    expect(comErros.erroConexaoCanvas).toBeNull();
    expect(comErros.erroDistribuicaoPainel).toBeNull();
  });

  it('alterna modoVisualizacao entre cards e grafo preservando seleção simples e múltipla (#75)', () => {
    let ui = criarEstadoUiMapa('obj-1');
    expect(ui.modoVisualizacao).toBe('cards');

    // Seleção unitária é mantida ao entrar no modo grafo
    ui = mapaUiReducer(ui, {
      type: 'DEFINIR_MODO_VISUALIZACAO',
      modo: 'grafo',
    });
    expect(ui.modoVisualizacao).toBe('grafo');
    expect([...ui.nosSelecionados]).toEqual([chaveNoObjetivo('obj-1')]);

    // No modo grafo, seleção múltipla com Shift/Ctrl ou botão Selecionar vários funciona normalmente
    ui = mapaUiReducer(ui, {
      type: 'SELECIONAR_CHAVE',
      chaveNo: chaveNoTarefa('t1'),
      alternarMultiplo: true,
    });
    expect([...ui.nosSelecionados]).toEqual([
      chaveNoObjetivo('obj-1'),
      chaveNoTarefa('t1'),
    ]);
    expect(derivarPainelAtivoMapa(ui).mostrarPainelLote).toBe(true);

    // Alternar de volta para cards preserva a seleção e limpa aresta/erros de conexão
    ui = mapaUiReducer(ui, {
      type: 'DEFINIR_MODO_VISUALIZACAO',
      modo: 'cards',
    });
    expect(ui.modoVisualizacao).toBe('cards');
    expect(ui.nosSelecionados.size).toBe(2);
    expect(ui.arestaSelecionadaId).toBeNull();
  });
});
