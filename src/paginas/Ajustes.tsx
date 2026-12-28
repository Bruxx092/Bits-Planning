import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Gauge,
  Monitor,
  Moon,
  Pencil,
  Plus,
  Sparkles,
  Sun,
  SunMoon,
  Tag as IconeTag,
  Trash2,
  X,
} from 'lucide-react';
import { PilhaTag } from '../componentes/PilhaTag';
import { SeletorCorCategoria } from '../componentes/SeletorCorCategoria';
import {
  ordenarTagsParaExibicao,
  TAMANHO_MAXIMO_NOME_TAG,
} from '../dominio/tags';
import type {
  CorCategoria,
  PreferenciaAnimacoes,
  PreferenciaTema,
  Tag,
} from '../dominio/tipos';
import { useAppEstado } from '../estado/contexto';

const OPCOES_TEMA: readonly {
  readonly valor: PreferenciaTema;
  readonly rotulo: string;
  readonly descricao: string;
}[] = [
  {
    valor: 'sistema',
    rotulo: 'Automático (sistema)',
    descricao:
      'Segue automaticamente a aparência clara ou escura configurada no sistema.',
  },
  {
    valor: 'claro',
    rotulo: 'Claro',
    descricao: 'Superfícies claras com alto contraste em todas as telas.',
  },
  {
    valor: 'escuro',
    rotulo: 'Escuro',
    descricao:
      'Superfícies escuras confortáveis para ambientes com pouca luz.',
  },
];

const OPCOES_ANIMACOES: readonly {
  readonly valor: PreferenciaAnimacoes;
  readonly rotulo: string;
  readonly descricao: string;
}[] = [
  {
    valor: 'normal',
    rotulo: 'Normal',
    descricao:
      'Gesto curto ao concluir tarefa, anel de progresso nos marcos e brilho suave ao concluir objetivo ou meta.',
  },
  {
    valor: 'reduzida',
    rotulo: 'Reduzida',
    descricao:
      'Ícone e destaque estáticos com as mesmas mensagens de progresso e conquista.',
  },
  {
    valor: 'desligada',
    rotulo: 'Desligada',
    descricao:
      'Sem movimento nem brilho decorativo; mantém apenas o texto e o ícone estático.',
  },
];

function lerInteiroPositivo(texto: string): number | null {
  const limpo = texto.trim();
  if (!/^\d+$/.test(limpo)) {
    return null;
  }

  const numero = Number(limpo);
  return Number.isSafeInteger(numero) && numero >= 1 ? numero : null;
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

export function Ajustes() {
  const {
    estado,
    revisaoHistorico,
    atualizarLimiteDiarioTarefas,
    atualizarAnimacoes,
    atualizarTema,
    criarTag,
    atualizarTag,
    excluirTag,
  } = useAppEstado();
  const { limiteDiarioTarefas, animacoes, tema } = estado.configuracoes;
  const [limiteTexto, setLimiteTexto] = useState(String(limiteDiarioTarefas));
  const [limiteAnterior, setLimiteAnterior] = useState(limiteDiarioTarefas);
  const [revisaoAnterior, setRevisaoAnterior] = useState(revisaoHistorico);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [avisoAnimacoes, setAvisoAnimacoes] = useState<string | null>(null);
  const [avisoTema, setAvisoTema] = useState<string | null>(null);

  const [novoNomeTag, setNovoNomeTag] = useState('');
  const [novaCorTag, setNovaCorTag] = useState<CorCategoria | null>(null);
  const [tagEditandoId, setTagEditandoId] = useState<string | null>(null);
  const [nomeEdicaoTag, setNomeEdicaoTag] = useState('');
  const [corEdicaoTag, setCorEdicaoTag] = useState<CorCategoria | null>(null);
  const [erroTag, setErroTag] = useState<string | null>(null);
  const [avisoTag, setAvisoTag] = useState<string | null>(null);

  if (revisaoHistorico !== revisaoAnterior) {
    setRevisaoAnterior(revisaoHistorico);
    setLimiteAnterior(limiteDiarioTarefas);
    setLimiteTexto(String(limiteDiarioTarefas));
    setErro(null);
    setAviso(null);
    setAvisoAnimacoes(null);
    setAvisoTema(null);
    setErroTag(null);
    setAvisoTag(null);
    setTagEditandoId(null);
  } else if (limiteDiarioTarefas !== limiteAnterior) {
    setLimiteAnterior(limiteDiarioTarefas);
    setLimiteTexto(String(limiteDiarioTarefas));
    setErro(null);
  }

  const tagsOrdenadas = useMemo(
    () => ordenarTagsParaExibicao(estado.tags),
    [estado.tags],
  );

  const usoPorTag = useMemo(() => {
    const mapaUso = new Map<string, { itens: number; mapas: Set<string> }>();
    for (const mapa of estado.mapas) {
      for (const objetivo of mapa.objetivos) {
        for (const tagId of objetivo.tagIds) {
          const entrada = mapaUso.get(tagId) ?? { itens: 0, mapas: new Set() };
          entrada.itens += 1;
          entrada.mapas.add(mapa.id);
          mapaUso.set(tagId, entrada);
        }
      }
      for (const tarefa of mapa.tarefas) {
        for (const tagId of tarefa.tagIds) {
          const entrada = mapaUso.get(tagId) ?? { itens: 0, mapas: new Set() };
          entrada.itens += 1;
          entrada.mapas.add(mapa.id);
          mapaUso.set(tagId, entrada);
        }
      }
    }
    return mapaUso;
  }, [estado.mapas]);

  function aoSalvarCapacidade(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    const novoLimite = lerInteiroPositivo(limiteTexto);
    if (novoLimite === null) {
      setAviso(null);
      setErro('Informe um número inteiro de pelo menos 1 tarefa por dia.');
      return;
    }

    setErro(null);
    atualizarLimiteDiarioTarefas(novoLimite);
    setLimiteTexto(String(novoLimite));
    setAviso(
      `Capacidade diária atualizada para ${novoLimite} ${novoLimite === 1 ? 'tarefa' : 'tarefas'} por dia.`,
    );
  }

  function aoAlterarAnimacoes(novaPreferencia: PreferenciaAnimacoes) {
    atualizarAnimacoes(novaPreferencia);
    const rotulo =
      OPCOES_ANIMACOES.find((opcao) => opcao.valor === novaPreferencia)
        ?.rotulo ?? novaPreferencia;
    setAvisoAnimacoes(`Animações definidas como ${rotulo.toLowerCase()}.`);
  }

  function aoAlterarTema(novoTema: PreferenciaTema) {
    atualizarTema(novoTema);
    const rotulo =
      OPCOES_TEMA.find((opcao) => opcao.valor === novoTema)?.rotulo ?? novoTema;
    setAvisoTema(`Tema definido como ${rotulo.toLowerCase()}.`);
  }

  function aoCriarTag(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErroTag(null);
    setAvisoTag(null);

    const resultado = criarTag(novoNomeTag, novaCorTag);
    if (!resultado.ok) {
      setErroTag(mensagemErroTag(resultado.motivo));
      return;
    }

    setNovoNomeTag('');
    setNovaCorTag(null);
    setAvisoTag(
      resultado.criada
        ? `Tag "${resultado.tag.nome}" criada para todos os mapas.`
        : `A tag "${resultado.tag.nome}" já existia no catálogo compartilhado.`,
    );
  }

  function aoAbrirEdicaoTag(tag: Tag) {
    setTagEditandoId(tag.id);
    setNomeEdicaoTag(tag.nome);
    setCorEdicaoTag(tag.cor);
    setErroTag(null);
    setAvisoTag(null);
  }

  function aoSalvarEdicaoTag(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!tagEditandoId) {
      return;
    }
    setErroTag(null);
    setAvisoTag(null);

    const resultado = atualizarTag(tagEditandoId, nomeEdicaoTag, corEdicaoTag);
    if (!resultado.ok) {
      setErroTag(mensagemErroTag(resultado.motivo));
      return;
    }

    setTagEditandoId(null);
    setAvisoTag(
      `Tag "${resultado.tag.nome}" atualizada em todos os mapas.`,
    );
  }

  function aoExcluirTagGlobal(tag: Tag) {
    setErroTag(null);
    if (tagEditandoId === tag.id) {
      setTagEditandoId(null);
    }
    excluirTag(tag.id);
    setAvisoTag(
      `Tag "${tag.nome}" removida de todos os mapas. Você pode desfazer com Ctrl+Z.`,
    );
  }

  return (
    <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto bg-canvas">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.015em] text-text">
            Ajustes
          </h2>
          <p className="mt-1 text-sm text-text-2">
            Preferências globais do seu planejamento e da interface, válidas
            para todos os seus mapas.
          </p>
        </div>

        <section
          aria-labelledby="ajustes-capacidade"
          className="rounded-card border-[length:var(--hairline)] border-border bg-surface p-4 sm:p-5"
        >
          <div className="flex items-center gap-3">
            <span
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-fill-subtle text-text-2"
              aria-hidden="true"
            >
              <Gauge size={16} strokeWidth={1.5} />
            </span>
            <h3
              id="ajustes-capacidade"
              className="min-w-0 text-sm font-semibold tracking-[-0.015em] text-text"
            >
              Capacidade diária
            </h3>
          </div>
          <p className="mt-2.5 text-sm text-text-2">
            Vale para a soma de tarefas entre todos os seus mapas — usada para
            calcular a urgência dos objetivos, limitar o agendamento diário e
            avisar quando houver sobrecarga.
          </p>

          <form
            onSubmit={aoSalvarCapacidade}
            noValidate
            className="mt-4 flex flex-col gap-3"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <label
                  htmlFor="ajustes-limite-diario"
                  className="text-sm font-medium text-text"
                >
                  Capacidade diária (tarefas por dia)
                </label>
                <input
                  id="ajustes-limite-diario"
                  type="number"
                  min={1}
                  step={1}
                  value={limiteTexto}
                  onChange={(e) => {
                    setLimiteTexto(e.target.value);
                    setErro(null);
                    setAviso(null);
                  }}
                  className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text tabular-nums"
                />
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-pill bg-btn-primary-bg px-5 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90 sm:w-auto"
              >
                Salvar capacidade
              </button>
            </div>

            <p className="text-xs text-text-2 tabular-nums">
              Atual:{' '}
              <strong className="font-medium text-text">
                {limiteDiarioTarefas}{' '}
                {limiteDiarioTarefas === 1 ? 'tarefa' : 'tarefas'} por dia
              </strong>{' '}
              (somando todos os mapas)
            </p>

            {erro && (
              <p
                role="alert"
                className="rounded-row border border-late-border bg-late-bg px-3.5 py-2.5 text-xs font-medium text-late-text"
              >
                {erro}
              </p>
            )}

            {aviso && (
              <p
                role="status"
                aria-live="polite"
                className="flex items-center gap-2 rounded-row border border-done-border bg-done-bg px-4 py-3 text-sm font-medium text-done-text"
              >
                <CheckCircle2
                  size={16}
                  strokeWidth={1.5}
                  className="shrink-0 text-done-icon"
                  aria-hidden="true"
                />
                <span>{aviso}</span>
              </p>
            )}
          </form>
        </section>

        <section
          aria-labelledby="ajustes-tags"
          className="rounded-card border-[length:var(--hairline)] border-border bg-surface p-4 sm:p-5"
        >
          <div className="flex items-center gap-3">
            <span
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-fill-subtle text-text-2"
              aria-hidden="true"
            >
              <IconeTag size={16} strokeWidth={1.5} />
            </span>
            <h3
              id="ajustes-tags"
              className="min-w-0 text-sm font-semibold tracking-[-0.015em] text-text"
            >
              Tags compartilhadas
            </h3>
          </div>
          <p className="mt-2.5 text-sm text-text-2">
            As tags são compartilhadas entre todos os mapas e podem ser usadas
            para filtrar Hoje, Semana e Mapa. Editar ou excluir uma tag aqui
            atualiza todos os mapas.
          </p>

          <form
            onSubmit={aoCriarTag}
            noValidate
            className="mt-4 flex flex-col gap-3 rounded-row border-[length:var(--hairline)] border-border bg-canvas p-3"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <label
                  htmlFor="ajustes-nova-tag"
                  className="text-xs font-medium text-text"
                >
                  Nova tag
                </label>
                <input
                  id="ajustes-nova-tag"
                  type="text"
                  maxLength={TAMANHO_MAXIMO_NOME_TAG}
                  value={novoNomeTag}
                  onChange={(evento) => {
                    setNovoNomeTag(evento.target.value);
                    setErroTag(null);
                    setAvisoTag(null);
                  }}
                  placeholder="Ex.: Foco profundo, Revisão, Casa"
                  className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-surface px-3 text-sm text-text placeholder:text-text-3"
                />
              </div>
              <button
                type="submit"
                className="inline-flex min-h-[44px] w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-pill bg-btn-primary-bg px-4 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90 sm:w-auto"
              >
                <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
                Criar tag
              </button>
            </div>
            <SeletorCorCategoria
              nomeGrupo="ajustes-nova-tag-cor"
              legenda="Cor da nova tag"
              valor={novaCorTag}
              aoAlterar={setNovaCorTag}
            />
          </form>

          {tagsOrdenadas.length === 0 ? (
            <p className="mt-3 text-xs text-text-2">
              Nenhuma tag criada ainda. Crie acima ou diretamente ao editar um
              objetivo ou tarefa.
            </p>
          ) : (
            <ul
              aria-label="Tags compartilhadas entre mapas"
              className="mt-3 flex flex-col gap-2"
            >
              {tagsOrdenadas.map((tag) => {
                const uso = usoPorTag.get(tag.id);
                const totalItens = uso?.itens ?? 0;
                const totalMapas = uso?.mapas.size ?? 0;
                const editando = tagEditandoId === tag.id;

                return (
                  <li
                    key={tag.id}
                    className="rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3 py-2"
                  >
                    {editando ? (
                      <form
                        onSubmit={aoSalvarEdicaoTag}
                        noValidate
                        className="flex flex-col gap-2.5"
                      >
                        <div className="flex flex-col gap-1.5">
                          <label
                            htmlFor={`ajustes-editar-tag-${tag.id}`}
                            className="text-xs font-medium text-text"
                          >
                            Nome da tag
                          </label>
                          <input
                            id={`ajustes-editar-tag-${tag.id}`}
                            type="text"
                            maxLength={TAMANHO_MAXIMO_NOME_TAG}
                            value={nomeEdicaoTag}
                            onChange={(evento) => {
                              setNomeEdicaoTag(evento.target.value);
                              setErroTag(null);
                            }}
                            className="min-h-[44px] w-full rounded-row border-[length:var(--hairline)] border-border bg-surface px-3 text-sm text-text"
                          />
                        </div>
                        <SeletorCorCategoria
                          nomeGrupo={`ajustes-editar-tag-cor-${tag.id}`}
                          legenda={`Cor da tag ${tag.nome}`}
                          valor={corEdicaoTag}
                          aoAlterar={setCorEdicaoTag}
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="submit"
                            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill bg-btn-primary-bg px-4 text-xs font-medium text-btn-primary-text transition-opacity hover:opacity-90"
                          >
                            Salvar tag
                          </button>
                          <button
                            type="button"
                            onClick={() => setTagEditandoId(null)}
                            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3.5 text-xs font-medium text-text transition-colors hover:bg-fill-subtle"
                          >
                            <X size={13} strokeWidth={1.5} aria-hidden="true" />
                            Cancelar
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <PilhaTag tag={tag} />
                          <span className="text-xs text-text-2 tabular-nums">
                            {totalItens === 0
                              ? 'Sem uso ainda'
                              : `${totalItens} ${totalItens === 1 ? 'item' : 'itens'} em ${totalMapas} ${totalMapas === 1 ? 'mapa' : 'mapas'}`}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => aoAbrirEdicaoTag(tag)}
                            aria-label={`Editar tag ${tag.nome}`}
                            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
                          >
                            <Pencil
                              size={15}
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => aoExcluirTagGlobal(tag)}
                            aria-label={`Excluir tag ${tag.nome}`}
                            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-2 transition-colors hover:bg-late-bg hover:text-late-text"
                          >
                            <Trash2
                              size={15}
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {erroTag && (
            <p
              role="alert"
              className="mt-3 rounded-row border border-late-border bg-late-bg px-3.5 py-2.5 text-xs font-medium text-late-text"
            >
              {erroTag}
            </p>
          )}

          {avisoTag && (
            <p
              role="status"
              aria-live="polite"
              className="mt-3 flex items-center gap-2 rounded-row border border-done-border bg-done-bg px-4 py-3 text-sm font-medium text-done-text"
            >
              <CheckCircle2
                size={16}
                strokeWidth={1.5}
                className="shrink-0 text-done-icon"
                aria-hidden="true"
              />
              <span>{avisoTag}</span>
            </p>
          )}
        </section>

        <section
          aria-labelledby="ajustes-tema"
          className="rounded-card border-[length:var(--hairline)] border-border bg-surface p-4 sm:p-5"
        >
          <div className="flex items-center gap-3">
            <span
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-fill-subtle text-text-2"
              aria-hidden="true"
            >
              <SunMoon size={16} strokeWidth={1.5} />
            </span>
            <h3
              id="ajustes-tema"
              className="min-w-0 text-sm font-semibold tracking-[-0.015em] text-text"
            >
              Tema
            </h3>
          </div>
          <p className="mt-2.5 text-sm text-text-2">
            Escolha entre acompanhar o sistema ou fixar o modo claro ou escuro
            em todos os mapas e telas.
          </p>

          <fieldset className="mt-4 flex flex-col gap-2 border-0 p-0">
            <legend className="sr-only">Preferência de tema</legend>
            {OPCOES_TEMA.map((opcao) => {
              const selecionado = tema === opcao.valor;
              return (
                <label
                  key={opcao.valor}
                  className={`relative flex min-h-[44px] cursor-pointer flex-col gap-0.5 rounded-row border px-3.5 py-2.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus has-[:focus-visible]:shadow-[0_0_0_3px_var(--focus-halo)] ${
                    selecionado
                      ? 'border-focus bg-surface text-text shadow-[0_0_0_3px_var(--focus-halo)]'
                      : 'border-border bg-canvas text-text-2 hover:bg-fill-subtle hover:text-text'
                  }`}
                >
                  <input
                    type="radio"
                    name="ajustes-preferencia-tema"
                    value={opcao.valor}
                    checked={selecionado}
                    onChange={() => aoAlterarTema(opcao.valor)}
                    className="sr-only"
                  />
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-text">
                    {opcao.valor === 'claro' ? (
                      <Sun
                        size={15}
                        strokeWidth={1.5}
                        className="shrink-0 text-text-2"
                        aria-hidden="true"
                      />
                    ) : opcao.valor === 'escuro' ? (
                      <Moon
                        size={15}
                        strokeWidth={1.5}
                        className="shrink-0 text-text-2"
                        aria-hidden="true"
                      />
                    ) : (
                      <Monitor
                        size={15}
                        strokeWidth={1.5}
                        className="shrink-0 text-text-2"
                        aria-hidden="true"
                      />
                    )}
                    <span>{opcao.rotulo}</span>
                  </span>
                  <span className="text-xs text-text-2">{opcao.descricao}</span>
                </label>
              );
            })}
          </fieldset>

          {avisoTema && (
            <p
              role="status"
              aria-live="polite"
              className="mt-3 flex items-center gap-2 rounded-row border border-done-border bg-done-bg px-4 py-3 text-sm font-medium text-done-text"
            >
              <CheckCircle2
                size={16}
                strokeWidth={1.5}
                className="shrink-0 text-done-icon"
                aria-hidden="true"
              />
              <span>{avisoTema}</span>
            </p>
          )}
        </section>

        <section
          aria-labelledby="ajustes-animacoes"
          className="rounded-card border-[length:var(--hairline)] border-border bg-surface p-4 sm:p-5"
        >
          <div className="flex items-center gap-3">
            <span
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-fill-subtle text-text-2"
              aria-hidden="true"
            >
              <Sparkles size={16} strokeWidth={1.5} />
            </span>
            <h3
              id="ajustes-animacoes"
              className="min-w-0 text-sm font-semibold tracking-[-0.015em] text-text"
            >
              Animações
            </h3>
          </div>
          <p className="mt-2.5 text-sm text-text-2">
            Controle a intensidade do feedback positivo ao concluir tarefas,
            marcos e metas em todos os mapas. Sem som e respeitando sempre a
            preferência de movimento reduzido do sistema.
          </p>

          <fieldset className="mt-4 flex flex-col gap-2 border-0 p-0">
            <legend className="sr-only">Preferência de animações</legend>
            {OPCOES_ANIMACOES.map((opcao) => {
              const selecionado = animacoes === opcao.valor;
              return (
                <label
                  key={opcao.valor}
                  className={`relative flex min-h-[44px] cursor-pointer flex-col gap-0.5 rounded-row border px-3.5 py-2.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus ${
                    selecionado
                      ? 'border-focus bg-surface text-text shadow-[0_0_0_3px_var(--focus-halo)]'
                      : 'border-border bg-canvas text-text-2 hover:bg-fill-subtle hover:text-text'
                  }`}
                >
                  <input
                    type="radio"
                    name="ajustes-preferencia-animacoes"
                    value={opcao.valor}
                    checked={selecionado}
                    onChange={() => aoAlterarAnimacoes(opcao.valor)}
                    className="sr-only"
                  />
                  <span className="text-sm font-medium text-text">
                    {opcao.rotulo}
                  </span>
                  <span className="text-xs text-text-2">{opcao.descricao}</span>
                </label>
              );
            })}
          </fieldset>

          {avisoAnimacoes && (
            <p
              role="status"
              aria-live="polite"
              className="mt-3 flex items-center gap-2 rounded-row border border-done-border bg-done-bg px-4 py-3 text-sm font-medium text-done-text"
            >
              <CheckCircle2
                size={16}
                strokeWidth={1.5}
                className="shrink-0 text-done-icon"
                aria-hidden="true"
              />
              <span>{avisoAnimacoes}</span>
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
