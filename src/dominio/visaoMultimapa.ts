import { mapearCoresEfetivasObjetivos } from './cores';
import { tarefaEstaBloqueada } from './dependencias';
import { contarTarefasPendentesPorDiaNosMapas } from './limiteDiario';
import { obterMapaPorId } from './mapas';
import {
  alocarTarefasDoDia,
  escolherProximaMelhorTarefa,
  ordenarTarefasDeHojePorPrioridade,
  type ProximaMelhorTarefa,
  type ResultadoAlocacaoDia,
} from './prioridade';
import { progressoDoObjetivo, type Progresso } from './progresso';
import {
  montarQuadroSemanal,
  resolverFocoSemanal,
  type ColunaDiaSemana,
  type FocoSemanalResolvido,
  type QuadroSemanal,
} from './semana';
import { filtrarTarefasPorTags } from './tags';
import { listarTarefasAtrasadas, listarTarefasDeHoje } from './tarefas';
import type {
  CorCategoria,
  DataLocal,
  FocoSemanal,
  MapaPlanejamento,
  Objetivo,
  Tarefa,
} from './tipos';

export interface ContextoVisaoMultimapa {
  readonly mapaFiltroIdEfetivo: string | null;
  readonly mapasNoEscopo: readonly MapaPlanejamento[];
  readonly exibirOrigemMapa: boolean;
  readonly todosObjetivos: readonly Objetivo[];
  readonly objetivosNoEscopo: readonly Objetivo[];
  readonly tarefasNoEscopo: readonly Tarefa[];
  readonly objetivosPorId: ReadonlyMap<string, Objetivo>;
  readonly mapaPorObjetivoId: ReadonlyMap<string, MapaPlanejamento>;
  readonly mapaPorTarefaId: ReadonlyMap<string, MapaPlanejamento>;
  readonly coresEfetivasPorObjetivo: ReadonlyMap<string, CorCategoria | null>;
}

export function filtrarMapasNoEscopo(
  mapas: readonly MapaPlanejamento[],
  mapaFiltroId: string | null,
): {
  readonly mapaFiltroIdEfetivo: string | null;
  readonly mapasNoEscopo: readonly MapaPlanejamento[];
} {
  if (mapaFiltroId !== null) {
    const encontrado = obterMapaPorId(mapas, mapaFiltroId);
    if (encontrado) {
      return {
        mapaFiltroIdEfetivo: encontrado.id,
        mapasNoEscopo: [encontrado],
      };
    }
  }

  return {
    mapaFiltroIdEfetivo: null,
    mapasNoEscopo: mapas,
  };
}

export function montarContextoVisaoMultimapa(
  mapas: readonly MapaPlanejamento[],
  mapaFiltroId: string | null,
): ContextoVisaoMultimapa {
  const { mapaFiltroIdEfetivo, mapasNoEscopo } = filtrarMapasNoEscopo(
    mapas,
    mapaFiltroId,
  );
  const exibirOrigemMapa = mapaFiltroIdEfetivo === null && mapas.length > 1;

  const todosObjetivos: Objetivo[] = [];
  const objetivosPorId = new Map<string, Objetivo>();
  const mapaPorObjetivoId = new Map<string, MapaPlanejamento>();
  const mapaPorTarefaId = new Map<string, MapaPlanejamento>();
  const coresEfetivasPorObjetivo = new Map<string, CorCategoria | null>();

  for (const mapa of mapas) {
    const coresDoMapa = mapearCoresEfetivasObjetivos(mapa.objetivos);
    for (const objetivo of mapa.objetivos) {
      todosObjetivos.push(objetivo);
      objetivosPorId.set(objetivo.id, objetivo);
      mapaPorObjetivoId.set(objetivo.id, mapa);
      coresEfetivasPorObjetivo.set(
        objetivo.id,
        coresDoMapa.get(objetivo.id) ?? null,
      );
    }
    for (const tarefa of mapa.tarefas) {
      mapaPorTarefaId.set(tarefa.id, mapa);
    }
  }

  const objetivosNoEscopo: Objetivo[] = [];
  const tarefasNoEscopo: Tarefa[] = [];
  for (const mapa of mapasNoEscopo) {
    objetivosNoEscopo.push(...mapa.objetivos);
    tarefasNoEscopo.push(...mapa.tarefas);
  }

  return {
    mapaFiltroIdEfetivo,
    mapasNoEscopo,
    exibirOrigemMapa,
    todosObjetivos,
    objetivosNoEscopo,
    tarefasNoEscopo,
    objetivosPorId,
    mapaPorObjetivoId,
    mapaPorTarefaId,
    coresEfetivasPorObjetivo,
  };
}

export function filtrarTarefasNosMapasPorTags(
  tarefas: readonly Tarefa[],
  mapaPorTarefaId: ReadonlyMap<string, MapaPlanejamento>,
  tagIds: readonly string[],
): Tarefa[] {
  if (tagIds.length === 0) {
    return [...tarefas];
  }

  return tarefas.filter((tarefa) => {
    const mapa = mapaPorTarefaId.get(tarefa.id);
    if (!mapa) {
      return false;
    }
    return filtrarTarefasPorTags([tarefa], mapa.objetivos, tagIds).length > 0;
  });
}

export interface EntradaDadosHojeMultimapa {
  readonly mapas: readonly MapaPlanejamento[];
  readonly mapaFiltroId: string | null;
  readonly filtroTagIds: readonly string[];
  readonly hoje: DataLocal;
  readonly capacidadeDiaria: number;
}

export interface DadosHojeMultimapa extends ContextoVisaoMultimapa {
  readonly alocacaoDia: ResultadoAlocacaoDia;
  readonly tarefasDeHojeTotais: readonly Tarefa[];
  readonly tarefasDeHoje: readonly Tarefa[];
  readonly proximaMelhor: ProximaMelhorTarefa | null;
  readonly tarefasAtrasadasTotais: readonly Tarefa[];
  readonly tarefasAtrasadas: readonly Tarefa[];
  readonly progressoHoje: Progresso;
}

export function montarDadosHojeMultimapa({
  mapas,
  mapaFiltroId,
  filtroTagIds,
  hoje,
  capacidadeDiaria,
}: EntradaDadosHojeMultimapa): DadosHojeMultimapa {
  const contexto = montarContextoVisaoMultimapa(mapas, mapaFiltroId);

  const alocacaoDia = alocarTarefasDoDia({
    objetivos: contexto.objetivosNoEscopo,
    tarefas: contexto.tarefasNoEscopo,
    hoje,
    capacidadeDiaria,
  });

  const brutasHoje: Tarefa[] = [];
  const atrasadasTotais: Tarefa[] = [];

  for (const mapa of contexto.mapasNoEscopo) {
    brutasHoje.push(...listarTarefasDeHoje(mapa.objetivos, mapa.tarefas, hoje));
    atrasadasTotais.push(
      ...listarTarefasAtrasadas(mapa.objetivos, mapa.tarefas, hoje),
    );
  }

  const tarefasDeHojeTotais = ordenarTarefasDeHojePorPrioridade(
    brutasHoje,
    alocacaoDia,
  );
  const tarefasDeHoje = filtrarTarefasNosMapasPorTags(
    tarefasDeHojeTotais,
    contexto.mapaPorTarefaId,
    filtroTagIds,
  );
  const tarefasAtrasadas = filtrarTarefasNosMapasPorTags(
    atrasadasTotais,
    contexto.mapaPorTarefaId,
    filtroTagIds,
  );

  const elegiveisDesbloqueadas = tarefasDeHoje.filter((tarefa) => {
    const mapa = contexto.mapaPorTarefaId.get(tarefa.id);
    if (!mapa) {
      return false;
    }
    return !tarefaEstaBloqueada(tarefa.id, mapa.objetivos, mapa.tarefas);
  });

  const proximaMelhor = escolherProximaMelhorTarefa(
    elegiveisDesbloqueadas,
    alocacaoDia,
  );

  const progressoHoje = progressoDoObjetivo(tarefasDeHojeTotais);

  return {
    ...contexto,
    alocacaoDia,
    tarefasDeHojeTotais,
    tarefasDeHoje,
    proximaMelhor,
    tarefasAtrasadasTotais: atrasadasTotais,
    tarefasAtrasadas,
    progressoHoje,
  };
}

export interface ColunaSemanaResumo {
  readonly coluna: ColunaDiaSemana;
  readonly tarefasVisiveis: readonly Tarefa[];
  readonly feitasNoDia: number;
  readonly diaConcluido: boolean;
}

export interface EntradaDadosSemanaMultimapa {
  readonly mapas: readonly MapaPlanejamento[];
  readonly focosSemanais: Readonly<Record<DataLocal, FocoSemanal>>;
  readonly mapaFiltroId: string | null;
  readonly filtroTagIds: readonly string[];
  readonly dataReferencia: DataLocal;
  readonly hoje: DataLocal;
  readonly limiteDiario: number;
}

export interface DadosSemanaMultimapa extends ContextoVisaoMultimapa {
  readonly quadro: QuadroSemanal;
  readonly colunasComResumo: readonly ColunaSemanaResumo[];
  readonly focoSemana: FocoSemanalResolvido;
  readonly mapaDoFoco: MapaPlanejamento | null;
}

export function montarDadosSemanaMultimapa({
  mapas,
  focosSemanais,
  mapaFiltroId,
  filtroTagIds,
  dataReferencia,
  hoje,
  limiteDiario,
}: EntradaDadosSemanaMultimapa): DadosSemanaMultimapa {
  const contexto = montarContextoVisaoMultimapa(mapas, mapaFiltroId);

  const contagemGlobalPorDia = contarTarefasPendentesPorDiaNosMapas(mapas);
  const quadro = montarQuadroSemanal({
    objetivos: contexto.objetivosNoEscopo,
    tarefas: contexto.tarefasNoEscopo,
    dataReferencia,
    hoje,
    limiteDiario,
    contagemGlobalPorDia,
  });

  const focoSemana = resolverFocoSemanal({
    objetivos: contexto.objetivosNoEscopo,
    tarefas: contexto.tarefasNoEscopo,
    focosSemanais,
    dataReferencia,
    hoje,
    capacidadeDiaria: limiteDiario,
    objetivosReferenciaManual: contexto.todosObjetivos,
  });

  const mapaDoFoco =
    focoSemana.modo !== 'vazio' && focoSemana.objetivo !== null
      ? (contexto.mapaPorObjetivoId.get(focoSemana.objetivo.id) ?? null)
      : null;

  const colunasComResumo = quadro.colunas.map((coluna) => {
    const tarefasVisiveis = filtrarTarefasNosMapasPorTags(
      coluna.tarefas,
      contexto.mapaPorTarefaId,
      filtroTagIds,
    );
    const feitasNoDia = coluna.tarefas.filter(
      (tarefa) => tarefa.status === 'feita',
    ).length;
    const diaConcluido =
      coluna.tarefas.length > 0 && feitasNoDia === coluna.tarefas.length;
    return { coluna, tarefasVisiveis, feitasNoDia, diaConcluido };
  });

  return {
    ...contexto,
    quadro,
    colunasComResumo,
    focoSemana,
    mapaDoFoco,
  };
}
