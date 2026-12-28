import { useState, type CSSProperties } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  AlertCircle,
  Check,
  ChevronRight,
  Flag,
  FolderSymlink,
  Layers,
  Lock,
  Pause,
  Target,
} from 'lucide-react';
import { ehIconeDataUrlValido } from '../dominio/links';
import {
  HANDLE_LINK_ENTRADA_ESQUERDA,
  HANDLE_META_ENTRADA,
  HANDLE_OBJETIVO_SAIDA,
  HANDLE_TAREFA_ENTRADA_ESQUERDA,
} from './adaptadorMapa';
import {
  HANDLE_GRAFO_DESTINO,
  HANDLE_GRAFO_ORIGEM,
  LARGURA_CAIXA_NO_GRAFO,
  type NoGrafoFlow,
} from './adaptadorGrafoMapa';
import { AnelDeProgresso } from './AnelDeProgresso';
import { obterEstiloCorCategoria } from './estiloCorCategoria';
import { IconeMapaVisual } from './IconeMapaVisual';

const ESTILO_HANDLE_CENTRAL: CSSProperties = {
  top: '50%',
  left: '50%',
  right: 'auto',
  bottom: 'auto',
  transform: 'translate(-50%, -50%)',
  width: 2,
  height: 2,
  minWidth: 2,
  minHeight: 2,
  border: 0,
  opacity: 0,
  background: 'transparent',
  pointerEvents: 'none',
};

export function NoGrafoMapa({ data, selected }: NodeProps<NoGrafoFlow>) {
  const {
    tipoItem,
    entidadeId,
    chaveNo,
    titulo,
    subtitulo,
    percentual,
    corEfetiva,
    iconeDataUrl,
    iconeMapa,
    concluido,
    pausado,
    atrasado,
    bloqueado,
    prioridadeAlta,
    recolhido,
    quantidadeSubarvoreOculta,
    marcoRecente,
    selecionado,
    modoSelecaoMultipla,
    emFocoVizinhanca,
    esmaecido,
    correspondeFiltro,
    raioVisual,
    diametroAlvo,
    modoAnimacao,
    ariaLabel,
    aoSelecionar,
    aoAbrirMapa,
    aoAlternarRecolhimento,
  } = data;

  const [iconeComErro, setIconeComErro] = useState<string | null>(null);

  const ativo = selecionado || selected;
  const estiloCor = obterEstiloCorCategoria(corEfetiva);
  const permiteTransicao = modoAnimacao === 'normal';
  const diametroVisual = raioVisual * 2;
  const ehObjetivoOuMeta = tipoItem === 'meta' || tipoItem === 'objetivo';
  const ehLinkMapa = tipoItem === 'linkMapa';
  const imagemValida =
    ehIconeDataUrlValido(iconeDataUrl) && iconeComErro !== iconeDataUrl;
  const mostrarPilulaExpandir =
    ehObjetivoOuMeta &&
    recolhido &&
    quantidadeSubarvoreOculta > 0 &&
    aoAlternarRecolhimento !== undefined;

  const classeTransicao = permiteTransicao
    ? 'transition-[opacity,box-shadow,border-color,transform] duration-150 motion-reduce:transition-none'
    : '';

  const classeVisibilidadeHandle = ativo
    ? 'opacity-100 pointer-events-auto'
    : 'opacity-0 pointer-events-none group-hover/no-grafo:opacity-100 group-hover/no-grafo:pointer-events-auto group-focus-within/no-grafo:opacity-100 group-focus-within/no-grafo:pointer-events-auto';

  function renderizarNucleoTarefa() {
    const classeFundoETexto = concluido
      ? 'bg-done-bg text-done-text'
      : bloqueado
        ? 'bg-priority-bg text-priority-text'
        : atrasado
          ? 'bg-late-bg text-late-text'
          : prioridadeAlta
            ? 'bg-priority-bg text-priority-text'
            : estiloCor
              ? `${estiloCor.classeBg} ${estiloCor.classeText}`
              : 'bg-surface text-text-2';

    const classeBorda = ativo
      ? 'border-focus shadow-[0_0_0_3px_var(--focus-halo)]'
      : emFocoVizinhanca
        ? 'border-text-2 shadow-sm'
        : concluido
          ? 'border-done-icon'
          : bloqueado || prioridadeAlta
            ? 'border-priority-icon'
            : atrasado
              ? 'border-late-icon'
              : estiloCor
                ? estiloCor.classeBorder
                : 'border-border';

    return (
      <span
        style={{ width: diametroVisual, height: diametroVisual }}
        className={`relative inline-flex items-center justify-center overflow-hidden rounded-pill border-[1.5px] bg-surface ${classeBorda} ${classeTransicao}`}
      >
        <span
          className={`inline-flex h-full w-full items-center justify-center ${classeFundoETexto}`}
        >
          {concluido ? (
            <Check size={14} strokeWidth={1.5} aria-hidden="true" />
          ) : bloqueado ? (
            <Lock size={13} strokeWidth={1.5} aria-hidden="true" />
          ) : atrasado ? (
            <AlertCircle size={13} strokeWidth={1.5} aria-hidden="true" />
          ) : prioridadeAlta ? (
            <Flag size={13} strokeWidth={1.5} aria-hidden="true" />
          ) : imagemValida && iconeDataUrl ? (
            <img
              src={iconeDataUrl}
              alt=""
              aria-hidden="true"
              onError={() => setIconeComErro(iconeDataUrl)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-pill ${
                estiloCor ? estiloCor.classeFaixa : 'bg-text-2'
              }`}
            />
          )}
        </span>
      </span>
    );
  }

  function renderizarNucleoComAnel() {
    const tamanhoInterno = diametroVisual - 8;
    const espessuraAnel = tipoItem === 'meta' ? 3.5 : 3;
    const classeFundoInterno = concluido
      ? 'bg-done-bg text-done-text'
      : estiloCor
        ? `${estiloCor.classeBg} ${estiloCor.classeText}`
        : 'bg-surface text-text-2';

    const classeBordaExterna = ativo
      ? 'border-focus shadow-[0_0_0_3px_var(--focus-halo)]'
      : emFocoVizinhanca
        ? 'border-text-2 shadow-sm'
        : estiloCor
          ? estiloCor.classeBorder
          : 'border-border';

    return (
      <span
        style={{ width: diametroVisual, height: diametroVisual }}
        className={`relative inline-flex items-center justify-center rounded-pill border bg-surface ${classeBordaExterna} ${classeTransicao}`}
      >
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <AnelDeProgresso
            percentual={percentual ?? 0}
            corCategoria={corEfetiva}
            concluido={concluido}
            tamanho={diametroVisual - 2}
            espessura={espessuraAnel}
            animar={marcoRecente}
            modoAnimacao={modoAnimacao}
          />
        </span>

        <span
          style={{ width: tamanhoInterno, height: tamanhoInterno }}
          className={`relative inline-flex items-center justify-center overflow-hidden rounded-pill ${classeFundoInterno}`}
        >
          {ehLinkMapa ? (
            <IconeMapaVisual icone={iconeMapa} size={17} />
          ) : imagemValida && iconeDataUrl ? (
            <img
              src={iconeDataUrl}
              alt=""
              aria-hidden="true"
              onError={() => setIconeComErro(iconeDataUrl)}
              className="h-full w-full object-cover"
            />
          ) : concluido ? (
            <Check
              size={tipoItem === 'meta' ? 20 : 16}
              strokeWidth={1.5}
              aria-hidden="true"
            />
          ) : pausado ? (
            <Pause
              size={tipoItem === 'meta' ? 18 : 15}
              strokeWidth={1.5}
              aria-hidden="true"
            />
          ) : tipoItem === 'meta' ? (
            <Layers size={19} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <Target size={16} strokeWidth={1.5} aria-hidden="true" />
          )}
        </span>

        {bloqueado && ehObjetivoOuMeta && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -bottom-1 inline-flex h-[22px] w-[22px] items-center justify-center rounded-pill bg-surface shadow-xs ring-2 ring-canvas"
          >
            <span className="inline-flex h-full w-full items-center justify-center rounded-pill border border-priority-icon bg-priority-bg text-priority-text">
              <Lock size={12} strokeWidth={1.5} />
            </span>
          </span>
        )}

        {!bloqueado && prioridadeAlta && ehObjetivoOuMeta && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -bottom-1 inline-flex h-[22px] w-[22px] items-center justify-center rounded-pill bg-surface shadow-xs ring-2 ring-canvas"
          >
            <span className="inline-flex h-full w-full items-center justify-center rounded-pill border border-priority-icon bg-priority-bg text-priority-text">
              <Flag size={12} strokeWidth={1.5} />
            </span>
          </span>
        )}

        {ehLinkMapa && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -bottom-1 inline-flex h-[22px] w-[22px] items-center justify-center rounded-pill border border-border bg-surface text-text-2 shadow-xs ring-2 ring-canvas"
          >
            <FolderSymlink size={12} strokeWidth={1.5} />
          </span>
        )}
      </span>
    );
  }

  return (
    <div
      style={{ width: LARGURA_CAIXA_NO_GRAFO }}
      data-tipo-no={`grafo-${tipoItem}`}
      data-selecionado={ativo ? 'true' : undefined}
      data-em-foco-vizinhanca={emFocoVizinhanca ? 'true' : undefined}
      data-esmaecido-grafo={esmaecido ? 'true' : undefined}
      data-corresponde-filtro={correspondeFiltro ? 'true' : undefined}
      data-cor-categoria={corEfetiva ?? undefined}
      onClick={(evento) => {
        if (
          evento.target instanceof Element &&
          evento.target.closest('.react-flow__handle')
        ) {
          evento.stopPropagation();
        }
      }}
      className={`group/no-grafo flex flex-col items-center select-none ${classeTransicao} ${
        esmaecido ? 'opacity-25' : 'opacity-100'
      }`}
    >
      <div
        style={{ width: diametroAlvo, height: diametroAlvo }}
        className="relative flex items-center justify-center"
      >
        <Handle
          id={HANDLE_GRAFO_ORIGEM}
          type="source"
          position={Position.Top}
          isConnectable={false}
          aria-hidden="true"
          style={ESTILO_HANDLE_CENTRAL}
        />
        <Handle
          id={HANDLE_GRAFO_DESTINO}
          type="target"
          position={Position.Bottom}
          isConnectable={false}
          aria-hidden="true"
          style={ESTILO_HANDLE_CENTRAL}
        />

        {ehObjetivoOuMeta && (
          <>
            <Handle
              id={HANDLE_META_ENTRADA}
              type="target"
              position={Position.Left}
              isConnectableStart
              isConnectableEnd
              style={{ left: -14 }}
              aria-label={`Conectar ${titulo} como filho de uma Meta`}
              className={`handle-conectavel-mapa ${classeVisibilidadeHandle}`}
            />
            <Handle
              id={HANDLE_OBJETIVO_SAIDA}
              type="source"
              position={Position.Right}
              isConnectableStart
              isConnectableEnd
              style={{ right: -14 }}
              aria-label={`Conectar tarefas ou objetivos a ${titulo}`}
              className={`handle-conectavel-mapa ${classeVisibilidadeHandle}`}
            />
          </>
        )}

        {tipoItem === 'tarefa' && (
          <Handle
            id={HANDLE_TAREFA_ENTRADA_ESQUERDA}
            type="target"
            position={Position.Left}
            isConnectableStart
            isConnectableEnd
            style={{ left: -14 }}
            aria-label={`Conectar tarefa ${titulo} a um objetivo`}
            className={`handle-conectavel-mapa ${classeVisibilidadeHandle}`}
          />
        )}

        {ehLinkMapa && (
          <Handle
            id={HANDLE_LINK_ENTRADA_ESQUERDA}
            type="target"
            position={Position.Left}
            isConnectableStart
            isConnectableEnd
            style={{ left: -14 }}
            aria-label={`Conectar link de mapa ${titulo} a um objetivo`}
            className={`handle-conectavel-mapa ${classeVisibilidadeHandle}`}
          />
        )}

        <button
          type="button"
          aria-label={ariaLabel}
          aria-pressed={modoSelecaoMultipla ? ativo : undefined}
          data-selecionado={ativo ? 'true' : undefined}
          onClick={(evento) => {
            evento.stopPropagation();
            aoSelecionar(
              chaveNo,
              evento.ctrlKey || evento.metaKey || evento.shiftKey,
            );
          }}
          onDoubleClick={(evento) => {
            if (ehLinkMapa && aoAbrirMapa && !modoSelecaoMultipla) {
              evento.stopPropagation();
              aoAbrirMapa();
            }
          }}
          style={{ width: diametroAlvo, height: diametroAlvo }}
          className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-pill focus-visible:outline-2 focus-visible:outline-focus focus-visible:shadow-[0_0_0_3px_var(--focus-halo)]"
        >
          {tipoItem === 'tarefa'
            ? renderizarNucleoTarefa()
            : renderizarNucleoComAnel()}
        </button>
      </div>

      <div className="pointer-events-none mt-1 flex max-w-full flex-col items-center px-1 text-center">
        <span
          className={`max-w-full truncate rounded-pill bg-canvas px-1.5 py-0.5 leading-tight ${
            tipoItem === 'meta'
              ? 'text-xs font-semibold tracking-[-0.015em] text-text'
              : tipoItem === 'objetivo' || ehLinkMapa
                ? 'text-[11px] font-semibold tracking-[-0.01em] text-text'
                : concluido
                  ? 'text-[11px] font-normal text-text-2'
                  : 'text-[11px] font-medium text-text'
          }`}
        >
          {titulo}
        </span>
        {subtitulo &&
          (ehObjetivoOuMeta || ehLinkMapa || ativo || emFocoVizinhanca) && (
            <span className="mt-0.5 rounded-pill bg-canvas px-1.5 text-[11px] font-medium text-text-2 tabular-nums">
              {subtitulo}
            </span>
          )}
      </div>

      {mostrarPilulaExpandir && (
        <button
          type="button"
          aria-label={`Expandir subárvore de ${titulo} (+${quantidadeSubarvoreOculta})`}
          onMouseDown={(evento) => evento.stopPropagation()}
          onClick={(evento) => {
            evento.stopPropagation();
            aoAlternarRecolhimento(entidadeId);
          }}
          className="nodrag nopan mt-1 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-0.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-2.5 text-[11px] font-medium text-text tabular-nums shadow-xs transition-colors hover:bg-fill-subtle"
        >
          <ChevronRight size={13} strokeWidth={1.5} aria-hidden="true" />
          <span>+{quantidadeSubarvoreOculta}</span>
        </button>
      )}
    </div>
  );
}
