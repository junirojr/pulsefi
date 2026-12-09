# PulseFi — Controle Financeiro Pessoal

**PulseFi** é uma aplicação web moderna, responsiva e instalável (**PWA**) para controle financeiro pessoal completo. Funciona **offline-first** no navegador via `localStorage` e conta com sincronização híbrida plugável (Supabase PostgreSQL com RLS + MFA, ou Firebase), Assistente IA via Edge Function e deploy automático no GitHub Pages.

🔗 **Demo ao vivo:** [junirojr.github.io/pulsefi](https://junirojr.github.io/pulsefi/)

---

## ✨ Funcionalidades

- **Dashboard Executivo:** Patrimônio Líquido, Comprometimento da Renda, Runway, Taxa de Poupança, Evolução Real (6 meses), Fluxo Projetado (12 meses), Reserva de Emergência, Saldos Bancários e Orçamentos por Categoria.
- **Contas & Renda:** receitas previstas, contas a pagar, **Sobra Prevista** conectada a metas e dívidas, toggles de 1 clique e Calendário Unificado.
- **Cartões de Crédito:** gestão de cartões, limites, fechamento/vencimento e parcelamentos no cartão.
- **Extrato & Importação:** lançamentos vinculados sem dupla contagem, entrada rápida em linguagem natural (NLP), conciliação automática, regras de categorização, detecção de recorrências e importação `.csv`, `.xlsx`, `.ofx` e `.pdf`.
- **Assinaturas:** workspaces (*Pessoal* / *Trabalho*), catálogo com 30 serviços, multi-moeda `BRL` / `USD` (AwesomeAPI), histórico de preços, auditoria/faxina e alertas (navegador / Webhook / EmailJS).
- **Dívidas & Metas:** dívidas formais e informais por contraparte, simulador de quitação e metas de economia.
- **Investimentos:** carteira multi-classe, aportes/resgates/proventos, rebalanceamento e cotações online (CoinGecko / Brapi).
- **Assistente IA & Relatórios:** proxy seguro via Supabase Edge Function (`ai-assistant`) com cota mensal, além de relatório mensal exportável em CSV e PDF (`@media print`).
- **Segurança & Privacidade:** CSP estrita em produção, fontes self-hosted (`@fontsource/*`), 2FA/MFA (TOTP), Modo Privacidade (`Shift+P`), RLS estrito e exclusão de conta LGPD (`delete_own_account()`).

---

## 🏗️ Arquitetura & Padrões de Código

O projeto segue **Clean Architecture leve** (KISS, DRY, YAGNI) e **Explicit Flow Coding** (guard clauses / early returns):

```text
supabase/
├── schema.sql                     # Schema consolidado (Ondas 1–10), RLS, MFA e LGPD
└── functions/ai-assistant/        # Edge Function proxy para Assistente IA
docs/                              # Base de conhecimento técnico (OKF: arquitetura, ADRs, runbooks e SQL)
wiki/                              # Páginas da GitHub Wiki (sincronizadas via sync-wiki.yml)
e2e/                               # Smoke tests Playwright (Chromium)
src/
├── domain/                        # Regras puras de negócio (0 dependências de React/DOM)
├── services/                      # Persistência local/nuvem, cliente REST único e parsers
│   ├── supabaseRestClient.js      # Cliente PostgREST compartilhado (@ts-check)
│   └── cloud/                     # Drivers plugáveis (local, supabase, firebase) + OAuth
├── hooks/                         # Estado React, side-effects e sincronização híbrida
└── components/                    # UI acessível em PT-BR (views, layout, cloud e modais)
```

---

## 📚 Documentação (OKF & Wiki)

- **Hub Técnico (OKF):** [`docs/README.md`](docs/README.md)
- **Arquitetura & Modelo de Dados:** [`docs/architecture/overview.md`](docs/architecture/overview.md) · [`docs/architecture/data-model.md`](docs/architecture/data-model.md) · [`docs/architecture/security-privacy.md`](docs/architecture/security-privacy.md)
- **Decisões Arquiteturais (ADRs):** [`docs/adr/`](docs/adr/0000-template.md)
- **Runbooks:** [`docs/runbooks/setup-supabase.md`](docs/runbooks/setup-supabase.md) · [`docs/runbooks/deploy-and-ci.md`](docs/runbooks/deploy-and-ci.md) · [`docs/ai-assistant-setup.md`](docs/ai-assistant-setup.md)
- **Wiki do Produto:** [`wiki/Home.md`](wiki/Home.md) (espelhada na aba Wiki do GitHub)
- **Governança:** [`CHANGELOG.md`](CHANGELOG.md) · [`CONTRIBUTING.md`](CONTRIBUTING.md) · [`SECURITY.md`](SECURITY.md) · [`HANDOFF.md`](HANDOFF.md)

---

## 🚀 Rodando Localmente

```bash
npm install
npm run lint
npm run typecheck
npm test
npm run dev
```

Para validar o build de produção com CSP e rodar o smoke E2E:

```bash
npm run build
npm run test:e2e
```

---

## 🌐 Deploy & CI (GitHub Pages)

O workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) executa `lint`, `typecheck`, `test`, `build` e `test:e2e` (Playwright) e publica `./dist` no GitHub Pages a cada push na branch `main`.
