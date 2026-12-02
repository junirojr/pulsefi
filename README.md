# PulseFi — Gestão Financeira de Assinaturas

**PulseFi** é uma aplicação web moderna, responsiva e instalável (**PWA**) para controle financeiro de assinaturas e serviços recorrentes. Projetada com estética Dark Mode inspirada em produtos SaaS financeiros (Linear / Stripe), funciona integralmente no navegador com persistência em `localStorage`, suporte offline e backup portátil em JSON/CSV.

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
- **CRUD Completo & Busca Rápida (`⌘K` / `Ctrl+K`):** modal adaptativo (Dialog no desktop / Bottom Sheet no mobile), ordenação por vencimento, filtros por categoria e reset de dados demo.
- **Portabilidade de Dados:** exportação de planilha `.csv` (UTF-8 BOM) e exportação/importação de backup completo `.json`.
- **PWA Instalável Offline:** `manifest.webmanifest`, ícones PNG/SVG dedicados, botão nativo **Instalar App** e Service Worker (`sw.js`).

---

## 🏗️ Arquitetura & Padrões de Código

O projeto adota **Clean Architecture leve** orientada a **KISS, DRY e YAGNI**, separando regras puras de negócio, integrações externas, estado React e apresentação:

```text
public/
├── icons/                         # Ícones PWA (192x192, 512x512 e SVG)
├── manifest.webmanifest           # Manifesto PWA (standalone, dark theme)
└── sw.js                          # Service Worker offline-first seguro para GitHub Pages
src/
├── domain/                        # Regras puras de negócio (0 dependências de React/DOM)
│   ├── constants.js               # Categorias, workspaces, moedas, metas padrão e chaves
│   ├── formatters.js              # Formatação de moeda (BRL/USD), câmbio e datas
│   ├── subscriptions.js           # KPIs, orçamento, projeção 12 meses, câmbio e filtros
│   └── mockData.js                # Dados iniciais realistas com datas dinâmicas
├── services/                      # Efeitos externos isolados (Browser / HTTP)
│   ├── storageService.js          # Leitura/escrita segura no localStorage
│   ├── exchangeRateService.js     # Consulta online USD -> BRL (AwesomeAPI)
│   └── transferService.js         # Exportação CSV/JSON e validação de importação JSON
├── hooks/                         # Estado e interações reutilizáveis
│   ├── useSubscriptions.js        # CRUD, marcar como paga, reset e persistência
│   ├── useUsdRate.js              # Estado e atualização da cotação USD/BRL
│   ├── useMonthlyBudget.js        # Persistência e atualização do teto de orçamento
│   ├── usePwaInstall.js           # Captura do prompt nativo de instalação PWA
│   ├── useToast.js                # Feedback temporário com limpeza de timer
│   └── useClickOutside.js         # Fechamento por clique externo e tecla Escape (DRY)
├── components/                    # Componentes focados e legíveis (SRP)
│   ├── Header.jsx
│   ├── FinancialSummaryCard.jsx
│   ├── CashflowProjectionCard.jsx
│   ├── UpcomingBillsCard.jsx
│   ├── CategoryDistributionCard.jsx
│   ├── SubscriptionFilters.jsx
│   ├── SubscriptionRow.jsx
│   ├── SubscriptionModal.jsx
│   ├── MobileBottomNav.jsx
│   ├── CategoryIcon.jsx
│   ├── PulseFiLogo.jsx
│   └── Toast.jsx
└── App.jsx                        # Orquestrador fino compondo hooks e componentes
```

---

## 🛠️ Stack

- **React 18** + **Vite 5** (`base: './'`)
- **Tailwind CSS 3** (Dark Mode, fontes *Inter*, *Geist* e *JetBrains Mono*)
- **Recharts** (Donut Chart & Stacked Bar Chart 12 meses)
- **Lucide React** (ícones vetoriais)
- **PWA** (`manifest.webmanifest` + Service Worker nativo)
- **GitHub Actions** (build e deploy contínuo no GitHub Pages)

---

## 🚀 Rodando Localmente

```bash
cd pulsefi
npm install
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
