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
- **Segurança & LGPD:** `PrivacyPolicyModal`, consentimento obrigatório no cadastro, `delete_own_account()`, redirect pós-confirmação de e-mail + `public/404.html`, proteção contra CSV Injection e validação rígida de datas/valores.

---

## 4. Estado Atual & Próximo Passo (Onda 3)

A **Onda 2 está concluída, testada (`43/43` Vitest + `7/7` E2E local) e publicada na `main`**.

> **Nota de banco Supabase (Onda 2):** caso ainda não tenha sido rodado em produção, executar o bloco da tabela `public.transactions` + atualização de `public.delete_own_account()` de `supabase/schema.sql` no SQL Editor do Supabase.

### Próxima entrega planejada — Onda 3: Dívidas Formais/Informais, Parcelas & Saldo por Pessoa
- Tabelas Supabase com RLS + LGPD: `counterparties`, `debts` (`formal` | `informal`), `debt_installments` (`1/30`, geração automática + quitação criando `Transaction` vinculada) e `debt_entries` (`charge` | `payment` em conta aberta).
- Domínio puro + testes unitários cobrindo geração de parcelas, saldo por contraparte e anti-dupla-contagem na Sobra Prevista.
- Tela **Dívidas & Pessoas** ("Quanto devo / Quanto me devem" por contraparte).

---

## 5. Roadmap Futuro (Onda 4 — Referência do `financ-ia`)

- **Onda 4 — Importação `.xlsx`/`.csv` + Metas/Reserva + Insights sob Demanda:**
  - Importação client-side de planilhas com preview, mapeamento e deduplicação por `import_hash` único por `user_id`.
  - Metas de economia / reserva de emergência vinculadas à Sobra Prevista.

---

## 6. Comandos Úteis

```bash
npm run dev      # Servidor de desenvolvimento Vite
npm test         # Suíte Vitest (atualmente 8 arquivos, 43 testes passando)
npm run build    # Build de produção em dist/ (injeta CSP estrita)
npm run preview  # Preview local da build de produção (ex: --port 4173)
```
