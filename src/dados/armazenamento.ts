import { ambiente } from '../config/ambiente';
import { normalizarPreferenciaAnimacoes } from '../dominio/conquistas';
import {
  normalizarPreferenciaTema,
  sanitizarCorCategoria,
} from '../dominio/cores';
import { ehDataLocalValida } from '../dominio/datas';
import {
  podeBloquearObjetivo,
  podeBloquearTarefa,
} from '../dominio/dependencias';
import { podeSerFilho } from '../dominio/hierarquia';
import {
  sanitizarIconeDataUrl,
  sanitizarLinkPersistido,
} from '../dominio/links';
import {
  normalizarRotuloLinkMapa,
  sanitizarLinksDeTodosMapas,
  TAMANHO_MAXIMO_ROTULO_LINK_MAPA,
} from '../dominio/linksMapas';
import { ehDirecaoLayoutMapa } from '../dominio/mapa';
import {
  criarMapaPadrao,
  ID_MAPA_PADRAO,
  normalizarDescricaoMapa,
  normalizarTituloMapa,
  sanitizarIconeMapa,
  TAMANHO_MAXIMO_DESCRICAO_MAPA,
  TAMANHO_MAXIMO_TITULO_MAPA,
  TIMESTAMP_MAPA_PADRAO,
} from '../dominio/mapas';
import {
  ehNivelPrioridade,
  migrarImportanciaLegada,
  normalizarPrioridade,
} from '../dominio/prioridade';
import { inicioDaSemana } from '../dominio/semana';
import { sanitizarCatalogoTags, sanitizarTagIds } from '../dominio/tags';
import type {
  Conquista,
  ConteudoMapa,
  DataLocal,
  DirecaoLayoutMapa,
  EstadoApp,
  FocoSemanal,
  LinkMapa,
  MapaPlanejamento,
  MarcoConquista,
  Objetivo,
  PosicaoMapa,
  PreferenciaAnimacoes,
  PreferenciaTema,
  Tarefa,
} from '../dominio/tipos';

type StorageLeitura = Pick<Storage, 'getItem'>;
type StorageEscrita = Pick<Storage, 'setItem'>;

const TITULO_MAPA_FALLBACK = 'Mapa sem título';

export function detectarAnimacoesPadrao(): PreferenciaAnimacoes {
  try {
    if (
      typeof globalThis.matchMedia === 'function' &&
      globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return 'reduzida';
    }
  } catch {
    // fallback seguro caso matchMedia não esteja disponível
  }

  return 'normal';
}

export function criarEstadoInicial(
  limiteDiarioTarefas: number = ambiente.limiteDiarioTarefasPadrao,
  animacoes: PreferenciaAnimacoes = detectarAnimacoesPadrao(),
  tema: PreferenciaTema = 'sistema',
): EstadoApp {
  return {
    versao: 1,
    mapas: [criarMapaPadrao()],
    mapaAtivoId: ID_MAPA_PADRAO,
    focosSemanais: {},
    tags: [],
    configuracoes: {
      limiteDiarioTarefas,
      animacoes,
      tema,
    },
  };
}

function sanitizarPosicoes(bruto: unknown): Record<string, PosicaoMapa> {
  if (typeof bruto !== 'object' || bruto === null || Array.isArray(bruto)) {
    return {};
  }

  const posicoes: Record<string, PosicaoMapa> = {};
  for (const [chave, valor] of Object.entries(bruto)) {
    if (
      typeof valor === 'object' &&
      valor !== null &&
      typeof (valor as { x?: unknown }).x === 'number' &&
      Number.isFinite((valor as { x: number }).x) &&
      typeof (valor as { y?: unknown }).y === 'number' &&
      Number.isFinite((valor as { y: number }).y)
    ) {
      posicoes[chave] = {
        x: (valor as { x: number }).x,
        y: (valor as { y: number }).y,
      };
    }
  }

  return posicoes;
}

function sanitizarDirecoes(
  bruto: unknown,
): Record<string, DirecaoLayoutMapa> | undefined {
  if (typeof bruto !== 'object' || bruto === null || Array.isArray(bruto)) {
    return undefined;
  }

  const direcoes: Record<string, DirecaoLayoutMapa> = {};
  let temAlguma = false;
  for (const [chave, valor] of Object.entries(bruto)) {
    if (ehDirecaoLayoutMapa(valor)) {
      direcoes[chave] = valor;
      temAlguma = true;
    }
  }

  return temAlguma ? direcoes : undefined;
}

function sanitizarRecolhidos(
  bruto: unknown,
  idsObjetivosValidos: ReadonlySet<string>,
): string[] | undefined {
  if (!Array.isArray(bruto)) {
    return undefined;
  }

  const unicos = new Set<string>();
  for (const item of bruto) {
    if (typeof item === 'string' && idsObjetivosValidos.has(item)) {
      unicos.add(item);
    }
  }

  return unicos.size > 0 ? Array.from(unicos) : undefined;
}

function sanitizarTextoOpcional(bruto: unknown): string | null {
  if (typeof bruto !== 'string') {
    return null;
  }
  const limpo = bruto.trim();
  return limpo.length > 0 ? limpo : null;
}

function sanitizarListaIdsBrutos(bruto: unknown): string[] {
  if (!Array.isArray(bruto)) {
    return [];
  }

  const unicos = new Set<string>();
  for (const item of bruto) {
    if (typeof item === 'string') {
      const limpo = item.trim();
      if (limpo.length > 0) {
        unicos.add(limpo);
      }
    }
  }
  return Array.from(unicos);
}

function ehMarcoValido(valor: unknown): valor is MarcoConquista {
  return valor === 25 || valor === 50 || valor === 75 || valor === 100;
}

function sanitizarConquistas(bruto: unknown): Conquista[] {
  if (!Array.isArray(bruto)) {
    return [];
  }

  const conquistas: Conquista[] = [];
  for (const item of bruto) {
    if (typeof item !== 'object' || item === null) {
      continue;
    }
    const registro = item as Record<string, unknown>;
    const id = sanitizarTextoOpcional(registro.id);
    const objetivoId = sanitizarTextoOpcional(registro.objetivoId);
    const em = sanitizarTextoOpcional(registro.em);
    const tipo = registro.tipo;
    const marco = registro.marco;

    if (
      id === null ||
      objetivoId === null ||
      em === null ||
      (tipo !== 'marco' && tipo !== 'objetivo') ||
      !ehMarcoValido(marco)
    ) {
      continue;
    }

    conquistas.push({
      id,
      tipo,
      objetivoId,
      marco,
      em,
      reflexao: sanitizarTextoOpcional(registro.reflexao),
    });
  }

  return conquistas;
}

function sanitizarFocosSemanais(
  bruto: unknown,
  idsObjetivosValidos: ReadonlySet<string>,
): Record<DataLocal, FocoSemanal> {
  if (typeof bruto !== 'object' || bruto === null || Array.isArray(bruto)) {
    return {};
  }

  const focos: Record<DataLocal, FocoSemanal> = {};
  for (const [chave, valor] of Object.entries(bruto)) {
    if (!ehDataLocalValida(chave)) {
      continue;
    }
    if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) {
      continue;
    }

    const registro = valor as Record<string, unknown>;
    const objetivoIdBruto = sanitizarTextoOpcional(registro.objetivoId);
    const objetivoId =
      objetivoIdBruto !== null && idsObjetivosValidos.has(objetivoIdBruto)
        ? objetivoIdBruto
        : null;
    const texto = sanitizarTextoOpcional(registro.texto);

    if (objetivoId === null && texto === null) {
      continue;
    }

    const chaveNormalizada = inicioDaSemana(chave);
    focos[chaveNormalizada] = { objetivoId, texto };
  }

  return focos;
}

function sanitizarLinksMapasBrutos(
  bruto: unknown,
  idsObjetivosValidos: ReadonlySet<string>,
): LinkMapa[] {
  if (!Array.isArray(bruto)) {
    return [];
  }

  const links: LinkMapa[] = [];
  const idsVistos = new Set<string>();
  for (const item of bruto) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      continue;
    }

    const registro = item as Record<string, unknown>;
    const id = sanitizarTextoOpcional(registro.id);
    const mapaDestinoId = sanitizarTextoOpcional(registro.mapaDestinoId);
    if (id === null || mapaDestinoId === null || idsVistos.has(id)) {
      continue;
    }

    idsVistos.add(id);
    const objetivoIdBruto = sanitizarTextoOpcional(registro.objetivoId);
    const objetivoId =
      objetivoIdBruto !== null && idsObjetivosValidos.has(objetivoIdBruto)
        ? objetivoIdBruto
        : null;
    const rotuloLimpo = normalizarRotuloLinkMapa(
      typeof registro.rotulo === 'string' ? registro.rotulo : null,
    );
    const rotulo =
      rotuloLimpo !== null
        ? rotuloLimpo.slice(0, TAMANHO_MAXIMO_ROTULO_LINK_MAPA)
        : null;

    links.push({
      id,
      mapaDestinoId,
      objetivoId,
      rotulo,
    });
  }

  return links;
}

function sanitizarConteudoMapa(
  dados: Record<string, unknown>,
  idsTagsValidos: ReadonlySet<string>,
): ConteudoMapa {
  const mapaBruto =
    typeof dados.mapa === 'object' && dados.mapa !== null
      ? (dados.mapa as Record<string, unknown>)
      : {};

  const objetivosBrutos = Array.isArray(dados.objetivos) ? dados.objetivos : [];
  const tarefasBrutas = Array.isArray(dados.tarefas) ? dados.tarefas : [];

  const bloqueadoresBrutosPorObjetivo = new Map<string, string[]>();
  const objetivosBase: Objetivo[] = objetivosBrutos
    .filter(
      (item): item is Record<string, unknown> =>
        typeof item === 'object' && item !== null,
    )
    .map((item) => {
      const { importancia: importanciaLegada, ...resto } = item;
      const prioridade = ehNivelPrioridade(item.prioridade)
        ? item.prioridade
        : importanciaLegada !== undefined
          ? migrarImportanciaLegada(importanciaLegada)
          : normalizarPrioridade(item.prioridade);

      const objetivoBase: Objetivo = {
        ...(resto as unknown as Objetivo),
        paiId:
          typeof item.paiId === 'string' && item.paiId.trim().length > 0
            ? item.paiId
            : null,
        bloqueadoPorIds: [],
        prioridade,
        cor: sanitizarCorCategoria(item.cor),
        tagIds: sanitizarTagIds(item.tagIds, idsTagsValidos),
        recompensa: sanitizarTextoOpcional(item.recompensa),
        link: sanitizarLinkPersistido(item.link),
        iconeDataUrl: sanitizarIconeDataUrl(item.iconeDataUrl),
      };
      bloqueadoresBrutosPorObjetivo.set(
        objetivoBase.id,
        sanitizarListaIdsBrutos(item.bloqueadoPorIds),
      );
      return objetivoBase;
    });

  const bloqueadoresBrutosPorTarefa = new Map<string, string[]>();
  const tarefasBase: Tarefa[] = tarefasBrutas
    .filter(
      (item): item is Record<string, unknown> =>
        typeof item === 'object' && item !== null,
    )
    .map((item) => {
      const tarefaBase: Tarefa = {
        ...(item as unknown as Tarefa),
        bloqueadaPorIds: [],
        prioridade: normalizarPrioridade(item.prioridade),
        tagIds: sanitizarTagIds(item.tagIds, idsTagsValidos),
        link: sanitizarLinkPersistido(item.link),
        iconeDataUrl: sanitizarIconeDataUrl(item.iconeDataUrl),
      };
      bloqueadoresBrutosPorTarefa.set(
        tarefaBase.id,
        sanitizarListaIdsBrutos(item.bloqueadaPorIds),
      );
      return tarefaBase;
    });

  const objetivosComHierarquia: Objetivo[] = [];
  for (const objetivo of objetivosBase) {
    const candidatos = [
      ...objetivosComHierarquia,
      ...objetivosBase.slice(objetivosComHierarquia.length),
    ];
    const paiValido =
      objetivo.paiId !== null &&
      podeSerFilho(candidatos, objetivo.id, objetivo.paiId)
        ? objetivo.paiId
        : null;
    objetivosComHierarquia.push(
      paiValido === objetivo.paiId ? objetivo : { ...objetivo, paiId: null },
    );
  }

  const objetivosNormalizados: Objetivo[] = [...objetivosComHierarquia];
  for (let indice = 0; indice < objetivosNormalizados.length; indice += 1) {
    const objetivo = objetivosNormalizados[indice];
    const brutos = bloqueadoresBrutosPorObjetivo.get(objetivo.id) ?? [];
    const aceitos: string[] = [];
    for (const depId of brutos) {
      if (
        !aceitos.includes(depId) &&
        podeBloquearObjetivo(objetivosNormalizados, objetivo.id, depId)
      ) {
        aceitos.push(depId);
        objetivosNormalizados[indice] = {
          ...objetivosNormalizados[indice],
          bloqueadoPorIds: [...aceitos],
        };
      }
    }
  }

  const tarefasNormalizadas: Tarefa[] = [...tarefasBase];
  for (let indice = 0; indice < tarefasNormalizadas.length; indice += 1) {
    const tarefa = tarefasNormalizadas[indice];
    const brutos = bloqueadoresBrutosPorTarefa.get(tarefa.id) ?? [];
    const aceitos: string[] = [];
    for (const depId of brutos) {
      if (
        !aceitos.includes(depId) &&
        podeBloquearTarefa(tarefasNormalizadas, tarefa.id, depId)
      ) {
        aceitos.push(depId);
        tarefasNormalizadas[indice] = {
          ...tarefasNormalizadas[indice],
          bloqueadaPorIds: [...aceitos],
        };
      }
    }
  }

  const direcoesSanitizadas = sanitizarDirecoes(mapaBruto.direcoes);
  const idsObjetivosValidos = new Set(
    objetivosNormalizados.map((objetivo) => objetivo.id),
  );
  const recolhidosSanitizados = sanitizarRecolhidos(
    mapaBruto.recolhidos,
    idsObjetivosValidos,
  );

  return {
    objetivos: objetivosNormalizados,
    tarefas: tarefasNormalizadas,
    linksMapas: sanitizarLinksMapasBrutos(
      dados.linksMapas,
      idsObjetivosValidos,
    ),
    mapa: {
      posicoes: sanitizarPosicoes(mapaBruto.posicoes),
      ...(direcoesSanitizadas ? { direcoes: direcoesSanitizadas } : {}),
      ...(recolhidosSanitizados ? { recolhidos: recolhidosSanitizados } : {}),
    },
    conquistas: sanitizarConquistas(dados.conquistas),
  };
}

function derivarTimestampLegado(objetivos: readonly Objetivo[]): string {
  let menor: string | null = null;
  for (const objetivo of objetivos) {
    if (typeof objetivo.criadoEm === 'string') {
      const limpo = objetivo.criadoEm.trim();
      if (limpo.length > 0 && (menor === null || limpo < menor)) {
        menor = limpo;
      }
    }
  }
  return menor ?? TIMESTAMP_MAPA_PADRAO;
}

function sanitizarTituloMapaPersistido(bruto: unknown): string {
  if (typeof bruto !== 'string') {
    return TITULO_MAPA_FALLBACK;
  }
  const limpo = normalizarTituloMapa(bruto);
  if (limpo.length === 0) {
    return TITULO_MAPA_FALLBACK;
  }
  return limpo.slice(0, TAMANHO_MAXIMO_TITULO_MAPA);
}

function sanitizarDescricaoMapaPersistida(bruto: unknown): string | null {
  const limpa = normalizarDescricaoMapa(typeof bruto === 'string' ? bruto : null);
  if (limpa === null) {
    return null;
  }
  return limpa.slice(0, TAMANHO_MAXIMO_DESCRICAO_MAPA);
}

function sanitizarListaMapas(
  bruto: readonly unknown[],
  idsTagsValidos: ReadonlySet<string>,
): {
  readonly mapas: MapaPlanejamento[];
  readonly focosLegadosPorMapa: ReadonlyMap<string, unknown>;
} {
  const idsVistos = new Set<string>();
  const mapas: MapaPlanejamento[] = [];
  const focosLegadosPorMapa = new Map<string, unknown>();

  for (const item of bruto) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      continue;
    }

    const registro = item as Record<string, unknown>;
    const id = sanitizarTextoOpcional(registro.id);
    if (id === null || idsVistos.has(id)) {
      continue;
    }

    idsVistos.add(id);
    const conteudo = sanitizarConteudoMapa(registro, idsTagsValidos);
    const criadoEm =
      sanitizarTextoOpcional(registro.criadoEm) ??
      derivarTimestampLegado(conteudo.objetivos);
    const atualizadoEm =
      sanitizarTextoOpcional(registro.atualizadoEm) ?? criadoEm;

    if (registro.focosSemanais !== undefined) {
      focosLegadosPorMapa.set(id, registro.focosSemanais);
    }

    mapas.push({
      id,
      titulo: sanitizarTituloMapaPersistido(registro.titulo),
      descricao: sanitizarDescricaoMapaPersistida(registro.descricao),
      cor: sanitizarCorCategoria(registro.cor),
      icone: sanitizarIconeMapa(registro.icone),
      criadoEm,
      atualizadoEm,
      ...conteudo,
    });
  }

  return { mapas, focosLegadosPorMapa };
}

function migrarFocosSemanaisGlobais(
  focosRaizBrutos: unknown,
  mapas: readonly MapaPlanejamento[],
  mapaAtivoId: string | null,
  focosLegadosPorMapa: ReadonlyMap<string, unknown>,
): Record<DataLocal, FocoSemanal> {
  const idsObjetivosGlobais = new Set<string>();
  for (const mapa of mapas) {
    for (const objetivo of mapa.objetivos) {
      idsObjetivosGlobais.add(objetivo.id);
    }
  }

  const combinados: Record<DataLocal, FocoSemanal> = {};

  // 1. Focos legados de mapas não-ativos (menor precedência; primeiros mapas prevalecem sobre posteriores)
  const mapasNaoAtivos = mapas.filter((mapa) => mapa.id !== mapaAtivoId);
  for (let indice = mapasNaoAtivos.length - 1; indice >= 0; indice -= 1) {
    const mapa = mapasNaoAtivos[indice];
    const brutoMapa = focosLegadosPorMapa.get(mapa.id);
    if (brutoMapa === undefined) {
      continue;
    }
    Object.assign(
      combinados,
      sanitizarFocosSemanais(brutoMapa, idsObjetivosGlobais),
    );
  }

  // 2. Focos legados do mapa ativo prevalecem sobre os demais mapas
  if (mapaAtivoId !== null) {
    const brutoAtivo = focosLegadosPorMapa.get(mapaAtivoId);
    if (brutoAtivo !== undefined) {
      Object.assign(
        combinados,
        sanitizarFocosSemanais(brutoAtivo, idsObjetivosGlobais),
      );
    }
  }

  // 3. Focos salvos na raiz têm maior precedência
  Object.assign(
    combinados,
    sanitizarFocosSemanais(focosRaizBrutos, idsObjetivosGlobais),
  );

  return combinados;
}

export function migrarEstado(bruto: unknown, fallback: EstadoApp): EstadoApp {
  if (typeof bruto !== 'object' || bruto === null) {
    return fallback;
  }

  const dados = bruto as Record<string, unknown>;
  if (dados.versao !== 1) {
    return fallback;
  }

  const configBruta =
    typeof dados.configuracoes === 'object' && dados.configuracoes !== null
      ? (dados.configuracoes as Record<string, unknown>)
      : {};

  const limiteSalvo = configBruta.limiteDiarioTarefas;
  const limiteDiarioTarefas =
    typeof limiteSalvo === 'number' &&
    Number.isSafeInteger(limiteSalvo) &&
    limiteSalvo >= 1
      ? limiteSalvo
      : fallback.configuracoes.limiteDiarioTarefas;

  const animacoes = normalizarPreferenciaAnimacoes(
    configBruta.animacoes,
    fallback.configuracoes.animacoes,
  );
  const tema = normalizarPreferenciaTema(
    configBruta.tema,
    fallback.configuracoes.tema,
  );

  const tagsNormalizadas = sanitizarCatalogoTags(dados.tags);
  const idsTagsValidos = new Set(tagsNormalizadas.map((tag) => tag.id));
  const configuracoes = {
    limiteDiarioTarefas,
    animacoes,
    tema,
  };

  if (Array.isArray(dados.mapas)) {
    const { mapas: mapasBrutosNormalizados, focosLegadosPorMapa } =
      sanitizarListaMapas(dados.mapas, idsTagsValidos);
    if (dados.mapas.length > 0 && mapasBrutosNormalizados.length === 0) {
      return fallback;
    }

    const mapasNormalizados = sanitizarLinksDeTodosMapas(
      mapasBrutosNormalizados,
    );

    const ativoBruto = sanitizarTextoOpcional(dados.mapaAtivoId);
    const mapaAtivoId =
      mapasNormalizados.length === 0
        ? null
        : ativoBruto !== null &&
            mapasNormalizados.some((mapa) => mapa.id === ativoBruto)
          ? ativoBruto
          : mapasNormalizados[0].id;

    const focosSemanais = migrarFocosSemanaisGlobais(
      dados.focosSemanais,
      mapasNormalizados,
      mapaAtivoId,
      focosLegadosPorMapa,
    );

    return {
      versao: 1,
      mapas: mapasNormalizados,
      mapaAtivoId,
      focosSemanais,
      tags: tagsNormalizadas,
      configuracoes,
    };
  }

  if (!Array.isArray(dados.objetivos) || !Array.isArray(dados.tarefas)) {
    return fallback;
  }

  const conteudoLegado = sanitizarConteudoMapa(dados, idsTagsValidos);
  const criadoEmLegado = derivarTimestampLegado(conteudoLegado.objetivos);
  const mapaMigrado = criarMapaPadrao({
    id: ID_MAPA_PADRAO,
    criadoEm: criadoEmLegado,
    atualizadoEm: criadoEmLegado,
    ...conteudoLegado,
    linksMapas: [],
  });
  const idsObjetivosLegado = new Set(
    mapaMigrado.objetivos.map((objetivo) => objetivo.id),
  );
  const focosSemanais = sanitizarFocosSemanais(
    dados.focosSemanais,
    idsObjetivosLegado,
  );

  return {
    versao: 1,
    mapas: [mapaMigrado],
    mapaAtivoId: ID_MAPA_PADRAO,
    focosSemanais,
    tags: tagsNormalizadas,
    configuracoes,
  };
}

export function carregarEstado(
  chave: string = ambiente.storageKey,
  storage?: StorageLeitura,
): EstadoApp {
  const fallback = criarEstadoInicial();

  try {
    const alvo = storage ?? globalThis.localStorage;
    if (!alvo) {
      return fallback;
    }

    const texto = alvo.getItem(chave);
    if (texto === null) {
      return fallback;
    }

    const parsed: unknown = JSON.parse(texto);
    return migrarEstado(parsed, fallback);
  } catch {
    return fallback;
  }
}

export function salvarEstado(
  estado: EstadoApp,
  chave: string = ambiente.storageKey,
  storage?: StorageEscrita,
): boolean {
  try {
    const alvo = storage ?? globalThis.localStorage;
    if (!alvo) {
      return false;
    }

    alvo.setItem(chave, JSON.stringify(estado));
    return true;
  } catch {
    return false;
  }
}
