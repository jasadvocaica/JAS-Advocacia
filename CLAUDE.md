# CLAUDE.md

Este repositório é desenvolvido em conjunto por Claude Code e OpenAI Codex.
**Siga integralmente o protocolo de `AGENTS.md`** — ele vale para todos os agentes.

Resumo do que mais importa:

- Leia `docs/PROJECT_STATUS.md` antes de começar; atualize-o ao terminar.
- Branch por tarefa, sem force push, sem commit direto na `main`.
- Migrations aditivas; nada destrutivo sem autorização expressa da gestora.
- Repositório **público**: nenhum segredo, nenhum dado real de cliente.
- Validação mínima antes de publicar: `npx tsc --noEmit -p tsconfig.app.json && npm test && npm run build && node tests/juris-one/preprocessual-sql.mjs`.
- Teste de interface (dados sintéticos): `npm run build`, `npx vite preview --port 4173 --host 127.0.0.1` e `node tests/juris-one/interface.cjs`.
- Comunicação com a equipe e textos da interface em português do Brasil.
