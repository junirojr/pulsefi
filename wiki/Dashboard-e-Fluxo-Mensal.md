# Dashboard e Fluxo Mensal

O Dashboard do **PulseFi** foi desenhado para responder rapidamente a uma pergunta central: *"Quanto vai sobrar no fim do mês e qual é a saúde do meu patrimônio?"*.

---

## 1. KPIs Executivos (`ConsolidatedKpisCard`)

- **Patrimônio Líquido:** consolida saldos bancários + investimentos − dívidas em aberto.
- **Comprometimento da Renda:** percentual da renda comprometido por contas, assinaturas e parcelas.
- **Runway (Fôlego Financeiro):** quantos meses sua reserva/liquidez sustenta suas despesas atuais.
- **Taxa de Poupança:** proporção da renda direcionada para reserva, metas e investimentos.
- **Evolução Real (6M) & Fluxo Projetado (12M):** gráficos empilhados e de tendência para acompanhar o histórico e antecipar meses apertados.

---

## 2. Sobra Prevista (`ProjectedSurplusCard`)

Card protagonista do fluxo mensal com **Progressive Disclosure**:

- Calcula automaticamente: `Receitas Previstas − Contas a Pagar − Assinaturas Ativas − Parcelas de Dívidas − Aportes de Metas`.
- Exibe também a visão **Após metas**, mostrando o saldo realmente livre depois das reservas planejadas.
- Usa seletor mensal (`< Mês Ano >`) para simular meses futuros ou revisar meses passados.

---

## 3. Fluxo do Mês & Calendário Unificado

- **Fluxo do Mês (`MonthlyCashflowPanel`):** liste receitas previstas e contas a pagar, clone itens recorrentes para o próximo mês e marque como **Recebida** ou **Paga** com **1 clique**.
- **Ponte Anti-Dupla-Contagem:** ao marcar uma conta/receita como paga/recebida, o PulseFi cria automaticamente o lançamento correspondente no Extrato vinculado por ID único, sem somar duas vezes na Sobra Prevista.
- **Calendário Unificado (`BillingCalendarCard`):** visualize todos os vencimentos e entradas no calendário mensal com filtros (`Todos | Receitas | Contas | Assinaturas`).
- **Alertas Mês a Mês (MoM) & Saldos Bancários:** acompanhe variações relevantes de gasto por categoria e mantenha o saldo de cada conta atualizado.
