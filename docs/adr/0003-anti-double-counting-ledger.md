# ADR-0003: Anti-Dupla-Contagem no Extrato via Chaves Anuláveis e Índices Parciais

- **Status:** Aceito
- **Data:** 2026-12-09 (retroativo — Ondas 2, 3 e 4)
- **Contexto Técnico:** `supabase/schema.sql`, `src/domain/ledger.js`, `src/domain/monthlyCashflow.js`, `src/domain/debts.js`

---

## Contexto

O PulseFi possui tanto **previsões** (`expected_incomes`, `payable_bills`, `debt_installments`, `debt_entries`) quanto **realizações** no Extrato (`transactions`), além de **importação em lote** de extratos bancários (`.csv`, `.xlsx`, `.ofx`, `.pdf`). Sem vínculo explícito, marcar uma conta como paga ou reimportar um extrato duplicaria o impacto na Sobra Prevista e nos KPIs.

## Decisão

Adicionar colunas de vínculo anuláveis diretamente em `public.transactions` (`payable_bill_id`, `expected_income_id`, `debt_installment_id`, `debt_entry_id` e `import_hash`) protegidas por **índices únicos parciais** (`WHERE coluna IS NOT NULL`) por `user_id`, e refletir essa mesma regra de exclusão mútua nas funções puras de cálculo em `src/domain/`.

## Alternativas Consideradas

1. **Tabela de junção N:N separada:** adicionaria joins extras em todas as consultas REST e maior complexidade de sincronização offline.
2. **Deduplicação apenas no frontend:** insegura contra cliques duplos, múltiplas abas ou reimportações.

## Consequências

- **Positivas:** garantia idempotente no PostgreSQL, zero dupla contagem nos cálculos de Sobra Prevista e badge `Vinculada` claro na UI.
- **Negativas / Trade-offs:** todo novo módulo que gere lançamentos automáticos no Extrato deve adicionar sua coluna anulável + índice único parcial em `transactions`.
