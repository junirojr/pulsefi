# HANDOFF — PulseFi

> Documento de continuidade para sessões futuras (Claude Code / agentes). Leia este arquivo no início da sessão e atualize a seção **Estado Atual & WIP** ao concluir uma onda/entrega.

---

## 1. Visão Geral & Produção

- **Produto:** **PulseFi** — plataforma pessoal de gestão de assinaturas e fluxo financeiro mensal (evoluindo para controle financeiro completo).
- **URL em Produção:** https://junirojr.github.io/pulsefi/
- **Repositório:** https://github.com/junirojr/pulsefi (branch principal: `main`).
- **Infraestrutura (Custo Zero):**
  - **Frontend:** React 18 + Vite 5 + Tailwind CSS 3 + Recharts + Lucide React (`.js` / `.jsx`, PWA estático no GitHub Pages via `.github/workflows/deploy.yml`).
  - **Backend / Banco:** Supabase PostgreSQL (`sa-east-1` / São Paulo) — projeto `https://ooecwqcpzhveuyidsebg.supabase.co`, com Auth, RLS estrito (`auth.uid() = user_id`) e exclusão LGPD via RPC `public.delete_own_account()`.
  - **Build Gerenciado no GitHub Actions:** Repository Variables (`VITE_CLOUD_PROVIDER`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) já configuradas no GitHub. Não é necessário expor chaves em arquivos versionados.

---

## 2. Regras Inegociáveis do Projeto

1. **Identidade & Privacidade:**
   - PulseFi é um **projeto estritamente pessoal** (`Manoel Osmi de Sousa Júnior <122661918+junirojr@users.noreply.github.com>`). Nunca inserir nomes/e-mails corporativos em commits, código, PRs ou docs.
2. **Estilo de Código (`src/`):**
   - **Clean Architecture:**
     - `src/domain/` — lógica pura sem React ou APIs de navegador (recebe `new Date()` / `usdRate` por parâmetro, 100% testável no Node/Vitest).
     - `src/services/` — persistência (`localStorage`, Supabase REST, câmbio, exportação CSV/JSON).
     - `src/hooks/` — estado React, side-effects e sincronização híbrida.
     - `src/components/` — UI acessível em PT-BR (HTML semântico, `role="dialog"`, `Escape` fecha modais, `<label htmlFor>` pareado com `id`).
   - **Explicit Flow Coding:** prefira guard clauses / early returns. **Evite `else` e operadores ternários (`? :`)** no código de `src/`.
   - **Idioma:** identificadores, funções, variáveis e comentários técnicos em **inglês americano**; textos exibidos ao usuário na UI em **português brasileiro (PT-BR)** (mantendo literais legados `'Pessoal'`, `'Trabalho'`, IDs de categoria padrão).
3. **Segurança, CSP & LGPD:**
   - `vite.config.js` injeta uma **Content Security Policy (CSP)** estrita no build de produção (`apply: 'build'`). Se adicionar nova API externa em `fetch`, lembre de incluí-la em `connect-src` no `vite.config.js`.
   - Toda nova chave no `localStorage` deve ser limpa em `clearAccountLocalStorage()` (`src/services/cloudSyncService.js`) no `signOut()`.
   - Toda nova tabela no Supabase **deve** ter `enable row level security`, políticas `select/insert/update/delete` restritas a `auth.uid() = user_id`, e ser removida dentro de `public.delete_own_account()` (`supabase/schema.sql`).
4. **Git & Ambiente Windows:**
   - Sempre trabalhar em feature branch (`feat/...` ou `fix/...`), validar `npm test` + `npm run build` + teste local (`npx vite preview --port 4173`), abrir PR e fazer squash-merge na `main`.
   - Configuração local necessária no Windows para evitar erro `schannel` (`SEC_E_UNTRUSTED_ROOT`): `http.sslBackend = openssl` (já configurada no `.git/config` local).

---

## 3. O Que Já Está Publicado na `main`

- **Core Assinaturas + UX:** Início zerado (Welcome Hero + Checklist interativo ao vivo para novos usuários + GuestModeBanner), catálogo com 30 serviços e autocomplete, categorias personalizadas (`useCustomCategories`), status (`active`, `trial`, `canceling`, `paused`), link de gerenciamento sanitizado, notas, histórico de preços (`priceHistory`).
- **Raio-X Financeiro & Auditoria:** Top Vilão, Gasto por Cartão, Inflação Pessoal de Assinaturas, Economia com Planos Pausados, Histórico Mensal (`useMonthlyHistory`), e Faxina de Assinaturas (`SubscriptionAuditModal`).
- **Onda 1 — Fluxo Mensal & Sobra Prevista (PR #15):**
  - Tabelas `public.expected_incomes` e `public.payable_bills` com RLS no Supabase.
  - Card protagonista **Sobra Prevista** (`ProjectedSurplusCard`) com Progressive Disclosure, seletor mensal (`< Mês Ano >`), painel `Fluxo do Mês` (`MonthlyCashflowPanel`) com toggles 1-clique (`Recebida` / `Paga`), clonagem de recorrentes e **Calendário Unificado** (`BillingCalendarCard`) com filtros (`Todos | Receitas | Contas | Assinaturas`).
- **Onda 2 — Extrato Retrospectivo (PR #16):**
  - Tabela `public.transactions` (`supabase/schema.sql`) com índices únicos parciais anti-dupla-contagem (`payable_bill_id`, `expected_income_id`), RLS e limpeza em `public.delete_own_account()`.
  - Domínio puro (`src/domain/ledger.js`, `src/domain/__tests__/ledger.test.js`), persistência híbrida (`src/services/ledgerService.js`), hook `useLedger` com ponte automática ao marcar conta/receita como Paga/Recebida, UI (`LedgerPanel.jsx`, `TransactionModal.jsx`) com **Previsto vs. Realizado por Categoria**, filtros e badge `Vinculada`.
- **Onda 3 — Dívidas Formais/Informais, Parcelas & Saldo por Pessoa (PR #17):**
  - Tabelas `public.counterparties`, `public.debts`, `public.debt_installments` e `public.debt_entries` com índices compostos por `user_id`, RLS estrito e exclusão em `public.delete_own_account()`, além das colunas `debt_installment_id` e `debt_entry_id` em `public.transactions`.
  - Domínio puro (`src/domain/debts.js`, `src/domain/__tests__/debts.test.js`) com geração de parcelas respeitando fim de mês, cálculo de saldo aberto informal (`Σ Charges - Σ Payments`), consolidação por contraparte e integração na **Sobra Prevista** (`calculateMonthlySurplus`) com regra anti-dupla-contagem.
  - Persistência híbrida (`src/services/debtsService.js`, limpeza em `clearAccountLocalStorage()`), hooks (`useDebts`, `useLedger`) e UI acessível (`DebtsPanel.jsx`, `DebtModal.jsx`) na aba **Dívidas**.
- **Onda 4 — Importação `.xlsx`/`.csv` + Metas & Reserva de Emergência:**
  - Coluna `import_hash` + índice único parcial `(user_id, import_hash)` em `public.transactions` e tabela `public.savings_goals` com RLS e limpeza em `public.delete_own_account()`.
  - Parser client-side `.csv`/`.xlsx` (`src/domain/statementImport.js`, `src/services/statementParserService.js` com `read-excel-file/browser` lazy-loaded), preview com mapeamento editável, deduplicação por `import_hash` e importação em lote no **Extrato** (`StatementImportModal.jsx`).
  - Metas de economia e reserva (`src/domain/savingsGoals.js`, `useSavingsGoals.js`, `GoalsPanel.jsx`, `GoalModal.jsx`) conectadas à **Sobra Prevista** (`Após metas` em `ProjectedSurplusCard.jsx`) e testes em `src/domain/__tests__/wave4.test.js`.
- **Segurança & LGPD:** `PrivacyPolicyModal`, consentimento obrigatório no cadastro, `delete_own_account()`, redirect pós-confirmação de e-mail + `public/404.html`, proteção contra CSV Injection e validação rígida de datas/valores.

---

## 4. Estado Atual & Próximos Passos

**Ondas 1–10, Hardening de Segurança e Refatoração de Arquitetura Limpa concluídos e verificados.**

- **Onda 5 — Categorização por Regras, Relatório Mensal & Recorrência Inteligente:**
  - Tabela `public.categorization_rules` com RLS estrito e exclusão em `public.delete_own_account()` (`supabase/schema.sql`).
  - Regras automáticas, relatório mensal (CSV/PDF client-side), detecção de recorrências e importação expandida (`.csv`, `.xlsx`, `.ofx`, `.pdf` com `pdfjs-dist` + `worker-src 'self'`).
- **Onda 6 — Aba Investimentos (Fases 6A + 6B):**
  - Tabelas `public.investments` e `public.investment_movements` com RLS estrito e cotações online via CoinGecko + Brapi.
- **Onda 7 — Dashboard Consolidado & KPIs Executivos:**
  - `ConsolidatedKpisCard.jsx`: 5 KPIs executivos, evolução 6M e gráficos empilhados 12M/Donut.
- **Onda 8 — Cartões, Orçamentos & Segurança:**
  - Tabelas `public.credit_cards` e `public.category_budgets`, simulador de quitação de dívidas, fila de retry de sincronização, 2FA/MFA TOTP (`MfaSecuritySection.jsx`), Modo Privacidade (`Shift+P`) e atalho PWA quick-add.
- **Onda 9 — Inteligência & Dia a Dia:**
  - Tabelas `public.card_installments`, `public.bank_accounts` e `public.shared_expenses`, auto-conciliação, alertas MoM, reserva de emergência, divisão de despesas e entrada rápida via NLP (`QuickTextEntryBar.jsx`).
- **Onda 10 — Assistente IA (`supabase/functions/ai-assistant`):**
  - Tabela `public.ai_usage_monthly` + RPCs `consume_ai_quota` / `get_ai_quota`, proxy seguro com validação JWT + CORS restrito, roteamento Groq/OpenRouter/Gemini, contexto multimês, memória curta e guardrails anti-jailbreak.
- **Hardening de Segurança & Qualidade:**
  - Fontes self-hosted (`@fontsource/geist`, `@fontsource/inter`, `@fontsource/jetbrains-mono`), CSP estrita em `vite.config.js`, workflow manual OWASP ZAP (`.github/workflows/zap-baseline.yml`), `supabase/schema.sql` consolidado com todas as tabelas (Ondas 1–10) e exclusão LGPD completa.
  - **Clean Architecture & Engenharia:** cliente REST único (`src/services/supabaseRestClient.js`), modularização de `App.jsx` (`appHelpers.js`, `useAppModals.js`, `MainNavigationTabs.jsx`, `DashboardTabView.jsx`, `SubscriptionsTabView.jsx`, `AppModalsHost.jsx`), `CloudAccountModal.jsx` (`src/components/cloud/*`) e `cloudSyncService.js` (`src/services/cloud/*`).
  - **Toolchain & Gates:** Vite 6 + Vitest 3 (`0` vulnerabilidades em produção), ESLint 9 (`eslint.config.js` com regras de Explicit Flow Coding), `tsc -p jsconfig.json --noEmit`, testes de serviços/hooks e Playwright smoke E2E integrado no `.github/workflows/deploy.yml`.
  - **Documentação (OKF & GitHub Wiki):** hub técnico em [`docs/README.md`](docs/README.md), arquitetura/DER/segurança em `docs/architecture/`, 6 ADRs em `docs/adr/`, runbooks em `docs/runbooks/`, governança (`CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md`) e Wiki em `wiki/` sincronizada via `.github/workflows/sync-wiki.yml`.

---

## 5. Backlog Técnico / Próximas Melhorias

- Expandir cobertura E2E Playwright para fluxos de Extrato, Cartões e Investimentos.
- Consolidação de fatura mensal de cartão vinculando compras parceladas/avulsas ao pagamento no Extrato.

---

## 6. Comandos Úteis

```bash
npm run dev       # Servidor de desenvolvimento Vite
npm run lint      # ESLint (Explicit Flow Coding + React Hooks)
npm run typecheck # Checagem estática JSDoc/TS (tsc --noEmit)
npm test          # Suíte Vitest (23 arquivos, 103 testes: domínio, serviços e hooks)
npm run build     # Build de produção em dist/ (injeta CSP estrita)
npm run test:e2e  # Smoke E2E Playwright (Chromium contra vite preview)
npm run preview   # Preview local da build de produção
```
