export const ROTA_MENU_INICIAL = '/';

export function rotaMapa(
  mapaId: string,
  objetivoId?: string | null,
): string {
  const base = `/mapa/${encodeURIComponent(mapaId)}`;
  if (objetivoId && objetivoId.trim().length > 0) {
    return `${base}?objetivo=${encodeURIComponent(objetivoId)}`;
  }
  return base;
}

export function rotaMapaOuInicio(
  mapaId: string | null | undefined,
  objetivoId?: string | null,
): string {
  if (!mapaId) {
    return ROTA_MENU_INICIAL;
  }
  return rotaMapa(mapaId, objetivoId);
}
