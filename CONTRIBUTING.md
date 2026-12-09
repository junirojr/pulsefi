# Contribuindo com o PulseFi

Obrigado pelo interesse em contribuir! O **PulseFi** é um projeto pessoal de código aberto com foco em qualidade de engenharia, segurança e documentação viva (Open Knowledge Framework).

> **Identidade & Privacidade:** Este repositório pertence exclusivamente a um projeto pessoal (`Manoel Osmi de Sousa Júnior <122661918+junirojr@users.noreply.github.com>`). Nunca inclua nomes, e-mails ou referências corporativas em código, commits, PRs ou documentação.

---

## 1. Setup Local

```bash
git clone https://github.com/junirojr/pulsefi.git
cd pulsefi
npm install
cp .env.example .env.local   # opcional: sem .env o app roda em modo local (offline-first)
npm run dev
```

No Windows, se encontrar erro `schannel` (`SEC_E_UNTRUSTED_ROOT`) ao usar `git`, configure no repositório local:

```bash
git config http.sslBackend openssl
```

---

## 2. Fluxo de Branches & Pull Requests

1. Crie uma feature branch a partir da `main`:
   - `feat/<nome>` para novas funcionalidades
   - `fix/<nome>` para correções
   - `docs/<nome>` para documentação e Wiki
   - `refactor/<nome>` para refatorações sem mudança de comportamento
2. Use **Conventional Commits** (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `ci:`).
3. Execute todos os gates locais antes de abrir o PR.
4. Faça **squash-merge** na `main` após aprovação dos checks do GitHub Actions.

---

## 3. Padrões de Código (`src/`)

### Clean Architecture
- `src/domain/` — regras puras de negócio, **zero** dependências de React, DOM ou APIs de navegador (recebe datas e cotações por parâmetro).
- `src/services/` — persistência (`localStorage`, drivers `local` / `supabase` / `firebase`), cliente REST único (`supabaseRestClient.js`), câmbio, cotações e parsers.
- `src/hooks/` — estado React, side-effects e sincronização híbrida.
- `src/components/` — interface acessível em PT-BR (`role="dialog"`, `Escape` fecha modais, `<label htmlFor>` pareado com `id`).

### Explicit Flow Coding
- Prefira **guard clauses** e **early returns**.
- **Evite `else` e operadores ternários (`? :`)** no código em `src/`.
- O ESLint (`eslint.config.js`) valida essas regras automaticamente.

### Idioma
- **Código (`src/`):** identificadores, funções, variáveis e comentários técnicos em **inglês americano** (preservando literais legados de domínio como `'Pessoal'`, `'Trabalho'` e IDs de categorias padrão).
- **UI e Documentação (`docs/`, `wiki/`):** **português brasileiro (PT-BR)**.

---

## 4. Checklist de Segurança & LGPD (Obrigatório em PRs)

Antes de finalizar qualquer PR que toque integrações, armazenamento ou banco:

- [ ] **Nova API externa via `fetch`:** adicionou a origem em `connect-src` no [`vite.config.js`](vite.config.js)?
- [ ] **Nova chave no `localStorage`:** adicionou a remoção em `clearAccountLocalStorage()` dentro de [`src/services/cloud/cloudStorage.js`](src/services/cloud/cloudStorage.js)?
- [ ] **Nova tabela no Supabase:**
  - [ ] Habilitou `enable row level security` com políticas restritas a `auth.uid() = user_id`?
  - [ ] Adicionou a política restritiva `enforce_mfa_if_enrolled` usando `public.is_mfa_satisfied()`?
  - [ ] Incluiu `delete from public.<tabela> where user_id = current_user_id;` em `public.delete_own_account()` no [`supabase/schema.sql`](supabase/schema.sql)?

---

## 5. Definition of Done (DoD) de Documentação (OKF)

Toda alteração relevante deve manter a base de conhecimento sincronizada:

| Tipo de mudança | O que atualizar |
| :--- | :--- |
| Nova funcionalidade visível ao usuário | Página correspondente em `wiki/` + `CHANGELOG.md` (`[Unreleased]`) |
| Decisão arquitetural relevante | Novo ADR numerado em `docs/adr/` a partir de [`docs/adr/0000-template.md`](docs/adr/0000-template.md) |
| Nova tabela, RPC ou chave de storage | [`docs/architecture/data-model.md`](docs/architecture/data-model.md) + `supabase/schema.sql` |
| Mudança de segurança, CSP ou auth | [`docs/architecture/security-privacy.md`](docs/architecture/security-privacy.md) + `SECURITY.md` |
| Mudança de setup, CI ou secrets | Runbook correspondente em `docs/runbooks/` |
| Conclusão de onda ou entrega | [`HANDOFF.md`](HANDOFF.md) |

---

## 6. Gates Locais de Qualidade

```bash
npm run lint       # ESLint 9 (Explicit Flow Coding + React Hooks)
npm run typecheck  # tsc -p jsconfig.json --noEmit
npm test           # Vitest (domínio, serviços e hooks)
npm run build      # Build de produção com injeção de CSP
npm run test:e2e   # Smoke tests Playwright contra vite preview
```
