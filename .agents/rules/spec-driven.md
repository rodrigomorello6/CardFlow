---
description: Fluxo Spec-Driven obrigatório — consultar specs/INDEX.md antes de buscar no repositório e manter specs atualizadas.
trigger: always_on
---

# Regra Spec-Driven (CardFlow)

Antes de fazer buscas amplas ou editar arquivos neste projeto:

1. Leia `specs/INDEX.md` para identificar exatamente qual spec e quais arquivos de `src/` cobrem a tarefa.
2. Abra somente a spec específica do domínio em `specs/` antes de ler o código-fonte.
3. Preserve todas as invariantes listadas em `specs/INDEX.md` (Local-First/LGPD, Pointer Events + FLIP sem `draggable="true"` em `.post-card`, `bindSafeBackdropClose`, sincronia `html.is-mobile-layout` e compatibilidade do IndexedDB / backup `.zip`).
4. Sempre que alterar arquitetura, contratos de dados, fluxos ou novos módulos, atualize o arquivo correspondente em `specs/` no mesmo trabalho.
