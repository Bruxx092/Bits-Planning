# Playbook de orquestração de agentes — Bits Planning

Guia operacional para decidir quando delegar, como coordenar agentes em paralelo e qual critério verifica a conclusão de cada etapa.

## 1. Matriz de decisão

| Cenário | Estratégia | Quando escolher | Critério de conclusão verificável |
|---|---|---|---|
| **Ajuste pontual (1–2 arquivos)** | Agente principal direto | Bug localizado, texto, ajuste pequeno de componente ou teste único | Teste Red → Green + `npm test`, `npm run lint` e `npm run build` verdes |
| **Exploração pesada de código/docs** | Subagente `research` | Mapear múltiplos módulos, cruzar docs ou localizar padrões antes de planejar | Resumo estruturado com caminhos e linhas relevantes (sem editar arquivos) |
| **Feature média/grande com frentes independentes** | Subagentes em paralelo | Trabalho separável com baixa colisão (ex.: domínio/testes + UI/componentes mobile e desktop) | Cada subagente fecha seu escopo com testes verdes; coordenador integra e valida o conjunto |
| **Validação pré-PR** | Frentes paralelas (`.agents/skills/validacao-pre-pr/SKILL.md`) | Antes de abrir qualquer PR de feature, fix ou mudança de UI | Zero bloqueadores em Spec e Padrões (e QA no navegador em desktop + `380px` quando solicitado pelo Pedro) |
| **Auditoria ou refatoração em lote** | `run_workflow` paralelo | Varredura sistemática de 4+ arquivos/telas (ex.: responsividade mobile, tokens CSS, acessibilidade) | Todos os alvos avaliados no schema JSON definido + relatório consolidado priorizado |
| **Deploy Vercel ou performance** | `deployment-expert` / `performance-optimizer` | Falha de build/deploy/preview na Vercel ou otimização de bundle/Core Web Vitals/canvas | Causa raiz comprovada e deploy ou métrica validada |

## 2. Frentes paralelas em features médias/grandes

Use paralelismo apenas quando as frentes tiverem **fronteira clara de arquivos** (por exemplo: Frente 1 em `src/dominio/` + `src/estado/` e Frente 2 em `src/componentes/` + `src/paginas/`):

1. **Alinhe o contrato antes de paralelizar:** defina tipos públicos ou assinaturas compartilhadas no coordenador (ou numa primeira etapa curta) para evitar retrabalho entre subagentes.
2. **Isole edições simultâneas:** lance subagentes editores com `workspace: "share"` (ou `"branch"` quando precisarem de isolamento completo de repositório). Leitores e revisores usam `workspace: "inherit"`.
3. **Briefing explícito:** informe a cada subagente (a) os arquivos que ele possui, (b) os arquivos fora do seu escopo, (c) o critério de conclusão verificável e (d) o formato de resposta esperado.
4. **Integração no coordenador:** após o retorno, integre os diffs no workspace principal, execute `npm test`, `npm run lint` e `npm run build` e dispare a validação pré-PR.

## 3. Validação pré-PR em paralelo

Antes de abrir o PR, siga o runbook completo em `.agents/skills/validacao-pre-pr/SKILL.md`, que coordena em paralelo:

- **Frente A — Spec & Critérios (`research`):** confere o diff contra os critérios de aceite da issue.
- **Frente B — Padrões & Arquitetura (`research`):** confere o diff contra `AGENTS.md` e `docs/DESIGN.md`.
- **Frente C — QA Visual & Funcional (`browser`, sob demanda):** executada **somente quando o Pedro solicitar explicitamente**, validando o app rodando localmente ou no preview da Vercel em desktop (`1280×800`) e mobile (`380×740`). Em tickets com alto risco visual/mobile, pergunte ao Pedro se ele quer acioná-la antes do PR.

## 4. Auditorias e refatorações em lote com `run_workflow`

Use `run_workflow` (leia a skill `run-workflow` antes de escrever o script) quando a orquestração envolver fan-out sobre muitos arquivos ou telas (ex.: auditar as 4 páginas e 6 painéis para usabilidade mobile em `380px`):

1. **Fase de descoberta (`phase("Discover")`):** liste os alvos exatos (páginas, componentes ou módulos).
2. **Fase paralela (`parallel`):** avalie cada alvo com `schema` JSON estrito, por exemplo:
   ```json
   {
     "type": "object",
     "properties": {
       "arquivo": { "type": "string" },
       "severidadeMaxima": { "type": "string", "enum": ["nenhuma", "baixa", "media", "alta"] },
       "achados": {
         "type": "array",
         "items": {
           "type": "object",
           "properties": {
             "local": { "type": "string" },
             "problema": { "type": "string" },
             "correcaoSugerida": { "type": "string" }
           },
           "required": ["local", "problema", "correcaoSugerida"]
         }
       }
     },
     "required": ["arquivo", "severidadeMaxima", "achados"]
   }
   ```
3. **Consolidação:** agregue os resultados no coordenador por prioridade (bloqueadores mobile/toque/overflow primeiro) antes de propor ou executar correções.
4. **Tier de modelo:** use `model="flash"` ou `"flash_lite"` para varreduras mecânicas em muitos arquivos, mantendo o modelo principal para síntese e decisões de design.

## 5. Acionando especialistas

- **`deployment-expert`:** acione diante de erros de build/preview na Vercel, configuração de variáveis `VITE_*` por ambiente, rotas ou promoção/rollback de deploy.
- **`performance-optimizer`:** acione quando houver lentidão no canvas `@xyflow/react`, alertas de tamanho de chunk no `vite build` (ex.: chunk > 500 kB) ou metas de Core Web Vitals/carregamento mobile.

## 6. Notas práticas do ambiente local (Windows / PowerShell 5.1)

- **Shell:** o terminal padrão é Windows PowerShell 5.1 — encadeie comandos com `;` e verifique `$LASTEXITCODE` (evite `&&`/`||`). Se a política de execução bloquear `npm.ps1`, use `npm.cmd` e `npx.cmd`.
- **QA no navegador (`browser`):** acione **somente quando o Pedro solicitar explicitamente**. Quando solicitado localmente, inicie o servidor Vite em daemon (`npm.cmd run dev`) e delegue a URL `http://localhost:<porta>` ao subagente `browser` (passando `Model: "flash"`). Valide sempre com a evidência de `BROWSER_HOST_FACTS`.
- **GitHub CLI (`gh`):** usado conforme `docs/agents/issue-tracker.md`; ao operar a partir de subagentes somente leitura sem acesso à rede, o coordenador coleta os dados da issue antes e passa o texto relevante no briefing.
