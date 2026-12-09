# Segurança & Privacidade (LGPD) — PulseFi

Este documento detalha os controles técnicos de segurança, isolamento de dados e conformidade LGPD implementados no **PulseFi**.

---

## 1. Content Security Policy (CSP) & Fontes Self-Hosted

O plugin `createProductionCspPlugin` em [`vite.config.js`](../../vite.config.js) injeta uma meta tag `Content-Security-Policy` exclusivamente no build de produção (`apply: 'build'`):

| Diretiva | Valor | Motivo |
| :--- | :--- | :--- |
| `default-src` | `'self'` | Bloqueia recursos externos não listados |
| `base-uri` / `form-action` | `'self'` | Previne hijacking de base URL e formulários |
| `object-src` | `'none'` | Bloqueia plugins legados (Flash/ActiveX) |
| `script-src` / `worker-src` | `'self'` | Impede scripts inline/remotos e mantém Web Worker do `pdfjs-dist` local |
| `style-src` | `'self' 'unsafe-inline'` | Suporte aos estilos inline dinâmicos de gráficos (Recharts) |
| `font-src` | `'self' data:` | Fontes empacotadas via `@fontsource/geist`, `@fontsource/inter`, `@fontsource/jetbrains-mono` |
| `img-src` | `'self' data: blob:` | Suporta previews/compressão local de imagens |
| `connect-src` | `'self'`, Supabase origin, Firebase Auth/Firestore, AwesomeAPI, EmailJS, CoinGecko, Brapi | Whitelist explícita de APIs externas |
| `upgrade-insecure-requests` | ativo | Força HTTPS em produção |

> **Regra para novos serviços:** qualquer nova API chamada via `fetch` precisa ter sua origem adicionada em `connectSources` no `vite.config.js`.

---

## 2. Autenticação, OAuth PKCE & MFA (2FA TOTP)

- **OAuth PKCE:** [`src/services/cloud/oauthRedirect.js`](../../src/services/cloud/oauthRedirect.js) armazena o `code_verifier` apenas em `sessionStorage` (`pulsefi_oauth_pkce_verifier`) e limpa após a troca.
- **MFA TOTP:** gerenciado via [`src/services/mfaService.js`](../../src/services/mfaService.js) e [`src/components/MfaSecuritySection.jsx`](../../src/components/MfaSecuritySection.jsx).
- **Enforcement no Banco (`AAL2`):** todas as 18 tabelas aplicam a política restritiva `enforce_mfa_if_enrolled`, que invoca `public.is_mfa_satisfied()`. Se o usuário tiver um fator TOTP verificado em `auth.mfa_factors`, o PostgreSQL bloqueia qualquer leitura ou escrita enquanto o JWT não estiver em nível `aal2`.

---

## 3. Row Level Security (RLS) & Isolamento no Logout

- Todas as tabelas de usuário exigem `auth.uid() = user_id` para `SELECT`, `INSERT`, `UPDATE` e `DELETE`.
- Tabelas filhas (`debts`, `debt_installments`, `debt_entries`, `investment_movements`) validam também a posse do registro pai no `WITH CHECK`.
- No logout (`signOut()`), `clearAccountLocalStorage()` em [`src/services/cloud/cloudStorage.js`](../../src/services/cloud/cloudStorage.js) remove todas as 27 chaves de dados do usuário no `localStorage`, evitando vazamento entre contas no mesmo navegador.

---

## 4. Segurança do Assistente IA (`supabase/functions/ai-assistant/index.ts`)

1. **Segredo fora do frontend:** chaves (`GEMINI_API_KEY`, `TEXT_AI_API_KEY`) ficam exclusivamente nos secrets da Edge Function.
2. **CORS restrito:** aceita apenas `https://junirojr.github.io` por padrão (e origens locais quando `ALLOW_LOCAL_ORIGINS=true` ou via `ALLOWED_ORIGINS`).
3. **Validação JWT manual:** apesar do deploy com `--no-verify-jwt` (para permitir preflight `OPTIONS`), toda requisição `POST` valida o token com `supabase.auth.getUser()`.
4. **Cota atômica:** consome cota mensal via `public.consume_ai_quota` antes da chamada ao modelo.
5. **Minimização de dados & Anti-jailbreak:** o contexto enviado contém apenas totais agregados (sem CPF, e-mail, número de conta ou cartão) com delimitação XML segura (`escapeXmlDelimiters`) e limites rígidos de payload (500 caracteres na pergunta, 25 descrições por lote, ~2.8M chars base64 para recibo).

---

## 5. LGPD, Modo Privacidade & Auditoria Contínua

- **Exclusão de Conta (LGPD Art. 18, VI):** `public.delete_own_account()` apaga em transação única os dados das 18 tabelas e remove o usuário em `auth.users` (exigindo `is_mfa_satisfied()`).
- **Consentimento:** registro obrigatório no cadastro via `PrivacyPolicyModal.jsx` e consentimento explícito antes de acionar a IA (`STORAGE_KEYS.AI_CONSENT`).
- **Modo Privacidade (`Shift+P`):** oculta valores monetários na interface (`usePrivacyMode.js`) para uso em locais públicos.
- **DAST:** workflow manual [`.github/workflows/zap-baseline.yml`](../../.github/workflows/zap-baseline.yml) executa varredura passiva OWASP ZAP contra a URL publicada.
