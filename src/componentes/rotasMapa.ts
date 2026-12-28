import { codificarTrilhaQuery } from '../dominio/linksMapas';

export const ROTA_MENU_INICIAL = '/';
export const PARAM_TRILHA_MAPA = 'de';

export function rotaMapa(
  mapaId: string,
  objetivoId?: string | null,
  trilhaAncestraisIds?: readonly string[],
): string {
  const base = `/mapa/${encodeURIComponent(mapaId)}`;
  const partesQuery: string[] = [];

  if (objetivoId && objetivoId.trim().length > 0) {
    partesQuery.push(`objetivo=${encodeURIComponent(objetivoId)}`);
  }

  const trilhaCodificada = trilhaAncestraisIds
    ? codificarTrilhaQuery(trilhaAncestraisIds)
    : null;
  if (trilhaCodificada) {
    partesQuery.push(`${PARAM_TRILHA_MAPA}=${trilhaCodificada}`);
  }

  return partesQuery.length > 0 ? `${base}?${partesQuery.join('&')}` : base;
}

export function rotaMapaOuInicio(
  mapaId: string | null | undefined,
  objetivoId?: string | null,
  trilhaAncestraisIds?: readonly string[],
): string {
  if (!mapaId) {
    return ROTA_MENU_INICIAL;
  }
  return rotaMapa(mapaId, objetivoId, trilhaAncestraisIds);
}
