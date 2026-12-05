import { Flag } from 'lucide-react';
import type { NivelPrioridade } from '../dominio/tipos';

interface SeloPrioridadeProps {
  readonly prioridade: NivelPrioridade;
}

const CONFIG_PRIORIDADE: Readonly<
  Record<
    NivelPrioridade,
    {
      readonly rotulo: string;
      readonly classePilula: string;
      readonly classeIcone: string;
    }
  >
> = {
  alta: {
    rotulo: 'Prioridade alta',
    classePilula: 'border-priority-border bg-priority-bg text-priority-text',
    classeIcone: 'text-priority-icon',
  },
  media: {
    rotulo: 'Prioridade média',
    classePilula: 'border-border bg-fill-subtle text-text',
    classeIcone: 'text-text-2',
  },
  baixa: {
    rotulo: 'Prioridade baixa',
    classePilula: 'border-border bg-canvas text-text-2',
    classeIcone: 'text-text-2',
  },
};

export function SeloPrioridade({ prioridade }: SeloPrioridadeProps) {
  const config = CONFIG_PRIORIDADE[prioridade];

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-[5px] rounded-pill border px-[10px] py-[3px] text-xs font-medium ${config.classePilula}`}
    >
      <Flag
        size={13}
        strokeWidth={1.5}
        className={`shrink-0 ${config.classeIcone}`}
        aria-hidden="true"
      />
      <span>{config.rotulo}</span>
    </span>
  );
}
