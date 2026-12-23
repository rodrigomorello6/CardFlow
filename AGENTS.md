# AGENTS.md — Fluxo Spec-Driven do CardFlow

Este repositório usa **Spec-Driven Development** na pasta `specs/` para economizar tokens e evitar buscas massivas em todo o projeto.

## Regra Obrigatória Antes de Alterar Qualquer Código
1. **Leia `specs/INDEX.md` primeiro** antes de rodar buscas globais ou abrir vários arquivos em `src/`.
2. Use a tabela de `specs/INDEX.md` para abrir **apenas a spec do domínio afetado** (1 arquivo) e ir direto aos arquivos-alvo indicados.
3. Respeite todas as **Regras Invioláveis** descritas em `specs/INDEX.md` (Local-First/LGPD, compatibilidade do IndexedDB e `.zip`, Pointer Events + FLIP sem HTML5 drag, `bindSafeBackdropClose`, sincronia `html.is-mobile-layout`, funções declaradas hoisted em ES Modules).
4. **Mantenha as specs sincronizadas:** sempre que criar, mover, renomear um módulo/função-chave ou alterar um contrato de dado/comportamento, atualize a spec correspondente em `specs/` (e `specs/INDEX.md` se mudar o mapa).
5. **Valide o build:** após alterações estruturais em `src/` ou `index.html`, confirme que `npm run build` (Vite 8 + Node 26 LTS) compila sem erros.
