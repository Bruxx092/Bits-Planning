import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Circle,
  ExternalLink,
  LayoutGrid,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  podeSerFilho,
  type ResultadoRitmoNecessario,
} from '../dominio/hierarquia';
import {
  mensagemErroLink,
  rotuloCurtoDoLink,
  validarLink,
} from '../dominio/links';
import { DIRECAO_LAYOUT_PADRAO } from '../dominio/mapa';
import type { Progresso } from '../dominio/progresso';
import type {
  DataLocal,
  DiaDaSemana,
  DirecaoLayoutMapa,
  NivelPrioridade,
  Objetivo,
  PreferenciaAnimacoes,
} from '../dominio/tipos';
import type { ResultadoDistribuicaoObjetivo } from '../estado/contexto';
import { AnelDeProgresso } from './AnelDeProgresso';
import { AvatarObjetivo } from './AvatarObjetivo';
import {
  formatarItensSubarvore,
  formatarRitmoNecessario,
  formatarRotuloRecolher,
  formatarTarefasRestantes,
} from './formatadoresHierarquia';
import type { ResultadoProcessamentoIcone } from './imagemIcone';
import { mensagemFalhaReplanejamento } from './mensagensReplanejamento';
import { rotuloDirecaoLayout } from './direcoesMapa';
import { PainelLateral } from './PainelLateral';
import { SeletorDirecaoMapa } from './SeletorDirecaoMapa';
import { SeletorIconeObjetivo } from './SeletorIconeObjetivo';
import { SeletorPrioridade } from './SeletorPrioridade';

export interface DadosEdicaoObjetivo {
  readonly titulo: string;
  readonly paiId?: string | null;
  readonly prioridade: NivelPrioridade;
  readonly recompensa?: string | null;
  readonly link?: string | null;
  readonly iconeDataUrl?: string | null;
  readonly prazo: DataLocal;
  readonly diasAtivos: readonly DiaDaSemana[];
}

interface PainelObjetivoProps {
  readonly objetivo: Objetivo;
  readonly objetivos?: readonly Objetivo[];
  readonly progresso: Progresso;
  readonly ritmo?: ResultadoRitmoNecessario;
  readonly temPendentesProprias?: boolean;
  readonly temTarefasDiretas?: boolean;
  readonly direcaoLayout?: DirecaoLayoutMapa;
  readonly quantidadeFilhos?: number;
  readonly recolhido?: boolean;
  readonly quantidadeObjetivosDescendentes?: number;
  readonly quantidadeTarefasSubarvore?: number;
  readonly marcoRecente?: boolean;
  readonly modoAnimacao?: PreferenciaAnimacoes;
  readonly erroExterno?: string | null;
  readonly aoSalvar: (dados: DadosEdicaoObjetivo) => void;
  readonly aoAdicionarTarefa?: (objetivoId: string) => void;
  readonly aoDistribuir?: (objetivoId: string) => ResultadoDistribuicaoObjetivo;
  readonly aoOrganizarTarefas?: (
    objetivoId: string,
    direcao: DirecaoLayoutMapa,
  ) => void;
  readonly aoAlternarRecolhimento?: (objetivoId: string) => void;
  readonly aoPausar: (objetivoId: string) => void;
  readonly aoRetomar: (objetivoId: string) => void;
  readonly aoConcluir: (objetivoId: string) => void;
  readonly aoExcluir: (objetivoId: string) => void;
  readonly aoFechar: () => void;
  readonly processarIcone?: (
    arquivo: File,
  ) => Promise<ResultadoProcessamentoIcone>;
}

const DIAS_DA_SEMANA: readonly {
  readonly valor: DiaDaSemana;
  readonly sigla: string;
  readonly nome: string;
}[] = [
  { valor: 0, sigla: 'Dom', nome: 'Domingo' },
  { valor: 1, sigla: 'Seg', nome: 'Segunda-feira' },
  { valor: 2, sigla: 'Ter', nome: 'Terça-feira' },
  { valor: 3, sigla: 'Qua', nome: 'Quarta-feira' },
  { valor: 4, sigla: 'Qui', nome: 'Quinta-feira' },
  { valor: 5, sigla: 'Sex', nome: 'Sexta-feira' },
  { valor: 6, sigla: 'Sáb', nome: 'Sábado' },
];

function mesmosDias(
  a: readonly DiaDaSemana[],
  b: readonly DiaDaSemana[],
): boolean {
  const ordenadosA = Array.from(new Set(a)).sort((x, y) => x - y);
  const ordenadosB = Array.from(new Set(b)).sort((x, y) => x - y);
  if (ordenadosA.length !== ordenadosB.length) {
    return false;
  }
  return ordenadosA.every((dia, indice) => dia === ordenadosB[indice]);
}

export function PainelObjetivo({
  objetivo,
  objetivos,
  progresso,
  ritmo,
  temPendentesProprias,
  temTarefasDiretas,
  direcaoLayout = DIRECAO_LAYOUT_PADRAO,
  quantidadeFilhos = 0,
  recolhido = false,
  quantidadeObjetivosDescendentes = 0,
  quantidadeTarefasSubarvore = 0,
  marcoRecente = false,
  modoAnimacao = 'normal',
  erroExterno = null,
  aoSalvar,
  aoAdicionarTarefa,
  aoDistribuir,
  aoOrganizarTarefas,
  aoAlternarRecolhimento,
  aoPausar,
  aoRetomar,
  aoConcluir,
  aoExcluir,
  aoFechar,
  processarIcone,
}: PainelObjetivoProps) {
  const [titulo, setTitulo] = useState(objetivo.titulo);
  const [paiId, setPaiId] = useState(objetivo.paiId ?? '');
  const [prioridade, setPrioridade] = useState<NivelPrioridade>(
    objetivo.prioridade,
  );
  const [recompensa, setRecompensa] = useState(objetivo.recompensa ?? '');
  const [link, setLink] = useState(objetivo.link ?? '');
  const [iconeDataUrl, setIconeDataUrl] = useState<string | null>(
    objetivo.iconeDataUrl,
  );
  const [prazo, setPrazo] = useState<DataLocal>(objetivo.prazo);
  const [diasAtivos, setDiasAtivos] = useState<DiaDaSemana[]>(() =>
    Array.from(new Set(objetivo.diasAtivos)).sort((a, b) => a - b),
  );
  const [direcaoSelecionada, setDirecaoSelecionada] =
    useState<DirecaoLayoutMapa>(direcaoLayout);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [avisoOrganizacao, setAvisoOrganizacao] = useState<string | null>(null);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);

  const opcoesMetaPrincipal = objetivos
    ? objetivos.filter((candidato) =>
        podeSerFilho(objetivos, objetivo.id, candidato.id),
      )
    : [];

  const refTitulo = useRef<HTMLInputElement>(null);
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

  function alternarDiaAtivo(dia: DiaDaSemana) {
    setDiasAtivos((atual) =>
      atual.includes(dia)
        ? atual.filter((item) => item !== dia)
        : [...atual, dia].sort((a, b) => a - b),
    );
    setErro(null);
  }

  function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    const tituloLimpo = titulo.trim();
    if (tituloLimpo.length === 0) {
      setErro('Informe um título para o objetivo.');
      setAviso(null);
      return;
    }

    if (prazo.trim().length === 0) {
      setErro('Informe um prazo para o objetivo.');
      setAviso(null);
      return;
    }

    if (diasAtivos.length === 0) {
      setErro('Selecione pelo menos um dia da semana ativo.');
      setAviso(null);
      return;
    }

    const proximoPaiId = paiId.length > 0 ? paiId : null;
    if (
      objetivos &&
      proximoPaiId !== objetivo.paiId &&
      !podeSerFilho(objetivos, objetivo.id, proximoPaiId)
    ) {
      setErro(
        'Não é possível definir esta meta principal porque criaria um ciclo na hierarquia.',
      );
      setAviso(null);
      return;
    }

    const resultadoLink = validarLink(link);
    if (!resultadoLink.ok) {
      setErro(mensagemErroLink(resultadoLink.motivo));
      setAviso(null);
      return;
    }

    const calendarioMudou =
      prazo !== objetivo.prazo || !mesmosDias(diasAtivos, objetivo.diasAtivos);

    const recompensaLimpa = recompensa.trim();
    setErro(null);
    aoSalvar({
      titulo: tituloLimpo,
      ...(objetivos ? { paiId: proximoPaiId } : {}),
      prioridade,
      recompensa: recompensaLimpa.length > 0 ? recompensaLimpa : null,
      link: resultadoLink.link,
      iconeDataUrl,
      prazo,
      diasAtivos,
    });

    if (calendarioMudou) {
      setAviso(
        'Prazo ou dias ativos atualizados. As datas das tarefas existentes foram mantidas — use Distribuir quando quiser recalcular o plano.',
      );
    } else {
      setAviso('Alterações salvas.');
    }
  }

  const pausado = objetivo.status === 'pausado';
  const concluido = objetivo.status === 'concluido';
  const tarefasRestantes = Math.max(0, progresso.total - progresso.feitos);
  const temPendentes =
    temPendentesProprias !== undefined
      ? temPendentesProprias
      : tarefasRestantes > 0;
  const temTarefasParaOrganizar =
    temTarefasDiretas !== undefined ? temTarefasDiretas : progresso.total > 0;
  const temFilhos = quantidadeFilhos > 0;
  const temItensParaOrganizar = temTarefasParaOrganizar || temFilhos;
  const temItensParaRecolher =
    quantidadeObjetivosDescendentes > 0 || quantidadeTarefasSubarvore > 0;
  const mostrarBotaoRecolher =
    aoAlternarRecolhimento !== undefined && temItensParaRecolher;
  const resumoItensSubarvore = formatarItensSubarvore(
    quantidadeObjetivosDescendentes,
    quantidadeTarefasSubarvore,
  );
  const rotuloRecolherSubarvore = formatarRotuloRecolher(
    quantidadeObjetivosDescendentes,
    quantidadeTarefasSubarvore,
  );
  const legendaDirecao =
    temFilhos && temTarefasParaOrganizar
      ? 'Direção dos objetivos e tarefas no Mapa'
      : temFilhos
        ? 'Direção dos objetivos no Mapa'
        : 'Direção das tarefas no Mapa';
  const rotuloBotaoOrganizar =
    temFilhos && temTarefasParaOrganizar
      ? 'Organizar objetivos e tarefas'
      : temFilhos
        ? 'Organizar objetivos'
        : 'Organizar tarefas';
  const erroExibido = erro ?? erroExterno;

  function aoClicarOrganizarTarefas() {
    if (!aoOrganizarTarefas) {
      return;
    }

    aoOrganizarTarefas(objetivo.id, direcaoSelecionada);
    const prefixoAviso =
      temFilhos && temTarefasParaOrganizar
        ? 'Objetivos e tarefas organizados'
        : temFilhos
          ? 'Objetivos organizados'
          : 'Tarefas organizadas';
    setAvisoOrganizacao(
      `${prefixoAviso} (${rotuloDirecaoLayout(direcaoSelecionada)}).`,
    );
  }

  function aoClicarDistribuir() {
    if (!aoDistribuir) {
      return;
    }

    const resultado = aoDistribuir(objetivo.id);
    if (resultado.ok) {
      setErro(null);
      setAviso('Tarefas distribuídas a partir de hoje.');
    } else {
      setAviso(null);
      setErro(
        mensagemFalhaReplanejamento(
          objetivo.titulo,
          resultado.motivo,
          resultado.violacoesLimite,
          'distribuir',
        ),
      );
    }
  }

  return (
    <PainelLateral
      ariaLabel="Detalhes do objetivo"
      titulo="Detalhes do objetivo"
      rotuloFechar="Fechar painel do objetivo"
      refFocoInicial={refTitulo}
      aoPressionarEscape={aoPressionarEscape}
      aoFechar={aoFechar}
    >
      <div className="flex flex-1 flex-col gap-5 overflow-x-hidden overflow-y-auto p-4 sm:p-5">
        <div className="rounded-card border-[length:var(--hairline)] border-border bg-canvas p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <AvatarObjetivo
                iconeDataUrl={objetivo.iconeDataUrl}
                ehMeta={temFilhos}
                tamanho="sm"
              />
              {concluido ? (
                <span className="inline-flex items-center gap-[5px] rounded-pill border border-done-border bg-done-bg px-[10px] py-[3px] text-xs font-medium text-done-text">
                  <CheckCircle2
                    size={14}
                    strokeWidth={1.5}
                    className="shrink-0 text-done-icon"
                    aria-hidden="true"
                  />
                  Concluído
                </span>
              ) : pausado ? (
                <span className="inline-flex items-center gap-[5px] rounded-pill border border-border bg-fill-subtle px-[10px] py-[3px] text-xs font-medium text-text">
                  <PauseCircle
                    size={14}
                    strokeWidth={1.5}
                    className="shrink-0 text-text-2"
                    aria-hidden="true"
                  />
                  Pausado
                </span>
              ) : (
                <span className="inline-flex items-center gap-[5px] rounded-pill bg-fill-subtle px-[10px] py-[3px] text-xs font-medium text-text">
                  <Circle
                    size={14}
                    strokeWidth={1.5}
                    className="shrink-0 text-text-2"
                    aria-hidden="true"
                  />
                  Ativo
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-text-2 tabular-nums">
                {progresso.feitos}/{progresso.total} tarefas (
                {progresso.percentual}%)
              </span>
              <AnelDeProgresso
                percentual={progresso.percentual}
                tamanho={28}
                espessura={3}
                animar={marcoRecente}
                modoAnimacao={modoAnimacao}
              />
            </div>
          </div>

          <div
            className="relative mt-3 h-1 w-full overflow-hidden rounded-pill bg-fill-subtle"
            role="progressbar"
            aria-valuenow={progresso.percentual}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Progresso de ${objetivo.titulo}`}
          >
            <div
              className={`h-full rounded-pill bg-done-icon ${
                modoAnimacao === 'normal'
                  ? 'transition-all motion-reduce:transition-none'
                  : ''
              }`}
              style={{ width: `${progresso.percentual}%` }}
            />
            {marcoRecente && modoAnimacao === 'normal' && (
              <div className="animacao-shimmer-barra pointer-events-none absolute inset-y-0 left-0 w-1/2" />
            )}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-text-2 tabular-nums">
            <span>{formatarTarefasRestantes(tarefasRestantes)}</span>
            {ritmo && (
              <span className="font-medium text-text">
                {formatarRitmoNecessario(ritmo)}
              </span>
            )}
          </div>

          {objetivo.link && (
            <div className="mt-3 border-t-[length:var(--hairline)] border-border pt-2.5">
              <a
                href={objetivo.link}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Abrir link de ${objetivo.titulo} em nova aba`}
                title={objetivo.link}
                className="inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-row px-1 text-xs font-medium text-text underline-offset-2 transition-colors hover:bg-fill-subtle hover:underline"
              >
                <ExternalLink
                  size={14}
                  strokeWidth={1.5}
                  className="shrink-0 text-text-2"
                  aria-hidden="true"
                />
                <span className="truncate">
                  {rotuloCurtoDoLink(objetivo.link)}
                </span>
              </a>
            </div>
          )}
        </div>

        <form onSubmit={aoEnviar} noValidate className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="painel-objetivo-titulo"
              className="text-sm font-medium text-text"
            >
              Título do objetivo
            </label>
            <input
              ref={refTitulo}
              id="painel-objetivo-titulo"
              type="text"
              value={titulo}
              onChange={(e) => {
                setTitulo(e.target.value);
                setErro(null);
              }}
              className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text placeholder:text-text-3"
            />
          </div>

          {objetivos && (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="painel-objetivo-meta-principal"
                className="text-sm font-medium text-text"
              >
                Meta principal
              </label>
              <select
                id="painel-objetivo-meta-principal"
                value={paiId}
                onChange={(e) => {
                  setPaiId(e.target.value);
                  setErro(null);
                }}
                className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text"
              >
                <option value="">Nenhuma (meta raiz)</option>
                {opcoesMetaPrincipal.map((candidato) => (
                  <option key={candidato.id} value={candidato.id}>
                    {candidato.titulo}
                  </option>
                ))}
              </select>
            </div>
          )}

          <SeletorPrioridade
            nomeGrupo="painel-objetivo-prioridade"
            valor={prioridade}
            aoAlterar={(novaPrioridade) => {
              setPrioridade(novaPrioridade);
              setErro(null);
            }}
          />

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="painel-objetivo-prazo"
              className="text-sm font-medium text-text"
            >
              Prazo
            </label>
            <input
              id="painel-objetivo-prazo"
              type="date"
              value={prazo}
              onChange={(e) => {
                setPrazo(e.target.value);
                setErro(null);
              }}
              className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text tabular-nums"
            />
          </div>

          <fieldset className="flex flex-col gap-1.5 border-0 p-0">
            <legend className="mb-1.5 text-sm font-medium text-text">
              Dias da semana ativos
            </legend>
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7 sm:gap-1">
              {DIAS_DA_SEMANA.map((dia) => {
                const selecionado = diasAtivos.includes(dia.valor);
                return (
                  <button
                    key={dia.valor}
                    type="button"
                    role="checkbox"
                    aria-checked={selecionado}
                    aria-label={dia.nome}
                    title={dia.nome}
                    onClick={() => alternarDiaAtivo(dia.valor)}
                    className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-row border text-xs font-medium transition-colors ${
                      selecionado
                        ? 'border-btn-primary-bg bg-btn-primary-bg text-btn-primary-text'
                        : 'border-border bg-canvas text-text-2 hover:bg-fill-subtle hover:text-text'
                    }`}
                  >
                    <span aria-hidden="true">{dia.sigla}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="painel-objetivo-recompensa"
              className="text-sm font-medium text-text"
            >
              Recompensa (opcional)
            </label>
            <input
              id="painel-objetivo-recompensa"
              type="text"
              value={recompensa}
              onChange={(e) => {
                setRecompensa(e.target.value);
                setErro(null);
              }}
              placeholder="Quando eu terminar, eu..."
              className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text placeholder:text-text-3"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="painel-objetivo-link"
              className="text-sm font-medium text-text"
            >
              Link (opcional)
            </label>
            <input
              id="painel-objetivo-link"
              type="url"
              value={link}
              onChange={(e) => {
                setLink(e.target.value);
                setErro(null);
              }}
              placeholder="https://..."
              className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text placeholder:text-text-3"
            />
          </div>

          <SeletorIconeObjetivo
            idInput="painel-objetivo-icone"
            iconeDataUrl={iconeDataUrl}
            ehMeta={temFilhos}
            aoAlterar={(novoIcone) => {
              setIconeDataUrl(novoIcone);
              setErro(null);
            }}
            processarArquivo={processarIcone}
          />

          {erroExibido && (
            <p
              role="alert"
              className="rounded-row border border-late-border bg-late-bg px-3.5 py-2.5 text-xs font-medium text-late-text"
            >
              {erroExibido}
            </p>
          )}

          {aviso && (
            <p
              role="status"
              className="rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 py-2.5 text-xs text-text-2"
            >
              {aviso}
            </p>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-pill bg-btn-primary-bg px-5 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
          >
            Salvar alterações
          </button>
        </form>

        {(aoOrganizarTarefas || mostrarBotaoRecolher) && (
          <section
            aria-label="Organização dos itens no Mapa"
            className="flex flex-col gap-3 border-t-[length:var(--hairline)] border-border pt-4"
          >
            {aoOrganizarTarefas && (
              <>
                <SeletorDirecaoMapa
                  nomeGrupo="painel-objetivo-direcao-layout"
                  legenda={legendaDirecao}
                  valor={direcaoSelecionada}
                  aoAlterar={(direcao) => {
                    setDirecaoSelecionada(direcao);
                    setAvisoOrganizacao(null);
                  }}
                />

                <button
                  type="button"
                  disabled={!temItensParaOrganizar}
                  onClick={aoClicarOrganizarTarefas}
                  className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <LayoutGrid size={16} strokeWidth={1.5} aria-hidden="true" />
                  {rotuloBotaoOrganizar}
                </button>

                {avisoOrganizacao && (
                  <p
                    role="status"
                    className="rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 py-2.5 text-xs text-text-2"
                  >
                    {avisoOrganizacao}
                  </p>
                )}
              </>
            )}

            {mostrarBotaoRecolher && (
              <button
                type="button"
                aria-expanded={!recolhido}
                onClick={() => aoAlternarRecolhimento(objetivo.id)}
                className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 py-2 text-center text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
              >
                <ChevronDown
                  size={16}
                  strokeWidth={1.5}
                  className={`shrink-0 ${
                    modoAnimacao === 'normal'
                      ? 'transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none'
                      : ''
                  } ${recolhido ? 'rotate-0' : 'rotate-180'}`}
                  aria-hidden="true"
                />
                <span>
                  {recolhido
                    ? `Mostrar ${resumoItensSubarvore} no Mapa`
                    : `Recolher ${rotuloRecolherSubarvore} no Mapa`}
                </span>
              </button>
            )}
          </section>
        )}

        <section
          aria-label="Ações de status do objetivo"
          className="flex flex-col gap-2.5 border-t-[length:var(--hairline)] border-border pt-4"
        >
          {aoAdicionarTarefa && (
            <button
              type="button"
              onClick={() => aoAdicionarTarefa(objetivo.id)}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
            >
              <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
              Adicionar tarefa
            </button>
          )}

          {aoDistribuir && (
            <button
              type="button"
              disabled={!temPendentes}
              onClick={aoClicarDistribuir}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw size={16} strokeWidth={1.5} aria-hidden="true" />
              Distribuir
            </button>
          )}

          {pausado ? (
            <button
              type="button"
              onClick={() => aoRetomar(objetivo.id)}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
            >
              <PlayCircle size={16} strokeWidth={1.5} aria-hidden="true" />
              Retomar objetivo
            </button>
          ) : concluido ? (
            <button
              type="button"
              onClick={() => aoRetomar(objetivo.id)}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
            >
              <RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" />
              Retomar objetivo
            </button>
          ) : (
            <button
              type="button"
              onClick={() => aoPausar(objetivo.id)}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
            >
              <PauseCircle size={16} strokeWidth={1.5} aria-hidden="true" />
              Pausar objetivo
            </button>
          )}

          {concluido ? (
            <button
              type="button"
              disabled
              className="inline-flex min-h-[44px] w-full cursor-default items-center justify-center gap-2 rounded-pill border border-done-border bg-done-bg px-4 text-sm font-medium text-done-text"
            >
              <CheckCircle2
                size={16}
                strokeWidth={1.5}
                className="shrink-0 text-done-icon"
                aria-hidden="true"
              />
              Objetivo concluído
            </button>
          ) : (
            <button
              type="button"
              onClick={() => aoConcluir(objetivo.id)}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
            >
              <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />
              Concluir objetivo
            </button>
          )}
        </section>

        <section
          aria-label="Excluir objetivo"
          className="mt-auto border-t-[length:var(--hairline)] border-border pt-4"
        >
          {confirmandoExclusao ? (
            <div className="flex flex-col gap-3 rounded-card border border-late-border bg-late-bg p-4">
              <p className="text-xs font-medium text-late-text">
                {progresso.total > 0 && quantidadeFilhos === 0
                  ? `Excluir este objetivo e suas ${progresso.total} ${progresso.total === 1 ? 'tarefa vinculada' : 'tarefas vinculadas'}? Esta ação não pode ser desfeita.`
                  : quantidadeFilhos > 0
                    ? `Excluir esta meta? Os ${quantidadeFilhos} ${quantidadeFilhos === 1 ? 'objetivo filho ficará' : 'objetivos filhos ficarão'} sem meta principal. Esta ação não pode ser desfeita.`
                    : 'Excluir este objetivo? Esta ação não pode ser desfeita.'}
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
                  onClick={() => aoExcluir(objetivo.id)}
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
              Excluir objetivo
            </button>
          )}
        </section>
      </div>
    </PainelLateral>
  );
}
