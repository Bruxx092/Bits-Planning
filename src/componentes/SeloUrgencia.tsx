import { AlertCircle, AlertTriangle, Clock, Gauge } from 'lucide-react';
import type { NivelUrgencia } from '../dominio/prioridade';

interface SeloUrgenciaProps {
  readonly urgencia: NivelUrgencia;
}

const CONFIG_URGENCIA: Readonly<
  Record<
    NivelUrgencia,
    {
      readonly rotulo: string;
      readonly classePilula: string;
      readonly classeIcone: string;
    }
  >
> = {
  critica: {
    rotulo: 'Urgência crítica',
    classePilula: 'border-late-border bg-late-bg text-late-text',
    classeIcone: 'text-late-icon',
  },
  alta: {
    rotulo: 'Urgência alta',
    classePilula: 'border-priority-border bg-priority-bg text-priority-text',
    classeIcone: 'text-priority-icon',
  },
  media: {
    rotulo: 'Urgência média',
    classePilula: 'border-border bg-fill-subtle text-text',
    classeIcone: 'text-text-2',
  },
  baixa: {
    rotulo: 'Urgência baixa',
    classePilula: 'border-border bg-canvas text-text-2',
    classeIcone: 'text-text-2',
  },
};

export function SeloUrgencia({ urgencia }: SeloUrgenciaProps) {
  const config = CONFIG_URGENCIA[urgencia];

  return (
    <span
      className={`inline-flex items-center gap-[5px] rounded-pill border px-[10px] py-[3px] text-xs font-medium ${config.classePilula}`}
    >
      {urgencia === 'critica' && (
        <AlertTriangle
          size={13}
          strokeWidth={1.5}
          className={`shrink-0 ${config.classeIcone}`}
          aria-hidden="true"
        />
      )}
      {urgencia === 'alta' && (
        <AlertCircle
          size={13}
          strokeWidth={1.5}
          className={`shrink-0 ${config.classeIcone}`}
          aria-hidden="true"
        />
      )}
      {urgencia === 'media' && (
        <Gauge
          size={13}
          strokeWidth={1.5}
          className={`shrink-0 ${config.classeIcone}`}
          aria-hidden="true"
        />
      )}
      {urgencia === 'baixa' && (
        <Clock
          size={13}
          strokeWidth={1.5}
          className={`shrink-0 ${config.classeIcone}`}
          aria-hidden="true"
        />
      )}
      <span>{config.rotulo}</span>
    </span>
  );
}
