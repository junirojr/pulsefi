# PulseFi — Gestão Financeira de Assinaturas

**PulseFi** é uma aplicação web moderna, responsiva e instalável (**PWA**) para controle financeiro de assinaturas e serviços recorrentes. Projetada com estética Dark Mode inspirada em produtos SaaS financeiros (Linear / Stripe), funciona offline no navegador via `localStorage` e conta com camada híbrida plugável para sincronização em nuvem e alertas.

🔗 **Demo ao vivo:** [junirojr.github.io/pulsefi](https://junirojr.github.io/pulsefi/)

---

## ✨ Funcionalidades

- **Workspaces Independentes:** alterne entre *Pessoal & Trabalho*, *Pessoal* e *Trabalho* recalculando KPIs, orçamento, fluxo de caixa e gráficos em tempo real.
- **KPIs & Meta de Orçamento Mensal:**
  - **Total Mensal Projetado** (`Mensais + Anuais / 12` já convertidos para `R$`).
  - **Compromisso Anual** e **Ticket Médio**.
  - **Orçamento Mensal:** teto configurável com barra de progresso e alerta visual (verde, âmbar a partir de 80% e vermelho quando excedido).
- **Fluxo de Caixa 12 Meses:** gráfico de barras empilhadas destacando gastos mensais recorrentes, picos de renovações anuais no mês exato da cobrança e linha tracejada de referência do orçamento.
- **Alertas de 7 Dias + Marcar como Paga:** avança automaticamente a data de vencimento (+1 mês ou +1 ano), respeitando meses com menos dias.
- **Multi-moeda (BRL / USD):** cadastre serviços em `R$` ou `US$` com conversão automática, edição manual ou atualização online via AwesomeAPI.
- **Gráfico de Distribuição (Donut Chart):** alocação mensal por categoria (*Streaming*, *Software & Nuvem*, *Saúde & Fitness*, *Educação*, *Outros*).
- **Nuvem Híbrida Plugável (Fase 4):**
  - **Modo Local / Sandbox** pronto sem chaves externas (preserva uso offline como convidado).
  - **Adaptadores Firebase e Supabase:** login e sincronização automática de assinaturas, orçamento e taxa USD (configurável via `.env` ou direto no modal **Nuvem & Alertas**).
- **Notificações & Alertas por E-mail (Fase 4):**
  - Notificações nativas no navegador (Web Notifications API) com checagem diária automática e botão de teste.
  - Disparo de resumo por e-mail via **Webhook / Cloud Function** ou **EmailJS**.
- **Portabilidade de Dados & PWA:** exportação `.csv` (UTF-8 BOM), backup `.json`, `manifest.webmanifest`, ícones dedicados e Service Worker offline (`sw.js`).

---

## 🏗️ Arquitetura & Padrões de Código

O projeto adota **Clean Architecture leve** orientada a **KISS, DRY e YAGNI**, separando regras puras de negócio, integrações externas, estado React e apresentação:

```text
firestore.rules                    # Regras de segurança Cloud Firestore (owner-only + validação)
supabase/schema.sql                # Tabela PostgreSQL + políticas RLS para Supabase
cloud-functions/                   # Exemplo de Cloud Function / Edge Function para e-mail (Resend)
.env.example                       # Variáveis opcionais de build para Firebase / Supabase
public/
├── icons/                         # Ícones PWA (192x192, 512x512 e SVG)
├── manifest.webmanifest           # Manifesto PWA (standalone, dark theme)
└── sw.js                          # Service Worker offline-first seguro para GitHub Pages
src/
├── domain/                        # Regras puras de negócio (0 dependências de React/DOM)
│   ├── constants.js               # Categorias, workspaces, moedas, provedores e chaves
│   ├── formatters.js              # Formatação de moeda (BRL/USD), câmbio e datas
│   ├── subscriptions.js           # KPIs, orçamento, projeção 12 meses, câmbio e filtros
│   ├── alerts.js                  # Montagem de resumo e janela diária de alertas
│   └── mockData.js                # Dados iniciais realistas com datas dinâmicas
├── services/                      # Efeitos externos isolados (Browser / HTTP / Cloud)
│   ├── storageService.js          # Leitura/escrita segura no localStorage
│   ├── exchangeRateService.js     # Consulta online USD -> BRL (AwesomeAPI)
│   ├── transferService.js         # Exportação CSV/JSON e validação de importação JSON
│   ├── cloudSyncService.js        # Adaptador plugável (Local Sandbox, Firebase, Supabase)
│   └── notificationService.js     # Web Notifications API + disparo Webhook / EmailJS
├── hooks/                         # Estado e interações reutilizáveis
│   ├── useSubscriptions.js
│   ├── useUsdRate.js
│   ├── useMonthlyBudget.js
│   ├── useCloudAuthSync.js
│   ├── useAlerts.js
│   ├── usePwaInstall.js
│   ├── useToast.js
│   └── useClickOutside.js
├── components/                    # Componentes focados e legíveis (SRP)
│   ├── Header.jsx
│   ├── FinancialSummaryCard.jsx
│   ├── CashflowProjectionCard.jsx
│   ├── UpcomingBillsCard.jsx
│   ├── CategoryDistributionCard.jsx
│   ├── SubscriptionFilters.jsx
│   ├── SubscriptionRow.jsx
│   ├── SubscriptionModal.jsx
│   ├── CloudAccountModal.jsx
│   ├── MobileBottomNav.jsx
│   ├── CategoryIcon.jsx
│   ├── PulseFiLogo.jsx
│   └── Toast.jsx
└── App.jsx                        # Orquestrador fino compondo hooks e componentes
```

---

## ☁️ Como Conectar Firebase, Supabase ou Alertas por E-mail

1. **Firebase:** crie um projeto no Firebase Console, habilite **Authentication (Email/Password)** e **Firestore**, publique [`firestore.rules`](firestore.rules) e informe `VITE_FIREBASE_API_KEY` + `VITE_FIREBASE_PROJECT_ID` no `.env` (ou direto no modal **Nuvem & Alertas**).
2. **Supabase:** execute [`supabase/schema.sql`](supabase/schema.sql) no SQL Editor do seu projeto Supabase, habilite os provedores de Auth desejados (Email / Google) e informe `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`.
3. **E-mail Automático:** faça deploy do exemplo [`cloud-functions/send-email-alert.example.js`](cloud-functions/send-email-alert.example.js) (Vercel/Cloudflare/Firebase Functions) ou configure o **EmailJS** na aba **Alertas & E-mail**.

---

## 🚀 Rodando Localmente

```bash
cd pulsefi
npm install
npm test
npm run dev
```

Para gerar o bundle de produção:

```bash
npm run build
npm run preview
```

---

## 🌐 Deploy (GitHub Pages)

O workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) publica automaticamente a pasta `./dist` no GitHub Pages a cada `git push` na branch `main`.
