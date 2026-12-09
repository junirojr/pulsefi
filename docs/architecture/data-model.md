# Modelo de Dados — PulseFi

O banco de dados principal do **PulseFi** utiliza **Supabase PostgreSQL** (`sa-east-1`), consolidado em [`supabase/schema.sql`](../../supabase/schema.sql). Todas as **18 tabelas** possuem **Row Level Security (RLS)** habilitado, isolamento por `auth.uid() = user_id` e enforcement opcional de MFA (`enforce_mfa_if_enrolled`).

---

## 1. Diagrama Entidade-Relacionamento (DER)

```mermaid
erDiagram
  AUTH_USERS ||--o| pulsefi_states : "1:1 estado legado/assinaturas"
  AUTH_USERS ||--o{ expected_incomes : "receitas previstas"
  AUTH_USERS ||--o{ payable_bills : "contas a pagar"
  AUTH_USERS ||--o{ transactions : "extrato realizado"
  AUTH_USERS ||--o{ counterparties : "pessoas/contrapartes"
  AUTH_USERS ||--o{ debts : "dividas"
  AUTH_USERS ||--o{ savings_goals : "metas e reserva"
  AUTH_USERS ||--o{ categorization_rules : "regras de categoria"
  AUTH_USERS ||--o{ investments : "ativos"
  AUTH_USERS ||--o{ credit_cards : "cartoes"
  AUTH_USERS ||--o{ category_budgets : "orcamentos"
  AUTH_USERS ||--o{ card_installments : "parcelas no cartao"
  AUTH_USERS ||--o{ bank_accounts : "contas bancarias"
  AUTH_USERS ||--o{ shared_expenses : "despesas divididas"
  AUTH_USERS ||--o{ ai_usage_monthly : "cota mensal IA"

  counterparties ||--o{ debts : "counterparty_id"
  debts ||--o{ debt_installments : "debt_id (formal)"
  debts ||--o{ debt_entries : "debt_id (informal)"
  investments ||--o{ investment_movements : "investment_id"

  expected_incomes ||--o| transactions : "expected_income_id (unico)"
  payable_bills ||--o| transactions : "payable_bill_id (unico)"
  debt_installments ||--o| transactions : "debt_installment_id (unico)"
  debt_entries ||--o| transactions : "debt_entry_id (unico)"
```

---

## 2. Catálogo das 18 Tabelas (`supabase/schema.sql`)

| Onda | Tabela | Propósito |
| :--- | :--- | :--- |
| Core | `public.pulsefi_states` | Snapshot JSONB de assinaturas (até 500 itens / 512 KB), `usd_rate` e `monthly_budget` |
| Onda 1 | `public.expected_incomes` | Receitas previstas mensais (`expected` / `received`, recorrentes) |
| Onda 1 | `public.payable_bills` | Contas a pagar não-assinatura (`pending` / `paid` / `overdue`) |
| Onda 2 | `public.transactions` | Extrato realizado com colunas de vínculo anti-dupla-contagem e `import_hash` |
| Onda 3 | `public.counterparties` | Pessoas ou entidades vinculadas a dívidas formais/informais |
| Onda 3 | `public.debts` | Dívidas (`kind`: `formal`/`informal`, `direction`: `owe`/`owed`) |
| Onda 3 | `public.debt_installments` | Cronograma 1/N de parcelas de dívidas formais |
| Onda 3 | `public.debt_entries` | Lançamentos abertos (`charge` / `payment`) de dívidas informais |
| Onda 4 | `public.savings_goals` | Metas de economia e reserva de emergência (`reserve` / `goal`) |
| Onda 5 | `public.categorization_rules` | Regras de categorização automática (`contains`, `starts_with`, `exact`) |
| Onda 6 | `public.investments` | Carteira multi-classe (`renda_fixa`, `acoes`, `fiis`, `cripto`, `exterior`, `previdencia`, `outros`) |
| Onda 6 | `public.investment_movements` | Movimentações de ativos (`deposit`, `withdrawal`, `dividend`) |
| Onda 8 | `public.credit_cards` | Cartões de crédito (limite, fechamento, vencimento, bandeira) |
| Onda 8 | `public.category_budgets` | Limite mensal por categoria (`unique (user_id, category)`) |
| Onda 9 | `public.card_installments` | Compras parceladas no cartão (2 a 48x) |
| Onda 9 | `public.bank_accounts` | Contas bancárias e inclusão na reserva de emergência |
| Onda 9 | `public.shared_expenses` | Despesas compartilhadas com divisão percentual |
| Onda 10 | `public.ai_usage_monthly` | Contador mensal de requisições e tokens da IA por usuário |

---

## 3. Funções SQL & RPCs

| Função | Tipo | Propósito |
| :--- | :--- | :--- |
| `public.set_updated_at()` | Trigger | Atualiza `updated_at` em UTC antes de cada `UPDATE` |
| `public.is_mfa_satisfied()` | Security Definer | Retorna `true` se sessão é `aal2` ou se usuário não possui fator TOTP verificado |
| `public.delete_own_account()` | RPC (LGPD) | Exclui dados do usuário nas 18 tabelas e remove o registro em `auth.users` |
| `public.consume_ai_quota(p_month_key, p_limit, p_cost)` | RPC Atômico | Valida e incrementa consumo mensal da IA com lock `FOR UPDATE` |
| `public.get_ai_quota(p_month_key, p_limit)` | RPC Leitura | Consulta uso atual, limite e saldo restante no mês |

---

## 4. Arquitetura Anti-Dupla-Contagem (`public.transactions`)

Ao quitar uma receita prevista, conta a pagar, parcela formal ou lançamento informal, o app gera um lançamento no Extrato vinculado por ID único. Para impedir duplicidade mesmo em concorrência ou reimportação, `public.transactions` aplica **5 índices únicos parciais** por usuário:

- `idx_transactions_user_bill_unique`: `(user_id, payable_bill_id) where payable_bill_id is not null`
- `idx_transactions_user_income_unique`: `(user_id, expected_income_id) where expected_income_id is not null`
- `idx_transactions_user_debt_installment_unique`: `(user_id, debt_installment_id) where debt_installment_id is not null`
- `idx_transactions_user_debt_entry_unique`: `(user_id, debt_entry_id) where debt_entry_id is not null`
- `idx_transactions_user_import_hash_unique`: `(user_id, import_hash) where import_hash is not null`

---

## 5. Persistência Local (`localStorage` & `sessionStorage`)

Definida em [`src/domain/constants.js`](../../src/domain/constants.js) (`STORAGE_KEYS`):

- **Dados do usuário limpos no `signOut()`** via `clearAccountLocalStorage()` em [`src/services/cloud/cloudStorage.js`](../../src/services/cloud/cloudStorage.js) (27 chaves):
  `SUBSCRIPTIONS` (`subtrack_subscriptions_v2`), `CUSTOM_CATEGORIES`, `MONTHLY_HISTORY`, `EXPECTED_INCOMES`, `PAYABLE_BILLS`, `TRANSACTIONS`, `COUNTERPARTIES`, `DEBTS`, `DEBT_INSTALLMENTS`, `DEBT_ENTRIES`, `SAVINGS_GOALS`, `CATEGORIZATION_RULES`, `DISMISSED_RECURRENCES`, `INVESTMENTS`, `INVESTMENT_MOVEMENTS`, `INVESTMENT_TARGETS`, `CREDIT_CARDS`, `CATEGORY_BUDGETS`, `CARD_INSTALLMENTS`, `BANK_ACCOUNTS`, `SHARED_EXPENSES`, `USD_RATE`, `MONTHLY_BUDGET`, `ALERT_PREFS`, `LAST_NOTIFIED`, `AI_CONSENT`, `AI_CATEGORY_CACHE`.
- **Configuração / sessão / UI:** `AUTH_SESSION` (`pulsefi_auth_session_v1`), `CLOUD_CONFIG` (`pulsefi_cloud_config_v1`), `PRIVACY_MODE` (`pulsefi_privacy_mode_v1`).
- **`sessionStorage`:** `pulsefi_oauth_pkce_verifier` (temporário para troca de código OAuth PKCE).
