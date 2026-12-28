import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { carregarEstado, salvarEstado } from '../dados/armazenamento';
import { atributoDataTheme, sanitizarCorCategoria } from '../dominio/cores';
import {
  ehDataLocalValida,
  formatarDataLocal,
  TODOS_OS_DIAS,
} from '../dominio/datas';
import { distribuirTarefas, expandirDistribuicao } from '../dominio/distribuicao';
import {
  dependenciasValidasComNovoPai,
  podeBloquearObjetivo,
  podeBloquearTarefa,
} from '../dominio/dependencias';
import { criarEstadoExemplo } from '../dominio/exemplo';
import { podeSerFilho } from '../dominio/hierarquia';
import {
  contarTarefasPendentesPorDiaNosMapas,
  extrairDatasPendentesDoObjetivo,
  verificarLimiteAoAgendarTarefa,
  verificarLimiteAoPlanejarDatas,
} from '../dominio/limiteDiario';
import {
  podeVincularMapa,
  validarRotuloLinkMapa,
} from '../dominio/linksMapas';
import {
  conectarTarefa,
  conectarTarefas,
  desconectarTarefa,
  desconectarTarefas,
  extrairMotivoFalhaConexaoTarefa,
} from '../dominio/mapa';
import {
  encontrarMapaDaTarefa,
  encontrarMapaDoObjetivo,
  obterConteudoMapaAtivo,
  obterMapaAtivo,
  obterMapaPorId,
  sanitizarIconeMapa,
  validarDescricaoMapa,
  validarTituloMapa,
} from '../dominio/mapas';
import {
  extrairMotivoFalhaReplanejamento,
  replanejar,
  replanejarAtrasadasNosMapas,
} from '../dominio/tarefas';
import {
  chaveComparacaoTag,
  encontrarTagPorNome,
  validarNomeTag,
} from '../dominio/tags';
import type {
  CorCategoria,
  DataLocal,
  DirecaoLayoutMapa,
  NivelPrioridade,
  PosicaoMapa,
  PreferenciaAnimacoes,
  PreferenciaTema,
  Tag,
} from '../dominio/tipos';
import {
  AppContext,
  type EntradaAdicionarLinkMapa,
  type EntradaAtualizarLinkMapa,
  type EntradaAtualizarMapa,
  type EntradaCriarELinkarMapa,
  type EntradaCriarMapa,
  type EntradaCriarObjetivo,
  type EntradaCriarTarefaLivre,
  type EntradaEditarObjetivo,
  type ResultadoAdicionarLinkMapa,
  type ResultadoAgendamentoTarefa,
  type ResultadoAtualizarLinkMapa,
  type ResultadoAtualizarMapa,
  type ResultadoAtualizarTag,
  type ResultadoBloqueio,
  type ResultadoConexaoTarefa,
  type ResultadoCriarELinkarMapa,
  type ResultadoCriarMapa,
  type ResultadoCriarObjetivo,
  type ResultadoCriarTag,
  type ResultadoDistribuicaoObjetivo,
  type ResultadoHierarquiaObjetivo,
  type ResultadoReplanejarAtrasadas,
} from './contexto';
import { criarEstadoProvider, providerReducer } from './feedback';
import type { AcaoApp } from './reducer';

export function AppProvider({ children }: { readonly children: ReactNode }) {
  const [
    {
      estado,
      estadoReal,
      posicoesGrafoPorMapa,
      modoExemplo,
      versaoSessao,
      revisaoHistorico,
      feedback,
      historicoPassado,
      historicoFuturo,
      avisoHistorico,
    },
    dispatchProvider,
  ] = useReducer(providerReducer, undefined, () =>
    criarEstadoProvider(carregarEstado()),
  );
  const estadoRealAnteriorRef = useRef(estadoReal);
  const [erroArmazenamento, setErroArmazenamento] = useState<string | null>(
    null,
  );
  const mapaAtivo = useMemo(() => obterMapaAtivo(estado), [estado]);
  const conteudoMapaAtivo = useMemo(
    () => obterConteudoMapaAtivo(estado),
    [estado],
  );

  const dispatch = useCallback((acao: AcaoApp, eventoId?: string) => {
    dispatchProvider({
      kind: 'APP',
      acao,
      hoje: formatarDataLocal(new Date()),
      eventoId,
    });
  }, []);

  useEffect(() => {
    if (estadoRealAnteriorRef.current === estadoReal) {
      return;
    }

    estadoRealAnteriorRef.current = estadoReal;
    const salvou = salvarEstado(estadoReal);
    let ativo = true;
    queueMicrotask(() => {
      if (!ativo) {
        return;
      }
      if (!salvou) {
        setErroArmazenamento(
          'Não foi possível salvar no navegador (espaço local esgotado ou bloqueado). Remova alguma imagem personalizada ou dados antigos para liberar espaço.',
        );
      } else {
        setErroArmazenamento((atual) => (atual !== null ? null : atual));
      }
    });

    return () => {
      ativo = false;
    };
  }, [estadoReal]);

  useEffect(() => {
    const atributo = atributoDataTheme(estado.configuracoes.tema);
    if (atributo === null) {
      delete document.documentElement.dataset.theme;
    } else {
      document.documentElement.dataset.theme = atributo;
    }
  }, [estado.configuracoes.tema]);

  const dispensarErroArmazenamento = useCallback(() => {
    setErroArmazenamento(null);
  }, []);

  const entrarModoExemplo = useCallback(() => {
    const hoje = formatarDataLocal(new Date());
    dispatchProvider({
      kind: 'ENTRAR_MODO_EXEMPLO',
      estadoExemplo: criarEstadoExemplo(hoje, estadoReal.configuracoes),
    });
  }, [estadoReal.configuracoes]);

  const resetarModoExemplo = useCallback(() => {
    const hoje = formatarDataLocal(new Date());
    dispatchProvider({
      kind: 'RESETAR_MODO_EXEMPLO',
      estadoExemplo: criarEstadoExemplo(hoje, estadoReal.configuracoes),
    });
  }, [estadoReal.configuracoes]);

  const sairModoExemplo = useCallback(() => {
    dispatchProvider({ kind: 'SAIR_MODO_EXEMPLO' });
  }, []);

  const desfazer = useCallback(() => {
    dispatchProvider({
      kind: 'DESFAZER',
      eventoId: crypto.randomUUID(),
    });
  }, []);

  const refazer = useCallback(() => {
    dispatchProvider({
      kind: 'REFAZER',
      eventoId: crypto.randomUUID(),
    });
  }, []);

  const dispensarAvisoHistorico = useCallback(() => {
    dispatchProvider({ kind: 'DISPENSAR_AVISO_HISTORICO' });
  }, []);

  const criarMapa = useCallback(
    (entrada: EntradaCriarMapa): ResultadoCriarMapa => {
      const validacaoTitulo = validarTituloMapa(entrada.titulo);
      if (!validacaoTitulo.ok) {
        return { ok: false, motivo: validacaoTitulo.motivo };
      }
      const validacaoDescricao = validarDescricaoMapa(entrada.descricao);
      if (!validacaoDescricao.ok) {
        return { ok: false, motivo: validacaoDescricao.motivo };
      }

      const mapaId = crypto.randomUUID();
      dispatch({
        type: 'CRIAR_MAPA',
        payload: {
          idMapa: mapaId,
          titulo: validacaoTitulo.titulo,
          descricao: validacaoDescricao.descricao,
          cor: sanitizarCorCategoria(entrada.cor),
          icone: sanitizarIconeMapa(entrada.icone),
          criadoEm: new Date().toISOString(),
          ativar: entrada.ativar ?? true,
        },
      });
      return { ok: true, mapaId };
    },
    [dispatch],
  );

  const atualizarMapa = useCallback(
    (entrada: EntradaAtualizarMapa): ResultadoAtualizarMapa => {
      const alvo = obterMapaPorId(estado.mapas, entrada.mapaId);
      if (!alvo) {
        return { ok: false, motivo: 'NAO_ENCONTRADO' };
      }
      const validacaoTitulo = validarTituloMapa(entrada.titulo);
      if (!validacaoTitulo.ok) {
        return { ok: false, motivo: validacaoTitulo.motivo };
      }
      const validacaoDescricao =
        entrada.descricao !== undefined
          ? validarDescricaoMapa(entrada.descricao)
          : { ok: true as const, descricao: alvo.descricao };
      if (!validacaoDescricao.ok) {
        return { ok: false, motivo: validacaoDescricao.motivo };
      }

      dispatch({
        type: 'ATUALIZAR_MAPA',
        payload: {
          mapaId: entrada.mapaId,
          titulo: validacaoTitulo.titulo,
          descricao: validacaoDescricao.descricao,
          cor:
            entrada.cor !== undefined
              ? sanitizarCorCategoria(entrada.cor)
              : alvo.cor,
          icone:
            entrada.icone !== undefined
              ? sanitizarIconeMapa(entrada.icone)
              : alvo.icone,
          atualizadoEm: new Date().toISOString(),
        },
      });
      return { ok: true };
    },
    [dispatch, estado.mapas],
  );

  const excluirMapa = useCallback(
    (mapaId: string) => {
      dispatch({
        type: 'EXCLUIR_MAPA',
        payload: { mapaId },
      });
    },
    [dispatch],
  );

  const selecionarMapa = useCallback(
    (mapaId: string) => {
      dispatch({
        type: 'SELECIONAR_MAPA',
        payload: { mapaId },
      });
    },
    [dispatch],
  );

  const adicionarLinkMapa = useCallback(
    (entrada: EntradaAdicionarLinkMapa): ResultadoAdicionarLinkMapa => {
      const mapaOrigemId = entrada.mapaOrigemId ?? mapaAtivo?.id;
      if (!mapaOrigemId) {
        return { ok: false, motivo: 'MAPA_ORIGEM_NAO_ENCONTRADO' };
      }

      const validacaoRotulo = validarRotuloLinkMapa(entrada.rotulo);
      if (!validacaoRotulo.ok) {
        return { ok: false, motivo: validacaoRotulo.motivo };
      }

      const validacao = podeVincularMapa(
        estado.mapas,
        mapaOrigemId,
        entrada.mapaDestinoId,
        { objetivoId: entrada.objetivoId ?? null },
      );
      if (!validacao.ok) {
        return { ok: false, motivo: validacao.motivo };
      }

      const linkId = crypto.randomUUID();
      dispatch({
        type: 'ADICIONAR_LINK_MAPA',
        payload: {
          idLink: linkId,
          mapaOrigemId,
          mapaDestinoId: entrada.mapaDestinoId,
          objetivoId: entrada.objetivoId ?? null,
          rotulo: validacaoRotulo.rotulo,
          posicao: entrada.posicao,
        },
      });
      return { ok: true, linkId };
    },
    [dispatch, estado.mapas, mapaAtivo?.id],
  );

  const criarELinkarMapa = useCallback(
    (entrada: EntradaCriarELinkarMapa): ResultadoCriarELinkarMapa => {
      const mapaOrigemId = entrada.mapaOrigemId ?? mapaAtivo?.id;
      const mapaOrigem = obterMapaPorId(estado.mapas, mapaOrigemId);
      if (!mapaOrigem || !mapaOrigemId) {
        return { ok: false, motivo: 'MAPA_ORIGEM_NAO_ENCONTRADO' };
      }

      const validacaoTitulo = validarTituloMapa(entrada.titulo);
      if (!validacaoTitulo.ok) {
        return { ok: false, motivo: validacaoTitulo.motivo };
      }
      const validacaoDescricao = validarDescricaoMapa(entrada.descricao);
      if (!validacaoDescricao.ok) {
        return { ok: false, motivo: validacaoDescricao.motivo };
      }
      const validacaoRotulo = validarRotuloLinkMapa(entrada.rotulo);
      if (!validacaoRotulo.ok) {
        return { ok: false, motivo: validacaoRotulo.motivo };
      }

      const objetivoId = entrada.objetivoId ?? null;
      if (
        objetivoId !== null &&
        !mapaOrigem.objetivos.some((objetivo) => objetivo.id === objetivoId)
      ) {
        return { ok: false, motivo: 'OBJETIVO_NAO_ENCONTRADO' };
      }

      const mapaId = crypto.randomUUID();
      const linkId = crypto.randomUUID();
      dispatch({
        type: 'CRIAR_E_LINKAR_MAPA',
        payload: {
          idMapa: mapaId,
          idLink: linkId,
          mapaOrigemId,
          titulo: validacaoTitulo.titulo,
          descricao: validacaoDescricao.descricao,
          cor: sanitizarCorCategoria(entrada.cor),
          icone: sanitizarIconeMapa(entrada.icone),
          criadoEm: new Date().toISOString(),
          objetivoId,
          rotulo: validacaoRotulo.rotulo,
          posicao: entrada.posicao,
        },
      });
      return { ok: true, mapaId, linkId };
    },
    [dispatch, estado.mapas, mapaAtivo?.id],
  );

  const atualizarLinkMapa = useCallback(
    (entrada: EntradaAtualizarLinkMapa): ResultadoAtualizarLinkMapa => {
      const mapaOrigemId = entrada.mapaOrigemId ?? mapaAtivo?.id;
      const mapaOrigem = obterMapaPorId(estado.mapas, mapaOrigemId);
      if (!mapaOrigem || !mapaOrigemId) {
        return { ok: false, motivo: 'MAPA_ORIGEM_NAO_ENCONTRADO' };
      }

      const linkAtual = mapaOrigem.linksMapas.find(
        (link) => link.id === entrada.linkId,
      );
      if (!linkAtual) {
        return { ok: false, motivo: 'LINK_NAO_ENCONTRADO' };
      }

      const validacaoRotulo =
        entrada.rotulo !== undefined
          ? validarRotuloLinkMapa(entrada.rotulo)
          : { ok: true as const, rotulo: linkAtual.rotulo };
      if (!validacaoRotulo.ok) {
        return { ok: false, motivo: validacaoRotulo.motivo };
      }

      const proximoDestinoId = entrada.mapaDestinoId ?? linkAtual.mapaDestinoId;
      const proximoObjetivoId =
        entrada.objetivoId !== undefined
          ? entrada.objetivoId
          : linkAtual.objetivoId;

      const validacao = podeVincularMapa(
        estado.mapas,
        mapaOrigemId,
        proximoDestinoId,
        {
          objetivoId: proximoObjetivoId,
          ignorarLinkId: entrada.linkId,
        },
      );
      if (!validacao.ok) {
        return { ok: false, motivo: validacao.motivo };
      }

      dispatch({
        type: 'ATUALIZAR_LINK_MAPA',
        payload: {
          mapaOrigemId,
          linkId: entrada.linkId,
          mapaDestinoId: proximoDestinoId,
          objetivoId: proximoObjetivoId,
          rotulo: validacaoRotulo.rotulo,
        },
      });
      return { ok: true };
    },
    [dispatch, estado.mapas, mapaAtivo?.id],
  );

  const removerLinksMapas = useCallback(
    (linkIds: readonly string[], mapaOrigemId?: string) => {
      const origemId = mapaOrigemId ?? mapaAtivo?.id;
      if (!origemId || linkIds.length === 0) {
        return;
      }
      dispatch({
        type: 'REMOVER_LINKS_MAPAS',
        payload: {
          mapaOrigemId: origemId,
          linkIds,
        },
      });
    },
    [dispatch, mapaAtivo?.id],
  );

  const criarObjetivo = useCallback(
    (entrada: EntradaCriarObjetivo): ResultadoCriarObjetivo => {
      const agora = new Date();
      const hoje = formatarDataLocal(agora);
      const diasAtivos =
        entrada.diasAtivos !== undefined
          ? Array.from(new Set(entrada.diasAtivos)).sort((a, b) => a - b)
          : [...TODOS_OS_DIAS];

      const totalTarefas =
        entrada.plano.modo === 'livre'
          ? 0
          : entrada.plano.modo === 'quantidade'
            ? entrada.plano.quantidadeTarefas
            : (entrada.plano.ultimaUnidade - entrada.plano.primeiraUnidade + 1) *
              entrada.plano.tarefasPorUnidade;

      if (totalTarefas > 0) {
        let datasGeradas: DataLocal[];
        try {
          const distribuicao = distribuirTarefas({
            tarefasRestantes: totalTarefas,
            dataInicio: hoje,
            prazo: entrada.prazo,
            diasAtivos,
          });
          datasGeradas = expandirDistribuicao(distribuicao);
        } catch (erro) {
          const motivo = extrairMotivoFalhaReplanejamento(erro);
          if (motivo !== null) {
            return { ok: false, motivo };
          }
          throw erro;
        }

        const existentesExternosPorDia = mapaAtivo
          ? contarTarefasPendentesPorDiaNosMapas(estado.mapas, {
              ignorarMapaId: mapaAtivo.id,
            })
          : undefined;

        const verificacao = verificarLimiteAoPlanejarDatas({
          objetivos: conteudoMapaAtivo.objetivos,
          tarefas: conteudoMapaAtivo.tarefas,
          novasDatas: datasGeradas,
          limiteDiario: estado.configuracoes.limiteDiarioTarefas,
          existentesExternosPorDia,
        });
        if (!verificacao.ok) {
          return {
            ok: false,
            motivo: 'LIMITE_DIARIO_EXCEDIDO',
            violacoesLimite: verificacao.violacoes,
          };
        }
      }

      dispatch({
        type: 'CRIAR_OBJETIVO',
        payload: {
          idObjetivo: crypto.randomUUID(),
          titulo: entrada.titulo,
          paiId: entrada.paiId,
          prioridade: entrada.prioridade,
          cor: entrada.cor,
          tagIds: entrada.tagIds,
          recompensa: entrada.recompensa,
          link: entrada.link,
          iconeDataUrl: entrada.iconeDataUrl,
          plano: entrada.plano,
          prazo: entrada.prazo,
          diasAtivos: entrada.diasAtivos,
          hoje,
          criadoEm: agora.toISOString(),
        },
      });
      return { ok: true };
    },
    [
      conteudoMapaAtivo.objetivos,
      conteudoMapaAtivo.tarefas,
      dispatch,
      estado.configuracoes.limiteDiarioTarefas,
      estado.mapas,
      mapaAtivo,
    ],
  );

  const editarObjetivo = useCallback(
    (entrada: EntradaEditarObjetivo) => {
      dispatch({
        type: 'EDITAR_OBJETIVO',
        payload: entrada,
      });
    },
    [dispatch],
  );

  const definirPaiObjetivo = useCallback(
    (
      objetivoId: string,
      paiId: string | null,
    ): ResultadoHierarquiaObjetivo => {
      const existe = conteudoMapaAtivo.objetivos.some(
        (objetivo) => objetivo.id === objetivoId,
      );
      if (!existe) {
        return { ok: false, motivo: 'OBJETIVO_NAO_ENCONTRADO' };
      }
      if (
        !podeSerFilho(conteudoMapaAtivo.objetivos, objetivoId, paiId) ||
        !dependenciasValidasComNovoPai(
          conteudoMapaAtivo.objetivos,
          objetivoId,
          paiId,
        )
      ) {
        return { ok: false, motivo: 'CICLO_HIERARQUIA' };
      }

      dispatch({
        type: 'DEFINIR_PAI_OBJETIVO',
        payload: { objetivoId, paiId },
      });
      return { ok: true };
    },
    [conteudoMapaAtivo.objetivos, dispatch],
  );

  const pausarObjetivo = useCallback(
    (objetivoId: string) => {
      dispatch({
        type: 'PAUSAR_OBJETIVO',
        payload: { objetivoId },
      });
    },
    [dispatch],
  );

  const retomarObjetivo = useCallback(
    (objetivoId: string) => {
      dispatch({
        type: 'RETOMAR_OBJETIVO',
        payload: { objetivoId },
      });
    },
    [dispatch],
  );

  const concluirObjetivo = useCallback(
    (objetivoId: string) => {
      const agora = new Date();
      dispatch(
        {
          type: 'CONCLUIR_OBJETIVO',
          payload: {
            objetivoId,
            concluidaEm: agora.toISOString(),
            hoje: formatarDataLocal(agora),
          },
        },
        crypto.randomUUID(),
      );
    },
    [dispatch],
  );

  const excluirObjetivo = useCallback(
    (objetivoId: string) => {
      dispatch({
        type: 'EXCLUIR_OBJETIVO',
        payload: { objetivoId },
      });
    },
    [dispatch],
  );

  const concluirTarefa = useCallback(
    (tarefaId: string) => {
      const agora = new Date();
      dispatch(
        {
          type: 'CONCLUIR_TAREFA',
          payload: {
            tarefaId,
            concluidaEm: agora.toISOString(),
            hoje: formatarDataLocal(agora),
          },
        },
        crypto.randomUUID(),
      );
    },
    [dispatch],
  );

  const concluirTarefas = useCallback(
    (tarefaIds: readonly string[]) => {
      if (tarefaIds.length === 0) {
        return;
      }
      const agora = new Date();
      dispatch(
        {
          type: 'CONCLUIR_TAREFAS',
          payload: {
            tarefaIds,
            concluidaEm: agora.toISOString(),
            hoje: formatarDataLocal(agora),
          },
        },
        crypto.randomUUID(),
      );
    },
    [dispatch],
  );

  const excluirTarefas = useCallback(
    (tarefaIds: readonly string[]) => {
      if (tarefaIds.length === 0) {
        return;
      }
      dispatch({
        type: 'EXCLUIR_TAREFAS',
        payload: {
          tarefaIds,
        },
      });
    },
    [dispatch],
  );

  const excluirItensEmLote = useCallback(
    (
      objetivoIds: readonly string[],
      tarefaIds: readonly string[],
      linkMapaIds: readonly string[] = [],
    ) => {
      if (
        objetivoIds.length === 0 &&
        tarefaIds.length === 0 &&
        linkMapaIds.length === 0
      ) {
        return;
      }
      dispatch({
        type: 'EXCLUIR_ITENS_EM_LOTE',
        payload: {
          objetivoIds,
          tarefaIds,
          ...(linkMapaIds.length > 0 ? { linkMapaIds } : {}),
        },
      });
    },
    [dispatch],
  );

  const reabrirTarefa = useCallback(
    (tarefaId: string) => {
      dispatch({
        type: 'REABRIR_TAREFA',
        payload: {
          tarefaId,
        },
      });
    },
    [dispatch],
  );

  const criarTarefaLivre = useCallback(
    (entrada?: EntradaCriarTarefaLivre): string => {
      const idTarefa = crypto.randomUUID();
      dispatch({
        type: 'CRIAR_TAREFA_LIVRE',
        payload: {
          idTarefa,
          titulo: entrada?.titulo ?? 'Nova tarefa',
          posicao: entrada?.posicao,
        },
      });
      return idTarefa;
    },
    [dispatch],
  );

  const criarTarefaNoObjetivo = useCallback(
    (objetivoId: string, titulo?: string): string => {
      const idTarefa = crypto.randomUUID();
      dispatch({
        type: 'CRIAR_TAREFA_NO_OBJETIVO',
        payload: {
          idTarefa,
          objetivoId,
          titulo: titulo ?? 'Nova tarefa',
        },
      });
      return idTarefa;
    },
    [dispatch],
  );

  const editarTituloTarefa = useCallback(
    (tarefaId: string, titulo: string) => {
      dispatch({
        type: 'EDITAR_TITULO_TAREFA',
        payload: {
          tarefaId,
          titulo,
        },
      });
    },
    [dispatch],
  );

  const definirLinkTarefa = useCallback(
    (tarefaId: string, link: string | null) => {
      dispatch({
        type: 'DEFINIR_LINK_TAREFA',
        payload: {
          tarefaId,
          link,
        },
      });
    },
    [dispatch],
  );

  const definirDataPlanejadaTarefa = useCallback(
    (
      tarefaId: string,
      dataPlanejada: DataLocal | null,
    ): ResultadoAgendamentoTarefa => {
      const dataNormalizada =
        dataPlanejada === null || dataPlanejada.trim() === ''
          ? null
          : dataPlanejada.trim();

      if (dataNormalizada !== null && !ehDataLocalValida(dataNormalizada)) {
        return { ok: false, motivo: 'DATA_INVALIDA' };
      }

      const mapaAlvo =
        encontrarMapaDaTarefa(estado.mapas, tarefaId, mapaAtivo?.id) ??
        mapaAtivo;
      const objetivosAlvo = mapaAlvo?.objetivos ?? conteudoMapaAtivo.objetivos;
      const tarefasAlvo = mapaAlvo?.tarefas ?? conteudoMapaAtivo.tarefas;
      const existentesExternosPorDia = mapaAlvo
        ? contarTarefasPendentesPorDiaNosMapas(estado.mapas, {
            ignorarMapaId: mapaAlvo.id,
          })
        : undefined;

      const verificacao = verificarLimiteAoAgendarTarefa({
        objetivos: objetivosAlvo,
        tarefas: tarefasAlvo,
        tarefaId,
        novaData: dataNormalizada,
        limiteDiario: estado.configuracoes.limiteDiarioTarefas,
        existentesExternosPorDia,
      });
      if (!verificacao.ok) {
        return {
          ok: false,
          motivo: 'LIMITE_DIARIO_EXCEDIDO',
          violacoesLimite: verificacao.violacoes,
        };
      }

      dispatch({
        type: 'DEFINIR_DATA_PLANEJADA_TAREFA',
        payload: {
          tarefaId,
          dataPlanejada: dataNormalizada,
        },
      });
      return { ok: true };
    },
    [
      conteudoMapaAtivo.objetivos,
      conteudoMapaAtivo.tarefas,
      dispatch,
      estado.configuracoes.limiteDiarioTarefas,
      estado.mapas,
      mapaAtivo,
    ],
  );

  const definirIconeTarefa = useCallback(
    (tarefaId: string, iconeDataUrl: string | null) => {
      dispatch({
        type: 'DEFINIR_ICONE_TAREFA',
        payload: {
          tarefaId,
          iconeDataUrl,
        },
      });
    },
    [dispatch],
  );

  const definirPrioridadeTarefa = useCallback(
    (tarefaId: string, prioridade: NivelPrioridade) => {
      dispatch({
        type: 'DEFINIR_PRIORIDADE_TAREFA',
        payload: {
          tarefaId,
          prioridade,
        },
      });
    },
    [dispatch],
  );

  const definirPrioridadeTarefas = useCallback(
    (tarefaIds: readonly string[], prioridade: NivelPrioridade) => {
      if (tarefaIds.length === 0) {
        return;
      }
      dispatch({
        type: 'DEFINIR_PRIORIDADE_TAREFAS',
        payload: {
          tarefaIds,
          prioridade,
        },
      });
    },
    [dispatch],
  );

  const conectarTarefaAoObjetivo = useCallback(
    (tarefaId: string, objetivoId: string): ResultadoConexaoTarefa => {
      const mapaAlvo =
        encontrarMapaDaTarefa(estado.mapas, tarefaId, mapaAtivo?.id) ??
        mapaAtivo;
      const tarefasAlvo = mapaAlvo?.tarefas ?? conteudoMapaAtivo.tarefas;
      try {
        conectarTarefa(tarefasAlvo, tarefaId, objetivoId);
      } catch (erro) {
        const motivo = extrairMotivoFalhaConexaoTarefa(erro);
        if (motivo !== null) {
          return { ok: false, motivo };
        }
        throw erro;
      }

      dispatch({
        type: 'CONECTAR_TAREFA',
        payload: {
          tarefaId,
          objetivoId,
        },
      });
      return { ok: true };
    },
    [conteudoMapaAtivo.tarefas, dispatch, estado.mapas, mapaAtivo],
  );

  const desconectarTarefaDoObjetivo = useCallback(
    (tarefaId: string): ResultadoConexaoTarefa => {
      const mapaAlvo =
        encontrarMapaDaTarefa(estado.mapas, tarefaId, mapaAtivo?.id) ??
        mapaAtivo;
      const tarefasAlvo = mapaAlvo?.tarefas ?? conteudoMapaAtivo.tarefas;
      try {
        desconectarTarefa(tarefasAlvo, tarefaId);
      } catch (erro) {
        const motivo = extrairMotivoFalhaConexaoTarefa(erro);
        if (motivo !== null) {
          return { ok: false, motivo };
        }
        throw erro;
      }

      dispatch({
        type: 'DESCONECTAR_TAREFA',
        payload: {
          tarefaId,
        },
      });
      return { ok: true };
    },
    [conteudoMapaAtivo.tarefas, dispatch, estado.mapas, mapaAtivo],
  );

  const conectarTarefasAoObjetivo = useCallback(
    (
      tarefaIds: readonly string[],
      objetivoId: string,
    ): ResultadoConexaoTarefa => {
      try {
        conectarTarefas(conteudoMapaAtivo.tarefas, tarefaIds, objetivoId);
      } catch (erro) {
        const motivo = extrairMotivoFalhaConexaoTarefa(erro);
        if (motivo !== null) {
          return { ok: false, motivo };
        }
        throw erro;
      }

      dispatch({
        type: 'CONECTAR_TAREFAS',
        payload: {
          tarefaIds,
          objetivoId,
        },
      });
      return { ok: true };
    },
    [conteudoMapaAtivo.tarefas, dispatch],
  );

  const desconectarTarefasDoObjetivo = useCallback(
    (tarefaIds: readonly string[]): ResultadoConexaoTarefa => {
      try {
        desconectarTarefas(conteudoMapaAtivo.tarefas, tarefaIds);
      } catch (erro) {
        const motivo = extrairMotivoFalhaConexaoTarefa(erro);
        if (motivo !== null) {
          return { ok: false, motivo };
        }
        throw erro;
      }

      dispatch({
        type: 'DESCONECTAR_TAREFAS',
        payload: {
          tarefaIds,
        },
      });
      return { ok: true };
    },
    [conteudoMapaAtivo.tarefas, dispatch],
  );

  const moverNo = useCallback(
    (chaveNo: string, posicao: PosicaoMapa) => {
      dispatch({
        type: 'MOVER_NO',
        payload: {
          chaveNo,
          posicao,
        },
      });
    },
    [dispatch],
  );

  const moverNos = useCallback(
    (posicoes: Readonly<Record<string, PosicaoMapa>>) => {
      dispatch({
        type: 'MOVER_NOS',
        payload: {
          posicoes,
        },
      });
    },
    [dispatch],
  );

  const organizarMapaPorDia = useCallback(() => {
    dispatch({ type: 'ORGANIZAR_POR_DIA' });
  }, [dispatch]);

  const organizarObjetivoNoMapa = useCallback(
    (objetivoId: string, direcao?: DirecaoLayoutMapa) => {
      dispatch({
        type: 'ORGANIZAR_OBJETIVO',
        payload: { objetivoId, direcao },
      });
    },
    [dispatch],
  );

  const organizarSelecaoNoMapa = useCallback(
    (chavesSelecionadas: readonly string[], direcao: DirecaoLayoutMapa) => {
      dispatch({
        type: 'ORGANIZAR_SELECAO',
        payload: { chavesSelecionadas, direcao },
      });
    },
    [dispatch],
  );

  const alternarRecolhimentoObjetivo = useCallback(
    (objetivoId: string) => {
      dispatch({
        type: 'ALTERNAR_RECOLHIMENTO_OBJETIVO',
        payload: { objetivoId },
      });
    },
    [dispatch],
  );

  const expandirObjetivosNoMapa = useCallback(
    (objetivoIds: readonly string[]) => {
      if (objetivoIds.length === 0) {
        return;
      }
      dispatch({
        type: 'EXPANDIR_OBJETIVOS',
        payload: { objetivoIds },
      });
    },
    [dispatch],
  );

  const distribuirObjetivo = useCallback(
    (objetivoId: string): ResultadoDistribuicaoObjetivo => {
      const mapaAlvo =
        encontrarMapaDoObjetivo(estado.mapas, objetivoId, mapaAtivo?.id) ??
        mapaAtivo;
      const objetivosAlvo = mapaAlvo?.objetivos ?? conteudoMapaAtivo.objetivos;
      const tarefasAlvo = mapaAlvo?.tarefas ?? conteudoMapaAtivo.tarefas;
      const objetivo = objetivosAlvo.find((item) => item.id === objetivoId);
      if (!objetivo) {
        return { ok: true };
      }

      const hoje = formatarDataLocal(new Date());
      let novasTarefas;
      try {
        novasTarefas = replanejar(objetivo, tarefasAlvo, hoje);
      } catch (erro) {
        const motivo = extrairMotivoFalhaReplanejamento(erro);
        if (motivo !== null) {
          return { ok: false, motivo };
        }
        throw erro;
      }

      const novasDatasObjetivo = extrairDatasPendentesDoObjetivo(
        novasTarefas,
        objetivoId,
      );
      const existentesExternosPorDia = mapaAlvo
        ? contarTarefasPendentesPorDiaNosMapas(estado.mapas, {
            ignorarMapaId: mapaAlvo.id,
          })
        : undefined;
      const verificacao = verificarLimiteAoPlanejarDatas({
        objetivos: objetivosAlvo,
        tarefas: tarefasAlvo,
        novasDatas: novasDatasObjetivo,
        limiteDiario: estado.configuracoes.limiteDiarioTarefas,
        ignorarObjetivoId: objetivoId,
        existentesExternosPorDia,
      });
      if (!verificacao.ok) {
        return {
          ok: false,
          motivo: 'LIMITE_DIARIO_EXCEDIDO',
          violacoesLimite: verificacao.violacoes,
        };
      }

      dispatch({
        type: 'DISTRIBUIR_OBJETIVO',
        payload: { objetivoId, hoje },
      });
      return { ok: true };
    },
    [
      conteudoMapaAtivo.objetivos,
      conteudoMapaAtivo.tarefas,
      dispatch,
      estado.configuracoes.limiteDiarioTarefas,
      estado.mapas,
      mapaAtivo,
    ],
  );

  const replanejarTarefasAtrasadas = useCallback(
    (escopoMapaId?: string | null): ResultadoReplanejarAtrasadas => {
      const hoje = formatarDataLocal(new Date());
      const resultado = replanejarAtrasadasNosMapas(
        estado.mapas,
        hoje,
        estado.configuracoes.limiteDiarioTarefas,
        escopoMapaId,
      );
      if (resultado.replanejados.length > 0) {
        dispatch({
          type: 'REPLANEJAR_ATRASADAS',
          payload: { hoje, escopoMapaId },
        });
      }

      return {
        replanejados: resultado.replanejados,
        falhas: resultado.falhas,
      };
    },
    [dispatch, estado.configuracoes.limiteDiarioTarefas, estado.mapas],
  );

  const atualizarLimiteDiarioTarefas = useCallback(
    (limiteDiarioTarefas: number) => {
      dispatch({
        type: 'ATUALIZAR_LIMITE_DIARIO_TAREFAS',
        payload: { limiteDiarioTarefas },
      });
    },
    [dispatch],
  );

  const atualizarAnimacoes = useCallback(
    (animacoes: PreferenciaAnimacoes) => {
      dispatch({
        type: 'ATUALIZAR_ANIMACOES',
        payload: { animacoes },
      });
    },
    [dispatch],
  );

  const atualizarTema = useCallback(
    (tema: PreferenciaTema) => {
      dispatch({
        type: 'ATUALIZAR_TEMA',
        payload: { tema },
      });
    },
    [dispatch],
  );

  const salvarReflexaoConquista = useCallback(
    (conquistaId: string, reflexao: string | null) => {
      dispatch({
        type: 'SALVAR_REFLEXAO_CONQUISTA',
        payload: { conquistaId, reflexao },
      });
    },
    [dispatch],
  );

  const definirFocoSemanal = useCallback(
    (inicioSemana: DataLocal, objetivoId: string | null, texto: string | null) => {
      dispatch({
        type: 'DEFINIR_FOCO_SEMANAL',
        payload: { inicioSemana, objetivoId, texto },
      });
    },
    [dispatch],
  );

  const limparFocoSemanal = useCallback(
    (inicioSemana: DataLocal) => {
      dispatch({
        type: 'LIMPAR_FOCO_SEMANAL',
        payload: { inicioSemana },
      });
    },
    [dispatch],
  );

  const adicionarBloqueioTarefa = useCallback(
    (tarefaId: string, preRequisitoId: string): ResultadoBloqueio => {
      const mapaAlvo =
        encontrarMapaDaTarefa(estado.mapas, tarefaId, mapaAtivo?.id) ??
        mapaAtivo;
      const tarefasAlvo = mapaAlvo?.tarefas ?? conteudoMapaAtivo.tarefas;
      const existeTarefa = tarefasAlvo.some((item) => item.id === tarefaId);
      const existePreReq = tarefasAlvo.some(
        (item) => item.id === preRequisitoId,
      );
      if (!existeTarefa || !existePreReq) {
        return { ok: false, motivo: 'ITEM_NAO_ENCONTRADO' };
      }
      if (!podeBloquearTarefa(tarefasAlvo, tarefaId, preRequisitoId)) {
        return { ok: false, motivo: 'CICLO_DEPENDENCIA' };
      }
      dispatch({
        type: 'ADICIONAR_BLOQUEIO_TAREFA',
        payload: { tarefaId, preRequisitoId },
      });
      return { ok: true };
    },
    [conteudoMapaAtivo.tarefas, dispatch, estado.mapas, mapaAtivo],
  );

  const removerBloqueioTarefa = useCallback(
    (tarefaId: string, preRequisitoId: string) => {
      dispatch({
        type: 'REMOVER_BLOQUEIO_TAREFA',
        payload: { tarefaId, preRequisitoId },
      });
    },
    [dispatch],
  );

  const adicionarBloqueioObjetivo = useCallback(
    (objetivoId: string, preRequisitoId: string): ResultadoBloqueio => {
      const existeObjetivo = conteudoMapaAtivo.objetivos.some(
        (item) => item.id === objetivoId,
      );
      const existePreReq = conteudoMapaAtivo.objetivos.some(
        (item) => item.id === preRequisitoId,
      );
      if (!existeObjetivo || !existePreReq) {
        return { ok: false, motivo: 'ITEM_NAO_ENCONTRADO' };
      }
      if (
        !podeBloquearObjetivo(
          conteudoMapaAtivo.objetivos,
          objetivoId,
          preRequisitoId,
        )
      ) {
        return { ok: false, motivo: 'CICLO_DEPENDENCIA' };
      }
      dispatch({
        type: 'ADICIONAR_BLOQUEIO_OBJETIVO',
        payload: { objetivoId, preRequisitoId },
      });
      return { ok: true };
    },
    [conteudoMapaAtivo.objetivos, dispatch],
  );

  const removerBloqueioObjetivo = useCallback(
    (objetivoId: string, preRequisitoId: string) => {
      dispatch({
        type: 'REMOVER_BLOQUEIO_OBJETIVO',
        payload: { objetivoId, preRequisitoId },
      });
    },
    [dispatch],
  );

  const encadearTarefasDoObjetivo = useCallback(
    (objetivoId: string) => {
      dispatch({
        type: 'ENCADEAR_TAREFAS_OBJETIVO',
        payload: { objetivoId },
      });
    },
    [dispatch],
  );

  const limparEncadeamentoDoObjetivo = useCallback(
    (objetivoId: string) => {
      dispatch({
        type: 'LIMPAR_ENCADEAMENTO_OBJETIVO',
        payload: { objetivoId },
      });
    },
    [dispatch],
  );

  const criarTag = useCallback(
    (nome: string, cor: CorCategoria | null): ResultadoCriarTag => {
      const validacao = validarNomeTag(nome);
      if (!validacao.ok) {
        return { ok: false, motivo: validacao.motivo };
      }

      const existente = encontrarTagPorNome(estado.tags, validacao.nome);
      if (existente) {
        return { ok: true, tag: existente, criada: false };
      }

      const novaTag: Tag = {
        id: crypto.randomUUID(),
        nome: validacao.nome,
        cor: sanitizarCorCategoria(cor),
      };
      dispatch({
        type: 'CRIAR_TAG',
        payload: {
          idTag: novaTag.id,
          nome: novaTag.nome,
          cor: novaTag.cor,
        },
      });
      return { ok: true, tag: novaTag, criada: true };
    },
    [dispatch, estado.tags],
  );

  const atualizarTag = useCallback(
    (
      tagId: string,
      nome: string,
      cor: CorCategoria | null,
    ): ResultadoAtualizarTag => {
      const alvo = estado.tags.find((tag) => tag.id === tagId);
      if (!alvo) {
        return { ok: false, motivo: 'NAO_ENCONTRADA' };
      }

      const validacao = validarNomeTag(nome);
      if (!validacao.ok) {
        return { ok: false, motivo: validacao.motivo };
      }

      const chaveNova = chaveComparacaoTag(validacao.nome);
      const conflito = estado.tags.some(
        (tag) => tag.id !== tagId && chaveComparacaoTag(tag.nome) === chaveNova,
      );
      if (conflito) {
        return { ok: false, motivo: 'DUPLICADA' };
      }

      const atualizada: Tag = {
        id: tagId,
        nome: validacao.nome,
        cor: sanitizarCorCategoria(cor),
      };
      dispatch({
        type: 'ATUALIZAR_TAG',
        payload: {
          tagId,
          nome: atualizada.nome,
          cor: atualizada.cor,
        },
      });
      return { ok: true, tag: atualizada };
    },
    [dispatch, estado.tags],
  );

  const excluirTag = useCallback(
    (tagId: string) => {
      dispatch({
        type: 'EXCLUIR_TAG',
        payload: { tagId },
      });
    },
    [dispatch],
  );

  const definirTagsTarefa = useCallback(
    (tarefaId: string, tagIds: readonly string[]) => {
      dispatch({
        type: 'DEFINIR_TAGS_TAREFA',
        payload: { tarefaId, tagIds },
      });
    },
    [dispatch],
  );

  const mapaAtivoId = mapaAtivo?.id ?? '';
  const posicoesGrafoMapaAtivo = useMemo(
    () => posicoesGrafoPorMapa[mapaAtivoId] ?? {},
    [posicoesGrafoPorMapa, mapaAtivoId],
  );

  const moverNosNoGrafo = useCallback(
    (
      posicoes: Readonly<Record<string, PosicaoMapa>>,
      opcoes?: { readonly registrarNoHistorico?: boolean },
    ) => {
      if (!mapaAtivoId) {
        return;
      }
      dispatchProvider({
        kind: 'MOVER_NOS_GRAFO',
        mapaId: mapaAtivoId,
        posicoes,
        registrarNoHistorico: opcoes?.registrarNoHistorico,
      });
    },
    [mapaAtivoId],
  );

  const reorganizarGrafo = useCallback(() => {
    if (!mapaAtivoId) {
      return;
    }
    dispatchProvider({
      kind: 'REORGANIZAR_GRAFO',
      mapaId: mapaAtivoId,
    });
  }, [mapaAtivoId]);

  const dispensarAvisoTarefa = useCallback(() => {
    dispatchProvider({ kind: 'DISPENSAR_AVISO_TAREFA' });
  }, []);

  const dispensarMarco = useCallback((id?: string) => {
    dispatchProvider({ kind: 'DISPENSAR_MARCO', id });
  }, []);

  const dispensarCelebracao = useCallback((conquistaId?: string) => {
    dispatchProvider({ kind: 'DISPENSAR_CELEBRACAO', conquistaId });
  }, []);

  const podeDesfazer = historicoPassado.length > 0;
  const podeRefazer = historicoFuturo.length > 0;

  const valor = useMemo(
    () => ({
      estado,
      mapaAtivo,
      conteudoMapaAtivo,
      modoExemplo,
      versaoSessao,
      revisaoHistorico,
      feedback,
      podeDesfazer,
      podeRefazer,
      avisoHistorico,
      erroArmazenamento,
      dispensarErroArmazenamento,
      entrarModoExemplo,
      resetarModoExemplo,
      sairModoExemplo,
      desfazer,
      refazer,
      dispensarAvisoHistorico,
      criarMapa,
      atualizarMapa,
      excluirMapa,
      selecionarMapa,
      adicionarLinkMapa,
      criarELinkarMapa,
      atualizarLinkMapa,
      removerLinksMapas,
      criarObjetivo,
      editarObjetivo,
      definirPaiObjetivo,
      pausarObjetivo,
      retomarObjetivo,
      concluirObjetivo,
      excluirObjetivo,
      concluirTarefa,
      concluirTarefas,
      excluirTarefas,
      excluirItensEmLote,
      reabrirTarefa,
      criarTarefaLivre,
      criarTarefaNoObjetivo,
      editarTituloTarefa,
      definirLinkTarefa,
      definirDataPlanejadaTarefa,
      definirIconeTarefa,
      definirPrioridadeTarefa,
      definirPrioridadeTarefas,
      conectarTarefaAoObjetivo,
      conectarTarefasAoObjetivo,
      desconectarTarefaDoObjetivo,
      desconectarTarefasDoObjetivo,
      moverNo,
      moverNos,
      posicoesGrafoMapaAtivo,
      moverNosNoGrafo,
      reorganizarGrafo,
      organizarMapaPorDia,
      organizarObjetivoNoMapa,
      organizarSelecaoNoMapa,
      alternarRecolhimentoObjetivo,
      expandirObjetivosNoMapa,
      distribuirObjetivo,
      replanejarTarefasAtrasadas,
      atualizarLimiteDiarioTarefas,
      atualizarAnimacoes,
      atualizarTema,
      salvarReflexaoConquista,
      definirFocoSemanal,
      limparFocoSemanal,
      adicionarBloqueioTarefa,
      removerBloqueioTarefa,
      adicionarBloqueioObjetivo,
      removerBloqueioObjetivo,
      encadearTarefasDoObjetivo,
      limparEncadeamentoDoObjetivo,
      criarTag,
      atualizarTag,
      excluirTag,
      definirTagsTarefa,
      dispensarAvisoTarefa,
      dispensarMarco,
      dispensarCelebracao,
    }),
    [
      estado,
      mapaAtivo,
      conteudoMapaAtivo,
      modoExemplo,
      versaoSessao,
      revisaoHistorico,
      feedback,
      podeDesfazer,
      podeRefazer,
      avisoHistorico,
      erroArmazenamento,
      dispensarErroArmazenamento,
      entrarModoExemplo,
      resetarModoExemplo,
      sairModoExemplo,
      desfazer,
      refazer,
      dispensarAvisoHistorico,
      criarMapa,
      atualizarMapa,
      excluirMapa,
      selecionarMapa,
      adicionarLinkMapa,
      criarELinkarMapa,
      atualizarLinkMapa,
      removerLinksMapas,
      criarObjetivo,
      editarObjetivo,
      definirPaiObjetivo,
      pausarObjetivo,
      retomarObjetivo,
      concluirObjetivo,
      excluirObjetivo,
      concluirTarefa,
      concluirTarefas,
      excluirTarefas,
      excluirItensEmLote,
      reabrirTarefa,
      criarTarefaLivre,
      criarTarefaNoObjetivo,
      editarTituloTarefa,
      definirLinkTarefa,
      definirDataPlanejadaTarefa,
      definirIconeTarefa,
      definirPrioridadeTarefa,
      definirPrioridadeTarefas,
      conectarTarefaAoObjetivo,
      conectarTarefasAoObjetivo,
      desconectarTarefaDoObjetivo,
      desconectarTarefasDoObjetivo,
      moverNo,
      moverNos,
      posicoesGrafoMapaAtivo,
      moverNosNoGrafo,
      reorganizarGrafo,
      organizarMapaPorDia,
      organizarObjetivoNoMapa,
      organizarSelecaoNoMapa,
      alternarRecolhimentoObjetivo,
      expandirObjetivosNoMapa,
      distribuirObjetivo,
      replanejarTarefasAtrasadas,
      atualizarLimiteDiarioTarefas,
      atualizarAnimacoes,
      atualizarTema,
      salvarReflexaoConquista,
      definirFocoSemanal,
      limparFocoSemanal,
      adicionarBloqueioTarefa,
      removerBloqueioTarefa,
      adicionarBloqueioObjetivo,
      removerBloqueioObjetivo,
      encadearTarefasDoObjetivo,
      limparEncadeamentoDoObjetivo,
      criarTag,
      atualizarTag,
      excluirTag,
      definirTagsTarefa,
      dispensarAvisoTarefa,
      dispensarMarco,
      dispensarCelebracao,
    ],
  );

  return <AppContext.Provider value={valor}>{children}</AppContext.Provider>;
}
