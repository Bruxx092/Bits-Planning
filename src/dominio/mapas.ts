import {
  CORES_CATEGORIA,
  ehCorCategoria,
  mapearCoresEfetivasObjetivos,
  sanitizarCorCategoria,
} from './cores';
import { progressoAgregado } from './hierarquia';
import {
  ALTURA_LINK_MAPA,
  calcularResumoBaseMapa,
  chaveNoLinkMapa,
  LARGURA_LINK_MAPA,
  limparLinksParaMapaExcluido,
  type ResumoBaseMapa,
} from './linksMapas';
import {
  ALTURA_OBJETIVO_MAPA,
  ALTURA_TAREFA_MAPA,
  calcularVisibilidadeMapa,
  chaveNoObjetivo,
  chaveNoTarefa,
  LARGURA_OBJETIVO_MAPA,
  LARGURA_TAREFA_MAPA,
  organizarPorDia,
} from './mapa';
import type {
  Conquista,
  ConteudoMapa,
  CorCategoria,
  DataLocal,
  EstadoApp,
  FocoSemanal,
  IconeMapa,
  LinkMapa,
  MapaEstado,
  MapaPlanejamento,
  Objetivo,
  Tarefa,
} from './tipos';

export const ID_MAPA_PADRAO = 'mapa-principal';
export const TITULO_MAPA_PADRAO = 'Mapa principal';
export const TIMESTAMP_MAPA_PADRAO = '1970-01-01T00:00:00.000Z';
export const TAMANHO_MAXIMO_TITULO_MAPA = 80;
export const TAMANHO_MAXIMO_DESCRICAO_MAPA = 200;

export const ICONES_MAPA: readonly IconeMapa[] = [
  'trabalho',
  'estudos',
  'pessoal',
  'codigo',
  'saude',
  'financas',
  'foguete',
  'formatura',
  'criativo',
  'treino',
  'bussola',
] as const;

export const ROTULOS_ICONE_MAPA: Readonly<Record<IconeMapa, string>> = {
  trabalho: 'Trabalho',
  estudos: 'Estudos',
  pessoal: 'Pessoal',
  codigo: 'Projeto',
  saude: 'Saúde',
  financas: 'Finanças',
  foguete: 'Lançamento',
  formatura: 'Faculdade',
  criativo: 'Criativo',
  treino: 'Treino',
  bussola: 'Exploração',
};

const CONJUNTO_ICONES_MAPA: ReadonlySet<string> = new Set(ICONES_MAPA);

export function ehIconeMapa(valor: unknown): valor is IconeMapa {
  return typeof valor === 'string' && CONJUNTO_ICONES_MAPA.has(valor);
}

export function sanitizarIconeMapa(valor: unknown): IconeMapa | null {
  return ehIconeMapa(valor) ? valor : null;
}

export function rotuloIconeMapa(icone: IconeMapa | null): string {
  return icone === null ? 'Mapa (padrão)' : ROTULOS_ICONE_MAPA[icone];
}

export const CONTEUDO_MAPA_VAZIO: ConteudoMapa = {
  objetivos: [],
  tarefas: [],
  linksMapas: [],
  mapa: { posicoes: {} },
  conquistas: [],
};

export type MotivoTituloMapaInvalido = 'VAZIO' | 'MUITO_LONGO';

export type ResultadoValidacaoTituloMapa =
  | { readonly ok: true; readonly titulo: string }
  | { readonly ok: false; readonly motivo: MotivoTituloMapaInvalido };

export type MotivoDescricaoMapaInvalida = 'MUITO_LONGA';

export type ResultadoValidacaoDescricaoMapa =
  | { readonly ok: true; readonly descricao: string | null }
  | { readonly ok: false; readonly motivo: MotivoDescricaoMapaInvalida };

export type ResumoMapa = ResumoBaseMapa;

export interface NoVisaoGeralMapa {
  readonly id: string;
  readonly tipo: 'objetivo' | 'tarefa' | 'linkMapa';
  readonly ehMeta: boolean;
  readonly x: number;
  readonly y: number;
  readonly largura: number;
  readonly altura: number;
  readonly cor: CorCategoria | null;
  readonly concluido: boolean;
  readonly pausado: boolean;
  readonly percentual: number;
  readonly recolhido: boolean;
}

export interface ArestaVisaoGeralMapa {
  readonly id: string;
  readonly tipo: 'hierarquia' | 'tarefa' | 'bloqueio' | 'linkMapa';
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly cor: CorCategoria | null;
  readonly ativa: boolean;
}

export interface VisaoGeralMapa {
  readonly vazio: boolean;
  readonly viewBox: {
    readonly x: number;
    readonly y: number;
    readonly largura: number;
    readonly altura: number;
  };
  readonly nos: readonly NoVisaoGeralMapa[];
  readonly arestas: readonly ArestaVisaoGeralMapa[];
}

export interface EntradaCriarMapaPlanejamento {
  readonly id: string;
  readonly titulo: string;
  readonly descricao?: string | null;
  readonly cor?: CorCategoria | null;
  readonly icone?: IconeMapa | null;
  readonly criadoEm: string;
  readonly atualizadoEm?: string;
  readonly objetivos?: readonly Objetivo[];
  readonly tarefas?: readonly Tarefa[];
  readonly linksMapas?: readonly LinkMapa[];
  readonly mapa?: MapaEstado;
  readonly conquistas?: readonly Conquista[];
}

export interface EntradaAtualizarMetadadosMapa {
  readonly mapaId: string;
  readonly titulo: string;
  readonly descricao?: string | null;
  readonly cor?: CorCategoria | null;
  readonly icone?: IconeMapa | null;
  readonly atualizadoEm?: string;
}

export function normalizarTituloMapa(bruto: string): string {
  return bruto.trim().replace(/\s+/g, ' ');
}

export function validarTituloMapa(bruto: string): ResultadoValidacaoTituloMapa {
  const titulo = normalizarTituloMapa(bruto);
  if (titulo.length === 0) {
    return { ok: false, motivo: 'VAZIO' };
  }
  if (titulo.length > TAMANHO_MAXIMO_TITULO_MAPA) {
    return { ok: false, motivo: 'MUITO_LONGO' };
  }
  return { ok: true, titulo };
}

export function normalizarDescricaoMapa(
  bruto?: string | null,
): string | null {
  if (typeof bruto !== 'string') {
    return null;
  }
  const limpa = bruto.trim();
  return limpa.length > 0 ? limpa : null;
}

export function validarDescricaoMapa(
  bruto?: string | null,
): ResultadoValidacaoDescricaoMapa {
  const descricao = normalizarDescricaoMapa(bruto);
  if (descricao !== null && descricao.length > TAMANHO_MAXIMO_DESCRICAO_MAPA) {
    return { ok: false, motivo: 'MUITO_LONGA' };
  }
  return { ok: true, descricao };
}

export function criarMapaPlanejamento(
  entrada: EntradaCriarMapaPlanejamento,
): MapaPlanejamento {
  const tituloLimpo = normalizarTituloMapa(entrada.titulo);
  const criadoEm =
    entrada.criadoEm.trim().length > 0
      ? entrada.criadoEm.trim()
      : TIMESTAMP_MAPA_PADRAO;
  const atualizadoEm =
    typeof entrada.atualizadoEm === 'string' &&
    entrada.atualizadoEm.trim().length > 0
      ? entrada.atualizadoEm.trim()
      : criadoEm;

  return {
    id: entrada.id.trim(),
    titulo: tituloLimpo.length > 0 ? tituloLimpo : TITULO_MAPA_PADRAO,
    descricao: normalizarDescricaoMapa(entrada.descricao),
    cor: sanitizarCorCategoria(entrada.cor),
    icone: sanitizarIconeMapa(entrada.icone),
    criadoEm,
    atualizadoEm,
    objetivos: entrada.objetivos ?? [],
    tarefas: entrada.tarefas ?? [],
    linksMapas: entrada.linksMapas ?? [],
    mapa: entrada.mapa ?? { posicoes: {} },
    conquistas: entrada.conquistas ?? [],
  };
}

export function criarMapaPadrao(
  opcoes?: Partial<EntradaCriarMapaPlanejamento>,
): MapaPlanejamento {
  return criarMapaPlanejamento({
    id: opcoes?.id ?? ID_MAPA_PADRAO,
    titulo: opcoes?.titulo ?? TITULO_MAPA_PADRAO,
    descricao: opcoes?.descricao ?? null,
    cor: opcoes?.cor ?? null,
    icone: opcoes?.icone ?? null,
    criadoEm: opcoes?.criadoEm ?? TIMESTAMP_MAPA_PADRAO,
    atualizadoEm: opcoes?.atualizadoEm,
    objetivos: opcoes?.objetivos,
    tarefas: opcoes?.tarefas,
    linksMapas: opcoes?.linksMapas,
    mapa: opcoes?.mapa,
    conquistas: opcoes?.conquistas,
  });
}

export function obterMapaPorId(
  mapas: readonly MapaPlanejamento[],
  mapaId: string | null | undefined,
): MapaPlanejamento | null {
  if (!mapaId) {
    return null;
  }
  return mapas.find((mapa) => mapa.id === mapaId) ?? null;
}

export function obterMapaAtivo(
  estado: Pick<EstadoApp, 'mapas' | 'mapaAtivoId'>,
): MapaPlanejamento | null {
  if (estado.mapas.length === 0) {
    return null;
  }
  return (
    obterMapaPorId(estado.mapas, estado.mapaAtivoId) ?? estado.mapas[0] ?? null
  );
}

export function obterConteudoMapaAtivo(
  estado: Pick<EstadoApp, 'mapas' | 'mapaAtivoId'>,
): ConteudoMapa {
  return obterMapaAtivo(estado) ?? CONTEUDO_MAPA_VAZIO;
}

export function encontrarMapaDaTarefa(
  mapas: readonly MapaPlanejamento[],
  tarefaId: string,
  mapaPreferencialId?: string | null,
): MapaPlanejamento | null {
  if (mapaPreferencialId) {
    const preferencial = obterMapaPorId(mapas, mapaPreferencialId);
    if (preferencial?.tarefas.some((tarefa) => tarefa.id === tarefaId)) {
      return preferencial;
    }
  }
  return (
    mapas.find((mapa) => mapa.tarefas.some((tarefa) => tarefa.id === tarefaId)) ??
    null
  );
}

export function encontrarMapaDoObjetivo(
  mapas: readonly MapaPlanejamento[],
  objetivoId: string,
  mapaPreferencialId?: string | null,
): MapaPlanejamento | null {
  if (mapaPreferencialId) {
    const preferencial = obterMapaPorId(mapas, mapaPreferencialId);
    if (preferencial?.objetivos.some((objetivo) => objetivo.id === objetivoId)) {
      return preferencial;
    }
  }
  return (
    mapas.find((mapa) =>
      mapa.objetivos.some((objetivo) => objetivo.id === objetivoId),
    ) ?? null
  );
}

export function encontrarMapaDaConquista(
  mapas: readonly MapaPlanejamento[],
  conquistaId: string,
  mapaPreferencialId?: string | null,
): MapaPlanejamento | null {
  if (mapaPreferencialId) {
    const preferencial = obterMapaPorId(mapas, mapaPreferencialId);
    if (
      preferencial?.conquistas.some((conquista) => conquista.id === conquistaId)
    ) {
      return preferencial;
    }
  }
  return (
    mapas.find((mapa) =>
      mapa.conquistas.some((conquista) => conquista.id === conquistaId),
    ) ?? null
  );
}

export function calcularResumoMapa(
  mapa: Pick<MapaPlanejamento, 'objetivos' | 'tarefas'>,
): ResumoMapa {
  return calcularResumoBaseMapa(mapa);
}

export function adicionarMapa(
  estado: EstadoApp,
  novoMapa: MapaPlanejamento,
  ativar = true,
): EstadoApp {
  if (
    novoMapa.id.length === 0 ||
    estado.mapas.some((mapa) => mapa.id === novoMapa.id)
  ) {
    return estado;
  }

  return {
    ...estado,
    mapas: [...estado.mapas, novoMapa],
    mapaAtivoId:
      ativar || estado.mapaAtivoId === null ? novoMapa.id : estado.mapaAtivoId,
  };
}

export function atualizarMetadadosMapa(
  estado: EstadoApp,
  entrada: EntradaAtualizarMetadadosMapa,
): EstadoApp {
  const alvo = obterMapaPorId(estado.mapas, entrada.mapaId);
  if (!alvo) {
    return estado;
  }

  const validacaoTitulo = validarTituloMapa(entrada.titulo);
  if (!validacaoTitulo.ok) {
    return estado;
  }

  const validacaoDescricao =
    entrada.descricao !== undefined
      ? validarDescricaoMapa(entrada.descricao)
      : { ok: true as const, descricao: alvo.descricao };
  if (!validacaoDescricao.ok) {
    return estado;
  }

  const novaCor =
    entrada.cor !== undefined ? sanitizarCorCategoria(entrada.cor) : alvo.cor;
  const novoIcone =
    entrada.icone !== undefined ? sanitizarIconeMapa(entrada.icone) : alvo.icone;

  if (
    alvo.titulo === validacaoTitulo.titulo &&
    alvo.descricao === validacaoDescricao.descricao &&
    alvo.cor === novaCor &&
    alvo.icone === novoIcone
  ) {
    return estado;
  }

  const atualizadoEm =
    typeof entrada.atualizadoEm === 'string' &&
    entrada.atualizadoEm.trim().length > 0
      ? entrada.atualizadoEm.trim()
      : alvo.atualizadoEm;

  return {
    ...estado,
    mapas: estado.mapas.map((mapa) =>
      mapa.id === entrada.mapaId
        ? {
            ...mapa,
            titulo: validacaoTitulo.titulo,
            descricao: validacaoDescricao.descricao,
            cor: novaCor,
            icone: novoIcone,
            atualizadoEm,
          }
        : mapa,
    ),
  };
}

export function selecionarMapaAtivo(
  estado: EstadoApp,
  mapaId: string,
): EstadoApp {
  if (
    estado.mapaAtivoId === mapaId ||
    !estado.mapas.some((mapa) => mapa.id === mapaId)
  ) {
    return estado;
  }

  return {
    ...estado,
    mapaAtivoId: mapaId,
  };
}

export function limparObjetivosDosFocosSemanais(
  focosSemanais: Readonly<Record<DataLocal, FocoSemanal>>,
  objetivoIds: ReadonlySet<string>,
): Readonly<Record<DataLocal, FocoSemanal>> {
  if (objetivoIds.size === 0) {
    return focosSemanais;
  }

  let alterou = false;
  const proximos: Record<DataLocal, FocoSemanal> = {};

  for (const [semana, foco] of Object.entries(focosSemanais)) {
    if (foco.objetivoId === null || !objetivoIds.has(foco.objetivoId)) {
      proximos[semana] = foco;
      continue;
    }

    alterou = true;
    if (foco.texto !== null) {
      proximos[semana] = { objetivoId: null, texto: foco.texto };
    }
  }

  return alterou ? proximos : focosSemanais;
}

export function excluirMapaDoEstado(
  estado: EstadoApp,
  mapaId: string,
): EstadoApp {
  const indice = estado.mapas.findIndex((mapa) => mapa.id === mapaId);
  if (indice === -1) {
    return estado;
  }

  const mapaExcluido = estado.mapas[indice];
  const restantesSemExcluido = estado.mapas.filter(
    (mapa) => mapa.id !== mapaId,
  );
  const restantes = limparLinksParaMapaExcluido(restantesSemExcluido, mapaId);
  let proximoAtivoId = estado.mapaAtivoId;

  if (restantes.length === 0) {
    proximoAtivoId = null;
  } else if (
    estado.mapaAtivoId === mapaId ||
    !restantes.some((mapa) => mapa.id === estado.mapaAtivoId)
  ) {
    const proximoIndice = Math.min(indice, restantes.length - 1);
    proximoAtivoId = restantes[proximoIndice]?.id ?? null;
  }

  const idsObjetivosExcluidos = new Set(
    mapaExcluido.objetivos.map((objetivo) => objetivo.id),
  );
  const focosSemanais = limparObjetivosDosFocosSemanais(
    estado.focosSemanais,
    idsObjetivosExcluidos,
  );

  return {
    ...estado,
    mapas: restantes,
    mapaAtivoId: proximoAtivoId,
    focosSemanais,
  };
}

export function sugerirProximaCorMapa(
  mapas: readonly Pick<MapaPlanejamento, 'cor'>[],
): CorCategoria {
  const contagem = new Map<CorCategoria, number>(
    CORES_CATEGORIA.map((cor) => [cor, 0]),
  );

  for (const mapa of mapas) {
    if (ehCorCategoria(mapa.cor)) {
      contagem.set(mapa.cor, (contagem.get(mapa.cor) ?? 0) + 1);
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

const MARGEM_VISAO_GERAL = 90;
const LARGURA_MINIMA_VISAO_GERAL = 960;
const ALTURA_MINIMA_VISAO_GERAL = 480;

export function calcularVisaoGeralMapa(
  mapa: Pick<MapaPlanejamento, 'objetivos' | 'tarefas' | 'mapa'> & {
    readonly linksMapas?: readonly LinkMapa[];
  },
): VisaoGeralMapa {
  const { objetivos, tarefas, mapa: estadoLayout } = mapa;
  const linksMapas = mapa.linksMapas ?? [];
  const { objetivosOcultos, tarefasOcultas, linksMapasOcultos } =
    calcularVisibilidadeMapa({
      objetivos,
      tarefas,
      linksMapas,
      recolhidos: estadoLayout.recolhidos,
    });

  const posicoesFallback = organizarPorDia({
    objetivos,
    tarefas,
    linksMapas,
    direcoes: estadoLayout.direcoes,
  });
  const coresEfetivasPorObjetivo = mapearCoresEfetivasObjetivos(objetivos);
  const recolhidosSet = new Set(estadoLayout.recolhidos ?? []);
  const objetivosPorId = new Map(objetivos.map((o) => [o.id, o]));
  const tarefasPorId = new Map(tarefas.map((t) => [t.id, t]));
  const idsComFilhos = new Set<string>();
  for (const objetivo of objetivos) {
    if (objetivo.paiId !== null && objetivosPorId.has(objetivo.paiId)) {
      idsComFilhos.add(objetivo.paiId);
    }
  }

  const nos: NoVisaoGeralMapa[] = [];
  const centrosPorChave = new Map<string, { x: number; y: number }>();
  const objetivosVisiveis = new Set<string>();
  const tarefasVisiveis = new Set<string>();
  const linksVisiveis = new Set<string>();

  for (const objetivo of objetivos) {
    if (objetivosOcultos.has(objetivo.id)) {
      continue;
    }

    const chave = chaveNoObjetivo(objetivo.id);
    const pos = estadoLayout.posicoes[chave] ??
      posicoesFallback[chave] ?? { x: 0, y: 0 };
    const progresso = progressoAgregado(objetivo.id, objetivos, tarefas);
    const concluido = objetivo.status === 'concluido';
    const percentual =
      progresso.total > 0 ? progresso.percentual : concluido ? 100 : 0;

    objetivosVisiveis.add(objetivo.id);
    centrosPorChave.set(chave, {
      x: pos.x + LARGURA_OBJETIVO_MAPA / 2,
      y: pos.y + ALTURA_OBJETIVO_MAPA / 2,
    });
    nos.push({
      id: chave,
      tipo: 'objetivo',
      ehMeta: idsComFilhos.has(objetivo.id),
      x: pos.x,
      y: pos.y,
      largura: LARGURA_OBJETIVO_MAPA,
      altura: ALTURA_OBJETIVO_MAPA,
      cor: coresEfetivasPorObjetivo.get(objetivo.id) ?? null,
      concluido,
      pausado: objetivo.status === 'pausado',
      percentual,
      recolhido: recolhidosSet.has(objetivo.id),
    });
  }

  for (const tarefa of tarefas) {
    if (tarefasOcultas.has(tarefa.id)) {
      continue;
    }

    const chave = chaveNoTarefa(tarefa.id);
    const pos = estadoLayout.posicoes[chave] ??
      posicoesFallback[chave] ?? { x: 320, y: 0 };
    const objetivoPai =
      tarefa.objetivoId !== null
        ? (objetivosPorId.get(tarefa.objetivoId) ?? null)
        : null;
    const concluido = tarefa.status === 'feita';

    tarefasVisiveis.add(tarefa.id);
    centrosPorChave.set(chave, {
      x: pos.x + LARGURA_TAREFA_MAPA / 2,
      y: pos.y + ALTURA_TAREFA_MAPA / 2,
    });
    nos.push({
      id: chave,
      tipo: 'tarefa',
      ehMeta: false,
      x: pos.x,
      y: pos.y,
      largura: LARGURA_TAREFA_MAPA,
      altura: ALTURA_TAREFA_MAPA,
      cor:
        tarefa.objetivoId !== null
          ? (coresEfetivasPorObjetivo.get(tarefa.objetivoId) ?? null)
          : null,
      concluido,
      pausado: objetivoPai?.status === 'pausado',
      percentual: concluido ? 100 : 0,
      recolhido: false,
    });
  }

  for (const link of linksMapas) {
    if (linksMapasOcultos.has(link.id)) {
      continue;
    }

    const chave = chaveNoLinkMapa(link.id);
    const pos = estadoLayout.posicoes[chave] ??
      posicoesFallback[chave] ?? { x: 0, y: 0 };
    const objetivoPai =
      link.objetivoId !== null
        ? (objetivosPorId.get(link.objetivoId) ?? null)
        : null;

    linksVisiveis.add(link.id);
    centrosPorChave.set(chave, {
      x: pos.x + LARGURA_LINK_MAPA / 2,
      y: pos.y + ALTURA_LINK_MAPA / 2,
    });
    nos.push({
      id: chave,
      tipo: 'linkMapa',
      ehMeta: false,
      x: pos.x,
      y: pos.y,
      largura: LARGURA_LINK_MAPA,
      altura: ALTURA_LINK_MAPA,
      cor:
        link.objetivoId !== null
          ? (coresEfetivasPorObjetivo.get(link.objetivoId) ?? null)
          : null,
      concluido: false,
      pausado: objetivoPai?.status === 'pausado',
      percentual: 0,
      recolhido: false,
    });
  }

  if (nos.length === 0) {
    return {
      vazio: true,
      viewBox: {
        x: 0,
        y: 0,
        largura: LARGURA_MINIMA_VISAO_GERAL,
        altura: ALTURA_MINIMA_VISAO_GERAL,
      },
      nos: [],
      arestas: [],
    };
  }

  const arestas: ArestaVisaoGeralMapa[] = [];

  for (const objetivo of objetivos) {
    if (
      !objetivosVisiveis.has(objetivo.id) ||
      objetivo.paiId === null ||
      !objetivosVisiveis.has(objetivo.paiId)
    ) {
      continue;
    }

    const origem = centrosPorChave.get(chaveNoObjetivo(objetivo.paiId));
    const destino = centrosPorChave.get(chaveNoObjetivo(objetivo.id));
    if (origem && destino) {
      arestas.push({
        id: `hier:${objetivo.paiId}->${objetivo.id}`,
        tipo: 'hierarquia',
        x1: origem.x,
        y1: origem.y,
        x2: destino.x,
        y2: destino.y,
        cor: coresEfetivasPorObjetivo.get(objetivo.id) ?? null,
        ativa: true,
      });
    }
  }

  for (const tarefa of tarefas) {
    if (
      !tarefasVisiveis.has(tarefa.id) ||
      tarefa.objetivoId === null ||
      !objetivosVisiveis.has(tarefa.objetivoId)
    ) {
      continue;
    }

    const origem = centrosPorChave.get(chaveNoObjetivo(tarefa.objetivoId));
    const destino = centrosPorChave.get(chaveNoTarefa(tarefa.id));
    if (origem && destino) {
      arestas.push({
        id: `tar:${tarefa.objetivoId}->${tarefa.id}`,
        tipo: 'tarefa',
        x1: origem.x,
        y1: origem.y,
        x2: destino.x,
        y2: destino.y,
        cor: coresEfetivasPorObjetivo.get(tarefa.objetivoId) ?? null,
        ativa: true,
      });
    }
  }

  for (const link of linksMapas) {
    if (
      !linksVisiveis.has(link.id) ||
      link.objetivoId === null ||
      !objetivosVisiveis.has(link.objetivoId)
    ) {
      continue;
    }

    const origem = centrosPorChave.get(chaveNoObjetivo(link.objetivoId));
    const destino = centrosPorChave.get(chaveNoLinkMapa(link.id));
    if (origem && destino) {
      arestas.push({
        id: `lnk:${link.objetivoId}->${link.id}`,
        tipo: 'linkMapa',
        x1: origem.x,
        y1: origem.y,
        x2: destino.x,
        y2: destino.y,
        cor: coresEfetivasPorObjetivo.get(link.objetivoId) ?? null,
        ativa: true,
      });
    }
  }

  for (const objetivo of objetivos) {
    if (!objetivosVisiveis.has(objetivo.id)) {
      continue;
    }
    const destino = centrosPorChave.get(chaveNoObjetivo(objetivo.id));
    if (!destino) {
      continue;
    }
    for (const preReqId of objetivo.bloqueadoPorIds) {
      if (!objetivosVisiveis.has(preReqId)) {
        continue;
      }
      const origem = centrosPorChave.get(chaveNoObjetivo(preReqId));
      if (!origem) {
        continue;
      }
      const preReq = objetivosPorId.get(preReqId);
      arestas.push({
        id: `bloq-obj:${preReqId}->${objetivo.id}`,
        tipo: 'bloqueio',
        x1: origem.x,
        y1: origem.y,
        x2: destino.x,
        y2: destino.y,
        cor: null,
        ativa: preReq !== undefined && preReq.status !== 'concluido',
      });
    }
  }

  for (const tarefa of tarefas) {
    if (!tarefasVisiveis.has(tarefa.id)) {
      continue;
    }
    const destino = centrosPorChave.get(chaveNoTarefa(tarefa.id));
    if (!destino) {
      continue;
    }
    for (const preReqId of tarefa.bloqueadaPorIds) {
      if (!tarefasVisiveis.has(preReqId)) {
        continue;
      }
      const origem = centrosPorChave.get(chaveNoTarefa(preReqId));
      if (!origem) {
        continue;
      }
      const preReq = tarefasPorId.get(preReqId);
      arestas.push({
        id: `bloq-tar:${preReqId}->${tarefa.id}`,
        tipo: 'bloqueio',
        x1: origem.x,
        y1: origem.y,
        x2: destino.x,
        y2: destino.y,
        cor: null,
        ativa: preReq !== undefined && preReq.status !== 'feita',
      });
    }
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const no of nos) {
    if (no.x < minX) minX = no.x;
    if (no.y < minY) minY = no.y;
    if (no.x + no.largura > maxX) maxX = no.x + no.largura;
    if (no.y + no.altura > maxY) maxY = no.y + no.altura;
  }

  const larguraConteudo = maxX - minX + MARGEM_VISAO_GERAL * 2;
  const alturaConteudo = maxY - minY + MARGEM_VISAO_GERAL * 2;
  const larguraFinal = Math.max(larguraConteudo, LARGURA_MINIMA_VISAO_GERAL);
  const alturaFinal = Math.max(alturaConteudo, ALTURA_MINIMA_VISAO_GERAL);
  const centroX = (minX + maxX) / 2;
  const centroY = (minY + maxY) / 2;

  return {
    vazio: false,
    viewBox: {
      x: Math.round(centroX - larguraFinal / 2),
      y: Math.round(centroY - alturaFinal / 2),
      largura: Math.round(larguraFinal),
      altura: Math.round(alturaFinal),
    },
    nos,
    arestas,
  };
}
