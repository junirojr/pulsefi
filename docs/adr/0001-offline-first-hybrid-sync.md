# ADR-0001: Arquitetura Offline-First com Sincronização Híbrida Plugável

- **Status:** Aceito
- **Data:** 2026-12-09 (retroativo — Core / Onda 1)
- **Contexto Técnico:** `src/services/cloud/*`, `src/hooks/useCloudAuthSync.js`, `src/services/syncStatusStore.js`

---

## Contexto

O PulseFi é um PWA de finanças pessoais com premissa de custo zero e uso imediato sem fricção de cadastro. Usuários podem querer testar o app offline, hospedar apenas localmente ou sincronizar entre dispositivos via Supabase ou Firebase.

## Decisão

Adotar **`localStorage` como fonte imediata de leitura/escrita** (offline-first) combinada a **drivers de nuvem plugáveis** (`localDriver`, `supabaseDriver`, `firebaseDriver`) e uma fila local de retry (`syncStatusStore.js`) para falhas transitórias de rede.

## Alternativas Consideradas

1. **Cloud-only (exigir login e API online em toda ação):** descartado por adicionar latência perceptível, impedir uso sem conta e falhar offline.
2. **IndexedDB / RxDB completo:** descartado por complexidade excessiva para o volume de registros de finanças pessoais (centenas a poucos milhares de linhas).

## Consequências

- **Positivas:** UX instantânea, modo convidado funcional no primeiro segundo e facilidade de trocar ou desabilitar o provedor de nuvem.
- **Negativas / Trade-offs:** exige disciplina de limpeza explícita no logout (`clearAccountLocalStorage()` em `src/services/cloud/cloudStorage.js`) e reconciliação cuidadosa ao entrar em nova conta.
