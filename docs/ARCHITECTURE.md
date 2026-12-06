# Arquitetura — Juris One

## Visão geral

| Camada | Tecnologia | Observação |
|---|---|---|
| Frontend | React 18 + TypeScript + Vite (SPA) | 100% das rotas com lazy-load (`src/App.tsx`) |
| UI | shadcn/ui (Radix) + Tailwind | Identidade: azul-marinho, dourado, branco |
| Estado remoto | supabase-js + TanStack Query (parcial) | Muitas telas usam `useEffect` + supabase direto |
| Banco | Supabase Postgres com RLS | ~296 migrations em `supabase/migrations` |
| Autenticação | Supabase Auth | Papéis em `user_roles`, permissões finas em `user_permissions`, `has_permission()` |
| Arquivos | Supabase Storage (buckets privados) | Documentos de clientes |
| Servidor | ~70 Supabase Edge Functions (Deno) | `supabase/functions/*` |
| Worker | `deploy/vps/worker.mjs` (opcional) | Agentes do escritório virtual |
| Hospedagem web | Hostinger (Apache, `public/.htaccess`) — `app.julianaaraujoadvocacia.com` | Há também `vercel.json` (legado/alternativo) |
| CI | GitHub Actions `quality.yml` (push/PR na `main`) | tsc, vitest, testes SQL (PGlite/Postgres), build |

## Portais

- `/` — portal interno (equipe). `src/components/layout/AppLayout.tsx` define o menu por permissão.
- `/portal-parceiro` — advogados parceiros.
- `/portal-cliente` — clientes.

## Mapa de módulos (alvo Juris One → onde está hoje)

| Grupo | Módulo | Rota / implementação |
|---|---|---|
| Principal | Dashboard individual ("Meu dia") | `/` (`src/pages/Dashboard.tsx`, aba Meu dia) |
| Principal | Dashboard da gestora | `/painel-juliana`, `/dashboard-gestor` |
| Principal | **Operação Escritório em Dia** (mutirão) | `/escritorio-em-dia` (`src/pages/mutirao`) — **novo** |
| Jurídico | Clientes (cadastro único PF/PJ) | `/clientes`, ficha `/clientes/:id` (abas, incl. **Casos** — nova) |
| Jurídico | **Pré-processual** | `/pre-processual` (`src/pages/pre-processual`) — **novo** |
| Jurídico | Processos (DataJud/CNJ) | `/processos` |
| Jurídico | Controladoria / central de tarefas | `/controladoria` (`controladoria_itens`) |
| Jurídico | Documentos e editor | `/documentos` (TipTap) |
| Operacional | Agenda (Google Calendar) | `/agenda`, Edge `google-calendar`, `controladoria-sync-calendar` |
| Operacional | Diligências | `/diligencias` |
| Gestão | Financeiro | `/financeiro/*` |
| Gestão | Marketing | `/marketing` (gestora) |
| Gestão | RH e equipe | `/equipe/*` |
| Administração | Configurações, usuários, integrações, auditoria | `/configuracoes/*`, `/usuarios` |

## Princípio central de dados

**Cadastro único:** cliente vive só em `clientes`. Casos (`casos_juridicos`), contratos
(`honorarios_contratos`), processos (`processos`) e tarefas (`controladoria_itens`) apenas
referenciam `cliente_id`. Ao protocolar, o caso é **vinculado** a um processo (novo ou existente
pelo número) — nunca recadastrado.

```
clientes ─┬─ casos_juridicos ──(protocolar_caso)──► processos
          │        │  ├─ casos_checklist  (gerado de catalogo_servico_documentos)
          │        │  └─ casos_historico  (imutável, por gatilho)
          │        └─ controladoria_itens.caso_id (tarefas do caso)
          ├─ honorarios_contratos ◄── casos_juridicos.contrato_id
          └─ mutirao_conferencias (situação de auditoria do cadastro)
```

## Segurança

- Toda regra de acesso é aplicada no banco (RLS e funções `SECURITY DEFINER` com checagem explícita).
- Funções de escrita sensível (mutirão, protocolo) não têm política de escrita direta: só via RPC,
  que registra evento.
- Repositório é público: chaves `anon` aparecem em migrations antigas (públicas por natureza);
  nenhuma `service_role` deve ser versionada.

## Desempenho

- Listas novas paginadas no servidor (50 por página) com `count: exact`.
- Índices para filtros usados (etapa, responsável, acompanhamento parcial, situação).
- Indicadores do mutirão calculados em uma única função SQL agregada (sem N consultas).
