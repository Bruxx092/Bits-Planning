import { useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  PauseCircle,
  Pencil,
  Pin,
  RotateCcw,
  Sparkles,
  Target,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { corEfetivaDoObjetivo } from '../dominio/cores';
import { progressoAgregado } from '../dominio/hierarquia';
import type { FocoSemanalResolvido } from '../dominio/semana';
import type {
  DataLocal,
  MapaPlanejamento,
  Objetivo,
  Tarefa,
} from '../dominio/tipos';
import { AvatarObjetivo } from './AvatarObjetivo';
import { obterEstiloCorCategoria } from './estiloCorCategoria';
import { rotaMapaOuInicio } from './rotasMapa';
import { SeloMapa } from './SeloMapa';
import { SeloPrioridade } from './SeloPrioridade';

interface FocoSemanaCardProps {
  readonly foco: FocoSemanalResolvido;
  readonly mapaId?: string | null;
  readonly mapas?: readonly MapaPlanejamento[];
  readonly mapaDoFoco?: MapaPlanejamento | null;
  readonly mostrarMapaOrigem?: boolean;
  readonly objetivos: readonly Objetivo[];
  readonly tarefas: readonly Tarefa[];
  readonly revisaoHistorico?: number;
  readonly aoSalvar: (
    inicioSemana: DataLocal,
    objetivoId: string | null,
    texto: string | null,
  ) => void;
  readonly aoLimpar: (inicioSemana: DataLocal) => void;
}

function rotuloOpcaoObjetivo(objetivo: Objetivo): string {
  if (objetivo.status === 'pausado') {
    return `${objetivo.titulo} (Pausado)`;
  }
  if (objetivo.status === 'concluido') {
    return `${objetivo.titulo} (Concluído)`;
  }
  return objetivo.titulo;
}

export function FocoSemanaCard({
  foco,
  mapaId = null,
  mapas,
  mapaDoFoco = null,
  mostrarMapaOrigem = false,
  objetivos,
  tarefas,
  revisaoHistorico = 0,
  aoSalvar,
  aoLimpar,
}: FocoSemanaCardProps) {
  const [editando, setEditando] = useState(false);
  const [objetivoId, setObjetivoId] = useState(
    foco.modo === 'manual' ? (foco.objetivo?.id ?? '') : '',
  );
  const [texto, setTexto] = useState(
    foco.modo === 'manual' ? (foco.texto ?? '') : '',
  );
  const [revisaoAnterior, setRevisaoAnterior] = useState(revisaoHistorico);

  if (revisaoHistorico !== revisaoAnterior) {
    setRevisaoAnterior(revisaoHistorico);
    setObjetivoId(foco.modo === 'manual' ? (foco.objetivo?.id ?? '') : '');
    setTexto(foco.modo === 'manual' ? (foco.texto ?? '') : '');
    setEditando(false);
  }

  const ehManual = foco.modo === 'manual';
  const modoManualSelecionado = editando || ehManual;

  const objetivoFocado =
    foco.modo === 'manual'
      ? foco.objetivo
      : foco.modo === 'automatico'
        ? foco.objetivo
        : null;

  const objetivosParaProgresso = mapaDoFoco?.objetivos ?? objetivos;
  const tarefasParaProgresso = mapaDoFoco?.tarefas ?? tarefas;
  const mapaIdDestino = mapaDoFoco?.id ?? mapaId;
  const usarAgrupamentoPorMapa = mapas !== undefined && mapas.length > 1;

  const progressoFoco = objetivoFocado
    ? progressoAgregado(
        objetivoFocado.id,
        objetivosParaProgresso,
        tarefasParaProgresso,
      )
    : null;
  const corEfetivaFoco = objetivoFocado
    ? corEfetivaDoObjetivo(objetivoFocado.id, objetivosParaProgresso)
    : null;
  const estiloCorFoco = obterEstiloCorCategoria(corEfetivaFoco);
  const classeBarraProgressoFoco =
    objetivoFocado?.status === 'concluido' || !estiloCorFoco
      ? 'bg-done-icon'
      : estiloCorFoco.classeFaixa;

  function aoAbrirEdicao() {
    setObjetivoId(foco.modo === 'manual' ? (foco.objetivo?.id ?? '') : '');
    setTexto(foco.modo === 'manual' ? (foco.texto ?? '') : '');
    setEditando(true);
  }

  function aoEscolherAutomatico() {
    if (ehManual) {
      aoLimpar(foco.inicioSemana);
    }
    setObjetivoId('');
    setTexto('');
    setEditando(false);
  }

  function aoSubmeter(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const objetivoNormalizado = objetivoId.trim() || null;
    const textoNormalizado = texto.trim() || null;
    if (objetivoNormalizado === null && textoNormalizado === null) {
      aoLimpar(foco.inicioSemana);
    } else {
      aoSalvar(foco.inicioSemana, objetivoNormalizado, textoNormalizado);
    }
    setEditando(false);
  }

  const estiloBordaCard =
    !editando && estiloCorFoco
      ? `${estiloCorFoco.classeBorder} border-l-[3px] ${estiloCorFoco.classeBordaEsquerda}`
      : foco.modo === 'automatico' && !editando
        ? 'border-priority-border/80 border-l-[3px] border-l-priority-icon'
        : modoManualSelecionado
          ? 'border-focus/45 border-l-[3px] border-l-focus'
          : 'border-border';

  return (
    <section
      aria-labelledby="titulo-foco-semana"
      data-cor-categoria={!editando && corEfetivaFoco ? corEfetivaFoco : undefined}
      className={`flex flex-col gap-2.5 rounded-card border bg-surface p-3 shadow-xs sm:gap-3.5 sm:p-5 ${estiloBordaCard}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          {foco.modo === 'automatico' && !editando ? (
            <span
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill border border-priority-border bg-priority-bg text-priority-icon"
              aria-hidden="true"
            >
              <Sparkles size={15} strokeWidth={1.5} />
            </span>
          ) : modoManualSelecionado ? (
            <span
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill border border-focus/40 bg-focus-halo/40 text-focus"
              aria-hidden="true"
            >
              <Pin size={15} strokeWidth={1.5} />
            </span>
          ) : (
            <span
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill bg-fill-subtle text-text-2"
              aria-hidden="true"
            >
              <Target size={15} strokeWidth={1.5} />
            </span>
          )}

          <h3
            id="titulo-foco-semana"
            className="text-sm font-semibold tracking-[-0.015em] text-text"
          >
            Foco da semana
          </h3>

          {foco.modo === 'automatico' && !editando && (
            <span className="inline-flex items-center gap-[5px] rounded-pill border border-priority-border bg-priority-bg px-[10px] py-[3px] text-xs font-medium text-priority-text">
              <Sparkles
                size={13}
                strokeWidth={1.5}
                className="shrink-0 text-priority-icon"
                aria-hidden="true"
              />
              Sugestão automática
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Modo do foco da semana"
            className="inline-flex items-center rounded-pill border-[length:var(--hairline)] border-border bg-canvas p-0.5"
          >
            <button
              type="button"
              onClick={aoEscolherAutomatico}
              aria-pressed={!modoManualSelecionado}
              className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill px-3.5 text-xs font-medium transition-colors ${
                !modoManualSelecionado
                  ? 'border border-priority-border bg-priority-bg text-priority-text'
                  : 'text-text-2 hover:bg-fill-subtle hover:text-text'
              }`}
            >
              <Sparkles
                size={13}
                strokeWidth={1.5}
                className={
                  !modoManualSelecionado
                    ? 'shrink-0 text-priority-icon'
                    : 'shrink-0'
                }
                aria-hidden="true"
              />
              Automático
            </button>
            <button
              type="button"
              onClick={aoAbrirEdicao}
              aria-pressed={modoManualSelecionado}
              className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill px-3.5 text-xs font-medium transition-colors ${
                modoManualSelecionado
                  ? 'border border-focus/40 bg-focus-halo/35 text-text'
                  : 'text-text-2 hover:bg-fill-subtle hover:text-text'
              }`}
            >
              <Pin
                size={13}
                strokeWidth={1.5}
                className={
                  modoManualSelecionado ? 'shrink-0 text-focus' : 'shrink-0'
                }
                aria-hidden="true"
              />
              Manual
            </button>
          </div>

          {ehManual && !editando && (
            <button
              type="button"
              onClick={aoAbrirEdicao}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-xs font-medium text-text transition-colors hover:bg-fill-subtle"
            >
              <Pencil size={14} strokeWidth={1.5} aria-hidden="true" />
              Editar foco
            </button>
          )}
        </div>
      </div>

      {editando ? (
        <form onSubmit={aoSubmeter} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="foco-semana-objetivo"
                className="text-xs font-medium text-text-2"
              >
                Objetivo ou Meta em foco (opcional)
              </label>
              <select
                id="foco-semana-objetivo"
                value={objetivoId}
                onChange={(evento) => setObjetivoId(evento.target.value)}
                className="min-h-[44px] w-full rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text transition-shadow focus:border-focus focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none"
              >
                <option value="">Nenhum objetivo específico</option>
                {usarAgrupamentoPorMapa
                  ? mapas.map((mapa) =>
                      mapa.objetivos.length > 0 ? (
                        <optgroup key={mapa.id} label={mapa.titulo}>
                          {mapa.objetivos.map((objetivo) => (
                            <option key={objetivo.id} value={objetivo.id}>
                              {rotuloOpcaoObjetivo(objetivo)}
                            </option>
                          ))}
                        </optgroup>
                      ) : null,
                    )
                  : objetivos.map((objetivo) => (
                      <option key={objetivo.id} value={objetivo.id}>
                        {rotuloOpcaoObjetivo(objetivo)}
                      </option>
                    ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="foco-semana-texto"
                className="text-xs font-medium text-text-2"
              >
                Frase de foco (opcional)
              </label>
              <input
                id="foco-semana-texto"
                type="text"
                maxLength={140}
                value={texto}
                onChange={(evento) => setTexto(evento.target.value)}
                placeholder="Ex.: Fechar os exercícios principais sem acumular atrasos"
                className="min-h-[44px] w-full rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text placeholder:text-text-3 transition-shadow focus:border-focus focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none"
              />
            </div>
          </div>

          <p className="text-xs text-text-2">
            Clique em <strong>Automático</strong> a qualquer momento (ou deixe
            os dois campos vazios) para voltar à sugestão pela prioridade.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill bg-btn-primary-bg px-4 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
            >
              Salvar foco
            </button>
            <button
              type="button"
              onClick={() => setEditando(false)}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
            >
              Cancelar
            </button>
            {ehManual && (
              <button
                type="button"
                onClick={aoEscolherAutomatico}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-4 text-sm font-medium text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
              >
                <RotateCcw size={14} strokeWidth={1.5} aria-hidden="true" />
                Voltar ao automático
              </button>
            )}
          </div>
        </form>
      ) : foco.modo === 'manual' ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            {foco.objetivo && (
              <AvatarObjetivo
                iconeDataUrl={foco.objetivo.iconeDataUrl}
                corCategoria={corEfetivaFoco}
                variantePadrao="objetivo"
                tamanho="sm"
              />
            )}
            <div className="min-w-0 flex-1">
              {foco.objetivo && (
                <div className="flex flex-wrap items-center gap-2">
                  <p className="break-words text-base font-semibold tracking-[-0.015em] text-text">
                    {foco.objetivo.titulo}
                  </p>
                  {mostrarMapaOrigem && mapaDoFoco && (
                    <SeloMapa mapa={mapaDoFoco} compacto />
                  )}
                  {foco.objetivo.prioridade !== 'media' && (
                    <SeloPrioridade prioridade={foco.objetivo.prioridade} />
                  )}
                  {foco.objetivo.status === 'pausado' && (
                    <span className="inline-flex items-center gap-[5px] rounded-pill border-[length:var(--hairline)] border-border bg-fill-subtle px-[10px] py-[3px] text-xs font-medium text-text">
                      <PauseCircle
                        size={14}
                        strokeWidth={1.5}
                        className="shrink-0 text-text-2"
                        aria-hidden="true"
                      />
                      Pausado
                    </span>
                  )}
                </div>
              )}
              {foco.texto && (
                <p
                  className={
                    foco.objetivo
                      ? 'mt-1 break-words text-sm text-text-2'
                      : 'break-words text-base font-semibold tracking-[-0.015em] text-text'
                  }
                >
                  {foco.texto}
                </p>
              )}
              {progressoFoco && progressoFoco.total > 0 && (
                <div className="mt-2 flex max-w-xs items-center gap-2.5">
                  <div
                    className="h-1.5 flex-1 overflow-hidden rounded-pill bg-fill-subtle"
                    aria-hidden="true"
                  >
                    <div
                      className={`h-full rounded-pill ${classeBarraProgressoFoco}`}
                      style={{ width: `${progressoFoco.percentual}%` }}
                    />
                  </div>
                  <span className="shrink-0 text-xs text-text-2 tabular-nums">
                    {progressoFoco.feitos}/{progressoFoco.total} ·{' '}
                    {progressoFoco.percentual}%
                  </span>
                </div>
              )}
            </div>
          </div>

          {foco.objetivo && (
            <Link
              to={rotaMapaOuInicio(mapaIdDestino, foco.objetivo.id)}
              className="inline-flex min-h-[44px] w-fit shrink-0 items-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-xs font-medium text-text transition-colors hover:bg-fill-subtle"
            >
              <span>Ver no Mapa</span>
              <ArrowUpRight size={14} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          )}
        </div>
      ) : foco.modo === 'automatico' ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AvatarObjetivo
              iconeDataUrl={foco.objetivo.iconeDataUrl}
              corCategoria={corEfetivaFoco}
              variantePadrao="objetivo"
              tamanho="sm"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="break-words text-base font-semibold tracking-[-0.015em] text-text">
                  {foco.objetivo.titulo}
                </p>
                {mostrarMapaOrigem && mapaDoFoco && (
                  <SeloMapa mapa={mapaDoFoco} compacto />
                )}
                {foco.objetivo.prioridade !== 'media' && (
                  <SeloPrioridade prioridade={foco.objetivo.prioridade} />
                )}
              </div>
              <p className="mt-1 text-xs text-text-2 tabular-nums">
                Motivo: {foco.motivo} · {foco.tarefasNaSemana}{' '}
                {foco.tarefasNaSemana === 1
                  ? 'tarefa planejada'
                  : 'tarefas planejadas'}{' '}
                nesta semana.
              </p>
              {progressoFoco && progressoFoco.total > 0 && (
                <div className="mt-2 flex max-w-xs items-center gap-2.5">
                  <div
                    className="h-1.5 flex-1 overflow-hidden rounded-pill bg-fill-subtle"
                    aria-hidden="true"
                  >
                    <div
                      className={`h-full rounded-pill ${classeBarraProgressoFoco}`}
                      style={{ width: `${progressoFoco.percentual}%` }}
                    />
                  </div>
                  <span className="shrink-0 text-xs text-text-2 tabular-nums">
                    {progressoFoco.feitos}/{progressoFoco.total} ·{' '}
                    {progressoFoco.percentual}%
                  </span>
                </div>
              )}
            </div>
          </div>

          <Link
            to={rotaMapaOuInicio(mapaIdDestino, foco.objetivo.id)}
            className="inline-flex min-h-[44px] w-fit shrink-0 items-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-xs font-medium text-text transition-colors hover:bg-fill-subtle"
          >
            <span>Ver no Mapa</span>
            <ArrowUpRight size={14} strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-text-2">
            Nenhum objetivo ativo com tarefas planejadas nesta semana. Escolha{' '}
            <strong>Manual</strong> para definir um foco próprio ou organize
            tarefas no Mapa.
          </p>
          <Link
            to={rotaMapaOuInicio(mapaId)}
            className="inline-flex min-h-[44px] w-fit shrink-0 items-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-xs font-medium text-text transition-colors hover:bg-fill-subtle"
          >
            <span>Ir para o Mapa</span>
            <ArrowUpRight size={14} strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>
      )}
    </section>
  );
}
