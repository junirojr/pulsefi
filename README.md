# PulseFi — Dashboard de Controle de Assinaturas

**PulseFi** é uma aplicação web moderna, responsiva e 100% estática para gerenciamento financeiro de assinaturas e serviços recorrentes. Projetada com visual Dark Mode inspirado em produtos SaaS financeiros, funciona diretamente no navegador usando `localStorage` e está pronta para hospedagem gratuita no **GitHub Pages**.

---

## ✨ Funcionalidades Principais

- **Cards de KPI em Tempo Real:**
  - **Gasto Mensal Estimado:** Soma automática das assinaturas mensais com o valor proporcional das assinaturas anuais (`Anual / 12`).
  - **Projeção Anual Total:** Estimativa do impacto financeiro acumulado em 12 meses.
  - **Alerta de Próximos Vencimentos:** Identifica e destaca serviços com cobrança prevista para os próximos 7 dias.
- **Gráfico de Distribuição (Donut Chart):**
  - Visualização interativa dos gastos mensais equivalentes divididos por categoria (*Streaming*, *Software & Nuvem*, *Saúde & Fitness*, *Educação*, *Outros*).
- **CRUD Completo com Persistência (`localStorage`):**
  - Adição, edição e exclusão de assinaturas através de modal intuitivo.
  - Pré-carregamento automático de **5 assinaturas de demonstração** com datas dinâmicas na primeira visita.
  - Ordenação automática pela data de vencimento mais próxima, busca por nome, filtro por categoria e botão para **Resetar Dados Demo**.
- **Exportação para CSV:**
  - Exportação instantânea de todas as assinaturas cadastradas em arquivo `.csv` compatível com Excel e Google Sheets (codificação UTF-8 com BOM).

---

## 🛠️ Tecnologias Utilizadas

- **[React 18](https://react.dev/)** — Biblioteca para construção da interface de usuário
- **[Vite](https://vitejs.dev/)** — Bundler rápido com `base: './'` configurado para GitHub Pages
- **[Tailwind CSS](https://tailwindcss.com/)** — Estilização utilitária Dark Mode (`slate-950`, `slate-900`, `indigo-500`, `emerald-400`)
- **[Recharts](https://recharts.org/)** — Gráfico de rosca responsivo e interativo
- **[Lucide React](https://lucide.dev/)** — Ícones vetoriais modernos

---

## 🚀 Como Rodar Localmente

1. **Acesse a pasta do projeto:**
   ```bash
   cd pulsefi
   ```

2. **Instale as dependências:**
   ```bash
   npm install
   ```

3. **Inicie o servidor de desenvolvimento:**
   ```bash
   npm run dev
   ```

4. Abra o endereço exibido no terminal (geralmente `http://localhost:5173`).

---

## 🌐 Como Fazer Deploy no GitHub Pages

O arquivo `vite.config.js` já está configurado com `base: './'`, garantindo que todos os caminhos de assets funcionem em qualquer subdiretório do GitHub Pages.

### Opção 1: Deploy manual da pasta `dist` (via `gh-pages`)

1. Instale o pacote `gh-pages` como dependência de desenvolvimento:
   ```bash
   npm install -D gh-pages
   ```
2. Gere a build de produção:
   ```bash
   npm run build
   ```
3. Publique a pasta `dist` na branch `gh-pages`:
   ```bash
   npx gh-pages -d dist
   ```
4. No seu repositório do GitHub, acesse **Settings > Pages** e selecione a branch `gh-pages`.

### Opção 2: Deploy via GitHub Actions

1. Faça o commit e push do projeto para o seu repositório no GitHub.
2. Em **Settings > Pages**, em **Build and deployment**, escolha **GitHub Actions** e utilize o workflow padrão de **Static HTML / Vite** apontando para o diretório `./dist` gerado por `npm run build`.
