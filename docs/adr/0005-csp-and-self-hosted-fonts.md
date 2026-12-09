# ADR-0005: CSP Estrita em Produção e Fontes Self-Hosted

- **Status:** Aceito
- **Data:** 2026-12-09 (retroativo — Hardening de Segurança)
- **Contexto Técnico:** `vite.config.js`, `package.json` (`@fontsource/*`), `.github/workflows/zap-baseline.yml`

---

## Contexto

Como o PulseFi é hospedado como PWA estático no GitHub Pages, não há servidor HTTP customizado para injetar cabeçalhos de segurança. Além disso, fontes carregadas de CDNs externos (como Google Fonts) exigiam relaxar `style-src`/`font-src` na CSP e traziam risco de disponibilidade e SRI.

## Decisão

1. Empacotar as fontes localmente via **`@fontsource/geist`**, **`@fontsource/inter`** e **`@fontsource/jetbrains-mono`**.
2. Injetar uma **Content Security Policy (CSP) estrita** na tag `<head>` durante `vite build` via plugin `createProductionCspPlugin` em [`vite.config.js`](../../vite.config.js), restringindo `script-src 'self'`, `worker-src 'self'`, `object-src 'none'` e listando explicitamente todas as origens permitidas em `connect-src`.

## Alternativas Consideradas

1. **Manter fontes em CDN externo:** rejeitado por violar endurecimento de CSP/SRI.
2. **Aplicar CSP também em `vite dev`:** rejeitado porque o HMR do Vite utiliza scripts/websockets incompatíveis com `script-src 'self'`.

## Consequências

- **Positivas:** proteção robusta contra XSS e exfiltração para domínios não autorizados; funcionamento 100% offline das fontes.
- **Negativas / Trade-offs:** qualquer nova API externa adicionada em `fetch` exige atualização explícita de `connectSources` em `vite.config.js`.
