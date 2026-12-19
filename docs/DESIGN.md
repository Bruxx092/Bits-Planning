# Bits Planning — Direção visual (`DESIGN.md`)

Contrato visual oficial da v1 do **Bits Planning**. **Prevalece sobre a seção 8 do `PLANNING.md`** (paleta antiga névoa/petróleo/âmbar/musgo, raio de `8px` e partículas) em todos os tickets da v1 (`T02` em diante).

Vocabulário obrigatório em toda a UI: **Meta → Objetivo → Tarefa** (sem "bloco de 25 min" e sem Pomodoro na v1).

---

## 1. Intenção e princípios

Sensação de app nativo minimalista (referência: Maestri para macOS): **quase tudo é neutro, e a cor só aparece quando carrega significado.**

| Princípio | Regra prática |
|---|---|
| **Neutro primeiro** | A maior parte da interface continua neutra (canvas, superfícies dos cards, bordas, texto). A cor aparece de forma sutil e estrutural para diferenciar frentes de trabalho e estados sem poluir o olhar. |
| **Cor é significado** | Cada acento tem papel semântico fixo (estado ou categoria de Meta/Objetivo/Tag); nunca use cor livre ou decorativa sem contraste garantido. |
| **Botão primário neutro** | Fundo `--btn-primary-bg` e texto `--btn-primary-text` (preto no claro, branco no escuro). Azul não é cor de botão. |
| **Azul só para seleção e foco** | `--focus` + `--focus-halo` aparecem apenas no anel de foco por teclado e na seleção do item ativo no canvas. |
| **Pílula pastel** | Status usam pílulas arredondadas: fundo pastel quase branco (ou translúcido 16–18% no escuro), ícone fino na cor viva e texto na mesma família com contraste WCAG AA. Sem blocos sólidos coloridos. |
| **Bordas finas, sem sombra pesada** | Separação por bordas finas (`--hairline` em `--border`). Sombra usada apenas para anel de foco/seleção ou leve separação de controles flutuantes. |
| **Cantos grandes** | Cards (`16px`), linhas/tarefas (`14px`) e pílulas/botões primários (`999px`). |
| **Nunca só cor** | Todo status combina ícone + rótulo textual + cor (acessibilidade). |

---

## 2. Tokens de cor (definidos em `src/index.css`)

Todos os tokens vivem como CSS custom properties em `src/index.css` e são expostos ao Tailwind v4 via `@theme inline` (`bg-canvas`, `bg-surface`, `border-border`, `text-text`, `text-text-2`, `bg-btn-primary-bg`, `rounded-card`, etc.). **Nunca use valores hexadecimais hardcoded nos componentes.**

### Neutros

| Token | Papel | Claro | Escuro |
|---|---|---|---|
| `--canvas` | Fundo do canvas e página | `#FDFDFD` | `#18181A` |
| `--surface` | Cards, painéis e superfícies | `#FFFFFF` | `#222225` |
| `--border` | Bordas e grade do canvas | `#E5E5E5` | `#2F2F2F` |
| `--fill-subtle` | Chips neutros, trilho de progresso, hover | `#F0F0F0` | `#2A2A2D` |
| `--text` | Texto principal | `#1D1D1F` | `#F5F5F7` |
| `--text-2` | Texto secundário, datas, ícones neutros | `#737373` | `#A1A1A6` |
| `--text-3` | Apenas decorativo ou desabilitado *(nunca para texto informativo — contraste < 4,5:1)* | `#A1A1A1` | `#6E6E73` |
| `--btn-primary-bg` | Fundo do botão primário | `#1D1D1F` | `#F5F5F7` |
| `--btn-primary-text` | Texto do botão primário | `#FFFFFF` | `#1D1D1F` |
| `--focus` | Anel de seleção e foco (único uso de azul) | `#2263E5` | `#2777F9` |
| `--focus-halo` | Halo de 3px na seleção e foco | `#D9EAFE` | `rgba(39, 119, 249, 0.28)` |

### Acentos com significado

| Significado | Ticket | Fundo claro (`--*-bg`) | Fundo escuro (`--*-bg`) | Ícone/traço (`--*-icon`) | Texto claro (`--*-text`)* | Texto escuro (`--*-text`) |
|---|---|---|---|---|---|---|
| **Concluído** | `T02+` | `#F0FAF9` | `rgba(42, 184, 165, 0.16)` | `#2AB8A5` | `#117A6D` | `#3CC8B5` |
| **Prioridade** | `T30` | `#FEF8F0` | `rgba(242, 159, 38, 0.16)` | `#F29F26` | `#9A5B00` | `#F5AE45` |
| **Atrasado** | `T06` | `#FEF2F2` | `rgba(235, 69, 74, 0.16)` | `#EB454A` | `#D12F35` | `#F77479` |
| **IA** *(reservado)* | fora da v1 | `#F7F3FE` | `rgba(140, 91, 244, 0.18)` | `#8C5BF4` | `#6B3FD4` | `#A583F8` |

> \* `--done-text` (`#117A6D`) e `--priority-text` (`#9A5B00`) foram ajustados para garantir contraste **WCAG AA (≥ 4,5:1)** em pílulas de `12px` no modo claro.

### Paleta de categorias (`#72` — Metas/Objetivos e futuras Tags `#71`)

Paleta fechada de **8 cores curadas** (mais a opção **Neutro / sem cor**) definida em `src/index.css` com tokens `--cat-<cor>-bg`, `--cat-<cor>-icon`, `--cat-<cor>-text` e `--cat-<cor>-border`. Todas foram calibradas para não conflitar com `--focus` (seleção), `--done` (concluído), `--priority` (prioridade) e `--late` (atraso), garantindo contraste **WCAG AA** em claro e escuro (`>= 4,5:1` para texto; `>= 3,0:1` para ícones e traços):

| Cor (`CorCategoria`) | Rótulo | Fundo claro (`-bg`) | Fundo escuro (`-bg`) | Ícone/acento claro (`-icon`) | Ícone/acento escuro (`-icon`) | Texto claro (`-text`) | Texto escuro (`-text`) |
|---|---|---|---|---|---|---|---|
| `indigo` | Índigo | `#F1F2FE` | `rgba(92, 90, 230, 0.18)` | `#5C5AE6` | `#8184FA` | `#4341C4` | `#9EA2FF` |
| `violeta` | Violeta | `#F6F2FE` | `rgba(132, 84, 240, 0.18)` | `#8454F0` | `#A47EF8` | `#6938D6` | `#B898FF` |
| `rosa` | Rosa | `#FDF2F8` | `rgba(219, 63, 141, 0.18)` | `#DB3F8D` | `#EC62A7` | `#A82265` | `#F78ABF` |
| `coral` | Coral | `#FFF4EF` | `rgba(217, 93, 50, 0.18)` | `#D95D32` | `#EC7C52` | `#A83C17` | `#F79A76` |
| `amarelo` | Amarelo | `#FEF9E7` | `rgba(212, 158, 18, 0.18)` | `#B58100` | `#E5B22E` | `#7D5700` | `#F0C44D` |
| `esmeralda` | Esmeralda | `#EEFAF3` | `rgba(29, 151, 91, 0.18)` | `#1D975B` | `#35BA77` | `#136E41` | `#54D493` |
| `ciano` | Ciano | `#EDF9FC` | `rgba(14, 140, 176, 0.18)` | `#0E8CB0` | `#2EB0D6` | `#0A6985` | `#52C8EA` |
| `ardosia` | Ardósia | `#F2F5F8` | `rgba(88, 105, 128, 0.18)` | `#586980` | `#8699B3` | `#3F4E62` | `#A2B3CA` |

> Bordas (`--cat-<cor>-border`) usam a cor viva da família com `35%` de opacidade no modo claro e `32%` no modo escuro. **Nunca** adicione color picker livre nem valores hexadecimais hardcoded nos componentes.

### Tokens reservados (não criar funcionalidade na v1)

Os tokens abaixo existem apenas como reserva em `src/index.css` para evolução futura — **não adicione campos no modelo de dados nem funcionalidades para eles na v1**:

- `--ai-bg`, `--ai-icon`, `--ai-text` (extensão de IA — fora da v1).
- `--note` (`#FEF9C6`, texto sempre `#1D1D1F` — nota adesiva não faz parte da v1).

---

## 3. Tema, bordas e geometria

- **Claro e escuro:** segue automaticamente o sistema por padrão via `@media (prefers-color-scheme: dark)` e oferece seleção manual (`Automático`, `Claro` e `Escuro`) nos Ajustes via `:root[data-theme="light"]` / `:root[data-theme="dark"]` no CSS.
- **Raios:** `--radius-card: 16px`, `--radius-row: 14px`, `--radius-pill: 999px`.
- **Bordas (`--hairline`):** `1px` por padrão (para nitidez em telas Windows 1x/125% e legibilidade ao dar zoom out no canvas), afinando para `0.5px` em telas HiDPI (`@media (min-resolution: 2dppx)`). Dentro do canvas (`@xyflow/react`), mantenha `1px` nos nós para não sumir com zoom.

---

## 4. Tipografia e ícones

- **Tipografia:** `Inter` via `@fontsource/inter` (pesos `400`, `500`, `600`, `700`), com fallback `system-ui, -apple-system, sans-serif`.
  - Títulos em `font-semibold` (`600`) com `letter-spacing: -0.015em` (`tracking-tight`).
  - Números de contadores e percentuais com `font-variant-numeric: tabular-nums`.
  - Frases em caixa normal, sem rótulos em caixa-alta e sem emojis decorativos.
- **Ícones:** biblioteca única **`lucide-react`** (MIT), sempre com `strokeWidth={1.5}` (traço fino e pontas arredondadas), usando a cor semântica do papel (`--*-icon`) ou `--text-2`. Não use SF Symbols.

---

## 5. Especificação de componentes (referência para `T02`–`T31`)

- **Card de Meta / Objetivo (`NoObjetivo`):** fundo `--surface`, borda `1px` em `--border`, raio `--radius-card` (`16px`). Quando possui cor própria ou herdada da paleta `--cat-*`, exibe faixa fina de acento (`3px`) no topo do card, avatar padrão colorido (`--cat-*-bg` + ícone em `--cat-*-icon`, quando sem imagem customizada) e barra/anel de progresso em `--cat-*-icon` enquanto em andamento (voltando a `--done-icon` quando concluído). Sem cor, mantém o padrão neutro (`--fill-subtle` / `--text-2`). Arestas de hierarquia da subárvore recebem tingimento suave da cor efetiva, preservando o estilo distinto das arestas de bloqueio.
- **Linha/Nó de Tarefa (`NoTarefa`):** mesmo estilo de superfície neutra com raio `--radius-row` (`14px`), ligada ao objetivo por aresta de `1.5px`. Quando herda cor do objetivo pai, exibe acento lateral discreto (`3px`) e avatar padrão na cor herdada, mantendo o interior limpo para pílulas de status e futuras tags (`#71`). Título à esquerda e pílulas de status à direita. Tarefa concluída usa texto em `--text-2` + pílula "Concluída".
- **Vínculo de objetivo em Semana, Hoje e Foco da semana:** tarefas vinculadas a objetivos com cor efetiva exibem indicador lateral sutil (`3px`) e pílula pastel do objetivo (`--cat-*-bg`, `--cat-*-border`, `--cat-*-text`, ponto/ícone em `--cat-*-icon`), nunca dependendo apenas de cor. O card de **Foco da semana** reflete a cor efetiva no avatar, acento e barra de progresso quando focado em um objetivo colorido.
- **Pílula de status:** `inline-flex items-center gap-[5px] px-[10px] py-[3px] rounded-pill text-xs`, fundo `--*-bg`, texto `--*-text`, ícone Lucide `14px` (`strokeWidth={1.5}`) em `--*-icon`, borda fina na cor viva com ~35% de opacidade no modo claro.
- **Botão primário:** fundo `--btn-primary-bg`, texto `--btn-primary-text`, `rounded-pill`, altura/alvo de toque ≥ `44px` em mobile e controles interativos confortáveis.
- **Item selecionado / foco:** borda em `--focus` + anel externo de `3px` em `--focus-halo`.
- **Canvas e controles flutuantes:** fundo `--canvas` com grade discreta (`20px`–`24px`) em `--border` com baixa opacidade. No desktop (`>= md`), a barra de ferramentas fica no topo centralizada em pílula flutuante (`backdrop-blur`) e os controles de zoom ficam em pílula vertical no canto inferior direito. No mobile (`< md`), as ações principais (`+`, `Organizar`, `Selecionar` e `Resumo`) ficam reunidas em um dock inferior unificado na zona do polegar (respeitando `env(safe-area-inset-bottom)` e alternando com a barra de seleção múltipla no mesmo espaço), enquanto os controles de zoom ficam em pílula horizontal no canto superior direito.
- **Feedback de conclusão (`T31`):** verde `--done-icon` + destaque suave atrás do card (no claro, degradê sutil `#DAD7F6`, `#CFD3F1`, `#F5E7F8`; no escuro, brilho discreto `#3A1E3F`) em pulso curto — **sem confete/partículas**, sem som e respeitando `prefers-reduced-motion` e `configuracoes.animacoes`.
- **Acessibilidade:** alvos de toque ≥ `44px`, foco de teclado visível, labels em todos os campos e equivalente por teclado/formulário para todo gesto do canvas.
