# Roadmap — Juris One

Legenda: ✅ concluído e testado · 🟡 parcial/existente a revisar · ⬜ pendente

## Fase 1 — Fundação e auditoria
- ✅ Auditoria do repositório (ver `docs/PROJECT_STATUS.md`)
- ✅ Linha de base: TypeScript, 757 testes e build verdes
- ✅ Documentação de colaboração (AGENTS.md, CLAUDE.md, docs/*)
- ⬜ Backup verificável do banco + teste de restauração (requer acesso da gestora — `docs/DEPLOYMENT.md`)
- ⬜ Tornar o repositório privado (é público hoje) — decisão da gestora
- ⬜ Proteger a branch `main` (exigir PR + check "Qualidade")
- ⬜ Aplicar PR de vulnerabilidades da Hostinger (vite/postcss/tiptap) após teste
- ⬜ Regenerar `types.ts` do Supabase

## Fase 2 — Núcleo operacional (meta: mutirão 07–11/12/2026)
- 🟡 Clientes: cadastro único, busca, duplicados, ficha com abas (existente); **aba Casos** ✅
- 🟡 Documentos do cliente com upload (existente)
- ✅ Central pré-processual (lista, Kanban, filtros, checklist, histórico, tarefas, protocolo)
- 🟡 Processos com DataJud (existente)
- 🟡 Tarefas: central única = Controladoria (existente); tarefa criada a partir do caso ✅
- ✅ Dashboard individual "Meu dia" com "Meus casos para acompanhar" (vencidos e próximos 3 dias)
- 🟡 Dashboard da gestora (existente — revisar critérios documentados ⬜)
- ✅ Operação Escritório em Dia (indicadores, lotes, progresso individual/geral, situações)
- ⬜ Aplicar migration em produção e validar com usuária real

## Fase 3 — Controladoria e agenda
- ⬜ Filas de trabalho (novas intimações, prazos a validar, urgentes, peças, revisão, protocolo, audiências)
- ⬜ Fluxo Recebimento → … → Finalização; prazo fatal × interno; sem baixa automática
- 🟡 Google Calendar (funções existem; validar OAuth, bidirecional, conflitos, falhas)

## Fase 4 — Gestão
- 🟡 Financeiro (amplo, existente) · 🟡 Diligências · 🟡 RH · 🟡 Marketing

## Fase 5 — Expansão
- ⬜ Editor profissional (avaliar ONLYOFFICE — D-007) · ⬜ automações · ⬜ IA · ⬜ indicadores completos
