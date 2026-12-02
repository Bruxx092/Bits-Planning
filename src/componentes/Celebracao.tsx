import { useEffect, useState, type FormEvent } from 'react';
import { Award, CheckCircle2, Gift, X } from 'lucide-react';
import { resolverModoAnimacao } from '../dominio/conquistas';
import type { PreferenciaAnimacoes } from '../dominio/tipos';
import type {
  FeedbackAtivo,
  FeedbackCelebracaoObjetivo,
  FeedbackMarcoAtingido,
  FeedbackTarefaConcluida,
} from '../estado/contexto';
import { AnelDeProgresso } from './AnelDeProgresso';
import { usePrefereMovimentoReduzido } from './usePrefereMovimentoReduzido';

const TEMPO_AVISO_TAREFA_MS = 3500;
const TEMPO_AVISO_MARCO_MS = 4500;
const DURACAO_PULSO_CELEBRACAO_MS = 2500;

function formatarNumeroBr(valor: number): string {
  return Number.isInteger(valor)
    ? String(valor)
    : valor.toFixed(1).replace('.', ',');
}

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
  const mostrarBrilhoAnimado = modoAnimacao === 'normal' && pulsando;
  const mostrarBrilhoEstatico =
    modoAnimacao === 'reduzida' || (modoAnimacao === 'normal' && !pulsando);

  return (
    <section
      role="region"
      aria-label={`Celebração de ${item.tituloObjetivo}`}
      data-animacao={modoAnimacao}
      className="pointer-events-auto relative w-full max-w-sm"
    >
      {mostrarBrilhoAnimado && (
        <div
          aria-hidden="true"
          className="animacao-brilho-celebracao pointer-events-none absolute -inset-2 rounded-[20px] blur-md"
        />
      )}
      {mostrarBrilhoEstatico && (
        <div
          aria-hidden="true"
          className="brilho-celebracao-estatico pointer-events-none absolute -inset-1.5 rounded-[20px] blur-sm"
        />
      )}

      <div className="relative flex flex-col gap-3.5 rounded-card border border-done-border bg-surface p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <span
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pill border border-done-border bg-done-bg text-done-icon"
              aria-hidden="true"
            >
              <Award size={18} strokeWidth={1.5} />
            </span>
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

        <dl className="grid grid-cols-3 gap-2 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3 py-2.5 text-center tabular-nums">
          <div>
            <dt className="text-[11px] text-text-2">Concluídas</dt>
            <dd className="mt-0.5 text-xs font-semibold text-text">
              {item.resumo.tarefas}{' '}
              {item.resumo.tarefas === 1 ? 'tarefa' : 'tarefas'}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-text-2">Dias ativos</dt>
            <dd className="mt-0.5 text-xs font-semibold text-text">
              {item.resumo.dias} {item.resumo.dias === 1 ? 'dia' : 'dias'}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-text-2">Ritmo médio</dt>
            <dd className="mt-0.5 text-xs font-semibold text-text">
              {formatarNumeroBr(item.resumo.ritmoMedio)}/dia
            </dd>
          </div>
        </dl>

        {item.recompensa && (
          <div className="flex items-start gap-2 rounded-row border border-done-border bg-done-bg px-3 py-2.5">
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

        <form onSubmit={aoEnviarReflexao} className="flex flex-col gap-2">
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

          <div className="flex items-center justify-between gap-2 pt-0.5">
            {salva ? (
              <span
                role="status"
                className="text-xs font-medium text-done-text"
              >
                Lembrança salva no histórico.
              </span>
            ) : (
              <span className="text-[11px] text-text-2">Opcional</span>
            )}

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill bg-btn-primary-bg px-3.5 text-xs font-medium text-btn-primary-text transition-opacity hover:opacity-90"
              >
                Salvar lembrança
              </button>
            </div>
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

  return (
    <div
      role="status"
      aria-live="polite"
      data-animacao={modoAnimacao}
      className="pointer-events-auto flex items-center gap-2.5 rounded-card border border-done-border bg-surface px-3.5 py-2.5 shadow-sm"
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

  return (
    <div
      aria-label="Feedback de progresso"
      className="pointer-events-none absolute right-4 bottom-4 left-4 z-30 flex flex-col items-end gap-2.5 sm:left-auto sm:max-w-sm"
    >
      {celebracoes.length > 0 && (
        <div className="flex max-h-[75vh] w-full flex-col gap-3 overflow-y-auto p-1">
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
          className="pointer-events-auto flex items-center gap-2 rounded-pill border border-done-border bg-done-bg py-1 pr-1.5 pl-3.5 shadow-sm"
        >
          <CheckCircle2
            size={16}
            strokeWidth={1.5}
            className={`shrink-0 text-done-icon ${
              modoAnimacao === 'normal' ? 'animacao-check-tarefa' : ''
            }`}
            aria-hidden="true"
          />
          <span className="text-xs font-medium text-done-text tabular-nums">
            {formatarMensagemTarefa(avisoTarefa)}
          </span>
          <button
            type="button"
            onClick={aoDispensarTarefa}
            aria-label="Dispensar aviso de tarefa"
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-done-text transition-colors hover:bg-surface/60"
          >
            <X size={14} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
