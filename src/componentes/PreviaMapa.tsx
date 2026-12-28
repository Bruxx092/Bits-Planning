import { useMemo } from 'react';
import { calcularVisaoGeralMapa } from '../dominio/mapas';
import type { MapaPlanejamento } from '../dominio/tipos';
import {
  corArestaHierarquia,
  obterEstiloCorCategoria,
} from './estiloCorCategoria';
import { IconeMapaVisual } from './IconeMapaVisual';

export interface PreviaMapaProps {
  readonly mapa: MapaPlanejamento;
  readonly aoAbrir: () => void;
}

export function PreviaMapa({ mapa, aoAbrir }: PreviaMapaProps) {
  const visao = useMemo(() => calcularVisaoGeralMapa(mapa), [mapa]);

  const escala = Math.max(
    visao.viewBox.largura / 960,
    visao.viewBox.altura / 480,
  );
  const tracoAresta = Math.min(14, Math.max(4, Math.round(4.5 * escala)));
  const tracoBorda = Math.min(10, Math.max(3, Math.round(3.5 * escala)));
  const tracoTracejado = `${tracoAresta * 2.2} ${tracoAresta * 1.6}`;

  return (
    <button
      type="button"
      onClick={aoAbrir}
      aria-label={`Abrir visão geral de ${mapa.titulo}`}
      className="group relative block h-36 min-h-[44px] w-full cursor-pointer overflow-hidden border-b-[length:var(--hairline)] border-border bg-canvas bg-[radial-gradient(circle,var(--border)_1px,transparent_1px)] bg-[length:14px_14px] p-2.5 text-left transition-colors hover:bg-fill-subtle/35 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus focus-visible:shadow-[inset_0_0_0_3px_var(--focus-halo)]"
    >
      {visao.vazio ? (
        <span className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-text-2">
          <span
            className="inline-flex h-8 w-8 items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-surface text-text-2 transition-colors group-hover:bg-fill-subtle"
            aria-hidden="true"
          >
            <IconeMapaVisual icone={mapa.icone} size={15} />
          </span>
          <span className="text-xs font-medium text-text-2">Canvas vazio</span>
        </span>
      ) : (
        <svg
          data-previa-mapa={mapa.id}
          viewBox={`${visao.viewBox.x} ${visao.viewBox.y} ${visao.viewBox.largura} ${visao.viewBox.altura}`}
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
          className="block h-full w-full"
        >
          <g data-camada="arestas">
            {visao.arestas.map((aresta) => {
              const ehBloqueio = aresta.tipo === 'bloqueio';
              const corTraco = ehBloqueio
                ? aresta.ativa
                  ? 'var(--priority-icon)'
                  : 'var(--done-icon)'
                : corArestaHierarquia(aresta.cor);

              return (
                <line
                  key={aresta.id}
                  x1={aresta.x1}
                  y1={aresta.y1}
                  x2={aresta.x2}
                  y2={aresta.y2}
                  stroke={corTraco}
                  strokeWidth={tracoAresta}
                  strokeLinecap="round"
                  strokeDasharray={ehBloqueio ? tracoTracejado : undefined}
                  opacity={ehBloqueio && !aresta.ativa ? 0.45 : 0.9}
                />
              );
            })}
          </g>

          <g data-camada="nos">
            {visao.nos.map((no) => {
              const estiloCor = obterEstiloCorCategoria(no.cor);
              const opacidadeNo = no.pausado ? 0.5 : 1;

              if (no.tipo === 'objetivo') {
                const corDestaque = no.concluido
                  ? 'var(--done-icon)'
                  : (estiloCor?.varIcon ?? null);
                const corBorda = no.concluido
                  ? 'var(--done-icon)'
                  : 'var(--border)';
                const larguraBarraInterna = Math.max(0, no.largura - 48);
                const larguraPreenchida = Math.round(
                  (larguraBarraInterna * Math.min(100, Math.max(0, no.percentual))) /
                    100,
                );

                return (
                  <g
                    key={no.id}
                    data-no-previa="objetivo"
                    opacity={opacidadeNo}
                  >
                    {no.recolhido && (
                      <rect
                        x={no.x + 12}
                        y={no.y + 12}
                        width={no.largura}
                        height={no.altura}
                        rx={20}
                        fill="var(--fill-subtle)"
                        stroke="var(--border)"
                        strokeWidth={tracoBorda}
                      />
                    )}
                    <rect
                      x={no.x}
                      y={no.y}
                      width={no.largura}
                      height={no.altura}
                      rx={20}
                      fill="var(--surface)"
                      stroke={corBorda}
                      strokeWidth={tracoBorda}
                    />
                    {corDestaque && (
                      <rect
                        x={no.x + 16}
                        y={no.y + 4}
                        width={no.largura - 32}
                        height={12}
                        rx={6}
                        fill={corDestaque}
                      />
                    )}
                    <circle
                      cx={no.x + 38}
                      cy={no.y + 52}
                      r={16}
                      fill={
                        no.concluido
                          ? 'var(--done-bg)'
                          : (estiloCor?.varBg ?? 'var(--fill-subtle)')
                      }
                      stroke={
                        no.concluido
                          ? 'var(--done-icon)'
                          : (estiloCor?.varIcon ?? 'var(--border)')
                      }
                      strokeWidth={Math.max(2, tracoBorda * 0.7)}
                    />
                    <rect
                      x={no.x + 66}
                      y={no.y + 40}
                      width={no.ehMeta ? no.largura - 96 : no.largura - 108}
                      height={14}
                      rx={7}
                      fill="var(--text)"
                      opacity={no.concluido ? 0.35 : 0.72}
                    />
                    <rect
                      x={no.x + 66}
                      y={no.y + 64}
                      width={Math.round((no.largura - 96) * 0.58)}
                      height={10}
                      rx={5}
                      fill="var(--text-2)"
                      opacity={0.45}
                    />
                    <rect
                      x={no.x + 24}
                      y={no.y + no.altura - 30}
                      width={larguraBarraInterna}
                      height={12}
                      rx={6}
                      fill="var(--fill-subtle)"
                    />
                    {larguraPreenchida > 0 && (
                      <rect
                        x={no.x + 24}
                        y={no.y + no.altura - 30}
                        width={larguraPreenchida}
                        height={12}
                        rx={6}
                        fill={corDestaque ?? 'var(--text)'}
                      />
                    )}
                  </g>
                );
              }

              if (no.tipo === 'linkMapa') {
                const corDestaque = estiloCor?.varIcon ?? null;
                return (
                  <g
                    key={no.id}
                    data-no-previa="linkMapa"
                    opacity={opacidadeNo}
                  >
                    <rect
                      x={no.x}
                      y={no.y}
                      width={no.largura}
                      height={no.altura}
                      rx={18}
                      fill="var(--surface)"
                      stroke="var(--border)"
                      strokeWidth={tracoBorda}
                      strokeDasharray={tracoTracejado}
                    />
                    {corDestaque && (
                      <rect
                        x={no.x + 16}
                        y={no.y + 4}
                        width={no.largura - 32}
                        height={10}
                        rx={5}
                        fill={corDestaque}
                      />
                    )}
                    <rect
                      x={no.x + 22}
                      y={no.y + 28}
                      width={26}
                      height={26}
                      rx={8}
                      fill={estiloCor?.varBg ?? 'var(--fill-subtle)'}
                      stroke={estiloCor?.varIcon ?? 'var(--border)'}
                      strokeWidth={Math.max(2, tracoBorda * 0.6)}
                    />
                    <rect
                      x={no.x + 58}
                      y={no.y + 34}
                      width={no.largura - 82}
                      height={14}
                      rx={7}
                      fill="var(--text)"
                      opacity={0.7}
                    />
                    <rect
                      x={no.x + 22}
                      y={no.y + no.altura - 30}
                      width={no.largura - 44}
                      height={12}
                      rx={6}
                      fill="var(--fill-subtle)"
                    />
                  </g>
                );
              }

              return (
                <g key={no.id} data-no-previa="tarefa" opacity={opacidadeNo}>
                  <rect
                    x={no.x}
                    y={no.y}
                    width={no.largura}
                    height={no.altura}
                    rx={14}
                    fill="var(--surface)"
                    stroke={no.concluido ? 'var(--done-icon)' : 'var(--border)'}
                    strokeWidth={tracoBorda}
                  />
                  {estiloCor && (
                    <rect
                      x={no.x + 4}
                      y={no.y + 10}
                      width={8}
                      height={no.altura - 20}
                      rx={4}
                      fill={estiloCor.varIcon}
                    />
                  )}
                  <circle
                    cx={no.x + 30}
                    cy={no.y + no.altura / 2}
                    r={10}
                    fill={
                      no.concluido ? 'var(--done-icon)' : 'var(--fill-subtle)'
                    }
                    stroke={
                      no.concluido ? 'var(--done-icon)' : 'var(--border)'
                    }
                    strokeWidth={Math.max(2, tracoBorda * 0.6)}
                  />
                  <rect
                    x={no.x + 52}
                    y={no.y + no.altura / 2 - 6}
                    width={no.largura - 74}
                    height={12}
                    rx={6}
                    fill="var(--text)"
                    opacity={no.concluido ? 0.28 : 0.6}
                  />
                </g>
              );
            })}
          </g>
        </svg>
      )}
    </button>
  );
}
