# Runbook — Provisionamento do Supabase do Zero

Este runbook descreve como configurar um ambiente **Supabase** completo para o **PulseFi** (banco, RLS, MFA, Auth, Edge Function de IA e variáveis no GitHub Actions).

---

## 1. Criar o Projeto no Supabase

1. Acesse [supabase.com](https://supabase.com/) e crie um novo projeto (recomendado: região `sa-east-1` / São Paulo).
2. Anote em **Project Settings → API**:
   - `Project URL` (`VITE_SUPABASE_URL`)
   - `anon public` key (`VITE_SUPABASE_ANON_KEY`)

---

## 2. Aplicar o Schema Consolidado

1. No painel do Supabase, abra **SQL Editor → New Query**.
2. Copie e execute o conteúdo integral de [`supabase/schema.sql`](../../supabase/schema.sql).
3. Verifique se todas as **18 tabelas** foram criadas com **RLS habilitado** (`Authentication → Policies` ou `Database → Tables`) e se as funções `is_mfa_satisfied`, `delete_own_account`, `consume_ai_quota` e `get_ai_quota` existem em `Database → Functions`.

> **Nota:** os scripts em `docs/supabase_wave*.sql` são apenas histórico incremental. Para novos ambientes, execute sempre o [`supabase/schema.sql`](../../supabase/schema.sql).

---

## 3. Configurar Autenticação, Redirect URLs & MFA

1. Em **Authentication → URL Configuration**:
   - **Site URL:** URL de produção (ex.: `https://junirojr.github.io/pulsefi/`)
   - **Redirect URLs:** adicione:
     - `https://junirojr.github.io/pulsefi/`
     - `http://localhost:5173/` (desenvolvimento local)
     - `http://localhost:4173/` (preview local)
2. Em **Authentication → MFA**:
   - Habilite **TOTP (App Authenticator)** para permitir 2FA nas contas.
3. *(Opcional)* Em **Authentication → Providers**: configure OAuth (ex.: Google) caso deseje login social com PKCE (`src/services/cloud/oauthRedirect.js`).

---

## 4. Configurar o GitHub Actions (Deploy Gerenciado)

No repositório GitHub, acesse **Settings → Secrets and variables → Actions → Variables** e defina:

| Variável | Valor |
| :--- | :--- |
| `VITE_CLOUD_PROVIDER` | `supabase` |
| `VITE_SUPABASE_URL` | `https://<seu-projeto>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | `<sua-anon-key-publica>` |

Quando essas variáveis estão presentes no build, o modal de conta entra em modo gerenciado (`isManagedCloudBuild() === true`) e conecta automaticamente sem exigir que o usuário informe URL/chave.

---

## 5. Publicar o Assistente IA (Onda 10)

Siga o guia dedicado [`docs/ai-assistant-setup.md`](../ai-assistant-setup.md) para configurar os secrets (`GEMINI_API_KEY`, opcionalmente `TEXT_AI_PROVIDER`/`TEXT_AI_API_KEY`) e executar:

```bash
supabase functions deploy ai-assistant --no-verify-jwt
```
