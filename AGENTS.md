# AGENTS.md — Protocolo de colaboração (Claude Code, OpenAI Codex e outros agentes)

Projeto: **Juris One** — sistema interno do escritório Juliana Araújo Advocacia.
Repositório: `jasadvocaica/JAS-Advocacia` (GitHub é a fonte central de versionamento).

Leia também: `docs/PROJECT_STATUS.md` (onde estamos), `docs/ROADMAP.md` (para onde vamos),
`docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/DECISIONS.md`, `docs/DEPLOYMENT.md`.

## Antes de iniciar qualquer tarefa

1. `git status` e `git branch --show-current` — confirme a branch e alterações locais.
2. `git log --oneline -15` e `git fetch origin` — veja commits recentes de outros agentes.
3. Leia `docs/PROJECT_STATUS.md` e a seção "Em andamento" para evitar trabalho duplicado.
4. Verifique se outra branch aberta toca os mesmos arquivos (`git branch -r`, PRs abertos).
5. Registre em `docs/PROJECT_STATUS.md` o que vai fazer, se a tarefa for longa.

## Regras de ouro

- **Uma branch por tarefa** (`claude/<tema>`, `codex/<tema>`). Nunca commitar direto na `main`.
- **Sem force push.** Não reescrever histórico de branch alheia. Não descartar alterações de outros agentes.
- **Nada quebrado na `main`:** antes de abrir PR, rode:
  ```bash
  npx tsc --noEmit -p tsconfig.app.json
  npm test
  npm run build
  node tests/juris-one/preprocessual-sql.mjs
  ```
- **Migrations só aditivas** por padrão. Qualquer `DROP`, `DELETE`, `TRUNCATE`, troca de tipo
  ou remoção de política exige análise de impacto escrita em `docs/DECISIONS.md` **e autorização
  expressa da gestora**.
- **Nunca** versionar segredos (`service_role`, tokens, senhas). O repositório é **público**.
- **Nunca** usar dados reais de clientes em testes, fixtures, prompts ou serviços externos.
  Testes usam dados sintéticos (ver `tests/juris-one/`).
- Mudou arquitetura, banco ou integração? Atualize o documento correspondente **no mesmo PR**
  e acrescente uma linha ao `CHANGELOG.md`.
- Não declare funcionalidade concluída sem teste executado; registre o que foi validado.

## Solicitar autorização antes de

Excluir dados reais · migrações destrutivas · alterar credenciais · contratar serviços pagos ·
expor informação confidencial · substituir tecnologia central · operação irreversível em produção.

## Convenções de código

- React 18 + TypeScript + Vite + shadcn/ui + Tailwind; Supabase (Postgres/RLS/Edge Functions).
- Regras de negócio puras em `src/lib/*.ts` com teste `*.test.ts` ao lado.
- Permissão sempre no **banco (RLS/RPC)**; o frontend só esconde o que a pessoa não pode usar.
- Telas novas: lazy-load em `src/App.tsx`, item de menu em `src/components/layout/AppLayout.tsx`
  respeitando `modulo`/`algumModulo`.
- Textos de interface em português claro, sem jargão técnico; erros traduzidos (`mensagemErro` em `src/lib/casos.ts`).
- Tabelas novas ainda não estão em `src/integrations/supabase/types.ts`; use o cliente `db` de
  `src/lib/casos.ts` até regenerar os tipos (`npx supabase gen types typescript`).
