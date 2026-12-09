# Política de Segurança — PulseFi

A segurança e a privacidade dos dados financeiros pessoais são pilares centrais do **PulseFi**. Este documento descreve os controles ativos em produção e o canal para reporte responsável de vulnerabilidades.

---

## 1. Controles de Segurança Ativos

- **Content Security Policy (CSP) Estrita:** injetada no build de produção via [`vite.config.js`](vite.config.js) (`script-src 'self'`, `object-src 'none'`, `worker-src 'self'`, `base-uri 'self'`, `form-action 'self'` e `connect-src` restrito a origens explicitamente permitidas).
- **Fontes Self-Hosted (SRI / CSP):** tipografia empacotada localmente (`@fontsource/geist`, `@fontsource/inter`, `@fontsource/jetbrains-mono`), sem dependências de CDNs externos em tempo de execução.
- **Autenticação & MFA (2FA TOTP):** suporte a múltiplos fatores via Supabase Auth e enforcement no banco de dados com política RLS restritiva (`enforce_mfa_if_enrolled` via `public.is_mfa_satisfied()`, exigindo `aal2` quando há fator TOTP verificado).
- **Row Level Security (RLS):** todas as 18 tabelas em [`supabase/schema.sql`](supabase/schema.sql) possuem RLS habilitado e isolado por `auth.uid() = user_id`.
- **Isolamento no Logout:** `clearAccountLocalStorage()` em [`src/services/cloud/cloudStorage.js`](src/services/cloud/cloudStorage.js) limpa todas as chaves de usuário no navegador ao encerrar a sessão.
- **Proxy Seguro para Assistente IA:** a Edge Function [`supabase/functions/ai-assistant/index.ts`](supabase/functions/ai-assistant/index.ts) mantém chaves de LLM fora do frontend, valida JWT manualmente via `supabase.auth.getUser()`, restringe `Origin` por allowlist, aplica cota mensal atômica (`consume_ai_quota`), envia apenas totais agregados sem PII e aplica guardrails anti-jailbreak.
- **Proteção contra CSV Injection:** exportações sanitizam células iniciadas por fórmulas (`=`, `+`, `-`, `@`).
- **Conformidade LGPD:** consentimento explícito no cadastro e exclusão permanente de conta e dados via RPC `public.delete_own_account()`.
- **Varredura Passiva (DAST):** workflow manual OWASP ZAP Baseline em [`.github/workflows/zap-baseline.yml`](.github/workflows/zap-baseline.yml).

Mais detalhes técnicos em [`docs/architecture/security-privacy.md`](docs/architecture/security-privacy.md).

---

## 2. Reportando uma Vulnerabilidade

**Por favor, não abra issues públicas para falhas de segurança.**

Se você identificar uma vulnerabilidade no PulseFi:

1. Utilize a aba **Security → Advisories → Report a vulnerability** no repositório GitHub (`https://github.com/junirojr/pulsefi/security/advisories/new`).
2. Inclua:
   - Descrição clara do problema e impacto potencial.
   - Passos para reproduzir (ou PoC mínima).
   - Arquivo/componente afetado, se conhecido.

O mantenedor analisará o relato e responderá o mais rápido possível com confirmação e plano de correção.
