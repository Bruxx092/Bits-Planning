export const TIPOS_IMAGEM_ICONE_PERMITIDOS = [
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

export type TipoImagemIconePermitido =
  (typeof TIPOS_IMAGEM_ICONE_PERMITIDOS)[number];

export const DIMENSAO_ICONE_PX = 96;
export const TAMANHO_MAXIMO_ICONE_BYTES = 32 * 1024;
export const COMPRIMENTO_MAXIMO_DATA_URL_ICONE = 48_000;
export const ICONE_NENHUM = 'nenhum';

export type MotivoLinkInvalido = 'PROTOCOLO_NAO_PERMITIDO' | 'URL_INVALIDA';

export type ResultadoValidacaoLink =
  | { readonly ok: true; readonly link: string | null }
  | { readonly ok: false; readonly motivo: MotivoLinkInvalido };

const PADRAO_DATA_URL_ICONE =
  /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;

function contemCaractereControle(texto: string): boolean {
  for (let i = 0; i < texto.length; i += 1) {
    const codigo = texto.charCodeAt(i);
    if (codigo <= 0x1f || codigo === 0x7f) {
      return true;
    }
  }
  return false;
}

export function validarLink(
  bruto: string | null | undefined,
): ResultadoValidacaoLink {
  if (bruto === null || bruto === undefined) {
    return { ok: true, link: null };
  }

  const limpo = bruto.trim();
  if (limpo.length === 0) {
    return { ok: true, link: null };
  }

  if (contemCaractereControle(limpo) || /\s/.test(limpo)) {
    return { ok: false, motivo: 'URL_INVALIDA' };
  }

  let url: URL;
  try {
    url = new URL(limpo);
  } catch {
    return { ok: false, motivo: 'URL_INVALIDA' };
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, motivo: 'PROTOCOLO_NAO_PERMITIDO' };
  }

  if (url.hostname.length === 0) {
    return { ok: false, motivo: 'URL_INVALIDA' };
  }

  return { ok: true, link: url.href };
}

export function sanitizarLinkPersistido(bruto: unknown): string | null {
  if (typeof bruto !== 'string') {
    return null;
  }

  const resultado = validarLink(bruto);
  return resultado.ok ? resultado.link : null;
}

export function mensagemErroLink(motivo: MotivoLinkInvalido): string {
  switch (motivo) {
    case 'PROTOCOLO_NAO_PERMITIDO':
      return 'Use um link que comece com http:// ou https://.';
    case 'URL_INVALIDA':
      return 'Informe uma URL válida (ex.: https://exemplo.com).';
  }
}

export function rotuloCurtoDoLink(link: string): string {
  try {
    const url = new URL(link);
    const host = url.hostname.replace(/^www\./i, '');
    const caminho = url.pathname === '/' ? '' : url.pathname.replace(/\/+$/, '');
    return `${host}${caminho}`;
  } catch {
    return link;
  }
}

export function ehTipoImagemIconePermitido(
  tipoMime: string,
): tipoMime is TipoImagemIconePermitido {
  const normalizado = tipoMime.trim().toLowerCase();
  return (TIPOS_IMAGEM_ICONE_PERMITIDOS as readonly string[]).includes(
    normalizado,
  );
}

export function estimarBytesBase64(base64: string): number {
  if (base64.length === 0) {
    return 0;
  }
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

export function ehIconeDataUrlValido(bruto: unknown): bruto is string {
  if (
    typeof bruto !== 'string' ||
    bruto.length === 0 ||
    bruto.length > COMPRIMENTO_MAXIMO_DATA_URL_ICONE
  ) {
    return false;
  }

  const correspondencia = PADRAO_DATA_URL_ICONE.exec(bruto);
  if (!correspondencia) {
    return false;
  }

  const base64 = correspondencia[2];
  const bytes = estimarBytesBase64(base64);
  return bytes > 0 && bytes <= TAMANHO_MAXIMO_ICONE_BYTES;
}

export function ehValorIconeValido(bruto: unknown): bruto is string {
  return bruto === ICONE_NENHUM || ehIconeDataUrlValido(bruto);
}

export function sanitizarIconeDataUrl(bruto: unknown): string | null {
  return ehValorIconeValido(bruto) ? bruto : null;
}
