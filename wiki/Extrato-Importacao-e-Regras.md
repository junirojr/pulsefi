# Extrato, Importação e Regras

A aba **Extrato** concentra tudo o que já aconteceu de fato, com ferramentas para reduzir digitação manual ao mínimo.

---

## 1. Entrada Rápida em Linguagem Natural (`QuickTextEntryBar`)

Digite frases curtas no topo do Extrato, como:
- `Mercado 185,50 ontem`
- `Uber 28,90 transporte`
- `Freelance +1200`

O parser local identifica valor, tipo (receita/despesa), data e categoria sugerida antes de salvar.

---

## 2. Importação de Extratos (`.csv`, `.xlsx`, `.ofx`, `.pdf`)

1. Clique em **Importar Extrato** (`StatementImportModal`).
2. Selecione o arquivo do seu banco ou cartão (processado **100% no navegador**, sem enviar o arquivo bruto para servidores).
3. Revise a pré-visualização com mapeamento editável de colunas.
4. **Deduplicação automática:** cada linha recebe um `import_hash` único, impedindo lançamentos repetidos ao reimportar o mesmo período.

---

## 3. Regras de Categorização & Recorrências

- **Regras Automáticas (`CategorizationRulesModal`):** defina padrões (`contains`, `starts_with`, `exact`) com prioridade para classificar lançamentos futuros e importados em `$0`.
- **Auto-Conciliação (`ReconciliationCard`):** sugere vínculos entre lançamentos importados e contas/receitas previstas do mês.
- **Detecção de Recorrências:** identifica cobranças repetidas no extrato e sugere transformá-las em assinaturas ou contas recorrentes.

---

## 4. Previsto vs. Realizado & Relatório Mensal

- Compare **Previsto vs. Realizado por Categoria** diretamente no Extrato e acompanhe os **Orçamentos por Categoria** (`CategoryBudgetsCard`).
- Exporte o **Relatório Mensal** (`MonthlyReportModal`) em **CSV** (protegido contra CSV Injection) ou **PDF** via impressão limpa (`@media print`).
