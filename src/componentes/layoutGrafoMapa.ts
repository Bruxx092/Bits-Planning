import type { PosicaoMapa } from '../dominio/tipos';

export interface NoLayoutGrafo {
  readonly id: string;
  readonly raio: number;
  readonly peso?: number;
}

export interface ArestaLayoutGrafo {
  readonly id: string;
  readonly origem: string;
  readonly destino: string;
  readonly tipo: 'hierarquia' | 'dependencia';
}

export interface ResultadoVizinhancaGrafo {
  readonly ativo: boolean;
  readonly nosEmFoco: ReadonlySet<string>;
  readonly arestasEmFoco: ReadonlySet<string>;
}

const MARGEM_ROTULO_X = 144;
const MARGEM_ROTULO_Y = 90;
const MARGEM_MINIMA_CIRCULO_X = 52;
const MARGEM_MINIMA_CIRCULO_Y = 46;
const MARGEM_ENTRE_ARVORES = 104;
const MARGEM_ENTRE_COMPONENTES = 128;
const PADDING_ENVOLVENTE_ROTULO = 72;

const DISTANCIA_META_OBJETIVO_BASE = 240;
const DISTANCIA_OBJETIVO_TAREFA_BASE = 152;
const CONSTANTE_REPULSAO = 26_000;
const CONSTANTE_MOLA_HIERARQUIA = 0.055;
const CONSTANTE_MOLA_DEPENDENCIA_INTERNA = 0.024;
const CONSTANTE_MOLA_DEPENDENCIA_CRUZADA = 0.012;
const FORCA_ANCORA_SEMENTE = 0.04;
const AMORTECIMENTO = 0.78;
const ITERACOES_RELAXAMENTO = 64;
const ITERACOES_COLISAO = 40;
const PASSOS_ROTACAO = 16;

interface EstadoSimulacaoNo {
  readonly id: string;
  readonly raio: number;
  readonly peso: number;
  readonly arvoreIndice: number;
  readonly seedX: number;
  readonly seedY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface ArestaIndexada {
  readonly indiceOrigem: number;
  readonly indiceDestino: number;
  readonly tipo: 'hierarquia' | 'dependencia';
  readonly comprimentoIdeal: number;
  readonly mesmaArvore: boolean;
}

interface ArvorePosicionada {
  readonly raizId: string;
  readonly ids: readonly string[];
  readonly posicoesLocais: Map<string, PosicaoMapa>;
  readonly raioEnvolvente: number;
  cx: number;
  cy: number;
  anguloRotacao: number;
}

function hashDeterministico(texto: string): number {
  let hash = 2166136261;
  for (let i = 0; i < texto.length; i += 1) {
    hash ^= texto.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967295;
}

function distanciasMinimasElipse(
  a: Pick<NoLayoutGrafo, 'raio'>,
  b: Pick<NoLayoutGrafo, 'raio'>,
): { readonly minDx: number; readonly minDy: number } {
  return {
    minDx: Math.max(a.raio + b.raio + MARGEM_MINIMA_CIRCULO_X, MARGEM_ROTULO_X),
    minDy: Math.max(a.raio + b.raio + MARGEM_MINIMA_CIRCULO_Y, MARGEM_ROTULO_Y),
  };
}

function agruparComponentesConexos(
  nos: readonly NoLayoutGrafo[],
  arestas: readonly ArestaLayoutGrafo[],
): NoLayoutGrafo[][] {
  const porId = new Map<string, NoLayoutGrafo>(nos.map((no) => [no.id, no]));
  const adjacencia = new Map<string, string[]>();
  for (const no of nos) {
    adjacencia.set(no.id, []);
  }

  for (const aresta of arestas) {
    if (
      aresta.origem === aresta.destino ||
      !porId.has(aresta.origem) ||
      !porId.has(aresta.destino)
    ) {
      continue;
    }
    adjacencia.get(aresta.origem)?.push(aresta.destino);
    adjacencia.get(aresta.destino)?.push(aresta.origem);
  }

  const visitados = new Set<string>();
  const componentes: NoLayoutGrafo[][] = [];

  for (const no of nos) {
    if (visitados.has(no.id)) {
      continue;
    }
    const componente: NoLayoutGrafo[] = [];
    const fila: string[] = [no.id];
    visitados.add(no.id);

    while (fila.length > 0) {
      const atualId = fila.shift();
      if (atualId === undefined) {
        continue;
      }
      const atual = porId.get(atualId);
      if (atual) {
        componente.push(atual);
      }
      for (const vizinhoId of adjacencia.get(atualId) ?? []) {
        if (!visitados.has(vizinhoId)) {
          visitados.add(vizinhoId);
          fila.push(vizinhoId);
        }
      }
    }

    componente.sort((a, b) => {
      const pesoDiff = (b.peso ?? 1) - (a.peso ?? 1);
      if (pesoDiff !== 0) {
        return pesoDiff;
      }
      return a.id.localeCompare(b.id);
    });
    componentes.push(componente);
  }

  componentes.sort((a, b) => {
    const tamanhoDiff = b.length - a.length;
    if (tamanhoDiff !== 0) {
      return tamanhoDiff;
    }
    return (a[0]?.id ?? '').localeCompare(b[0]?.id ?? '');
  });

  return componentes;
}

function ordenarIrmaosPorDependencia(
  irmaos: readonly string[],
  arestasDependencia: readonly ArestaLayoutGrafo[],
  porId: ReadonlyMap<string, NoLayoutGrafo>,
): string[] {
  if (irmaos.length <= 1) {
    return [...irmaos];
  }

  const conjunto = new Set(irmaos);
  const grauEntrada = new Map<string, number>();
  const sucessores = new Map<string, string[]>();
  for (const id of irmaos) {
    grauEntrada.set(id, 0);
    sucessores.set(id, []);
  }

  for (const aresta of arestasDependencia) {
    if (
      aresta.origem !== aresta.destino &&
      conjunto.has(aresta.origem) &&
      conjunto.has(aresta.destino)
    ) {
      sucessores.get(aresta.origem)?.push(aresta.destino);
      grauEntrada.set(
        aresta.destino,
        (grauEntrada.get(aresta.destino) ?? 0) + 1,
      );
    }
  }

  const compararBase = (a: string, b: string) => {
    const pesoDiff = (porId.get(b)?.peso ?? 1) - (porId.get(a)?.peso ?? 1);
    if (pesoDiff !== 0) {
      return pesoDiff;
    }
    return a.localeCompare(b);
  };

  const prontos = irmaos
    .filter((id) => (grauEntrada.get(id) ?? 0) === 0)
    .sort(compararBase);
  const ordenados: string[] = [];
  const visitados = new Set<string>();

  while (prontos.length > 0) {
    const atual = prontos.shift();
    if (!atual || visitados.has(atual)) {
      continue;
    }
    visitados.add(atual);
    ordenados.push(atual);
    for (const prox of sucessores.get(atual) ?? []) {
      const novoGrau = (grauEntrada.get(prox) ?? 1) - 1;
      grauEntrada.set(prox, novoGrau);
      if (novoGrau === 0) {
        prontos.push(prox);
        prontos.sort(compararBase);
      }
    }
  }

  for (const id of [...irmaos].sort(compararBase)) {
    if (!visitados.has(id)) {
      ordenados.push(id);
    }
  }

  return ordenados;
}

function posicionarArvoreRadial(
  raizId: string,
  filhosPorPai: ReadonlyMap<string, readonly string[]>,
  porId: ReadonlyMap<string, NoLayoutGrafo>,
): ArvorePosicionada {
  const ids: string[] = [];
  const pesoSubarvore = new Map<string, number>();

  function medir(id: string, visitados: Set<string>): number {
    if (visitados.has(id)) {
      return 1;
    }
    visitados.add(id);
    ids.push(id);
    const filhos = filhosPorPai.get(id) ?? [];
    if (filhos.length === 0) {
      pesoSubarvore.set(id, 1);
      return 1;
    }
    let soma = 0;
    for (const filhoId of filhos) {
      soma += medir(filhoId, visitados);
    }
    const peso = Math.max(1, soma);
    pesoSubarvore.set(id, peso);
    return peso;
  }

  medir(raizId, new Set());

  const posicoesLocais = new Map<string, PosicaoMapa>([[raizId, { x: 0, y: 0 }]]);
  const posicionados = new Set<string>([raizId]);

  function posicionarFilhos(
    paiId: string,
    anguloDirecao: number,
    aberturaSetor: number,
    profundidade: number,
  ): void {
    const filhos = (filhosPorPai.get(paiId) ?? []).filter(
      (id) => !posicionados.has(id),
    );
    if (filhos.length === 0) {
      return;
    }

    const posPai = posicoesLocais.get(paiId) ?? { x: 0, y: 0 };
    const noPai = porId.get(paiId);
    const raioPai = noPai?.raio ?? 24;

    if (profundidade === 0) {
      // Nível raiz: distribui 360° proporcionalmente ao peso de cada subárvore
      const totalPeso = filhos.reduce(
        (acc, id) => acc + (pesoSubarvore.get(id) ?? 1),
        0,
      );
      const arcoTotal = filhos.reduce((acc, id) => {
        const qtdNetos = (filhosPorPai.get(id) ?? []).length;
        if (qtdNetos > 0) {
          return acc + Math.max(250, qtdNetos * 102);
        }
        return acc + 160;
      }, 0);
      const temSubarvores = filhos.some(
        (id) => (filhosPorPai.get(id) ?? []).length > 0,
      );
      const raioAnel = Math.max(
        temSubarvores
          ? DISTANCIA_META_OBJETIVO_BASE
          : DISTANCIA_OBJETIVO_TAREFA_BASE,
        arcoTotal / (2 * Math.PI) + raioPai,
      );

      let cursorAngulo = -Math.PI / 2;
      for (const filhoId of filhos) {
        const pesoFilho = pesoSubarvore.get(filhoId) ?? 1;
        const setorFilho = (2 * Math.PI * pesoFilho) / Math.max(1, totalPeso);
        const anguloCentro = cursorAngulo + setorFilho / 2;
        cursorAngulo += setorFilho;

        posicionados.add(filhoId);
        posicoesLocais.set(filhoId, {
          x: posPai.x + Math.cos(anguloCentro) * raioAnel,
          y: posPai.y + Math.sin(anguloCentro) * raioAnel,
        });

        posicionarFilhos(filhoId, anguloCentro, setorFilho, profundidade + 1);
      }
      return;
    }

    // Níveis internos (Objetivos -> Tarefas / submapas): leque voltado para fora da raiz
    const totalFilhos = filhos.length;
    const aberturaMaxima = Math.min(
      Math.max(aberturaSetor * 0.96, 1.05),
      Math.PI * 1.18,
    );
    const aberturaDesejada =
      totalFilhos === 1
        ? 0
        : Math.min(aberturaMaxima, (totalFilhos - 1) * 0.62);
    const passoAngulo =
      totalFilhos > 1 ? aberturaDesejada / (totalFilhos - 1) : 0;

    // Garante espaçamento mínimo de corda entre folhas adjacentes no leque
    const raioMinimoPorCorda =
      totalFilhos > 1 && passoAngulo > 0.05
        ? 148 / (2 * Math.sin(passoAngulo / 2))
        : DISTANCIA_OBJETIVO_TAREFA_BASE;
    const temNetos = filhos.some(
      (id) => (filhosPorPai.get(id) ?? []).length > 0,
    );
    const distancia = Math.min(
      260,
      Math.max(
        temNetos ? DISTANCIA_META_OBJETIVO_BASE : DISTANCIA_OBJETIVO_TAREFA_BASE,
        raioMinimoPorCorda,
      ),
    );

    const anguloInicial = anguloDirecao - aberturaDesejada / 2;
    filhos.forEach((filhoId, indice) => {
      const anguloFilho =
        totalFilhos === 1
          ? anguloDirecao
          : anguloInicial + indice * passoAngulo;
      posicionados.add(filhoId);
      posicoesLocais.set(filhoId, {
        x: posPai.x + Math.cos(anguloFilho) * distancia,
        y: posPai.y + Math.sin(anguloFilho) * distancia,
      });

      const setorNetos =
        totalFilhos === 1 ? aberturaSetor * 0.85 : Math.max(0.7, passoAngulo);
      posicionarFilhos(filhoId, anguloFilho, setorNetos, profundidade + 1);
    });
  }

  posicionarFilhos(raizId, 0, 2 * Math.PI, 0);

  // Centralizar a árvore no seu próprio ponto médio para rotação e empacotamento limpos
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const id of ids) {
    const pos = posicoesLocais.get(id) ?? { x: 0, y: 0 };
    const raio = porId.get(id)?.raio ?? 14;
    minX = Math.min(minX, pos.x - raio);
    maxX = Math.max(maxX, pos.x + raio);
    minY = Math.min(minY, pos.y - raio);
    maxY = Math.max(maxY, pos.y + raio);
  }
  const centroX = (minX + maxX) / 2;
  const centroY = (minY + maxY) / 2;

  let raioEnvolvente = 0;
  for (const id of ids) {
    const pos = posicoesLocais.get(id) ?? { x: 0, y: 0 };
    const x = pos.x - centroX;
    const y = pos.y - centroY;
    posicoesLocais.set(id, { x, y });
    const raio = porId.get(id)?.raio ?? 14;
    raioEnvolvente = Math.max(
      raioEnvolvente,
      Math.hypot(x, y) + raio + PADDING_ENVOLVENTE_ROTULO,
    );
  }

  return {
    raizId,
    ids,
    posicoesLocais,
    raioEnvolvente,
    cx: 0,
    cy: 0,
    anguloRotacao: 0,
  };
}

function posicaoGlobalNaArvore(
  arvore: ArvorePosicionada,
  id: string,
  anguloOverride?: number,
): PosicaoMapa {
  const local = arvore.posicoesLocais.get(id) ?? { x: 0, y: 0 };
  const angulo = anguloOverride ?? arvore.anguloRotacao;
  const cos = Math.cos(angulo);
  const sin = Math.sin(angulo);
  return {
    x: arvore.cx + local.x * cos - local.y * sin,
    y: arvore.cy + local.x * sin + local.y * cos,
  };
}

function resolverColisoesElipse(estados: EstadoSimulacaoNo[]): void {
  const total = estados.length;
  for (let passo = 0; passo < ITERACOES_COLISAO; passo += 1) {
    let houveColisao = false;
    for (let i = 0; i < total; i += 1) {
      const a = estados[i];
      for (let j = i + 1; j < total; j += 1) {
        const b = estados[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const { minDx, minDy } = distanciasMinimasElipse(a, b);
        let nx = dx / minDx;
        let ny = dy / minDy;
        let distElipse = Math.hypot(nx, ny);

        if (distElipse < 1) {
          houveColisao = true;
          if (distElipse < 0.001) {
            const angulo =
              (hashDeterministico(`${a.id}:${b.id}`) * Math.PI * 2) %
              (Math.PI * 2);
            dx = Math.cos(angulo);
            dy = Math.sin(angulo);
            nx = dx;
            ny = dy;
            distElipse = 1;
          }

          const fatorEscala = (1 - distElipse) * 0.54;
          const empurraoX = (nx / distElipse) * minDx * fatorEscala;
          const empurraoY = (ny / distElipse) * minDy * fatorEscala;
          const somaPesos = a.peso + b.peso;
          const fracaoA = (b.peso / somaPesos) * 2;
          const fracaoB = (a.peso / somaPesos) * 2;

          a.x -= empurraoX * fracaoA;
          a.y -= empurraoY * fracaoA;
          b.x += empurraoX * fracaoB;
          b.y += empurraoY * fracaoB;
        }
      }
    }
    if (!houveColisao) {
      break;
    }
  }
}

function simularComponente(
  componente: readonly NoLayoutGrafo[],
  arestas: readonly ArestaLayoutGrafo[],
): {
  readonly posicoes: Map<string, PosicaoMapa>;
  readonly raioEnvolvente: number;
} {
  if (componente.length === 1) {
    const unico = componente[0];
    return {
      posicoes: new Map([[unico.id, { x: 0, y: 0 }]]),
      raioEnvolvente: unico.raio + PADDING_ENVOLVENTE_ROTULO,
    };
  }

  const porId = new Map<string, NoLayoutGrafo>(
    componente.map((no) => [no.id, no]),
  );
  const arestasHierarquia: ArestaLayoutGrafo[] = [];
  const arestasDependencia: ArestaLayoutGrafo[] = [];

  for (const aresta of arestas) {
    if (
      aresta.origem === aresta.destino ||
      !porId.has(aresta.origem) ||
      !porId.has(aresta.destino)
    ) {
      continue;
    }
    if (aresta.tipo === 'hierarquia') {
      arestasHierarquia.push(aresta);
    } else {
      arestasDependencia.push(aresta);
    }
  }

  // 1. Construir a floresta de hierarquia dentro do componente
  const paiPorFilho = new Map<string, string>();
  const filhosBrutosPorPai = new Map<string, string[]>();
  for (const aresta of arestasHierarquia) {
    if (paiPorFilho.has(aresta.destino)) {
      continue;
    }
    paiPorFilho.set(aresta.destino, aresta.origem);
    const lista = filhosBrutosPorPai.get(aresta.origem) ?? [];
    lista.push(aresta.destino);
    filhosBrutosPorPai.set(aresta.origem, lista);
  }

  const filhosPorPai = new Map<string, string[]>();
  for (const [paiId, filhos] of filhosBrutosPorPai) {
    filhosPorPai.set(
      paiId,
      ordenarIrmaosPorDependencia(filhos, arestasDependencia, porId),
    );
  }

  const raizes = componente
    .filter((no) => !paiPorFilho.has(no.id))
    .map((no) => no.id);
  const raizesEfetivas = raizes.length > 0 ? raizes : [componente[0].id];

  const arvores: ArvorePosicionada[] = [];
  const cobertos = new Set<string>();
  for (const raizId of raizesEfetivas) {
    if (cobertos.has(raizId)) {
      continue;
    }
    const arvore = posicionarArvoreRadial(raizId, filhosPorPai, porId);
    for (const id of arvore.ids) {
      cobertos.add(id);
    }
    arvores.push(arvore);
  }
  for (const no of componente) {
    if (!cobertos.has(no.id)) {
      const arvore = posicionarArvoreRadial(no.id, filhosPorPai, porId);
      for (const id of arvore.ids) {
        cobertos.add(id);
      }
      arvores.push(arvore);
    }
  }

  arvores.sort((a, b) => {
    const diff = b.ids.length - a.ids.length;
    if (diff !== 0) {
      return diff;
    }
    return a.raizId.localeCompare(b.raizId);
  });

  // 2. Posicionar múltiplas árvores do componente lado a lado sem sobreposição
  const arvorePorNoId = new Map<string, number>();
  arvores.forEach((arvore, indice) => {
    for (const id of arvore.ids) {
      arvorePorNoId.set(id, indice);
    }
  });

  if (arvores.length === 2) {
    const separacao =
      arvores[0].raioEnvolvente +
      arvores[1].raioEnvolvente +
      MARGEM_ENTRE_ARVORES;
    arvores[0].cx = -separacao / 2;
    arvores[0].cy = 0;
    arvores[1].cx = separacao / 2;
    arvores[1].cy = 0;
  } else if (arvores.length > 2) {
    const colocadas: ArvorePosicionada[] = [arvores[0]];
    for (let i = 1; i < arvores.length; i += 1) {
      const atual = arvores[i];
      let encontrou = false;
      for (let passo = 1; passo < 3000; passo += 1) {
        const angulo = passo * 0.45;
        const dist = 48 + passo * 14;
        const candX = Math.cos(angulo) * dist;
        const candY = Math.sin(angulo) * dist;
        let colide = false;
        for (const ext of colocadas) {
          const minDist =
            ext.raioEnvolvente + atual.raioEnvolvente + MARGEM_ENTRE_ARVORES;
          if (Math.hypot(candX - ext.cx, candY - ext.cy) < minDist) {
            colide = true;
            break;
          }
        }
        if (!colide) {
          atual.cx = candX;
          atual.cy = candY;
          encontrou = true;
          break;
        }
      }
      if (!encontrou) {
        let maiorDireita = 0;
        for (const ext of colocadas) {
          maiorDireita = Math.max(maiorDireita, ext.cx + ext.raioEnvolvente);
        }
        atual.cx = maiorDireita + atual.raioEnvolvente + MARGEM_ENTRE_ARVORES;
        atual.cy = 0;
      }
      colocadas.push(atual);
    }
  }

  // 3. Otimizar a rotação de cada árvore para encurtar bloqueios entre árvores e evitar cruzamentos
  if (arvores.length >= 2 && arestasDependencia.length > 0) {
    const arestasEntreArvores = arestasDependencia.filter(
      (aresta) =>
        arvorePorNoId.get(aresta.origem) !== arvorePorNoId.get(aresta.destino),
    );
    if (arestasEntreArvores.length > 0) {
      for (let rodada = 0; rodada < 2; rodada += 1) {
        for (let idx = 0; idx < arvores.length; idx += 1) {
          const arvore = arvores[idx];
          if (arvore.ids.length <= 1) {
            continue;
          }
          const incidentes = arestasEntreArvores.filter(
            (aresta) =>
              arvorePorNoId.get(aresta.origem) === idx ||
              arvorePorNoId.get(aresta.destino) === idx,
          );
          if (incidentes.length === 0) {
            continue;
          }

          let melhorAngulo = arvore.anguloRotacao;
          let melhorCusto = Number.POSITIVE_INFINITY;

          for (let passo = 0; passo < PASSOS_ROTACAO; passo += 1) {
            const anguloTeste = (passo * Math.PI * 2) / PASSOS_ROTACAO;
            let custo = 0;
            for (const aresta of incidentes) {
              const idxOrigem = arvorePorNoId.get(aresta.origem) ?? 0;
              const idxDestino = arvorePorNoId.get(aresta.destino) ?? 0;
              const pA = posicaoGlobalNaArvore(
                arvores[idxOrigem],
                aresta.origem,
                idxOrigem === idx ? anguloTeste : undefined,
              );
              const pB = posicaoGlobalNaArvore(
                arvores[idxDestino],
                aresta.destino,
                idxDestino === idx ? anguloTeste : undefined,
              );
              const dx = pB.x - pA.x;
              const dy = pB.y - pA.y;
              custo += dx * dx + dy * dy;
            }
            if (custo < melhorCusto) {
              melhorCusto = custo;
              melhorAngulo = anguloTeste;
            }
          }

          arvore.anguloRotacao = melhorAngulo;
        }
      }
    }
  }

  // 4. Montar estado inicial a partir da semente desemaranhada
  const indicePorId = new Map<string, number>();
  const estados: EstadoSimulacaoNo[] = componente.map((no, indice) => {
    indicePorId.set(no.id, indice);
    const arvoreIdx = arvorePorNoId.get(no.id) ?? 0;
    const arvore = arvores[arvoreIdx];
    const seed = arvore
      ? posicaoGlobalNaArvore(arvore, no.id)
      : { x: 0, y: 0 };
    return {
      id: no.id,
      raio: no.raio,
      peso: Math.max(1, no.peso ?? 1),
      arvoreIndice: arvoreIdx,
      seedX: seed.x,
      seedY: seed.y,
      x: seed.x,
      y: seed.y,
      vx: 0,
      vy: 0,
    };
  });

  const arestasLocais: ArestaIndexada[] = [];
  for (const aresta of [...arestasHierarquia, ...arestasDependencia]) {
    const iA = indicePorId.get(aresta.origem);
    const iB = indicePorId.get(aresta.destino);
    if (iA === undefined || iB === undefined || iA === iB) {
      continue;
    }
    const a = estados[iA];
    const b = estados[iB];
    const distSeed = Math.hypot(b.seedX - a.seedX, b.seedY - a.seedY);
    const mesmaArvore = a.arvoreIndice === b.arvoreIndice;
    const comprimentoIdeal =
      aresta.tipo === 'hierarquia'
        ? Math.max(DISTANCIA_OBJETIVO_TAREFA_BASE, distSeed)
        : mesmaArvore
          ? Math.max(132, Math.min(210, distSeed * 0.92))
          : Math.max(176, Math.min(280, distSeed * 0.82));

    arestasLocais.push({
      indiceOrigem: iA,
      indiceDestino: iB,
      tipo: aresta.tipo,
      comprimentoIdeal,
      mesmaArvore,
    });
  }

  // 5. Relaxamento orgânico suave (preservando a clareza radial da árvore)
  const fx = new Array<number>(estados.length).fill(0);
  const fy = new Array<number>(estados.length).fill(0);

  for (let iteracao = 0; iteracao < ITERACOES_RELAXAMENTO; iteracao += 1) {
    fx.fill(0);
    fy.fill(0);

    // Repulsão calibrada entre nós do componente
    for (let i = 0; i < estados.length; i += 1) {
      const a = estados[i];
      for (let j = i + 1; j < estados.length; j += 1) {
        const b = estados[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let distSq = dx * dx + dy * dy;
        if (distSq < 1) {
          const angulo = (i * 1.9 + j * 2.7) % (Math.PI * 2);
          dx = Math.cos(angulo);
          dy = Math.sin(angulo);
          distSq = 1;
        }
        const dist = Math.sqrt(distSq);
        const { minDx, minDy } = distanciasMinimasElipse(a, b);
        const distElipse = Math.hypot(dx / minDx, dy / minDy);

        let forca = CONSTANTE_REPULSAO / (distSq + 650);
        if (distElipse < 1.08) {
          forca += (1.08 - distElipse) * 42;
        }

        const ux = dx / dist;
        const uy = dy / dist;
        fx[i] -= ux * forca;
        fy[i] -= uy * forca;
        fx[j] += ux * forca;
        fy[j] += uy * forca;
      }
    }

    // Molas de hierarquia e dependência
    for (const aresta of arestasLocais) {
      const a = estados[aresta.indiceOrigem];
      const b = estados[aresta.indiceDestino];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const rigidez =
        aresta.tipo === 'hierarquia'
          ? CONSTANTE_MOLA_HIERARQUIA
          : aresta.mesmaArvore
            ? CONSTANTE_MOLA_DEPENDENCIA_INTERNA
            : CONSTANTE_MOLA_DEPENDENCIA_CRUZADA;
      const forca = (dist - aresta.comprimentoIdeal) * rigidez;
      const ux = dx / dist;
      const uy = dy / dist;

      fx[aresta.indiceOrigem] += ux * forca;
      fy[aresta.indiceOrigem] += uy * forca;
      fx[aresta.indiceDestino] -= ux * forca;
      fy[aresta.indiceDestino] -= uy * forca;
    }

    // Âncora elástica suave na semente radial impede o colapso em novelo
    const resfriamento = 1 - (iteracao / ITERACOES_RELAXAMENTO) * 0.6;
    const deslocamentoMaximo = 18 * resfriamento;

    for (let i = 0; i < estados.length; i += 1) {
      const no = estados[i];
      const forcaAncora = FORCA_ANCORA_SEMENTE * (1 + (no.peso - 1) * 0.45);
      fx[i] += (no.seedX - no.x) * forcaAncora;
      fy[i] += (no.seedY - no.y) * forcaAncora;

      const amortecimentoMassa = 1 / Math.sqrt(no.peso);
      no.vx = (no.vx + fx[i] * amortecimentoMassa) * AMORTECIMENTO;
      no.vy = (no.vy + fy[i] * amortecimentoMassa) * AMORTECIMENTO;

      const velocidade = Math.hypot(no.vx, no.vy);
      if (velocidade > deslocamentoMaximo) {
        const escala = deslocamentoMaximo / velocidade;
        no.vx *= escala;
        no.vy *= escala;
      }

      no.x += no.vx;
      no.y += no.vy;
    }
  }

  // 6. Garantia final de zero sobreposição de círculos e rótulos
  resolverColisoesElipse(estados);

  // Centralizar o componente em (0, 0)
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const no of estados) {
    minX = Math.min(minX, no.x - no.raio);
    maxX = Math.max(maxX, no.x + no.raio);
    minY = Math.min(minY, no.y - no.raio);
    maxY = Math.max(maxY, no.y + no.raio);
  }
  const centroX = (minX + maxX) / 2;
  const centroY = (minY + maxY) / 2;

  const posicoes = new Map<string, PosicaoMapa>();
  let raioEnvolvente = 0;
  for (const no of estados) {
    const x = no.x - centroX;
    const y = no.y - centroY;
    posicoes.set(no.id, { x, y });
    raioEnvolvente = Math.max(
      raioEnvolvente,
      Math.hypot(x, y) + no.raio + PADDING_ENVOLVENTE_ROTULO,
    );
  }

  return { posicoes, raioEnvolvente };
}

export function calcularLayoutConstelacaoGrafo(
  nos: readonly NoLayoutGrafo[],
  arestas: readonly ArestaLayoutGrafo[],
): Record<string, PosicaoMapa> {
  if (nos.length === 0) {
    return {};
  }
  if (nos.length === 1) {
    return { [nos[0].id]: { x: 0, y: 0 } };
  }

  const componentes = agruparComponentesConexos(nos, arestas);
  const colocados: {
    readonly cx: number;
    readonly cy: number;
    readonly raio: number;
    readonly posicoes: Map<string, PosicaoMapa>;
  }[] = [];

  for (const componente of componentes) {
    const { posicoes, raioEnvolvente } = simularComponente(componente, arestas);

    if (colocados.length === 0) {
      colocados.push({
        cx: 0,
        cy: 0,
        raio: raioEnvolvente,
        posicoes,
      });
      continue;
    }

    let cx = 0;
    let cy = 0;
    let encontrou = false;
    for (let passo = 1; passo < 5000; passo += 1) {
      const angulo = passo * 0.42;
      const distanciaCentro = 48 + passo * 14;
      const candidatoX = Math.cos(angulo) * distanciaCentro;
      const candidatoY = Math.sin(angulo) * distanciaCentro;

      let colide = false;
      for (const existente of colocados) {
        const minDist =
          existente.raio + raioEnvolvente + MARGEM_ENTRE_COMPONENTES;
        if (Math.hypot(candidatoX - existente.cx, candidatoY - existente.cy) < minDist) {
          colide = true;
          break;
        }
      }

      if (!colide) {
        cx = candidatoX;
        cy = candidatoY;
        encontrou = true;
        break;
      }
    }

    if (!encontrou) {
      let maiorDireita = 0;
      for (const existente of colocados) {
        maiorDireita = Math.max(maiorDireita, existente.cx + existente.raio);
      }
      cx = maiorDireita + raioEnvolvente + MARGEM_ENTRE_COMPONENTES;
      cy = 0;
    }

    colocados.push({
      cx,
      cy,
      raio: raioEnvolvente,
      posicoes,
    });
  }

  // Reunir e centralizar a constelação inteira na origem
  const bruto = new Map<string, PosicaoMapa>();
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const item of colocados) {
    for (const [id, pos] of item.posicoes) {
      const x = item.cx + pos.x;
      const y = item.cy + pos.y;
      bruto.set(id, { x, y });
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }

  const centroGlobalX = (minX + maxX) / 2;
  const centroGlobalY = (minY + maxY) / 2;
  const resultado: Record<string, PosicaoMapa> = {};

  for (const no of nos) {
    const pos = bruto.get(no.id) ?? { x: 0, y: 0 };
    resultado[no.id] = {
      x: Math.round(pos.x - centroGlobalX),
      y: Math.round(pos.y - centroGlobalY),
    };
  }

  return resultado;
}

export function calcularVizinhancaGrafo(
  nosSelecionados: ReadonlySet<string>,
  arestas: readonly ArestaLayoutGrafo[],
): ResultadoVizinhancaGrafo {
  if (nosSelecionados.size === 0) {
    return {
      ativo: false,
      nosEmFoco: new Set(),
      arestasEmFoco: new Set(),
    };
  }

  const nosEmFoco = new Set<string>(nosSelecionados);
  const arestasEmFoco = new Set<string>();

  for (const aresta of arestas) {
    const tocaOrigem = nosSelecionados.has(aresta.origem);
    const tocaDestino = nosSelecionados.has(aresta.destino);
    if (tocaOrigem || tocaDestino) {
      arestasEmFoco.add(aresta.id);
      nosEmFoco.add(aresta.origem);
      nosEmFoco.add(aresta.destino);
    }
  }

  return {
    ativo: true,
    nosEmFoco,
    arestasEmFoco,
  };
}

const FOLGA_BORDA_HIERARQUIA = 4;
const FOLGA_BORDA_DEPENDENCIA_DESTINO = 8;

export interface ObstaculoArestaGrafo {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly raio: number;
}

export interface EntradaCurvaturaDependencia {
  readonly origem: ObstaculoArestaGrafo;
  readonly destino: ObstaculoArestaGrafo;
  readonly obstaculos: readonly ObstaculoArestaGrafo[];
}

export interface EntradaPathArestaGrafo {
  readonly sourceX: number;
  readonly sourceY: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly tipoRelacao: 'hierarquia' | 'dependencia';
  readonly raioOrigem: number;
  readonly raioDestino: number;
  readonly curvatura?: number;
}

function pontoNoRetanguloRotulo(
  px: number,
  py: number,
  no: ObstaculoArestaGrafo,
  meiaLargura: number,
  alturaAbaixoCirculo: number,
): boolean {
  return (
    Math.abs(px - no.x) <= meiaLargura &&
    py >= no.y + no.raio - 2 &&
    py <= no.y + no.raio + alturaAbaixoCirculo
  );
}

function calcularPontosCurvaDependencia(
  sourceX: number,
  sourceY: number,
  targetX: number,
  targetY: number,
  raioOrigem: number,
  raioDestino: number,
  curvatura: number,
): {
  readonly x1: number;
  readonly y1: number;
  readonly ctrlX: number;
  readonly ctrlY: number;
  readonly x2: number;
  readonly y2: number;
} | null {
  const dx = targetX - sourceX;
  const dy = targetY - sourceY;
  const distancia = Math.hypot(dx, dy);
  if (!Number.isFinite(distancia) || distancia < 1) {
    return null;
  }

  const ux = dx / distancia;
  const uy = dy / distancia;
  const ctrlX = (sourceX + targetX) / 2 - uy * curvatura;
  const ctrlY = (sourceY + targetY) / 2 + ux * curvatura;

  const dsx = ctrlX - sourceX;
  const dsy = ctrlY - sourceY;
  const distSC = Math.hypot(dsx, dsy) || 1;
  const recuoOrigem = Math.min(
    raioOrigem + FOLGA_BORDA_HIERARQUIA,
    distSC * 0.45,
  );
  const x1 = sourceX + (dsx / distSC) * recuoOrigem;
  const y1 = sourceY + (dsy / distSC) * recuoOrigem;

  const dtx = targetX - ctrlX;
  const dty = targetY - ctrlY;
  const distCT = Math.hypot(dtx, dty) || 1;
  const recuoDestino = Math.min(
    raioDestino + FOLGA_BORDA_DEPENDENCIA_DESTINO,
    distCT * 0.45,
  );
  const x2 = targetX - (dtx / distCT) * recuoDestino;
  const y2 = targetY - (dty / distCT) * recuoDestino;

  return { x1, y1, ctrlX, ctrlY, x2, y2 };
}

export function calcularCurvaturaArestaDependencia({
  origem,
  destino,
  obstaculos,
}: EntradaCurvaturaDependencia): number {
  const dx = destino.x - origem.x;
  const dy = destino.y - origem.y;
  const distancia = Math.hypot(dx, dy);
  if (!Number.isFinite(distancia) || distancia < 1) {
    return 0;
  }

  const outros = obstaculos.filter(
    (item) => item.id !== origem.id && item.id !== destino.id,
  );

  // Prefere arcos curtos e quase retos; só aumenta a curva quando há obstáculo real no meio
  const baseSuave = Math.min(24, Math.max(16, distancia * 0.08));
  const limiteMaximo = Math.min(230, Math.max(120, distancia * 0.36));
  const magnitudesBrutas = [
    baseSuave,
    Math.min(44, Math.max(32, distancia * 0.12)),
    Math.max(64, distancia * 0.17),
    Math.max(96, distancia * 0.23),
    Math.max(138, distancia * 0.29),
    limiteMaximo,
  ];

  const candidatos: number[] = [];
  for (const magBruta of magnitudesBrutas) {
    const mag = Math.round(Math.min(magBruta, limiteMaximo));
    if (mag > 0 && !candidatos.includes(-mag)) {
      candidatos.push(-mag, mag);
    }
  }

  let melhorCurvatura = -Math.round(baseSuave);
  let melhorCusto = Number.POSITIVE_INFINITY;

  for (const curvatura of candidatos) {
    const pontos = calcularPontosCurvaDependencia(
      origem.x,
      origem.y,
      destino.x,
      destino.y,
      origem.raio,
      destino.raio,
      curvatura,
    );
    if (!pontos) {
      continue;
    }

    const { x1, y1, ctrlX, ctrlY, x2, y2 } = pontos;
    // Penalidade de curvatura prioriza trajetos mais retos e enxutos
    let custo = Math.abs(curvatura) * 1.65;

    // Ajuste suave apenas se a ponta da seta cair diretamente sob o rótulo do nó destino
    if (pontoNoRetanguloRotulo(x2, y2, destino, 48, 34)) {
      custo += 160;
    }

    const amostras = 19;
    for (let k = 1; k <= amostras; k += 1) {
      const t = k / (amostras + 1);
      const u = 1 - t;
      const px = u * u * x1 + 2 * u * t * ctrlX + t * t * x2;
      const py = u * u * y1 + 2 * u * t * ctrlY + t * t * y2;

      for (const obs of outros) {
        const distCentro = Math.hypot(px - obs.x, py - obs.y);
        if (distCentro < obs.raio + 14) {
          custo += 12_000;
        } else if (pontoNoRetanguloRotulo(px, py, obs, 68, 36)) {
          custo += 4_200;
        } else if (distCentro < obs.raio + 28) {
          custo += 220;
        }
      }
    }

    if (custo < melhorCusto) {
      melhorCusto = custo;
      melhorCurvatura = curvatura;
    }
  }

  return melhorCurvatura;
}

export function calcularPathArestaGrafo({
  sourceX,
  sourceY,
  targetX,
  targetY,
  tipoRelacao,
  raioOrigem,
  raioDestino,
  curvatura,
}: EntradaPathArestaGrafo): string | null {
  const dx = targetX - sourceX;
  const dy = targetY - sourceY;
  const distancia = Math.hypot(dx, dy);

  if (!Number.isFinite(distancia) || distancia < 1) {
    return null;
  }

  if (tipoRelacao === 'dependencia') {
    const curvaturaEfetiva =
      curvatura ?? Math.min(48, Math.max(24, distancia * 0.18));
    const pontos = calcularPontosCurvaDependencia(
      sourceX,
      sourceY,
      targetX,
      targetY,
      raioOrigem,
      raioDestino,
      curvaturaEfetiva,
    );
    if (!pontos) {
      return null;
    }
    return `M ${pontos.x1} ${pontos.y1} Q ${pontos.ctrlX} ${pontos.ctrlY} ${pontos.x2} ${pontos.y2}`;
  }

  const ux = dx / distancia;
  const uy = dy / distancia;
  const recuoOrigem = Math.min(
    raioOrigem + FOLGA_BORDA_HIERARQUIA,
    distancia * 0.42,
  );
  const recuoDestino = Math.min(
    raioDestino + FOLGA_BORDA_HIERARQUIA,
    distancia * 0.42,
  );

  const x1 = sourceX + ux * recuoOrigem;
  const y1 = sourceY + uy * recuoOrigem;
  const x2 = targetX - ux * recuoDestino;
  const y2 = targetY - uy * recuoDestino;

  return `M ${x1} ${y1} L ${x2} ${y2}`;
}
