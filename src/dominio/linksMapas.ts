import { progressoDoObjetivo } from './progresso';
import type { LinkMapa, MapaPlanejamento, PosicaoMapa } from './tipos';

export const LARGURA_LINK_MAPA = 236;
export const ALTURA_LINK_MAPA = 196;
export const TAMANHO_MAXIMO_ROTULO_LINK_MAPA = 80;
export const PREFIXO_NO_LINK_MAPA = 'lnk:';
const LIMITE_PROFUNDIDADE_TRILHA = 24;

export function chaveNoLinkMapa(id: string): string {
  return `${PREFIXO_NO_LINK_MAPA}${id}`;
}

export function extrairIdLinkMapaDaChave(
  chave: string | null | undefined,
): string | null {
  if (!chave || !chave.startsWith(PREFIXO_NO_LINK_MAPA)) {
    return null;
  }
  const id = chave.slice(PREFIXO_NO_LINK_MAPA.length);
  return id.length > 0 ? id : null;
}

export function normalizarRotuloLinkMapa(
  bruto?: string | null,
): string | null {
  if (typeof bruto !== 'string') {
    return null;
  }
  const limpo = bruto.trim().replace(/\s+/g, ' ');
  return limpo.length > 0 ? limpo : null;
}

export type MotivoRotuloLinkMapaInvalido = 'MUITO_LONGO';

export type ResultadoValidacaoRotuloLinkMapa =
  | { readonly ok: true; readonly rotulo: string | null }
  | { readonly ok: false; readonly motivo: MotivoRotuloLinkMapaInvalido };

export function validarRotuloLinkMapa(
  bruto?: string | null,
): ResultadoValidacaoRotuloLinkMapa {
  const rotulo = normalizarRotuloLinkMapa(bruto);
  if (rotulo !== null && rotulo.length > TAMANHO_MAXIMO_ROTULO_LINK_MAPA) {
    return { ok: false, motivo: 'MUITO_LONGO' };
  }
  return { ok: true, rotulo };
}

export type MotivoFalhaLinkMapa =
  | 'MAPA_ORIGEM_NAO_ENCONTRADO'
  | 'MAPA_DESTINO_NAO_ENCONTRADO'
  | 'AUTO_LINK'
  | 'CICLO_MAPAS'
  | 'DUPLICADO'
  | 'OBJETIVO_NAO_ENCONTRADO';

export type ResultadoValidacaoLinkMapa =
  | { readonly ok: true }
  | { readonly ok: false; readonly motivo: MotivoFalhaLinkMapa };

export interface OpcoesValidacaoLinkMapa {
  readonly objetivoId?: string | null;
  readonly ignorarLinkId?: string;
}

export interface ResumoBaseMapa {
  readonly totalObjetivos: number;
  readonly objetivosAtivos: number;
  readonly objetivosConcluidos: number;
  readonly totalTarefas: number;
  readonly tarefasPendentes: number;
  readonly tarefasConcluidas: number;
  readonly percentual: number;
}

export interface ResumoSeguroMapa extends ResumoBaseMapa {
  readonly totalLinksMapas: number;
}

export function calcularResumoBaseMapa(
  mapa: Pick<MapaPlanejamento, 'objetivos' | 'tarefas'>,
): ResumoBaseMapa {
  const totalObjetivos = mapa.objetivos.length;
  let objetivosAtivos = 0;
  let objetivosConcluidos = 0;

  for (const objetivo of mapa.objetivos) {
    if (objetivo.status === 'ativo') {
      objetivosAtivos += 1;
    } else if (objetivo.status === 'concluido') {
      objetivosConcluidos += 1;
    }
  }

  const progressoTarefas = progressoDoObjetivo(mapa.tarefas);
  const tarefasPendentes = progressoTarefas.total - progressoTarefas.feitos;
  const percentual =
    progressoTarefas.total > 0
      ? progressoTarefas.percentual
      : totalObjetivos > 0 && objetivosConcluidos === totalObjetivos
        ? 100
        : 0;

  return {
    totalObjetivos,
    objetivosAtivos,
    objetivosConcluidos,
    totalTarefas: progressoTarefas.total,
    tarefasPendentes,
    tarefasConcluidas: progressoTarefas.feitos,
    percentual,
  };
}

export type StatusCandidatoLinkMapa =
  | 'disponivel'
  | 'ja-vinculado'
  | 'criaria-ciclo';

export interface CandidatoLinkMapa {
  readonly mapa: MapaPlanejamento;
  readonly status: StatusCandidatoLinkMapa;
  readonly resumo: ResumoSeguroMapa;
}

function indexarMapasPorId(
  mapas: readonly MapaPlanejamento[],
): Map<string, MapaPlanejamento> {
  return new Map(mapas.map((mapa) => [mapa.id, mapa]));
}

export function mapaAlcanca(
  mapas: readonly MapaPlanejamento[],
  origemId: string,
  alvoId: string,
): boolean {
  if (origemId === alvoId) {
    return true;
  }

  const porId = indexarMapasPorId(mapas);
  const visitados = new Set<string>([origemId]);
  const fila: string[] = [origemId];

  while (fila.length > 0) {
    const atualId = fila.shift();
    if (atualId === undefined) {
      continue;
    }
    const atual = porId.get(atualId);
    if (!atual) {
      continue;
    }

    for (const link of atual.linksMapas) {
      if (link.mapaDestinoId === alvoId) {
        return true;
      }
      if (!visitados.has(link.mapaDestinoId) && porId.has(link.mapaDestinoId)) {
        visitados.add(link.mapaDestinoId);
        fila.push(link.mapaDestinoId);
      }
    }
  }

  return false;
}

export function podeVincularMapa(
  mapas: readonly MapaPlanejamento[],
  mapaOrigemId: string,
  mapaDestinoId: string,
  opcoes?: OpcoesValidacaoLinkMapa,
): ResultadoValidacaoLinkMapa {
  const porId = indexarMapasPorId(mapas);
  const origem = porId.get(mapaOrigemId);
  if (!origem) {
    return { ok: false, motivo: 'MAPA_ORIGEM_NAO_ENCONTRADO' };
  }

  const destino = porId.get(mapaDestinoId);
  if (!destino) {
    return { ok: false, motivo: 'MAPA_DESTINO_NAO_ENCONTRADO' };
  }

  if (mapaOrigemId === mapaDestinoId) {
    return { ok: false, motivo: 'AUTO_LINK' };
  }

  const ignorarLinkId = opcoes?.ignorarLinkId;
  const jaExiste = origem.linksMapas.some(
    (link) =>
      link.mapaDestinoId === mapaDestinoId &&
      (ignorarLinkId === undefined || link.id !== ignorarLinkId),
  );
  if (jaExiste) {
    return { ok: false, motivo: 'DUPLICADO' };
  }

  const objetivoId = opcoes?.objetivoId ?? null;
  if (
    objetivoId !== null &&
    !origem.objetivos.some((objetivo) => objetivo.id === objetivoId)
  ) {
    return { ok: false, motivo: 'OBJETIVO_NAO_ENCONTRADO' };
  }

  const mapasParaVerificacao =
    ignorarLinkId !== undefined
      ? mapas.map((mapa) =>
          mapa.id === mapaOrigemId
            ? {
                ...mapa,
                linksMapas: mapa.linksMapas.filter(
                  (link) => link.id !== ignorarLinkId,
                ),
              }
            : mapa,
        )
      : mapas;

  if (mapaAlcanca(mapasParaVerificacao, mapaDestinoId, mapaOrigemId)) {
    return { ok: false, motivo: 'CICLO_MAPAS' };
  }

  return { ok: true };
}

export function calcularResumoSeguroMapa(
  mapas: readonly MapaPlanejamento[],
  mapaId: string,
): ResumoSeguroMapa | null {
  const porId = indexarMapasPorId(mapas);
  const mapa = porId.get(mapaId);
  if (!mapa) {
    return null;
  }

  const base = calcularResumoBaseMapa(mapa);
  const destinosValidos = new Set<string>();
  for (const link of mapa.linksMapas) {
    if (link.mapaDestinoId !== mapa.id && porId.has(link.mapaDestinoId)) {
      destinosValidos.add(link.mapaDestinoId);
    }
  }

  return {
    ...base,
    totalLinksMapas: destinosValidos.size,
  };
}

export function classificarCandidatosLinkMapa(
  mapas: readonly MapaPlanejamento[],
  mapaOrigemId: string,
  ignorarLinkId?: string,
): CandidatoLinkMapa[] {
  const origem = mapas.find((mapa) => mapa.id === mapaOrigemId);
  if (!origem) {
    return [];
  }

  const candidatos: CandidatoLinkMapa[] = [];
  for (const mapa of mapas) {
    if (mapa.id === mapaOrigemId) {
      continue;
    }

    const resumo = calcularResumoSeguroMapa(mapas, mapa.id);
    if (!resumo) {
      continue;
    }

    const validacao = podeVincularMapa(mapas, mapaOrigemId, mapa.id, {
      ignorarLinkId,
    });
    let status: StatusCandidatoLinkMapa = 'disponivel';
    if (!validacao.ok) {
      if (validacao.motivo === 'DUPLICADO') {
        status = 'ja-vinculado';
      } else if (validacao.motivo === 'CICLO_MAPAS') {
        status = 'criaria-ciclo';
      }
    }

    candidatos.push({
      mapa,
      status,
      resumo,
    });
  }

  return candidatos;
}

export function listarMapasQueApontamPara(
  mapas: readonly MapaPlanejamento[],
  mapaDestinoId: string,
): MapaPlanejamento[] {
  return mapas.filter(
    (mapa) =>
      mapa.id !== mapaDestinoId &&
      mapa.linksMapas.some((link) => link.mapaDestinoId === mapaDestinoId),
  );
}

export function contarLinksApontandoParaMapa(
  mapas: readonly MapaPlanejamento[],
  mapaDestinoId: string,
): number {
  let total = 0;
  for (const mapa of mapas) {
    if (mapa.id === mapaDestinoId) {
      continue;
    }
    for (const link of mapa.linksMapas) {
      if (link.mapaDestinoId === mapaDestinoId) {
        total += 1;
      }
    }
  }
  return total;
}

export function limparLinksParaMapaExcluido(
  mapas: readonly MapaPlanejamento[],
  mapaExcluidoId: string,
): MapaPlanejamento[] {
  let alterouAlgum = false;

  const atualizados = mapas.map((mapa) => {
    const removidos = mapa.linksMapas.filter(
      (link) => link.mapaDestinoId === mapaExcluidoId,
    );
    if (removidos.length === 0) {
      return mapa;
    }

    alterouAlgum = true;
    const chavesRemovidas = new Set(
      removidos.map((link) => chaveNoLinkMapa(link.id)),
    );
    const novasPosicoes: Record<string, PosicaoMapa> = {};
    for (const [chave, posicao] of Object.entries(mapa.mapa.posicoes)) {
      if (!chavesRemovidas.has(chave)) {
        novasPosicoes[chave] = posicao;
      }
    }

    return {
      ...mapa,
      linksMapas: mapa.linksMapas.filter(
        (link) => link.mapaDestinoId !== mapaExcluidoId,
      ),
      mapa: {
        ...mapa.mapa,
        posicoes: novasPosicoes,
      },
    };
  });

  return alterouAlgum ? atualizados : [...mapas];
}

export function sanitizarLinksDeTodosMapas(
  mapas: readonly MapaPlanejamento[],
): MapaPlanejamento[] {
  const mapasLimpos: MapaPlanejamento[] = mapas.map((mapa) => ({
    ...mapa,
    linksMapas: [],
  }));
  const porId = indexarMapasPorId(mapasLimpos);

  for (let indice = 0; indice < mapas.length; indice += 1) {
    const mapaBruto = mapas[indice];
    const idsObjetivosValidos = new Set(
      mapaBruto.objetivos.map((objetivo) => objetivo.id),
    );
    const idsLinksVistos = new Set<string>();
    const linksAceitos: LinkMapa[] = [];

    for (const linkBruto of mapaBruto.linksMapas) {
      const id =
        typeof linkBruto.id === 'string' ? linkBruto.id.trim() : '';
      const mapaDestinoId =
        typeof linkBruto.mapaDestinoId === 'string'
          ? linkBruto.mapaDestinoId.trim()
          : '';
      if (
        id.length === 0 ||
        mapaDestinoId.length === 0 ||
        idsLinksVistos.has(id) ||
        !porId.has(mapaDestinoId)
      ) {
        continue;
      }

      const validacao = podeVincularMapa(
        mapasLimpos,
        mapaBruto.id,
        mapaDestinoId,
      );
      if (!validacao.ok) {
        continue;
      }

      const objetivoIdBruto =
        typeof linkBruto.objetivoId === 'string'
          ? linkBruto.objetivoId.trim()
          : '';
      const objetivoId =
        objetivoIdBruto.length > 0 && idsObjetivosValidos.has(objetivoIdBruto)
          ? objetivoIdBruto
          : null;
      const rotuloNormalizado = normalizarRotuloLinkMapa(linkBruto.rotulo);
      const rotulo =
        rotuloNormalizado !== null
          ? rotuloNormalizado.slice(0, TAMANHO_MAXIMO_ROTULO_LINK_MAPA)
          : null;

      idsLinksVistos.add(id);
      linksAceitos.push({
        id,
        mapaDestinoId,
        objetivoId,
        rotulo,
      });

      mapasLimpos[indice] = {
        ...mapasLimpos[indice],
        linksMapas: [...linksAceitos],
      };
      porId.set(mapaBruto.id, mapasLimpos[indice]);
    }
  }

  return mapasLimpos;
}

export function construirTrilhaNavegacao(
  mapas: readonly MapaPlanejamento[],
  ancestraisIds: readonly string[],
  mapaAtualId: string,
): MapaPlanejamento[] {
  const porId = indexarMapasPorId(mapas);
  const mapaAtual = porId.get(mapaAtualId);
  if (!mapaAtual) {
    return [];
  }

  const trilha: MapaPlanejamento[] = [];
  const vistos = new Set<string>();

  for (const id of ancestraisIds) {
    if (
      id === mapaAtualId ||
      vistos.has(id) ||
      trilha.length >= LIMITE_PROFUNDIDADE_TRILHA - 1
    ) {
      continue;
    }
    const mapa = porId.get(id);
    if (!mapa) {
      continue;
    }
    vistos.add(id);
    trilha.push(mapa);
  }

  trilha.push(mapaAtual);
  return trilha;
}

export function avancarTrilhaMapa(
  ancestraisAtuaisIds: readonly string[],
  mapaOrigemId: string,
  mapaDestinoId: string,
): string[] {
  if (mapaOrigemId === mapaDestinoId) {
    return [...ancestraisAtuaisIds];
  }

  const indiceDestinoExistente = ancestraisAtuaisIds.indexOf(mapaDestinoId);
  if (indiceDestinoExistente >= 0) {
    return ancestraisAtuaisIds.slice(0, indiceDestinoExistente);
  }

  const proxima: string[] = [];
  const vistos = new Set<string>();

  for (const id of ancestraisAtuaisIds) {
    if (id.length === 0 || id === mapaOrigemId || vistos.has(id)) {
      continue;
    }
    vistos.add(id);
    proxima.push(id);
  }

  if (mapaOrigemId.length > 0 && !vistos.has(mapaOrigemId)) {
    proxima.push(mapaOrigemId);
  }

  return proxima.length > LIMITE_PROFUNDIDADE_TRILHA - 1
    ? proxima.slice(proxima.length - (LIMITE_PROFUNDIDADE_TRILHA - 1))
    : proxima;
}

export function codificarTrilhaQuery(
  ancestraisIds: readonly string[],
): string | null {
  const validos = ancestraisIds.filter((id) => id.trim().length > 0);
  if (validos.length === 0) {
    return null;
  }
  return validos.map((id) => encodeURIComponent(id)).join(',');
}

export function decodificarTrilhaQuery(
  valor: string | null | undefined,
): string[] {
  if (!valor || valor.trim().length === 0) {
    return [];
  }

  const ids: string[] = [];
  for (const parte of valor.split(',')) {
    const limpa = parte.trim();
    if (limpa.length === 0) {
      continue;
    }
    try {
      const decodificada = decodeURIComponent(limpa).trim();
      if (decodificada.length > 0) {
        ids.push(decodificada);
      }
    } catch {
      // ignora segmento malformado na query string
    }
  }
  return ids;
}
