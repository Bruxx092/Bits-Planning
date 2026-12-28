import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, LayoutGrid, Link2, Lock, Trash2, Unlink } from 'lucide-react';
import { tarefaEstaBloqueada } from '../dominio/dependencias';
import {
  calcularImpactoExclusao,
  type ImpactoExclusaoLote,
} from '../dominio/hierarquia';
import { chaveNoLinkMapa } from '../dominio/linksMapas';
import {
  chaveNoObjetivo,
  chaveNoTarefa,
  DIRECAO_LAYOUT_PADRAO,
} from '../dominio/mapa';
import type {
  DirecaoLayoutMapa,
  LinkMapa,
  MapaPlanejamento,
  NivelPrioridade,
  Objetivo,
  Tarefa,
} from '../dominio/tipos';
import type { ResultadoConexaoTarefa } from '../estado/contexto';
import { mensagemFalhaConexaoTarefasLote } from './mensagensConexao';
import { rotuloDirecaoLayout } from './direcoesMapa';
import { PainelLateral } from './PainelLateral';
import { SeletorDirecaoMapa } from './SeletorDirecaoMapa';
import { SeletorPrioridade } from './SeletorPrioridade';

interface PainelSelecaoLoteProps {
  readonly objetivos: readonly Objetivo[];
  readonly tarefas: readonly Tarefa[];
  readonly linksMapas?: readonly LinkMapa[];
  readonly mapas?: readonly MapaPlanejamento[];
  readonly nosSelecionados: ReadonlySet<string>;
  readonly chavesVisiveis?: ReadonlySet<string>;
  readonly focarAoAbrir: boolean;
  readonly revisaoHistorico?: number;
  readonly aoAlternarChave: (chaveNo: string) => void;
  readonly aoLimparSelecao: () => void;
  readonly aoOrganizarSelecao?: (
    chavesSelecionadas: readonly string[],
    direcao: DirecaoLayoutMapa,
  ) => void;
  readonly aoDefinirPrioridadeTarefas?: (
    tarefaIds: readonly string[],
    prioridade: NivelPrioridade,
  ) => void;
  readonly aoConectarTarefas: (
    tarefaIds: readonly string[],
    objetivoId: string,
  ) => ResultadoConexaoTarefa;
  readonly aoDesconectarTarefas: (
    tarefaIds: readonly string[],
  ) => ResultadoConexaoTarefa;
  readonly aoConcluirTarefas: (tarefaIds: readonly string[]) => void;
  readonly aoExcluirItens: (
    objetivoIds: readonly string[],
    tarefaIds: readonly string[],
    linkMapaIds?: readonly string[],
  ) => void;
  readonly aoFechar: () => void;
}

function formatarMensagemConfirmacaoExclusao(
  impacto: ImpactoExclusaoLote,
  qtdLinks = 0,
): string {
  const qtdObj = impacto.objetivoIdsRemovidos.size;
  const qtdVinc = impacto.tarefaIdsVinculadas.size;
  const qtdAdic = impacto.tarefaIdsAdicionais.size;
  const qtdTotalTar = impacto.tarefaIdsRemovidas.size;
  const qtdFilhos = impacto.filhosSoltosIds.size;

  if (qtdObj === 0 && qtdTotalTar === 0 && qtdLinks > 0) {
    return `${qtdLinks === 1 ? 'Remover 1 link de mapa selecionado?' : `Remover ${qtdLinks} links de mapas selecionados?`} Os mapas vinculados não serão excluídos. Você poderá desfazer com Ctrl+Z nesta sessão.`;
  }

  let cabecalho: string;
  if (qtdObj === 0) {
    cabecalho =
      qtdAdic === 1
        ? 'Excluir 1 tarefa selecionada?'
        : `Excluir ${qtdAdic} tarefas selecionadas?`;
  } else if (qtdVinc === 0 && qtdAdic === 0) {
    cabecalho =
      qtdObj === 1
        ? 'Excluir 1 objetivo selecionado?'
        : `Excluir ${qtdObj} objetivos selecionados?`;
  } else if (qtdVinc > 0 && qtdAdic === 0) {
    const objTexto =
      qtdObj === 1
        ? '1 objetivo selecionado'
        : `${qtdObj} objetivos selecionados`;
    const vincTexto =
      qtdVinc === 1 ? '1 tarefa vinculada' : `${qtdVinc} tarefas vinculadas`;
    cabecalho = `Excluir ${objTexto} e ${vincTexto}?`;
  } else if (qtdVinc === 0 && qtdAdic > 0) {
    const objTexto = qtdObj === 1 ? '1 objetivo' : `${qtdObj} objetivos`;
    const adicTexto =
      qtdAdic === 1
        ? '1 tarefa selecionada'
        : `${qtdAdic} tarefas selecionadas`;
    cabecalho = `Excluir ${objTexto} e ${adicTexto}?`;
  } else {
    const objTexto = qtdObj === 1 ? '1 objetivo' : `${qtdObj} objetivos`;
    const vincTexto =
      qtdVinc === 1 ? '1 tarefa vinculada' : `${qtdVinc} tarefas vinculadas`;
    const adicTexto =
      qtdAdic === 1 ? '1 tarefa adicional' : `${qtdAdic} tarefas adicionais`;
    cabecalho = `Excluir ${objTexto}, ${vincTexto} e ${adicTexto} (${qtdTotalTar} tarefas no total)?`;
  }

  const notaFilhos =
    qtdFilhos === 0
      ? ''
      : qtdFilhos === 1
        ? ' 1 objetivo filho ficará sem meta principal.'
        : ` ${qtdFilhos} objetivos filhos ficarão sem meta principal.`;
  const notaLinks =
    qtdLinks === 0
      ? ''
      : qtdLinks === 1
        ? ' Também removerá 1 link de mapa (sem excluir o mapa vinculado).'
        : ` Também removerá ${qtdLinks} links de mapas (sem excluir os mapas vinculados).`;

  return `${cabecalho}${notaFilhos}${notaLinks} Você poderá desfazer com Ctrl+Z nesta sessão.`;
}

function formatarAvisoExclusaoConcluida(
  impacto: ImpactoExclusaoLote,
  qtdLinks = 0,
): string {
  const qtdObj = impacto.objetivoIdsRemovidos.size;
  const qtdTotalTar = impacto.tarefaIdsRemovidas.size;

  if (qtdObj === 0 && qtdTotalTar === 0 && qtdLinks > 0) {
    return qtdLinks === 1
      ? '1 link de mapa removido.'
      : `${qtdLinks} links de mapas removidos.`;
  }
  if (qtdObj === 0 && qtdLinks === 0) {
    return `${qtdTotalTar} ${qtdTotalTar === 1 ? 'tarefa excluída' : 'tarefas excluídas'}.`;
  }
  if (qtdTotalTar === 0 && qtdLinks === 0) {
    return `${qtdObj} ${qtdObj === 1 ? 'objetivo excluído' : 'objetivos excluídos'}.`;
  }

  const partes: string[] = [];
  if (qtdObj > 0) {
    partes.push(qtdObj === 1 ? '1 objetivo' : `${qtdObj} objetivos`);
  }
  if (qtdTotalTar > 0) {
    partes.push(qtdTotalTar === 1 ? '1 tarefa' : `${qtdTotalTar} tarefas`);
  }
  if (qtdLinks > 0) {
    partes.push(qtdLinks === 1 ? '1 link de mapa' : `${qtdLinks} links de mapas`);
  }
  const textoPartes =
    partes.length <= 1
      ? (partes[0] ?? '')
      : `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}`;
  return `${textoPartes} ${qtdObj === 0 && qtdTotalTar === 0 ? 'removidos' : 'excluídos'}.`;
}

function resumirSelecao(
  qtdTarefas: number,
  qtdObjetivos: number,
  qtdLinks = 0,
): string {
  if (qtdTarefas === 0 && qtdObjetivos === 0 && qtdLinks === 0) {
    return 'Nenhum item selecionado';
  }

  const partes: string[] = [];
  if (qtdTarefas > 0) {
    partes.push(
      qtdTarefas === 1
        ? '1 tarefa selecionada'
        : `${qtdTarefas} tarefas selecionadas`,
    );
  }
  if (qtdObjetivos > 0) {
    partes.push(
      qtdObjetivos === 1
        ? '1 objetivo selecionado'
        : `${qtdObjetivos} objetivos selecionados`,
    );
  }
  if (qtdLinks > 0) {
    partes.push(
      qtdLinks === 1
        ? '1 link de mapa selecionado'
        : `${qtdLinks} links de mapas selecionados`,
    );
  }

  return partes.join(' e ');
}

export function PainelSelecaoLote({
  objetivos,
  tarefas,
  linksMapas = [],
  mapas = [],
  nosSelecionados,
  chavesVisiveis,
  focarAoAbrir,
  revisaoHistorico = 0,
  aoAlternarChave,
  aoLimparSelecao,
  aoOrganizarSelecao,
  aoDefinirPrioridadeTarefas,
  aoConectarTarefas,
  aoDesconectarTarefas,
  aoConcluirTarefas,
  aoExcluirItens,
  aoFechar,
}: PainelSelecaoLoteProps) {
  const [objetivoDestinoId, setObjetivoDestinoId] = useState(
    objetivos[0]?.id ?? '',
  );
  const [direcaoSelecionada, setDirecaoSelecionada] =
    useState<DirecaoLayoutMapa>(DIRECAO_LAYOUT_PADRAO);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const [revisaoAnterior, setRevisaoAnterior] = useState(revisaoHistorico);
  const [selecaoAnterior, setSelecaoAnterior] = useState(nosSelecionados);

  if (revisaoHistorico !== revisaoAnterior) {
    setRevisaoAnterior(revisaoHistorico);
    setErro(null);
    setAviso(null);
    setConfirmandoExclusao(false);
  }

  if (nosSelecionados !== selecaoAnterior) {
    setSelecaoAnterior(nosSelecionados);
    if (confirmandoExclusao) {
      setConfirmandoExclusao(false);
    }
  }

  const objetivoDestinoValido = objetivos.some(
    (item) => item.id === objetivoDestinoId,
  )
    ? objetivoDestinoId
    : (objetivos[0]?.id ?? '');

  const refBotaoExcluir = useRef<HTMLButtonElement>(null);
  const refCancelarExclusao = useRef<HTMLButtonElement>(null);
  const refAvisoStatus = useRef<HTMLParagraphElement>(null);
  const refDevolverFocoExcluir = useRef(false);
  const refFocarAvisoExclusao = useRef(false);

  const cancelarConfirmacaoExclusao = useCallback(() => {
    refDevolverFocoExcluir.current = true;
    setConfirmandoExclusao(false);
  }, []);

  useEffect(() => {
    if (confirmandoExclusao) {
      refDevolverFocoExcluir.current = false;
      refCancelarExclusao.current?.focus();
    } else if (refDevolverFocoExcluir.current) {
      refDevolverFocoExcluir.current = false;
      refBotaoExcluir.current?.focus();
    }
  }, [confirmandoExclusao]);

  useEffect(() => {
    if (refFocarAvisoExclusao.current && aviso !== null) {
      refFocarAvisoExclusao.current = false;
      refAvisoStatus.current?.focus();
    }
  }, [aviso]);

  const aoPressionarEscape = useCallback(() => {
    if (confirmandoExclusao) {
      cancelarConfirmacaoExclusao();
      return true;
    }
    return false;
  }, [confirmandoExclusao, cancelarConfirmacaoExclusao]);

  const tarefasSelecionadas = useMemo(
    () =>
      tarefas.filter((tarefa) =>
        nosSelecionados.has(chaveNoTarefa(tarefa.id)),
      ),
    [tarefas, nosSelecionados],
  );

  const objetivosSelecionados = useMemo(
    () =>
      objetivos.filter((objetivo) =>
        nosSelecionados.has(chaveNoObjetivo(objetivo.id)),
      ),
    [objetivos, nosSelecionados],
  );

  const linksSelecionados = useMemo(
    () =>
      linksMapas.filter((link) =>
        nosSelecionados.has(chaveNoLinkMapa(link.id)),
      ),
    [linksMapas, nosSelecionados],
  );

  const impactoExclusao = useMemo(
    () =>
      calcularImpactoExclusao(
        objetivos,
        tarefas,
        objetivosSelecionados.map((objetivo) => objetivo.id),
        tarefasSelecionadas.map((tarefa) => tarefa.id),
      ),
    [objetivos, tarefas, objetivosSelecionados, tarefasSelecionadas],
  );

  const temItensSelecionados =
    impactoExclusao.objetivoIdsRemovidos.size > 0 ||
    impactoExclusao.tarefaIdsRemovidas.size > 0 ||
    linksSelecionados.length > 0;

  const tarefasPendentesSelecionadas = useMemo(
    () => tarefasSelecionadas.filter((tarefa) => tarefa.status === 'pendente'),
    [tarefasSelecionadas],
  );

  const tarefasPendentesLiberadas = useMemo(
    () =>
      tarefasPendentesSelecionadas.filter(
        (tarefa) => !tarefaEstaBloqueada(tarefa.id, objetivos, tarefas),
      ),
    [tarefasPendentesSelecionadas, objetivos, tarefas],
  );

  const quantidadePendentesBloqueadas =
    tarefasPendentesSelecionadas.length - tarefasPendentesLiberadas.length;

  const temTarefasVinculadas = useMemo(
    () => tarefasSelecionadas.some((tarefa) => tarefa.objetivoId !== null),
    [tarefasSelecionadas],
  );

  const objetivosPorId = useMemo(
    () => new Map(objetivos.map((item) => [item.id, item.titulo])),
    [objetivos],
  );

  const prioridadeComumTarefas = useMemo<NivelPrioridade | null>(() => {
    if (tarefasSelecionadas.length === 0) {
      return null;
    }
    const primeira = tarefasSelecionadas[0].prioridade;
    return tarefasSelecionadas.every((tarefa) => tarefa.prioridade === primeira)
      ? primeira
      : null;
  }, [tarefasSelecionadas]);

  function aoAlterarPrioridadeLote(novaPrioridade: NivelPrioridade) {
    setErro(null);
    setConfirmandoExclusao(false);
    if (!aoDefinirPrioridadeTarefas || tarefasSelecionadas.length === 0) {
      return;
    }

    const ids = tarefasSelecionadas.map((tarefa) => tarefa.id);
    aoDefinirPrioridadeTarefas(ids, novaPrioridade);
    const rotulo =
      novaPrioridade === 'alta'
        ? 'alta'
        : novaPrioridade === 'baixa'
          ? 'baixa'
          : 'média';
    setAviso(
      `Prioridade ${rotulo} aplicada a ${ids.length} ${ids.length === 1 ? 'tarefa' : 'tarefas'}.`,
    );
  }

  function aoVincularLote() {
    setErro(null);
    setAviso(null);
    setConfirmandoExclusao(false);
    if (tarefasSelecionadas.length === 0 || objetivoDestinoValido.length === 0) {
      return;
    }

    const ids = tarefasSelecionadas.map((tarefa) => tarefa.id);
    const resultado = aoConectarTarefas(ids, objetivoDestinoValido);
    if (!resultado.ok) {
      setErro(mensagemFalhaConexaoTarefasLote(resultado.motivo));
      return;
    }

    const tituloDestino =
      objetivosPorId.get(objetivoDestinoValido) ?? 'o objetivo';
    setAviso(
      `${ids.length} ${ids.length === 1 ? 'tarefa vinculada' : 'tarefas vinculadas'} a ${tituloDestino}. Use Distribuir no objetivo para agendar as datas.`,
    );
  }

  function aoDesligarLote() {
    setErro(null);
    setAviso(null);
    setConfirmandoExclusao(false);
    if (tarefasSelecionadas.length === 0) {
      return;
    }

    const ids = tarefasSelecionadas.map((tarefa) => tarefa.id);
    const resultado = aoDesconectarTarefas(ids);
    if (!resultado.ok) {
      setErro(mensagemFalhaConexaoTarefasLote(resultado.motivo));
      return;
    }

    setAviso(
      `${ids.length} ${ids.length === 1 ? 'tarefa desligada' : 'tarefas desligadas'} do objetivo.`,
    );
  }

  function aoConcluirLote() {
    setErro(null);
    setAviso(null);
    setConfirmandoExclusao(false);
    if (tarefasPendentesLiberadas.length === 0) {
      return;
    }

    const ids = tarefasPendentesLiberadas.map((tarefa) => tarefa.id);
    aoConcluirTarefas(ids);
    const resumoConcluidas = `${ids.length} ${ids.length === 1 ? 'tarefa concluída' : 'tarefas concluídas'}`;
    if (quantidadePendentesBloqueadas > 0) {
      setAviso(
        `${resumoConcluidas}. ${quantidadePendentesBloqueadas} ${quantidadePendentesBloqueadas === 1 ? 'tarefa bloqueada foi mantida pendente' : 'tarefas bloqueadas foram mantidas pendentes'}.`,
      );
    } else {
      setAviso(`${resumoConcluidas}.`);
    }
  }

  function aoConfirmarExclusaoLote() {
    setErro(null);
    setConfirmandoExclusao(false);
    if (!temItensSelecionados) {
      return;
    }

    const objetivoIds = objetivosSelecionados.map((objetivo) => objetivo.id);
    const tarefaIds = tarefasSelecionadas.map((tarefa) => tarefa.id);
    const linkMapaIds = linksSelecionados.map((link) => link.id);
    const avisoExclusao = formatarAvisoExclusaoConcluida(
      impactoExclusao,
      linkMapaIds.length,
    );
    refFocarAvisoExclusao.current = true;
    aoExcluirItens(objetivoIds, tarefaIds, linkMapaIds);
    setAviso(avisoExclusao);
  }

  function aoOrganizarLote() {
    setErro(null);
    setConfirmandoExclusao(false);
    if (!aoOrganizarSelecao || nosSelecionados.size === 0) {
      return;
    }

    aoOrganizarSelecao([...nosSelecionados], direcaoSelecionada);
    setAviso(
      `Seleção organizada (${rotuloDirecaoLayout(direcaoSelecionada)}).`,
    );
  }

  const tarefasListaVisiveis = useMemo(
    () =>
      chavesVisiveis
        ? tarefas.filter((tarefa) =>
            chavesVisiveis.has(chaveNoTarefa(tarefa.id)),
          )
        : tarefas,
    [tarefas, chavesVisiveis],
  );

  const objetivosListaVisiveis = useMemo(
    () =>
      chavesVisiveis
        ? objetivos.filter((objetivo) =>
            chavesVisiveis.has(chaveNoObjetivo(objetivo.id)),
          )
        : objetivos,
    [objetivos, chavesVisiveis],
  );

  const linksListaVisiveis = useMemo(
    () =>
      chavesVisiveis
        ? linksMapas.filter((link) =>
            chavesVisiveis.has(chaveNoLinkMapa(link.id)),
          )
        : linksMapas,
    [linksMapas, chavesVisiveis],
  );

  const tituloMapaPorId = useMemo(
    () => new Map(mapas.map((mapa) => [mapa.id, mapa.titulo])),
    [mapas],
  );

  const quantidadeOcultosRecolhidos =
    tarefas.length -
    tarefasListaVisiveis.length +
    (objetivos.length - objetivosListaVisiveis.length) +
    (linksMapas.length - linksListaVisiveis.length);

  const resumo = resumirSelecao(
    tarefasSelecionadas.length,
    objetivosSelecionados.length,
    linksSelecionados.length,
  );

  return (
    <PainelLateral
      ariaLabel="Seleção em lote"
      titulo="Seleção em lote"
      rotuloFechar="Fechar seleção em lote"
      focarAoAbrir={focarAoAbrir}
      aoPressionarEscape={aoPressionarEscape}
      aoFechar={aoFechar}
    >
      <div className="flex min-h-full flex-col gap-5 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border-[length:var(--hairline)] border-border bg-canvas px-4 py-3">
          <p className="text-sm font-medium text-text tabular-nums">{resumo}</p>
          {nosSelecionados.size > 0 && (
            <button
              type="button"
              onClick={() => {
                setErro(null);
                setAviso(null);
                setConfirmandoExclusao(false);
                aoLimparSelecao();
              }}
              className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center rounded-pill px-3 text-xs font-medium text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
            >
              Limpar seleção
            </button>
          )}
        </div>

        {erro && (
          <p
            role="alert"
            className="rounded-row border border-late-border bg-late-bg px-3.5 py-2.5 text-sm font-medium text-late-text"
          >
            {erro}
          </p>
        )}

        {aviso && (
          <p
            ref={refAvisoStatus}
            role="status"
            tabIndex={-1}
            className="rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 py-2.5 text-sm text-text-2 focus:outline-none"
          >
            {aviso}
          </p>
        )}

        {aoOrganizarSelecao && nosSelecionados.size > 0 && (
          <section
            aria-label="Organizar seleção no Mapa"
            className="flex flex-col gap-3 rounded-card border-[length:var(--hairline)] border-border bg-canvas p-4"
          >
            <SeletorDirecaoMapa
              nomeGrupo="painel-lote-direcao-layout"
              legenda="Organizar seleção no Mapa"
              valor={direcaoSelecionada}
              aoAlterar={(direcao) => {
                setDirecaoSelecionada(direcao);
                setAviso(null);
              }}
            />

            <button
              type="button"
              onClick={aoOrganizarLote}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
            >
              <LayoutGrid size={15} strokeWidth={1.5} aria-hidden="true" />
              Organizar selecionados
            </button>
          </section>
        )}

        {tarefasSelecionadas.length > 0 && (
          <section
            aria-label="Ações em lote nas tarefas"
            className="flex flex-col gap-3 rounded-card border-[length:var(--hairline)] border-border bg-canvas p-4"
          >
            {aoDefinirPrioridadeTarefas && (
              <SeletorPrioridade
                nomeGrupo="painel-lote-prioridade-tarefas"
                legenda="Prioridade das tarefas"
                valor={prioridadeComumTarefas}
                aoAlterar={aoAlterarPrioridadeLote}
              />
            )}

            {objetivos.length > 0 && (
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="lote-objetivo-destino"
                  className="text-xs font-medium text-text-2"
                >
                  Vincular ao objetivo
                </label>
                <select
                  id="lote-objetivo-destino"
                  value={objetivoDestinoValido}
                  onChange={(evento) => {
                    setObjetivoDestinoId(evento.target.value);
                    setErro(null);
                    setAviso(null);
                  }}
                  className="min-h-[44px] w-full rounded-row border-[length:var(--hairline)] border-border bg-surface px-3.5 text-sm text-text transition-shadow focus:border-focus focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none"
                >
                  {objetivos.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.titulo}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={aoVincularLote}
                  className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
                >
                  <Link2 size={15} strokeWidth={1.5} aria-hidden="true" />
                  Vincular selecionadas
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={!temTarefasVinculadas}
              onClick={aoDesligarLote}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text-2 transition-colors hover:bg-fill-subtle hover:text-text disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Unlink size={15} strokeWidth={1.5} aria-hidden="true" />
              Desligar selecionadas
            </button>

            {quantidadePendentesBloqueadas > 0 && (
              <p className="flex items-start gap-2 rounded-row border-[length:var(--hairline)] border-border bg-fill-subtle px-3 py-2 text-xs text-text-2">
                <Lock
                  size={13}
                  strokeWidth={1.5}
                  className="mt-0.5 shrink-0 text-text-2"
                  aria-hidden="true"
                />
                <span>
                  {quantidadePendentesBloqueadas}{' '}
                  {quantidadePendentesBloqueadas === 1
                    ? 'tarefa bloqueada não pode ser concluída ainda.'
                    : 'tarefas bloqueadas não podem ser concluídas ainda.'}
                </span>
              </p>
            )}

            <button
              type="button"
              disabled={tarefasPendentesLiberadas.length === 0}
              onClick={aoConcluirLote}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill bg-btn-primary-bg px-4 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Check size={16} strokeWidth={1.5} aria-hidden="true" />
              Concluir selecionadas
            </button>
          </section>
        )}

        {tarefasSelecionadas.length === 0 && objetivosSelecionados.length > 0 && (
          <p className="rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 py-2.5 text-sm text-text-2">
            {aoOrganizarSelecao
              ? 'Use Organizar seleção no Mapa acima ou arraste o grupo para reposicionar os objetivos juntos.'
              : 'Arraste o grupo no canvas para reposicionar os objetivos juntos.'}{' '}
            Prioridade, vínculo e conclusão em lote se aplicam às tarefas
            selecionadas.
          </p>
        )}

        {temItensSelecionados && (
          <section
            aria-label="Excluir seleção em lote"
            className="border-t-[length:var(--hairline)] border-border pt-4"
          >
            {confirmandoExclusao ? (
              <div className="flex flex-col gap-3 rounded-card border border-late-border bg-late-bg p-3.5">
                <p className="text-xs font-medium text-late-text">
                  {formatarMensagemConfirmacaoExclusao(
                    impactoExclusao,
                    linksSelecionados.length,
                  )}
                </p>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    ref={refCancelarExclusao}
                    type="button"
                    onClick={cancelarConfirmacaoExclusao}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
                  >
                    Cancelar exclusão
                  </button>
                  <button
                    type="button"
                    onClick={aoConfirmarExclusaoLote}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill border border-late-border bg-surface px-4 text-sm font-medium text-late-text transition-colors hover:bg-late-bg"
                  >
                    <Trash2 size={15} strokeWidth={1.5} aria-hidden="true" />
                    Confirmar exclusão
                  </button>
                </div>
              </div>
            ) : (
              <button
                ref={refBotaoExcluir}
                type="button"
                onClick={() => {
                  setErro(null);
                  setAviso(null);
                  setConfirmandoExclusao(true);
                }}
                className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill border border-late-border bg-surface px-4 text-sm font-medium text-late-text transition-colors hover:bg-late-bg"
              >
                <Trash2 size={15} strokeWidth={1.5} aria-hidden="true" />
                Excluir selecionados
              </button>
            )}
          </section>
        )}

        <section aria-label="Itens do Mapa" className="flex flex-col gap-3">
          <h3 className="text-xs font-medium text-text-2">
            Marcar itens pelo teclado ou lista
          </h3>

          {quantidadeOcultosRecolhidos > 0 && (
            <p className="text-xs text-text-2">
              {quantidadeOcultosRecolhidos === 1
                ? '1 item em ramo recolhido fica oculto até expandir no Mapa.'
                : `${quantidadeOcultosRecolhidos} itens em ramos recolhidos ficam ocultos até expandir no Mapa.`}
            </p>
          )}

          {tarefasListaVisiveis.length > 0 && (
            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1 text-xs font-medium text-text-2">
                Tarefas
              </legend>
              {tarefasListaVisiveis.map((tarefa) => {
                const chave = chaveNoTarefa(tarefa.id);
                const marcada = nosSelecionados.has(chave);
                const tituloObjetivo = tarefa.objetivoId
                  ? objetivosPorId.get(tarefa.objetivoId)
                  : null;
                return (
                  <label
                    key={tarefa.id}
                    className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-row border px-3 py-2 text-sm transition-colors has-[:focus-visible]:border-focus has-[:focus-visible]:shadow-[0_0_0_3px_var(--focus-halo)] ${
                      marcada
                        ? 'border-focus bg-surface text-text'
                        : 'border-border bg-canvas text-text hover:bg-fill-subtle'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={marcada}
                      onChange={() => {
                        setErro(null);
                        setAviso(null);
                        setConfirmandoExclusao(false);
                        aoAlternarChave(chave);
                      }}
                      className="h-4 w-4 shrink-0 accent-focus"
                    />
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {tarefa.titulo}
                    </span>
                    <span className="shrink-0 text-xs text-text-2">
                      {tarefa.status === 'feita'
                        ? 'Concluída'
                        : tarefaEstaBloqueada(tarefa.id, objetivos, tarefas)
                          ? 'Bloqueada'
                          : (tituloObjetivo ?? 'Solta')}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          )}

          {objetivosListaVisiveis.length > 0 && (
            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1 text-xs font-medium text-text-2">
                Objetivos
              </legend>
              {objetivosListaVisiveis.map((objetivo) => {
                const chave = chaveNoObjetivo(objetivo.id);
                const marcada = nosSelecionados.has(chave);
                return (
                  <label
                    key={objetivo.id}
                    className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-row border px-3 py-2 text-sm transition-colors has-[:focus-visible]:border-focus has-[:focus-visible]:shadow-[0_0_0_3px_var(--focus-halo)] ${
                      marcada
                        ? 'border-focus bg-surface text-text'
                        : 'border-border bg-canvas text-text hover:bg-fill-subtle'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={marcada}
                      onChange={() => {
                        setErro(null);
                        setAviso(null);
                        setConfirmandoExclusao(false);
                        aoAlternarChave(chave);
                      }}
                      className="h-4 w-4 shrink-0 accent-focus"
                    />
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {objetivo.titulo}
                    </span>
                    <span className="shrink-0 text-xs text-text-2">
                      Objetivo
                    </span>
                  </label>
                );
              })}
            </fieldset>
          )}

          {linksListaVisiveis.length > 0 && (
            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1 text-xs font-medium text-text-2">
                Links de mapas
              </legend>
              {linksListaVisiveis.map((link) => {
                const chave = chaveNoLinkMapa(link.id);
                const marcada = nosSelecionados.has(chave);
                const titulo =
                  link.rotulo ??
                  tituloMapaPorId.get(link.mapaDestinoId) ??
                  'Mapa vinculado';
                return (
                  <label
                    key={link.id}
                    className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-row border px-3 py-2 text-sm transition-colors has-[:focus-visible]:border-focus has-[:focus-visible]:shadow-[0_0_0_3px_var(--focus-halo)] ${
                      marcada
                        ? 'border-focus bg-surface text-text'
                        : 'border-border bg-canvas text-text hover:bg-fill-subtle'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={marcada}
                      onChange={() => {
                        setErro(null);
                        setAviso(null);
                        setConfirmandoExclusao(false);
                        aoAlternarChave(chave);
                      }}
                      className="h-4 w-4 shrink-0 accent-focus"
                    />
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {titulo}
                    </span>
                    <span className="shrink-0 text-xs text-text-2">
                      Link de mapa
                    </span>
                  </label>
                );
              })}
            </fieldset>
          )}
        </section>
      </div>
    </PainelLateral>
  );
}
