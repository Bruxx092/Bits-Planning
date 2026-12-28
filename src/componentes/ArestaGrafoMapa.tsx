import { BaseEdge, type EdgeProps } from '@xyflow/react';
import type { ArestaGrafoFlow } from './adaptadorGrafoMapa';
import { calcularPathArestaGrafo } from './layoutGrafoMapa';

export function ArestaGrafoMapa({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  data,
  style,
  markerStart,
  markerEnd,
  interactionWidth,
}: EdgeProps<ArestaGrafoFlow>) {
  const tipoRelacao = data?.tipoRelacao ?? 'hierarquia';
  const path = calcularPathArestaGrafo({
    sourceX,
    sourceY,
    targetX,
    targetY,
    tipoRelacao,
    raioOrigem: data?.raioOrigem ?? 14,
    raioDestino: data?.raioDestino ?? 14,
    curvatura: data?.curvatura,
  });

  if (path === null) {
    return null;
  }

  return (
    <BaseEdge
      id={id}
      path={path}
      markerStart={markerStart}
      markerEnd={markerEnd}
      interactionWidth={interactionWidth ?? 20}
      data-tipo-relacao={tipoRelacao}
      data-em-foco={data?.emFoco ? 'true' : undefined}
      data-esmaecida={data?.esmaecida ? 'true' : undefined}
      style={{
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        ...style,
      }}
    />
  );
}
