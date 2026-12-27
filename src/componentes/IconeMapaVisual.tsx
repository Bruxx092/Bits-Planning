import {
  BookOpen,
  Briefcase,
  Code2,
  Compass,
  Dumbbell,
  GraduationCap,
  Heart,
  Home,
  Map as IconeMapaPadrao,
  Rocket,
  Sparkles,
  Wallet,
} from 'lucide-react';
import type { IconeMapa } from '../dominio/tipos';

const COMPONENTES_ICONE_MAPA = {
  trabalho: Briefcase,
  estudos: BookOpen,
  pessoal: Home,
  codigo: Code2,
  saude: Heart,
  financas: Wallet,
  foguete: Rocket,
  formatura: GraduationCap,
  criativo: Sparkles,
  treino: Dumbbell,
  bussola: Compass,
} as const;

export interface IconeMapaVisualProps {
  readonly icone?: IconeMapa | null;
  readonly size?: number;
  readonly className?: string;
}

export function IconeMapaVisual({
  icone = null,
  size = 16,
  className,
}: IconeMapaVisualProps) {
  const Componente =
    (icone ? COMPONENTES_ICONE_MAPA[icone] : null) ?? IconeMapaPadrao;
  return (
    <Componente
      size={size}
      strokeWidth={1.5}
      className={className}
      aria-hidden="true"
    />
  );
}
