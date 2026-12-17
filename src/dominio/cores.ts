import type {
  CorCategoria,
  Objetivo,
  PreferenciaTema,
  Tarefa,
} from './tipos';

export const CORES_CATEGORIA: readonly CorCategoria[] = [
  'indigo',
  'violeta',
  'rosa',
  'coral',
  'amarelo',
  'esmeralda',
  'ciano',
  'ardosia',
] as const;

export const ROTULOS_COR_CATEGORIA: Readonly<Record<CorCategoria, string>> = {
  indigo: 'Índigo',
  violeta: 'Violeta',
  rosa: 'Rosa',
  coral: 'Coral',
  amarelo: 'Amarelo',
  esmeralda: 'Esmeralda',
  ciano: 'Ciano',
  ardosia: 'Ardósia',
};

const CONJUNTO_CORES_CATEGORIA: ReadonlySet<string> = new Set(CORES_CATEGORIA);

export interface ResolucaoCorObjetivo {
  readonly cor: CorCategoria | null;
  readonly origemObjetivoId: string | null;
  readonly herdada: boolean;
}

export function ehCorCategoria(valor: unknown): valor is CorCategoria {
  return typeof valor === 'string' && CONJUNTO_CORES_CATEGORIA.has(valor);
}

export function sanitizarCorCategoria(valor: unknown): CorCategoria | null {
  return ehCorCategoria(valor) ? valor : null;
}

export function rotuloCorCategoria(cor: CorCategoria | null): string {
  return cor === null ? 'Neutro' : ROTULOS_COR_CATEGORIA[cor];
}

function resolverCorComMapa(
  objetivoId: string,
  porId: ReadonlyMap<string, Objetivo>,
): ResolucaoCorObjetivo {
  const visitados = new Set<string>();
  let atualId: string | null = objetivoId;

  while (atualId !== null && !visitados.has(atualId)) {
    visitados.add(atualId);
    const objetivo = porId.get(atualId);
    if (!objetivo) {
      break;
    }

    if (ehCorCategoria(objetivo.cor)) {
      return {
        cor: objetivo.cor,
        origemObjetivoId: objetivo.id,
        herdada: objetivo.id !== objetivoId,
      };
    }

    atualId = objetivo.paiId;
  }

  return {
    cor: null,
    origemObjetivoId: null,
    herdada: false,
  };
}

export function resolverCorDoObjetivo(
  objetivoId: string,
  objetivos: readonly Objetivo[],
): ResolucaoCorObjetivo {
  const porId = new Map(objetivos.map((objetivo) => [objetivo.id, objetivo]));
  return resolverCorComMapa(objetivoId, porId);
}

export function corEfetivaDoObjetivo(
  objetivoId: string,
  objetivos: readonly Objetivo[],
): CorCategoria | null {
  return resolverCorDoObjetivo(objetivoId, objetivos).cor;
}

export function mapearCoresEfetivasObjetivos(
  objetivos: readonly Objetivo[],
): ReadonlyMap<string, CorCategoria | null> {
  const porId = new Map(objetivos.map((objetivo) => [objetivo.id, objetivo]));
  const resultado = new Map<string, CorCategoria | null>();

  for (const objetivo of objetivos) {
    resultado.set(objetivo.id, resolverCorComMapa(objetivo.id, porId).cor);
  }

  return resultado;
}

export function corEfetivaDaTarefa(
  tarefa: Pick<Tarefa, 'objetivoId'>,
  objetivos: readonly Objetivo[],
): CorCategoria | null {
  if (tarefa.objetivoId === null) {
    return null;
  }
  return corEfetivaDoObjetivo(tarefa.objetivoId, objetivos);
}

export function sugerirProximaCorCategoria(
  objetivos: readonly Objetivo[],
): CorCategoria {
  const contagem = new Map<CorCategoria, number>(
    CORES_CATEGORIA.map((cor) => [cor, 0]),
  );

  for (const objetivo of objetivos) {
    if (ehCorCategoria(objetivo.cor)) {
      contagem.set(objetivo.cor, (contagem.get(objetivo.cor) ?? 0) + 1);
    }
  }

  let melhorCor: CorCategoria = CORES_CATEGORIA[0];
  let menorUso = contagem.get(melhorCor) ?? 0;

  for (const cor of CORES_CATEGORIA) {
    const uso = contagem.get(cor) ?? 0;
    if (uso < menorUso) {
      melhorCor = cor;
      menorUso = uso;
    }
  }

  return melhorCor;
}

export function normalizarPreferenciaTema(
  valor: unknown,
  fallback: PreferenciaTema = 'sistema',
): PreferenciaTema {
  if (valor === 'sistema' || valor === 'claro' || valor === 'escuro') {
    return valor;
  }
  return fallback;
}

export function atributoDataTheme(
  tema: PreferenciaTema,
): 'light' | 'dark' | null {
  if (tema === 'claro') {
    return 'light';
  }
  if (tema === 'escuro') {
    return 'dark';
  }
  return null;
}
