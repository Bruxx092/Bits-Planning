# Diário da IA — registro contínuo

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
