import { CORES_CATEGORIA, ehCorCategoria, sanitizarCorCategoria } from './cores';
import type { CorCategoria, Objetivo, Tag, Tarefa } from './tipos';

export const TAMANHO_MAXIMO_NOME_TAG = 32;

export type MotivoNomeTagInvalido = 'VAZIO' | 'MUITO_LONGO';

export type ResultadoValidacaoNomeTag =
  | { readonly ok: true; readonly nome: string }
  | { readonly ok: false; readonly motivo: MotivoNomeTagInvalido };

export function normalizarNomeTag(bruto: string): string {
  return bruto.trim().replace(/\s+/g, ' ');
}

export function chaveComparacaoTag(nome: string): string {
  return normalizarNomeTag(nome)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');
}

export function validarNomeTag(bruto: string): ResultadoValidacaoNomeTag {
  const nome = normalizarNomeTag(bruto);
  if (nome.length === 0) {
    return { ok: false, motivo: 'VAZIO' };
  }
  if (nome.length > TAMANHO_MAXIMO_NOME_TAG) {
    return { ok: false, motivo: 'MUITO_LONGO' };
  }
  return { ok: true, nome };
}

export function encontrarTagPorNome(
  tags: readonly Tag[],
  nome: string,
): Tag | undefined {
  const chave = chaveComparacaoTag(nome);
  if (chave.length === 0) {
    return undefined;
  }
  return tags.find((tag) => chaveComparacaoTag(tag.nome) === chave);
}

export function sanitizarCatalogoTags(bruto: unknown): Tag[] {
  if (!Array.isArray(bruto)) {
    return [];
  }

  const idsVistos = new Set<string>();
  const chavesVistas = new Set<string>();
  const resultado: Tag[] = [];

  for (const item of bruto) {
    if (typeof item !== 'object' || item === null) {
      continue;
    }

    const registro = item as Record<string, unknown>;
    const id =
      typeof registro.id === 'string' ? registro.id.trim() : '';
    if (id.length === 0 || idsVistos.has(id)) {
      continue;
    }

    if (typeof registro.nome !== 'string') {
      continue;
    }

    const validacao = validarNomeTag(registro.nome);
    if (!validacao.ok) {
      continue;
    }

    const chave = chaveComparacaoTag(validacao.nome);
    if (chavesVistas.has(chave)) {
      continue;
    }

    idsVistos.add(id);
    chavesVistas.add(chave);
    resultado.push({
      id,
      nome: validacao.nome,
      cor: sanitizarCorCategoria(registro.cor),
    });
  }

  return resultado;
}

export function sanitizarTagIds(
  bruto: unknown,
  idsTagsValidos: ReadonlySet<string>,
): string[] {
  if (!Array.isArray(bruto)) {
    return [];
  }

  const unicos = new Set<string>();
  for (const item of bruto) {
    if (typeof item === 'string') {
      const limpo = item.trim();
      if (limpo.length > 0 && idsTagsValidos.has(limpo)) {
        unicos.add(limpo);
      }
    }
  }

  return Array.from(unicos);
}

function coletarTagsNaCadeia(
  objetivoInicialId: string | null,
  porId: ReadonlyMap<string, Objetivo>,
  incluirInicial: boolean,
): string[] {
  const resultado: string[] = [];
  const vistos = new Set<string>();
  const visitados = new Set<string>();

  let atualId: string | null = objetivoInicialId;
  let primeiro = true;

  while (atualId !== null && !visitados.has(atualId)) {
    visitados.add(atualId);
    const objetivo = porId.get(atualId);
    if (!objetivo) {
      break;
    }

    if (!primeiro || incluirInicial) {
      for (const tagId of objetivo.tagIds) {
        if (!vistos.has(tagId)) {
          vistos.add(tagId);
          resultado.push(tagId);
        }
      }
    }

    primeiro = false;
    atualId = objetivo.paiId;
  }

  return resultado;
}

export function resolverTagsHerdadasObjetivo(
  objetivoId: string,
  objetivos: readonly Objetivo[],
): string[] {
  const porId = new Map(objetivos.map((objetivo) => [objetivo.id, objetivo]));
  return coletarTagsNaCadeia(objetivoId, porId, false);
}

export function resolverTagsEfetivasObjetivo(
  objetivoId: string,
  objetivos: readonly Objetivo[],
): string[] {
  const porId = new Map(objetivos.map((objetivo) => [objetivo.id, objetivo]));
  return coletarTagsNaCadeia(objetivoId, porId, true);
}

export function mapearTagsEfetivasObjetivos(
  objetivos: readonly Objetivo[],
): ReadonlyMap<string, readonly string[]> {
  const porId = new Map(objetivos.map((objetivo) => [objetivo.id, objetivo]));
  const resultado = new Map<string, readonly string[]>();

  for (const objetivo of objetivos) {
    resultado.set(objetivo.id, coletarTagsNaCadeia(objetivo.id, porId, true));
  }

  return resultado;
}

export function resolverTagsHerdadasTarefa(
  tarefa: Pick<Tarefa, 'objetivoId'>,
  objetivos: readonly Objetivo[],
): string[] {
  if (tarefa.objetivoId === null) {
    return [];
  }
  const porId = new Map(objetivos.map((objetivo) => [objetivo.id, objetivo]));
  return coletarTagsNaCadeia(tarefa.objetivoId, porId, true);
}

export function resolverTagsEfetivasTarefa(
  tarefa: Pick<Tarefa, 'objetivoId' | 'tagIds'>,
  objetivos: readonly Objetivo[],
): string[] {
  const resultado: string[] = [];
  const vistos = new Set<string>();

  for (const tagId of tarefa.tagIds) {
    if (!vistos.has(tagId)) {
      vistos.add(tagId);
      resultado.push(tagId);
    }
  }

  if (tarefa.objetivoId !== null) {
    const porId = new Map(objetivos.map((objetivo) => [objetivo.id, objetivo]));
    for (const tagId of coletarTagsNaCadeia(tarefa.objetivoId, porId, true)) {
      if (!vistos.has(tagId)) {
        vistos.add(tagId);
        resultado.push(tagId);
      }
    }
  }

  return resultado;
}

export function itemCorrespondeFiltroTags(
  tagsEfetivas: readonly string[],
  filtroTagIds: readonly string[],
): boolean {
  if (filtroTagIds.length === 0) {
    return true;
  }

  const filtroSet = new Set(filtroTagIds);
  return tagsEfetivas.some((tagId) => filtroSet.has(tagId));
}

export function filtrarTarefasPorTags(
  tarefas: readonly Tarefa[],
  objetivos: readonly Objetivo[],
  filtroTagIds: readonly string[],
): Tarefa[] {
  if (filtroTagIds.length === 0) {
    return [...tarefas];
  }

  const filtroSet = new Set(filtroTagIds);
  const efetivasPorObjetivo = mapearTagsEfetivasObjetivos(objetivos);

  return tarefas.filter((tarefa) => {
    if (tarefa.tagIds.some((tagId) => filtroSet.has(tagId))) {
      return true;
    }
    if (tarefa.objetivoId === null) {
      return false;
    }
    const tagsObjetivo = efetivasPorObjetivo.get(tarefa.objetivoId);
    return tagsObjetivo !== undefined && tagsObjetivo.some((tagId) => filtroSet.has(tagId));
  });
}

export interface CorrespondenciaMapaPorTags {
  readonly ativo: boolean;
  readonly objetivosCorrespondentes: ReadonlySet<string>;
  readonly tarefasCorrespondentes: ReadonlySet<string>;
  readonly objetivosComDescendenteCorrespondente: ReadonlySet<string>;
}

export function calcularCorrespondenciaMapaPorTags({
  objetivos,
  tarefas,
  filtroTagIds,
}: {
  readonly objetivos: readonly Objetivo[];
  readonly tarefas: readonly Tarefa[];
  readonly filtroTagIds: readonly string[];
}): CorrespondenciaMapaPorTags {
  if (filtroTagIds.length === 0) {
    return {
      ativo: false,
      objetivosCorrespondentes: new Set(),
      tarefasCorrespondentes: new Set(),
      objetivosComDescendenteCorrespondente: new Set(),
    };
  }

  const filtroSet = new Set(filtroTagIds);
  const porId = new Map(objetivos.map((objetivo) => [objetivo.id, objetivo]));
  const efetivasPorObjetivo = mapearTagsEfetivasObjetivos(objetivos);
  const objetivosCorrespondentes = new Set<string>();
  const tarefasCorrespondentes = new Set<string>();
  const objetivosComDescendenteCorrespondente = new Set<string>();

  function marcarAncestrais(objetivoIdInicial: string | null): void {
    const visitados = new Set<string>();
    let atualId = objetivoIdInicial;
    while (atualId !== null && !visitados.has(atualId)) {
      visitados.add(atualId);
      const obj = porId.get(atualId);
      if (!obj) {
        break;
      }
      objetivosComDescendenteCorrespondente.add(atualId);
      atualId = obj.paiId;
    }
  }

  for (const objetivo of objetivos) {
    const efetivas = efetivasPorObjetivo.get(objetivo.id) ?? [];
    if (efetivas.some((tagId) => filtroSet.has(tagId))) {
      objetivosCorrespondentes.add(objetivo.id);
      marcarAncestrais(objetivo.paiId);
    }
  }

  for (const tarefa of tarefas) {
    const correspondePropria = tarefa.tagIds.some((tagId) =>
      filtroSet.has(tagId),
    );
    const correspondeObjetivo =
      tarefa.objetivoId !== null &&
      objetivosCorrespondentes.has(tarefa.objetivoId);

    if (correspondePropria || correspondeObjetivo) {
      tarefasCorrespondentes.add(tarefa.id);
      marcarAncestrais(tarefa.objetivoId);
    }
  }

  return {
    ativo: true,
    objetivosCorrespondentes,
    tarefasCorrespondentes,
    objetivosComDescendenteCorrespondente,
  };
}

export function sugerirProximaCorTag(tags: readonly Tag[]): CorCategoria {
  const contagem = new Map<CorCategoria, number>(
    CORES_CATEGORIA.map((cor) => [cor, 0]),
  );

  for (const tag of tags) {
    if (ehCorCategoria(tag.cor)) {
      contagem.set(tag.cor, (contagem.get(tag.cor) ?? 0) + 1);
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

export function ordenarTagsParaExibicao(tags: readonly Tag[]): Tag[] {
  return [...tags].sort((a, b) =>
    a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }),
  );
}

export function contarUsoTags(
  tags: readonly Tag[],
  objetivos: readonly Objetivo[],
  tarefas: readonly Tarefa[],
): ReadonlyMap<string, number> {
  const contagem = new Map<string, number>(tags.map((tag) => [tag.id, 0]));

  for (const objetivo of objetivos) {
    for (const tagId of objetivo.tagIds) {
      if (contagem.has(tagId)) {
        contagem.set(tagId, (contagem.get(tagId) ?? 0) + 1);
      }
    }
  }

  for (const tarefa of tarefas) {
    for (const tagId of tarefa.tagIds) {
      if (contagem.has(tagId)) {
        contagem.set(tagId, (contagem.get(tagId) ?? 0) + 1);
      }
    }
  }

  return contagem;
}
