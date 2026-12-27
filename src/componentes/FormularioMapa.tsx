import { useRef, useState, type FormEvent } from 'react';
import { Map as IconeMapaLucide, Pencil, Plus } from 'lucide-react';
import {
  TAMANHO_MAXIMO_DESCRICAO_MAPA,
  TAMANHO_MAXIMO_TITULO_MAPA,
  validarDescricaoMapa,
  validarTituloMapa,
} from '../dominio/mapas';
import type { CorCategoria, IconeMapa } from '../dominio/tipos';
import { BotaoFecharPainel, PainelLateral } from './PainelLateral';
import { SeletorCorCategoria } from './SeletorCorCategoria';
import { SeletorIconeMapa } from './SeletorIconeMapa';

export interface DadosFormularioMapa {
  readonly titulo: string;
  readonly descricao: string | null;
  readonly cor: CorCategoria | null;
  readonly icone: IconeMapa | null;
}

export interface FormularioMapaProps {
  readonly modo: 'criar' | 'editar';
  readonly tituloInicial?: string;
  readonly descricaoInicial?: string | null;
  readonly corInicial?: CorCategoria | null;
  readonly iconeInicial?: IconeMapa | null;
  readonly aoSalvar: (dados: DadosFormularioMapa) => void;
  readonly aoFechar: () => void;
}

export function FormularioMapa({
  modo,
  tituloInicial = '',
  descricaoInicial = null,
  corInicial = null,
  iconeInicial = null,
  aoSalvar,
  aoFechar,
}: FormularioMapaProps) {
  const [titulo, setTitulo] = useState(tituloInicial);
  const [descricao, setDescricao] = useState(descricaoInicial ?? '');
  const [cor, setCor] = useState<CorCategoria | null>(corInicial);
  const [icone, setIcone] = useState<IconeMapa | null>(iconeInicial);
  const [erro, setErro] = useState<string | null>(null);
  const refCampoTitulo = useRef<HTMLInputElement>(null);
  const refCampoDescricao = useRef<HTMLTextAreaElement>(null);

  const ehCriacao = modo === 'criar';

  function aoSubmeter(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    const validacaoTitulo = validarTituloMapa(titulo);
    if (!validacaoTitulo.ok) {
      setErro(
        validacaoTitulo.motivo === 'VAZIO'
          ? 'Informe um nome para o mapa.'
          : `Use no máximo ${TAMANHO_MAXIMO_TITULO_MAPA} caracteres no nome do mapa.`,
      );
      refCampoTitulo.current?.focus();
      return;
    }

    const validacaoDescricao = validarDescricaoMapa(descricao);
    if (!validacaoDescricao.ok) {
      setErro(
        `Use no máximo ${TAMANHO_MAXIMO_DESCRICAO_MAPA} caracteres na descrição.`,
      );
      refCampoDescricao.current?.focus();
      return;
    }

    setErro(null);
    aoSalvar({
      titulo: validacaoTitulo.titulo,
      descricao: validacaoDescricao.descricao,
      cor,
      icone,
    });
  }

  return (
    <PainelLateral
      ariaLabel={ehCriacao ? 'Novo mapa' : 'Editar mapa'}
      titulo={ehCriacao ? 'Novo mapa' : 'Editar mapa'}
      rotuloFechar={
        ehCriacao ? 'Fechar formulário de novo mapa' : 'Fechar edição do mapa'
      }
      icone={
        ehCriacao ? (
          <IconeMapaLucide
            size={18}
            strokeWidth={1.5}
            className="text-text-2"
            aria-hidden="true"
          />
        ) : (
          <Pencil
            size={17}
            strokeWidth={1.5}
            className="text-text-2"
            aria-hidden="true"
          />
        )
      }
      refFocoInicial={refCampoTitulo}
      aoFechar={aoFechar}
    >
      <form
        onSubmit={aoSubmeter}
        noValidate
        className="flex min-h-full flex-col gap-5 p-4 sm:p-5"
      >
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="formulario-mapa-titulo"
            className="text-sm font-medium text-text"
          >
            Nome do mapa
          </label>
          <input
            ref={refCampoTitulo}
            id="formulario-mapa-titulo"
            type="text"
            value={titulo}
            maxLength={TAMANHO_MAXIMO_TITULO_MAPA + 10}
            placeholder="Ex.: Trabalho, Estudos, Pessoal"
            onChange={(evento) => {
              setTitulo(evento.target.value);
              if (erro) {
                setErro(null);
              }
            }}
            className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text placeholder:text-text-2"
          />
          <p className="text-xs text-text-2">
            Cada mapa mantém objetivos, tarefas e organização do canvas separados.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="formulario-mapa-descricao"
            className="text-sm font-medium text-text"
          >
            Descrição (opcional)
          </label>
          <textarea
            ref={refCampoDescricao}
            id="formulario-mapa-descricao"
            rows={3}
            value={descricao}
            maxLength={TAMANHO_MAXIMO_DESCRICAO_MAPA + 20}
            placeholder="Ex.: Entregas do trimestre e projetos da equipe"
            onChange={(evento) => {
              setDescricao(evento.target.value);
              if (erro) {
                setErro(null);
              }
            }}
            className="min-h-[88px] w-full min-w-0 resize-y rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 py-2.5 text-sm text-text placeholder:text-text-2"
          />
          <p className="text-xs text-text-2 tabular-nums">
            {descricao.trim().length}/{TAMANHO_MAXIMO_DESCRICAO_MAPA} caracteres
          </p>
        </div>

        <SeletorCorCategoria
          nomeGrupo="formulario-mapa-cor"
          legenda="Cor (opcional)"
          descricao="Usada como acento discreto no card do Menu Inicial e no seletor de mapa."
          valor={cor}
          aoAlterar={setCor}
        />

        <SeletorIconeMapa
          nomeGrupo="formulario-mapa-icone"
          legenda="Ícone (opcional)"
          descricao="Ajuda a identificar rapidamente este mapa no Menu Inicial e no seletor rápido."
          valor={icone}
          cor={cor}
          aoAlterar={setIcone}
        />

        {erro && (
          <p
            role="alert"
            className="rounded-row border border-late-border bg-late-bg px-3.5 py-2.5 text-xs font-medium text-late-text"
          >
            {erro}
          </p>
        )}

        <div className="mt-auto flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <BotaoFecharPainel
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle sm:w-auto"
          >
            Cancelar
          </BotaoFecharPainel>

          <button
            type="submit"
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-pill bg-btn-primary-bg px-5 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90 sm:w-auto"
          >
            {ehCriacao && (
              <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
            )}
            <span>{ehCriacao ? 'Criar mapa' : 'Salvar alterações'}</span>
          </button>
        </div>
      </form>
    </PainelLateral>
  );
}
