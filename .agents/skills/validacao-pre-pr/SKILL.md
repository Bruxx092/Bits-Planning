---
name: validacao-pre-pr
description: >-
  Validação pré-PR em paralelo para o Bits Planning: executa revisão contra a
  issue/spec e revisão de padrões/arquitetura por padrão, incluindo QA visual e
  funcional no navegador (desktop e mobile 380px) apenas quando o usuário pedir
  explicitamente. Use antes de abrir um PR ou quando o usuário pedir validação
  pré-PR.
---

# Validação pré-PR em paralelo — Bits Planning

Executa as frentes independentes aplicáveis em paralelo antes da abertura do PR para detectar lacunas de requisito e violações de arquitetura — e, quando solicitado explicitamente pelo Pedro, regressões visuais no navegador em desktop e mobile (`380px`).

## Pré-condição

Antes de disparar as frentes paralelas, garanta no workspace atual:
1. `npm test`, `npm run lint` e `npm run build` verdes após a última alteração.
2. Diff identificável contra a `main` (`git diff main...HEAD --stat` e `git status`).
3. Texto da issue/spec em mãos (se o subagente `research` não puder consultar o GitHub diretamente, cole os critérios de aceite no prompt da Frente A).

## Passos

Dispare as frentes aplicáveis **em paralelo no mesmo turno**:

### Frente A — Revisão contra a issue/spec (`research`)
- **Role:** `Spec Reviewer`
- **Escopo:** comparar o diff contra `main` com todos os critérios de aceite da issue, exemplos de resposta conhecida, itens "Fora do escopo" e casos de borda.
- **Saída exigida:** lista objetiva por critério (`Atendido` / `Parcial` / `Ausente`) + lista de achados classificados como `Bloqueador`, `Melhoria` ou `Fora do escopo` com arquivo e linha.

### Frente B — Revisão de padrões e arquitetura (`research`)
- **Role:** `Standards Reviewer`
- **Escopo:** auditar os arquivos alterados contra `AGENTS.md` e `docs/DESIGN.md`:
  - Domínio puro em `src/dominio/` (sem React, `@xyflow/react`, `localStorage`, `fetch`, `import.meta.env`, `Date.now()` ou `toISOString()` para data local).
  - Fronteiras respeitadas (`src/dados/armazenamento.ts`, `src/config/ambiente.ts`, `src/dominio/datas.ts`), DRY de conhecimento e ausência de flags duplicadas no JSON salvo.
  - UI sem hex hardcoded nos componentes (somente tokens de `src/index.css`), ícones `lucide-react` com `strokeWidth={1.5}`, alvos ≥ `44px`, operação por teclado/formulário e respeito a `prefers-reduced-motion`.
  - Testes focados em comportamento público, sem mocks de internals e sem dependências novas não aprovadas em `package.json`.
- **Saída exigida:** lista de violações classificadas como `Bloqueador` ou `Melhoria` com caminho e linha exata (ou `OK — sem violações`).

### Frente C — QA visual e funcional no navegador (`browser`, `Model: "flash"`) — sob demanda
- **Quando executar:** **somente quando o Pedro solicitar explicitamente** teste visual/funcional de UI no navegador. Por padrão (para economizar tokens), não inicie o dev server nem acione o subagente `browser`: registre `"Frente C dispensada: QA no navegador é sob demanda (não solicitado)"` e confie nos testes automatizados locais (`npm test`).
- **Alto risco visual/mobile:** se o ticket alterar significativamente layout, responsividade (`360–380px`) ou interações visuais complexas e o Pedro ainda não tiver se manifestado, **pergunte a ele** antes de concluir a validação se deseja rodar a Frente C no navegador ou seguir apenas com Frentes A, B e checks locais.
- **Preparo:** caso não haja preview URL da Vercel para validar, inicie o app localmente (`npm.cmd run dev` em daemon) e delegue a URL `http://localhost:<porta>` ao subagente `browser`.
- **Checklist no prompt do `browser`:**
  1. Validar o fluxo principal da issue em **desktop** (`~1280×800`).
  2. Redimensionar para **mobile (`380×740`)** e verificar nas telas tocadas (Mapa, Semana, Hoje, Ajustes e painéis abertos): ausência de overflow horizontal (`scrollWidth <= clientWidth`), botões/controles clicáveis sem sobreposição, leitura clara de textos/selos e uso real da feature.
  3. Conferir erros de console do navegador.
- **Verificação obrigatória:** valide as alegações da Frente C contra a mensagem `BROWSER_HOST_FACTS` antes de marcar o QA como concluído.

## Consolidação e critério de conclusão

1. Consolide as frentes em uma tabela única (`Frente`, `Status`, `Bloqueadores`, `Melhorias`).
2. **Se existir qualquer `Bloqueador`:** corrija no workspace principal, rode novamente `test`/`lint`/`build` e revalide apenas a(s) frente(s) afetada(s).
3. **Pronto para PR somente quando:**
   - `test`, `lint` e `build` passaram após a última correção;
   - Frente A e Frente B reportam **0 bloqueadores**;
   - Frente C reporta **0 bloqueadores** verificados por `BROWSER_HOST_FACTS` (quando solicitada explicitamente), ou foi registrada como dispensada por padrão sob demanda.
4. Use os achados relevantes (erros corrigidos, notas fora do escopo e decisões técnicas) para preencher o PR seguindo `docs/agents/revisao-e-entrega.md`.
