import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  LayoutGrid,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  FormularioMapa,
  type DadosFormularioMapa,
} from '../componentes/FormularioMapa';
import { IconeMapaVisual } from '../componentes/IconeMapaVisual';
import { PreviaMapa } from '../componentes/PreviaMapa';
import { obterEstiloCorCategoria } from '../componentes/estiloCorCategoria';
import { rotaMapa } from '../componentes/rotasMapa';
import { usePrefereMovimentoReduzido } from '../componentes/usePrefereMovimentoReduzido';
import { resolverModoAnimacao } from '../dominio/conquistas';
import { contarLinksApontandoParaMapa } from '../dominio/linksMapas';
import {
  calcularResumoMapa,
  obterMapaPorId,
  sugerirProximaCorMapa,
} from '../dominio/mapas';
import { useAppEstado } from '../estado/contexto';

const TEMPO_AVISO_ACAO_MS = 4000;

type PainelMapaAberto =
  | { readonly modo: 'criar' }
  | { readonly modo: 'editar'; readonly mapaId: string }
  | null;

interface AvisoAcaoMapa {
  readonly id: number;
  readonly mensagem: string;
}

export interface MenuInicialProps {
  readonly aoAbrirComoUsar?: () => void;
  readonly painelExternoAberto?: boolean;
}

type AlvoFocoPosExclusao =
  | { readonly tipo: 'cancelar-exclusao'; readonly mapaId: string }
  | { readonly tipo: 'pos-exclusao' }
  | null;

function formatarContagem(
  quantidade: number,
  singular: string,
  plural: string,
): string {
  return `${quantidade} ${quantidade === 1 ? singular : plural}`;
}

export function MenuInicial({
  aoAbrirComoUsar,
  painelExternoAberto = false,
}: MenuInicialProps = {}) {
  const {
    estado,
    mapaAtivo,
    modoExemplo,
    revisaoHistorico,
    criarMapa,
    atualizarMapa,
    excluirMapa,
    selecionarMapa,
  } = useAppEstado();
  const navegar = useNavigate();
  const [searchParams] = useSearchParams();
  const prefereMovimentoReduzido = usePrefereMovimentoReduzido();
  const modoAnimacao = resolverModoAnimacao(
    estado.configuracoes.animacoes,
    prefereMovimentoReduzido,
  );

  const [painelMapa, setPainelMapa] = useState<PainelMapaAberto>(null);
  const [confirmandoExclusaoId, setConfirmandoExclusaoId] = useState<
    string | null
  >(null);
  const [avisoAcao, setAvisoAcao] = useState<AvisoAcaoMapa | null>(null);
  const [revisaoAnterior, setRevisaoAnterior] = useState(revisaoHistorico);
  const contadorAvisoRef = useRef(0);
  const refsBotaoExcluir = useRef<Map<string, HTMLButtonElement>>(new Map());
  const refBotaoCancelarExclusao = useRef<HTMLButtonElement>(null);
  const refBotaoNovoMapa = useRef<HTMLButtonElement>(null);
  const refBotaoCriarPrimeiroMapa = useRef<HTMLButtonElement>(null);
  const alvoFocoPendenteRef = useRef<AlvoFocoPosExclusao>(null);

  useEffect(() => {
    if (confirmandoExclusaoId !== null) {
      refBotaoCancelarExclusao.current?.focus();
    }
  }, [confirmandoExclusaoId]);

  useEffect(() => {
    if (
      confirmandoExclusaoId === null ||
      painelMapa !== null ||
      painelExternoAberto
    ) {
      return;
    }

    function aoTeclarEscape(evento: KeyboardEvent) {
      if (evento.key !== 'Escape') {
        return;
      }
      evento.preventDefault();
      alvoFocoPendenteRef.current = {
        tipo: 'cancelar-exclusao',
        mapaId: confirmandoExclusaoId!,
      };
      setConfirmandoExclusaoId(null);
    }

    window.addEventListener('keydown', aoTeclarEscape);
    return () => window.removeEventListener('keydown', aoTeclarEscape);
  }, [confirmandoExclusaoId, painelExternoAberto, painelMapa]);

  useEffect(() => {
    const alvo = alvoFocoPendenteRef.current;
    if (!alvo || confirmandoExclusaoId !== null) {
      return;
    }
    alvoFocoPendenteRef.current = null;

    if (alvo.tipo === 'cancelar-exclusao') {
      refsBotaoExcluir.current.get(alvo.mapaId)?.focus();
      return;
    }

    if (estado.mapas.length === 0) {
      refBotaoCriarPrimeiroMapa.current?.focus();
    } else {
      refBotaoNovoMapa.current?.focus();
    }
  }, [confirmandoExclusaoId, estado.mapas.length]);

  useEffect(() => {
    if (!avisoAcao) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setAvisoAcao(null);
    }, TEMPO_AVISO_ACAO_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [avisoAcao]);

  if (revisaoHistorico !== revisaoAnterior) {
    setRevisaoAnterior(revisaoHistorico);
    setAvisoAcao(null);
    setConfirmandoExclusaoId(null);
    if (
      painelMapa?.modo === 'editar' &&
      !estado.mapas.some((mapa) => mapa.id === painelMapa.mapaId)
    ) {
      setPainelMapa(null);
    }
  }

  const corSugeridaNovoMapa = useMemo(
    () => sugerirProximaCorMapa(estado.mapas),
    [estado.mapas],
  );

  const objetivoLegadoUrl = searchParams.get('objetivo');
  if (objetivoLegadoUrl) {
    const mapaComObjetivo =
      estado.mapas.find((mapa) =>
        mapa.objetivos.some((objetivo) => objetivo.id === objetivoLegadoUrl),
      ) ?? mapaAtivo;
    if (mapaComObjetivo) {
      return (
        <Navigate
          to={rotaMapa(mapaComObjetivo.id, objetivoLegadoUrl)}
          replace
        />
      );
    }
  }

  const mapaEmEdicao =
    painelMapa?.modo === 'editar'
      ? obterMapaPorId(estado.mapas, painelMapa.mapaId)
      : null;

  function mostrarAvisoAcao(mensagem: string) {
    contadorAvisoRef.current += 1;
    setAvisoAcao({
      id: contadorAvisoRef.current,
      mensagem,
    });
  }

  function aoDispensarAvisoAcao() {
    setAvisoAcao(null);
    refBotaoNovoMapa.current?.focus();
  }

  function aoAbrirMapa(mapaId: string) {
    selecionarMapa(mapaId);
    navegar(rotaMapa(mapaId));
  }

  function aoSalvarFormularioMapa(dados: DadosFormularioMapa) {
    if (painelMapa?.modo === 'criar') {
      const resultado = criarMapa({
        titulo: dados.titulo,
        descricao: dados.descricao,
        cor: dados.cor,
        icone: dados.icone,
        ativar: true,
      });
      if (resultado.ok) {
        setPainelMapa(null);
        setConfirmandoExclusaoId(null);
        mostrarAvisoAcao(`Mapa "${dados.titulo}" criado.`);
      }
      return;
    }

    if (painelMapa?.modo === 'editar') {
      const resultado = atualizarMapa({
        mapaId: painelMapa.mapaId,
        titulo: dados.titulo,
        descricao: dados.descricao,
        cor: dados.cor,
        icone: dados.icone,
      });
      if (resultado.ok) {
        setPainelMapa(null);
        mostrarAvisoAcao(`Mapa "${dados.titulo}" atualizado.`);
      }
    }
  }

  function aoConfirmarExclusao(mapaId: string, titulo: string) {
    alvoFocoPendenteRef.current = { tipo: 'pos-exclusao' };
    excluirMapa(mapaId);
    setConfirmandoExclusaoId(null);
    if (painelMapa?.modo === 'editar' && painelMapa.mapaId === mapaId) {
      setPainelMapa(null);
    }
    mostrarAvisoAcao(`Mapa "${titulo}" excluído.`);
  }

  const temMapas = estado.mapas.length > 0;

  return (
    <main className="relative min-h-0 flex-1 overflow-clip bg-canvas">
      <div className="h-full w-full overflow-x-hidden overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-[-0.015em] text-text">
              Seus mapas
            </h2>
            <p className="mt-1 text-sm text-text-2">
              {modoExemplo
                ? 'Você está vendo mapas de exemplo em memória. Seus mapas reais continuam preservados.'
                : 'Separe áreas como Trabalho, Estudos e Pessoal em mapas independentes.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              ref={refBotaoNovoMapa}
              type="button"
              onClick={() => {
                setConfirmandoExclusaoId(null);
                setPainelMapa({ modo: 'criar' });
              }}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill bg-btn-primary-bg px-4 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90 sm:px-5"
            >
              <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>Novo mapa</span>
            </button>
          </div>
        </div>

        {avisoAcao && (
          <div
            key={avisoAcao.id}
            data-animacao={modoAnimacao}
            className={`flex items-center justify-between gap-2 rounded-row border border-done-border bg-done-bg py-1 pr-1.5 pl-4 text-sm font-medium text-done-text ${
              modoAnimacao === 'normal' ? 'animacao-entrada-aviso' : ''
            }`}
          >
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="flex min-w-0 items-center gap-2 py-2"
            >
              <CheckCircle2
                size={16}
                strokeWidth={1.5}
                className="shrink-0 text-done-icon"
                aria-hidden="true"
              />
              <span className="min-w-0 break-words">{avisoAcao.mensagem}</span>
            </div>
            <button
              type="button"
              onClick={aoDispensarAvisoAcao}
              aria-label="Dispensar aviso"
              className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-done-text transition-colors hover:bg-fill-subtle"
            >
              <X size={15} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        )}

        {!temMapas ? (
          <section className="mx-auto mt-4 w-full max-w-md rounded-card border-[length:var(--hairline)] border-border bg-surface p-6 text-center">
            <span
              className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-pill bg-fill-subtle text-text-2"
              aria-hidden="true"
            >
              <LayoutGrid size={18} strokeWidth={1.5} />
            </span>
            <h3 className="mt-3 text-base font-semibold tracking-[-0.015em] text-text">
              Nenhum mapa criado ainda
            </h3>
            <p className="mt-1.5 text-sm text-text-2">
              Crie seu primeiro mapa para organizar metas, objetivos e tarefas
              no canvas.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                ref={refBotaoCriarPrimeiroMapa}
                type="button"
                onClick={() => setPainelMapa({ modo: 'criar' })}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill bg-btn-primary-bg px-5 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
              >
                <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                Criar primeiro mapa
              </button>
              {aoAbrirComoUsar && (
                <button
                  type="button"
                  onClick={aoAbrirComoUsar}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
                >
                  <BookOpen size={16} strokeWidth={1.5} aria-hidden="true" />
                  Como usar
                </button>
              )}
            </div>
          </section>
        ) : (
          <ul
            aria-label="Lista de mapas"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {estado.mapas.map((mapa) => {
              const resumo = calcularResumoMapa(mapa);
              const estiloCor = obterEstiloCorCategoria(mapa.cor);
              const ehAtivo = mapa.id === mapaAtivo?.id;
              const confirmando = confirmandoExclusaoId === mapa.id;
              const concluido =
                resumo.percentual === 100 &&
                (resumo.totalTarefas > 0 || resumo.totalObjetivos > 0);
              const classeBarraProgresso = concluido
                ? 'bg-done-icon'
                : estiloCor
                  ? estiloCor.classeFaixa
                  : 'bg-text';

              return (
                <li key={mapa.id} className="min-w-0">
                  <article
                    data-cor-categoria={mapa.cor ?? undefined}
                    data-icone-mapa={mapa.icone ?? 'padrao'}
                    className={`relative flex h-full flex-col overflow-hidden rounded-card border bg-surface transition-shadow ${
                      ehAtivo
                        ? 'border-border'
                        : 'border-[length:var(--hairline)] border-border'
                    }`}
                  >
                    {estiloCor && (
                      <div
                        aria-hidden="true"
                        className={`h-[3px] w-full shrink-0 ${estiloCor.classeFaixa}`}
                      />
                    )}

                    <PreviaMapa
                      mapa={mapa}
                      aoAbrir={() => aoAbrirMapa(mapa.id)}
                    />

                    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <span
                            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pill ${
                              estiloCor
                                ? `${estiloCor.classeBg} ${estiloCor.classeIcon}`
                                : 'bg-fill-subtle text-text-2'
                            }`}
                            aria-hidden="true"
                          >
                            <IconeMapaVisual icone={mapa.icone} size={16} />
                          </span>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="min-w-0 break-words text-base font-semibold tracking-[-0.015em] text-text">
                                {mapa.titulo}
                              </h3>
                              {ehAtivo && (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-fill-subtle px-2.5 py-0.5 text-xs font-medium text-text">
                                  <Check
                                    size={12}
                                    strokeWidth={1.5}
                                    aria-hidden="true"
                                  />
                                  Mapa ativo
                                </span>
                              )}
                            </div>

                            {mapa.descricao && (
                              <p className="mt-1 line-clamp-2 break-words text-xs leading-relaxed text-text-2">
                                {mapa.descricao}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2">
                        <p className="text-xs text-text-2 tabular-nums">
                          {formatarContagem(
                            resumo.totalObjetivos,
                            'objetivo',
                            'objetivos',
                          )}{' '}
                          ·{' '}
                          {formatarContagem(
                            resumo.totalTarefas,
                            'tarefa',
                            'tarefas',
                          )}
                          {resumo.totalTarefas > 0 && (
                            <>
                              {' '}
                              ({resumo.tarefasConcluidas} concluída
                              {resumo.tarefasConcluidas === 1 ? '' : 's'},{' '}
                              {resumo.tarefasPendentes} pendente
                              {resumo.tarefasPendentes === 1 ? '' : 's'})
                            </>
                          )}
                        </p>

                        <div className="flex items-center gap-2.5">
                          <div
                            role="progressbar"
                            aria-label={`Progresso de ${mapa.titulo}`}
                            aria-valuenow={resumo.percentual}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            className="h-1.5 flex-1 overflow-hidden rounded-pill bg-fill-subtle"
                          >
                            <div
                              className={`h-full rounded-pill ${classeBarraProgresso} ${
                                modoAnimacao === 'normal'
                                  ? 'transition-all duration-300'
                                  : ''
                              }`}
                              style={{ width: `${resumo.percentual}%` }}
                            />
                          </div>
                          <span className="shrink-0 text-xs font-medium text-text-2 tabular-nums">
                            {resumo.percentual}%
                          </span>
                        </div>
                      </div>

                      {confirmando ? (
                        <div
                          role="region"
                          aria-label={`Confirmar exclusão de ${mapa.titulo}`}
                          className="mt-auto flex flex-col gap-3 rounded-row border border-late-border bg-late-bg p-3 text-xs text-late-text"
                        >
                          <div className="flex items-start gap-2">
                            <AlertTriangle
                              size={15}
                              strokeWidth={1.5}
                              className="mt-0.5 shrink-0 text-late-icon"
                              aria-hidden="true"
                            />
                            <p className="min-w-0 break-words leading-relaxed">
                              Excluir <strong>{mapa.titulo}</strong>?{' '}
                              {resumo.totalObjetivos === 0 &&
                              resumo.totalTarefas === 0
                                ? 'Este mapa está vazio (0 objetivos e 0 tarefas).'
                                : `Isso removerá ${formatarContagem(resumo.totalObjetivos, 'objetivo', 'objetivos')} e ${formatarContagem(resumo.totalTarefas, 'tarefa', 'tarefas')}.`}
                              {(() => {
                                const linksRecebidos =
                                  contarLinksApontandoParaMapa(
                                    estado.mapas,
                                    mapa.id,
                                  );
                                if (linksRecebidos === 0) {
                                  return null;
                                }
                                return ` Também removerá ${formatarContagem(linksRecebidos, 'link em outro mapa', 'links em outros mapas')}.`;
                              })()}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                aoConfirmarExclusao(mapa.id, mapa.titulo)
                              }
                              className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-pill bg-btn-primary-bg px-3.5 text-xs font-medium text-btn-primary-text transition-opacity hover:opacity-90"
                            >
                              Confirmar exclusão
                            </button>
                            <button
                              ref={refBotaoCancelarExclusao}
                              type="button"
                              onClick={() => {
                                alvoFocoPendenteRef.current = {
                                  tipo: 'cancelar-exclusao',
                                  mapaId: mapa.id,
                                };
                                setConfirmandoExclusaoId(null);
                              }}
                              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3.5 text-xs font-medium text-text transition-colors hover:bg-fill-subtle"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => aoAbrirMapa(mapa.id)}
                            aria-label={`Abrir mapa ${mapa.titulo}`}
                            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-pill bg-btn-primary-bg px-4 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
                          >
                            <span>Abrir mapa</span>
                            <ArrowUpRight
                              size={15}
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setConfirmandoExclusaoId(null);
                              setPainelMapa({ modo: 'editar', mapaId: mapa.id });
                            }}
                            aria-label={`Renomear mapa ${mapa.titulo}`}
                            title="Renomear ou editar mapa"
                            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-surface text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
                          >
                            <Pencil
                              size={15}
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          </button>

                          <button
                            ref={(el) => {
                              if (el) {
                                refsBotaoExcluir.current.set(mapa.id, el);
                              } else {
                                refsBotaoExcluir.current.delete(mapa.id);
                              }
                            }}
                            type="button"
                            onClick={() => setConfirmandoExclusaoId(mapa.id)}
                            aria-label={`Excluir mapa ${mapa.titulo}`}
                            title="Excluir mapa"
                            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-surface text-text-2 transition-colors hover:border-late-border hover:bg-late-bg hover:text-late-text"
                          >
                            <Trash2
                              size={15}
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      </div>

      {painelMapa?.modo === 'criar' && (
        <FormularioMapa
          key="criar-mapa"
          modo="criar"
          corInicial={corSugeridaNovoMapa}
          aoSalvar={aoSalvarFormularioMapa}
          aoFechar={() => setPainelMapa(null)}
        />
      )}

      {painelMapa?.modo === 'editar' && mapaEmEdicao && (
        <FormularioMapa
          key={`editar-${mapaEmEdicao.id}-${revisaoHistorico}`}
          modo="editar"
          tituloInicial={mapaEmEdicao.titulo}
          descricaoInicial={mapaEmEdicao.descricao}
          corInicial={mapaEmEdicao.cor}
          iconeInicial={mapaEmEdicao.icone}
          aoSalvar={aoSalvarFormularioMapa}
          aoFechar={() => setPainelMapa(null)}
        />
      )}
    </main>
  );
}
