import {
  DIMENSAO_ICONE_PX,
  ehIconeDataUrlValido,
  ehTipoImagemIconePermitido,
} from '../dominio/links';

const TAMANHO_MAXIMO_ARQUIVO_ORIGINAL_BYTES = 10 * 1024 * 1024;
const DIMENSOES_TENTATIVA: readonly number[] = [DIMENSAO_ICONE_PX, 64];
const QUALIDADES_TENTATIVA: readonly number[] = [0.82, 0.7, 0.55, 0.4];
const FORMATOS_SAIDA: readonly ('image/webp' | 'image/jpeg')[] = [
  'image/webp',
  'image/jpeg',
];

export type ResultadoProcessamentoIcone =
  | { readonly ok: true; readonly dataUrl: string }
  | { readonly ok: false; readonly erro: string };

export interface ImagemCarregada {
  readonly largura: number;
  readonly altura: number;
  readonly desenharEm: (
    contexto: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    tamanhoOrigem: number,
    tamanhoDestino: number,
  ) => void;
  readonly liberar?: () => void;
}

export interface CanvasSaida {
  readonly contexto: CanvasRenderingContext2D;
  readonly toDataURL: (tipo: string, qualidade?: number) => string;
}

export interface DependenciasProcessamentoIcone {
  readonly carregarImagem: (arquivo: File) => Promise<ImagemCarregada>;
  readonly criarCanvas: (tamanho: number) => CanvasSaida | null;
}

function carregarImagemNoNavegador(arquivo: File): Promise<ImagemCarregada> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(arquivo);
    const imagem = new Image();

    imagem.onload = () => {
      const largura = imagem.naturalWidth || imagem.width;
      const altura = imagem.naturalHeight || imagem.height;
      if (largura <= 0 || altura <= 0) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('DIMENSOES_INVALIDAS'));
        return;
      }

      resolve({
        largura,
        altura,
        desenharEm: (contexto, sx, sy, tamanhoOrigem, tamanhoDestino) => {
          contexto.drawImage(
            imagem,
            sx,
            sy,
            tamanhoOrigem,
            tamanhoOrigem,
            0,
            0,
            tamanhoDestino,
            tamanhoDestino,
          );
        },
        liberar: () => URL.revokeObjectURL(objectUrl),
      });
    };

    imagem.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('ERRO_CARREGAR_IMAGEM'));
    };

    imagem.src = objectUrl;
  });
}

function criarCanvasNoNavegador(tamanho: number): CanvasSaida | null {
  const canvas = document.createElement('canvas');
  canvas.width = tamanho;
  canvas.height = tamanho;
  const contexto = canvas.getContext('2d');
  if (!contexto) {
    return null;
  }

  return {
    contexto,
    toDataURL: (tipo: string, qualidade?: number) =>
      canvas.toDataURL(tipo, qualidade),
  };
}

const DEPENDENCIAS_PADRAO: DependenciasProcessamentoIcone = {
  carregarImagem: carregarImagemNoNavegador,
  criarCanvas: criarCanvasNoNavegador,
};

export async function processarImagemIcone(
  arquivo: File,
  dependencias: DependenciasProcessamentoIcone = DEPENDENCIAS_PADRAO,
): Promise<ResultadoProcessamentoIcone> {
  const tipo = arquivo.type.trim().toLowerCase();
  const nome = arquivo.name.trim().toLowerCase();

  if (tipo.includes('svg') || nome.endsWith('.svg')) {
    return {
      ok: false,
      erro: 'Arquivos SVG não são aceitos. Escolha uma imagem PNG, JPEG ou WebP.',
    };
  }

  if (!ehTipoImagemIconePermitido(tipo)) {
    return {
      ok: false,
      erro: 'Formato inválido. Escolha uma imagem PNG, JPEG ou WebP.',
    };
  }

  if (arquivo.size <= 0) {
    return {
      ok: false,
      erro: 'O arquivo selecionado está vazio.',
    };
  }

  if (arquivo.size > TAMANHO_MAXIMO_ARQUIVO_ORIGINAL_BYTES) {
    return {
      ok: false,
      erro: 'A imagem excede o limite de 10 MB. Escolha um arquivo menor.',
    };
  }

  let imagem: ImagemCarregada;
  try {
    imagem = await dependencias.carregarImagem(arquivo);
  } catch {
    return {
      ok: false,
      erro: 'Não foi possível ler a imagem selecionada. Verifique o arquivo e tente novamente.',
    };
  }

  try {
    const ladoOrigem = Math.min(imagem.largura, imagem.altura);
    const sx = Math.floor((imagem.largura - ladoOrigem) / 2);
    const sy = Math.floor((imagem.altura - ladoOrigem) / 2);

    for (const dimensao of DIMENSOES_TENTATIVA) {
      const canvas = dependencias.criarCanvas(dimensao);
      if (!canvas) {
        return {
          ok: false,
          erro: 'Não foi possível preparar o ícone neste navegador.',
        };
      }

      imagem.desenharEm(canvas.contexto, sx, sy, ladoOrigem, dimensao);

      for (const formato of FORMATOS_SAIDA) {
        for (const qualidade of QUALIDADES_TENTATIVA) {
          let dataUrl: string;
          try {
            dataUrl = canvas.toDataURL(formato, qualidade);
          } catch {
            continue;
          }

          if (ehIconeDataUrlValido(dataUrl)) {
            return { ok: true, dataUrl };
          }
        }
      }
    }

    return {
      ok: false,
      erro: 'Não foi possível comprimir a imagem dentro do limite de espaço. Tente outra imagem.',
    };
  } catch {
    return {
      ok: false,
      erro: 'Não foi possível processar a imagem selecionada. Tente novamente.',
    };
  } finally {
    imagem.liberar?.();
  }
}
