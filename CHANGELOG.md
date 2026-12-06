# Changelog

Formato: data — branch — resumo. Itens mais recentes no topo.

## 2026-12-06 — `claude/nifty-hopper-r21jce` — Juris One Fase 1 e 2 (núcleo do mutirão)
### Adicionado
- Migration aditiva `20261206210000_juris_one_preprocessual_mutirao.sql`: `casos_juridicos`,
  `casos_checklist`, `casos_historico`, `mutirao_conferencias`, `mutirao_eventos`, view
  `mutirao_clientes`, coluna `controladoria_itens.caso_id`, RPCs `protocolar_caso`,
  `casos_aplicar_checklist_servico`, `mutirao_definir_situacao`, `mutirao_distribuir_lote`,
  `mutirao_indicadores`, com RLS.
- Tela **Central pré-processual** (`/pre-processual`): lista paginada, Kanban, filtros, atalhos,
  ficha do caso com checklist, histórico, notas, tarefas e confirmação de protocolo.
- Tela **Operação Escritório em Dia** (`/escritorio-em-dia`): indicadores, progresso geral e por
  colaboradora, distribuição de lotes, situação de auditoria por cadastro.
- Aba **Casos** na ficha do cliente, com conferência do mutirão.
- Itens de menu "Escritório em Dia" (Início) e "Pré-processual" (Produção jurídica).
- Testes: `src/lib/casos.test.ts`, `tests/juris-one/preprocessual-sql.mjs` (no CI),
  `tests/juris-one/interface.cjs` (navegador, dados sintéticos).
- Documentação: AGENTS.md, CLAUDE.md, docs/ARCHITECTURE, DATABASE, ROADMAP, PROJECT_STATUS,
  DECISIONS, DEPLOYMENT.
