import { useRef, useState, type ChangeEvent } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { AvatarObjetivo, type VarianteAvatarPadrao } from './AvatarObjetivo';
import {
  processarImagemIcone,
  type ResultadoProcessamentoIcone,
} from './imagemIcone';

interface SeletorIconeObjetivoProps {
  readonly idInput: string;
  readonly rotulo?: string;
  readonly iconeDataUrl: string | null;
  readonly ehMeta?: boolean;
  readonly variantePadrao?: VarianteAvatarPadrao;
  readonly aoAlterar: (iconeDataUrl: string | null) => void;
  readonly processarArquivo?: (
    arquivo: File,
  ) => Promise<ResultadoProcessamentoIcone>;
}

export function SeletorIconeObjetivo({
  idInput,
  rotulo = 'Ícone do objetivo (opcional)',
  iconeDataUrl,
  ehMeta = false,
  variantePadrao,
  aoAlterar,
  processarArquivo = processarImagemIcone,
}: SeletorIconeObjetivoProps) {
  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const refInput = useRef<HTMLInputElement>(null);

  async function aoSelecionarArquivo(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0];
    if (!arquivo) {
      return;
    }

    setProcessando(true);
    setErro(null);

    try {
      const resultado = await processarArquivo(arquivo);
      if (resultado.ok) {
        aoAlterar(resultado.dataUrl);
      } else {
        setErro(resultado.erro);
      }
    } catch {
      setErro('Não foi possível processar a imagem selecionada.');
    } finally {
      setProcessando(false);
      if (refInput.current) {
        refInput.current.value = '';
      }
    }
  }

  function aoRemover() {
    setErro(null);
    aoAlterar(null);
    if (refInput.current) {
      refInput.current.value = '';
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-text">{rotulo}</span>

      <div className="flex flex-wrap items-center gap-3 rounded-row border-[length:var(--hairline)] border-border bg-canvas p-3">
        <AvatarObjetivo
          iconeDataUrl={iconeDataUrl}
          ehMeta={ehMeta}
          variantePadrao={variantePadrao}
          tamanho="md"
        />

        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <label
            htmlFor={idInput}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3.5 text-xs font-medium text-text transition-colors hover:bg-fill-subtle has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus"
          >
            <input
              ref={refInput}
              id={idInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              aria-label={rotulo}
              disabled={processando}
              onChange={(evento) => {
                void aoSelecionarArquivo(evento);
              }}
              className="sr-only"
            />
            <ImagePlus size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>
              {processando
                ? 'Processando...'
                : iconeDataUrl
                  ? 'Trocar imagem'
                  : 'Escolher imagem'}
            </span>
          </label>

          {iconeDataUrl && (
            <button
              type="button"
              onClick={aoRemover}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3.5 text-xs font-medium text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
            >
              <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
              Remover imagem
            </button>
          )}
        </div>
      </div>

      <p className="text-xs text-text-2">
        PNG, JPEG ou WebP. Redimensionada automaticamente para 96×96 e salva
        localmente.
      </p>

      {erro && (
        <p
          role="alert"
          className="rounded-row border border-late-border bg-late-bg px-3.5 py-2.5 text-xs font-medium text-late-text"
        >
          {erro}
        </p>
      )}
    </div>
  );
}
