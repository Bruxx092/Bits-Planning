import { useMemo, useRef, useState, type FormEvent } from 'react';
import { FolderSymlink, Plus } from 'lucide-react';
import {
  classificarCandidatosLinkMapa,
  TAMANHO_MAXIMO_ROTULO_LINK_MAPA,
  validarRotuloLinkMapa,
} from '../dominio/linksMapas';
import {
  sugerirProximaCorMapa,
  TAMANHO_MAXIMO_DESCRICAO_MAPA,
  TAMANHO_MAXIMO_TITULO_MAPA,
  validarDescricaoMapa,
  validarTituloMapa,
} from '../dominio/mapas';
import type {
  CorCategoria,
  IconeMapa,
  MapaPlanejamento,
  Objetivo,
} from '../dominio/tipos';
import type {
  EntradaAdicionarLinkMapa,
  EntradaCriarELinkarMapa,
  ResultadoAdicionarLinkMapa,
  ResultadoCriarELinkarMapa,
} from '../estado/contexto';
import { obterEstiloCorCategoria } from './estiloCorCategoria';
import { IconeMapaVisual } from './IconeMapaVisual';
import { mensagemFalhaLinkMapa } from './mensagensConexao';
import { PainelLateral } from './PainelLateral';
import { SeletorCorCategoria } from './SeletorCorCategoria';
import { SeletorIconeMapa } from './SeletorIconeMapa';

export interface FormularioLinkMapaProps {
  readonly mapas: readonly MapaPlanejamento[];
  readonly mapaOrigemId: string;
  readonly objetivos: readonly Objetivo[];
  readonly aoAdicionarLink: (
    entrada: EntradaAdicionarLinkMapa,
  ) => ResultadoAdicionarLinkMapa;
  readonly aoCriarELinkar: (
    entrada: EntradaCriarELinkarMapa,
  ) => ResultadoCriarELinkarMapa;
  readonly aoFechar: () => void;
}

export function FormularioLinkMapa({
  mapas,
  mapaOrigemId,
  objetivos,
  aoAdicionarLink,
  aoCriarELinkar,
  aoFechar,
}: FormularioLinkMapaProps) {
  const candidatos = useMemo(
    () => classificarCandidatosLinkMapa(mapas, mapaOrigemId),
    [mapas, mapaOrigemId],
  );
  const primeiroDisponivel = useMemo(
    () => candidatos.find((item) => item.status === 'disponivel')?.mapa.id ?? '',
    [candidatos],
  );
  const temDisponivel = primeiroDisponivel.length > 0;

  const [modo, setModo] = useState<'existente' | 'novo'>(() =>
    candidatos.length > 0 ? 'existente' : 'novo',
  );
  const [mapaDestinoId, setMapaDestinoId] = useState(primeiroDisponivel);
  const [objetivoId, setObjetivoId] = useState('');
  const [rotulo, setRotulo] = useState('');

  const [tituloNovo, setTituloNovo] = useState('');
  const [descricaoNova, setDescricaoNova] = useState('');
  const [corNova, setCorNova] = useState<CorCategoria | null>(() =>
    sugerirProximaCorMapa(mapas),
  );
  const [iconeNovo, setIconeNovo] = useState<IconeMapa | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const refTituloNovo = useRef<HTMLInputElement>(null);

  const destinoSelecionadoValido = candidatos.some(
    (item) =>
      item.mapa.id === mapaDestinoId && item.status === 'disponivel',
  )
    ? mapaDestinoId
    : primeiroDisponivel;
  const objetivoSelecionadoValido = objetivos.some(
    (item) => item.id === objetivoId,
  )
    ? objetivoId
    : '';

  function aoSubmeter(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    const validacaoRotulo = validarRotuloLinkMapa(rotulo);
    if (!validacaoRotulo.ok) {
      setErro(mensagemFalhaLinkMapa(validacaoRotulo.motivo));
      return;
    }

    const objetivoFinal =
      objetivoSelecionadoValido.length > 0 ? objetivoSelecionadoValido : null;

    if (modo === 'existente') {
      if (destinoSelecionadoValido.length === 0) {
        setErro('Escolha um mapa disponível ou crie um novo mapa para linkar.');
        return;
      }

      const resultado = aoAdicionarLink({
        mapaDestinoId: destinoSelecionadoValido,
        objetivoId: objetivoFinal,
        rotulo: validacaoRotulo.rotulo,
      });
      if (!resultado.ok) {
        setErro(mensagemFalhaLinkMapa(resultado.motivo));
        return;
      }
      setErro(null);
      return;
    }

    const validacaoTitulo = validarTituloMapa(tituloNovo);
    if (!validacaoTitulo.ok) {
      setErro(mensagemFalhaLinkMapa(validacaoTitulo.motivo));
      refTituloNovo.current?.focus();
      return;
    }

    const validacaoDescricao = validarDescricaoMapa(descricaoNova);
    if (!validacaoDescricao.ok) {
      setErro(mensagemFalhaLinkMapa(validacaoDescricao.motivo));
      return;
    }

    const resultado = aoCriarELinkar({
      titulo: validacaoTitulo.titulo,
      descricao: validacaoDescricao.descricao,
      cor: corNova,
      icone: iconeNovo,
      objetivoId: objetivoFinal,
      rotulo: validacaoRotulo.rotulo,
    });
    if (!resultado.ok) {
      setErro(mensagemFalhaLinkMapa(resultado.motivo));
      return;
    }
    setErro(null);
  }

  return (
    <PainelLateral
      ariaLabel="Linkar mapa no canvas"
      titulo="Linkar mapa"
      rotuloFechar="Fechar formulário de link de mapa"
      aoFechar={aoFechar}
    >
      <form
        onSubmit={aoSubmeter}
        noValidate
        className="flex min-h-full flex-col gap-5 p-4 sm:p-5"
      >
        <p className="text-xs leading-relaxed text-text-2">
          Adicione um card portal neste canvas para abrir outro mapa diretamente
          e voltar pela trilha de navegação.
        </p>

        <div
          role="group"
          aria-label="Origem do mapa vinculado"
          className="grid grid-cols-2 gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-canvas p-1"
        >
          <button
            type="button"
            aria-pressed={modo === 'existente'}
            onClick={() => {
              setModo('existente');
              setErro(null);
            }}
            className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill px-3 text-xs font-medium transition-colors ${
              modo === 'existente'
                ? 'bg-btn-primary-bg text-btn-primary-text'
                : 'text-text-2 hover:bg-fill-subtle hover:text-text'
            }`}
          >
            Mapa existente
          </button>
          <button
            type="button"
            aria-pressed={modo === 'novo'}
            onClick={() => {
              setModo('novo');
              setErro(null);
            }}
            className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill px-3 text-xs font-medium transition-colors ${
              modo === 'novo'
                ? 'bg-btn-primary-bg text-btn-primary-text'
                : 'text-text-2 hover:bg-fill-subtle hover:text-text'
            }`}
          >
            Novo mapa
          </button>
        </div>

        {erro && (
          <p
            role="alert"
            className="rounded-row border border-late-border bg-late-bg px-3.5 py-2.5 text-sm font-medium text-late-text"
          >
            {erro}
          </p>
        )}

        {modo === 'existente' ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-xs font-medium text-text-2">
              Escolha o mapa de destino
            </legend>

            {candidatos.length === 0 ? (
              <div className="rounded-card border-[length:var(--hairline)] border-border bg-canvas p-4 text-center">
                <p className="text-sm text-text-2">
                  Você ainda não tem outros mapas para linkar.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setModo('novo');
                    setErro(null);
                  }}
                  className="mt-3 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-xs font-medium text-text transition-colors hover:bg-fill-subtle"
                >
                  <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
                  Criar novo mapa já linkado
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {candidatos.map(({ mapa, status, resumo }) => {
                  const disponivel = status === 'disponivel';
                  const selecionado =
                    disponivel && destinoSelecionadoValido === mapa.id;
                  const estiloCor = obterEstiloCorCategoria(mapa.cor);
                  const seloIndisponivel =
                    status === 'ja-vinculado'
                      ? 'Já linkado'
                      : status === 'criaria-ciclo'
                        ? 'Criaria ciclo'
                        : null;

                  return (
                    <button
                      key={mapa.id}
                      type="button"
                      disabled={!disponivel}
                      aria-pressed={selecionado}
                      onClick={() => {
                        setMapaDestinoId(mapa.id);
                        setErro(null);
                      }}
                      className={`flex min-h-[52px] w-full items-center gap-3 rounded-row border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${
                        selecionado
                          ? 'border-focus bg-surface shadow-[0_0_0_3px_var(--focus-halo)]'
                          : 'border-border bg-canvas hover:bg-fill-subtle'
                      }`}
                    >
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-row border ${
                          estiloCor
                            ? `${estiloCor.classeBorder} ${estiloCor.classeBg} ${estiloCor.classeIcon}`
                            : 'border-border bg-surface text-text-2'
                        }`}
                        aria-hidden="true"
                      >
                        <IconeMapaVisual icone={mapa.icone} size={15} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-text">
                          {mapa.titulo}
                        </span>
                        <span className="block truncate text-xs text-text-2 tabular-nums">
                          {resumo.totalObjetivos}{' '}
                          {resumo.totalObjetivos === 1
                            ? 'objetivo'
                            : 'objetivos'}{' '}
                          · {resumo.percentual}%
                        </span>
                      </span>
                      {seloIndisponivel && (
                        <span className="shrink-0 rounded-pill border border-border bg-fill-subtle px-2.5 py-0.5 text-[11px] font-medium text-text-2">
                          {seloIndisponivel}
                        </span>
                      )}
                    </button>
                  );
                })}

                {!temDisponivel && (
                  <p className="text-xs text-text-2">
                    Todos os outros mapas já estão linkados ou fechariam um
                    ciclo. Você pode criar um novo mapa na aba ao lado.
                  </p>
                )}
              </div>
            )}
          </fieldset>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="novo-mapa-link-titulo"
                className="text-xs font-medium text-text-2"
              >
                Nome do novo mapa
              </label>
              <input
                ref={refTituloNovo}
                id="novo-mapa-link-titulo"
                type="text"
                value={tituloNovo}
                maxLength={TAMANHO_MAXIMO_TITULO_MAPA}
                onChange={(evento) => {
                  setTituloNovo(evento.target.value);
                  setErro(null);
                }}
                placeholder="Ex.: Backend, Estudos de React, Lançamento"
                className="min-h-[44px] w-full rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text placeholder:text-text-2 focus:border-focus focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="novo-mapa-link-descricao"
                className="text-xs font-medium text-text-2"
              >
                Descrição (opcional)
              </label>
              <textarea
                id="novo-mapa-link-descricao"
                rows={2}
                value={descricaoNova}
                maxLength={TAMANHO_MAXIMO_DESCRICAO_MAPA}
                onChange={(evento) => {
                  setDescricaoNova(evento.target.value);
                  setErro(null);
                }}
                placeholder="Resumo curto do foco deste submapa"
                className="w-full rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 py-2.5 text-sm text-text placeholder:text-text-2 focus:border-focus focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none"
              />
            </div>

            <SeletorCorCategoria
              legenda="Cor do mapa"
              nomeGrupo="novo-mapa-link-cor"
              valor={corNova}
              aoAlterar={setCorNova}
            />

            <SeletorIconeMapa
              legenda="Ícone do mapa"
              nomeGrupo="novo-mapa-link-icone"
              valor={iconeNovo}
              cor={corNova}
              aoAlterar={setIconeNovo}
            />
          </div>
        )}

        <div className="flex flex-col gap-4 border-t-[length:var(--hairline)] border-border pt-4">
          {objetivos.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="link-mapa-objetivo-pai"
                className="text-xs font-medium text-text-2"
              >
                Conectar a um objetivo (opcional)
              </label>
              <select
                id="link-mapa-objetivo-pai"
                value={objetivoSelecionadoValido}
                onChange={(evento) => setObjetivoId(evento.target.value)}
                className="min-h-[44px] w-full rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text focus:border-focus focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none"
              >
                <option value="">Solto no Mapa (nenhum)</option>
                {objetivos.map((objetivo) => (
                  <option key={objetivo.id} value={objetivo.id}>
                    {objetivo.titulo}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="link-mapa-rotulo"
              className="text-xs font-medium text-text-2"
            >
              Rótulo no card (opcional)
            </label>
            <input
              id="link-mapa-rotulo"
              type="text"
              value={rotulo}
              maxLength={TAMANHO_MAXIMO_ROTULO_LINK_MAPA}
              onChange={(evento) => {
                setRotulo(evento.target.value);
                setErro(null);
              }}
              placeholder="Usar o nome do mapa"
              className="min-h-[44px] w-full rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text placeholder:text-text-2 focus:border-focus focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-end gap-2 border-t-[length:var(--hairline)] border-border pt-4">
          <button
            type="button"
            onClick={aoFechar}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={modo === 'existente' && !temDisponivel}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill bg-btn-primary-bg px-5 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FolderSymlink size={15} strokeWidth={1.5} aria-hidden="true" />
            {modo === 'existente' ? 'Adicionar link' : 'Criar e linkar mapa'}
          </button>
        </div>
      </form>
    </PainelLateral>
  );
}
