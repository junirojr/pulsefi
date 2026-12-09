# Guia de Início Rápido

O **PulseFi** funciona imediatamente no seu navegador sem exigir cadastro prévio. Você escolhe se quer manter tudo apenas no dispositivo ou sincronizar na nuvem.

---

## 1. Modo Local (Offline-First) vs. Nuvem

- **Modo Convidado (Local):** todos os dados ficam salvos no `localStorage` do navegador com resposta instantânea e suporte offline.
- **Modo Nuvem (Supabase / Firebase):** acesse o botão de conta no cabeçalho (`CloudAccountModal`) para criar conta ou entrar. Seus dados locais são sincronizados e mantidos isolados por usuário via Row Level Security (RLS).

> **Importante:** ao sair da conta (`signOut`), o PulseFi limpa automaticamente os dados do usuário do `localStorage` para garantir privacidade em dispositivos compartilhados.

---

## 2. Welcome Hero & Checklist Inicial

No primeiro acesso com base zerada, o PulseFi exibe o **Welcome Hero** com um checklist interativo ao vivo guiando os primeiros passos:
1. Cadastrar sua primeira receita prevista ou saldo bancário.
2. Registrar uma conta a pagar ou assinatura.
3. Explorar a **Sobra Prevista** no Dashboard.

---

## 3. Instalando como App (PWA)

- **Desktop (Chrome / Edge):** clique no ícone de instalação na barra de endereço ou no banner de instalação do PulseFi.
- **Celular (Android / iOS):** use *Adicionar à tela inicial* no menu do navegador.

---

## 4. Atalhos & Dicas Rápidas

- **`Shift+P` (Modo Privacidade):** oculta instantaneamente todos os valores monetários na tela.
- **`Escape`:** fecha qualquer modal aberto.
- **Entrada Rápida (NLP):** digite gastos em linguagem natural direto na barra rápida do Extrato (ex.: `Almoço 45,90 hoje`).
