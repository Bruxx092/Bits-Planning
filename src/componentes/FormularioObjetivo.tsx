import { useRef, useState, type FormEvent } from 'react';
import {
  corEfetivaDoObjetivo,
  sugerirProximaCorCategoria,
} from '../dominio/cores';
import { formatarDataLocal, TODOS_OS_DIAS } from '../dominio/datas';
import { distribuirTarefas } from '../dominio/distribuicao';
import { mensagemErroLink, validarLink } from '../dominio/links';
import { PRIORIDADE_PADRAO } from '../dominio/prioridade';
import { resolverTagsEfetivasObjetivo } from '../dominio/tags';
import type {
  CorCategoria,
  DataLocal,
  DiaDaSemana,
  NivelPrioridade,
  Objetivo,
  Tag,
} from '../dominio/tipos';
import type {
  EntradaCriarObjetivo,
  ResultadoAtualizarTag,
  ResultadoCriarObjetivo,
  ResultadoCriarTag,
} from '../estado/contexto';
import type { PlanoInicialObjetivo } from '../estado/reducer';
import type { ResultadoProcessamentoIcone } from './imagemIcone';
import { mensagemLimiteAoPlanejarObjetivo } from './mensagensLimiteDiario';
import { mensagemFalhaReplanejamento } from './mensagensReplanejamento';
import { BotaoFecharPainel, PainelLateral } from './PainelLateral';
import { SeletorCorCategoria } from './SeletorCorCategoria';
import { SeletorIconeObjetivo } from './SeletorIconeObjetivo';
import { SeletorPrioridade } from './SeletorPrioridade';
import { SeletorTags } from './SeletorTags';

export type DadosFormularioObjetivo = EntradaCriarObjetivo;

type ModoCriacao = PlanoInicialObjetivo['modo'];

interface FormularioObjetivoProps {
  readonly hoje?: DataLocal;
  readonly objetivos?: readonly Objetivo[];
  readonly tags?: readonly Tag[];
  readonly aoCriarTag?: (
    nome: string,
    cor: CorCategoria | null,
  ) => ResultadoCriarTag;
  readonly aoAtualizarTag?: (
    tagId: string,
    nome: string,
    cor: CorCategoria | null,
  ) => ResultadoAtualizarTag;
  readonly aoExcluirTag?: (tagId: string) => void;
  readonly aoCriar: (
    dados: DadosFormularioObjetivo,
  ) => ResultadoCriarObjetivo | void;
  readonly aoFechar: () => void;
  readonly processarIcone?: (
    arquivo: File,
  ) => Promise<ResultadoProcessamentoIcone>;
}

const DIAS_DA_SEMANA: readonly {
  readonly valor: DiaDaSemana;
  readonly sigla: string;
  readonly nome: string;
}[] = [
  { valor: 0, sigla: 'Dom', nome: 'Domingo' },
  { valor: 1, sigla: 'Seg', nome: 'Segunda-feira' },
  { valor: 2, sigla: 'Ter', nome: 'Terça-feira' },
  { valor: 3, sigla: 'Qua', nome: 'Quarta-feira' },
  { valor: 4, sigla: 'Qui', nome: 'Quinta-feira' },
  { valor: 5, sigla: 'Sex', nome: 'Sexta-feira' },
  { valor: 6, sigla: 'Sáb', nome: 'Sábado' },
];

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

function sugerirPrazoPadrao(dataBase: DataLocal): DataLocal {
  const [ano, mes, dia] = dataBase.split('-').map(Number);
  return formatarDataLocal(new Date(ano, mes - 1, dia + 11, 12));
}

function validarCalendario(
  hoje: DataLocal,
  prazo: DataLocal,
  diasAtivos: readonly DiaDaSemana[],
): string | null {
  if (!prazo) {
    return 'Informe um prazo para o objetivo.';
  }

  try {
    distribuirTarefas({
      tarefasRestantes: 1,
      dataInicio: hoje,
      prazo,
      diasAtivos,
    });
    return null;
  } catch (erro) {
    if (erro instanceof Error && erro.message === 'PRAZO_INVALIDO') {
      return 'Escolha um prazo igual ou posterior a hoje.';
    }
    if (erro instanceof Error && erro.message === 'SEM_DIAS_DISPONIVEIS') {
      if (diasAtivos.length === 0) {
        return 'Selecione pelo menos um dia da semana ativo.';
      }
      return 'Nenhum dia ativo cai entre hoje e o prazo escolhido. Ajuste o prazo ou os dias ativos.';
    }
    return 'Não foi possível calcular a distribuição com os dados informados.';
  }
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
  hoje: hojeProp,
  objetivos = [],
  tags = [],
  aoCriarTag,
  aoAtualizarTag,
  aoExcluirTag,
  aoCriar,
  aoFechar,
  processarIcone,
}: FormularioObjetivoProps) {
  const hoje = hojeProp ?? formatarDataLocal(new Date());

  const [titulo, setTitulo] = useState('');
  const [paiId, setPaiId] = useState('');
  const [prioridade, setPrioridade] =
    useState<NivelPrioridade>(PRIORIDADE_PADRAO);
  const [cor, setCor] = useState<CorCategoria | null>(() =>
    sugerirProximaCorCategoria(objetivos),
  );
  const [corAlteradaManualmente, setCorAlteradaManualmente] = useState(false);
  const [tagIds, setTagIds] = useState<readonly string[]>([]);
  const [recompensa, setRecompensa] = useState('');
  const [link, setLink] = useState('');
  const [iconeDataUrl, setIconeDataUrl] = useState<string | null>(null);
  const [modo, setModo] = useState<ModoCriacao>('quantidade');
  const [quantidadeTexto, setQuantidadeTexto] = useState('12');
  const [nomeUnidade, setNomeUnidade] = useState('Capítulo');
  const [primeiraUnidadeTexto, setPrimeiraUnidadeTexto] = useState('1');
  const [ultimaUnidadeTexto, setUltimaUnidadeTexto] = useState('10');
  const [tarefasPorUnidadeTexto, setTarefasPorUnidadeTexto] = useState('1');
  const [prazo, setPrazo] = useState<DataLocal>(() =>
    sugerirPrazoPadrao(hoje),
  );
  const [diasAtivos, setDiasAtivos] = useState<DiaDaSemana[]>([
    ...TODOS_OS_DIAS,
  ]);
  const [erro, setErro] = useState<string | null>(null);

  const refTitulo = useRef<HTMLInputElement>(null);

  const objetivoPaiSelecionado =
    paiId.length > 0
      ? (objetivos.find((item) => item.id === paiId) ?? null)
      : null;
  const corHerdadaDoPai = objetivoPaiSelecionado
    ? corEfetivaDoObjetivo(objetivoPaiSelecionado.id, objetivos)
    : null;
  const corEfetivaPreview = cor ?? corHerdadaDoPai;
  const tagsPorId = new Map(tags.map((tag) => [tag.id, tag]));
  const tagsHerdadasDoPai = objetivoPaiSelecionado
    ? resolverTagsEfetivasObjetivo(objetivoPaiSelecionado.id, objetivos)
        .map((id) => tagsPorId.get(id))
        .filter((tag): tag is Tag => tag !== undefined)
    : [];

  function aoAlterarPai(novoPaiId: string) {
    setPaiId(novoPaiId);
    if (!corAlteradaManualmente) {
      setCor(
        novoPaiId.length > 0 ? null : sugerirProximaCorCategoria(objetivos),
      );
    }
  }

  function aoAlterarCor(novaCor: CorCategoria | null) {
    setCor(novaCor);
    setCorAlteradaManualmente(true);
  }

  function aoAlterarModo(novoModo: ModoCriacao) {
    setModo(novoModo);
    setErro(null);
  }

  function alternarDiaAtivo(dia: DiaDaSemana) {
    setDiasAtivos((atual) =>
      atual.includes(dia)
        ? atual.filter((item) => item !== dia)
        : [...atual, dia].sort((a, b) => a - b),
    );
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

    const erroCalendario = validarCalendario(hoje, prazo, diasAtivos);
    if (erroCalendario !== null) {
      setErro(erroCalendario);
      return;
    }

    const resultadoLink = validarLink(link);
    if (!resultadoLink.ok) {
      setErro(mensagemErroLink(resultadoLink.motivo));
      return;
    }

    const recompensaLimpa = recompensa.trim();
    setErro(null);
    const resultado = aoCriar({
      titulo: tituloLimpo,
      paiId: paiId.length > 0 ? paiId : null,
      prioridade,
      cor,
      tagIds,
      recompensa: recompensaLimpa.length > 0 ? recompensaLimpa : null,
      link: resultadoLink.link,
      iconeDataUrl,
      plano: resultadoPlano.plano,
      prazo,
      diasAtivos,
    });
    if (resultado && !resultado.ok) {
      if (resultado.motivo === 'LIMITE_DIARIO_EXCEDIDO') {
        setErro(
          mensagemLimiteAoPlanejarObjetivo(
            resultado.violacoesLimite ?? [],
            'criar',
            tituloLimpo,
          ),
        );
      } else {
        setErro(mensagemFalhaReplanejamento(tituloLimpo, resultado.motivo));
      }
    }
  }

  return (
    <PainelLateral
      ariaLabel="Novo objetivo"
      titulo="Novo objetivo"
      rotuloFechar="Fechar formulário"
      refFocoInicial={refTitulo}
      aoFechar={aoFechar}
    >
      <form
        onSubmit={aoEnviar}
        noValidate
        className="flex flex-1 flex-col gap-5 overflow-x-hidden overflow-y-auto p-4 sm:p-5"
      >
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="objetivo-titulo"
            className="text-sm font-medium text-text"
          >
            Título do objetivo
          </label>
          <input
            ref={refTitulo}
            id="objetivo-titulo"
            type="text"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Ex.: Fundamentos de Arquitetura"
            className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text placeholder:text-text-3"
          />
        </div>

        {objetivos.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="objetivo-meta-principal"
              className="text-sm font-medium text-text"
            >
              Meta principal
            </label>
            <select
              id="objetivo-meta-principal"
              value={paiId}
              onChange={(e) => aoAlterarPai(e.target.value)}
              className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text"
            >
              <option value="">Nenhuma (meta raiz)</option>
              {objetivos.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.titulo}
                </option>
              ))}
            </select>
            <p className="text-xs text-text-2">
              Opcional: vincula este objetivo a uma meta maior no Mapa.
            </p>
          </div>
        )}

        <SeletorPrioridade
          nomeGrupo="objetivo-prioridade"
          valor={prioridade}
          descricao="Ajuda a ordenar suas tarefas do dia junto com a urgência do prazo."
          aoAlterar={setPrioridade}
        />

        <SeletorCorCategoria
          nomeGrupo="objetivo-cor"
          valor={cor}
          herdaDe={
            objetivoPaiSelecionado
              ? {
                  titulo: objetivoPaiSelecionado.titulo,
                  cor: corHerdadaDoPai,
                }
              : null
          }
          descricao="Identifica esta frente no Mapa, na Semana e em Hoje. Objetivos filhos e tarefas herdam automaticamente."
          aoAlterar={aoAlterarCor}
        />

        {aoCriarTag && (
          <SeletorTags
            idCampo="objetivo-tags"
            catalogoTags={tags}
            tagIdsSelecionadas={tagIds}
            tagsHerdadas={tagsHerdadasDoPai}
            descricao="Opcional: ajuda a filtrar objetivos e tarefas no Mapa, na Semana e em Hoje."
            aoAlterarTagIds={setTagIds}
            aoCriarTag={aoCriarTag}
            aoAtualizarTag={aoAtualizarTag}
            aoExcluirTag={aoExcluirTag}
          />
        )}

        <fieldset className="flex flex-col gap-2 border-0 p-0">
          <legend className="mb-1.5 text-sm font-medium text-text">
            Como criar as tarefas
          </legend>
          {OPCOES_MODO.map((opcao) => {
            const selecionado = modo === opcao.valor;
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
              onChange={(e) => {
                setQuantidadeTexto(e.target.value);
                setErro(null);
              }}
              className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text tabular-nums"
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
                className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text placeholder:text-text-3"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex min-w-0 flex-col gap-1.5">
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
                  className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text tabular-nums"
                />
              </div>

              <div className="flex min-w-0 flex-col gap-1.5">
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
                  className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text tabular-nums"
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
                className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text tabular-nums"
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
            onChange={(e) => {
              setPrazo(e.target.value);
              setErro(null);
            }}
            className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text tabular-nums"
          />
        </div>

        <fieldset className="flex flex-col gap-1.5 border-0 p-0">
          <legend className="mb-1.5 text-sm font-medium text-text">
            Dias da semana ativos
          </legend>
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7 sm:gap-1">
            {DIAS_DA_SEMANA.map((dia) => {
              const selecionado = diasAtivos.includes(dia.valor);
              return (
                <button
                  key={dia.valor}
                  type="button"
                  role="checkbox"
                  aria-checked={selecionado}
                  aria-label={dia.nome}
                  title={dia.nome}
                  onClick={() => alternarDiaAtivo(dia.valor)}
                  className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-row border text-xs font-medium transition-colors ${
                    selecionado
                      ? 'border-btn-primary-bg bg-btn-primary-bg text-btn-primary-text'
                      : 'border-border bg-canvas text-text-2 hover:bg-fill-subtle hover:text-text'
                  }`}
                >
                  <span aria-hidden="true">{dia.sigla}</span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-text-2">
            As tarefas serão distribuídas apenas nos dias marcados até o prazo.
          </p>
        </fieldset>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="objetivo-recompensa"
            className="text-sm font-medium text-text"
          >
            Recompensa (opcional)
          </label>
          <input
            id="objetivo-recompensa"
            type="text"
            value={recompensa}
            onChange={(e) => setRecompensa(e.target.value)}
            placeholder="Quando eu terminar, eu..."
            className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text placeholder:text-text-3"
          />
          <p className="text-xs text-text-2">
            Aparece na celebração ao concluir este objetivo ou meta.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="objetivo-link"
            className="text-sm font-medium text-text"
          >
            Link (opcional)
          </label>
          <input
            id="objetivo-link"
            type="url"
            value={link}
            onChange={(e) => {
              setLink(e.target.value);
              setErro(null);
            }}
            placeholder="https://..."
            className="min-h-[44px] w-full min-w-0 rounded-row border-[length:var(--hairline)] border-border bg-canvas px-3.5 text-sm text-text placeholder:text-text-3"
          />
          <p className="text-xs text-text-2">
            Opcional: link do curso, repositório ou página deste objetivo.
          </p>
        </div>

        <SeletorIconeObjetivo
          idInput="objetivo-icone"
          iconeDataUrl={iconeDataUrl}
          corCategoria={corEfetivaPreview}
          aoAlterar={(novoIcone) => {
            setIconeDataUrl(novoIcone);
            setErro(null);
          }}
          processarArquivo={processarIcone}
        />

        {erro && (
          <p
            role="alert"
            className="rounded-row border border-late-border bg-late-bg px-3.5 py-2.5 text-xs font-medium text-late-text"
          >
            {erro}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-end gap-2.5 pt-2">
          <BotaoFecharPainel className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill border-[length:var(--hairline)] border-border bg-surface px-4 text-sm font-medium text-text transition-colors hover:bg-fill-subtle">
            Cancelar
          </BotaoFecharPainel>
          <button
            type="submit"
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-pill bg-btn-primary-bg px-5 text-sm font-medium text-btn-primary-text transition-opacity hover:opacity-90"
          >
            Criar objetivo
          </button>
        </div>
      </form>
    </PainelLateral>
  );
}
