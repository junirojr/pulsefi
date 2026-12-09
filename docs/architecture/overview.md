# Arquitetura do Sistema — PulseFi

O **PulseFi** é uma aplicação web progressiva (**PWA**) **offline-first** construída com **React 18**, **Vite 6**, **Tailwind CSS 3** e **Recharts**, com persistência local imediata (`localStorage`) e sincronização híbrida plugável (Supabase PostgreSQL ou Firebase).

---

## 1. Camadas (Clean Architecture Leve)

```mermaid
flowchart TB
  subgraph UI["src/components/ (57 componentes)"]
    Views["views/ (DashboardTabView, SubscriptionsTabView)"]
    Layout["layout/ (MainNavigationTabs, AppModalsHost)"]
    CloudUI["cloud/ (CloudAuthForm, CloudProfilePanel, AlertsTab)"]
    Modals["Paineis e Modais Acessiveis PT-BR"]
  end

  subgraph Hooks["src/hooks/ (23 hooks)"]
    StateHooks["Estado React, Side-effects e Sincronizacao"]
  end

  subgraph Services["src/services/ (26 servicos)"]
    RestClient["supabaseRestClient.js (@ts-check)"]
    CloudDrivers["cloud/ (localDriver, supabaseDriver, firebaseDriver, oauthRedirect)"]
    Parsers["Parsers (.csv, .xlsx, .ofx, .pdf) e Exportacao"]
    External["Cambio, Cotacoes e Alertas"]
  end

  subgraph Domain["src/domain/ (29 modulos puros)"]
    PureRules["Regras de Negocio Puras (0 deps de React/DOM)"]
  end

  subgraph ExternalInfra["Infraestrutura & APIs Externas"]
    LocalStore[("localStorage / sessionStorage")]
    Supabase["Supabase (Auth, PostgREST, RLS, Edge Function ai-assistant)"]
    Firebase["Firebase (Auth + Firestore opcional)"]
    APIs["AwesomeAPI / CoinGecko / Brapi / EmailJS"]
  end

  UI --> Hooks
  Hooks --> Services
  Hooks --> Domain
  Services --> Domain
  Services --> LocalStore
  Services --> Supabase
  Services --> Firebase
  Services --> APIs
```

### Responsabilidades por Camada

- **`src/domain/` (29 módulos):** lógica pura e determinística (cálculos de Sobra Prevista, conciliação, parcelas, simulador de dívidas, KPIs consolidados, parsers de NLP e regras de categorização). Recebe datas (`new Date()`) e câmbio (`usdRate`) por parâmetro — 100% testável em Node/Vitest sem DOM.
- **`src/services/` (26 módulos):** persistência local/nuvem, cliente PostgREST compartilhado (`supabaseRestClient.js`), drivers plugáveis em `src/services/cloud/`, fila de retry (`syncStatusStore.js`), câmbio (`exchangeRateService.js`), cotações (`marketQuotesService.js`), MFA (`mfaService.js`) e parsers de extrato (`statementParserService.js`).
- **`src/hooks/` (23 módulos):** orquestração de estado React, sincronização híbrida (`useCloudAuthSync.js`), atalho de privacidade (`usePrivacyMode.js`), instalação PWA (`usePwaInstall.js`) e hooks por domínio (`useLedger`, `useMonthlyCashflow`, `useDebts`, `useSavingsGoals`, `useInvestments`, `useCreditCards`, `useAiAssistant`, `useWave9State`).
- **`src/components/` (57 módulos):** interface responsiva e acessível em PT-BR (`role="dialog"`, fechamento com `Escape`, `<label htmlFor>` pareado com `id`), modularizada em views (`views/`), layout (`layout/`) e fluxos de conta (`cloud/`).

---

## 2. Fluxo Offline-First & Sincronização Híbrida

Toda escrita atualiza primeiro o estado local (`localStorage`) para resposta instantânea na UI. Quando há sessão autenticada (`supabase` ou `firebase`), o serviço sincroniza em segundo plano e registra falhas transitórias na fila de retry (`syncStatusStore.js`).

```mermaid
sequenceDiagram
  actor User as Usuario
  participant UI as Componente React
  participant Hook as Hook de Dominio
  participant Domain as src/domain/
  participant Storage as localStorage
  participant Sync as Service / supabaseRestClient
  participant Cloud as Supabase PostgREST

  User->>UI: Cria ou edita registro
  UI->>Hook: Dispara acao
  Hook->>Domain: Valida e calcula regras puras
  Domain-->>Hook: Registro normalizado
  Hook->>Storage: Persiste snapshot local imediato
  Hook-->>UI: Atualiza interface sem latencia

  alt Sessao autenticada (Supabase)
    Hook->>Sync: Envia operacao para nuvem
    Sync->>Cloud: HTTP REST + Bearer JWT + apikey
    alt Sucesso (2xx)
      Cloud-->>Sync: Dados confirmados
      Sync-->>Hook: Status synced
    else Falha de rede / 5xx
      Sync-->>Hook: Enfileira retry em syncStatusStore
    end
  end
```

---

## 3. Drivers de Nuvem Plugáveis (`src/services/cloud/`)

O provedor é selecionado por variável de ambiente (`VITE_CLOUD_PROVIDER`) ou configurado em modo self-hosted pelo usuário no modal de conta (`cloudStorage.js`):

| Driver | Arquivo | Uso |
| :--- | :--- | :--- |
| `local` | `src/services/cloud/localDriver.js` | Modo convidado / offline puro (padrão sem `.env`) |
| `supabase` | `src/services/cloud/supabaseDriver.js` | Provedor principal de produção (Auth, PostgREST, MFA e Edge Function) |
| `firebase` | `src/services/cloud/firebaseDriver.js` | Provedor alternativo (Firebase Auth + Firestore) |
| OAuth PKCE | `src/services/cloud/oauthRedirect.js` | Fluxo OAuth com `PKCE_VERIFIER_STORAGE_KEY` em `sessionStorage` |

---

## 4. Qualidade, Gates & Toolchain

- **Lint:** ESLint 9 (`eslint.config.js`) com regras de Explicit Flow Coding e React Hooks.
- **Typecheck:** `tsc -p jsconfig.json --noEmit` com JSDoc (`@ts-check` em módulos críticos).
- **Testes Unitários/Integração:** Vitest 3 (`npm test`) cobrindo domínio, serviços e hooks.
- **Testes E2E:** Playwright (`npm run test:e2e`) executando smoke tests em Chromium contra `vite preview`.
- **Build de Produção:** Vite 6 (`npm run build`) com code-splitting (`react-vendor`, `charts-vendor`, `icons-vendor`) e injeção automática de CSP estrita.
