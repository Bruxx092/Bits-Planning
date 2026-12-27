import { ArrowLeft, Map as IconeMapa } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { MapaPlanejamento } from '../dominio/tipos';
import { ROTA_MENU_INICIAL, rotaMapa } from './rotasMapa';

export interface EstadoSemMapaProps {
  readonly variante: 'sem-mapas' | 'nao-encontrado';
  readonly mapaFallback?: MapaPlanejamento | null;
}

export function EstadoSemMapa({
  variante,
  mapaFallback = null,
}: EstadoSemMapaProps) {
  const ehNaoEncontrado = variante === 'nao-encontrado';

  return (
    <main className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto bg-canvas px-4 py-8">
      <section className="w-full max-w-md rounded-card border-[length:var(--hairline)] border-border bg-surface p-6 text-center">
        <span
          className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-pill bg-fill-subtle text-text-2"
          aria-hidden="true"
        >
          <IconeMapa size={18} strokeWidth={1.5} />
        </span>

        <h2 className="mt-3 text-base font-semibold tracking-[-0.015em] text-text">
          {ehNaoEncontrado ? 'Mapa não encontrado' : 'Nenhum mapa ativo'}
        </h2>

        <p className="mt-1.5 text-sm text-text-2">
          {ehNaoEncontrado
            ? 'Este mapa pode ter sido excluído ou o endereço não existe mais.'
            : 'Crie ou selecione um mapa no Menu Inicial para organizar metas, objetivos e tarefas.'}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            to={ROTA_MENU_INICIAL}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-pill bg-btn-primary-bg px-5 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
          >
            <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
            Ir para Mapas
          </Link>

          {ehNaoEncontrado && mapaFallback && (
            <Link
              to={rotaMapa(mapaFallback.id)}
              className="inline-flex min-h-[44px] max-w-full items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
            >
              <IconeMapa
                size={15}
                strokeWidth={1.5}
                className="shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">Abrir {mapaFallback.titulo}</span>
            </Link>
          )}
        </div>
      </section>
    </main>
  );
}
