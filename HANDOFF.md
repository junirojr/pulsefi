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

A **Onda 4 está concluída, testada (`52/52` Vitest + `5/5` E2E local no preview) e publicada na `main`**.

> **Nota de banco Supabase (Onda 4):** bloco da Onda 4 de `supabase/schema.sql` já aplicado em produção (`import_hash` em `transactions`, `public.savings_goals` e `public.delete_own_account()` atualizada). Ondas 1–4 estão todas aplicadas no banco.

> **QA `.xlsx` concluído:** parser `.xlsx` corrigido para `read-excel-file` v9 (`readSheet` + normalização UTC de datas), navegação mensal adicionada ao estado vazio da `Sobra Prevista` e ao `Extrato`, com troca automática para o mês importado. Validado no preview local com conta Supabase autenticada.

---

## 5. Roadmap Futuro — Onda 5 (backlog priorizável)

Ideias registradas para implementação futura. Cada item deve seguir o mesmo ciclo das ondas anteriores: migration idempotente (se houver tabela), domínio puro + Vitest, persistência híbrida (`localStorage` + Supabase, limpeza em `clearAccountLocalStorage()` e `delete_own_account()`), UI acessível PT-BR, validação local (`npm test`, `npm run build`, E2E em `npx vite preview --port 4173`) e PR.

1. **Categorização automática por regras**
   - Regras do usuário (ex.: descrição contém `UBER` → categoria `Transporte`), com prioridade e opção ativa/inativa.
   - Aplicadas na importação de planilhas (`StatementImportModal`) e no Extrato (aplicar em lote nas transações sem categoria).
   - Tabela sugerida: `public.categorization_rules` (`user_id`, `pattern`, `match_type`, `category`, `priority`, `is_active`) com RLS estrito.
   - Domínio puro sugerido: `src/domain/categorizationRules.js`.
2. **Relatório mensal exportável**
   - Exportação (PDF e/ou CSV) do mês selecionado: Sobra Prevista, Previsto vs. Realizado por categoria, saldo por contraparte (Dívidas) e progresso das Metas.
   - Reaproveitar `escapeCsvField` (proteção contra CSV Injection) em `src/services/transferService.js`; avaliar geração de PDF client-side sem nova dependência pesada (ex.: `window.print()` com folha de estilo de impressão).
   - Sem nova tabela (somente leitura dos dados existentes).
3. **Recorrência inteligente**
   - Detectar lançamentos repetidos no Extrato (mesma descrição normalizada, valor similar, intervalo ~mensal) e sugerir criar conta a pagar ou receita recorrente.
   - Ação de 1 clique para aceitar a sugestão, sem duplicar itens já existentes (anti-dupla-contagem com `payable_bill_id` / `expected_income_id`).
   - Domínio puro sugerido: `src/domain/recurrenceDetection.js`; sem nova tabela no MVP.

### Itens técnicos de manutenção (oportunistas)
- Teste de `.xlsx` real no navegador (ver pendência de QA acima).
- Rodar `npm audit` e avaliar as vulnerabilidades reportadas após `npm install read-excel-file` (6 no total; verificar se vêm de devDependencies ou da nova dependência).

---

## 6. Comandos Úteis

```bash
npm run dev      # Servidor de desenvolvimento Vite
npm test         # Suíte Vitest (atualmente 10 arquivos, 52 testes passando)
npm run build    # Build de produção em dist/ (injeta CSP estrita)
npm run preview  # Preview local da build de produção (ex: --port 4173)
```
