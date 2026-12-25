import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import {
  Check,
  ChevronDown,
  CircleOff,
  Pencil,
  Plus,
  Tag as IconeTag,
  Trash2,
  X,
} from 'lucide-react';
import {
  CORES_CATEGORIA,
  ROTULOS_COR_CATEGORIA,
  rotuloCorCategoria,
} from '../dominio/cores';
import {
  chaveComparacaoTag,
  encontrarTagPorNome,
  ordenarTagsParaExibicao,
  sugerirProximaCorTag,
  TAMANHO_MAXIMO_NOME_TAG,
  validarNomeTag,
} from '../dominio/tags';
import type { CorCategoria, Tag } from '../dominio/tipos';
import type {
  ResultadoAtualizarTag,
  ResultadoCriarTag,
} from '../estado/contexto';
import { useInterceptarEscapePainel } from './contextoPainelLateral';
import {
  ESTILOS_COR_CATEGORIA,
  obterEstiloCorCategoria,
} from './estiloCorCategoria';
import { PilhaTag } from './PilhaTag';

interface SeletorTagsProps {
  readonly idCampo: string;
  readonly legenda?: string;
  readonly descricao?: string;
  readonly catalogoTags: readonly Tag[];
  readonly tagIdsSelecionadas: readonly string[];
  readonly tagsHerdadas?: readonly Tag[];
  readonly aoAlterarTagIds: (tagIds: readonly string[]) => void;
  readonly aoCriarTag: (
    nome: string,
    cor: CorCategoria | null,
  ) => ResultadoCriarTag;
  readonly aoAtualizarTag?: (
    tagId: string,
    nome: string,
    cor: CorCategoria | null,
  ) => ResultadoAtualizarTag;
  readonly aoExcluirTag?: (tagId: string) => void;
}

function mensagemErroTag(
  motivo: 'VAZIO' | 'MUITO_LONGO' | 'DUPLICADA' | 'NAO_ENCONTRADA',
): string {
  switch (motivo) {
    case 'VAZIO':
      return 'Informe um nome para a tag.';
    case 'MUITO_LONGO':
      return `Use no máximo ${TAMANHO_MAXIMO_NOME_TAG} caracteres para o nome da tag.`;
    case 'DUPLICADA':
      return 'Já existe outra tag com este nome.';
    case 'NAO_ENCONTRADA':
      return 'Tag não encontrada.';
  }
}

export function SeletorTags({
  idCampo,
  legenda = 'Tags',
  descricao,
  catalogoTags,
  tagIdsSelecionadas,
  tagsHerdadas = [],
  aoAlterarTagIds,
  aoCriarTag,
  aoAtualizarTag,
  aoExcluirTag,
}: SeletorTagsProps) {
  const [textoBusca, setTextoBusca] = useState('');
  const [corNovaTag, setCorNovaTag] = useState<CorCategoria | null>(() =>
    sugerirProximaCorTag(catalogoTags),
  );
  const [erro, setErro] = useState<string | null>(null);
  const [gerenciadorAberto, setGerenciadorAberto] = useState(false);
  const [tagEditandoId, setTagEditandoId] = useState<string | null>(null);
  const [nomeEdicao, setNomeEdicao] = useState('');
  const [corEdicao, setCorEdicao] = useState<CorCategoria | null>(null);
  const [erroEdicao, setErroEdicao] = useState<string | null>(null);
  const [confirmandoExclusaoId, setConfirmandoExclusaoId] = useState<
    string | null
  >(null);

  const tagsOrdenadas = useMemo(
    () => ordenarTagsParaExibicao(catalogoTags),
    [catalogoTags],
  );
  const tagsPorId = useMemo(
    () => new Map(catalogoTags.map((tag) => [tag.id, tag])),
    [catalogoTags],
  );
  const podeGerenciarCatalogo =
    catalogoTags.length > 0 &&
    (aoAtualizarTag !== undefined || aoExcluirTag !== undefined);
  const editandoTagAtiva =
    gerenciadorAberto &&
    podeGerenciarCatalogo &&
    tagEditandoId !== null &&
    tagsPorId.has(tagEditandoId);
  const confirmandoExclusaoAtiva =
    gerenciadorAberto &&
    podeGerenciarCatalogo &&
    confirmandoExclusaoId !== null &&
    tagsPorId.has(confirmandoExclusaoId);

  const refInputEdicao = useRef<HTMLInputElement>(null);
  const refBotaoCancelarExclusao = useRef<HTMLButtonElement>(null);
  const refsBotoesEditar = useRef<Map<string, HTMLButtonElement>>(new Map());
  const refsBotoesExcluir = useRef<Map<string, HTMLButtonElement>>(new Map());
  const refFocoRetorno = useRef<{
    readonly tipo: 'editar' | 'excluir';
    readonly tagId: string;
  } | null>(null);

  useEffect(() => {
    if (editandoTagAtiva) {
      refInputEdicao.current?.focus();
    }
  }, [editandoTagAtiva, tagEditandoId]);

  useEffect(() => {
    if (confirmandoExclusaoAtiva) {
      refBotaoCancelarExclusao.current?.focus();
    }
  }, [confirmandoExclusaoAtiva, confirmandoExclusaoId]);

  useEffect(() => {
    if (editandoTagAtiva || confirmandoExclusaoAtiva) {
      return;
    }
    const retorno = refFocoRetorno.current;
    if (!retorno) {
      return;
    }
    refFocoRetorno.current = null;
    const mapa =
      retorno.tipo === 'editar' ? refsBotoesEditar.current : refsBotoesExcluir.current;
    mapa.get(retorno.tagId)?.focus();
  }, [editandoTagAtiva, confirmandoExclusaoAtiva]);

  function cancelarEdicaoTag() {
    if (tagEditandoId !== null) {
      refFocoRetorno.current = { tipo: 'editar', tagId: tagEditandoId };
    }
    setTagEditandoId(null);
    setErroEdicao(null);
  }

  function cancelarExclusaoTag() {
    if (confirmandoExclusaoId !== null) {
      refFocoRetorno.current = { tipo: 'excluir', tagId: confirmandoExclusaoId };
    }
    setConfirmandoExclusaoId(null);
  }

  useInterceptarEscapePainel(
    editandoTagAtiva || confirmandoExclusaoAtiva
      ? () => {
          if (editandoTagAtiva) {
            cancelarEdicaoTag();
            return true;
          }
          if (confirmandoExclusaoAtiva) {
            cancelarExclusaoTag();
            return true;
          }
          return false;
        }
      : null,
  );

  const selecionadasSet = useMemo(
    () => new Set(tagIdsSelecionadas),
    [tagIdsSelecionadas],
  );

  const tagsAplicadas = useMemo(
    () =>
      tagIdsSelecionadas
        .map((id) => tagsPorId.get(id))
        .filter((tag): tag is Tag => tag !== undefined),
    [tagIdsSelecionadas, tagsPorId],
  );

  const tagsHerdadasVisiveis = useMemo(
    () => tagsHerdadas.filter((tag) => !selecionadasSet.has(tag.id)),
    [tagsHerdadas, selecionadasSet],
  );

  const chaveBusca = chaveComparacaoTag(textoBusca);
  const tagExata = useMemo(
    () => encontrarTagPorNome(catalogoTags, textoBusca),
    [catalogoTags, textoBusca],
  );

  const sugestoesDisponiveis = useMemo(() => {
    const naoSelecionadas = tagsOrdenadas.filter(
      (tag) => !selecionadasSet.has(tag.id),
    );
    if (chaveBusca.length === 0) {
      return naoSelecionadas;
    }
    return naoSelecionadas.filter((tag) =>
      chaveComparacaoTag(tag.nome).includes(chaveBusca),
    );
  }, [tagsOrdenadas, selecionadasSet, chaveBusca]);

  const mostrandoCriacao = textoBusca.trim().length > 0 && tagExata === undefined;

  function aplicarTagId(tagId: string) {
    if (selecionadasSet.has(tagId)) {
      return;
    }
    aoAlterarTagIds([...tagIdsSelecionadas, tagId]);
  }

  function removerTagId(tagId: string) {
    aoAlterarTagIds(tagIdsSelecionadas.filter((id) => id !== tagId));
  }

  function aoAdicionarOuCriar() {
    setErro(null);
    const validacao = validarNomeTag(textoBusca);
    if (!validacao.ok) {
      setErro(mensagemErroTag(validacao.motivo));
      return;
    }

    if (tagExata) {
      aplicarTagId(tagExata.id);
      setTextoBusca('');
      return;
    }

    const resultado = aoCriarTag(validacao.nome, corNovaTag);
    if (!resultado.ok) {
      setErro(mensagemErroTag(resultado.motivo));
      return;
    }

    aplicarTagId(resultado.tag.id);
    setTextoBusca('');
    setCorNovaTag(sugerirProximaCorTag([...catalogoTags, resultado.tag]));
  }

  function aoTeclarNoInput(evento: KeyboardEvent<HTMLInputElement>) {
    if (evento.key === 'Enter') {
      evento.preventDefault();
      aoAdicionarOuCriar();
    }
  }

  function iniciarEdicao(tag: Tag) {
    setTagEditandoId(tag.id);
    setNomeEdicao(tag.nome);
    setCorEdicao(tag.cor);
    setErroEdicao(null);
    setConfirmandoExclusaoId(null);
  }

  function salvarEdicaoTag() {
    if (!aoAtualizarTag || !tagEditandoId) {
      return;
    }

    const resultado = aoAtualizarTag(tagEditandoId, nomeEdicao, corEdicao);
    if (!resultado.ok) {
      setErroEdicao(mensagemErroTag(resultado.motivo));
      return;
    }

    refFocoRetorno.current = { tipo: 'editar', tagId: tagEditandoId };
    setTagEditandoId(null);
    setErroEdicao(null);
  }

  function confirmarExclusaoTag(tagId: string) {
    if (!aoExcluirTag) {
      return;
    }
    aoExcluirTag(tagId);
    if (selecionadasSet.has(tagId)) {
      aoAlterarTagIds(tagIdsSelecionadas.filter((id) => id !== tagId));
    }
    setConfirmandoExclusaoId(null);
    if (tagEditandoId === tagId) {
      setTagEditandoId(null);
    }
  }

  function renderizarSeletorCorCompacto(
    valorAtual: CorCategoria | null,
    aoSelecionar: (cor: CorCategoria | null) => void,
    prefixoAria: string,
  ) {
    return (
      <div
        role="group"
        aria-label={prefixoAria}
        className="flex flex-wrap items-center gap-1.5"
      >
        <button
          type="button"
          aria-label={`${prefixoAria}: Neutro`}
          aria-pressed={valorAtual === null}
          onClick={() => aoSelecionar(null)}
          className={`inline-flex h-11 min-w-[44px] cursor-pointer items-center justify-center gap-1 rounded-pill border px-2.5 text-xs font-medium transition-colors ${
            valorAtual === null
              ? 'border-btn-primary-bg bg-btn-primary-bg text-btn-primary-text'
              : 'border-border bg-canvas text-text-2 hover:bg-fill-subtle hover:text-text'
          }`}
        >
          <CircleOff size={13} strokeWidth={1.5} aria-hidden="true" />
          <span>Neutro</span>
        </button>

        {CORES_CATEGORIA.map((cor) => {
          const selecionada = valorAtual === cor;
          const estilo = ESTILOS_COR_CATEGORIA[cor];
          const rotulo = ROTULOS_COR_CATEGORIA[cor];
          return (
            <button
              key={cor}
              type="button"
              data-cor-categoria={cor}
              aria-label={`${prefixoAria}: ${rotulo}`}
              aria-pressed={selecionada}
              title={rotulo}
              onClick={() => aoSelecionar(cor)}
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill border px-2.5 text-xs font-medium transition-colors ${
                selecionada
                  ? `${estilo.classeBorder} ${estilo.classeBg} ${estilo.classeText}`
                  : 'border-border bg-canvas text-text hover:bg-fill-subtle'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 shrink-0 rounded-pill ${estilo.classeFaixa}`}
              />
              <span>{rotulo}</span>
              {selecionada && (
                <Check
                  size={13}
                  strokeWidth={1.5}
                  className={`shrink-0 ${estilo.classeIcon}`}
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <fieldset className="flex flex-col gap-2.5 border-0 p-0">
      <legend className="mb-1 text-sm font-medium text-text">{legenda}</legend>

      {tagsAplicadas.length > 0 && (
        <div
          aria-label="Tags aplicadas"
          className="flex flex-wrap items-center gap-1.5"
        >
          {tagsAplicadas.map((tag) => {
            const estilo = obterEstiloCorCategoria(tag.cor);
            return (
              <button
                key={tag.id}
                type="button"
                data-tag-id={tag.id}
                aria-label={`Remover tag ${tag.nome}`}
                onClick={() => removerTagId(tag.id)}
                className={`inline-flex min-h-[44px] max-w-full cursor-pointer items-center gap-1.5 rounded-pill border px-3 text-xs font-medium transition-opacity hover:opacity-85 ${
                  estilo
                    ? `${estilo.classeBorder} ${estilo.classeBg} ${estilo.classeText}`
                    : 'border-border bg-fill-subtle text-text'
                }`}
              >
                <IconeTag
                  size={13}
                  strokeWidth={1.5}
                  className={`shrink-0 ${estilo ? estilo.classeIcon : 'text-text-2'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{tag.nome}</span>
                <X size={13} strokeWidth={1.5} className="shrink-0" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      )}

      {tagsHerdadasVisiveis.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3 py-2">
          <span className="text-xs text-text-2">Herdadas do objetivo:</span>
          {tagsHerdadasVisiveis.map((tag) => (
            <PilhaTag key={tag.id} tag={tag} compacto />
          ))}
        </div>
      )}

      <div className="flex items-center gap-2">
        <label htmlFor={idCampo} className="sr-only">
          Adicionar ou buscar tag
        </label>
        <input
          id={idCampo}
          type="text"
          value={textoBusca}
          maxLength={TAMANHO_MAXIMO_NOME_TAG + 4}
          onChange={(evento) => {
            setTextoBusca(evento.target.value);
            setErro(null);
          }}
          onKeyDown={aoTeclarNoInput}
          placeholder="Buscar ou criar tag..."
          className="min-h-[44px] min-w-0 flex-1 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text placeholder:text-text-3 transition-shadow focus:border-focus focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none"
        />
        <button
          type="button"
          onClick={aoAdicionarOuCriar}
          disabled={textoBusca.trim().length === 0}
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3.5 text-xs font-medium text-text transition-colors hover:bg-fill-subtle disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
          <span>{mostrandoCriacao ? 'Criar tag' : 'Aplicar'}</span>
        </button>
      </div>

      {mostrandoCriacao && (
        <div className="flex flex-col gap-2 rounded-row border-[length:var(--hairline)] border-border bg-canvas p-3">
          <p className="text-xs font-medium text-text">
            Cor da nova tag &ldquo;{textoBusca.trim()}&rdquo; —{' '}
            <span className="text-text-2">{rotuloCorCategoria(corNovaTag)}</span>
          </p>
          {renderizarSeletorCorCompacto(
            corNovaTag,
            setCorNovaTag,
            'Cor da nova tag',
          )}
        </div>
      )}

      {erro && (
        <p
          role="alert"
          className="rounded-row border border-late-border bg-late-bg px-3 py-2 text-xs font-medium text-late-text"
        >
          {erro}
        </p>
      )}

      {sugestoesDisponiveis.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-text-2">Tags disponíveis</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {sugestoesDisponiveis.map((tag) => {
              const estilo = obterEstiloCorCategoria(tag.cor);
              return (
                <button
                  key={tag.id}
                  type="button"
                  aria-label={`Adicionar tag ${tag.nome}`}
                  onClick={() => {
                    aplicarTagId(tag.id);
                    setTextoBusca('');
                    setErro(null);
                  }}
                  className={`inline-flex min-h-[44px] max-w-full cursor-pointer items-center gap-1.5 rounded-pill border px-3 text-xs font-medium transition-colors hover:opacity-85 ${
                    estilo
                      ? `${estilo.classeBorder} ${estilo.classeBg} ${estilo.classeText}`
                      : 'border-border bg-canvas text-text hover:bg-fill-subtle'
                  }`}
                >
                  <Plus
                    size={13}
                    strokeWidth={1.5}
                    className={`shrink-0 ${estilo ? estilo.classeIcon : 'text-text-2'}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{tag.nome}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {descricao && <p className="text-xs text-text-2">{descricao}</p>}

      {podeGerenciarCatalogo && (
        <div className="pt-0.5">
          <button
            type="button"
            aria-expanded={gerenciadorAberto}
            onClick={() => {
              setGerenciadorAberto((atual) => !atual);
              setTagEditandoId(null);
              setConfirmandoExclusaoId(null);
              setErroEdicao(null);
            }}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-row px-1 text-xs font-medium text-text-2 transition-colors hover:text-text"
          >
            <ChevronDown
              size={14}
              strokeWidth={1.5}
              aria-hidden="true"
              className={`transition-transform ${gerenciadorAberto ? 'rotate-180' : ''}`}
            />
            <span>Gerenciar catálogo de tags ({catalogoTags.length})</span>
          </button>

          {gerenciadorAberto && (
            <ul
              aria-label="Catálogo de tags"
              className="mt-2 flex flex-col gap-2 rounded-row border-[length:var(--hairline)] border-border bg-canvas p-2.5"
            >
              {tagsOrdenadas.map((tag) => {
                const editando = tagEditandoId === tag.id;
                const confirmandoExclusao = confirmandoExclusaoId === tag.id;

                if (editando) {
                  return (
                    <li
                      key={tag.id}
                      className="flex flex-col gap-2 rounded-row border border-border bg-surface p-2.5"
                    >
                      <label htmlFor={`editar-tag-${tag.id}`} className="sr-only">
                        Renomear tag {tag.nome}
                      </label>
                      <input
                        ref={refInputEdicao}
                        id={`editar-tag-${tag.id}`}
                        type="text"
                        value={nomeEdicao}
                        maxLength={TAMANHO_MAXIMO_NOME_TAG + 4}
                        onChange={(evento) => {
                          setNomeEdicao(evento.target.value);
                          setErroEdicao(null);
                        }}
                        onKeyDown={(evento) => {
                          if (evento.key === 'Enter') {
                            evento.preventDefault();
                            salvarEdicaoTag();
                          } else if (evento.key === 'Escape') {
                            evento.preventDefault();
                            evento.stopPropagation();
                            cancelarEdicaoTag();
                          }
                        }}
                        className="min-h-[44px] w-full rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3 text-sm text-text"
                      />
                      {renderizarSeletorCorCompacto(
                        corEdicao,
                        setCorEdicao,
                        `Cor da tag ${tag.nome}`,
                      )}
                      {erroEdicao && (
                        <p
                          role="alert"
                          className="text-xs font-medium text-late-text"
                        >
                          {erroEdicao}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={cancelarEdicaoTag}
                          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3 text-xs font-medium text-text hover:bg-fill-subtle"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={salvarEdicaoTag}
                          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill bg-btn-primary-bg px-3.5 text-xs font-medium text-btn-primary-text hover:opacity-90"
                        >
                          Salvar tag
                        </button>
                      </div>
                    </li>
                  );
                }

                return (
                  <li
                    key={tag.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-row border-[length:var(--hairline)] border-border bg-surface px-2.5 py-1.5"
                  >
                    <div className="min-w-0 flex-1">
                      <PilhaTag tag={tag} />
                    </div>

                    {confirmandoExclusao ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          ref={refBotaoCancelarExclusao}
                          type="button"
                          onClick={cancelarExclusaoTag}
                          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-3 text-xs font-medium text-text hover:bg-fill-subtle"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => confirmarExclusaoTag(tag.id)}
                          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill border border-late-border bg-late-bg px-3 text-xs font-medium text-late-text hover:opacity-90"
                        >
                          Excluir
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        {aoAtualizarTag && (
                          <button
                            ref={(el) => {
                              if (el) {
                                refsBotoesEditar.current.set(tag.id, el);
                              } else {
                                refsBotoesEditar.current.delete(tag.id);
                              }
                            }}
                            type="button"
                            aria-label={`Editar tag ${tag.nome}`}
                            onClick={() => iniciarEdicao(tag)}
                            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
                          >
                            <Pencil size={15} strokeWidth={1.5} aria-hidden="true" />
                          </button>
                        )}
                        {aoExcluirTag && (
                          <button
                            ref={(el) => {
                              if (el) {
                                refsBotoesExcluir.current.set(tag.id, el);
                              } else {
                                refsBotoesExcluir.current.delete(tag.id);
                              }
                            }}
                            type="button"
                            aria-label={`Excluir tag ${tag.nome}`}
                            onClick={() => {
                              setConfirmandoExclusaoId(tag.id);
                              setTagEditandoId(null);
                            }}
                            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-2 transition-colors hover:bg-late-bg hover:text-late-text"
                          >
                            <Trash2 size={15} strokeWidth={1.5} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </fieldset>
  );
}
