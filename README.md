# Proposta

**Qual é o problema?** Objetivos grandes (terminar um livro, avançar num projeto, fazer candidaturas) costumam ficar soltos: as tarefas do dia a dia não se ligam à meta maior, o progresso fica invisível e, sem saber o que merece atenção primeiro, é fácil procrastinar ou gastar energia no que importa menos.

**Para quem é?** Para estudantes e pessoas que conciliam faculdade, trabalho e estudos por conta própria e querem enxergar como cada tarefa diária contribui para objetivos maiores.

**Solução em uma frase.** Um gerenciador visual de metas com um **Mapa em canvas** no centro da interface onde **Metas → Objetivos → Tarefas** ficam conectados por linhas, com distribuição automática até o prazo, priorização diária explicada dentro da capacidade configurada e recompensas sem pressão.

**O que a primeira versão (v1) faz?**

1. **Mapa em canvas (tela inicial):** conecta metas, objetivos e tarefas por linhas, exibindo progresso agregado, tarefas restantes, ritmo necessário e quanto cada tarefa contribui para o objetivo e para a meta — permitindo criar, arrastar, conectar, recolher/expandir subárvores, organizar por dia ou por direção, adicionar links/ícones opcionais e distribuir tarefas, sempre com equivalente acessível por formulário e teclado.
2. **Plano automático:** cadastra objetivos por quantidade de tarefas, por intervalo de unidades (ex.: capítulos 4 a 27) ou em modo livre, escolhe prazo e dias ativos da semana e distribui automaticamente as tarefas até o prazo, com replanejamento de atrasos sem punição.
3. **Tela "Hoje" enxuta:** mostra apenas as tarefas planejadas para o dia (e eventuais atrasadas), com conclusão direta em 1 clique, edição de data planejada e conforto em telas de `380px`.
4. **Prioridade explicada:** combina a prioridade escolhida (`Baixa`, `Média` ou `Alta` em metas, objetivos e tarefas) com a urgência pelo prazo (ritmo necessário contra a capacidade diária configurada), destaca a *Próxima melhor tarefa* com o motivo em uma frase e avisa quando há sobrecarga.
5. **Recompensas sem streaks:** feedback positivo curto ao concluir tarefas, marcos (25%, 50% e 75%) e objetivos/metas, com histórico de conquistas e respeito a `prefers-reduced-motion`.

**Como a IA é usada neste projeto?** Para planejar (`/grill-me`, Spec `#1` e quebra em slices verticais), implementar tickets em par com TDD (Red → Green → Refactor), rodar revisão arquitetural (`/improve-codebase-architecture`) e testar regras de negócio com exemplos de resposta conhecida. Todo trabalho entra por pull request com CI verde, revisão manual e 3 perguntas de entendimento antes do merge. Erros da IA ficam registrados em [`docs/DIARIO_LOG.md`](docs/DIARIO_LOG.md) e nos PRs para o Diário da IA.

---

## Aplicação publicada

- **Produção (Vercel):** https://bits-planning.vercel.app

A aplicação é publicada como SPA estática na Vercel (origem própria para o `localStorage` e rotas via `HashRouter`: `#/`, `#/hoje` e `#/ajustes`), com as variáveis públicas definidas em [`.env.example`](.env.example) configuradas diretamente no painel da Vercel (`VITE_APP_BASE=/`, `VITE_STORAGE_KEY=bits-planning` e `VITE_LIMITE_DIARIO_TAREFAS_PADRAO=6`), sem alterar o código-fonte.

---

## Decisões de produto e arquitetura

- **Mapa em canvas derivado dos dados:** os nós e as arestas do `@xyflow/react` são derivados a partir do estado do domínio (`src/componentes/adaptadorMapa.ts`). Apenas as posições manuais e os IDs recolhidos são salvos à parte em `estado.mapa` — nenhum objeto proprietário do React Flow vaza para `src/dominio/`, `src/estado/` ou para o JSON salvo. Todo gesto no canvas tem equivalente acessível por formulário e teclado (`PainelLateral`).
- **Domínio puro, isolado e em TypeScript (`strict: true`):** toda regra de negócio vive em `src/dominio/` (`datas`, `distribuicao`, `tarefas`, `progresso`, `mapa`, `hierarquia`, `prioridade`, `conquistas`, `links`) como funções puras — sem React, sem `localStorage`, sem `import.meta.env` e sem relógio implícito. Datas usam strings locais `'YYYY-MM-DD'` (nunca `toISOString()`). Percentuais e vínculos visuais são sempre derivados (DRY de conhecimento).
- **Fronteiras pequenas e reversíveis:** somente `src/dados/armazenamento.ts` toca o `localStorage` (com esquema versionado `versao: 1` e migrações seguras de dados antigos) e somente `src/config/ambiente.ts` lê e valida variáveis `VITE_*`. Na rodada de arquitetura (`T15`, PR `#38`), consolidamos a máquina de estado pura da UI do Mapa (`src/paginas/mapaUi.ts`) e o módulo profundo `PainelLateral`.
- **Sem timer Pomodoro na v1 (decisão intencional):** o Pomodoro 25/5 foi removido do escopo inicial durante o `/grill-me` (Spec `#1`) para concentrar a v1 no problema central — enxergar a ligação entre metas, objetivos e tarefas no Mapa, distribuir até o prazo e priorizar sem ruído.
- **Prioridade explicada sem imposição:** o motor de prioridade combina a prioridade definida pelo usuário (`Baixa` / `Média` / `Alta`) com a urgência calculada a partir do prazo e da capacidade diária configurada. O app sugere a *Próxima melhor tarefa* explicando o motivo e sinaliza sobrecarga, mas o usuário sempre escolhe o que fazer.
- **Recompensas sem streaks:** em vez de sequências de dias que zeram e geram culpa, o app celebra transições reais de progresso (tarefas, marcos de 25%/50%/75% e conclusão de objetivos/metas), mantém histórico de conquistas e respeita `prefers-reduced-motion` (sem som nem notificações).

---

## Como rodar localmente

Requisitos: Node.js 22+ e npm.

```bash
npm ci
cp .env.example .env.local # opcional: ajuste VITE_STORAGE_KEY ou limite padrão
npm run dev
```

Variáveis públicas documentadas em [`.env.example`](.env.example):

- `VITE_APP_BASE`: caminho base do build (padrão `/`)
- `VITE_STORAGE_KEY`: chave usada no `localStorage` (padrão `bits-planning`)
- `VITE_LIMITE_DIARIO_TAREFAS_PADRAO`: capacidade diária padrão de tarefas (padrão `6`)

Comandos de verificação:

```bash
npm run lint   # ESLint
npm test       # Vitest (execução única)
npm run build  # checagem de tipos (tsc -b) + build de produção
```

---

## Limitações conhecidas e próximos passos

- **Armazenamento 100% local:** os dados ficam apenas no `localStorage` do navegador/dispositivo atual (sem login nem sincronização em nuvem na v1). Ícones personalizados passam por recorte/compressão local (96×96, limite de 32 KB) com aviso caso a cota do navegador seja atingida.
- **Desktop-first no canvas:** o Mapa em canvas é otimizado para desktop; em telas estreitas (`380px`), a tela **Hoje**, os painéis laterais e os fluxos por formulário/teclado cobrem todo o uso diário.
- **Teste de usabilidade com outra pessoa (`#14`):** previsto para ser conduzido antes do pitch (10/12/2026), com registro dos achados e eventuais ajustes em [`docs/DIARIO_LOG.md`](docs/DIARIO_LOG.md).

## Roadmap v2 (fora da v1)

- Timer Pomodoro 25/5 e recordação ativa pós-bloco
- Estimativa em minutos/horas
- Tela **Amanhã** (planejamento na noite anterior) e revisões espaçadas
- Exportar e importar dados em JSON
- PWA instalável (uso offline dedicado)
- Extensão de delegação de tarefas técnicas para IA (briefing manual, API configurada pelo usuário com chave local e revisão obrigatória)
- Backend com autenticação e sincronização entre dispositivos
- Seletor manual de tema, notificações e sons opcionais

---

## Documentação do projeto

- [`AGENTS.md`](AGENTS.md) — regras de engenharia, arquitetura e entrega
- [`docs/DESIGN.md`](docs/DESIGN.md) — direção visual oficial (tokens semânticos, claro/escuro e acessibilidade)
- [`docs/PROCESSO.md`](docs/PROCESSO.md) — fluxo de trabalho com GitHub Issues, TDD e revisão humana
- [`docs/DIARIO_LOG.md`](docs/DIARIO_LOG.md) — registro contínuo do uso e dos erros da IA ao longo dos marcos M1–M4
