import { describe, expect, it } from 'vitest';
import { migrarEstado, criarEstadoInicial } from '../dados/armazenamento';
import { corEfetivaDoObjetivo } from './cores';
import { adicionarDiasLocal } from './datas';
import {
  objetivoEstaBloqueado,
  obterBloqueadoresObjetivo,
  tarefaEstaBloqueada,
  temEncadeamentoInternoNoObjetivo,
} from './dependencias';
import {
  criarEstadoExemplo,
  ID_MAPA_EXEMPLO,
  ID_SUBMAPA_EXEMPLO,
} from './exemplo';
import { progressoAgregado } from './hierarquia';
import { validarLink } from './links';
import {
  calcularResumoBaseMapa,
  chaveNoLinkMapa,
  mapaAlcanca,
  podeVincularMapa,
} from './linksMapas';
import { chaveNoObjetivo, chaveNoTarefa, organizarPorDia } from './mapa';
import { obterConteudoMapaAtivo, obterMapaPorId } from './mapas';
import {
  alocarTarefasDoDia,
  escolherProximaMelhorTarefa,
  ordenarTarefasDeHojePorPrioridade,
} from './prioridade';
import { listarTarefasAtrasadas, listarTarefasDeHoje } from './tarefas';
import {
  montarDadosHojeMultimapa,
  montarDadosSemanaMultimapa,
} from './visaoMultimapa';

describe('criarEstadoExemplo (#62)', () => {
  it('gera um EstadoApp (versao: 1) puro e determinístico cobrindo hierarquia, bloqueios, encadeamento, datas relativas, marco e tarefa solta', () => {
    const hoje = '2026-12-08';
    const estado = criarEstadoExemplo(hoje);

    expect(estado.versao).toBe(1);
    expect(estado.mapas).toHaveLength(2);
    expect(estado.mapaAtivoId).toBe(ID_MAPA_EXEMPLO);
    expect('nodes' in estado).toBe(false);
    expect('edges' in estado).toBe(false);
    expect(criarEstadoExemplo(hoje)).toEqual(estado);

    const conteudo = obterConteudoMapaAtivo(estado);

    // 1 Meta pai + 2 Objetivos filhos + 1 Objetivo independente = 4 objetivos
    expect(conteudo.objetivos).toHaveLength(4);

    const raizes = conteudo.objetivos.filter((obj) => obj.paiId === null);
    expect(raizes).toHaveLength(2);

    const metaPai = raizes.find((obj) =>
      conteudo.objetivos.some((filho) => filho.paiId === obj.id),
    );
    expect(metaPai).toBeDefined();
    expect(metaPai?.prioridade).toBe('alta');
    expect(metaPai?.recompensa).toBeTruthy();

    const filhosDaMeta = conteudo.objetivos.filter(
      (obj) => obj.paiId === metaPai?.id,
    );
    expect(filhosDaMeta).toHaveLength(2);

    // Objetivo A: prazo hoje+5, link https://..., 3 tarefas encadeadas T1 -> T2 -> T3, T1 para hoje
    const objetivoA = filhosDaMeta.find(
      (obj) => obj.prazo === adicionarDiasLocal(hoje, 5),
    );
    expect(objetivoA).toBeDefined();
    expect(objetivoA?.link).toMatch(/^https:\/\//);
    expect(validarLink(objetivoA?.link).ok).toBe(true);

    const tarefasA = conteudo.tarefas.filter(
      (tarefa) => tarefa.objetivoId === objetivoA?.id,
    );
    expect(tarefasA).toHaveLength(3);
    expect(
      temEncadeamentoInternoNoObjetivo(objetivoA!.id, conteudo.tarefas),
    ).toBe(true);

    const [t1, t2, t3] = tarefasA;
    expect(t1.dataPlanejada).toBe(hoje);
    expect(t1.bloqueadaPorIds).toEqual([]);
    expect(tarefaEstaBloqueada(t1.id, conteudo.objetivos, conteudo.tarefas)).toBe(
      false,
    );
    expect(t2.bloqueadaPorIds).toEqual([t1.id]);
    expect(tarefaEstaBloqueada(t2.id, conteudo.objetivos, conteudo.tarefas)).toBe(
      true,
    );
    expect(t3.bloqueadaPorIds).toEqual([t2.id]);
    expect(tarefaEstaBloqueada(t3.id, conteudo.objetivos, conteudo.tarefas)).toBe(
      true,
    );

    // Objetivo B: prazo hoje+10, bloqueado pelo Objetivo A, 2 tarefas pendentes
    const objetivoB = filhosDaMeta.find(
      (obj) => obj.prazo === adicionarDiasLocal(hoje, 10),
    );
    expect(objetivoB).toBeDefined();
    expect(objetivoEstaBloqueado(objetivoB!.id, conteudo.objetivos)).toBe(true);
    expect(
      obterBloqueadoresObjetivo(objetivoB!.id, conteudo.objetivos).map(
        (b) => b.id,
      ),
    ).toEqual([objetivoA!.id]);

    const tarefasB = conteudo.tarefas.filter(
      (tarefa) => tarefa.objetivoId === objetivoB?.id,
    );
    expect(tarefasB).toHaveLength(2);
    expect(tarefasB.every((tarefa) => tarefa.status === 'pendente')).toBe(true);
    expect(
      tarefasB.every((tarefa) =>
        tarefaEstaBloqueada(tarefa.id, conteudo.objetivos, conteudo.tarefas),
      ),
    ).toBe(true);

    // Objetivo independente: prazo hoje+6, prioridade media, 4 tarefas (1 feita, 1 atrasada hoje-1, 1 hoje, 1 hoje+2)
    const objetivoIndep = raizes.find((obj) => obj.id !== metaPai?.id);
    expect(objetivoIndep).toBeDefined();
    expect(objetivoIndep?.prazo).toBe(adicionarDiasLocal(hoje, 6));
    expect(objetivoIndep?.prioridade).toBe('media');

    const tarefasIndep = conteudo.tarefas.filter(
      (tarefa) => tarefa.objetivoId === objetivoIndep?.id,
    );
    expect(tarefasIndep).toHaveLength(4);
    expect(tarefasIndep.filter((t) => t.status === 'feita')).toHaveLength(1);
    expect(
      tarefasIndep.some(
        (t) =>
          t.status === 'pendente' &&
          t.dataPlanejada === adicionarDiasLocal(hoje, -1),
      ),
    ).toBe(true);
    expect(
      tarefasIndep.some(
        (t) => t.status === 'pendente' && t.dataPlanejada === hoje,
      ),
    ).toBe(true);
    expect(
      tarefasIndep.some(
        (t) =>
          t.status === 'pendente' &&
          t.dataPlanejada === adicionarDiasLocal(hoje, 2),
      ),
    ).toBe(true);

    const progressoIndep = progressoAgregado(
      objetivoIndep!.id,
      conteudo.objetivos,
      conteudo.tarefas,
    );
    expect(progressoIndep.percentual).toBe(25);

    // Conquista de marco 25% registrada para o objetivo independente
    expect(conteudo.conquistas).toHaveLength(1);
    expect(conteudo.conquistas[0]).toMatchObject({
      tipo: 'marco',
      objetivoId: objetivoIndep!.id,
      marco: 25,
    });

    // 1 Tarefa solta
    const tarefasSoltas = conteudo.tarefas.filter(
      (tarefa) => tarefa.objetivoId === null,
    );
    expect(tarefasSoltas).toHaveLength(1);
    expect(tarefasSoltas[0].status).toBe('pendente');
    expect(tarefasSoltas[0].dataPlanejada).toBeNull();

    // Posições organizadas via organizarPorDia para todos os nós (incluindo links de mapas)
    const posicoesEsperadas = organizarPorDia({
      objetivos: conteudo.objetivos,
      tarefas: conteudo.tarefas,
      linksMapas: conteudo.linksMapas,
    });
    expect(conteudo.mapa.posicoes).toEqual(posicoesEsperadas);
    for (const obj of conteudo.objetivos) {
      expect(conteudo.mapa.posicoes[chaveNoObjetivo(obj.id)]).toBeDefined();
    }
    for (const tar of conteudo.tarefas) {
      expect(conteudo.mapa.posicoes[chaveNoTarefa(tar.id)]).toBeDefined();
    }
    for (const link of conteudo.linksMapas) {
      expect(conteudo.mapa.posicoes[chaveNoLinkMapa(link.id)]).toBeDefined();
    }
  });

  it('mantém datas dinâmicas em virada de ano, respeita configurações informadas e sobrevive intacto à migração', () => {
    const hoje = '2026-12-30';
    const estado = criarEstadoExemplo(hoje, {
      limiteDiarioTarefas: 4,
      animacoes: 'reduzida',
      tema: 'claro',
    });

    expect(estado.configuracoes).toEqual({
      limiteDiarioTarefas: 4,
      animacoes: 'reduzida',
      tema: 'claro',
    });

    const conteudo = obterConteudoMapaAtivo(estado);

    const atrasadas = listarTarefasAtrasadas(
      conteudo.objetivos,
      conteudo.tarefas,
      hoje,
    );
    expect(atrasadas).toHaveLength(1);
    expect(atrasadas[0].dataPlanejada).toBe('2026-12-29');

    const tarefasHoje = listarTarefasDeHoje(
      conteudo.objetivos,
      conteudo.tarefas,
      hoje,
    );
    expect(tarefasHoje).toHaveLength(2);

    const alocacao = alocarTarefasDoDia({
      objetivos: conteudo.objetivos,
      tarefas: conteudo.tarefas,
      hoje,
      capacidadeDiaria: estado.configuracoes.limiteDiarioTarefas,
    });
    const ordenadas = ordenarTarefasDeHojePorPrioridade(tarefasHoje, alocacao);
    const proxima = escolherProximaMelhorTarefa(ordenadas, alocacao, {
      objetivos: conteudo.objetivos,
      tarefas: conteudo.tarefas,
    });
    expect(proxima).not.toBeNull();
    expect(proxima?.tarefa.dataPlanejada).toBe(hoje);

    // Passar por migrarEstado preserva 100% da estrutura
    const migrado = migrarEstado(
      JSON.parse(JSON.stringify(estado)),
      criarEstadoInicial(),
    );
    expect(migrado).toEqual(estado);
  });

  it('atribui cores distintas da paleta às raízes do plano de exemplo e deixa filhos herdando (#72)', () => {
    const estado = criarEstadoExemplo('2026-12-08');
    const conteudo = obterConteudoMapaAtivo(estado);
    const raizes = conteudo.objetivos.filter((obj) => obj.paiId === null);
    expect(raizes).toHaveLength(2);
    expect(raizes[0].cor).not.toBeNull();
    expect(raizes[1].cor).not.toBeNull();
    expect(raizes[0].cor).not.toBe(raizes[1].cor);

    const metaPai = raizes.find((obj) =>
      conteudo.objetivos.some((filho) => filho.paiId === obj.id),
    )!;
    const filhos = conteudo.objetivos.filter((obj) => obj.paiId === metaPai.id);
    expect(filhos.length).toBeGreaterThan(0);
    for (const filho of filhos) {
      expect(filho.cor).toBeNull();
      expect(corEfetivaDoObjetivo(filho.id, conteudo.objetivos)).toBe(
        metaPai.cor,
      );
    }
  });

  it('inclui submapa vinculado via Linkar mapa sem ciclos e alimenta visão unificada de Hoje e Semana (#98)', () => {
    const hoje = '2026-12-08';
    const estado = criarEstadoExemplo(hoje);

    const mapaPrincipal = obterMapaPorId(estado.mapas, ID_MAPA_EXEMPLO);
    const submapa = obterMapaPorId(estado.mapas, ID_SUBMAPA_EXEMPLO);
    expect(mapaPrincipal).not.toBeNull();
    expect(submapa).not.toBeNull();
    expect(submapa!.cor).not.toBe(mapaPrincipal!.cor);
    expect(submapa!.icone).not.toBeNull();

    // Link do mapa principal para o submapa sob a meta pai, sem ciclos
    expect(mapaPrincipal!.linksMapas).toHaveLength(1);
    const link = mapaPrincipal!.linksMapas[0];
    expect(link.mapaDestinoId).toBe(ID_SUBMAPA_EXEMPLO);
    expect(link.objetivoId).not.toBeNull();
    expect(
      mapaPrincipal!.objetivos.some((obj) => obj.id === link.objetivoId),
    ).toBe(true);
    expect(mapaAlcanca(estado.mapas, ID_MAPA_EXEMPLO, ID_SUBMAPA_EXEMPLO)).toBe(
      true,
    );
    expect(mapaAlcanca(estado.mapas, ID_SUBMAPA_EXEMPLO, ID_MAPA_EXEMPLO)).toBe(
      false,
    );
    expect(
      podeVincularMapa(
        estado.mapas,
        ID_MAPA_EXEMPLO,
        ID_SUBMAPA_EXEMPLO,
        { objetivoId: link.objetivoId, ignorarLinkId: link.id },
      ),
    ).toEqual({ ok: true });

    // Submapa tem progresso derivado positivo (1 concluída, 2 pendentes) e posições organizadas
    const resumoSubmapa = calcularResumoBaseMapa(submapa!);
    expect(resumoSubmapa.totalObjetivos).toBe(1);
    expect(resumoSubmapa.totalTarefas).toBe(3);
    expect(resumoSubmapa.tarefasConcluidas).toBe(1);
    expect(resumoSubmapa.tarefasPendentes).toBe(2);
    expect(resumoSubmapa.percentual).toBe(33);
    expect(submapa!.mapa.posicoes).toEqual(
      organizarPorDia({
        objetivos: submapa!.objetivos,
        tarefas: submapa!.tarefas,
      }),
    );

    // Visão unificada de Hoje e Semana recebe tarefas dos dois mapas e exibe origem
    const hojeUnificado = montarDadosHojeMultimapa({
      mapas: estado.mapas,
      mapaFiltroId: null,
      filtroTagIds: [],
      hoje,
      capacidadeDiaria: estado.configuracoes.limiteDiarioTarefas,
    });
    expect(hojeUnificado.exibirOrigemMapa).toBe(true);
    expect(hojeUnificado.tarefasDeHoje).toHaveLength(3);
    const mapasEmHoje = new Set(
      hojeUnificado.tarefasDeHoje.map(
        (tarefa) => hojeUnificado.mapaPorTarefaId.get(tarefa.id)?.id,
      ),
    );
    expect(mapasEmHoje.has(ID_MAPA_EXEMPLO)).toBe(true);
    expect(mapasEmHoje.has(ID_SUBMAPA_EXEMPLO)).toBe(true);
    expect(hojeUnificado.proximaMelhor?.tarefa.titulo).toBe(
      'Definir escopo da primeira versão',
    );

    const semanaUnificada = montarDadosSemanaMultimapa({
      mapas: estado.mapas,
      focosSemanais: estado.focosSemanais,
      mapaFiltroId: null,
      filtroTagIds: [],
      dataReferencia: hoje,
      hoje,
      limiteDiario: estado.configuracoes.limiteDiarioTarefas,
    });
    expect(semanaUnificada.exibirOrigemMapa).toBe(true);
    const tarefasNaSemana = semanaUnificada.colunasComResumo.flatMap(
      (c) => c.tarefasVisiveis,
    );
    const mapasNaSemana = new Set(
      tarefasNaSemana.map(
        (tarefa) => semanaUnificada.mapaPorTarefaId.get(tarefa.id)?.id,
      ),
    );
    expect(mapasNaSemana.has(ID_MAPA_EXEMPLO)).toBe(true);
    expect(mapasNaSemana.has(ID_SUBMAPA_EXEMPLO)).toBe(true);
  });
});
