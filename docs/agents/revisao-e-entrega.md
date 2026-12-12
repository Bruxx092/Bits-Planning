# Revisão, PR e Diário da IA — Bits Planning

Fonte única para o portão de qualidade pré-PR, preenchimento do pull request e atualização de `docs/DIARIO_LOG.md`.

## 1. Critérios de conclusão antes de abrir o PR

Considere a tarefa pronta para PR somente quando **todos** os itens abaixo forem verificáveis:

1. **Contrato da issue cumprido:** cada critério de aceite e exemplo de resposta conhecida está coberto por testes automatizados (ciclo Red → Green confirmado).
2. **Checks locais verdes após a última edição:**
   - `npm test` (ou `npm.cmd test` no PowerShell)
   - `npm run lint`
   - `npm run build` (`tsc -b && vite build`)
3. **Validação pré-PR concluída:** execute `.agents/skills/validacao-pre-pr/SKILL.md` em paralelo (Spec + Padrões por padrão; QA no navegador apenas quando o Pedro solicitar — em tickets de alto risco visual/mobile, pergunte a ele se deseja incluir o `browser`) sem bloqueadores abertos.
4. **Higiene do diff:** apenas arquivos do escopo da issue foram versionados (mantenha artefatos locais não rastreados, como `DIARIO_DA_IA.pdf`, fora do commit) e nenhuma dependência nova entrou sem aprovação.

## 2. Abertura do pull request

- Use `.github/pull_request_template.md` como estrutura do corpo do PR e inclua `Closes #<n>`.
- Prefira commits pequenos em português no imperativo (`feat:`, `fix:`, `test:`, `refactor:`, `docs:`).
- **3 perguntas para o Pedro:** formule exatamente 3 perguntas objetivas sobre invariantes, trade-offs ou decisões reais do diff entregue (evite perguntas triviais de sintaxe). O objetivo é manter o entendimento humano antes do merge.
- **Onde a IA errou:** registre honestamente qualquer falha percebida e corrigida durante a implementação ou validação (ou, se não houve erro, o que foi conferido criticamente).
- **Merge:** nunca faça merge nem push direto na `main`; aguarde a revisão e o merge (sem squash) feitos pelo Pedro.

## 3. Rotina do Diário da IA (`docs/DIARIO_LOG.md`)

Atualize `docs/DIARIO_LOG.md` ao encerrar um marco, após uma sessão com erro relevante da IA ou quando o Pedro pedir:

1. **Formato da entrada:**
   - **Data e referência:** data local + issue/PR(s) cobertos.
   - **Trilho e orquestração:** quem implementou (mão / IA / misto) e quais agentes/workflows foram acionados.
   - **Prompt ou decisão que funcionou bem:** o que gerou maior clareza ou evitou retrabalho.
   - **Erro da IA (quando houver):** o que errou, como foi detectado (teste, lint, navegador ou revisão) e como foi corrigido.
   - **Aprendizado prático:** ajuste concreto de processo ou código levado para os próximos tickets.
2. **Critério de conclusão do registro:** cada fato registrado corresponde a commits, PRs ou falhas reais verificáveis no histórico, sem duplicar a documentação do `README.md`.

## 4. Encerramento da sessão

Entregue ao Pedro um resumo final enxuto contendo:
1. Link do PR e lista curta dos arquivos alterados com o porquê.
2. Resultado dos checks (`test`, `lint`, `build`) e da validação pré-PR (com QA no navegador apenas quando solicitado).
3. Roteiro curto do que testar à mão e eventuais riscos ou itens deixados fora do escopo.
4. Lembrete para limpar o contexto (nova sessão / `/clear`) antes do próximo ticket.
