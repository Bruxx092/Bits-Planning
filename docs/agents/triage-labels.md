# Triage Labels

The skills speak in terms of five canonical triage roles. This file is the single source of truth for labels in `Bruxx092/bits-planning`.

## Canonical triage labels

| Label in mattpocock/skills | Label in our tracker | Meaning |
| --- | --- | --- |
| `needs-triage` | `needs-triage` | Ticket novo, ainda não avaliado pelo Pedro |
| `needs-info` | `needs-info` | Faltam informações ou critérios verificáveis |
| `ready-for-agent` | `ready-for-agent` | **AFK.** Especificado e liberado para implementação pela IA *(só o Pedro aplica)* |
| `ready-for-human` | `ready-for-human` | **HITL.** Implementação na mão ou em par pelo Pedro |
| `wontfix` | `wontfix` | Não será feito |

## Operational labels in this repository

| Label | Meaning |
| --- | --- |
| `erro-da-ia` | A IA errou na issue ou PR; sinaliza material para `docs/DIARIO_LOG.md` |
| `jules` | Dispara o agente Jules na nuvem *(só o Pedro aplica)* |
| `bug` | Correção de defeito |
| `docs` | Documentação, especificações e instruções |

When a skill mentions a triage role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from the first table. Never apply `ready-for-agent` or `jules` on issues authored by third parties.
