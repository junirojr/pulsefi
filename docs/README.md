# Hub de Conhecimento — PulseFi (OKF)

Este diretório centraliza a base de conhecimento técnico do **PulseFi**, estruturada segundo o **Open Knowledge Framework (OKF)**.

---

## Princípios do OKF no PulseFi

1. **Docs-as-Code:** toda documentação vive no Git junto ao código, passa por revisão em PR e acompanha a evolução das entregas.
2. **Fonte Única de Verdade (SSOT):** decisões arquiteturais, modelo de dados, controles de segurança e runbooks residem aqui — sem conhecimento preso apenas em histórico de chat ou memória.
3. **Formato Aberto & Visual:** uso exclusivo de Markdown padrão + diagramas Mermaid versionáveis.
4. **Taxonomia por Audiência:** separação clara entre **arquitetura/decisões/operação** (`docs/`) e **guias de produto/usuário** (`wiki/`).
5. **Atualização Contínua (Freshness):** o Definition of Done em [`CONTRIBUTING.md`](../CONTRIBUTING.md) define exatamente qual documento atualizar em cada tipo de PR.

---

## Mapa de Navegação

### 1. Arquitetura & Segurança
| Documento | Conteúdo | Audiência |
| :--- | :--- | :--- |
| [`architecture/overview.md`](architecture/overview.md) | Camadas Clean Architecture, fluxo offline-first, sync híbrido e mapa de módulos | Engenharia / Agentes |
| [`architecture/data-model.md`](architecture/data-model.md) | DER das 18 tabelas Supabase, 5 RPCs, anti-dupla-contagem e chaves `localStorage` | Engenharia / DBA |
| [`architecture/security-privacy.md`](architecture/security-privacy.md) | CSP estrita, fontes self-hosted, MFA/RLS, OAuth PKCE, Edge Function IA e LGPD | Segurança / Engenharia |

### 2. Architecture Decision Records (ADRs)
| ADR | Decisão | Status |
| :--- | :--- | :--- |
| [`adr/0000-template.md`](adr/0000-template.md) | Template padrão para novos ADRs | Referência |
| [`adr/0001-offline-first-hybrid-sync.md`](adr/0001-offline-first-hybrid-sync.md) | Persistência local imediata (`localStorage`) + drivers plugáveis de nuvem | Aceito |
| [`adr/0002-postgrest-client-over-sdk.md`](adr/0002-postgrest-client-over-sdk.md) | Cliente PostgREST unificado (`supabaseRestClient.js`) em vez de SDK pesado no bundle | Aceito |
| [`adr/0003-anti-double-counting-ledger.md`](adr/0003-anti-double-counting-ledger.md) | Chaves estrangeiras anuláveis + índices únicos parciais em `transactions` | Aceito |
| [`adr/0004-explicit-flow-and-clean-architecture.md`](adr/0004-explicit-flow-and-clean-architecture.md) | Domínio puro (`src/domain/`) + Explicit Flow Coding via ESLint 9 | Aceito |
| [`adr/0005-csp-and-self-hosted-fonts.md`](adr/0005-csp-and-self-hosted-fonts.md) | Injeção de CSP estrita no build Vite + fontes self-hosted (`@fontsource/*`) | Aceito |
| [`adr/0006-ai-edge-function-proxy-and-cost-control.md`](adr/0006-ai-edge-function-proxy-and-cost-control.md) | Proxy IA via Edge Function, roteamento de modelos e estratégia `$0`-first | Aceito |

### 3. Runbooks & Operação
| Documento | Conteúdo |
| :--- | :--- |
| [`runbooks/setup-supabase.md`](runbooks/setup-supabase.md) | Provisionamento completo do Supabase (schema, Auth, MFA, Redirect URLs e GitHub Actions) |
| [`runbooks/deploy-and-ci.md`](runbooks/deploy-and-ci.md) | Pipeline CI/CD (`deploy.yml`), varredura OWASP ZAP, preview local e rollback |
| [`ai-assistant-setup.md`](ai-assistant-setup.md) | Configuração da Edge Function `ai-assistant`, secrets LLM e estratégia de custos |

### 4. Banco de Dados & Migrações Históricas
- **Schema consolidado (fonte de verdade para novos ambientes):** [`supabase/schema.sql`](../supabase/schema.sql)
- **Migrações históricas de referência:**
  - [`supabase_wave8_migration.sql`](supabase_wave8_migration.sql) (Cartões & Orçamentos por Categoria)
  - [`supabase_wave9_migration.sql`](supabase_wave9_migration.sql) (Parcelamentos no Cartão, Contas Bancárias & Despesas Compartilhadas)
  - [`supabase_wave10_ai_migration.sql`](supabase_wave10_ai_migration.sql) (Cota mensal e RPCs do Assistente IA)
  - [`supabase_security_hardening_migration.sql`](supabase_security_hardening_migration.sql) (Hardening de MFA/AAL2 e políticas restritivas)

### 5. Wiki do Produto & Governança
- **Wiki (Guia do Usuário & Operação):** [`wiki/Home.md`](../wiki/Home.md) (sincronizada com a GitHub Wiki via [`.github/workflows/sync-wiki.yml`](../.github/workflows/sync-wiki.yml))
- **Governança na raiz:** [`README.md`](../README.md) · [`HANDOFF.md`](../HANDOFF.md) · [`CHANGELOG.md`](../CHANGELOG.md) · [`CONTRIBUTING.md`](../CONTRIBUTING.md) · [`SECURITY.md`](../SECURITY.md)
