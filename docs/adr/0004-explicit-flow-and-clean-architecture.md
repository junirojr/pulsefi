# ADR-0004: Clean Architecture Leve e Explicit Flow Coding via ESLint

- **Status:** Aceito
- **Data:** 2026-12-09 (retroativo — consolidado no PR #46)
- **Contexto Técnico:** `eslint.config.js`, `src/domain/`, `src/services/`, `src/hooks/`, `src/components/`

---

## Contexto

Com 10 ondas de funcionalidades e 160 arquivos em `src/`, o acoplamento entre UI, efeitos colaterais e regras financeiras dificultava testes rápidos e aumentava o risco de regressões em cálculos monetários.

## Decisão

1. Isolar **100% da lógica de negócio pura em `src/domain/`** sem dependências de React, `window`, `document` ou `localStorage` (recebendo datas e cotações por parâmetro).
2. Adotar **Explicit Flow Coding** em `src/` (guard clauses / early returns, proibição de `else` e operadores ternários `? :`), automatizado pelo `eslint.config.js` e validado em `npm run lint` e CI.

## Alternativas Consideradas

1. **Adotar TypeScript completo (`.ts`/`.tsx`) imediatamente:** exigiria migração extensa de 160 arquivos; optou-se por JavaScript + JSDoc + `tsc -p jsconfig.json --noEmit` com `@ts-check` progressivo.
2. **Manter convenções apenas em revisão manual:** propenso a deriva ao longo do tempo.

## Consequências

- **Positivas:** suíte de domínio roda em milissegundos no Node/Vitest, fluxo linear fácil de auditar e gate automático no CI.
- **Negativas / Trade-offs:** desenvolvedores acostumados a ternários em JSX precisam extrair helpers ou variáveis explícitas antes do `return`.
