# Changelog — PulseFi

Todas as mudanças relevantes deste projeto são documentadas neste arquivo, seguindo o padrão [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [Conventional Commits](https://www.conventionalcommits.org/).

---

## [Unreleased]

### Added
- **Open Knowledge Framework (OKF) & Documentação Técnica (`docs/`):**
  - Hub central [`docs/README.md`](docs/README.md) com taxonomia por audiência, ciclo de vida e regra de atualização por PR.
  - Documentação de arquitetura em [`docs/architecture/`](docs/architecture/overview.md): visão geral de camadas, modelo de dados consolidado (18 tabelas e 5 RPCs) com diagrama ER e guia de segurança/LGPD.
  - 6 Architecture Decision Records (ADRs) retroativos em [`docs/adr/`](docs/adr/0000-template.md) cobrindo offline-first, PostgREST client, anti-dupla-contagem, Explicit Flow Coding, CSP/fontes self-hosted e proxy de IA.
  - Runbooks operacionais em [`docs/runbooks/`](docs/runbooks/setup-supabase.md) para provisionamento Supabase e CI/CD.
- **GitHub Wiki (`wiki/`) & Automação:**
  - 9 páginas de guia de produto e troubleshooting em `wiki/`.
  - Workflow [`.github/workflows/sync-wiki.yml`](.github/workflows/sync-wiki.yml) para sincronização automática de `wiki/` com a GitHub Wiki em cada push na `main`.
- **Governança na raiz:** criação de `CHANGELOG.md`, [`CONTRIBUTING.md`](CONTRIBUTING.md) e [`SECURITY.md`](SECURITY.md).

---

## [1.0.0] — 2026-12-09 (Ondas 1–10 + Hardening + Clean Architecture)

### Added
- **Core de Assinaturas & UX:** Welcome Hero com checklist interativo ao vivo, `GuestModeBanner`, catálogo com 30 serviços e autocomplete, workspaces (`Pessoal` / `Trabalho`), categorias personalizadas, histórico de preços (`priceHistory`), Raio-X Financeiro, Auditoria/Faxina e alertas (navegador, Webhook e EmailJS).
- **Onda 1 — Fluxo Mensal & Sobra Prevista (PR #15):** receitas previstas (`expected_incomes`), contas a pagar (`payable_bills`), card protagonista **Sobra Prevista** (`ProjectedSurplusCard`), toggles de 1 clique, clonagem de recorrentes e **Calendário Unificado**.
- **Onda 2 — Extrato Retrospectivo (PR #16):** tabela `transactions` com índices únicos parciais anti-dupla-contagem, ponte automática ao marcar conta/receita como paga/recebida e visão **Previsto vs. Realizado por Categoria**.
- **Onda 3 — Dívidas Formais e Informais (PR #17):** contrapartes (`counterparties`), dívidas formais/informais (`debts`), parcelas mensais (`debt_installments`), lançamentos abertos (`debt_entries`) e consolidação na Sobra Prevista.
- **Onda 4 — Importação & Metas:** importação `.csv` e `.xlsx` client-side com deduplicação por `import_hash`, metas de economia (`savings_goals`) e reserva de emergência integrada à Sobra Prevista.
- **Onda 5 — Regras, Relatórios & Recorrência:** regras automáticas de categorização (`categorization_rules`), relatório mensal exportável (CSV/PDF via `@media print`), detecção de recorrências e importação expandida para `.ofx` e `.pdf` (`pdfjs-dist`).
- **Onda 6 — Investimentos (Fases 6A + 6B):** carteira multi-classe (`investments`), aportes/resgates/proventos (`investment_movements`), rebalanceamento por meta e cotações online (CoinGecko / Brapi).
- **Onda 7 — Dashboard Consolidado:** `ConsolidatedKpisCard` com 5 KPIs executivos (Patrimônio Líquido, Comprometimento da Renda, Runway, Taxa de Poupança e Evolução Real 6M) e gráficos 12M/Donut.
- **Onda 8 — Cartões, Orçamentos & Segurança:** gestão de cartões (`credit_cards`), orçamentos por categoria (`category_budgets`), simulador de quitação de dívidas, fila de retry de sincronização, 2FA/MFA TOTP e Modo Privacidade (`Shift+P`).
- **Onda 9 — Inteligência & Dia a Dia (PR #41):** parcelamentos no cartão (`card_installments`), contas bancárias (`bank_accounts`), despesas compartilhadas (`shared_expenses`), auto-conciliação, alertas mês a mês (MoM), reserva de emergência e entrada rápida via NLP (`QuickTextEntryBar`).
- **Onda 10 — Assistente IA (PR #42, #43, #44):** Edge Function `ai-assistant` com cota mensal (`ai_usage_monthly`, `consume_ai_quota`, `get_ai_quota`), validação JWT + CORS restrito, roteamento Groq/OpenRouter/Gemini, contexto multimês, memória curta e guardrails anti-jailbreak.

### Changed
- **Refatoração Clean Architecture & Toolchain (PR #46):**
  - Unificação do cliente PostgREST compartilhado em `src/services/supabaseRestClient.js` (`@ts-check`).
  - Modularização de `App.jsx` (`appHelpers.js`, `useAppModals.js`, `MainNavigationTabs.jsx`, `DashboardTabView.jsx`, `SubscriptionsTabView.jsx`, `AppModalsHost.jsx`), `CloudAccountModal.jsx` (`src/components/cloud/*`) e `cloudSyncService.js` (`src/services/cloud/*`).
  - Upgrade para Vite 6, Vitest 3, ESLint 9 (regras de Explicit Flow Coding), `tsc -p jsconfig.json --noEmit` e smoke E2E Playwright integrado ao deploy.

### Security
- **Hardening completo:** fontes self-hosted (`@fontsource/geist`, `@fontsource/inter`, `@fontsource/jetbrains-mono`), CSP estrita injetada em produção (`vite.config.js`), enforcement de MFA (`is_mfa_satisfied()` / AAL2) via políticas RLS restritivas, isolamento de `localStorage` no logout (`clearAccountLocalStorage()`), exclusão LGPD completa (`public.delete_own_account()`) e workflow manual OWASP ZAP (`.github/workflows/zap-baseline.yml`).
