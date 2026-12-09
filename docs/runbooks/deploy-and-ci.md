# Runbook — Deploy, CI/CD e Rollback

Este runbook documenta a esteira de integração contínua, publicação no GitHub Pages, varredura de segurança e procedimentos de rollback do **PulseFi**.

---

## 1. Pipeline Principal ([`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml))

Disparado automaticamente em:
- `push` na branch `main` (executa build + deploy no GitHub Pages)
- `pull_request` para `main` (executa apenas os checks de qualidade e E2E, sem publicar)
- `workflow_dispatch` (execução manual)

### Etapas do Job `build` (Node 22)
1. `npm ci`
2. `npm run lint -- --quiet` (ESLint 9 — Explicit Flow Coding + React Hooks)
3. `npm run typecheck` (`tsc -p jsconfig.json --noEmit`)
4. `npm test` (suíte Vitest: domínio, serviços e hooks)
5. `npm run build` (gera `./dist` e injeta a CSP estrita de produção)
6. `npx playwright install --with-deps chromium` + `npm run test:e2e` (smoke E2E contra `vite preview`)
7. Upload do artefato `./dist` e deploy via `actions/deploy-pages@v4` (apenas em `main`).

---

## 2. Varredura Passiva de Segurança ([`.github/workflows/zap-baseline.yml`](../../.github/workflows/zap-baseline.yml))

1. Acesse **Actions → OWASP ZAP Baseline Scan → Run workflow**.
2. O workflow executa `zaproxy/action-baseline@v0.14.0` contra `https://junirojr.github.io/pulsefi/` e publica o relatório como artefato `zap-baseline-report`.

---

## 3. Validação Local Antes do PR

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Para inspecionar manualmente o build de produção com CSP ativa:

```bash
npm run preview
```

---

## 4. Rollback em Caso de Regressão na `main`

1. Identifique o commit problemático com `git log -n 5 --oneline`.
2. Crie uma branch de reversão a partir da `main`:
   ```bash
   git checkout main
   git pull origin main
   git checkout -b fix/revert-<hash>
   git revert <hash>
   ```
3. Valide os gates locais (`lint`, `typecheck`, `test`, `build`, `test:e2e`), abra PR e faça squash-merge na `main`.
4. O workflow `deploy.yml` republicará automaticamente a versão estável no GitHub Pages.
