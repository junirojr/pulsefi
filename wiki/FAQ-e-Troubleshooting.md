# FAQ e Troubleshooting

---

## Perguntas Frequentes (Usuário)

### 1. Meus dados somem se eu usar sem conta?
No modo convidado, os dados ficam no `localStorage` do seu navegador. Se você limpar os dados do site ou trocar de dispositivo, eles não estarão lá. Para sincronizar entre dispositivos, entre com uma conta Supabase no modal de conta.

### 2. Troquei de conta no mesmo navegador. A outra pessoa vê meus dados?
Não. Ao clicar em **Sair**, o PulseFi executa `clearAccountLocalStorage()`, apagando todas as chaves de usuário armazenadas localmente.

### 3. Como oculto os valores na tela em local público?
Pressione **`Shift+P`** a qualquer momento para ativar ou desativar o **Modo Privacidade**.

### 4. Marquei uma conta como Paga. Vai duplicar no Extrato?
Não. O PulseFi vincula o lançamento criado no Extrato pelo ID da conta (`payable_bill_id`) e garante unicidade tanto na lógica de domínio quanto no banco de dados.

---

## Troubleshooting Técnico (Mantenedores)

### Erro `schannel` / `SEC_E_UNTRUSTED_ROOT` no `git` (Windows)
Configure o backend SSL para OpenSSL no repositório local:
```bash
git config http.sslBackend openssl
```

### Nova API externa bloqueada no build de produção
A CSP de produção em `vite.config.js` bloqueia qualquer domínio não listado em `connectSources`. Adicione a origem (ex.: `https://api.exemplo.com`) em `vite.config.js` e faça novo build.

### Assistente IA retorna erro de CORS ou `401`
1. Confirme que a Edge Function foi publicada com `--no-verify-jwt` (necessário para preflight `OPTIONS`).
2. Verifique se o domínio de origem está permitido (`https://junirojr.github.io`, `ALLOW_LOCAL_ORIGINS=true` para localhost, ou `ALLOWED_ORIGINS`).
3. Confira o guia completo em [`docs/ai-assistant-setup.md`](https://github.com/junirojr/pulsefi/blob/main/docs/ai-assistant-setup.md).

### A GitHub Wiki ainda não aparece após o push
O repositório `pulsefi.wiki.git` só é criado pelo GitHub após clicar uma única vez em **Wiki → Create the first page** na interface web do repositório. Depois dessa inicialização, o workflow `sync-wiki.yml` sincroniza `wiki/` automaticamente a cada push na `main`.
