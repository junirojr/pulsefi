# ADR-0002: Cliente PostgREST Unificado em Vez do SDK Completo no Frontend

- **Status:** Aceito
- **Data:** 2026-12-09 (retroativo — consolidado no PR #46)
- **Contexto Técnico:** `src/services/supabaseRestClient.js`, `src/services/*Service.js`

---

## Contexto

Cada serviço de domínio (`ledgerService`, `cashflowService`, `debtsService`, `investmentsService`, `creditCardsService`, `goalsService`, etc.) precisava ler e gravar no Supabase PostgreSQL com headers `apikey`, `Authorization: Bearer`, tratamento uniforme de erro HTTP e validação de sessão. Repetir chamadas `fetch` em cada serviço gerava duplicação e risco de inconsistência.

## Decisão

Centralizar a comunicação com o Supabase em um **cliente PostgREST leve e tipado com JSDoc (`@ts-check`)** em [`src/services/supabaseRestClient.js`](../../src/services/supabaseRestClient.js), mantendo o `@supabase/supabase-js` restrito à Edge Function (`ai-assistant`).

## Alternativas Consideradas

1. **Importar `@supabase/supabase-js` em todo o frontend:** adicionaria peso desnecessário ao bundle estático e acoplaria serviços de domínio a uma biblioteca externa.
2. **Manter `fetch` inline em cada serviço:** descartado por violar DRY e dificultar auditoria de headers e tratamento de erros.

## Consequências

- **Positivas:** bundle enxuto no GitHub Pages, ponto único para checagem de sessão (`canSyncToSupabase`) e headers (`buildSupabaseRestHeaders`), fácil de mockar nos testes Vitest.
- **Negativas / Trade-offs:** novos recursos do PostgREST (ex.: filtros ou RPCs novos) devem ser expostos ou padronizados via `supabaseRestClient.js`.
