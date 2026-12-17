import type { CorCategoria, PreferenciaAnimacoes } from '../dominio/tipos';
import { obterEstiloCorCategoria } from './estiloCorCategoria';

interface AnelDeProgressoProps {
  readonly percentual: number;
  readonly corCategoria?: CorCategoria | null;
  readonly concluido?: boolean;
  readonly tamanho?: number;
  readonly espessura?: number;
  readonly animar?: boolean;
  readonly modoAnimacao?: PreferenciaAnimacoes;
  readonly exibirTexto?: boolean;
  readonly ariaLabel?: string;
}

export function AnelDeProgresso({
  percentual,
  corCategoria = null,
  concluido = false,
  tamanho = 36,
  espessura = 3,
  animar = false,
  modoAnimacao = 'normal',
  exibirTexto = false,
  ariaLabel,
}: AnelDeProgressoProps) {
  const limitado = Math.max(0, Math.min(100, Math.round(percentual)));
  const raio = (tamanho - espessura) / 2;
  const circunferencia = 2 * Math.PI * raio;
  const deslocamento = circunferencia * (1 - limitado / 100);
  const permiteAnimacao = modoAnimacao === 'normal';
  const estiloCor = !concluido ? obterEstiloCorCategoria(corCategoria) : null;
  const corTraco = estiloCor ? estiloCor.varIcon : 'var(--done-icon)';

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${
        animar && permiteAnimacao ? 'animacao-anel-marco' : ''
      }`}
      style={{ width: tamanho, height: tamanho }}
      data-animando={animar && permiteAnimacao ? 'true' : undefined}
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
    >
      {animar && permiteAnimacao && (
        <span
          aria-hidden="true"
          className="animacao-onda-check pointer-events-none absolute inset-0 rounded-pill border border-done-icon"
        />
      )}
      <svg
        width={tamanho}
        height={tamanho}
        viewBox={`0 0 ${tamanho} ${tamanho}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={tamanho / 2}
          cy={tamanho / 2}
          r={raio}
          fill="none"
          stroke="var(--fill-subtle)"
          strokeWidth={espessura}
        />
        <circle
          cx={tamanho / 2}
          cy={tamanho / 2}
          r={raio}
          fill="none"
          stroke={corTraco}
          strokeWidth={espessura}
          strokeLinecap="round"
          strokeDasharray={circunferencia}
          strokeDashoffset={deslocamento}
          style={
            permiteAnimacao
              ? { transition: 'stroke-dashoffset 0.7s ease-out' }
              : undefined
          }
        />
      </svg>
      {exibirTexto && (
        <span className="absolute text-[10px] font-semibold text-text tabular-nums">
          {limitado}%
        </span>
      )}
    </span>
  );
}
