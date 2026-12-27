import { render } from '@testing-library/react';
import { Position, type EdgeProps } from '@xyflow/react';
import { describe, expect, it } from 'vitest';
import {
  ArestaMapa,
  TIPO_ARESTA_MAPA,
  type ArestaMapaFlow,
} from './ArestaMapa';

function criarPropsBase(
  parcial: Partial<EdgeProps<ArestaMapaFlow>> = {},
): EdgeProps<ArestaMapaFlow> {
  return {
    id: 'aresta:obj:1->tar:2',
    type: TIPO_ARESTA_MAPA,
    source: 'obj:1',
    target: 'tar:2',
    sourceX: 260,
    sourceY: 130,
    targetX: 662,
    targetY: 94,
    sourcePosition: Position.Right,
    targetPosition: Position.Top,
    selected: false,
    animated: false,
    selectable: true,
    deletable: true,
    interactionWidth: 20,
    style: {
      stroke: 'color-mix(in srgb, var(--cat-esmeralda-icon) 48%, var(--border))',
      strokeWidth: 1.5,
    },
    data: {
      tipoRelacao: 'hierarquia',
      modoRota: 'trilho',
      planoTrilho: {
        formato: 'barramento-horizontal',
        trunkX: 290,
        railY: 70,
      },
    },
    ...parcial,
  };
}

describe('ArestaMapa (#86)', () => {
  it('renderiza path ortogonal arredondado com classe react-flow__edge-path, cor de categoria e faixa de interação', () => {
    const { container } = render(
      <svg>
        <ArestaMapa {...criarPropsBase()} />
      </svg>,
    );

    const caminho = container.querySelector('path.react-flow__edge-path');
    expect(caminho).not.toBeNull();
    const d = caminho?.getAttribute('d') ?? '';
    expect(d.startsWith('M 260 130')).toBe(true);
    expect(d).toContain('Q 290 130');
    expect(d).toContain('Q 290 70');
    expect(d).toContain('Q 662 70');
    expect(d.endsWith('L 662 94')).toBe(true);
    expect(caminho?.getAttribute('data-tipo-relacao')).toBe('hierarquia');
    expect(caminho?.getAttribute('data-modo-rota')).toBe('trilho');
    expect(caminho?.getAttribute('style')).toContain('var(--cat-esmeralda-icon)');

    const faixaInteracao = container.querySelector(
      'path.react-flow__edge-interaction',
    );
    expect(faixaInteracao?.getAttribute('stroke-width')).toBe('20');
  });

  it('renderiza curva Bezier preservando tracejado e seta para arestas de dependência', () => {
    const { container } = render(
      <svg>
        <ArestaMapa
          {...criarPropsBase({
            id: 'dep:tar:1->tar:2',
            source: 'tar:1',
            target: 'tar:2',
            sourceX: 516,
            sourceY: 130,
            targetX: 564,
            targetY: 130,
            sourcePosition: Position.Right,
            targetPosition: Position.Left,
            markerEnd: 'url(#seta-dependencia)',
            style: {
              stroke: 'var(--priority-icon)',
              strokeWidth: 1.5,
              strokeDasharray: '6 4',
            },
            data: {
              tipoRelacao: 'dependencia',
              modoRota: 'bezier',
            },
          })}
        />
      </svg>,
    );

    const caminho = container.querySelector('path.react-flow__edge-path');
    expect(caminho).not.toBeNull();
    const d = caminho?.getAttribute('d') ?? '';
    expect(d.startsWith('M516,130 C')).toBe(true);
    expect(caminho?.getAttribute('marker-end')).toBe('url(#seta-dependencia)');
    expect(caminho?.getAttribute('data-tipo-relacao')).toBe('dependencia');
    expect(caminho?.getAttribute('data-modo-rota')).toBe('bezier');
    expect(caminho?.getAttribute('style')).toContain('stroke-dasharray: 6 4');
    expect(caminho?.getAttribute('style')).toContain('var(--priority-icon)');
  });
});
