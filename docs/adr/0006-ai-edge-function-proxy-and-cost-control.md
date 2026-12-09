# ADR-0006: Proxy de IA via Edge Function, Roteamento de Modelos e Controle de Custos

- **Status:** Aceito
- **Data:** 2026-12-09 (retroativo — Onda 10, PRs #42–#44)
- **Contexto Técnico:** `supabase/functions/ai-assistant/index.ts`, `src/domain/aiAssistant.js`, `src/services/aiAssistantService.js`

---

## Contexto

A Onda 10 introduziu chat financeiro e categorização inteligente/leitura de recibos. Chamar APIs de LLM diretamente do navegador exporia a `GEMINI_API_KEY` no bundle público do GitHub Pages e impediria controle de cota por usuário.

## Decisão

1. Centralizar todas as chamadas externas de LLM na Supabase Edge Function **`ai-assistant`**, com validação manual de JWT (`supabase.auth.getUser()`), CORS restrito por allowlist, cota mensal atômica (`consume_ai_quota`) e guardrails anti-jailbreak.
2. Aplicar estratégia **`$0`-first** no cliente: regras locais + cache (`pulsefi_ai_category_cache_v1`) + lote único de até 25 descrições + compressão de recibos (máx. 1024px JPEG).
3. Permitir roteamento opcional de texto (`chat` e `categorize_batch`) para **Groq** ou **OpenRouter** mantendo **Gemini** para visão/recibos e fallback automático.

## Alternativas Consideradas

1. **Exigir que cada usuário cole sua própria API key no navegador:** alta fricção de UX e risco de vazamento no `localStorage`.
2. **Usar apenas um modelo pago para tudo:** aumentaria custo mesmo para tarefas simples de classificação textual.

## Consequências

- **Positivas:** chave protegida no backend, custo previsível com teto mensal por usuário e privacidade reforçada (apenas totais agregados sem PII saem do navegador).
- **Negativas / Trade-offs:** requer deploy da Edge Function (`--no-verify-jwt`) e configuração de secrets na CLI do Supabase.
