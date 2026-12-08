import { ambiente } from '../config/ambiente';
import { normalizarPreferenciaAnimacoes } from '../dominio/conquistas';
import { ehDataLocalValida } from '../dominio/datas';
import { podeSerFilho } from '../dominio/hierarquia';
import {
  sanitizarIconeDataUrl,
  sanitizarLinkPersistido,
} from '../dominio/links';
import { ehDirecaoLayoutMapa } from '../dominio/mapa';
import {
  ehNivelPrioridade,
  migrarImportanciaLegada,
  normalizarPrioridade,
} from '../dominio/prioridade';
import { inicioDaSemana } from '../dominio/semana';
import type {
  Conquista,
  DataLocal,
  DirecaoLayoutMapa,
  EstadoApp,
  FocoSemanal,
  MarcoConquista,
  Objetivo,
  PosicaoMapa,
  PreferenciaAnimacoes,
  Tarefa,
} from '../dominio/tipos';

type StorageLeitura = Pick<Storage, 'getItem'>;
type StorageEscrita = Pick<Storage, 'setItem'>;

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
): EstadoApp {
  return {
    versao: 1,
    objetivos: [],
    tarefas: [],
    mapa: { posicoes: {} },
    conquistas: [],
    focosSemanais: {},
    configuracoes: {
      limiteDiarioTarefas,
      animacoes,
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

export function migrarEstado(bruto: unknown, fallback: EstadoApp): EstadoApp {
  if (typeof bruto !== 'object' || bruto === null) {
    return fallback;
  }

  const dados = bruto as Record<string, unknown>;
  if (
    dados.versao !== 1 ||
    !Array.isArray(dados.objetivos) ||
    !Array.isArray(dados.tarefas)
  ) {
    return fallback;
  }

  const mapaBruto =
    typeof dados.mapa === 'object' && dados.mapa !== null
      ? (dados.mapa as Record<string, unknown>)
      : {};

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

  const objetivosBase: Objetivo[] = dados.objetivos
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

      return {
        ...(resto as unknown as Objetivo),
        paiId:
          typeof item.paiId === 'string' && item.paiId.trim().length > 0
            ? item.paiId
            : null,
        prioridade,
        recompensa: sanitizarTextoOpcional(item.recompensa),
        link: sanitizarLinkPersistido(item.link),
        iconeDataUrl: sanitizarIconeDataUrl(item.iconeDataUrl),
      };
    });

  const tarefasNormalizadas: Tarefa[] = dados.tarefas
    .filter(
      (item): item is Record<string, unknown> =>
        typeof item === 'object' && item !== null,
    )
    .map((item) => ({
      ...(item as unknown as Tarefa),
      prioridade: normalizarPrioridade(item.prioridade),
      link: sanitizarLinkPersistido(item.link),
      iconeDataUrl: sanitizarIconeDataUrl(item.iconeDataUrl),
    }));

  const objetivosNormalizados: Objetivo[] = [];
  for (const objetivo of objetivosBase) {
    const candidatos = [
      ...objetivosNormalizados,
      ...objetivosBase.slice(objetivosNormalizados.length),
    ];
    const paiValido =
      objetivo.paiId !== null &&
      podeSerFilho(candidatos, objetivo.id, objetivo.paiId)
        ? objetivo.paiId
        : null;
    objetivosNormalizados.push(
      paiValido === objetivo.paiId ? objetivo : { ...objetivo, paiId: null },
    );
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
    versao: 1,
    objetivos: objetivosNormalizados,
    tarefas: tarefasNormalizadas,
    mapa: {
      posicoes: sanitizarPosicoes(mapaBruto.posicoes),
      ...(direcoesSanitizadas ? { direcoes: direcoesSanitizadas } : {}),
      ...(recolhidosSanitizados ? { recolhidos: recolhidosSanitizados } : {}),
    },
    conquistas: sanitizarConquistas(dados.conquistas),
    focosSemanais: sanitizarFocosSemanais(
      dados.focosSemanais,
      idsObjetivosValidos,
    ),
    configuracoes: {
      limiteDiarioTarefas,
      animacoes,
    },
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
