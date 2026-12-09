# Assistente IA, Segurança e Privacidade

---

## 1. Assistente IA (`AiAssistantModal`)

Disponível para usuários autenticados no provedor **Supabase** com a Edge Function `ai-assistant` publicada:

- **Chat Financeiro:** responde perguntas sobre seus gastos, metas, dívidas e tendências usando contexto multimês agregado e memória curta de conversa.
- **Categorização em Lote:** classifica descrições inéditas em lotes de até 25 itens, aprendendo novas regras locais para economizar cota (`$0` nas próximas ocorrências).
- **Leitura de Recibos:** envie fotos de comprovantes (comprimidas localmente para até 1024px em JPEG) para extrair valor, data e categoria sugerida.
- **Cota Mensal:** limite padrão de 30 requisições/mês por usuário (`consume_ai_quota`), protegida por JWT e CORS restrito.

---

## 2. Segurança da Conta (2FA / MFA TOTP)

- Em **Conta → Segurança (`MfaSecuritySection`)**, ative o **2FA via aplicativo autenticador (TOTP)**.
- Quando o fator TOTP está verificado, o banco de dados passa a exigir sessão `aal2` em todas as 18 tabelas (`enforce_mfa_if_enrolled`).

---

## 3. Privacidade & LGPD

- **Modo Privacidade (`Shift+P`):** oculta todos os valores na tela instantaneamente.
- **Privacidade na IA:** nenhum CPF, e-mail, número de conta ou número de cartão é enviado ao modelo de IA — apenas totais agregados por categoria/mês.
- **Exclusão Completa (LGPD Art. 18, VI):** na seção de conta/privacidade, você pode excluir permanentemente todos os seus dados e sua conta de autenticação via `public.delete_own_account()`.
