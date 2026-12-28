import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  ExternalLink,
  Lock,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  TrendingUp,
  Unlink,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { corEfetivaDoObjetivo } from '../dominio/cores';
import { ehDataLocalValida, formatarDataExibicao } from '../dominio/datas';
import {
  obterBloqueadoresTarefa,
  podeBloquearTarefa,
} from '../dominio/dependencias';
import type { ContribuicaoAncestral } from '../dominio/hierarquia';
import { verificarLimiteAoAgendarTarefa } from '../dominio/limiteDiario';
import {
  mensagemErroLink,
  rotuloCurtoDoLink,
  validarLink,
} from '../dominio/links';
import { resolverTagsEfetivasObjetivo } from '../dominio/tags';
import type {
  CorCategoria,
  DataLocal,
  NivelPrioridade,
  Objetivo,
  Tag,
  Tarefa,
} from '../dominio/tipos';
import type {
  ResultadoAgendamentoTarefa,
  ResultadoAtualizarTag,
  ResultadoBloqueio,
  ResultadoConexaoTarefa,
  ResultadoCriarTag,
} from '../estado/contexto';
import { AvatarObjetivo } from './AvatarObjetivo';
import { obterEstiloCorCategoria } from './estiloCorCategoria';
import { formatarFraseContribuicao } from './formatadoresHierarquia';
import type { ResultadoProcessamentoIcone } from './imagemIcone';
import { mensagemFalhaConexaoTarefa } from './mensagensConexao';
import { mensagemLimiteAoAgendarTarefa } from './mensagensLimiteDiario';
import { PainelLateral } from './PainelLateral';
import { rotaMapaOuInicio } from './rotasMapa';
import { SeletorIconeObjetivo } from './SeletorIconeObjetivo';
import { SeletorPrioridade } from './SeletorPrioridade';
import { SeletorTags } from './SeletorTags';
import { formatarTextoBloqueadores } from './formatadoresDependencias';
import { SeloBloqueio } from './SeloBloqueio';
import { SeloMapa, type ResumoMapaOrigem } from './SeloMapa';
import { SeloPrioridade } from './SeloPrioridade';

interface PainelTarefaProps {
  readonly tarefa: Tarefa;
  readonly objetivo: Objetivo | null;
  readonly objetivos?: readonly Objetivo[];
  readonly tarefas?: readonly Tarefa[];
  readonly tags?: readonly Tag[];
  readonly limiteDiario?: number;
  readonly existentesExternosPorDia?: ReadonlyMap<DataLocal, number>;
  readonly mapaOrigem?: ResumoMapaOrigem | null;
  readonly contribuicoes?: readonly ContribuicaoAncestral[];
  readonly revisaoHistorico?: number;
  readonly aoEditarTitulo?: (tarefaId: string, titulo: string) => void;
  readonly aoEditarDataPlanejada?: (
    tarefaId: string,
    dataPlanejada: DataLocal | null,
  ) => ResultadoAgendamentoTarefa | void;
  readonly aoEditarLink?: (tarefaId: string, link: string | null) => void;
  readonly aoEditarIcone?: (
    tarefaId: string,
    iconeDataUrl: string | null,
  ) => void;
  readonly processarIcone?: (
    arquivo: File,
  ) => Promise<ResultadoProcessamentoIcone>;
  readonly aoAlterarPrioridade?: (
    tarefaId: string,
    prioridade: NivelPrioridade,
  ) => void;
  readonly aoAlterarTags?: (
    tarefaId: string,
    tagIds: readonly string[],
  ) => void;
  readonly aoCriarTag?: (
    nome: string,
    cor: CorCategoria | null,
  ) => ResultadoCriarTag;
  readonly aoAtualizarTag?: (
    tagId: string,
    nome: string,
    cor: CorCategoria | null,
  ) => ResultadoAtualizarTag;
  readonly aoExcluirTag?: (tagId: string) => void;
  readonly aoConectar?: (
    tarefaId: string,
    objetivoId: string,
  ) => ResultadoConexaoTarefa;
  readonly aoDesconectar?: (tarefaId: string) => ResultadoConexaoTarefa;
  readonly aoAdicionarBloqueio?: (
    tarefaId: string,
    preRequisitoId: string,
  ) => ResultadoBloqueio;
  readonly aoRemoverBloqueio?: (
    tarefaId: string,
    preRequisitoId: string,
  ) => void;
  readonly aoFocarTarefa?: (tarefaId: string) => void;
  readonly aoConcluir: (tarefaId: string) => void;
  readonly aoReabrir?: (tarefaId: string) => void;
  readonly aoExcluir?: (tarefaId: string) => void;
  readonly aoFechar: () => void;
}

export function PainelTarefa({
  tarefa,
  objetivo,
  objetivos,
  tarefas,
  tags = [],
  limiteDiario,
  existentesExternosPorDia,
  mapaOrigem = null,
  contribuicoes = [],
  revisaoHistorico = 0,
  aoEditarTitulo,
  aoEditarDataPlanejada,
  aoEditarLink,
  aoEditarIcone,
  processarIcone,
  aoAlterarPrioridade,
  aoAlterarTags,
  aoCriarTag,
  aoAtualizarTag,
  aoExcluirTag,
  aoConectar,
  aoDesconectar,
  aoAdicionarBloqueio,
  aoRemoverBloqueio,
  aoFocarTarefa,
  aoConcluir,
  aoReabrir,
  aoExcluir,
  aoFechar,
}: PainelTarefaProps) {
  const feita = tarefa.status === 'feita';
  const fraseContribuicao = formatarFraseContribuicao(contribuicoes);
  const podeEditarVinculo = Boolean(objetivos && (aoConectar || aoDesconectar));
  const podeEditar = Boolean(
    aoEditarTitulo ||
      aoEditarDataPlanejada ||
      aoEditarLink ||
      aoEditarIcone ||
      podeEditarVinculo,
  );

  const [titulo, setTitulo] = useState(tarefa.titulo);
  const [tituloAnterior, setTituloAnterior] = useState(tarefa.titulo);
  const [dataPlanejada, setDataPlanejada] = useState(
    tarefa.dataPlanejada ?? '',
  );
  const [dataAnterior, setDataAnterior] = useState(tarefa.dataPlanejada);
  const [link, setLink] = useState(tarefa.link ?? '');
  const [linkAnterior, setLinkAnterior] = useState(tarefa.link);
  const [iconeDataUrl, setIconeDataUrl] = useState<string | null>(
    tarefa.iconeDataUrl,
  );
  const [iconeAnterior, setIconeAnterior] = useState<string | null>(
    tarefa.iconeDataUrl,
  );
  const [objetivoSelecionadoId, setObjetivoSelecionadoId] = useState(
    tarefa.objetivoId ?? '',
  );
  const [objetivoAnteriorId, setObjetivoAnteriorId] = useState(
    tarefa.objetivoId,
  );
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [preRequisitoSelecionadoId, setPreRequisitoSelecionadoId] =
    useState('');
  const [erroBloqueio, setErroBloqueio] = useState<string | null>(null);
  const [avisoBloqueio, setAvisoBloqueio] = useState<string | null>(null);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const [revisaoAnterior, setRevisaoAnterior] = useState(revisaoHistorico);

  if (revisaoHistorico !== revisaoAnterior) {
    setRevisaoAnterior(revisaoHistorico);
    setTitulo(tarefa.titulo);
    setTituloAnterior(tarefa.titulo);
    setDataPlanejada(tarefa.dataPlanejada ?? '');
    setDataAnterior(tarefa.dataPlanejada);
    setLink(tarefa.link ?? '');
    setLinkAnterior(tarefa.link);
    setIconeDataUrl(tarefa.iconeDataUrl);
    setIconeAnterior(tarefa.iconeDataUrl);
    setObjetivoSelecionadoId(tarefa.objetivoId ?? '');
    setObjetivoAnteriorId(tarefa.objetivoId);
    setErro(null);
    setAviso(null);
    setErroBloqueio(null);
    setAvisoBloqueio(null);
    setConfirmandoExclusao(false);
  }

  const bloqueadoresAtivos =
    !feita && tarefas
      ? obterBloqueadoresTarefa(tarefa.id, objetivos ?? [], tarefas)
      : [];
  const estaBloqueada = bloqueadoresAtivos.length > 0;
  const textoBloqueio = estaBloqueada
    ? formatarTextoBloqueadores(bloqueadoresAtivos, 'f', 4)
    : '';
  const tarefasPorId = new Map((tarefas ?? []).map((item) => [item.id, item]));
  const objetivosPorId = new Map(
    (objetivos ?? []).map((item) => [item.id, item]),
  );
  const objetivoEfetivoId = podeEditarVinculo
    ? objetivoSelecionadoId.length > 0
      ? objetivoSelecionadoId
      : null
    : (objetivo?.id ?? null);
  const corEfetivaTarefa =
    objetivoEfetivoId !== null
      ? objetivos && objetivos.length > 0
        ? corEfetivaDoObjetivo(objetivoEfetivoId, objetivos)
        : (objetivo?.cor ?? null)
      : null;
  const estiloCorObjetivo = obterEstiloCorCategoria(corEfetivaTarefa);
  const tagsPorId = new Map(tags.map((tag) => [tag.id, tag]));
  const tagsHerdadasObjetivo =
    objetivoEfetivoId !== null
      ? (objetivos && objetivos.length > 0
          ? resolverTagsEfetivasObjetivo(objetivoEfetivoId, objetivos)
          : (objetivo?.tagIds ?? [])
        )
          .map((id) => tagsPorId.get(id))
          .filter((tag): tag is Tag => tag !== undefined)
      : [];
  const podeGerenciarBloqueios = Boolean(
    tarefas && (aoAdicionarBloqueio || aoRemoverBloqueio),
  );
  const preRequisitosDiretos = tarefa.bloqueadaPorIds
    .map((id) => tarefasPorId.get(id))
    .filter((item): item is Tarefa => item !== undefined);
  const bloqueadoresHerdados = bloqueadoresAtivos.filter(
    (item) => item.origem !== 'direto',
  );
  const opcoesPreRequisito = tarefas
    ? tarefas.filter(
        (candidata) =>
          !tarefa.bloqueadaPorIds.includes(candidata.id) &&
          podeBloquearTarefa(tarefas, tarefa.id, candidata.id),
      )
    : [];
  const preRequisitoValido = opcoesPreRequisito.some(
    (item) => item.id === preRequisitoSelecionadoId,
  )
    ? preRequisitoSelecionadoId
    : '';
  const gruposPreRequisito = (() => {
    const grupos: Array<{
      readonly chave: string;
      readonly rotulo: string;
      readonly itens: Tarefa[];
    }> = [];
    const porObjetivo = new Map<string, Tarefa[]>();
    const soltas: Tarefa[] = [];

    for (const candidata of opcoesPreRequisito) {
      if (candidata.objetivoId !== null && objetivosPorId.has(candidata.objetivoId)) {
        const lista = porObjetivo.get(candidata.objetivoId) ?? [];
        lista.push(candidata);
        porObjetivo.set(candidata.objetivoId, lista);
      } else {
        soltas.push(candidata);
      }
    }

    if (tarefa.objetivoId !== null) {
      const mesmoObj = porObjetivo.get(tarefa.objetivoId);
      if (mesmoObj && mesmoObj.length > 0) {
        const tituloObj = objetivosPorId.get(tarefa.objetivoId)?.titulo ?? 'Objetivo atual';
        grupos.push({
          chave: `obj:${tarefa.objetivoId}`,
          rotulo: `${tituloObj} (este objetivo)`,
          itens: mesmoObj,
        });
        porObjetivo.delete(tarefa.objetivoId);
      }
    }

    for (const objItem of objetivos ?? []) {
      const lista = porObjetivo.get(objItem.id);
      if (lista && lista.length > 0) {
        grupos.push({
          chave: `obj:${objItem.id}`,
          rotulo: objItem.titulo,
          itens: lista,
        });
      }
    }

    if (soltas.length > 0) {
      grupos.push({
        chave: 'soltas',
        rotulo: 'Tarefas soltas',
        itens: soltas,
      });
    }

    return grupos;
  })();

  if (tarefa.titulo !== tituloAnterior) {
    setTituloAnterior(tarefa.titulo);
    setTitulo(tarefa.titulo);
  }
  if (tarefa.dataPlanejada !== dataAnterior) {
    setDataAnterior(tarefa.dataPlanejada);
    setDataPlanejada(tarefa.dataPlanejada ?? '');
  }
  if (tarefa.link !== linkAnterior) {
    setLinkAnterior(tarefa.link);
    setLink(tarefa.link ?? '');
  }
  if (tarefa.iconeDataUrl !== iconeAnterior) {
    setIconeAnterior(tarefa.iconeDataUrl);
    setIconeDataUrl(tarefa.iconeDataUrl);
  }
  if (tarefa.objetivoId !== objetivoAnteriorId) {
    setObjetivoAnteriorId(tarefa.objetivoId);
    setObjetivoSelecionadoId(tarefa.objetivoId ?? '');
  }

  const refTitulo = useRef<HTMLInputElement>(null);
  const refBotaoAcao = useRef<HTMLButtonElement>(null);
  const refBotaoExcluir = useRef<HTMLButtonElement>(null);
  const refCancelarExclusao = useRef<HTMLButtonElement>(null);
  const refEstavaConfirmando = useRef(false);

  useEffect(() => {
    if (confirmandoExclusao) {
      refEstavaConfirmando.current = true;
      refCancelarExclusao.current?.focus();
    } else if (refEstavaConfirmando.current) {
      refEstavaConfirmando.current = false;
      refBotaoExcluir.current?.focus();
    }
  }, [confirmandoExclusao]);

  const aoPressionarEscape = useCallback(() => {
    if (confirmandoExclusao) {
      setConfirmandoExclusao(false);
      return true;
    }
    return false;
  }, [confirmandoExclusao]);

  const dataLimpaAtual = dataPlanejada.trim();
  const violacaoLimiteData =
    aoEditarDataPlanejada &&
    tarefas !== undefined &&
    limiteDiario !== undefined &&
    dataLimpaAtual.length > 0 &&
    ehDataLocalValida(dataLimpaAtual)
      ? (() => {
          const verificacao = verificarLimiteAoAgendarTarefa({
            objetivos: objetivos ?? [],
            tarefas,
            tarefaId: tarefa.id,
            novaData: dataLimpaAtual,
            limiteDiario,
            existentesExternosPorDia,
          });
          return verificacao.ok ? null : (verificacao.violacoes[0] ?? null);
        })()
      : null;

  function aoSubmeter(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro(null);
    setAviso(null);

    const tituloLimpo = titulo.trim();
    if (tituloLimpo.length === 0) {
      setErro('Informe um título para a tarefa.');
      return;
    }

    const dataLimpa = dataPlanejada.trim();
    const proximaData: DataLocal | null =
      dataLimpa.length > 0 ? dataLimpa : null;
    if (
      aoEditarDataPlanejada &&
      proximaData !== null &&
      !ehDataLocalValida(proximaData)
    ) {
      setErro('Informe uma data planejada válida.');
      return;
    }

    if (violacaoLimiteData !== null) {
      return;
    }

    const resultadoLink = aoEditarLink ? validarLink(link) : null;
    if (resultadoLink && !resultadoLink.ok) {
      setErro(mensagemErroLink(resultadoLink.motivo));
      return;
    }

    const proximoObjetivoId =
      objetivoSelecionadoId.length > 0 ? objetivoSelecionadoId : null;
    const mudouVinculo = proximoObjetivoId !== tarefa.objetivoId;

    if (mudouVinculo) {
      const resultado =
        proximoObjetivoId === null
          ? aoDesconectar?.(tarefa.id)
          : aoConectar?.(tarefa.id, proximoObjetivoId);

      if (resultado && !resultado.ok) {
        setErro(mensagemFalhaConexaoTarefa(resultado.motivo));
        setObjetivoSelecionadoId(tarefa.objetivoId ?? '');
        return;
      }
    }

    const mudouData =
      aoEditarDataPlanejada !== undefined &&
      proximaData !== tarefa.dataPlanejada;
    if (mudouData) {
      const resultadoData = aoEditarDataPlanejada(tarefa.id, proximaData);
      if (resultadoData && !resultadoData.ok) {
        if (resultadoData.motivo === 'LIMITE_DIARIO_EXCEDIDO') {
          const violacao = resultadoData.violacoesLimite[0];
          setErro(
            violacao
              ? mensagemLimiteAoAgendarTarefa(violacao)
              : 'Limite diário de tarefas atingido para esta data.',
          );
        } else {
          setErro('Informe uma data planejada válida.');
        }
        return;
      }
    }

    if (tituloLimpo !== tarefa.titulo) {
      aoEditarTitulo?.(tarefa.id, tituloLimpo);
    }

    if (
      aoEditarLink &&
      resultadoLink &&
      resultadoLink.ok &&
      resultadoLink.link !== tarefa.link
    ) {
      aoEditarLink(tarefa.id, resultadoLink.link);
    }

    if (aoEditarIcone && iconeDataUrl !== tarefa.iconeDataUrl) {
      aoEditarIcone(tarefa.id, iconeDataUrl);
    }

    if (mudouVinculo && proximoObjetivoId !== null && !mudouData) {
      setAviso(
        'Tarefa vinculada ao objetivo. Use Distribuir no objetivo para agendar a data.',
      );
    } else if (mudouVinculo && proximoObjetivoId === null) {
      setAviso('Tarefa desligada do objetivo.');
    } else {
      setAviso('Alterações salvas.');
    }
  }

  function aoClicarDesligar() {
    if (!aoDesconectar) {
      return;
    }

    setErro(null);
    setAviso(null);
    const resultado = aoDesconectar(tarefa.id);
    if (!resultado.ok) {
      setErro(mensagemFalhaConexaoTarefa(resultado.motivo));
      return;
    }

    setObjetivoSelecionadoId('');
    setDataPlanejada('');
    setAviso('Tarefa desligada do objetivo.');
  }

  function aoClicarAdicionarBloqueio() {
    if (!aoAdicionarBloqueio || preRequisitoValido.length === 0) {
      return;
    }

    setErroBloqueio(null);
    setAvisoBloqueio(null);
    const resultado = aoAdicionarBloqueio(tarefa.id, preRequisitoValido);
    if (!resultado.ok) {
      setErroBloqueio(
        resultado.motivo === 'CICLO_DEPENDENCIA'
          ? 'Não é possível adicionar este pré-requisito porque criaria um ciclo.'
          : 'Pré-requisito não encontrado.',
      );
      return;
    }

    setPreRequisitoSelecionadoId('');
    setAvisoBloqueio('Pré-requisito adicionado.');
  }

  function aoClicarRemoverBloqueio(preRequisitoId: string) {
    if (!aoRemoverBloqueio) {
      return;
    }

    setErroBloqueio(null);
    aoRemoverBloqueio(tarefa.id, preRequisitoId);
    setAvisoBloqueio('Pré-requisito removido.');
  }

  return (
    <PainelLateral
      ariaLabel="Detalhes da tarefa"
      titulo="Detalhes da tarefa"
      rotuloFechar="Fechar painel da tarefa"
      refFocoInicial={podeEditar ? refTitulo : refBotaoAcao}
      aoPressionarEscape={aoPressionarEscape}
      aoFechar={aoFechar}
    >
      <div className="flex min-h-full flex-col gap-5 p-4 pb-6 sm:p-5">
        <div>
          <div className="flex items-center gap-3">
            <AvatarObjetivo
              iconeDataUrl={tarefa.iconeDataUrl}
              corCategoria={corEfetivaTarefa}
              variantePadrao="tarefa"
              tamanho="sm"
            />
            <h3 className="min-w-0 flex-1 break-words text-base font-semibold tracking-[-0.015em] text-text">
              {tarefa.titulo}
            </h3>
          </div>

          {mapaOrigem && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <SeloMapa mapa={mapaOrigem} />
              <Link
                to={rotaMapaOuInicio(mapaOrigem.id, tarefa.objetivoId)}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-3 text-xs font-medium text-text transition-colors hover:bg-fill-subtle"
              >
                <span>Abrir no Mapa</span>
                <ArrowUpRight size={13} strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {feita ? (
              <span className="inline-flex items-center gap-[5px] rounded-pill border border-done-border bg-done-bg px-[10px] py-[3px] text-xs font-medium text-done-text">
                <CheckCircle2
                  size={14}
                  strokeWidth={1.5}
                  className="shrink-0 text-done-icon"
                  aria-hidden="true"
                />
                Concluída
              </span>
            ) : (
              <span className="inline-flex items-center gap-[5px] rounded-pill bg-fill-subtle px-[10px] py-[3px] text-xs font-medium text-text">
                <Circle
                  size={14}
                  strokeWidth={1.5}
                  className="shrink-0 text-text-2"
                  aria-hidden="true"
                />
                Pendente
              </span>
            )}
            {estaBloqueada && (
              <SeloBloqueio genero="f" bloqueadores={bloqueadoresAtivos} />
            )}
            {tarefa.prioridade !== 'media' && (
              <SeloPrioridade prioridade={tarefa.prioridade} />
            )}
          </div>
        </div>

        <dl className="flex flex-col gap-3 rounded-card border-[length:var(--hairline)] border-border bg-canvas p-4 text-sm">
          {!podeEditarVinculo && (
            <div className="flex items-center gap-2.5">
              <Target
                size={15}
                strokeWidth={1.5}
                className={`shrink-0 ${estiloCorObjetivo ? estiloCorObjetivo.classeIcon : 'text-text-2'}`}
                aria-hidden="true"
              />
              <dt className="sr-only">Objetivo atual</dt>
              <dd className="truncate text-text">
                {objetivo ? objetivo.titulo : 'Solta (sem objetivo)'}
              </dd>
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <Calendar
              size={15}
              strokeWidth={1.5}
              className="shrink-0 text-text-2"
              aria-hidden="true"
            />
            <dt className="sr-only">Data planejada</dt>
            <dd className="text-text-2 tabular-nums">
              {tarefa.dataPlanejada
                ? `Planejada para ${formatarDataExibicao(tarefa.dataPlanejada)}`
                : 'Sem data planejada'}
            </dd>
          </div>

          {fraseContribuicao && (
            <div className="flex items-start gap-2.5">
              <TrendingUp
                size={15}
                strokeWidth={1.5}
                className="mt-0.5 shrink-0 text-text-2"
                aria-hidden="true"
              />
              <dt className="sr-only">Contribuição da tarefa</dt>
              <dd className="text-xs leading-relaxed text-text-2 tabular-nums">
                {fraseContribuicao}
              </dd>
            </div>
          )}

          {tarefa.link && (
            <div className="flex items-center gap-2.5">
              <ExternalLink
                size={15}
                strokeWidth={1.5}
                className="shrink-0 text-text-2"
                aria-hidden="true"
              />
              <dt className="sr-only">Link da tarefa</dt>
              <dd className="min-w-0 flex-1">
                <a
                  href={tarefa.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Abrir link de ${tarefa.titulo} em nova aba`}
                  title={tarefa.link}
                  className="inline-flex min-h-[44px] max-w-full items-center text-xs font-medium text-text underline-offset-2 hover:underline"
                >
                  <span className="truncate">
                    {rotuloCurtoDoLink(tarefa.link)}
                  </span>
                </a>
              </dd>
            </div>
          )}
        </dl>

        {aoAlterarPrioridade && (
          <>
            <SeletorPrioridade
            nomeGrupo="painel-tarefa-prioridade"
            valor={tarefa.prioridade}
            descricao="Salva imediatamente e influencia a ordem das tarefas em Hoje."
            aoAlterar={(novaPrioridade) => {
              setErro(null);
              aoAlterarPrioridade(tarefa.id, novaPrioridade);
              const texto =
                novaPrioridade === 'alta'
                  ? 'alta'
                  : novaPrioridade === 'baixa'
                    ? 'baixa'
                    : 'média';
              setAviso(`Prioridade atualizada para ${texto}.`);
            }}
          />
          {!podeEditar && aviso && (
            <p
              role="status"
              className="rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 py-2.5 text-sm text-text-2"
            >
              {aviso}
            </p>
          )}
        </>
        )}

        {aoAlterarTags && aoCriarTag && (
          <SeletorTags
            idCampo="painel-tarefa-tags"
            catalogoTags={tags}
            tagIdsSelecionadas={tarefa.tagIds}
            tagsHerdadas={tagsHerdadasObjetivo}
            descricao="Salvas imediatamente. Ao filtrar, esta tarefa também herda as tags do objetivo."
            aoAlterarTagIds={(proximas) => {
              setErro(null);
              aoAlterarTags(tarefa.id, proximas);
              setAviso('Tags da tarefa atualizadas.');
            }}
            aoCriarTag={aoCriarTag}
            aoAtualizarTag={aoAtualizarTag}
            aoExcluirTag={aoExcluirTag}
          />
        )}

        {podeEditar && (
          <form onSubmit={aoSubmeter} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="painel-tarefa-titulo"
                className="text-xs font-medium text-text-2"
              >
                Título da tarefa
              </label>
              <input
                ref={refTitulo}
                id="painel-tarefa-titulo"
                type="text"
                value={titulo}
                onChange={(evento) => {
                  setTitulo(evento.target.value);
                  setErro(null);
                  setAviso(null);
                }}
                className="min-h-[44px] w-full rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text transition-shadow focus:border-focus focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none"
              />
            </div>

            {aoEditarDataPlanejada && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="painel-tarefa-data"
                  className="text-xs font-medium text-text-2"
                >
                  Data planejada (opcional)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="painel-tarefa-data"
                    type="date"
                    value={dataPlanejada}
                    onChange={(evento) => {
                      setDataPlanejada(evento.target.value);
                      setErro(null);
                      setAviso(null);
                    }}
                    className="min-h-[44px] min-w-0 flex-1 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text tabular-nums transition-shadow focus:border-focus focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none"
                  />
                  {dataPlanejada.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setDataPlanejada('');
                        setErro(null);
                        setAviso(null);
                      }}
                      className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center rounded-row border-[length:var(--hairline)] border-border bg-surface px-3 text-xs font-medium text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
                    >
                      Limpar data
                    </button>
                  )}
                </div>
                {violacaoLimiteData && (
                  <p
                    role="alert"
                    className="flex items-start gap-2 rounded-row border border-late-border bg-late-bg px-3.5 py-2.5 text-xs font-medium text-late-text"
                  >
                    <AlertTriangle
                      size={15}
                      strokeWidth={1.5}
                      className="mt-0.5 shrink-0 text-late-icon"
                      aria-hidden="true"
                    />
                    <span>{mensagemLimiteAoAgendarTarefa(violacaoLimiteData)}</span>
                  </p>
                )}
              </div>
            )}

            {aoEditarLink && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="painel-tarefa-link"
                  className="text-xs font-medium text-text-2"
                >
                  Link (opcional)
                </label>
                <input
                  id="painel-tarefa-link"
                  type="url"
                  value={link}
                  onChange={(evento) => {
                    setLink(evento.target.value);
                    setErro(null);
                    setAviso(null);
                  }}
                  placeholder="https://..."
                  className="min-h-[44px] w-full rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text placeholder:text-text-3 transition-shadow focus:border-focus focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none"
                />
              </div>
            )}

            {aoEditarIcone && (
              <SeletorIconeObjetivo
                idInput="painel-tarefa-icone"
                rotulo="Ícone da tarefa (opcional)"
                variantePadrao="tarefa"
                iconeDataUrl={iconeDataUrl}
                corCategoria={corEfetivaTarefa}
                aoAlterar={(novoIcone) => {
                  setIconeDataUrl(novoIcone);
                  setErro(null);
                  setAviso(null);
                }}
                processarArquivo={processarIcone}
              />
            )}

            {podeEditarVinculo && objetivos && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="painel-tarefa-objetivo"
                  className="text-xs font-medium text-text-2"
                >
                  Objetivo
                </label>
                <select
                  id="painel-tarefa-objetivo"
                  value={objetivoSelecionadoId}
                  onChange={(evento) => {
                    setObjetivoSelecionadoId(evento.target.value);
                    setErro(null);
                    setAviso(null);
                  }}
                  className="min-h-[44px] w-full rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text transition-shadow focus:border-focus focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none"
                >
                  <option value="">Solta (sem objetivo)</option>
                  {objetivos.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.titulo}
                    </option>
                  ))}
                </select>
              </div>
            )}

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
                role="status"
                className="rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 py-2.5 text-sm text-text-2"
              >
                {aviso}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
            >
              Salvar alterações
            </button>

            {aoDesconectar && tarefa.objetivoId !== null && (
              <button
                type="button"
                onClick={aoClicarDesligar}
                className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-4 text-sm font-medium text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
              >
                <Unlink size={15} strokeWidth={1.5} aria-hidden="true" />
                Desligar do objetivo
              </button>
            )}
          </form>
        )}

        {podeGerenciarBloqueios && (
          <section
            aria-label="Pré-requisitos da tarefa"
            className="flex flex-col gap-3 border-t-[length:var(--hairline)] border-border pt-4"
          >
            <div className="flex items-center gap-2">
              <Lock
                size={15}
                strokeWidth={1.5}
                className="shrink-0 text-text-2"
                aria-hidden="true"
              />
              <h4 className="text-sm font-semibold tracking-[-0.015em] text-text">
                Pré-requisitos (bloqueios)
              </h4>
            </div>

            {preRequisitosDiretos.length > 0 ? (
              <ul className="flex flex-col gap-1.5">
                {preRequisitosDiretos.map((preReq) => {
                  const concluidoPreReq = preReq.status === 'feita';
                  const origemPreReq =
                    preReq.objetivoId !== null
                      ? (objetivosPorId.get(preReq.objetivoId)?.titulo ??
                        'Solta')
                      : 'Solta';
                  const resumoStatus = `${origemPreReq} · ${
                    concluidoPreReq
                      ? 'Concluída (liberada)'
                      : 'Pendente (bloqueando)'
                  }`;
                  return (
                    <li
                      key={preReq.id}
                      className="flex items-center justify-between gap-1.5 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-2 py-1 text-xs"
                    >
                      {aoFocarTarefa ? (
                        <button
                          type="button"
                          onClick={() => aoFocarTarefa(preReq.id)}
                          aria-label={`Ir para pré-requisito ${preReq.titulo} (${origemPreReq})`}
                          className="flex min-h-[44px] min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 rounded-row px-2 py-1 text-left transition-colors hover:bg-fill-subtle"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="block truncate font-medium text-text">
                              {preReq.titulo}
                            </span>
                            <span className="block truncate text-text-2">
                              {resumoStatus}
                            </span>
                          </div>
                          <ArrowUpRight
                            size={14}
                            strokeWidth={1.5}
                            className="shrink-0 text-text-2"
                            aria-hidden="true"
                          />
                        </button>
                      ) : (
                        <div className="min-w-0 flex-1 px-1.5 py-1">
                          <span className="block truncate font-medium text-text">
                            {preReq.titulo}
                          </span>
                          <span className="block truncate text-text-2">
                            {resumoStatus}
                          </span>
                        </div>
                      )}
                      {aoRemoverBloqueio && (
                        <button
                          type="button"
                          onClick={() => aoClicarRemoverBloqueio(preReq.id)}
                          aria-label={`Remover pré-requisito ${preReq.titulo}`}
                          className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
                        >
                          <X size={15} strokeWidth={1.5} aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-text-2">
                Nenhum pré-requisito direto configurado.
              </p>
            )}

            {bloqueadoresHerdados.length > 0 && (
              <p className="rounded-row border-[length:var(--hairline)] border-border bg-fill-subtle/60 px-3 py-2 text-xs text-text-2">
                Bloqueio herdado:{' '}
                <strong className="font-medium text-text">
                  {bloqueadoresHerdados.map((item) => item.titulo).join(', ')}
                </strong>
              </p>
            )}

            {aoAdicionarBloqueio && (
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="painel-tarefa-pre-requisito"
                  className="text-xs font-medium text-text-2"
                >
                  Adicionar pré-requisito
                </label>
                <div className="flex flex-col gap-2">
                  <select
                    id="painel-tarefa-pre-requisito"
                    value={preRequisitoValido}
                    onChange={(evento) => {
                      setPreRequisitoSelecionadoId(evento.target.value);
                      setErroBloqueio(null);
                      setAvisoBloqueio(null);
                    }}
                    disabled={opcoesPreRequisito.length === 0}
                    className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3 text-sm text-text disabled:opacity-50"
                  >
                    <option value="">
                      {opcoesPreRequisito.length === 0
                        ? 'Sem outras tarefas disponíveis'
                        : 'Selecione uma tarefa...'}
                    </option>
                    {gruposPreRequisito.map((grupo) => (
                      <optgroup key={grupo.chave} label={grupo.rotulo}>
                        {grupo.itens.map((candidata) => {
                          const nomeObj = candidata.objetivoId
                            ? objetivosPorId.get(candidata.objetivoId)?.titulo
                            : null;
                          return (
                            <option key={candidata.id} value={candidata.id}>
                              {nomeObj
                                ? `${candidata.titulo} (${nomeObj})`
                                : `${candidata.titulo} (Solta)`}
                            </option>
                          );
                        })}
                      </optgroup>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={preRequisitoValido.length === 0}
                    onClick={aoClicarAdicionarBloqueio}
                    className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
                    Adicionar bloqueio
                  </button>
                </div>
              </div>
            )}

            {erroBloqueio && (
              <p
                role="alert"
                className="rounded-row border border-late-border bg-late-bg px-3.5 py-2.5 text-xs font-medium text-late-text"
              >
                {erroBloqueio}
              </p>
            )}

            {avisoBloqueio && (
              <p
                role="status"
                className="rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 py-2.5 text-xs text-text-2"
              >
                {avisoBloqueio}
              </p>
            )}
          </section>
        )}

        <div className="mt-auto flex flex-col gap-2.5 pt-2">
          {feita ? (
            <>
              <p className="rounded-row border border-done-border bg-done-bg px-4 py-3 text-center text-sm font-medium text-done-text">
                Tarefa concluída.
              </p>
              {aoReabrir && (
                <button
                  ref={refBotaoAcao}
                  type="button"
                  onClick={() => aoReabrir(tarefa.id)}
                  className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-5 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
                >
                  <RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" />
                  Reabrir tarefa
                </button>
              )}
            </>
          ) : (
            <>
              {estaBloqueada && (
                <p
                  id="painel-tarefa-motivo-bloqueio"
                  className="flex items-start gap-2 rounded-row border-[length:var(--hairline)] border-border bg-fill-subtle px-3.5 py-2.5 text-xs text-text"
                >
                  <Lock
                    size={14}
                    strokeWidth={1.5}
                    className="mt-0.5 shrink-0 text-text-2"
                    aria-hidden="true"
                  />
                  <span>{textoBloqueio}</span>
                </p>
              )}
              <button
                ref={refBotaoAcao}
                type="button"
                disabled={estaBloqueada}
                aria-describedby={
                  estaBloqueada ? 'painel-tarefa-motivo-bloqueio' : undefined
                }
                title={estaBloqueada ? textoBloqueio : undefined}
                onClick={() => aoConcluir(tarefa.id)}
                className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill bg-btn-primary-bg px-5 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {estaBloqueada ? (
                  <Lock size={16} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                )}
                Concluir tarefa
              </button>
            </>
          )}

          {aoExcluir && (
            <section
              aria-label="Excluir tarefa"
              className="border-t-[length:var(--hairline)] border-border pt-3"
            >
              {confirmandoExclusao ? (
                <div className="flex flex-col gap-3 rounded-card border border-late-border bg-late-bg p-3.5">
                  <p className="text-xs font-medium text-late-text">
                    Excluir a tarefa &ldquo;{tarefa.titulo}&rdquo;? Você poderá
                    desfazer com Ctrl+Z nesta sessão.
                  </p>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      ref={refCancelarExclusao}
                      type="button"
                      onClick={() => setConfirmandoExclusao(false)}
                      className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
                    >
                      Cancelar exclusão
                    </button>
                    <button
                      type="button"
                      onClick={() => aoExcluir(tarefa.id)}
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
                  onClick={() => setConfirmandoExclusao(true)}
                  className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill border border-late-border bg-surface px-4 text-sm font-medium text-late-text transition-colors hover:bg-late-bg"
                >
                  <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />
                  Excluir tarefa
                </button>
              )}
            </section>
          )}
        </div>
      </div>
    </PainelLateral>
  );
}
