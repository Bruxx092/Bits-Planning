# Revisão e entrega de PR — Bits Planning

Fonte única para o portão de qualidade pré-PR, preenchimento do pull request e encerramento da sessão.

## 1. Critérios de conclusão antes de abrir o PR

Considere a tarefa pronta para PR somente quando **todos** os itens abaixo forem verificáveis:

1. **Contrato da issue cumprido:** cada critério de aceite e exemplo de resposta conhecida está coberto por testes automatizados (ciclo Red → Green confirmado).
2. **Checks locais verdes após a última edição:**
   - `npm test` (ou `npm.cmd test` no PowerShell)
   - `npm run lint`
   - `npm run build` (`tsc -b && vite build`)
3. **Validação pré-PR concluída:** execute `.agents/skills/validacao-pre-pr/SKILL.md` em paralelo (Spec + Padrões por padrão; QA no navegador apenas quando o Pedro solicitar — em tickets de alto risco visual/mobile, pergunte a ele se deseja incluir o `browser`) sem bloqueadores abertos.
4. **Higiene do diff:** apenas arquivos do escopo da issue foram versionados (mantenha artefatos locais não rastreados fora do commit) e nenhuma dependência nova entrou sem aprovação.

## 2. Abertura do pull request

- Use `.github/pull_request_template.md` como estrutura do corpo do PR e inclua `Closes #<n>`.
- Prefira commits pequenos em português no imperativo (`feat:`, `fix:`, `test:`, `refactor:`, `docs:`).
- **3 perguntas para o Pedro:** formule exatamente 3 perguntas objetivas sobre invariantes, trade-offs ou decisões reais do diff entregue (evite perguntas triviais de sintaxe). O objetivo é manter o entendimento humano antes do merge.
- **Merge:** nunca faça merge nem push direto na `main`; aguarde a revisão e o merge (sem squash) feitos pelo Pedro.

## 3. Encerramento da sessão

Entregue ao Pedro um resumo final enxuto contendo:
1. Link do PR e lista curta dos arquivos alterados com o porquê.
2. Resultado dos checks (`test`, `lint`, `build`) e da validação pré-PR (com QA no navegador apenas quando solicitado).
3. Roteiro curto do que testar à mão e eventuais riscos ou itens deixados fora do escopo.
4. Lembrete para limpar o contexto (nova sessão / `/clear`) antes do próximo ticket.
