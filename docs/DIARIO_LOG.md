# Diário da IA — registro histórico (arquivado)

> **Arquivo histórico (encerrado):** este registro cobriu a atividade inicial v1 (marcos M1–M4). O projeto evolui agora como software de uso contínuo, sem novas entradas neste arquivo nem registro de erros da IA nos PRs.

*(Instruções originais da atividade preservadas abaixo para referência histórica.)*

Atualize a cada sessão, sem deixar para o último dia. O Diário final é um PDF de 1 página, escrito com as suas palavras, com os campos do modelo oficial: nome, problema que escolhi, meu melhor prompt (cópia exata), por que funcionou, onde a IA errou, como percebi, como corrigi, o que faria diferente e o que aprendi.

Os PRs marcados com `erro-da-ia` e a seção "Onde a IA errou" de cada PR são a fonte mais rápida para preencher o Diário. Com o ticket T24 pronto, o app também exporta em markdown o registro dos blocos delegados (briefing, agente, link, erro da IA e quem fez), pronto para colar aqui.

## Modelo de entrada

```markdown
## AAAA-MM-DD — ticket T00 (PR #00)
- Trilho: IA (agente: ____) | Mão | Misto
- IA usada e como (agente local, Jules, Copilot, chat):
- O que pedi:
- O que fiz com a resposta (aceitei, ajustei, descartei e por quê):
- Erro ou dúvida da IA (o que sugeriu, como percebi, como corrigi):
- Candidato a "melhor prompt" (copiar exatamente):
- Perguntas de entendimento: acertei / faltou:
- Horas gastas:
```

## Registros

### Resumo de horas até o M1 (para o checkpoint de 30/11)
- **M1 completo** (planejamento `/grill-me` + Spec `#1` + tickets, `T01`, Direção visual v1 e `T02`): **~6 h** *(estimativa inicial: 8 a 10 h — dentro da folga do checkpoint de 30/11)*.

---

## 2026-11-26 — Planejamento (`/grill-me`, Spec `#1` e quebra de tickets `#2`–`#17`)
- Trilho: Misto
- IA usada e como (agente local, Jules, Copilot, chat): Antigravity (agente local) com fluxo `/grill-me` → `/to-spec` → `/to-tickets`
- O que pedi: Interrogar o `PLANNING.md` antes de congelar o escopo, publicar o Spec `#1` e gerar as issues dos slices verticais no GitHub.
- O que fiz com a resposta (aceitei, ajustei, descartei e por quê): Ajustei o escopo da v1 em relação ao `PLANNING.md` original — adotei TypeScript (`strict: true`), defini vocabulário único (**Meta / Objetivo / Tarefa**) e cortei o timer Pomodoro e os condicionais/extensão de IA para a v2 para caber com folga no prazo de 06/12.
- Erro ou dúvida da IA (o que sugeriu, como percebi, como corrigi): Sem erro de código (fase de especificação e alinhamento de escopo).
- Candidato a "melhor prompt" (copiar exatamente): `(a definir)`
- Perguntas de entendimento: N/A (especificação)
- Horas gastas: incluído nas ~6 h totais do M1

## 2026-11-27 — ticket T01 (PR #18)
- Trilho: Misto
- IA usada e como (agente local, Jules, Copilot, chat): Antigravity (agente local), em par com TDD
- O que pedi: Implementar a fundação verificável do `#2 [T01]` em TypeScript (`strict: true`) com Vite, React, Tailwind CSS v4, `HashRouter`, `@xyflow/react`, Vitest (`jsdom` + polyfill de `ResizeObserver`), ESLint, CI e `src/config/ambiente.ts` validando as variáveis `VITE_*` do núcleo v1.
- O que fiz com a resposta (aceitei, ajustei, descartei e por quê): Aprovei o plano e os pontos de teste, acompanhei os ciclos Red → Green → Refactor, revisei os arquivos e fiz o merge na `main` com CI verde.
- Erro ou dúvida da IA (o que sugeriu, como percebi, como corrigi): Na primeira execução de `tsc -b`, `src/config/ambiente.ts` falhou com `TS2559` (`ImportMetaEnv` sem propriedades em comum com `EnvEntrada`) porque a IA não declarou as variáveis `VITE_*` em `ImportMetaEnv`. O próprio `tsc -b` pegou o erro; corrigimos estendendo `ImportMetaEnv` em `src/vite-env.d.ts` (padrão oficial do Vite), sem usar `as` ou `any`.
- Candidato a "melhor prompt" (copiar exatamente): `(a definir)`
- Perguntas de entendimento: acertei a maioria; na que errei, fui consultar o porquê para entender.
- Horas gastas: incluído nas ~6 h totais do M1

## 2026-11-27 — Direção visual v1 (PR #19)
- Trilho: Misto
- IA usada e como (agente local, Jules, Copilot, chat): Antigravity (agente local)
- O que pedi: Aplicar a direção visual neutra inspirada no Maestri antes do `T02`: tokens claro/escuro em `src/index.css`, contraste WCAG AA, fonte `Inter`, ícones `lucide-react` e contrato em `docs/DESIGN.md`, sem alterar lógica nem modelo de dados.
- O que fiz com a resposta (aceitei, ajustei, descartei e por quê): Defini as decisões visuais (tipografia, ícones, contraste AA e tema claro/escuro automático), conferi o build/CSS gerado e fiz o merge antes de iniciar o `T02`.
- Erro ou dúvida da IA (o que sugeriu, como percebi, como corrigi): Na primeira versão de `src/index.css`, a IA declarou `--radius-card`, `--radius-row` e `--radius-pill` em `:root` e remapeou os mesmos nomes em `@theme inline` (`--radius-card: var(--radius-card)`), gerando uma autorreferência circular no Tailwind CSS v4 (o que invalidaria a variável e renderizaria cantos com `0px`). Percebemos inspecionando o CSS compilado em `dist/assets/` antes do commit; corrigimos movendo esses raios para um bloco `@theme` simples.
- Candidato a "melhor prompt" (copiar exatamente): `(a definir)`
- Perguntas de entendimento: acertei a maioria; na que errei, fui consultar o porquê para entender.
- Horas gastas: incluído nas ~6 h totais do M1

## 2026-11-27 — ticket T02 (PR #20)
- Trilho: Misto
- IA usada e como (agente local, Jules, Copilot, chat): Antigravity (agente local), em par com TDD
- O que pedi: Implementar o tracer bullet `#3 [T02]` de ponta a ponta no Mapa em canvas (`@xyflow/react`): domínio puro (`datas`, `distribuicao`, `tarefas`, `progresso`, `mapa`), persistência versionada (`versao: 1`), estado unidirecional e tela do Mapa com criação de objetivo, conclusão de tarefa em 1 clique, arraste persistido e botão **Organizar por dia**.
- O que fiz com a resposta (aceitei, ajustei, descartei e por quê): Conduzi em par, aprovei os seams de teste, decidi a formatação de datas na tela como `DD/MM/YYYY` (mantendo `'YYYY-MM-DD'` no domínio/armazenamento), fiz QA manual no navegador e anotei ideias extras para a v2 em vez de inflar o escopo.
- Erro ou dúvida da IA (o que sugeriu, como percebi, como corrigi): (1) No teste de fluxo em `jsdom`, `userEvent.click` em um nó do `@xyflow/react` quebrou no `d3-drag` com `Cannot read properties of null (reading 'document')`; a primeira tentativa da IA (patch em `UIEvent.prototype.view`) falhou porque o `user-event` sobrescreve `view` com `null` na instância — corrigimos inspecionando o código do `user-event` e usando `fireEvent.click`. (2) Também tentou afirmar `.react-flow__edge` no DOM do `jsdom` (onde handles têm dimensão 0 e não renderizam SVG); movemos a verificação das arestas derivadas para `adaptadorMapa.test.ts` + QA manual.
- Candidato a "melhor prompt" (copiar exatamente): `(a definir)`
- Perguntas de entendimento: acertei a maioria; na que errei, fui consultar o porquê para entender.
- Horas gastas: incluído nas ~6 h totais do M1

---

### M2 — Núcleo do plano, canvas e execução (28/11 a 30/11)

## 2026-11-28 — tickets T03, T04, T07 e T08 + fix de teclado (PRs #22, #23, #24, #25 e #26)
- Trilho: Misto (agente local em par com TDD + QA manual por PR)
- IA usada e como (agente local, Jules, Copilot, chat): Antigravity (agente local), um ticket por sessão com `/tdd`, CI verde e 3 perguntas de entendimento por PR
- O que pedi:
  - `#6 [T07]` (PR `#22`): navegação enxuta (`Mapa`, `Hoje`, `Ajustes`) e tela **Hoje** com conclusão direta em 1 clique.
  - `#5 [T04]` (PR `#23`): intervalo de unidades (ex.: capítulos 4 a 27), tarefas por unidade e modo livre.
  - `#4 [T03]` (PR `#24`): seleção de dias ativos da semana e divisão justa do resto na distribuição até o prazo.
  - `#8 [T08]` (PR `#25`): painel de gerenciamento de objetivos no Mapa (editar, pausar, concluir, excluir com confirmação).
  - PR `#26`: correção dedicada de navegação por teclado, tecla `Escape` e retorno de foco nos painéis laterais do Mapa.
- O que fiz com a resposta (aceitei, ajustei, descartei e por quê): Mantive os testes com exemplos de resposta conhecida (ex.: 24 capítulos em 12 dias = 2/dia; divisão do resto nos primeiros dias), testei no navegador e abri um PR focado (`#26`) quando notei atrito de teclado/foco entre `PainelObjetivo`, `PainelTarefa` e `FormularioObjetivo`.
- Erro ou dúvida da IA (o que sugeriu, como percebi, como corrigi): Nos primeiros painéis laterais do Mapa (`PainelObjetivo`, `PainelTarefa`, `FormularioObjetivo`), o comportamento de `Escape` e de foco pelo teclado ficou inconsistente entre um painel e outro. Percebi testando a navegação por teclado no navegador; corrigimos isoladamente no PR `#26` e, mais tarde, consolidamos de vez no módulo profundo `PainelLateral` durante a rodada de arquitetura (`T15`, PR `#38`).
- Candidato a "melhor prompt" (copiar exatamente):
  `"/tdd implemente a issue #N (leia com gh issue view N). Siga o AGENTS.md. Antes de implementar, proponha o plano e os pontos de teste e espere meu OK. No final, liste só os arquivos alterados e escreva 3 perguntas para eu responder."`
- Perguntas de entendimento: respondidas nos PRs antes de cada merge.

## 2026-11-30 — tickets T06, T26 e seleção múltipla no Mapa (PRs #27, #28 e #30)
- Trilho: Misto
- IA usada e como (agente local, Jules, Copilot, chat): Antigravity (agente local), com TDD
- O que pedi:
  - `#7 [T06]` (PR `#27`): replanejamento de atrasos sem punição e botão **Distribuir** reutilizando a mesma função pura `replanejar` tanto no **Hoje** quanto no **Mapa** (DRY de conhecimento).
  - `#9 [T26]` (PR `#28`): criação de tarefas livres no canvas e conexão/desconexão entre tarefas e objetivos por arraste e por formulário acessível.
  - `#29` (PR `#30`): seleção múltipla no Mapa com ações em lote (`PainelSelecaoLote`).
- O que fiz com a resposta (aceitei, ajustei, descartei e por quê): Validei no canvas que arrastar para conectar, desligar aresta e trocar objetivo pelo painel refletem na mesma fonte única de dados, sem vazar objetos do `@xyflow/react` para o domínio ou para o `localStorage`.
- Erro ou dúvida da IA (o que sugeriu, como percebi, como corrigi): Sem desvios graves fora do ciclo normal de TDD; os testes de domínio garantiram que `replanejar` preserva tarefas já concluídas e redistribui só pendências.
- Perguntas de entendimento: respondidas nos PRs antes de cada merge.

---

### M3 — Hierarquia, prioridade, recompensas e arquitetura (01/12 a 02/12)

## 2026-12-01 — tickets T30 e T29 (PRs #31 e #35)
- Trilho: Misto
- IA usada e como (agente local, Jules, Copilot, chat): Antigravity (agente local), com TDD
- O que pedi:
  - `#10 [T30]` (PR `#31`): motor puro de prioridade (`urgencia`, `pontuar`, `alocarTarefasDoDia`), sugestão de *Próxima melhor tarefa* com motivo em 1 frase e aviso de sobrecarga contra a capacidade diária configurada.
  - `#11 [T29]` (PR `#35`): hierarquia **Metas → Objetivos → Tarefas**, `progressoAgregado`, `contribuicaoDaTarefa`, bloqueio de ciclos (`podeSerFilho`) e painel de **Resumo** global no Mapa.
- O que fiz com a resposta (aceitei, ajustei, descartei e por quê): Conferi cada regra com tabelas de exemplos de resposta conhecida (ex.: ritmo vs. capacidade para `baixa`/`media`/`alta`/`critica`, bloqueio de ciclo ao ligar meta em objetivo filho, e percentuais sempre derivados, nunca salvos no JSON).
- Erro ou dúvida da IA (o que sugeriu, como percebi, como corrigi): O núcleo de domínio passou limpo no TDD; posteriormente, no uso real do app, percebi atrito textual entre a escala numérica `1 a 5` e a urgência — o que gerou os ajustes de produto nas issues `#46` e `#51`.
- Perguntas de entendimento: respondidas nos PRs antes de cada merge.

## 2026-12-02 — ticket T31, rodada de arquitetura T15 e ajustes de usabilidade (PRs #36, #38 e #39)
- Trilho: Misto
- IA usada e como (agente local, Jules, Copilot, chat): Antigravity (agente local) com `/tdd` e `/improve-codebase-architecture`
- O que pedi:
  - `#12 [T31]` (PR `#36`): recompensas sem streaks (`marcosAtingidos` em 25/50/75/100%, `resumoDaConquista`, histórico de conquistas e celebração disparada só em transições, respeitando `prefers-reduced-motion`).
  - `#13 [T15]` (PR `#38`): rodada de revisão arquitetural orientada a módulos profundos, DRY e pureza — pedir a lista completa de oportunidades antes de alterar qualquer arquivo e escolher 3 melhorias concretas.
  - `#32` (PR `#39`): renomear "De antes" para "Atrasada", adicionar exclusão de tarefa no `PainelTarefa` e botão `+` ao lado da última tarefa.
- O que fiz com a resposta (aceitei, ajustei, descartei e por quê): Na rodada `T15`, escolhi exatamente 3 refatorações de alto retorno sem alterar comportamento: (1) extrair o módulo profundo `PainelLateral` (unificando shell, foco e `Escape` nos 5 painéis); (2) criar a máquina de estado pura `mapaUi.ts` eliminando combinações de estados impossíveis em `Mapa.tsx`; (3) consolidar DRY de conhecimento no reducer/domínio (`src/estado/feedback.ts`, `datas.ts`, `hierarquia.ts`, `mapa.ts`).
- Erro ou dúvida da IA (o que sugeriu, como percebi, como corrigi): No PR `#36`, o `aria-label` do `AnelDeProgresso` ficou desalinhado nos testes de marco (`25%`); ajustado durante o ciclo TDD. Na rodada `T15`, pedir a lista de oportunidades antes de codar evitou refatoração excessiva ou abstrações especulativas.
- Candidato a "melhor prompt" (copiar exatamente):
  `"/improve-codebase-architecture — mostre primeiro a lista completa de oportunidades de simplificação e módulos profundos antes de mudar qualquer arquivo, para escolhermos no máximo 3."`
- Perguntas de entendimento: respondidas nos PRs antes de cada merge.

---

### M4 — Polimento, acessibilidade, publicação e entrega (03/12 a 05/12)

## 2026-12-03 a 2026-12-04 — organização no Mapa, conclusão em cascata, T17 e recolher subárvores (PRs #41, #42, #43, #44 e #45)
- Trilho: Misto
- IA usada e como (agente local, Jules, Copilot, chat): Antigravity (agente local), com TDD e QA manual no navegador (desktop + viewport `380×740`)
- O que pedi:
  - `#33` (PR `#41`) e PR `#43`: organizar tarefas e objetivos por direção no Mapa, roteamento de arestas nos 4 lados e refino da celebração.
  - `#40` (PR `#42`): concluir tarefas pendentes e filhos ativos automaticamente ao concluir objetivo/meta.
  - `#15 [T17]` (PR `#44`): passada completa de qualidade, contraste WCAG AA, navegação por teclado, `prefers-reduced-motion`, controles de zoom em português, alvos de 44×44px e layout responsivo em `380px`.
  - `#34` (PR `#45`): recolher e expandir tarefas e subárvores no Mapa persistindo em `estado.mapa.recolhidos`.
- O que fiz com a resposta (aceitei, ajustei, descartei e por quê): Testei tudo visualmente em `380×740` e no desktop. No PR `#45`, iterei também na animação direcional e na ancoragem dos handles para evitar deslocamento visual das arestas ao expandir.
- Erro ou dúvida da IA (o que sugeriu, como percebi, como corrigi):
  - **PR `#44` (`T17`, acessibilidade/380px):** (1) Na primeira versão do estado vazio do Mapa em `380px` (`pt-48`), o cartão desceu demais e cobriu o botão `+` (`Aproximar zoom`); percebi no QA real no navegador em `380×740` e corrigimos balanceando `pt-44 pb-40 sm:p-6 sm:pt-20`. (2) Na tela `Ajustes` em `380×740`, apareceram duas barras de rolagem verticais porque o `<label>` em volta de `<input className="sr-only">` não tinha `relative` (fazendo o input absoluto estender o documento) e `html, body, #root` não tinha `overflow: hidden`; corrigimos ambos e revalidamos no navegador. (3) As regras CSS `.react-flow__controls-button` do pacote `@xyflow/react` venciam `@layer base`; movemos as sobrescritas (`44x44px` e `svg.lucide { fill: none }`) para fora de `@layer base`.
  - **PR `#45` (`#34`, recolher nós no Mapa):** (1) `removerRecolhidos` retornava `undefined` ao esvaziar a lista, disparando o valor default `recolhidos = mapaAtual.recolhidos` em `comMapaAtualizado` e impedindo limpar o último item recolhido — pego no TDD e corrigido retornando `[]`. (2) `<span className="sr-only"> tarefas</span>` dentro do botão em `NoObjetivo` colava o texto sem espaço no nome acessível (`"Mostrar 2tarefas"`) — corrigido com `aria-label` explícito.
- Perguntas de entendimento: respondidas nos PRs antes de cada merge.

## 2026-12-04 a 2026-12-05 — prioridade unificada, links/ícones, clareza na tela Hoje e publicação na Vercel (PRs #47, #48, #49, #50, #52 e #16)
- Trilho: Misto (implementação com agente local) + Mão (`#16` publicação na Vercel e QA em desktop/celular)
- IA usada e como (agente local, Jules, Copilot, chat): Antigravity (agente local)
- O que pedi:
  - `#46` (PR `#47`): unificar prioridade para `Baixa / Média / Alta` em Metas, Objetivos e Tarefas (migrando automaticamente o formato legado `importancia: 1–5` em `versao: 1`).
  - `#37` (PR `#48`) e PR `#50`: adicionar links externos validados (`http://`/`https://`, bloqueando `javascript:`/`data:`) e upload opcional de ícone comprimido no cliente (96×96, limite 32 KB em `localStorage`, com aviso de cota e opção "Sem ícone").
  - PR `#49` e `#51` (PR `#52`): permitir editar data planejada da tarefa, melhorar os selos de prazo (`Prazo folgado` / `No ritmo` / `Prazo apertado` / `Prazo vencido`) e nomear objetivo e meta na frase de contribuição.
  - `#16 [T18]`: publicar na Vercel (`https://bits-planning.vercel.app`) com as variáveis públicas `VITE_*` configuradas apenas no painel da Vercel e validar persistência no desktop e no celular.
- O que fiz com a resposta (aceitei, ajustei, descartei e por quê): Fiz QA real dos fluxos no navegador e na URL publicada da Vercel; ajustei textos de selos que causavam tensão visual (`Prioridade alta` junto de `Urgência baixa` → selos claros de prazo).
- Erro ou dúvida da IA (o que sugeriu, como percebi, como corrigi):
  - **PR `#47` (`#46`):** voltou a usar `user.click` em nó do `@xyflow/react` em `Mapa.test.tsx`, disparando o erro conhecido do `d3-drag` (`Cannot read properties of null (reading 'document')`); corrigido trocando para `fireEvent.click`.
  - **PR `#48` (`#37`):** (1) Chamou `setErroArmazenamento` sincronamente dentro de `useEffect` em `AppContext.tsx` — pego pelo ESLint (`react-hooks/set-state-in-effect`) e corrigido com `queueMicrotask` + cancelamento no cleanup. (2) Nos testes de `PainelObjetivo` e `PainelTarefa`, `getByLabelText(/Link/i)` deu match duplicado com o `aria-label` do atalho externo (`Abrir link de ...`); corrigido para `/^Link \(opcional\)$/i`.
- Perguntas de entendimento: respondidas nos PRs antes de cada merge.

---

### Observação sobre `#14 [T16] Teste com outra pessoa`
- O teste de usabilidade com outra pessoa sem explicação prévia ficou planejado para ocorrer antes do pitch (10/12/2026), com registro de achados e eventuais ajustes registrados aqui logo após a sessão.

