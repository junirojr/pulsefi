# PulseFi Wave 10 — Setup do Assistente IA (Supabase Edge Function)

Este guia configura o proxy seguro da IA no Supabase mantendo a `GEMINI_API_KEY` fora do frontend e aplicando cota mensal por usuário.

## 1. Aplicar migração SQL no Supabase

Execute o arquivo [`docs/supabase_wave10_ai_migration.sql`](./supabase_wave10_ai_migration.sql) no **SQL Editor** do painel Supabase.

Ele cria:
- Tabela `public.ai_usage_monthly` com RLS restrito a `auth.uid() = user_id`
- RPCs atômicos `public.consume_ai_quota` e `public.get_ai_quota`
- Exclusão dos dados de uso dentro de `public.delete_own_account()` (LGPD)

## 2. Configurar secrets e publicar a Edge Function

No diretório do projeto, com a [Supabase CLI](https://supabase.com/docs/guides/cli) autenticada e linkada ao projeto:

```bash
supabase secrets set GEMINI_API_KEY="sua-chave-gemini-aqui"
supabase secrets set AI_MODEL="gemini-3.5-flash-lite"
supabase secrets set AI_MONTHLY_LIMIT="30"

supabase functions deploy ai-assistant --no-verify-jwt
```

> **Nota:** `--no-verify-jwt` permite o preflight CORS `OPTIONS` sem bloqueio no gateway; a função valida manualmente o JWT via `supabase.auth.getUser()` em toda requisição `POST` e restringe `Origin` para `https://junirojr.github.io`, `localhost` e `ALLOWED_ORIGINS` (opcional, separado por vírgula).

### Secrets opcionais para baratear texto (`chat` e `categorize_batch`)

Por padrão, todas as ações usam o Gemini (`GEMINI_API_KEY`). Para rotear texto para **Groq** ou **OpenRouter** mantendo o Gemini para recibos e fallback automático:

```bash
supabase secrets set TEXT_AI_PROVIDER="groq"          # ou "openrouter"
supabase secrets set TEXT_AI_API_KEY="sua-chave-groq"
supabase secrets set TEXT_AI_MODEL="llama-3.1-8b-instant"
```

## 3. Estratégia de redução de custos ativa no app

1. **Regras locais primeiro (`$0`)**: `categorizationRules` + `statementIntelligence` resolvem padrões conhecidos antes de qualquer chamada externa.
2. **Cache local (`$0`)**: descrições já classificadas pela IA ficam salvas em `pulsefi_ai_category_cache_v1`.
3. **Auto-aprendizado (`$0`)**: usuário pode salvar padrões retornados pela IA como regras permanentes.
4. **Lote único (`batching`)**: até 25 descrições inéditas vão em 1 única requisição.
5. **Contexto enxuto**: o chat envia apenas totais agregados sem CPF, e-mail ou número de conta/cartão.
6. **Compressão de recibo**: fotos são redimensionadas para até 1024px em JPEG antes do envio.
