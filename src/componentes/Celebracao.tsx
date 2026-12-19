import { useEffect, useState, type FormEvent } from 'react';
import { Award, Gift, X } from 'lucide-react';
import { resolverModoAnimacao } from '../dominio/conquistas';
import type { PreferenciaAnimacoes } from '../dominio/tipos';
import type {
  FeedbackAtivo,
  FeedbackCelebracaoObjetivo,
  FeedbackMarcoAtingido,
  FeedbackTarefaConcluida,
} from '../estado/contexto';
import { AnelDeProgresso } from './AnelDeProgresso';
import { formatarNumeroUmaCasa } from './formatadoresHierarquia';
import { usePrefereMovimentoReduzido } from './usePrefereMovimentoReduzido';

const TEMPO_AVISO_TAREFA_MS = 3500;
const TEMPO_AVISO_MARCO_MS = 4500;
const DURACAO_PULSO_CELEBRACAO_MS = 2500;

const ANGULOS_RAIOS_BURST = [0, 45, 90, 135, 180, 225, 270, 315] as const;

function formatarMensagemTarefa(aviso: FeedbackTarefaConcluida): string {
  if (aviso.quantidadeConcluida > 1) {
    if (aviso.totalHoje > 0 && aviso.feitasHoje > 0) {
      return `${aviso.quantidadeConcluida} tarefas concluídas · ${aviso.feitasHoje} de ${aviso.totalHoje} hoje`;
    }
    return `${aviso.quantidadeConcluida} tarefas concluídas`;
  }

  if (aviso.totalHoje > 0 && aviso.feitasHoje > 0) {
    return `Tarefa ${aviso.feitasHoje} de ${aviso.totalHoje} hoje`;
  }

  return 'Tarefa concluída';
}

function IconeCheckAnimado({ animar }: { readonly animar: boolean }) {
  return (
    <span
      className="relative inline-flex h-5 w-5 shrink-0 items-center justify-center"
      aria-hidden="true"
    >
      {animar && (
        <span className="animacao-onda-check pointer-events-none absolute inset-0 rounded-pill border border-done-icon" />
      )}
      <svg
        width={18}
        height={18}
        viewBox="0 0 24 24"
        fill="none"
        className={`text-done-icon ${animar ? 'animacao-check-tarefa' : ''}`}
      >
        <circle
          cx="12"
          cy="12"
          r="9.5"
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <path
          d="M8 12.4 10.8 15.2 16.2 9.4"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={animar ? 'animacao-check-traco' : undefined}
        />
      </svg>
    </span>
  );
}

function SeloConquistaAnimado({ animar }: { readonly animar: boolean }) {
  return (
    <span
      className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center"
      aria-hidden="true"
    >
      {animar && (
        <svg
          width={56}
          height={56}
          viewBox="0 0 56 56"
          className="pointer-events-none absolute -inset-2 overflow-visible"
        >
          {ANGULOS_RAIOS_BURST.map((angulo, indice) => (
            <line
              key={angulo}
              x1="28"
              y1="6.5"
              x2="28"
              y2="2"
              stroke={
                indice % 2 === 0 ? 'var(--done-icon)' : 'var(--priority-icon)'
              }
              strokeWidth="1.75"
              strokeLinecap="round"
              transform={`rotate(${angulo} 28 28)`}
              className="animacao-raio-burst"
            />
          ))}
        </svg>
      )}
      <span
        className={`inline-flex h-10 w-10 items-center justify-center rounded-pill border border-done-border bg-done-bg text-done-icon ${
          animar ? 'animacao-selo-conquista' : ''
        }`}
      >
        <Award size={19} strokeWidth={1.5} />
      </span>
    </span>
  );
}

interface CartaoCelebracaoProps {
  readonly item: FeedbackCelebracaoObjetivo;
  readonly modoAnimacao: PreferenciaAnimacoes;
  readonly aoSalvarReflexao: (
    conquistaId: string,
    reflexao: string | null,
  ) => void;
  readonly aoDispensar: (conquistaId: string) => void;
}

function CartaoCelebracao({
  item,
  modoAnimacao,
  aoSalvarReflexao,
  aoDispensar,
}: CartaoCelebracaoProps) {
  const [reflexao, setReflexao] = useState('');
  const [salva, setSalva] = useState(false);
  const [pulsando, setPulsando] = useState(modoAnimacao === 'normal');

  useEffect(() => {
    if (modoAnimacao !== 'normal') {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setPulsando(false);
    }, DURACAO_PULSO_CELEBRACAO_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [modoAnimacao]);

  function aoEnviarReflexao(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const texto = reflexao.trim();
    aoSalvarReflexao(item.conquistaId, texto.length > 0 ? texto : null);
    setSalva(true);
  }

  const idCampoReflexao = `celebracao-reflexao-${item.conquistaId}`;
  const animacaoAtiva = modoAnimacao === 'normal';
  const mostrarBrilhoAnimado = animacaoAtiva && pulsando;
  const mostrarBrilhoEstatico =
    modoAnimacao === 'reduzida' || (animacaoAtiva && !pulsando);

  return (
    <section
      role="region"
      aria-label={`Celebração de ${item.tituloObjetivo}`}
      data-animacao={modoAnimacao}
      className={`pointer-events-auto relative w-full max-w-sm ${
        animacaoAtiva ? 'animacao-entrada-celebracao' : ''
      }`}
    >
      {mostrarBrilhoAnimado && (
        <div
          aria-hidden="true"
          className="animacao-brilho-celebracao pointer-events-none absolute -inset-1.5 rounded-[20px] blur-sm"
        />
      )}
      {mostrarBrilhoEstatico && (
        <div
          aria-hidden="true"
          className="brilho-celebracao-estatico pointer-events-none absolute -inset-1.5 rounded-[20px] blur-sm"
        />
      )}

      <div className="relative flex flex-col gap-3.5 overflow-hidden rounded-card border border-done-border bg-surface p-4 shadow-md">
        {mostrarBrilhoAnimado && (
          <div
            aria-hidden="true"
            className="animacao-shimmer-card pointer-events-none absolute inset-y-0 left-0 w-1/2"
          />
        )}

        <div className="relative flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3.5">
            <SeloConquistaAnimado animar={animacaoAtiva} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-done-text">
                {item.ehMeta ? 'Meta concluída' : 'Objetivo concluído'}
              </p>
              <h3 className="truncate text-sm font-semibold tracking-[-0.015em] text-text">
                {item.tituloObjetivo}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={() => aoDispensar(item.conquistaId)}
            aria-label="Dispensar celebração"
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
          >
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <dl className="relative grid grid-cols-3 gap-2 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3 py-2.5 text-center tabular-nums">
          <div
            className={animacaoAtiva ? 'animacao-metrica-cascata' : undefined}
            style={animacaoAtiva ? { animationDelay: '0.06s' } : undefined}
          >
            <dt className="text-[11px] text-text-2">Concluídas</dt>
            <dd className="mt-0.5 text-xs font-semibold text-text">
              {item.resumo.tarefas}{' '}
              {item.resumo.tarefas === 1 ? 'tarefa' : 'tarefas'}
            </dd>
          </div>
          <div
            className={animacaoAtiva ? 'animacao-metrica-cascata' : undefined}
            style={animacaoAtiva ? { animationDelay: '0.12s' } : undefined}
          >
            <dt className="text-[11px] text-text-2">Dias ativos</dt>
            <dd className="mt-0.5 text-xs font-semibold text-text">
              {item.resumo.dias} {item.resumo.dias === 1 ? 'dia' : 'dias'}
            </dd>
          </div>
          <div
            className={animacaoAtiva ? 'animacao-metrica-cascata' : undefined}
            style={animacaoAtiva ? { animationDelay: '0.18s' } : undefined}
          >
            <dt className="text-[11px] text-text-2">Ritmo médio</dt>
            <dd className="mt-0.5 text-xs font-semibold text-text">
              {formatarNumeroUmaCasa(item.resumo.ritmoMedio)}/dia
            </dd>
          </div>
        </dl>

        {item.recompensa && (
          <div className="relative flex items-start gap-2 rounded-row border border-done-border bg-done-bg px-3 py-2.5">
            <Gift
              size={15}
              strokeWidth={1.5}
              className="mt-0.5 shrink-0 text-done-icon"
              aria-hidden="true"
            />
            <p className="text-xs text-done-text">
              <strong className="font-semibold">Sua recompensa:</strong>{' '}
              {item.recompensa}
            </p>
          </div>
        )}

        <form onSubmit={aoEnviarReflexao} className="relative flex flex-col gap-2">
          <label
            htmlFor={idCampoReflexao}
            className="text-xs font-medium text-text"
          >
            O que quero lembrar desta conquista
          </label>
          <input
            id={idCampoReflexao}
            type="text"
            value={reflexao}
            onChange={(evento) => {
              setReflexao(evento.target.value);
              setSalva(false);
            }}
            placeholder="Opcional: uma frase sobre o que funcionou bem..."
            className="min-h-[44px] rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3 text-xs text-text placeholder:text-text-3"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            {salva ? (
              <span
                role="status"
                className="text-xs font-medium text-done-text"
              >
                Lembrança salva em Mapa → Resumo.
              </span>
            ) : (
              <span className="text-[11px] text-text-2">
                Salva no Histórico de conquistas
              </span>
            )}

            <button
              type="submit"
              className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center rounded-pill bg-btn-primary-bg px-3.5 text-xs font-medium text-btn-primary-text transition-opacity hover:opacity-90"
            >
              Salvar lembrança
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

interface AvisoMarcoItemProps {
  readonly marco: FeedbackMarcoAtingido;
  readonly modoAnimacao: PreferenciaAnimacoes;
  readonly aoDispensar: (id: string) => void;
}

function AvisoMarcoItem({
  marco,
  modoAnimacao,
  aoDispensar,
}: AvisoMarcoItemProps) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      aoDispensar(marco.id);
    }, TEMPO_AVISO_MARCO_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [marco.id, aoDispensar]);

  const animacaoAtiva = modoAnimacao === 'normal';

  return (
    <div
      role="status"
      aria-live="polite"
      data-animacao={modoAnimacao}
      className={`pointer-events-auto relative flex max-w-full shrink-0 items-center gap-2.5 overflow-hidden rounded-card border border-done-border bg-surface px-3.5 py-2.5 shadow-md ${
        animacaoAtiva ? 'animacao-entrada-aviso' : ''
      }`}
    >
      <AnelDeProgresso
        percentual={marco.percentualAtual}
        tamanho={32}
        espessura={3}
        animar
        modoAnimacao={modoAnimacao}
      />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-done-text tabular-nums">
          Marco de {marco.marco}% atingido
        </p>
        <p className="truncate text-xs text-text-2">{marco.tituloObjetivo}</p>
      </div>
      <button
        type="button"
        onClick={() => aoDispensar(marco.id)}
        aria-label="Dispensar aviso de marco"
        className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
      >
        <X size={15} strokeWidth={1.5} aria-hidden="true" />
      </button>
    </div>
  );
}

export interface CelebracaoProps {
  readonly feedback: FeedbackAtivo;
  readonly preferenciaAnimacoes: PreferenciaAnimacoes;
  readonly painelLateralAberto?: boolean;
  readonly reservarRodapeMobile?: boolean;
  readonly ocultoPorMenuMobile?: boolean;
  readonly aoDispensarTarefa: () => void;
  readonly aoDispensarMarco: (id?: string) => void;
  readonly aoDispensarCelebracao: (conquistaId?: string) => void;
  readonly aoSalvarReflexao: (
    conquistaId: string,
    reflexao: string | null,
  ) => void;
}

export function Celebracao({
  feedback,
  preferenciaAnimacoes,
  painelLateralAberto = false,
  reservarRodapeMobile = false,
  ocultoPorMenuMobile = false,
  aoDispensarTarefa,
  aoDispensarMarco,
  aoDispensarCelebracao,
  aoSalvarReflexao,
}: CelebracaoProps) {
  const prefereMovimentoReduzido = usePrefereMovimentoReduzido();
  const modoAnimacao = resolverModoAnimacao(
    preferenciaAnimacoes,
    prefereMovimentoReduzido,
  );
  const { avisoTarefa, marcos, celebracoes } = feedback;

  useEffect(() => {
    if (!avisoTarefa) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      aoDispensarTarefa();
    }, TEMPO_AVISO_TAREFA_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [avisoTarefa, aoDispensarTarefa]);

  if (!avisoTarefa && marcos.length === 0 && celebracoes.length === 0) {
    return null;
  }

  const animacaoAtiva = modoAnimacao === 'normal';
  const percentualHoje =
    avisoTarefa && avisoTarefa.totalHoje > 0
      ? Math.min(
          100,
          Math.round((avisoTarefa.feitasHoje / avisoTarefa.totalHoje) * 100),
        )
      : null;

  const posicaoMobile = painelLateralAberto
    ? 'topo-painel'
    : reservarRodapeMobile
      ? 'acima-rodape'
      : 'rodape';
  const temCartaoCelebracao = celebracoes.length > 0;
  const classePosicao = painelLateralAberto
    ? `fixed top-1.5 left-2.5 z-40 gap-1.5 ${
        temCartaoCelebracao ? 'right-2.5' : 'right-[64px]'
      } sm:absolute sm:top-auto sm:right-auto sm:bottom-4 sm:left-4 sm:z-30 sm:gap-2.5`
    : reservarRodapeMobile
      ? 'absolute inset-x-3 top-[64px] bottom-[calc(76px+var(--safe-bottom))] z-30 justify-end gap-2.5 md:inset-x-auto md:top-auto md:bottom-4 md:left-4'
      : 'absolute right-4 bottom-4 left-4 z-30 gap-2.5 sm:right-auto sm:bottom-4 sm:left-4';

  const classeListaCelebracoes =
    reservarRodapeMobile && !painelLateralAberto
      ? 'flex min-h-0 w-full shrink flex-col gap-3 overflow-y-auto p-1.5 md:max-h-[75vh] md:p-3.5'
      : 'flex max-h-[calc(100vh-190px)] w-full flex-col gap-3 overflow-y-auto p-1.5 sm:max-h-[75vh] sm:p-3.5';

  return (
    <div
      aria-label="Feedback de progresso"
      data-posicao-mobile={posicaoMobile}
      className={`pointer-events-none ${
        ocultoPorMenuMobile ? 'hidden md:flex' : 'flex'
      } flex-col items-start sm:max-w-sm ${classePosicao}`}
    >
      {celebracoes.length > 0 && (
        <div className={classeListaCelebracoes}>
          {celebracoes.map((item) => (
            <CartaoCelebracao
              key={item.conquistaId}
              item={item}
              modoAnimacao={modoAnimacao}
              aoSalvarReflexao={aoSalvarReflexao}
              aoDispensar={(id) => aoDispensarCelebracao(id)}
            />
          ))}
        </div>
      )}

      {marcos.map((marco) => (
        <AvisoMarcoItem
          key={marco.id}
          marco={marco}
          modoAnimacao={modoAnimacao}
          aoDispensar={(id) => aoDispensarMarco(id)}
        />
      ))}

      {avisoTarefa && (
        <div
          key={avisoTarefa.id}
          role="status"
          aria-live="polite"
          data-animacao={modoAnimacao}
          className={`pointer-events-auto max-w-full shrink-0 overflow-hidden rounded-card border border-done-border bg-surface shadow-md ${
            animacaoAtiva ? 'animacao-entrada-aviso' : ''
          }`}
        >
          <div className="flex items-center gap-2.5 bg-done-bg py-1 pr-1.5 pl-3.5">
            <IconeCheckAnimado animar={animacaoAtiva} />
            <div className="flex min-w-0 flex-col gap-1 py-1">
              <span className="text-xs font-medium text-done-text tabular-nums">
                {formatarMensagemTarefa(avisoTarefa)}
              </span>
              {percentualHoje !== null && (
                <div
                  className="h-1 w-28 overflow-hidden rounded-pill bg-surface/80"
                  aria-hidden="true"
                >
                  <div
                    className={`h-full rounded-pill bg-done-icon ${
                      animacaoAtiva ? 'transition-all duration-700 ease-out' : ''
                    }`}
                    style={{ width: `${percentualHoje}%` }}
                  />
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={aoDispensarTarefa}
              aria-label="Dispensar aviso de tarefa"
              className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-done-text transition-colors hover:bg-surface/70"
            >
              <X size={14} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
