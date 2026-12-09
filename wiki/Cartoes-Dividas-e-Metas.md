# Cartões, Dívidas e Metas

O **PulseFi** conecta suas obrigações futuras, compras parceladas, acertos com outras pessoas e metas de economia diretamente ao fluxo mensal.

---

## 1. Cartões de Crédito (`CreditCardsPanel`)

- Cadastre seus cartões com **limite**, **dia de fechamento**, **dia de vencimento**, bandeira e últimos 4 dígitos.
- Registre **compras parceladas** (2x a 48x) informando o primeiro mês de faturamento (`card_installments`) para visualizar o comprometimento futuro mês a mês.

---

## 2. Dívidas Formais & Informais (`DebtsPanel`)

- **Contrapartes (`counterparties`):** cadastre pessoas ou instituições (com telefone/Pix opcional).
- **Dívidas Formais (`kind: formal`):** empréstimos ou financiamentos com cronograma mensal automático de parcelas (`1/N`, respeitando fim de mês).
- **Dívidas Informais (`kind: informal`):** conta corrente aberta entre pessoas com lançamentos de cobrança (`charge`) e pagamento (`payment`), calculando o saldo líquido (`Σ Charges − Σ Payments`) para o que você deve (`owe`) ou tem a receber (`owed`).
- **Simulador de Quitação (`DebtPayoffSimulatorCard`):** simule estratégias de amortização para reduzir juros e prazo.
- **Despesas Compartilhadas (`SharedExpensesCard`):** divida contas entre duas pessoas com percentual configurável (ex.: 50/50 ou 70/30).

---

## 3. Metas & Reserva de Emergência (`GoalsPanel` & `EmergencyFundCard`)

- Crie metas de economia (`goal`) ou reserva (`reserve`) com valor-alvo, valor atual e aporte mensal planejado.
- O card de **Reserva de Emergência** cruza seus saldos marcados com `include_in_emergency` com sua média de gastos para calcular quantos meses de proteção você já possui.
- Os aportes planejados são refletidos na linha **Após metas** da Sobra Prevista.
