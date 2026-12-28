import { describe, expect, it } from 'vitest';
import {
  calcularCurvaturaArestaDependencia,
  calcularLayoutConstelacaoGrafo,
  calcularPathArestaGrafo,
  calcularVizinhancaGrafo,
  type ArestaLayoutGrafo,
  type NoLayoutGrafo,
  type ObstaculoArestaGrafo,
} from './layoutGrafoMapa';

function distancia(
  a: { readonly x: number; readonly y: number },
  b: { readonly x: number; readonly y: number },
): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function segmentosSeCruzamEstrito(
  a: { readonly x: number; readonly y: number },
  b: { readonly x: number; readonly y: number },
  c: { readonly x: number; readonly y: number },
  d: { readonly x: number; readonly y: number },
): boolean {
  const orientacao = (
    p: { readonly x: number; readonly y: number },
    q: { readonly x: number; readonly y: number },
    r: { readonly x: number; readonly y: number },
  ) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);

  const o1 = orientacao(a, b, c);
  const o2 = orientacao(a, b, d);
  const o3 = orientacao(c, d, a);
  const o4 = orientacao(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

describe('calcularLayoutConstelacaoGrafo', () => {
  it('retorna objeto vazio quando não há nós e posiciona nó único na origem', () => {
    expect(calcularLayoutConstelacaoGrafo([], [])).toEqual({});

    expect(
      calcularLayoutConstelacaoGrafo([{ id: 'obj:1', raio: 24 }], []),
    ).toEqual({
      'obj:1': { x: 0, y: 0 },
    });
  });

  it('é determinístico e produz coordenadas finitas sem sobreposição entre nós', () => {
    const nos: NoLayoutGrafo[] = [
      { id: 'obj:meta', raio: 29, peso: 3 },
      { id: 'obj:a', raio: 24, peso: 2 },
      { id: 'obj:b', raio: 24, peso: 2 },
      { id: 'tar:1', raio: 14, peso: 1 },
      { id: 'tar:2', raio: 14, peso: 1 },
      { id: 'tar:3', raio: 14, peso: 1 },
      { id: 'tar:4', raio: 14, peso: 1 },
      { id: 'link:1', raio: 24, peso: 1.5 },
    ];
    const arestas: ArestaLayoutGrafo[] = [
      { id: 'e1', origem: 'obj:meta', destino: 'obj:a', tipo: 'hierarquia' },
      { id: 'e2', origem: 'obj:meta', destino: 'obj:b', tipo: 'hierarquia' },
      { id: 'e3', origem: 'obj:a', destino: 'tar:1', tipo: 'hierarquia' },
      { id: 'e4', origem: 'obj:a', destino: 'tar:2', tipo: 'hierarquia' },
      { id: 'e5', origem: 'obj:b', destino: 'tar:3', tipo: 'hierarquia' },
      { id: 'e6', origem: 'obj:b', destino: 'tar:4', tipo: 'hierarquia' },
      { id: 'e7', origem: 'obj:b', destino: 'link:1', tipo: 'hierarquia' },
      { id: 'd1', origem: 'tar:1', destino: 'tar:3', tipo: 'dependencia' },
    ];

    const primeiro = calcularLayoutConstelacaoGrafo(nos, arestas);
    const segundo = calcularLayoutConstelacaoGrafo(nos, arestas);

    expect(primeiro).toEqual(segundo);
    expect(Object.keys(primeiro)).toHaveLength(nos.length);

    for (const no of nos) {
      expect(Number.isFinite(primeiro[no.id].x)).toBe(true);
      expect(Number.isFinite(primeiro[no.id].y)).toBe(true);
    }

    for (let i = 0; i < nos.length; i += 1) {
      for (let j = i + 1; j < nos.length; j += 1) {
        const a = nos[i];
        const b = nos[j];
        const dist = distancia(primeiro[a.id], primeiro[b.id]);
        expect(dist).toBeGreaterThanOrEqual(a.raio + b.raio + 24);
      }
    }
  });

  it('agrupa clusters conectados e separa componentes desconexos sem colisão', () => {
    const nos: NoLayoutGrafo[] = [
      { id: 'obj:1', raio: 24, peso: 2 },
      { id: 'tar:1a', raio: 14, peso: 1 },
      { id: 'tar:1b', raio: 14, peso: 1 },
      { id: 'obj:2', raio: 24, peso: 2 },
      { id: 'tar:2a', raio: 14, peso: 1 },
      { id: 'tar:2b', raio: 14, peso: 1 },
      { id: 'tar:solta', raio: 14, peso: 1 },
    ];
    const arestas: ArestaLayoutGrafo[] = [
      { id: 'e1', origem: 'obj:1', destino: 'tar:1a', tipo: 'hierarquia' },
      { id: 'e2', origem: 'obj:1', destino: 'tar:1b', tipo: 'hierarquia' },
      { id: 'e3', origem: 'obj:2', destino: 'tar:2a', tipo: 'hierarquia' },
      { id: 'e4', origem: 'obj:2', destino: 'tar:2b', tipo: 'hierarquia' },
    ];

    const pos = calcularLayoutConstelacaoGrafo(nos, arestas);

    const distInterna1 = distancia(pos['obj:1'], pos['tar:1a']);
    const distInterna2 = distancia(pos['obj:2'], pos['tar:2a']);
    const distEntreClusters = distancia(pos['obj:1'], pos['obj:2']);

    expect(distEntreClusters).toBeGreaterThan(distInterna1);
    expect(distEntreClusters).toBeGreaterThan(distInterna2);

    // Nenhum nó do cluster 1 deve invadir o cluster 2 ou a tarefa solta
    for (const idA of ['obj:1', 'tar:1a', 'tar:1b']) {
      for (const idB of ['obj:2', 'tar:2a', 'tar:2b', 'tar:solta']) {
        expect(distancia(pos[idA], pos[idB])).toBeGreaterThanOrEqual(70);
      }
    }
  });

  it('aproxima ramos ligados por aresta de bloqueio no mesmo componente', () => {
    const nos: NoLayoutGrafo[] = [
      { id: 'obj:a', raio: 24, peso: 2 },
      { id: 'tar:a1', raio: 14, peso: 1 },
      { id: 'obj:b', raio: 24, peso: 2 },
      { id: 'tar:b1', raio: 14, peso: 1 },
    ];
    const semBloqueio: ArestaLayoutGrafo[] = [
      { id: 'e1', origem: 'obj:a', destino: 'tar:a1', tipo: 'hierarquia' },
      { id: 'e2', origem: 'obj:b', destino: 'tar:b1', tipo: 'hierarquia' },
    ];
    const comBloqueio: ArestaLayoutGrafo[] = [
      ...semBloqueio,
      { id: 'd1', origem: 'tar:a1', destino: 'tar:b1', tipo: 'dependencia' },
    ];

    const posSem = calcularLayoutConstelacaoGrafo(nos, semBloqueio);
    const posCom = calcularLayoutConstelacaoGrafo(nos, comBloqueio);

    expect(distancia(posCom['tar:a1'], posCom['tar:b1'])).toBeLessThan(
      distancia(posSem['tar:a1'], posSem['tar:b1']),
    );
    // Ainda sem sobrepor
    expect(distancia(posCom['tar:a1'], posCom['tar:b1'])).toBeGreaterThanOrEqual(
      60,
    );
  });

  it('mantém duas Metas densas ligadas por bloqueio separadas e sem sobreposição de rótulos', () => {
    const nos: NoLayoutGrafo[] = [
      { id: 'obj:m1', raio: 29, peso: 3 },
      { id: 'obj:o1-1', raio: 24, peso: 2 },
      { id: 'obj:o1-2', raio: 24, peso: 2 },
      { id: 'obj:o1-3', raio: 24, peso: 2 },
      { id: 'obj:m2', raio: 29, peso: 3 },
      { id: 'obj:o2-1', raio: 24, peso: 2 },
      { id: 'obj:o2-2', raio: 24, peso: 2 },
      ...Array.from({ length: 10 }, (_, i) => ({
        id: `tar:m1-${i + 1}`,
        raio: 14,
        peso: 1,
      })),
      ...Array.from({ length: 7 }, (_, i) => ({
        id: `tar:m2-${i + 1}`,
        raio: 14,
        peso: 1,
      })),
    ];

    const arestas: ArestaLayoutGrafo[] = [
      { id: 'h1', origem: 'obj:m1', destino: 'obj:o1-1', tipo: 'hierarquia' },
      { id: 'h2', origem: 'obj:m1', destino: 'obj:o1-2', tipo: 'hierarquia' },
      { id: 'h3', origem: 'obj:m1', destino: 'obj:o1-3', tipo: 'hierarquia' },
      { id: 'h4', origem: 'obj:m2', destino: 'obj:o2-1', tipo: 'hierarquia' },
      { id: 'h5', origem: 'obj:m2', destino: 'obj:o2-2', tipo: 'hierarquia' },
      // Tarefas da Meta 1
      { id: 'ht1', origem: 'obj:o1-1', destino: 'tar:m1-1', tipo: 'hierarquia' },
      { id: 'ht2', origem: 'obj:o1-1', destino: 'tar:m1-2', tipo: 'hierarquia' },
      { id: 'ht3', origem: 'obj:o1-1', destino: 'tar:m1-3', tipo: 'hierarquia' },
      { id: 'ht4', origem: 'obj:o1-2', destino: 'tar:m1-4', tipo: 'hierarquia' },
      { id: 'ht5', origem: 'obj:o1-2', destino: 'tar:m1-5', tipo: 'hierarquia' },
      { id: 'ht6', origem: 'obj:o1-2', destino: 'tar:m1-6', tipo: 'hierarquia' },
      { id: 'ht7', origem: 'obj:o1-2', destino: 'tar:m1-7', tipo: 'hierarquia' },
      { id: 'ht8', origem: 'obj:o1-3', destino: 'tar:m1-8', tipo: 'hierarquia' },
      { id: 'ht9', origem: 'obj:o1-3', destino: 'tar:m1-9', tipo: 'hierarquia' },
      { id: 'ht10', origem: 'obj:o1-3', destino: 'tar:m1-10', tipo: 'hierarquia' },
      // Tarefas da Meta 2
      { id: 'ht11', origem: 'obj:o2-1', destino: 'tar:m2-1', tipo: 'hierarquia' },
      { id: 'ht12', origem: 'obj:o2-1', destino: 'tar:m2-2', tipo: 'hierarquia' },
      { id: 'ht13', origem: 'obj:o2-1', destino: 'tar:m2-3', tipo: 'hierarquia' },
      { id: 'ht14', origem: 'obj:o2-1', destino: 'tar:m2-4', tipo: 'hierarquia' },
      { id: 'ht15', origem: 'obj:o2-2', destino: 'tar:m2-5', tipo: 'hierarquia' },
      { id: 'ht16', origem: 'obj:o2-2', destino: 'tar:m2-6', tipo: 'hierarquia' },
      { id: 'ht17', origem: 'obj:o2-2', destino: 'tar:m2-7', tipo: 'hierarquia' },
      // Bloqueios internos e cruzados (como no mapa completo)
      { id: 'd1', origem: 'obj:o1-1', destino: 'obj:o1-3', tipo: 'dependencia' },
      { id: 'd2', origem: 'obj:o1-2', destino: 'obj:o1-3', tipo: 'dependencia' },
      { id: 'd3', origem: 'obj:m1', destino: 'obj:o2-2', tipo: 'dependencia' },
      { id: 'd4', origem: 'tar:m1-4', destino: 'tar:m1-5', tipo: 'dependencia' },
      { id: 'd5', origem: 'tar:m1-5', destino: 'tar:m1-6', tipo: 'dependencia' },
      { id: 'd6', origem: 'tar:m1-6', destino: 'tar:m1-7', tipo: 'dependencia' },
      { id: 'd7', origem: 'tar:m1-7', destino: 'tar:m2-5', tipo: 'dependencia' },
    ];

    const pos = calcularLayoutConstelacaoGrafo(nos, arestas);

    // As duas Metas devem permanecer claramente separadas (sem esmagar num único novelo)
    expect(distancia(pos['obj:m1'], pos['obj:m2'])).toBeGreaterThanOrEqual(320);

    // Nenhum par de nós deve invadir a caixa elíptica mínima de círculo + rótulo
    for (let i = 0; i < nos.length; i += 1) {
      for (let j = i + 1; j < nos.length; j += 1) {
        const a = nos[i];
        const b = nos[j];
        const dx = pos[a.id].x - pos[b.id].x;
        const dy = pos[a.id].y - pos[b.id].y;
        const minDx = Math.max(a.raio + b.raio + 46, 128);
        const minDy = Math.max(a.raio + b.raio + 42, 82);
        const distElipse = Math.hypot(dx / minDx, dy / minDy);
        expect(distElipse).toBeGreaterThanOrEqual(0.95);
      }
    }

    // Nenhuma aresta de hierarquia deve cruzar outra aresta de hierarquia
    const hierarquias = arestas.filter((a) => a.tipo === 'hierarquia');
    let cruzamentos = 0;
    for (let i = 0; i < hierarquias.length; i += 1) {
      for (let j = i + 1; j < hierarquias.length; j += 1) {
        const e1 = hierarquias[i];
        const e2 = hierarquias[j];
        if (
          e1.origem === e2.origem ||
          e1.origem === e2.destino ||
          e1.destino === e2.origem ||
          e1.destino === e2.destino
        ) {
          continue;
        }
        if (
          segmentosSeCruzamEstrito(
            pos[e1.origem],
            pos[e1.destino],
            pos[e2.origem],
            pos[e2.destino],
          )
        ) {
          cruzamentos += 1;
        }
      }
    }
    expect(cruzamentos).toBe(0);
  });
});

describe('calcularVizinhancaGrafo', () => {
  const arestas: ArestaLayoutGrafo[] = [
    { id: 'h1', origem: 'obj:meta', destino: 'obj:1', tipo: 'hierarquia' },
    { id: 'h2', origem: 'obj:1', destino: 'tar:1', tipo: 'hierarquia' },
    { id: 'h3', origem: 'obj:1', destino: 'tar:2', tipo: 'hierarquia' },
    { id: 'd1', origem: 'tar:1', destino: 'tar:3', tipo: 'dependencia' },
    { id: 'h4', origem: 'obj:2', destino: 'tar:3', tipo: 'hierarquia' },
  ];

  it('retorna inativo quando não há seleção', () => {
    const resultado = calcularVizinhancaGrafo(new Set(), arestas);
    expect(resultado.ativo).toBe(false);
    expect(resultado.nosEmFoco.size).toBe(0);
    expect(resultado.arestasEmFoco.size).toBe(0);
  });

  it('destaca o nó selecionado e apenas seus vizinhos diretos de hierarquia e bloqueio', () => {
    const resultado = calcularVizinhancaGrafo(new Set(['tar:1']), arestas);

    expect(resultado.ativo).toBe(true);
    expect(Array.from(resultado.nosEmFoco).sort()).toEqual([
      'obj:1',
      'tar:1',
      'tar:3',
    ]);
    expect(Array.from(resultado.arestasEmFoco).sort()).toEqual(['d1', 'h2']);
  });

  it('inclui o próprio nó selecionado mesmo quando ele é isolado', () => {
    const resultado = calcularVizinhancaGrafo(new Set(['tar:solta']), arestas);

    expect(resultado.ativo).toBe(true);
    expect(Array.from(resultado.nosEmFoco)).toEqual(['tar:solta']);
    expect(resultado.arestasEmFoco.size).toBe(0);
  });
});

describe('calcularCurvaturaArestaDependencia', () => {
  function pontoBezier(
    sx: number,
    sy: number,
    cx: number,
    cy: number,
    tx: number,
    ty: number,
    t: number,
  ) {
    const u = 1 - t;
    return {
      x: u * u * sx + 2 * u * t * cx + t * t * tx,
      y: u * u * sy + 2 * u * t * cy + t * t * ty,
    };
  }

  it('desvia de obstáculos intermediários em bloqueios longos escolhendo arco livre', () => {
    const origem: ObstaculoArestaGrafo = { id: 'm1', x: 0, y: 0, raio: 29 };
    const destino: ObstaculoArestaGrafo = { id: 'o2', x: 700, y: 0, raio: 24 };
    const obstaculos: ObstaculoArestaGrafo[] = [
      origem,
      destino,
      { id: 'meio1', x: 220, y: 10, raio: 24 },
      { id: 'meio2', x: 480, y: -5, raio: 14 },
    ];

    const curvatura = calcularCurvaturaArestaDependencia({
      origem,
      destino,
      obstaculos,
    });

    // Deve arquear apenas o necessário para livrar ambos os obstáculos sem dar voltas exageradas
    expect(Math.abs(curvatura)).toBeGreaterThanOrEqual(75);
    expect(Math.abs(curvatura)).toBeLessThanOrEqual(230);

    const meioX = (origem.x + destino.x) / 2;
    const meioY = (origem.y + destino.y) / 2;
    const ctrlX = meioX;
    const ctrlY = meioY + curvatura;

    for (const t of [0.25, 0.35, 0.5, 0.65, 0.75]) {
      const p = pontoBezier(origem.x, origem.y, ctrlX, ctrlY, destino.x, destino.y, t);
      expect(Math.hypot(p.x - 220, p.y - 10)).toBeGreaterThan(42);
      expect(Math.hypot(p.x - 480, p.y + 5)).toBeGreaterThan(36);
    }
  });

  it('escolhe o lado livre quando há obstáculo apenas de um lado da aresta', () => {
    const origem: ObstaculoArestaGrafo = { id: 'a', x: 0, y: 0, raio: 24 };
    const destino: ObstaculoArestaGrafo = { id: 'b', x: 260, y: 0, raio: 24 };
    // Obstáculo no lado positivo (y > 0) força arco pelo lado negativo (y < 0)
    const curvatura = calcularCurvaturaArestaDependencia({
      origem,
      destino,
      obstaculos: [origem, destino, { id: 'obs', x: 130, y: 45, raio: 29 }],
    });

    expect(curvatura).toBeLessThan(0);
  });

  it('mantém curva enxuta e desloca a ponta da seta lateralmente em bloqueio vertical', () => {
    const origem: ObstaculoArestaGrafo = { id: 'baixo', x: 0, y: 150, raio: 14 };
    const destino: ObstaculoArestaGrafo = { id: 'cima', x: 0, y: 0, raio: 14 };

    const curvatura = calcularCurvaturaArestaDependencia({
      origem,
      destino,
      obstaculos: [origem, destino],
    });

    expect(Math.abs(curvatura)).toBeGreaterThanOrEqual(16);
    expect(Math.abs(curvatura)).toBeLessThanOrEqual(50);

    const path = calcularPathArestaGrafo({
      sourceX: origem.x,
      sourceY: origem.y,
      targetX: destino.x,
      targetY: destino.y,
      tipoRelacao: 'dependencia',
      raioOrigem: origem.raio,
      raioDestino: destino.raio,
      curvatura,
    });
    expect(path).toMatch(/^M .+ Q .+$/);
    // Ponto final desloca-se lateralmente sem criar laço exagerado
    const match = path?.match(/Q\s+[-\d.]+\s+[-\d.]+\s+([-\d.]+)\s+([-\d.]+)$/);
    expect(match).not.toBeNull();
    const x2 = Number(match?.[1]);
    expect(Math.abs(x2)).toBeGreaterThanOrEqual(4);
  });
});
