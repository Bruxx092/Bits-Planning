import {
  BaseEdge,
  getBezierPath,
  Position,
  type Edge,
  type EdgeProps,
} from '@xyflow/react';
import {
  calcularPontosTrilho,
  construirPathOrtogonalArredondado,
  type LadoHandleMapa,
  type PlanoTrilhoAresta,
} from './roteamentoArestasMapa';

export const TIPO_ARESTA_MAPA = 'roteada' as const;

export interface DadosArestaMapa extends Record<string, unknown> {
  readonly tipoRelacao: 'hierarquia' | 'dependencia';
  readonly modoRota: 'bezier' | 'trilho';
  readonly planoTrilho?: PlanoTrilhoAresta;
}

export type ArestaMapaFlow = Edge<DadosArestaMapa, typeof TIPO_ARESTA_MAPA>;

function positionParaLado(posicao: Position): LadoHandleMapa {
  switch (posicao) {
    case Position.Left:
      return 'esquerda';
    case Position.Right:
      return 'direita';
    case Position.Top:
      return 'topo';
    case Position.Bottom:
      return 'baixo';
  }
}

export function ArestaMapa({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  style,
  markerStart,
  markerEnd,
  interactionWidth,
}: EdgeProps<ArestaMapaFlow>) {
  let edgePath: string;

  if (data?.modoRota === 'trilho' && data.planoTrilho) {
    const pontos = calcularPontosTrilho(
      { x: sourceX, y: sourceY },
      { x: targetX, y: targetY },
      data.planoTrilho,
      positionParaLado(sourcePosition),
      positionParaLado(targetPosition),
    );
    edgePath = construirPathOrtogonalArredondado(pontos);
  } else {
    const [bezierPath] = getBezierPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
    });
    edgePath = bezierPath;
  }

  return (
    <BaseEdge
      id={id}
      path={edgePath}
      markerStart={markerStart}
      markerEnd={markerEnd}
      interactionWidth={interactionWidth ?? 20}
      data-tipo-relacao={data?.tipoRelacao}
      data-modo-rota={data?.modoRota ?? 'bezier'}
      style={{
        strokeLinejoin: 'round',
        ...style,
      }}
    />
  );
}
