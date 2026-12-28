import { useMemo, useState, type FormEvent } from 'react';
import { ArrowUpRight, Check, Trash2 } from 'lucide-react';
import {
  classificarCandidatosLinkMapa,
  TAMANHO_MAXIMO_ROTULO_LINK_MAPA,
  validarRotuloLinkMapa,
  type ResumoSeguroMapa,
} from '../dominio/linksMapas';
import type {
  LinkMapa,
  MapaPlanejamento,
  Objetivo,
  PreferenciaAnimacoes,
} from '../dominio/tipos';
import type {
  EntradaAtualizarLinkMapa,
  ResultadoAtualizarLinkMapa,
} from '../estado/contexto';
import { AnelDeProgresso } from './AnelDeProgresso';
import { obterEstiloCorCategoria } from './estiloCorCategoria';
import { IconeMapaVisual } from './IconeMapaVisual';
import { mensagemFalhaLinkMapa } from './mensagensConexao';
import { PainelLateral } from './PainelLateral';

export interface PainelLinkMapaProps {
  readonly link: LinkMapa;
  readonly mapaDestino: MapaPlanejamento;
  readonly resumo: ResumoSeguroMapa;
  readonly mapas: readonly MapaPlanejamento[];
  readonly mapaOrigemId: string;
  readonly objetivos: readonly Objetivo[];
  readonly modoAnimacao: PreferenciaAnimacoes;
  readonly revisaoHistorico?: number;
  readonly aoAbrirMapa: (mapaDestinoId: string) => void;
  readonly aoAtualizarLink: (
    entrada: EntradaAtualizarLinkMapa,
  ) => ResultadoAtualizarLinkMapa;
  readonly aoRemoverLink: (linkId: string) => void;
  readonly aoFechar: () => void;
}

export function PainelLinkMapa({
  link,
  mapaDestino,
  resumo,
  mapas,
  mapaOrigemId,
  objetivos,
  modoAnimacao,
  revisaoHistorico = 0,
  aoAbrirMapa,
  aoAtualizarLink,
  aoRemoverLink,
  aoFechar,
}: PainelLinkMapaProps) {
  const [rotulo, setRotulo] = useState(link.rotulo ?? '');
  const [objetivoId, setObjetivoId] = useState(link.objetivoId ?? '');
  const [destinoId, setDestinoId] = useState(link.mapaDestinoId);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [revisaoAnterior, setRevisaoAnterior] = useState(revisaoHistorico);
  const [linkAnterior, setLinkAnterior] = useState(link);

  if (revisaoHistorico !== revisaoAnterior) {
    setRevisaoAnterior(revisaoHistorico);
    setLinkAnterior(link);
    setRotulo(link.rotulo ?? '');
    setObjetivoId(link.objetivoId ?? '');
    setDestinoId(link.mapaDestinoId);
    setErro(null);
    setAviso(null);
  } else if (link !== linkAnterior) {
    if (link.rotulo !== linkAnterior.rotulo) {
      setRotulo(link.rotulo ?? '');
    }
    if (link.objetivoId !== linkAnterior.objetivoId) {
      setObjetivoId(link.objetivoId ?? '');
    }
    if (link.mapaDestinoId !== linkAnterior.mapaDestinoId) {
      setDestinoId(link.mapaDestinoId);
    }
    setLinkAnterior(link);
  }

  const objetivoSelecionadoValido = objetivos.some(
    (item) => item.id === objetivoId,
  )
    ? objetivoId
    : '';

  const candidatos = useMemo(
    () => classificarCandidatosLinkMapa(mapas, mapaOrigemId, link.id),
    [mapas, mapaOrigemId, link.id],
  );
  const estiloCor = obterEstiloCorCategoria(mapaDestino.cor);
  const concluido =
    resumo.percentual === 100 &&
    (resumo.totalTarefas > 0 || resumo.totalObjetivos > 0);
  const classeBarraProgresso =
    concluido || !estiloCor ? 'bg-done-icon' : estiloCor.classeFaixa;

  function aoSalvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setAviso(null);

    const validacaoRotulo = validarRotuloLinkMapa(rotulo);
    if (!validacaoRotulo.ok) {
      setErro(mensagemFalhaLinkMapa(validacaoRotulo.motivo));
      return;
    }

    const resultado = aoAtualizarLink({
      linkId: link.id,
      mapaDestinoId: destinoId,
      objetivoId:
        objetivoSelecionadoValido.length > 0
          ? objetivoSelecionadoValido
          : null,
      rotulo: validacaoRotulo.rotulo,
    });
    if (!resultado.ok) {
      setErro(mensagemFalhaLinkMapa(resultado.motivo));
      return;
    }

    setErro(null);
    setAviso('Link de mapa atualizado.');
  }

  return (
    <PainelLateral
      ariaLabel={`Detalhes do link para ${mapaDestino.titulo}`}
      titulo="Link de mapa"
      rotuloFechar="Fechar detalhes do link de mapa"
      aoFechar={aoFechar}
    >
      <div className="flex min-h-full flex-col gap-5 p-4 sm:p-5">
        <section
          aria-label="Resumo do mapa vinculado"
          className="rounded-card border-[length:var(--hairline)] border-border bg-canvas p-4"
        >
          <div className="flex items-start gap-3">
            <span
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-row border ${
                estiloCor
                  ? `${estiloCor.classeBorder} ${estiloCor.classeBg} ${estiloCor.classeIcon}`
                  : 'border-border bg-surface text-text-2'
              }`}
              aria-hidden="true"
            >
              <IconeMapaVisual icone={mapaDestino.icone} size={18} />
            </span>

            <div className="min-w-0 flex-1">
              <h3 className="truncate text-base font-semibold tracking-[-0.015em] text-text">
                {mapaDestino.titulo}
              </h3>
              {mapaDestino.descricao && (
                <p className="mt-1 text-xs leading-relaxed text-text-2">
                  {mapaDestino.descricao}
                </p>
              )}
            </div>
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="text-text-2">
                {resumo.totalObjetivos}{' '}
                {resumo.totalObjetivos === 1 ? 'objetivo' : 'objetivos'} ·{' '}
                {resumo.tarefasConcluidas}/{resumo.totalTarefas} tarefas
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-text">
                <AnelDeProgresso
                  percentual={resumo.percentual}
                  corCategoria={mapaDestino.cor}
                  concluido={concluido}
                  tamanho={20}
                  espessura={2.5}
                  modoAnimacao={modoAnimacao}
                />
                <span>{resumo.percentual}%</span>
              </span>
            </div>
            <div
              className="mt-1.5 h-1.5 w-full overflow-hidden rounded-pill bg-fill-subtle"
              aria-hidden="true"
            >
              <div
                className={`h-full rounded-pill ${classeBarraProgresso}`}
                style={{ width: `${resumo.percentual}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => aoAbrirMapa(mapaDestino.id)}
            className="mt-4 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill bg-btn-primary-bg px-4 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
          >
            <span>Abrir mapa vinculado</span>
            <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </section>

        {erro && (
          <p
            role="alert"
            className="rounded-row border border-late-border bg-late-bg px-3.5 py-2.5 text-sm font-medium text-late-text"
          >
            {erro}
          </p>
        )}

        {aviso && (
          <p
            role="status"
            className="rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 py-2.5 text-sm text-text-2"
          >
            {aviso}
          </p>
        )}

        <form onSubmit={aoSalvar} noValidate className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="painel-link-rotulo"
              className="text-xs font-medium text-text-2"
            >
              Rótulo no card (opcional)
            </label>
            <input
              id="painel-link-rotulo"
              type="text"
              value={rotulo}
              maxLength={TAMANHO_MAXIMO_ROTULO_LINK_MAPA}
              onChange={(evento) => {
                setRotulo(evento.target.value);
                setErro(null);
                setAviso(null);
              }}
              placeholder={mapaDestino.titulo}
              className="min-h-[44px] w-full rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text placeholder:text-text-2 focus:border-focus focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="painel-link-destino"
              className="text-xs font-medium text-text-2"
            >
              Mapa de destino
            </label>
            <select
              id="painel-link-destino"
              value={destinoId}
              onChange={(evento) => {
                setDestinoId(evento.target.value);
                setErro(null);
                setAviso(null);
              }}
              className="min-h-[44px] w-full rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text focus:border-focus focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none"
            >
              {candidatos.map(({ mapa, status }) => {
                const ehAtual = mapa.id === link.mapaDestinoId;
                const desabilitado = !ehAtual && status !== 'disponivel';
                const sufixo =
                  status === 'ja-vinculado'
                    ? ' (já linkado)'
                    : status === 'criaria-ciclo'
                      ? ' (criaria ciclo)'
                      : '';
                return (
                  <option
                    key={mapa.id}
                    value={mapa.id}
                    disabled={desabilitado}
                  >
                    {mapa.titulo}
                    {sufixo}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="painel-link-objetivo"
              className="text-xs font-medium text-text-2"
            >
              Conectado ao objetivo
            </label>
            <select
              id="painel-link-objetivo"
              value={objetivoSelecionadoValido}
              onChange={(evento) => {
                setObjetivoId(evento.target.value);
                setErro(null);
                setAviso(null);
              }}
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

          <button
            type="submit"
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
          >
            <Check size={15} strokeWidth={1.5} aria-hidden="true" />
            Salvar alterações
          </button>
        </form>

        <section
          aria-label="Remover link do Mapa"
          className="mt-auto flex flex-col gap-2.5 border-t-[length:var(--hairline)] border-border pt-4"
        >
          <p className="text-xs leading-relaxed text-text-2">
            Remove apenas este card portal do canvas. O mapa &ldquo;
            {mapaDestino.titulo}&rdquo; não será excluído e você pode desfazer
            com Ctrl+Z.
          </p>
          <button
            type="button"
            onClick={() => aoRemoverLink(link.id)}
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-pill border border-late-border bg-surface px-4 text-sm font-medium text-late-text transition-colors hover:bg-late-bg"
          >
            <Trash2 size={15} strokeWidth={1.5} aria-hidden="true" />
            Remover link do Mapa
          </button>
        </section>
      </div>
    </PainelLateral>
  );
}
