import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { formatarDataLocal } from '../dominio/datas';
import type { DataLocal } from '../dominio/tipos';
import type { EntradaCriarObjetivo } from '../estado/contexto';
import type { PlanoInicialObjetivo } from '../estado/reducer';

export type DadosFormularioObjetivo = EntradaCriarObjetivo;

type ModoCriacao = PlanoInicialObjetivo['modo'];

interface FormularioObjetivoProps {
  readonly aoCriar: (dados: DadosFormularioObjetivo) => void;
  readonly aoFechar: () => void;
}

const OPCOES_MODO: readonly {
  readonly valor: ModoCriacao;
  readonly rotulo: string;
  readonly descricao: string;
}[] = [
  {
    valor: 'quantidade',
    rotulo: 'Por quantidade',
    descricao: 'Gera Tarefa 1 até Tarefa N automaticamente.',
  },
  {
    valor: 'unidades',
    rotulo: 'Por intervalo de unidades',
    descricao: 'Ex.: Capítulo 4 até Capítulo 27, com partes por unidade.',
  },
  {
    valor: 'livre',
    rotulo: 'Sem tarefas iniciais (livre)',
    descricao: 'Cria só o objetivo no Mapa para organizar depois.',
  },
];

function sugerirPrazoPadrao(hoje: Date): DataLocal {
  return formatarDataLocal(
    new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 11, 12),
  );
}

function lerInteiro(texto: string): number | null {
  if (texto.trim() === '') {
    return null;
  }

  const numero = Number(texto);
  return Number.isSafeInteger(numero) ? numero : null;
}

type ResultadoPlano =
  | { readonly ok: true; readonly plano: PlanoInicialObjetivo }
  | { readonly ok: false; readonly erro: string };

function validarPlanoInicial(campos: {
  readonly modo: ModoCriacao;
  readonly quantidadeTexto: string;
  readonly nomeUnidade: string;
  readonly primeiraUnidadeTexto: string;
  readonly ultimaUnidadeTexto: string;
  readonly tarefasPorUnidadeTexto: string;
}): ResultadoPlano {
  if (campos.modo === 'livre') {
    return { ok: true, plano: { modo: 'livre' } };
  }

  if (campos.modo === 'quantidade') {
    const quantidade = lerInteiro(campos.quantidadeTexto);
    if (quantidade === null || quantidade < 1) {
      return {
        ok: false,
        erro: 'Informe uma quantidade inteira de pelo menos 1 tarefa.',
      };
    }

    return {
      ok: true,
      plano: { modo: 'quantidade', quantidadeTarefas: quantidade },
    };
  }

  const nomeUnidadeLimpo = campos.nomeUnidade.trim();
  if (nomeUnidadeLimpo.length === 0) {
    return {
      ok: false,
      erro: 'Informe o nome da unidade (ex.: Capítulo).',
    };
  }

  const primeiraUnidade = lerInteiro(campos.primeiraUnidadeTexto);
  const ultimaUnidade = lerInteiro(campos.ultimaUnidadeTexto);
  if (primeiraUnidade === null || ultimaUnidade === null) {
    return {
      ok: false,
      erro: 'Informe números inteiros para a primeira e a última unidade.',
    };
  }

  if (ultimaUnidade < primeiraUnidade) {
    return {
      ok: false,
      erro: 'A última unidade deve ser maior ou igual à primeira unidade.',
    };
  }

  const tarefasPorUnidade = lerInteiro(campos.tarefasPorUnidadeTexto);
  if (tarefasPorUnidade === null || tarefasPorUnidade < 1) {
    return {
      ok: false,
      erro: 'Informe pelo menos 1 tarefa por unidade.',
    };
  }

  return {
    ok: true,
    plano: {
      modo: 'unidades',
      nomeUnidade: nomeUnidadeLimpo,
      primeiraUnidade,
      ultimaUnidade,
      tarefasPorUnidade,
    },
  };
}

export function FormularioObjetivo({
  aoCriar,
  aoFechar,
}: FormularioObjetivoProps) {
  const agora = new Date();
  const hoje = formatarDataLocal(agora);

  const [titulo, setTitulo] = useState('');
  const [modo, setModo] = useState<ModoCriacao>('quantidade');
  const [quantidadeTexto, setQuantidadeTexto] = useState('12');
  const [nomeUnidade, setNomeUnidade] = useState('Capítulo');
  const [primeiraUnidadeTexto, setPrimeiraUnidadeTexto] = useState('1');
  const [ultimaUnidadeTexto, setUltimaUnidadeTexto] = useState('10');
  const [tarefasPorUnidadeTexto, setTarefasPorUnidadeTexto] = useState('1');
  const [prazo, setPrazo] = useState<DataLocal>(() =>
    sugerirPrazoPadrao(agora),
  );
  const [erro, setErro] = useState<string | null>(null);

  function aoAlterarModo(novoModo: ModoCriacao) {
    setModo(novoModo);
    setErro(null);
  }

  function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    const tituloLimpo = titulo.trim();
    if (tituloLimpo.length === 0) {
      setErro('Informe um título para o objetivo.');
      return;
    }

    const resultadoPlano = validarPlanoInicial({
      modo,
      quantidadeTexto,
      nomeUnidade,
      primeiraUnidadeTexto,
      ultimaUnidadeTexto,
      tarefasPorUnidadeTexto,
    });
    if (!resultadoPlano.ok) {
      setErro(resultadoPlano.erro);
      return;
    }

    if (!prazo || prazo < hoje) {
      setErro('Escolha um prazo igual ou posterior a hoje.');
      return;
    }

    setErro(null);
    aoCriar({
      titulo: tituloLimpo,
      plano: resultadoPlano.plano,
      prazo,
    });
  }

  return (
    <aside
      aria-label="Novo objetivo"
      className="absolute inset-y-0 right-0 z-20 flex w-full max-w-sm flex-col border-l-[length:var(--hairline)] border-border bg-surface shadow-sm"
    >
      <div className="flex items-center justify-between border-b-[length:var(--hairline)] border-border px-5 py-4">
        <h2 className="text-base font-semibold tracking-[-0.015em] text-text">
          Novo objetivo
        </h2>
        <button
          type="button"
          onClick={aoFechar}
          aria-label="Fechar formulário"
          className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-text-2 transition-colors hover:bg-fill-subtle hover:text-text"
        >
          <X size={18} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>

      <form
        onSubmit={aoEnviar}
        noValidate
        className="flex flex-1 flex-col gap-5 overflow-y-auto p-5"
      >
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="objetivo-titulo"
            className="text-sm font-medium text-text"
          >
            Título do objetivo
          </label>
          <input
            id="objetivo-titulo"
            type="text"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Ex.: Fundamentos de Arquitetura"
            autoFocus
            className="min-h-[44px] rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text placeholder:text-text-3"
          />
        </div>

        <fieldset className="flex flex-col gap-2 border-0 p-0">
          <legend className="mb-1.5 text-sm font-medium text-text">
            Como criar as tarefas
          </legend>
          {OPCOES_MODO.map((opcao) => {
            const selecionado = modo === opcao.valor;
            return (
              <label
                key={opcao.valor}
                className={`flex min-h-[44px] cursor-pointer flex-col gap-0.5 rounded-row border px-3.5 py-2.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus ${
                  selecionado
                    ? 'border-focus bg-surface text-text shadow-[0_0_0_3px_var(--focus-halo)]'
                    : 'border-border bg-canvas text-text-2 hover:bg-fill-subtle hover:text-text'
                }`}
              >
                <input
                  type="radio"
                  name="modo-criacao-objetivo"
                  value={opcao.valor}
                  checked={selecionado}
                  onChange={() => aoAlterarModo(opcao.valor)}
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

        {modo === 'quantidade' && (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="objetivo-quantidade"
              className="text-sm font-medium text-text"
            >
              Quantidade de tarefas
            </label>
            <input
              id="objetivo-quantidade"
              type="number"
              min={1}
              step={1}
              value={quantidadeTexto}
              onChange={(e) => setQuantidadeTexto(e.target.value)}
              className="min-h-[44px] rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text tabular-nums"
            />
            <p className="text-xs text-text-2">
              Cria tarefas numeradas distribuídas uniformemente até o prazo.
            </p>
          </div>
        )}

        {modo === 'unidades' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="objetivo-nome-unidade"
                className="text-sm font-medium text-text"
              >
                Nome da unidade
              </label>
              <input
                id="objetivo-nome-unidade"
                type="text"
                value={nomeUnidade}
                onChange={(e) => setNomeUnidade(e.target.value)}
                placeholder="Ex.: Capítulo, Módulo, Aula"
                className="min-h-[44px] rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text placeholder:text-text-3"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="objetivo-primeira-unidade"
                  className="text-sm font-medium text-text"
                >
                  Primeira unidade
                </label>
                <input
                  id="objetivo-primeira-unidade"
                  type="number"
                  step={1}
                  value={primeiraUnidadeTexto}
                  onChange={(e) => setPrimeiraUnidadeTexto(e.target.value)}
                  className="min-h-[44px] rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text tabular-nums"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="objetivo-ultima-unidade"
                  className="text-sm font-medium text-text"
                >
                  Última unidade
                </label>
                <input
                  id="objetivo-ultima-unidade"
                  type="number"
                  step={1}
                  value={ultimaUnidadeTexto}
                  onChange={(e) => setUltimaUnidadeTexto(e.target.value)}
                  className="min-h-[44px] rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="objetivo-tarefas-por-unidade"
                className="text-sm font-medium text-text"
              >
                Tarefas por unidade
              </label>
              <input
                id="objetivo-tarefas-por-unidade"
                type="number"
                min={1}
                step={1}
                value={tarefasPorUnidadeTexto}
                onChange={(e) => setTarefasPorUnidadeTexto(e.target.value)}
                className="min-h-[44px] rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text tabular-nums"
              />
              <p className="text-xs text-text-2">
                Gera tarefas automáticas para cada unidade do intervalo até o
                prazo.
              </p>
            </div>
          </div>
        )}

        {modo === 'livre' && (
          <p className="rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 py-3 text-xs text-text-2">
            O objetivo nasce sem tarefas iniciais no Mapa. Você poderá adicionar
            ou ligar tarefas depois.
          </p>
        )}

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="objetivo-prazo"
            className="text-sm font-medium text-text"
          >
            Prazo
          </label>
          <input
            id="objetivo-prazo"
            type="date"
            min={hoje}
            value={prazo}
            onChange={(e) => setPrazo(e.target.value)}
            className="min-h-[44px] rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text tabular-nums"
          />
        </div>

        {erro && (
          <p
            role="alert"
            className="rounded-row border border-late-border bg-late-bg px-3.5 py-2.5 text-xs font-medium text-late-text"
          >
            {erro}
          </p>
        )}

        <div className="mt-auto flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={aoFechar}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill bg-btn-primary-bg px-5 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
          >
            Criar objetivo
          </button>
        </div>
      </form>
    </aside>
  );
}
