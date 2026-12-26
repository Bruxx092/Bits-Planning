import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Gauge,
  Monitor,
  Moon,
  Sparkles,
  Sun,
  SunMoon,
} from 'lucide-react';
import type { PreferenciaAnimacoes, PreferenciaTema } from '../dominio/tipos';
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

export function Ajustes() {
  const {
    estado,
    revisaoHistorico,
    atualizarLimiteDiarioTarefas,
    atualizarAnimacoes,
    atualizarTema,
  } = useAppEstado();
  const { limiteDiarioTarefas, animacoes, tema } = estado.configuracoes;
  const [limiteTexto, setLimiteTexto] = useState(String(limiteDiarioTarefas));
  const [limiteAnterior, setLimiteAnterior] = useState(limiteDiarioTarefas);
  const [revisaoAnterior, setRevisaoAnterior] = useState(revisaoHistorico);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [avisoAnimacoes, setAvisoAnimacoes] = useState<string | null>(null);
  const [avisoTema, setAvisoTema] = useState<string | null>(null);

  if (revisaoHistorico !== revisaoAnterior) {
    setRevisaoAnterior(revisaoHistorico);
    setLimiteAnterior(limiteDiarioTarefas);
    setLimiteTexto(String(limiteDiarioTarefas));
    setErro(null);
    setAviso(null);
    setAvisoAnimacoes(null);
    setAvisoTema(null);
  } else if (limiteDiarioTarefas !== limiteAnterior) {
    setLimiteAnterior(limiteDiarioTarefas);
    setLimiteTexto(String(limiteDiarioTarefas));
    setErro(null);
  }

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

  return (
    <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto bg-canvas">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.015em] text-text">
            Ajustes
          </h2>
          <p className="mt-1 text-sm text-text-2">
            Preferências do seu planejamento diário e da interface.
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
            Usada para calcular a urgência dos objetivos, sugerir o orçamento do
            dia e avisar quando houver sobrecarga.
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
              </strong>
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
            Escolha entre acompanhar o sistema ou fixar o modo claro ou escuro.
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
            marcos e metas. Sem som e respeitando sempre a preferência de
            movimento reduzido do sistema.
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
